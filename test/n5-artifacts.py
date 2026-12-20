import base64
import io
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
                ("W3_SEED_PASSWORD=" + marker).encode(),
                ("Authorization: Bearer " + marker).encode(),
                ("eyJabcdef.eyJabcdef." + marker).encode(),
                ('{"name":"Cookie","value":"id=' + marker + '"}').encode(),
                ('<failure>password=&quot;' + marker + '&quot;</failure>').encode(),
            ]:
                target.write_bytes(content)
                result = self.invoke(tmp)
                self.assertNotEqual(result.returncode, 0)
                self.assertNotIn(marker.encode(), result.stderr + result.stdout)

    def test_mock_source_is_not_a_header(self):
        with tempfile.TemporaryDirectory() as tmp:
            target = Path(tmp) / "index.html"
            for payload, code in [('signedIn ? "Bearer customer-fixture" : undefined', 0),
                                  ("Authorization: Bearer customer-fixture", 1)]:
                archive = io.BytesIO()
                with zipfile.ZipFile(archive, "w") as z:
                    z.writestr("spec.json", payload)
                target.write_bytes(b"data:application/zip;base64," + base64.b64encode(archive.getvalue()))
                self.assertEqual(self.invoke(target).returncode, code)

    def test_process(self):
        marker = "fixture-do-not-print"
        result = self.invoke("--run", sys.executable, "-c", "import os; print(os.environ['W3_SEED_PASSWORD'])",
                             W3_SEED_PASSWORD=marker)
        self.assertEqual(result.returncode, 1)
        self.assertNotIn(marker.encode(), result.stdout + result.stderr)
        self.assertEqual(self.invoke("--run", sys.executable, "-c", "exit(7)").returncode, 7)


if __name__ == "__main__":
    unittest.main()
