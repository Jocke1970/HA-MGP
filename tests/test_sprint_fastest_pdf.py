"""Official Sprint fastest lap cannot be confused with historical records."""
import importlib.util
from pathlib import Path
import unittest

PATH = Path(__file__).resolve().parents[1] / "custom_components/motogp_sensor/sprint_fastest_pdf.py"
SPEC = importlib.util.spec_from_file_location("sprint_fastest_pdf_test", PATH)
MOD = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(MOD)

# Representative text shape confirmed from the two-page 2026 Valencia
# MotoGP Tissot Sprint official Classification PDF.
SAMPLE = (
    "MOTUL GRAND PRIX OF VALENCIA\nTISSOT SPRINT\n"
    "Pole Position:  Marco BEZZECCHI   1'27.844\n"
    "Air: 20°                      Fastest Lap:       Lap 2       "
    "Marco BEZZECCHI                 1'28.888    162.2 Km/h\n"
    "Best Race Lap: 2025 Raul FERNANDEZ 1'29.976\n"
    "All-Time Lap Record: Marco BEZZECCHI 1'27.844\n"
)


class SprintPdfTests(unittest.TestCase):
    def test_valencia_real_layout(self):
        self.assertEqual(MOD.parse_sprint_fastest_text(SAMPLE), {
            "rider": "Marco BEZZECCHI", "time": "01:28.888", "lap": 2,
            "source": "official_sprint_classification_pdf",
        })

    def test_refuse_non_sprint_and_historical_records(self):
        self.assertIsNone(MOD.parse_sprint_fastest_text(
            SAMPLE.replace("TISSOT SPRINT", "MOTOGP RACE")
        ))
        self.assertIsNone(MOD.parse_sprint_fastest_text(
            "TISSOT SPRINT\nBest Race Lap: Raul FERNANDEZ 1'29.976\n"
            "All-Time Lap Record: Marco BEZZECCHI 1'27.844"
        ))
        self.assertIsNone(MOD.parse_sprint_fastest_text(
            "TISSOT SPRINT\nFastest Lap: Lap 4 A 0'00.000"
        ))
        self.assertIsNone(MOD.parse_sprint_fastest_text(
            "TISSOT SPRINT\nFastest Lap: Lap 4 Somebody Rider 1'99.888"
        ))

    def test_invalid_pdf_does_not_parse(self):
        self.assertIsNone(MOD.parse_sprint_fastest_pdf(b"not-a-pdf"))
        self.assertIsNone(MOD.parse_sprint_fastest_pdf(b"%PDF" + b"x"*1500001))


if __name__ == "__main__":
    unittest.main()
