"""Contract for theoretical MotoGP sector best (Q2 / Sprint / Race)."""
import importlib.util
from pathlib import Path
import unittest

PATH = Path(__file__).resolve().parents[1] / "custom_components/motogp_sensor/theoretical_lap.py"
SPEC = importlib.util.spec_from_file_location("theoretical_lap_test", PATH)
MOD = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(MOD)


def lap(session, category, rider_id, name, number, times, speed=300, valid=True):
    return {"session_id": session, "category": category, "rider_id": rider_id,
            "rider": name, "lap": number, "sectors": times,
            "lap_time": round(sum(t for t in times if isinstance(t, (int, float))), 3), "speed_kmh": speed, "valid": valid}


class TheoryTests(unittest.TestCase):
    def test_best_sector_mix_across_riders_and_laps(self):
        rows = [
            lap("SPR", "MotoGP", "a", "Rider A", 1, [21.2, 22.0, 23.0, 24.0], 309.1),
            lap("SPR", "MotoGP", "b", "Rider B", 4, [21.4, 21.3, 23.4, 23.7], 315.6),
            lap("SPR", "MotoGP", "a", "Rider A", 5, [21.7, 21.8, 22.2, 24.1], 312.4),
        ]
        data = MOD.theoretical_session_lap(rows, session_id="SPR", category="MotoGP")
        self.assertTrue(data["available"])
        self.assertEqual([x["rider"] for x in data["sectors"]],
                         ["Rider A", "Rider B", "Rider A", "Rider B"])
        self.assertEqual(data["theoretical_time"], "1:28.400")
        self.assertEqual(data["fastest_actual_time"], "1:29.800")
        self.assertEqual(data["gap_to_actual_ms"], 1400)
        self.assertEqual(data["top_speed_by_rider"], {"a": 312.4, "b": 315.6})

    def test_session_and_class_fencing(self):
        rows = [lap("SPR", "MotoGP", "a", "A", 1, [20, 20, 20, 20]),
                lap("RAC", "MotoGP", "b", "B", 1, [1, 1, 1, 1]),
                lap("SPR", "Moto2", "c", "C", 1, [2, 2, 2, 2])]
        value = MOD.theoretical_session_lap(rows, session_id="SPR", category="MotoGP")
        self.assertEqual(value["theoretical_time"], "1:20.000")
        self.assertEqual(value["valid_laps"], 1)

    def test_cancelled_and_incomplete_rows_rejected(self):
        cancelled = lap("Q2", "MotoGP", "a", "A", 1, [1, 1, 1, 1], valid=False)
        incomplete = lap("Q2", "MotoGP", "b", "B", 2, [20, 20, 20, None])
        incomplete["lap_time"] = "1:20.000"
        bad_total = lap("Q2", "MotoGP", "c", "C", 3, [20, 20, 20, 20])
        bad_total["lap_time"] = "1:19.000"
        res = MOD.theoretical_session_lap(
            [cancelled, incomplete, bad_total], session_id="Q2", category="MotoGP")
        self.assertFalse(res["available"])
        self.assertEqual(res["sectors"], [])
        self.assertEqual(res["top_speed_by_rider"], {})

    def test_invalid_identity_and_speed(self):
        with self.assertRaises(ValueError):
            MOD.theoretical_session_lap([], session_id="", category="MotoGP")
        v = MOD.theoretical_session_lap(
            [lap("RAC", "Moto3", "x", "X", 1, [20, 20, 20, 20], speed=501)],
            session_id="RAC", category="Moto3")
        self.assertTrue(v["available"])
        self.assertEqual(v["top_speed_by_rider"], {})
        self.assertEqual(MOD._seconds("1'28.400"), 88400)


if __name__ == "__main__":
    unittest.main()
