"""Regression tests for bounded timing diagnostics without HA runtime."""
import importlib.util
import json
import tempfile
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path

MODULE = Path(__file__).resolve().parents[1] / "custom_components/motogp_sensor/timing_capture.py"
spec = importlib.util.spec_from_file_location("timing_capture", MODULE)
mod = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mod)


def live(session="S1", status="I", lap=0):
    return {"event_id": "VAL", "category": "MotoGP", "session_id": session,
            "session_shortname": "RAC", "session_status_id": status,
            "num_laps": 12, "remaining": "11:00",
            "tv_delay_ready": True, "riders": [
                {"rider_id": 72, "number": 72, "num_lap": lap,
                 "position": 1, "lap_time": "", "last_lap_time": "",
                 "gap_prev": "", "gap_first": ""}]}


class TimingCaptureTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.recorder = mod.TimingCapture(self.temp.name)
        self.at = datetime(2026, 11, 29, 12, tzinfo=timezone.utc)

    def tearDown(self):
        self.temp.cleanup()

    def test_manual_start_prebuffer_and_stop_is_idempotent(self):
        self.assertEqual(self.recorder.observe(live(), self.at), [])
        self.recorder.start(live(), self.at + timedelta(seconds=2))
        self.recorder.start(live(), self.at + timedelta(seconds=3))
        self.assertEqual(self.recorder.status()["method"], "manual")
        initial = self.recorder.flush_prebuffer()
        self.assertEqual(len(initial), 1)
        self.recorder.write(initial)
        rows = self.recorder.observe(live(lap=1), self.at + timedelta(seconds=5))
        self.recorder.write(rows)
        self.assertEqual(self.recorder.rows, 2)
        self.recorder.stop()
        self.assertFalse(self.recorder.status()["active"])
        self.assertEqual(self.recorder.observe(live(lap=2), self.at + timedelta(seconds=60)), [])
        self.assertFalse(self.recorder.status()["active"])
        self.assertEqual(len(list(Path(self.temp.name).rglob("*.jsonl"))), 1)

    def test_auto_fallback_after_grace_without_duplicate_start(self):
        self.recorder.observe(live(), self.at)
        rows = self.recorder.observe(live(lap=1), self.at + timedelta(seconds=21))
        self.assertTrue(self.recorder.status()["active"])
        self.assertEqual(self.recorder.status()["method"], "automatic")
        self.recorder.write(rows)
        self.assertEqual(self.recorder.status()["rows"], 2)

    def test_no_cross_session_and_suppressed_restarts(self):
        self.recorder.start(live(), self.at)
        self.assertEqual(self.recorder.observe(live("S2"), self.at + timedelta(seconds=1)), [])
        self.assertFalse(self.recorder.status()["active"])
        self.assertEqual(self.recorder.observe(live(), self.at + timedelta(seconds=32)), [])
        self.assertFalse(self.recorder.status()["active"])

    def test_capture_sector_like_raw_fields_only_and_lap_count_changes(self):
        raw = {"rider": {"72": {"rider_id": 72, "sector_1": "23.122",
                               "split_2": "1:03.200", "password": "no",
                               "name": "secret"}}}
        rows = self.recorder.observe(live(), self.at, raw=raw, auto=False)
        self.recorder.start(live(), self.at)
        initial = self.recorder.flush_prebuffer()
        self.assertIn("sector_1", initial[0]["candidate_field_names"])
        self.assertNotIn("password", json.dumps(initial))
        self.assertEqual(initial[0]["num_laps"], 12)
        changed = live(lap=1)
        changed["num_laps"] = 11
        rows = self.recorder.observe(changed, self.at + timedelta(seconds=5), auto=False)
        self.assertEqual(rows[0]["num_laps"], 11)

    def test_unready_cannot_start(self):
        unavailable = live()
        unavailable["tv_delay_ready"] = False
        with self.assertRaises(ValueError):
            self.recorder.start(unavailable, self.at)


if __name__ == "__main__":
    unittest.main()
