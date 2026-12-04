"""Official document discovery: no guessed links or unsafe URLs."""
from pathlib import Path
import importlib.util
import unittest

PATH = Path(__file__).resolve().parents[1] / "custom_components/motogp_sensor/historical_timing_source.py"
SPEC = importlib.util.spec_from_file_location("historical_timing_source_test", PATH)
MOD = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(MOD)

URL = "https://resources.motogp.com/files/results/2026/VAL/MotoGP/SPR/Analysis.pdf"


class HistoricalTimingSourceTests(unittest.TestCase):
    def test_explicit_metadata_only(self):
        for files in (
            {"analysis": {"file": URL}},
            [{"name": "Analysis", "file": URL}],
            {"documents": [{"type": "Analysis", "url": URL}]},
        ):
            with self.subTest(files=files):
                self.assertEqual(MOD.analysis_pdf_from_session({"session_files": files}), URL)

    def test_missing_and_unapproved_sources(self):
        self.assertIsNone(MOD.analysis_pdf_from_session({"shortname": "SPR"}))
        self.assertIsNone(MOD.analysis_pdf_from_session({"session_files": {
            "classification": {"file": URL.replace("Analysis.pdf", "Classification.pdf")}
        }}))
        for bad in (
            "https://other.example/files/results/2026/VAL/MotoGP/SPR/Analysis.pdf",
            "http://resources.motogp.com/files/results/2026/VAL/MotoGP/SPR/Analysis.pdf",
            "https://resources.motogp.com/../Analysis.pdf",
            "https://resources.motogp.com/files/results/2026/VAL/MotoGP/SPR/Analysis.pdf?redirect=1",
        ):
            with self.subTest(bad=bad):
                self.assertIsNone(MOD.analysis_pdf_from_session({"session_files": {
                    "analysis": {"file": bad}
                }}))

    def test_host_url_not_implicitly_trusted(self):
        self.assertIsNone(MOD.analysis_pdf_from_session({"session_files": {
            "other_file": {"url": URL}
        }}))


if __name__ == "__main__":
    unittest.main()
