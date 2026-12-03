"""Regression: test event identity stays distinct from race Results UUIDs."""
from __future__ import annotations

import importlib.util
import sys
import types
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1] / "custom_components" / "motogp_sensor"
PKG = "motogp_test_identity_checks"


def load_helpers():
    package = types.ModuleType(PKG)
    package.__path__ = [str(ROOT)]
    sys.modules[PKG] = package
    const = types.ModuleType(f"{PKG}.const")
    const.SESSION_STATUS_MAP = {"N": "Not Started", "F": "Finished"}
    sys.modules[const.__name__] = const
    spec = importlib.util.spec_from_file_location(f"{PKG}.helpers", ROOT / "helpers.py")
    assert spec and spec.loader
    module = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = module
    spec.loader.exec_module(module)
    return module


helpers = load_helpers()


class TestTimingIdentity(unittest.TestCase):
    def test_valencia_test_identity_preserved(self):
        payload = {
            "head": {
                "category": "MotoGP", "event_id": "600",
                "event_tv_name": "VALENCIA TEST", "session_id": "2",
                "session_shortname": "FP2", "session_status_id": "F",
            },
            "rider": {},
            "event": {
                "id": "07de47da-64d3-4db8-b89e-ef945c0dae4d",
                "kind": "TEST", "season": 2027,
            },
        }
        live = helpers.parse_live_timing(payload)
        self.assertEqual(live["event_id"], "600")
        self.assertEqual(live["session_id"], "2")
        self.assertEqual(live["event_kind"], "TEST")
        self.assertEqual(live["event_season"], 2027)
        self.assertEqual(live["broadcast_event_id"],
                         "07de47da-64d3-4db8-b89e-ef945c0dae4d")

    def test_missing_event_metadata_is_not_assumed_to_be_test(self):
        live = helpers.parse_live_timing({
            "head": {"event_id": "600", "event_tv_name": "VALENCIA TEST"},
            "rider": {},
        })
        self.assertEqual(live["event_kind"], "")
        self.assertEqual(live["broadcast_event_id"], "")
        self.assertIsNone(live["event_season"])


if __name__ == "__main__":
    unittest.main()
