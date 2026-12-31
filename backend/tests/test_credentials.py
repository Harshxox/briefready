import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from backend import credentials, run


class LocalCredentials(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.path = Path(tmp.name) / ".env"
        for context in (patch.object(credentials, "ENV_FILE", self.path), patch.dict(os.environ)):
            context.start()
            self.addCleanup(context.stop)
        os.environ.pop("GEMINI_API_KEY", None)

    def test_missing_or_empty_file_keeps_manual_fallback(self):
        self.assertEqual(credentials.gemini_key(), "")
        self.path.write_text("GEMINI_API_KEY=\n", encoding="utf-8")
        self.assertEqual(credentials.gemini_key(), "")

    def test_launcher_reads_only_local_key_without_exporting_it(self):
        self.path.write_text('GEMINI_API_KEY="synthetic.key"\nBRIEFREADY_TEST_SETTING=1\n',
                             encoding="utf-8-sig")
        with patch.object(run, "Gemini") as provider, patch.object(run, "getpass") as prompt, \
                patch.object(run.uvicorn, "run"), patch("builtins.print"):
            run.main()
            provider.assert_called_once_with("synthetic.key")
            prompt.assert_not_called()
        self.assertNotIn("GEMINI_API_KEY", os.environ)
        self.assertNotIn("BRIEFREADY_TEST_SETTING", os.environ)

    def test_shell_override_takes_precedence(self):
        self.path.write_text("GEMINI_API_KEY=file-placeholder\n", encoding="utf-8")
        os.environ["GEMINI_API_KEY"] = "shell-placeholder"
        self.assertEqual(credentials.gemini_key(), "shell-placeholder")
