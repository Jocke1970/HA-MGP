"""Verify on-demand Pulselive event results, identity fencing and no spoilers."""
from __future__ import annotations

import asyncio
from datetime import datetime, timezone
import importlib.util
from pathlib import Path
import sys
import types
import unittest

ROOT = Path(__file__).resolve().parents[1] / "custom_components" / "motogp_sensor"
PKG = "motogp_event_results_test"


def load():
    package = types.ModuleType(PKG)
    package.__path__ = [str(ROOT)]
    vol = types.ModuleType("voluptuous")
    vol.Required = lambda key: key
    ha = types.ModuleType("homeassistant")
    components = types.ModuleType("homeassistant.components")
    ws = types.ModuleType("homeassistant.components.websocket_api")
    core = types.ModuleType("homeassistant.core")
    ws.ActiveConnection = type("ActiveConnection", (), {})
    ws.websocket_command = lambda schema: (lambda fn: fn)
    ws.async_response = lambda fn: fn
    ws.async_register_command = lambda hass, fn: None
    core.HomeAssistant = type("HomeAssistant", (), {})
    const = types.ModuleType(f"{PKG}.const")
    const.DOMAIN = "motogp_sensor"
    api = types.ModuleType(f"{PKG}.api")
    api.MotogpApiError = type("MotogpApiError", (Exception,), {})
    helpers = types.ModuleType(f"{PKG}.helpers")
    def parse(raw):
        try:
            return datetime.fromisoformat(str(raw).replace("Z", "+00:00"))
        except (ValueError, TypeError):
            return None
    helpers.parse_api_date = parse
    def normalize(raw):
        result = []
        for item in raw:
            result.append({
                "position": item.get("position"),
                "rider": item.get("rider", {}).get("full_name", ""),
                "team": item.get("team", {}).get("name", ""),
                "time": item.get("time", ""),
                "gap": item.get("gap", ""),
                "status": item.get("status", ""),
                "points": item.get("points"),
            })
        return result
    helpers.parse_classification = normalize
    mods = {
        PKG: package, "voluptuous": vol, "homeassistant": ha,
        "homeassistant.components": components,
        "homeassistant.components.websocket_api": ws,
        "homeassistant.core": core,
        f"{PKG}.const": const, f"{PKG}.api": api, f"{PKG}.helpers": helpers,
    }
    old = {key: sys.modules.get(key) for key in mods}
    sys.modules.update(mods)
    try:
        spec = importlib.util.spec_from_file_location(f"{PKG}.event_results_ws", ROOT / "event_results_ws.py")
        module = importlib.util.module_from_spec(spec)
        sys.modules[spec.name] = module
        spec.loader.exec_module(module)
        return module
    finally:
        for key, previous in old.items():
            if previous is None:
                sys.modules.pop(key, None)
            else:
                sys.modules[key] = previous


WS = load()


class FakeApi:
    def __init__(self):
        self.sessions_calls = []
        self.classification_calls = []

    async def async_get_sessions(self, eid, cid):
        self.sessions_calls.append((eid, cid))
        return [
            {"id": cid+"-race", "type": "RAC", "status": "OFFICIAL"},
            {"id": cid+"-sprint", "type": "SPR", "status": "FINISHED", "session_files": {"analysis": {"file": "https://resources.motogp.com/files/results/2026/VAL/MotoGP/SPR/Analysis.pdf"}}},
            {"id": cid+"-q1", "type": "Q", "number": 1, "status": "OFFICIAL"},
            {"id": cid+"-q2", "type": "Q", "number": 2, "status": "OFFICIAL"},
            {"id": cid+"-future", "type": "RAC", "status": "NOT_STARTED"},
        ]

    async def async_get_classification(self, sid):
        self.classification_calls.append(sid)
        leader = sid+"-winner"
        return {"fastest_lap": {"rider": {"full_name": "Fast Rider"}, "time": "1:29.100"} if sid.endswith(("race", "sprint")) else None, "classification": [
            {"position": 1, "rider": {"full_name": leader}, "team": {"name": "Test"},
             "time": "1:30.111" if sid.endswith("q2") else "40:01.000", "points": 25},
            {"position": 2, "rider": {"full_name": "Rider 2"}, "time": "40:02.000"}
        ]}


class Conn:
    def __init__(self):
        self.error = None
        self.result = None
    def send_error(self, rid, code, message):
        self.error = code
    def send_result(self, rid, payload):
        self.result = payload


class Tests(unittest.TestCase):
    def setUp(self):
        self.api = FakeApi()
        self.co = types.SimpleNamespace(api=self.api, no_spoiler=False, static={
            "events": [
                {"id": "past", "date_end": "2025-10-01T22:00:00+00:00"},
                {"id": "future", "date_end": "2090-10-01T22:00:00+00:00"},
            ],
            "categories": [
                {"id": "gp", "name": "MotoGP™"},
                {"id": "m2", "name": "Moto2™"},
                {"id": "m3", "name": "Moto3™"},
            ],
        })
        self.hass = types.SimpleNamespace(data={"motogp_sensor": {"entry": self.co}})

    def call(self, event="past"):
        conn = Conn()
        asyncio.run(WS.websocket_event_results(self.hass, conn, {"id": 7, "event_id": event}))
        return conn

    def test_past_results_per_class_with_pole_from_q2_only(self):
        c = self.call()
        self.assertIsNone(c.error)
        self.assertEqual(c.result["event_id"], "past")
        self.assertEqual(c.result["source"], "pulselive_results")
        self.assertEqual(list(c.result["categories"]), ["MotoGP", "Moto2", "Moto3"])
        self.assertEqual(c.result["categories"]["MotoGP"]["pole"],
                         {"rider": "gp-q2-winner", "time": "1:30.111", "session": "Q2"})
        self.assertEqual(c.result["categories"]["Moto2"]["race"][0]["rider"], "m2-race-winner")
        self.assertEqual(c.result["categories"]["MotoGP"]["fastest_lap"], {"rider": "Fast Rider", "time": "1:29.100", "source": "explicit_fastest_lap"})
        self.assertEqual(c.result["categories"]["MotoGP"]["sprint_fastest_lap"], {"rider": "Fast Rider", "time": "1:29.100", "source": "explicit_fastest_lap"})
        self.assertTrue(all(not x.endswith(("q1", "future")) for x in self.api.classification_calls))
        self.assertEqual(len(self.api.sessions_calls), 3)
        self.assertEqual(c.result["categories"]["MotoGP"]["analysis_documents"]["sprint"], "https://resources.motogp.com/files/results/2026/VAL/MotoGP/SPR/Analysis.pdf")
        self.assertEqual(len(self.api.classification_calls), 9)
        again = self.call()
        self.assertIsNone(again.error)
        self.assertEqual(len(self.api.sessions_calls), 3, "in-memory cache avoids repeated requests")

    def test_reject_future_unknown_and_spoiler(self):
        self.assertEqual(self.call("future").error, "not_available")
        self.assertEqual(self.call("missing").error, "not_available")
        self.assertEqual(self.api.sessions_calls, [])
        self.co.no_spoiler = True
        self.assertEqual(self.call().error, "spoiler_mode")
        self.co.no_spoiler = False
        self.hass.data["motogp_sensor"]["other"] = self.co
        self.assertEqual(self.call().error, "unavailable")

    def test_no_q1_as_pole_and_no_unofficial_results(self):
        selected = WS._pick_sessions([
            {"id": "q1", "type": "Q", "number": 1, "status": "Official"},
            {"id": "bad", "type": "RAC", "status": "NOT_STARTED"},
            {"id": "good", "type": "RAC", "status": "Official"},
        ])
        self.assertNotIn("q2", selected)
        self.assertEqual(selected["race"]["id"], "good")
        self.assertNotIn("sprint", selected)

    def test_qualifying_two_provider_labels(self):
        for name in ("Q2", "Qualifying 2", "Qualifying 2nd"):
            with self.subTest(name=name):
                chosen = WS._pick_sessions([{"id":"q2","type":"QUALIFYING","name":name,"status":"OFFICIAL"}])
                self.assertIn("q2", chosen)
        self.assertNotIn("q2", WS._pick_sessions([{"id":"q1","type":"Q","number":1,"name":"Qualifying 1","status":"OFFICIAL"}]))

    def test_q2_explicit_best_lap_without_race_duration(self):
        class QualifyingApi(FakeApi):
            async def async_get_classification(self, sid):
                payload = await super().async_get_classification(sid)
                if sid.endswith("q2"):
                    payload["classification"][0]["time"] = ""
                    payload["classification"][0]["best_lap"] = "1:29.456"
                return payload
        self.api = QualifyingApi()
        self.co.api = self.api
        c = self.call()
        self.assertEqual(c.result["categories"]["MotoGP"]["pole"]["time"], "1:29.456")

    def test_fastest_from_classification_best_lap_for_all_categories(self):
        class BestLapApi(FakeApi):
            async def async_get_classification(self, sid):
                payload = await super().async_get_classification(sid)
                if sid.endswith(("race", "sprint")):
                    payload.pop("fastest_lap", None)
                    payload["classification"][0]["best_lap"] = {
                        "number": 7, "time": "01:40.520"
                    }
                    payload["classification"][1]["best_lap"] = {
                        "number": 11, "time": "01:39.102"
                    }
                return payload

        self.api = BestLapApi()
        self.co.api = self.api
        result = self.call()
        self.assertIsNone(result.error)
        for category, prefix in (
            ("MotoGP", "gp"), ("Moto2", "m2"), ("Moto3", "m3")
        ):
            with self.subTest(category=category):
                data = result.result["categories"][category]
                fastest = {
                    "rider": "Rider 2", "time": "01:39.102",
                    "source": "classification_best_lap",
                }
                self.assertEqual(data["fastest_lap"], fastest)
                self.assertEqual(data["sprint_fastest_lap"], fastest)
                self.assertEqual(data["race"][0]["rider"], prefix + "-race-winner")
                self.assertEqual(data["sprint"][0]["rider"], prefix + "-sprint-winner")
                self.assertEqual(data["pole"]["rider"], prefix + "-q2-winner")

    def test_classification_fastest_does_not_use_race_duration(self):
        raw = {"classification": [
            {"rider": {"full_name": "A"}, "time": "40:01.000",
             "best_lap": {"time": "01:38.420"}},
            {"rider": {"full_name": "B"}, "time": "40:02.000",
             "best_lap": {"time": "01:37.999"}},
        ]}
        self.assertEqual(WS._session_fastest_lap(raw)["rider"], "B")
        self.assertIsNone(WS._session_fastest_lap({
            "classification": [{"rider": {"full_name": "A"},
                                "time": "40:01.000"}]
        }))
        self.assertIsNone(WS._classification_fastest_lap({
            "classification": [
                {"rider": {"full_name": "Cancelled"},
                 "best_lap": {"time": "invalid"}},
                {"rider": {"full_name": "No lap"},
                 "best_lap": {"time": "00:00.000"}},
            ]
        }))
        self.assertEqual(WS._valid_lap_milliseconds("1'39.100"), 99100)

    def test_fastest_lap_diagnostics_identify_missing_source_field(self):
        missing = WS._fastest_lap_diagnostic({"classification": [
            {"rider": {"full_name": "A"}, "time": "40:01.100"},
            {"rider": {"full_name": "B"}, "time": "40:02.100"},
        ]})
        self.assertEqual(missing["reason"], "best_lap_absent")
        self.assertEqual(missing["entries"], 2)
        self.assertEqual(missing["best_lap_time_valid"], 0)

        bad = WS._fastest_lap_diagnostic({"classification": [
            {"rider": {"full_name": "A"}, "best_lap": {"time": "not-a-lap"}}
        ]})
        self.assertEqual(bad["reason"], "best_lap_time_format")
        self.assertEqual(bad["best_lap_format_rejected"], 1)

        good = WS._fastest_lap_diagnostic({"classification": [
            {"rider": {"full_name": "A"}, "best_lap": {"time": "01:29.458"}},
            {"rider": {"full_name": "B"}, "best_lap": None},
        ]})
        self.assertEqual(good["reason"], "lap_available")
        self.assertEqual(good["best_lap_time_valid"], 1)

    def test_ws_reports_missing_lap_source_without_inventing_time(self):
        class MissingLapApi(FakeApi):
            async def async_get_classification(self, sid):
                payload = await super().async_get_classification(sid)
                payload.pop("fastest_lap", None)
                return payload

        self.api = MissingLapApi()
        self.co.api = self.api
        result = self.call()
        self.assertIsNone(result.error)
        for group in result.result["categories"].values():
            self.assertIsNone(group["fastest_lap"])
            self.assertEqual(group["lap_diagnostics"]["race"]["reason"], "best_lap_absent")
            self.assertIsNone(group["sprint_fastest_lap"])
            self.assertEqual(group["lap_diagnostics"]["sprint"]["reason"], "best_lap_absent")

    def test_modern_valencia_records_fastest_lap_for_each_class(self):
        # Structural regression based on the verified 2026 Valencia Results
        # response: race records[].type=fastestLap, bestLap.time and rider.
        official = {
            "gp": ("Raul Fernandez", "01:29.458", 3),
            "m2": ("Alex Escrig", "01:32.123", 3),
            "m3": ("Alvaro Carpe", "01:37.219", 2),
        }

        class ModernRaceApi(FakeApi):
            async def async_get_classification(self, sid):
                payload = await super().async_get_classification(sid)
                payload.pop("fastest_lap", None)
                if sid.endswith("race"):
                    group = sid.split("-")[0]
                    name, clock, lap_number = official[group]
                    payload["records"] = [
                        {"type": "bestLap", "rider": {"full_name": "Old Record"},
                         "bestLap": {"time": "01:20.000", "number": None},
                         "year": 2025},
                        {"type": "fastestLap", "rider": {"full_name": name},
                         "bestLap": {"time": clock, "number": lap_number},
                         "year": None},
                    ]
                elif sid.endswith("sprint"):
                    # Sprint has historical bestLap records only: cannot
                    # substitute the 2025 circuit best for the 2026 sprint.
                    payload["records"] = [
                        {"type": "bestLap", "rider": {"full_name": "Old Record"},
                         "bestLap": {"time": "01:20.000"}, "year": 2025}
                    ]
                return payload

        self.api = ModernRaceApi()
        self.co.api = self.api
        result = self.call()
        self.assertIsNone(result.error)
        for group, category in (("gp", "MotoGP"), ("m2", "Moto2"), ("m3", "Moto3")):
            name, clock, _ = official[group]
            self.assertEqual(result.result["categories"][category]["fastest_lap"], {
                "rider": name, "time": clock,
                "source": "official_records_fastest_lap",
            })
            self.assertIsNone(result.result["categories"][category]["sprint_fastest_lap"])

    def test_historical_circuit_record_never_used_as_sprint_fastest(self):
        data = {"records": [
            {"type": "bestLap", "rider": {"full_name": "Past Holder"},
             "bestLap": {"time": "01:29.976"}, "year": 2025},
            {"type": "poleLap", "rider": {"full_name": "Pole Rider"},
             "bestLap": {"time": "01:27.844"}, "year": 2026},
        ], "classification": []}
        self.assertIsNone(WS._official_record_fastest_lap(data))
        self.assertIsNone(WS._session_fastest_lap(data))

    def test_sprint_pdf_fallback_on_verified_session_only(self):
        class OfficialPdfApi(FakeApi):
            def __init__(self):
                super().__init__()
                self.pdf_urls = []

            async def async_get_classification(self, sid):
                payload = await super().async_get_classification(sid)
                payload.pop("fastest_lap", None)
                return payload

            async def async_get_official_pdf(self, url):
                self.pdf_urls.append(url)
                return b"%PDF-1.0 stub for mocked parser"

        self.api = OfficialPdfApi()
        self.co.api = self.api
        original = WS.parse_sprint_fastest_pdf
        WS.parse_sprint_fastest_pdf = lambda content: {
            "rider": "Marco BEZZECCHI", "time": "01:28.888",
            "lap": 2, "source": "official_sprint_classification_pdf"
        }
        try:
            result = self.call()
            self.assertIsNone(result.error)
            # Fake session metadata only links Analysis, not Classification.
            # No URL should be guessed from another PDF's path.
            for group in result.result["categories"].values():
                self.assertIsNone(group["sprint_fastest_lap"])
            self.assertEqual(len(self.api.pdf_urls), 3)
            self.assertTrue(all(url.endswith("/Analysis.pdf") for url in self.api.pdf_urls),
                            "Verified Analysis links are independent of Classification files")
        finally:
            WS.parse_sprint_fastest_pdf = original

        class LinkedOfficialPdfApi(OfficialPdfApi):
            async def async_get_sessions(self, eid, cid):
                rows = await super().async_get_sessions(eid, cid)
                for row in rows:
                    if row.get("type") == "SPR":
                        row["session_files"]["classification"] = {
                            "url": "https://resources.motogp.com/files/results/2026/VAL/MotoGP/SPR/Classification.pdf"
                        }
                return rows

        self.api = LinkedOfficialPdfApi()
        self.co.api = self.api
        self.co._event_results_cache = {}
        WS.parse_sprint_fastest_pdf = lambda content: {
            "rider": "Marco BEZZECCHI", "time": "01:28.888",
            "lap": 2, "source": "official_sprint_classification_pdf"
        }
        try:
            result = self.call()
            self.assertIsNone(result.error)
            self.assertEqual(result.result["categories"]["MotoGP"]["sprint_fastest_lap"]["time"], "01:28.888")
            self.assertEqual(len(self.api.pdf_urls), 6)  # Classification and Analysis per fixture category
        finally:
            WS.parse_sprint_fastest_pdf = original

    def test_theoretical_lap_from_verified_analysis_session(self):
        class AnalysisApi(FakeApi):
            async def async_get_sessions(self, eid, cid):
                rows = await super().async_get_sessions(eid, cid)
                for row in rows:
                    if row.get("type") == "RAC":
                        row["session_files"] = {
                            "analysis": {"url":
                                "https://resources.motogp.com/files/results/2026/VAL/MotoGP/RAC/Analysis.pdf"}
                        }
                return rows

            async def async_get_official_pdf(self, url):
                self.requested_url = url
                return b"%PDF-1.6 fake fixture"

        self.api = AnalysisApi()
        self.co.api = self.api
        original = WS.parse_analysis_pdf
        def fake_laps(content, *, session_id, category):
            # Two rider signatures, five reconciled actual laps; Fast Rider
            # matches classification's official 1:29.100 for this session.
            return [
                {"session_id": session_id, "category": category,
                 "rider_id": f"rider-{i%2}", "rider": f"Rider {i%2}",
                 "lap": i+1, "valid": True,
                 "sectors": ["20.000", "22.000", "23.000", "24.100"],
                 "lap_time": "1:29.100", "speed_kmh": 332.1}
                for i in range(5)
            ]
        WS.parse_analysis_pdf = fake_laps
        try:
            result = self.call()
            self.assertIsNone(result.error)
            for group in result.result["categories"].values():
                theoretical = group["theoretical_laps"]["race"]
                self.assertEqual(theoretical["theoretical_time"], "1:29.100")
                self.assertEqual(theoretical["fastest_actual_time"], "1:29.100")
                self.assertEqual(len(theoretical["sectors"]), 4)
                self.assertEqual(theoretical["valid_laps"], 5)
                self.assertNotIn("top_speed_by_rider", theoretical,
                                 "Never expose a full rider-speed history")
        finally:
            WS.parse_analysis_pdf = original

    def test_theoretical_analysis_rejects_mismatched_actual_lap(self):
        class AnalysisApi(FakeApi):
            async def async_get_sessions(self, eid, cid):
                rows = await super().async_get_sessions(eid, cid)
                for row in rows:
                    if row.get("type") == "RAC":
                        row["session_files"] = {
                            "analysis": {"url":
                                "https://resources.motogp.com/files/results/2026/VAL/MotoGP/RAC/Analysis.pdf"}
                        }
                return rows

            async def async_get_official_pdf(self, url):
                return b"%PDF-1.6 fake fixture"

        self.api = AnalysisApi()
        self.co.api = self.api
        original = WS.parse_analysis_pdf
        WS.parse_analysis_pdf = lambda content, *, session_id, category: [
            {"session_id": session_id, "category": category,
             "rider_id": "wrong", "rider": "Other", "lap": i+1,
             "valid": True,
             "sectors": ["20.000", "22.000", "23.000", "25.100"],
             "lap_time": "1:30.100"}
            for i in range(5)
        ]
        try:
            result = self.call()
            self.assertIsNone(result.error)
            for group in result.result["categories"].values():
                self.assertNotIn("race", group.get("theoretical_laps", {}),
                    "Cross-session or incorrect fastest actual must be rejected")
        finally:
            WS.parse_analysis_pdf = original

    def test_explicit_event_whitelist_and_result_escape(self):
        self.co.static["events"][0]["test"] = True
        self.assertEqual(self.call().error, "not_available")


if __name__ == "__main__":
    unittest.main()
