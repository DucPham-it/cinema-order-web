import base64
import io
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
import zipfile

CHECK = Path(__file__).resolve().parents[1] / "scripts" / "check-artifacts.py"


class ArtifactChecks(unittest.TestCase):
    def invoke(self, *args, **settings):
        return subprocess.run([sys.executable, str(CHECK), *args], capture_output=True,
                              env={**os.environ, **settings})

    def test_week_three_snapshots(self):
        with tempfile.TemporaryDirectory() as folder:
            first = Path(folder) / "release-compose.json"
            second = Path(folder) / "database-compose.json"
            first.write_text('{"dirty": true}', encoding="utf8")
            self.assertEqual(self.invoke(first).returncode, 0)
            marker = "private-fixture-123"
            second.write_text(json.dumps({"booking": {"DEMO_SEED_PASSWORD": marker}}), encoding="utf8")
            result = self.invoke(first, second)
            self.assertNotEqual(result.returncode, 0)
            self.assertNotIn(marker.encode(), result.stderr + result.stdout)

    def test_artifacts(self):
        marker = "private-fixture-123"
        with tempfile.TemporaryDirectory() as tmp:
            target = Path(tmp) / "report"
            self.assertEqual(self.invoke(target).returncode, 2)
            target.write_text('{"status":"passed","failed":0}')
            self.assertEqual(self.invoke(tmp).returncode, 0)
            archive = io.BytesIO()
            with zipfile.ZipFile(archive, "w") as z:
                z.writestr("trace.network", "Cookie: session=" + marker)
            for content in [
                b"PK\x03\x04broken",
                archive.getvalue(),
                b"data:application/zip;base64," + base64.b64encode(archive.getvalue()),
                ("postgresql://user:" + marker + "@localhost/test").encode(),
                ("TEST_SEED_PASSWORD=" + marker).encode(),
                ("Authorization: Bearer " + marker).encode(),
                ("eyJabcdef.eyJabcdef." + marker).encode(),
                ('{"name":"Cookie","value":"id=' + marker + '"}').encode(),
                ('<failure>password=&quot;' + marker + '&quot;</failure>').encode(),
            ]:
                target.write_bytes(content)
                result = self.invoke(tmp)
                self.assertNotEqual(result.returncode, 0)
                self.assertNotIn(marker.encode(), result.stderr + result.stdout)

    def test_browser_report_blocks_authorization_even_next_to_mock_source(self):
        with tempfile.TemporaryDirectory() as tmp:
            target = Path(tmp) / "index.html"
            for payload in [
                '{"steps":[{"title":"Expect toBe"}]}',
                'signedIn ? "Bearer customer-fixture" : undefined',
                "Authorization: Bearer customer-fixture",
                "Authorization: Basic dGVzdDp0ZXN0",
                'signedIn ? "Bearer customer-fixture" : undefined\\nAuthorization: Bearer private-fixture-123',
            ]:
                archive = io.BytesIO()
                with zipfile.ZipFile(archive, "w", zipfile.ZIP_DEFLATED) as z:
                    z.writestr("report.json", '{"stats":{"ok":true}}')
                    z.writestr("spec.json", payload)
                target.write_bytes(b"data:application/zip;base64," + base64.b64encode(archive.getvalue()))
                result = self.invoke(target)
                if "Authorization" in payload or "Bearer" in payload:
                    self.assertEqual(result.returncode, 1)
                    self.assertIn(b"authorization", result.stderr)
                    self.assertNotIn(b"fixture", result.stderr + result.stdout)
                else:
                    self.assertEqual(result.returncode, 0)

    def test_booking_and_email_credentials(self):
        secret = "example-credential_" + "x" * 24
        cases = [
            ("X-Hold-Token: " + secret, secret),
            ("X-Hold-Token: undefined-" + secret, secret),
            ('["X-Hold-Token","' + secret + '"]', secret),
            ("x-booking-code=" + secret, secret),
            ('{"X-Booking-Code":"' + secret + '"}', secret),
            ('{"name":"x-HOLD-token","value":"' + secret + '"}', secret),
            ('{"value":"' + secret + '","name":"X-Booking-Code"}', secret),
            (r'{\"headers\":{\"X-Hold-Token\":\"' + secret + r'\"}}', secret),
            ('{"bookingCode":"' + secret + '"}', secret),
            ('{"holdToken":"' + secret + '"}', secret),
            ('{"qrToken":"K7M9Q3XA"}', "K7M9Q3XA"),
            ("qrToken=K7M9-Q3XA", "K7M9-Q3XA"),
            ("qrToken: K7M9Q3XA", "K7M9Q3XA"),
            ('<failure>qrToken=&quot;K7M9Q3XA&quot;</failure>', "K7M9Q3XA"),
            ("https://example.test/verify-email?token=" + secret, secret),
            ('<a href="/reset-password?lang=vi&amp;token=' + secret + '&amp;next=/">', secret),
            (r'{"actionUrl":"https:\/\/example.test\/verify-email?token=' + secret + '"}', secret),
            ("%2Freset-password%3Ftoken%3D" + secret, secret),
        ]
        with tempfile.TemporaryDirectory() as tmp:
            target = Path(tmp) / "report"
            for index, (payload, value) in enumerate(cases):
                with self.subTest(index=index):
                    target.write_text(payload, encoding="utf8")
                    result = self.invoke(target)
                    self.assertEqual(result.returncode, 1)
                    self.assertNotIn(value.encode(), result.stderr + result.stdout)

    def test_trace_and_log_do_not_print_credentials(self):
        marker = "synthetic-booking-credential"
        with tempfile.TemporaryDirectory() as tmp:
            target = Path(tmp) / "trace.zip"
            with zipfile.ZipFile(target, "w", zipfile.ZIP_DEFLATED) as z:
                z.writestr("trace.network", '{"name":"X-Booking-Code","value":"' + marker + '"}')
            result = self.invoke(target)
            self.assertEqual(result.returncode, 1)
            self.assertNotIn(marker.encode(), result.stdout + result.stderr)
        result = self.invoke("--run", sys.executable, "-c", f"print('/verify-email?token={marker}')")
        self.assertEqual(result.returncode, 1)
        self.assertNotIn(marker.encode(), result.stdout + result.stderr)

    def test_check_in_and_console_logs_are_blocked_before_output(self):
        secret = "synthetic-credential-" + "x" * 22
        for index, message in enumerate([
            '{"qrToken":"k7m9 q3xa"}', 'qrToken=K7-M9-Q3-XA',
            json.dumps({"qrToken": "k7m9\u2003q3xa"}),
            json.dumps({"qrToken": " k7m9\t- q3xa "}),
            "{ holdToken: '" + secret + "' }",
            'lookup: {\n  bookingCode: "' + secret + '"\n}',
            json.dumps({"body": json.dumps({"text": json.dumps({"bookingCode": secret})})}),
            r'{"actionUrl":"/verify-email?lang=vi\u0026token=' + secret + '"}',
            r'{"actionUrl":"/reset-password\u003ftoken\u003d' + secret + '"}',
        ]):
            with self.subTest(index=index):
                result = self.invoke("--run", sys.executable, "-c", "import sys;print(sys.argv[1])", message)
                self.assertEqual(result.returncode, 1)
                self.assertEqual(result.stdout, b"")
                for value in (secret, "k7m9", "K7-M9"):
                    self.assertNotIn(value.encode(), result.stderr)

    def test_trace_headers_with_metadata_and_arrays(self):
        marker = "trace-fixture-" + "x" * 29
        with tempfile.TemporaryDirectory() as tmp:
            target = Path(tmp) / "trace.zip"
            for name in ("X-Hold-Token", "X-Booking-Code"):
                for index, header in enumerate([
                    {"name": name, "comment": "test", "value": marker},
                    {"value": marker, "extra": {"size": 43}, "name": name.lower()},
                    {name: ["", marker]},
                    {"name": name, "value": [marker]},
                ]):
                    with self.subTest(name=name, index=index):
                        with zipfile.ZipFile(target, "w", zipfile.ZIP_DEFLATED) as z:
                            z.writestr("trace.network", '{}\n' + json.dumps({"headers": [header]}))
                        result = self.invoke(target)
                        self.assertEqual(result.returncode, 1)
                        self.assertNotIn(marker.encode(), result.stdout + result.stderr)

    def test_safe_credential_references(self):
        with tempfile.TemporaryDirectory() as tmp:
            target = Path(tmp) / "report"
            target.write_text('\n'.join([
                '["X-Hold-Token","X-Booking-Code"]',
                '{"X-Hold-Token":holdToken,"X-Booking-Code":bookingCode}',
                'qrToken: response', 'X-Hold-Token: undefined', 'X-Booking-Code: undefined',
                '{"name":"X-Hold-Token","comment":"test","value":null}',
                '{"X-Booking-Code":["[REDACTED]"]}',
                'Access-Control-Allow-Headers: X-Hold-Token, X-Booking-Code',
                'X-Hold-Token: [REDACTED]', 'X-Booking-Code: ***',
                '{"qrToken":null,"holdToken":null,"bookingCode":null}',
                '{"qrToken":"[REDACTED]"}', 'qrToken: undefined',
                'headers: { "X-Hold-Token": hold.token, "X-Booking-Code": booking.code }',
                '/verify-email?token=', '/reset-password?token=<token>',
                '/movies?token=public-page-cursor', 'qrTokenHash=abcdefgh',
            ]), encoding="utf8")
            self.assertEqual(self.invoke(target).returncode, 0)

    def test_only_public_handoff_source_is_allowed_in_coverage(self):
        hold, booking = "A" * 42 + "Q", "B" * 42 + "Q"
        source = ('export const HANDOFF_MOCK_TOKENS = Object.freeze({\n'
                  f'  holdToken: "{hold}",\n  bookingCode: "{booking}",\n')
        with tempfile.TemporaryDirectory() as tmp:
            target = Path(tmp) / "handoff-fixtures.js.html"
            target.write_text(source)
            self.assertEqual(self.invoke(target).returncode, 0)
            target.write_text(source.replace(hold, "C" * 42 + "Q"))
            self.assertEqual(self.invoke(target).returncode, 1)
            target.write_text(source + f'console.log({{ bookingCode: "{booking}" }})')
            self.assertEqual(self.invoke(target).returncode, 1)
            log = Path(tmp) / "test.log"
            log.write_text(source)
            self.assertEqual(self.invoke(log).returncode, 1)

    def test_demo_seed_in_logs_and_archives(self):
        marker = "N5!a2Z@8"
        with tempfile.TemporaryDirectory() as tmp:
            target = Path(tmp) / "report"
            for payload in [
                "DEMO_SEED_PASSWORD=" + marker,
                "debug: DEMO_SEED_PASSWORD='" + marker + "'",
                json.dumps({"DEMO_SEED_PASSWORD": marker}),
            ]:
                target.write_text(payload, encoding="utf-8")
                result = self.invoke(target, DEMO_SEED_PASSWORD="")
                self.assertEqual(result.returncode, 1)
                self.assertFalse(marker.encode() in result.stdout + result.stderr)
            with zipfile.ZipFile(target, "w", zipfile.ZIP_DEFLATED) as archive:
                archive.writestr("output.log", "result: " + marker)
            result = self.invoke(target, DEMO_SEED_PASSWORD=marker)
            self.assertEqual(result.returncode, 1)
            self.assertFalse(marker.encode() in result.stdout + result.stderr)
            target.write_text("Missing DEMO_SEED_PASSWORD\nDEMO_SEED_PASSWORD=\n", encoding="utf-8")
            self.assertEqual(self.invoke(target, DEMO_SEED_PASSWORD=marker).returncode, 0)

    def test_demo_seed_blocks_both_process_streams(self):
        marker = "N5!a2Z@8"
        for stream in ("stdout", "stderr"):
            child = f"import os,sys; print(os.environ['DEMO_SEED_PASSWORD'], file=sys.{stream})"
            result = self.invoke("--run", sys.executable, "-c", child, DEMO_SEED_PASSWORD=marker)
            self.assertEqual(result.returncode, 1)
            self.assertFalse(marker.encode() in result.stdout + result.stderr)

    def test_process(self):
        marker = "fixture-do-not-print"
        result = self.invoke("--run", sys.executable, "-c", "import os; print(os.environ['TEST_SEED_PASSWORD'])",
                             TEST_SEED_PASSWORD=marker)
        self.assertEqual(result.returncode, 1)
        self.assertNotIn(marker.encode(), result.stdout + result.stderr)
        self.assertEqual(self.invoke("--run", sys.executable, "-c", "exit(7)").returncode, 7)


if __name__ == "__main__":
    unittest.main()
