"""Conservative PDF sector parsing and valid-only theoretical time."""
from pathlib import Path
import importlib.util
import unittest

PATH = Path(__file__).resolve().parents[1] / "custom_components/motogp_sensor/analysis_sector_pdf.py"
spec = importlib.util.spec_from_file_location("analysis_sector_pdf_test", PATH)
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


class FakePage:
    def __init__(self, fragments):
        self.fragments = fragments

    def extract_text(self, visitor_text):
        for x, y, value in self.fragments:
            visitor_text(value, [1,0,0,1,0,0], [1,0,0,1,x,y], None, 9)


class TestAnalysis(unittest.TestCase):
    def test_one_real_looking_full_lap_and_glued_speed(self):
        fragments = [
            (91, 619, "Marco BEZZECCHI"),
            (91, 597, "Runs=1"),
            (59, 547.9, "1'28.888"),
            (40, 547.9, "2"),
            (0, 0, "20.883 22.912 22.118"),
            (264, 547.9, "328.9 22.975"),
            (59, 536.0, "1'29.319"),
            (40, 536.0, "3"),
            (0, 0, "20.863"),
            (151, 536.0, "22.940 22.283 332.123.233"),
        ]
        rows = module._parse_page(FakePage(fragments), "sprint-uuid", "MotoGP")
        self.assertEqual(len(rows), 2)
        self.assertEqual(rows[0]["sectors"], ["20.883","22.912","22.118","22.975"])
        self.assertEqual(rows[1]["sectors"], ["20.863","22.940","22.283","23.233"])
        self.assertEqual(rows[1]["speed_kmh"], 332.1)
        self.assertEqual(rows[0]["rider"], "Marco BEZZECCHI")

    def test_apostrophe_surnames_are_not_assigned_to_previous_rider(self):
        for name in ("Casey O'GORMAN", "Eddie O'SHEA"):
            with self.subTest(name=name):
                fragments = [
                    (91,620,"Joel ESTEBAN"),(91,610,"Runs=1"),
                    (59,600,"1'28.888"),(40,600,"2"),
                    (0,0,"20.883 22.912 22.118 328.9 22.975"),
                    (91,590,name),(91,580,"Runs=1"),
                    (59,570,"1'28.888"),(40,570,"2"),
                    (0,0,"20.883 22.912 22.118 328.9 22.975"),
                ]
                rows=module._parse_page(FakePage(fragments),"race","Moto3")
                self.assertEqual(len(rows),2)
                self.assertEqual([x["rider"] for x in rows],["Joel ESTEBAN",name])

    def test_misano_separate_cancelled_sector_and_pit_marker(self):
        # Actual 2026 Misano Q2 shape: lap 5 has an isolated '*' at
        # x=137 and a 'P' in the speed/last-sector fragment.
        valid = [(91,619,"Marco BEZZECCHI"),(91,597,"Runs=2"),
                 (59,524.1,"1'29.982"),(40,524.1,"4"),
                 (0,0,"25.233"),(151.1,524.1,"20.101 24.317"),
                 (264.2,524.1,"299.1"),(226.7,524.1,"20.331")]
        rejected = [(59,512.2,"1'28.554"),(40,512.2,"5"),
                    (0,0,"26.317"),(151.1,512.2,"20.403 25.492"),
                    (264.2,512.2,"291.8 P 16.342"),(137.0,512.2,"*")]
        rows=module._parse_page(FakePage(valid+rejected),"q2","MotoGP")
        self.assertEqual(len(rows),1)
        self.assertEqual(rows[0]["lap_time"],"1:29.982")
        self.assertEqual(rows[0]["lap"],4)

        # The cancellation '*' alone must suffice, even without pit 'P'.
        without_p=[(x,y,v.replace(" P "," ")) for x,y,v in rejected]
        rows=module._parse_page(FakePage(valid+without_p),"q2","MotoGP")
        self.assertEqual(len(rows),1)
        # A non-cancelled pit entry is also ineligible as a fast lap.
        pit_only=[(x,y,v) for x,y,v in rejected if v!="*"]
        self.assertEqual(len(module._parse_page(FakePage(valid+pit_only),"q2","MotoGP")),1)

    def test_reject_cancelled_and_misaligned_rows(self):
        fragments = [(91,619,"Marco BEZZECCHI"),(91,597,"Runs=1"),
                     (59,547.9,"1'28.888*"),(40,547.9,"2"),
                     (0,0,"20.883 22.912 22.118"),
                     (264,547.9,"328.9 22.975")]
        self.assertEqual(module._parse_page(FakePage(fragments),"s","MotoGP"),[])
        fragments[2]=(59,547.9,"1'28.888")
        fragments[5]=(264,547.9,"328.9 22.995")
        self.assertEqual(module._parse_page(FakePage(fragments),"s","MotoGP"),[])


if __name__ == "__main__":
    unittest.main()
