"""Check selected CI outputs before publication. Never print file content or names."""
import base64
import html
import io
import json
import os
import re
import sys
import subprocess
import tempfile
import zipfile
from pathlib import Path
from urllib.parse import unquote

LIMIT = 32 * 1024 * 1024
PATTERNS = {
    "private key": r"-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----",
    "service token": r"\b(?:ghp_[A-Za-z0-9]{36}|github_pat_[A-Za-z0-9_]{60,}|sk_live_[A-Za-z0-9]{20,}|re_[A-Za-z0-9_-]{20,})\b",
    "database URI": r"postgres(?:ql)?://[^/\s:@]+:[^/\s@]+@",
    "JWT": r"\beyJ[\w-]{6,}\.[\w-]{6,}\.[\w-]{8,}",
    "authorization": r"\b(?:bearer|basic)[ \t]+[a-z0-9_./+~=-]{8,}",
    "auth header": r"""\b(?:authorization|x-api-key|cookie|set-cookie)["']?\s*[,}]\s*["']value["']\s*:\s*["'][^"'\s]{5,}""",
    # HTTP dumps, JSON header maps and the two field orders used in network traces.
    "booking header": (
        r"""\bX-(?:Hold-Token|Booking-Code)(?:["']\s*[:=]\s*["']|\s*[:=]\s*(?!undefined(?![\w-]))["']?)[a-z0-9_-]{6,}(?![\w.-])"""
    ),
    "booking trace": (
        r"""\[\s*["']X-(?:Hold-Token|Booking-Code)["']\s*,\s*["'][a-z0-9_-]{43}["']\s*\]"""
        r"""|["']X-(?:Hold-Token|Booking-Code)["']\s*,\s*["']value["']\s*:\s*["'][a-z0-9_-]{6,}["']"""
        r"""|["']value["']\s*:\s*["'][a-z0-9_-]{6,}["']\s*,\s*["']name["']\s*:\s*["']X-(?:Hold-Token|Booking-Code)["']"""
    ),
    "booking payload": r"""["'](?:holdToken|bookingCode)["']\s*:\s*["'][a-z0-9_-]{6,}["']""",
    "ticket QR": r"""\bqrToken["']?\s*[:=]\s*["'][a-z0-9]{4}-?[a-z0-9]{4}["']""",
    "email action": r"""/(?:verify-email|reset-password)/?[?#](?:[^\s&#"'<>]*&)*token=[a-z0-9_-]{6,}""",
    "cookie": r"\b(?:cookie|set-cookie)[\"']?\s*[:=]\s*[\"']?[\w.-]+=[^;\s\"'<>,]{4,}",
    "seed password": (
        r"""\bDEMO_SEED_PASSWORD["']?[ \t]*[:=][ \t]*"""
        r"""(?:"[^"\r\n]{6,}"|'[^'\r\n]{6,}'|[^\s"']{6,})"""
    ),
    "plain credential": r"(?m)^\s*(?:password|client_secret|api[_-]?key|x-api-key|refresh_token|access_token|JWT_ACCESS_SECRET|CORE_CREDENTIAL_KEY|CORE_OUTBOX_KEY|TICKET_SECRET|TEST_SEED_PASSWORD|W3_SEED_PASSWORD)\s*[:=]\s*[\w./+~=-]{6,}\s*$",
    "credential field": r"\b(?:password|access_token|refresh_token|api[_-]?key|x-api-key|client_secret|accessToken|refreshToken)[\"']?\s*[:=]\s*[\"'][^\s\"'<>]{6,}[\"']",
}
RULES = {key: re.compile(pattern, re.I) for key, pattern in PATTERNS.items()}
KNOWN = ("JWT_ACCESS_SECRET", "CORE_CREDENTIAL_KEY", "TICKET_SECRET", "CORE_OUTBOX_KEY",
         "PAYMENT_WEBHOOK_HMAC_SECRET", "CORE_TO_NOTIFICATION_API_KEY", "PAYMENT_TO_CORE_API_KEY",
         "CORE_TO_PAYMENT_API_KEY", "SMTP_PASS", "RESEND_API_KEY", "TEST_SEED_PASSWORD", "W3_SEED_PASSWORD", "DEMO_SEED_PASSWORD", "E2E_CHECK_IN_CODE", "W3_N2_CHECK_IN_CODE")
EMBEDDED = re.compile(r"data:application/zip;base64,([a-zA-Z0-9+/=]+)")


BOOKING_HEADERS = {"x-hold-token", "x-booking-code"}
TOKEN_VALUE = re.compile(r"[a-zA-Z0-9_-]{6,}")
QR_FIELD = re.compile(r"""\bqrToken["']?\s*[:=](?:\s*["'])?[-\s]*([a-z0-9](?:[-\s]*[a-z0-9]){7})(?!\w)""", re.I)
QR_CODE = re.compile(r"[ABCDEFGHJKMNPQRTUVWXY346789]{8}")
# The coverage viewer shows these two public constants from the checked-in handoff example.
HANDOFF_SOURCE = re.compile(
    r'export const HANDOFF_MOCK_TOKENS = Object\.freeze\(\{\s*'
    r'holdToken: "A{42}Q",\s*bookingCode: "B{42}Q",'
)


def has_header_value(value):
    values = value if isinstance(value, list) else [value]
    return any(isinstance(item, str) and TOKEN_VALUE.fullmatch(item.strip()) for item in values)


def has_booking_header(data):
    # Check fields on the same object only. HAR allows other fields between name and value.
    stack = [data]
    while stack:
        item = stack.pop()
        if isinstance(item, list):
            stack.extend(item)
        elif isinstance(item, dict):
            name = item.get("name")
            if isinstance(name, str) and name.lower() in BOOKING_HEADERS and has_header_value(item.get("value")):
                return True
            for key, value in item.items():
                if key.lower() in BOOKING_HEADERS and has_header_value(value):
                    return True
                if isinstance(value, (list, dict)):
                    stack.append(value)
    return False


def trace_has_credentials(text):
    if not re.search(r"X-(?:Hold-Token|Booking-Code)", text, re.I):
        return False
    try:
        return has_booking_header(json.loads(text))
    except json.JSONDecodeError:
        # Playwright trace.network uses one JSON object per line.
        for line in text.splitlines():
            if line.lstrip().startswith(("{", "[")):
                try:
                    if has_booking_header(json.loads(line)):
                        return True
                except json.JSONDecodeError:
                    continue
    return False


class Scanner:
    def __init__(self):
        self.remaining = 256 * 1024 * 1024
        self.issues = set()
        self.files = 0
        self.secrets = [os.environ[key] for key in KNOWN if len(os.environ.get(key, "")) >= 8]

    def scan(self, data, depth=0, source_name=None):
        self.remaining -= len(data)
        if len(data) > LIMIT or self.remaining < 0 or depth > 3:
            raise ValueError("scan limit")
        self.files += 1
        if data.startswith(b"PK\x03\x04"):
            with zipfile.ZipFile(io.BytesIO(data)) as archive:
                for entry in archive.infolist():
                    if entry.file_size > LIMIT or entry.file_size > self.remaining:
                        raise ValueError("archive limit")
                    self.scan(archive.read(entry), depth + 1)
            return
        text = data.decode("utf-8", errors="replace")
        if "data:application/zip;base64," in text:
            for match in EMBEDDED.finditer(text):
                self.scan(base64.b64decode(match[1], validate=True), depth + 1)
            text = EMBEDDED.sub("", text)
        if any(value in text for value in self.secrets):
            self.issues.add("environment secret")
        if trace_has_credentials(text):
            self.issues.add("booking trace")
        # Normalize nested JSON log strings without interpreting arbitrary escape sequences.
        for _ in range(3):
            if "\\" not in text:
                break
            text = re.sub(r"\\u([0-9a-fA-F]{4})", lambda m: chr(int(m[1], 16)), text)
            text = text.replace(r'\"', '"').replace(r"\/", "/").replace("\\\\", "\\")
        text = html.unescape(text)
        text = re.sub(r"(?:\\u001b|\x1b)\[[0-9;]*m", "", text)
        # Match the check-in normalization in operations/check-in.jsx, including JSON whitespace.
        qr_text = re.sub(r"\\[tnrf]", " ", text) if "\\" in text else text
        for match in QR_FIELD.finditer(qr_text):
            if QR_CODE.fullmatch(re.sub(r"[-\s]", "", match[1]).upper()):
                self.issues.add("ticket QR")
                break
        console = HANDOFF_SOURCE.sub("", text, count=1) if source_name == "handoff-fixtures.js.html" else text
        if re.search(r"""\b(?:holdToken|bookingCode)\s*[:=]\s*["'][a-z0-9_-]{6,}["']""", console, re.I):
            self.issues.add("booking payload")
        # Redirects may carry the entire email action URL as a percent-encoded value.
        if "%" in text and RULES["email action"].search(unquote(text)):
            self.issues.add("email action")
        for key, rule in RULES.items():
            if rule.search(text):
                self.issues.add(key)
        if any(value in text for value in self.secrets):
            self.issues.add("environment secret")

    def visit(self, path):
        if path.is_symlink():
            raise ValueError("link")
        if path.is_dir():
            for item in path.iterdir():
                self.visit(item)
        elif path.is_file() and path.stat().st_size <= LIMIT:
            self.scan(path.read_bytes(), source_name=path.name)
        else:
            raise ValueError("invalid input")


def main(args):
    if args[:1] == ["--run"] and len(args) > 1:
        # Keep the log private until its scan succeeds. Preserve the command's exit code.
        with tempfile.TemporaryDirectory() as tmp:
            log = Path(tmp) / "command.log"
            with log.open("wb") as output:
                result = subprocess.run(args[1:], stdout=output, stderr=subprocess.STDOUT)
            status = main([log])
            if status:
                return status
            sys.stdout.buffer.write(log.read_bytes())
            return result.returncode
    scanner = Scanner()
    try:
        for arg in args:
            scanner.visit(Path(arg))
        if not scanner.files:
            raise ValueError("empty")
    except Exception:
        print("Scan incomplete: check input paths, archives and size limits.", file=sys.stderr)
        return 2
    if scanner.issues:
        print("Blocked publication: " + ", ".join(sorted(scanner.issues)), file=sys.stderr)
        return 1
    print(f"Checked {scanner.files} files and archive entries for credential patterns.")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
