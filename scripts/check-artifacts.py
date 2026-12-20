"""Check selected CI outputs before publication. Never print file content or names."""
import base64
import html
import io
import os
import re
import sys
import subprocess
import tempfile
import zipfile
from pathlib import Path

LIMIT = 32 * 1024 * 1024
PATTERNS = {
    "private key": r"-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----",
    "service token": r"\b(?:ghp_[A-Za-z0-9]{36}|github_pat_[A-Za-z0-9_]{60,}|sk_live_[A-Za-z0-9]{20,}|re_[A-Za-z0-9_-]{20,})\b",
    "database URI": r"postgres(?:ql)?://[^/\s:@]+:[^/\s@]+@",
    "JWT": r"\beyJ[\w-]{6,}\.[\w-]{6,}\.[\w-]{8,}",
    "authorization": r"\b(?:bearer|basic)[ \t]+[a-z0-9_./+~=-]{8,}",
    "auth header": r"""\b(?:authorization|x-api-key|cookie|set-cookie)["']?\s*[,}]\s*["']value["']\s*:\s*["'][^"'\s]{5,}""",
    "cookie": r"\b(?:cookie|set-cookie)[\"']?\s*[:=]\s*[\"']?[\w.-]+=[^;\s\"'<>,]{4,}",
    "plain credential": r"(?m)^\s*(?:password|client_secret|api[_-]?key|x-api-key|refresh_token|access_token|JWT_ACCESS_SECRET|CORE_CREDENTIAL_KEY|CORE_OUTBOX_KEY|TICKET_SECRET|W3_SEED_PASSWORD)\s*[:=]\s*[\w./+~=-]{6,}\s*$",
    "credential field": r"\b(?:password|access_token|refresh_token|api[_-]?key|x-api-key|client_secret|accessToken|refreshToken)[\"']?\s*[:=]\s*[\"'][^\s\"'<>]{6,}[\"']",
}
RULES = {key: re.compile(pattern, re.I) for key, pattern in PATTERNS.items()}
KNOWN = ("JWT_ACCESS_SECRET", "CORE_CREDENTIAL_KEY", "TICKET_SECRET", "CORE_OUTBOX_KEY",
         "PAYMENT_WEBHOOK_HMAC_SECRET", "CORE_TO_NOTIFICATION_API_KEY", "PAYMENT_TO_CORE_API_KEY",
         "CORE_TO_PAYMENT_API_KEY", "SMTP_PASS", "RESEND_API_KEY", "W3_SEED_PASSWORD", "W3_N2_CHECK_IN_CODE")
EMBEDDED = re.compile(r"data:application/zip;base64,([a-zA-Z0-9+/=]+)")


class Scanner:
    def __init__(self):
        self.remaining = 256 * 1024 * 1024
        self.issues = set()
        self.files = 0

    def scan(self, data, depth=0):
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
        text = html.unescape(text).replace('\\"', '"').replace("\\/", "/")
        # Playwright embeds highlighted source lines in its zipped HTML report.
        # Ignore this one literal only inside the mock ternary, never in headers.
        text = re.sub(r"(?:\\u001b|\x1b)\[[0-9;]*m", "", text)
        if depth >= 2:
            text = text.replace('signedIn ? "Bearer customer-fixture" : undefined', 'mock comparison')
        for key, rule in RULES.items():
            if rule.search(text):
                self.issues.add(key)
        for key in KNOWN:
            value = os.environ.get(key, "")
            if len(value) >= 8 and value in text:
                self.issues.add("environment secret")

    def visit(self, path):
        if path.is_symlink():
            raise ValueError("link")
        if path.is_dir():
            for item in path.iterdir():
                self.visit(item)
        elif path.is_file() and path.stat().st_size <= LIMIT:
            self.scan(path.read_bytes())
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
