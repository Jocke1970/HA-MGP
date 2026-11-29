"""Open-Meteo model weather: coordinate safety, sparse payload and event-scoped sessions."""
from __future__ import annotations

import importlib
from datetime import datetime, timezone
from pathlib import Path
import sys
import types
import unittest

ROOT = Path(__file__).resolve().parents[1] / "custom_components" / "motogp_sensor"
PACKAGE = "_motogp_openmeteo_tests"
pkg = types.ModuleType(PACKAGE)
pkg.__path__ = [str(ROOT)]
sys.modules[PACKAGE] = pkg
om = importlib.import_module(f"{PACKAGE}.openmeteo_weather")


class OpenMeteoTests(unittest.TestCase):
    def test_verified_circuit_and_no_location_guess(self):
        track = om.circuit_location("Circuit Ricardo Tormo")
        self.assertEqual(track["id"], "valencia")
        self.assertAlmostEqual(track["latitude"], 39.485833)
        self.assertIsNone(om.circuit_location("Circuit XYZ Unknown"))
        self.assertIsNone(om.circuit_location(""))

    def test_parameters_are_utc_and_no_api_key(self):
        params = om.forecast_parameters(om.circuit_location("Ricardo Tormo"))
        self.assertEqual(params["timezone"], "UTC")
        self.assertIn("precipitation_probability", params["hourly"])
        self.assertNotIn("apikey", params)

    def test_sessions_use_forecast_hour_and_never_promote_to_track_measurement(self):
        data = {
            "current": {"temperature_2m": 11.1, "wind_speed_10m": 4.0},
            "hourly": {
                "time": ["2026-11-29T10:00", "2026-11-29T11:00"],
                "temperature_2m": [13.5, 14.0],
                "precipitation_probability": [30, 65],
                "precipitation": [0.2, 1.5],
            }
        }
        sessions = [
            {"category": "Moto3", "name": "Race", "type": "RAC",
             "date_utc": "2026-11-29T10:25:00+00:00", "id": "m3"},
            {"category": "Moto2", "name": "Race", "type": "RAC",
             "date_utc": "2026-11-29T11:05:00+00:00", "id": "m2"},
            {"category": "MotoGP", "name": "Race", "type": "RAC",
             "date_utc": "invalid", "id": "invalid"},
        ]
        rows = om.normalise_forecast(
            data, event_id="valencia-2026",
            circuit=om.circuit_location("Circuit Ricardo Tormo"),
            sessions=sessions, fetched_at=datetime(2026, 11, 29, 9, tzinfo=timezone.utc))
        self.assertEqual(rows["source"], "open_meteo")
        self.assertEqual(rows["kind"], "model_forecast")
        self.assertEqual(rows["event_id"], "valencia-2026")
        self.assertEqual(len(rows["sessions"]), 2)
        self.assertEqual(rows["sessions"][0]["precipitation_probability"], 30)
        self.assertEqual(rows["sessions"][1]["precipitation_probability"], 65)
        self.assertIsNone(rows["sessions"][0]["relative_humidity_2m"])
        self.assertNotIn("track_temperature", rows["current"])

    def test_invalid_empty_hourly_is_rejected(self):
        with self.assertRaises(ValueError):
            om.normalise_forecast(
                {}, event_id="event", circuit=om.circuit_location("Ricardo Tormo"),
                sessions=[], fetched_at=datetime.now(timezone.utc))


if __name__ == "__main__":
    unittest.main()
