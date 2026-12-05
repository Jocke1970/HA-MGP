"""Authenticated read-only on-demand MotoGP race results from Pulselive.

Only event UUIDs from the coordinator's current season are accepted.
No arbitrary URL, category UUID, session UUID or filename is client-controlled.
We never store rider lap archives or persist fetched classifications.
"""
from __future__ import annotations

import asyncio
from datetime import datetime, timezone
import logging
import re
from typing import Any

import voluptuous as vol
from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant

from .api import MotogpApiError
from .const import DOMAIN
from .helpers import parse_api_date, parse_classification
from .historical_timing_source import analysis_pdf_from_session, classification_pdf_from_session
from .sprint_fastest_pdf import parse_sprint_fastest_pdf
from .analysis_sector_pdf import parse_analysis_pdf
from .theoretical_lap import theoretical_session_lap

_LOGGER = logging.getLogger(__name__)
COMMAND = f"{DOMAIN}/event_results"
_CATEGORIES = ("MotoGP", "Moto2", "Moto3")
_CACHE_SECONDS = 900


def _category_name(value: Any) -> str | None:
    raw = str(value or "").casefold()
    for name in _CATEGORIES:
        if name.casefold() in raw:
            return name
    return None


def _session_kind(session: dict[str, Any]) -> str:
    """Name only explicit races and Q2; never treat Q1 as pole."""
    kind = str(session.get("type") or "").upper().strip()
    short = str(session.get("shortname") or session.get("name") or "").upper().strip()
    number = session.get("number")
    if kind in ("RAC", "RACE") or short in ("RAC", "RACE"):
        return "race"
    if kind == "SPR" or short in ("SPR", "SPRINT"):
        return "sprint"
    if (kind in ("Q2", "QUALIFYING2", "QUALIFYING 2") or
            short in ("Q2", "QUALIFYING 2", "QUALIFYING 2ND", "QUALIFYING PRACTICE 2") or
            (kind in ("Q", "QUALIFYING") and str(number) == "2")):
        return "q2"
    # Some seasons have a single qualifying session (not Q2). Do not label
    # it as a Q2 pole without verifying its format.
    return ""


def _official_session(session: dict[str, Any]) -> bool:
    return str(session.get("status") or "").strip().upper() in {
        "OFFICIAL", "FINISHED", "FINAL", "COMPLETED"
    }


def _pick_sessions(sessions: list[dict[str, Any]]) -> dict[str, dict[str, Any]]:
    chosen: dict[str, dict[str, Any]] = {}
    for session in sessions:
        if not isinstance(session, dict) or not session.get("id") or not _official_session(session):
            continue
        kind = _session_kind(session)
        if kind and kind not in chosen:
            chosen[kind] = session
    return chosen


def _explicit_fastest_lap(raw: dict[str, Any]) -> dict[str, str] | None:
    """Only publish a fastest race lap when supplied explicitly by Results."""
    record = raw.get("fastest_lap") if isinstance(raw, dict) else None
    if not isinstance(record, dict):
        return None
    rider = record.get("rider")
    rider_name = (
        rider.get("full_name") if isinstance(rider, dict)
        else rider if isinstance(rider, str) else None
    )
    time = record.get("time") or record.get("lap_time")
    if not isinstance(rider_name, str) or not rider_name.strip() or not isinstance(time, str) or not time.strip():
        return None
    return {"rider": rider_name[:100], "time": time[:40]}



def _valid_lap_milliseconds(value: Any) -> int | None:
    """Parse only explicit classification best-lap times, not total race time."""
    if not isinstance(value, str):
        return None
    raw = value.strip().replace("'", ":")
    match = re.fullmatch(r"(?:(\d{1,2}):)?(\d{1,2})\.(\d{3})", raw)
    if not match:
        return None
    minutes = int(match.group(1) or 0)
    seconds = int(match.group(2))
    if seconds >= 60 or (minutes == 0 and seconds == 0):
        return None
    value_ms = (minutes * 60 + seconds) * 1000 + int(match.group(3))
    # Bike circuit lap, not a race duration or implausible telemetry.
    return value_ms if 15000 <= value_ms <= 600000 else None


def _classification_fastest_lap(raw: dict[str, Any]) -> dict[str, str] | None:
    """Find session-best explicitly measured rider best_lap values.

    Pulselive Results classification entries include best_lap: {number,time}.
    Do not consider 'time' on the classification row: in a race it is the
    full elapsed race time. If any ties exist, preserve source order.
    """
    classification = raw.get("classification") if isinstance(raw, dict) else None
    if not isinstance(classification, list):
        return None
    best: tuple[int, str, str] | None = None
    for entry in classification[:100]:
        if not isinstance(entry, dict):
            continue
        lap = entry.get("best_lap")
        rider = entry.get("rider")
        if not isinstance(lap, dict) or not isinstance(rider, dict):
            continue
        name = rider.get("full_name")
        time = lap.get("time")
        ms = _valid_lap_milliseconds(time)
        if not isinstance(name, str) or not name.strip() or ms is None:
            continue
        if best is None or ms < best[0]:
            best = (ms, name.strip()[:100], time.strip()[:40])
    if best is None:
        return None
    return {"rider": best[1], "time": best[2], "source": "classification_best_lap"}


def _official_record_fastest_lap(raw: dict[str, Any]) -> dict[str, str] | None:
    """Read the actual session's fastestLap record in Results classification.

    The modern race API exposes the session fastest lap in records, not in
    classification[].best_lap. Do NOT fall back to 'bestLap', 'poleLap' or
    'recordLap': they may refer to a previous season or the circuit record.
    Sprint classifications generally omit 'fastestLap'; return None.
    """
    records = raw.get("records") if isinstance(raw, dict) else None
    if not isinstance(records, list):
        return None
    for record in records[:30]:
        if not isinstance(record, dict) or record.get("type") != "fastestLap":
            continue
        rider = record.get("rider")
        lap = record.get("bestLap")
        if not isinstance(rider, dict) or not isinstance(lap, dict):
            continue
        name = rider.get("full_name")
        time = lap.get("time")
        if (not isinstance(name, str) or not name.strip() or
                _valid_lap_milliseconds(time) is None):
            continue
        return {
            "rider": name.strip()[:100],
            "time": time.strip()[:40],
            "source": "official_records_fastest_lap",
        }
    return None


def _session_fastest_lap(raw: dict[str, Any]) -> dict[str, str] | None:
    """Prefer explicit overall winner; otherwise use best lap per classified rider."""
    explicit = _explicit_fastest_lap(raw)
    if explicit and _valid_lap_milliseconds(explicit["time"]) is not None:
        return {**explicit, "source": "explicit_fastest_lap"}
    return _classification_fastest_lap(raw)


def _fastest_lap_diagnostic(raw: dict[str, Any]) -> dict[str, Any]:
    """Bounded, field-shape-only summary for troubleshooting missing laps.

    No raw responses, rider identities, URLs or lap-time samples are exposed.
    Numbers describe the one explicitly selected and completed session.
    """
    if not isinstance(raw, dict):
        return {"reason": "invalid_response", "entries": 0}
    entries = raw.get("classification")
    if not isinstance(entries, list):
        return {"reason": "classification_missing", "entries": 0}
    counts = {
        "entries": min(len(entries), 100),
        "best_lap_present": 0,
        "best_lap_time_present": 0,
        "best_lap_time_valid": 0,
        "best_lap_format_rejected": 0,
        "rider_name_missing": 0,
    }
    for entry in entries[:100]:
        if not isinstance(entry, dict):
            continue
        best_lap = entry.get("best_lap")
        if best_lap is None:
            continue
        counts["best_lap_present"] += 1
        value = best_lap.get("time") if isinstance(best_lap, dict) else None
        if value is None or value == "":
            continue
        counts["best_lap_time_present"] += 1
        if _valid_lap_milliseconds(value) is not None:
            counts["best_lap_time_valid"] += 1
        else:
            counts["best_lap_format_rejected"] += 1
        rider = entry.get("rider")
        if not isinstance(rider, dict) or not str(rider.get("full_name") or "").strip():
            counts["rider_name_missing"] += 1
    if counts["best_lap_present"] == 0:
        reason = "best_lap_absent"
    elif counts["best_lap_time_present"] == 0:
        reason = "best_lap_time_absent"
    elif counts["best_lap_time_valid"] == 0:
        reason = "best_lap_time_format"
    elif counts["rider_name_missing"] == counts["best_lap_time_valid"]:
        reason = "rider_identity_missing"
    else:
        reason = "lap_available"
    return {"reason": reason, **counts}


def _session_rows(raw: dict[str, Any]) -> list[dict[str, Any]]:
    classification = raw.get("classification") if isinstance(raw, dict) else None
    if not isinstance(classification, list):
        return []
    # The existing helper is used for current race results as well.
    normalized = parse_classification(classification)
    rows: list[dict[str, Any]] = []
    for item in normalized[:40]:
        if not isinstance(item, dict):
            continue
        rows.append({
            "position": item.get("position"),
            "rider": str(item.get("rider") or "")[:100],
            "nation": str(item.get("nation") or "")[:8],
            "team": str(item.get("team") or "")[:100],
            "time": str(item.get("time") or "")[:40],
            "gap": str(item.get("gap") or "")[:40],
            "status": str(item.get("status") or "")[:40],
            "points": item.get("points"),
        })
    return rows


async def _fetch_class(api: Any, event_id: str, category_id: str) -> dict[str, Any]:
    try:
        sessions = await api.async_get_sessions(event_id, category_id)
    except MotogpApiError as err:
        _LOGGER.debug("Past event sessions unavailable: %s", err)
        return {"status": "unavailable", "race": [], "sprint": [], "pole": None}
    selected = _pick_sessions(sessions)
    output: dict[str, Any] = {
        "status": "available" if selected else "unavailable",
        "race": [], "sprint": [], "pole": None, "analysis_documents": {},
    }
    for kind in ("race", "sprint", "q2"):
        session = selected.get(kind)
        if not session:
            continue
        document = analysis_pdf_from_session(session)
        if document:
            output["analysis_documents"][kind] = document
        try:
            response = await api.async_get_classification(str(session["id"]))
        except MotogpApiError as err:
            _LOGGER.debug("Past %s classification unavailable: %s", kind, err)
            continue
        rows = _session_rows(response)
        if kind in ("race", "sprint"):
            output.setdefault("lap_diagnostics", {})[kind] = _fastest_lap_diagnostic(response)
        if kind == "q2":
            # A verified P1 from official Q2, not a separately estimated lap.
            first = next((r for r in rows if str(r["position"]) == "1"), None)
            if first:
                # The provider may expose qualifying lap time under an
                # explicit best-lap field instead of a race-duration field.
                # Only use a value from the actual classified P1 rider.
                raw_first = next((
                    entry for entry in response.get("classification", [])
                    if isinstance(entry, dict) and str(entry.get("position")) == "1"
                ), None)
                raw_lap = (
                    raw_first.get("best_lap") or raw_first.get("best_time") or
                    raw_first.get("lap_time")
                ) if isinstance(raw_first, dict) else None
                if isinstance(raw_lap, dict):
                    raw_lap = raw_lap.get("time") or raw_lap.get("lap_time")
                time = first.get("time") or (
                    raw_lap.strip() if isinstance(raw_lap, str) else ""
                )
                if first.get("rider") and isinstance(time, str) and time.strip():
                    output["pole"] = {
                        "rider": first["rider"], "time": time[:40], "session": "Q2"
                    }
        else:
            output[kind] = rows
            if kind == "race":
                output["fastest_lap"] = _official_record_fastest_lap(response) or _session_fastest_lap(response)
            elif kind == "sprint":
                output["sprint_fastest_lap"] = _session_fastest_lap(response)
                if output["sprint_fastest_lap"] is None:
                    # No valid fastestLap record in Sprint Results. The
                    # official Classification PDF explicitly lists Fastest Lap;
                    # historical 'bestLap' circuit records are NOT substituted.
                    url = classification_pdf_from_session(session)
                    fetch_pdf = getattr(api, "async_get_official_pdf", None)
                    if url and callable(fetch_pdf):
                        try:
                            content = await fetch_pdf(url)
                            extracted = await asyncio.to_thread(
                                parse_sprint_fastest_pdf, content
                            )
                            if extracted:
                                output["sprint_fastest_lap"] = extracted
                        except Exception as err:  # noqa: BLE001 - optional PDF must never break race results
                            _LOGGER.debug(
                                "Official Sprint Classification PDF unavailable: %s",
                                type(err).__name__,
                            )
        # Extract a short theoretical summary only from this verified session's
        # own official Analysis PDF. No full-lap archive is exposed or persisted.
        fetch_pdf = getattr(api, "async_get_official_pdf", None)
        if document and callable(fetch_pdf):
            try:
                content = await fetch_pdf(document)
                laps = await asyncio.to_thread(
                    parse_analysis_pdf, content,
                    session_id=str(session["id"]), category=category_id,
                )
                computed = await asyncio.to_thread(
                    theoretical_session_lap, laps,
                    session_id=str(session["id"]), category=category_id,
                )
                # Require sufficient genuine timing coverage to avoid
                # silently presenting a partial report as the session ideal.
                if computed.get("available") and computed.get("valid_laps", 0) >= 5:
                    expected = (
                        output.get("pole") if kind == "q2" else
                        output.get("fastest_lap") if kind == "race" else
                        output.get("sprint_fastest_lap")
                    )
                    expected_ms = _valid_lap_milliseconds(
                        expected.get("time") if isinstance(expected, dict) else None
                    )
                    observed_ms = _valid_lap_milliseconds(
                        computed.get("fastest_actual_time")
                    )
                    # When an independently confirmed actual lap exists,
                    # insist that the Analysis PDF describes the same session.
                    if expected_ms is None or (
                        observed_ms is not None and abs(expected_ms - observed_ms) <= 10
                    ):
                        output.setdefault("theoretical_laps", {})[kind] = {
                            "available": True,
                            "theoretical_time": computed["theoretical_time"],
                            "fastest_actual_time": computed["fastest_actual_time"],
                            "gap_to_actual_ms": computed["gap_to_actual_ms"],
                            "valid_laps": computed["valid_laps"],
                            "source": "official_analysis_pdf",
                            "sectors": [
                                {key: sector[key] for key in
                                 ("sector", "time", "rider", "lap")}
                                for sector in computed["sectors"]
                            ],
                        }
                    else:
                        _LOGGER.debug(
                            "Official %s Analysis PDF fastest lap disagrees with Results",
                            kind,
                        )
            except Exception as err:  # noqa: BLE001 - optional PDF cannot break race results
                _LOGGER.debug(
                    "Official %s sector Analysis PDF unavailable: %s",
                    kind, type(err).__name__,
                )
    return output


async def fetch_event_results(coordinator: Any, event_id: str) -> dict[str, Any]:
    """Resolve category UUIDs from the current season; restrict to finished events."""
    event = next(
        (e for e in coordinator.static.get("events", []) if isinstance(e, dict)
         and str(e.get("id") or "") == event_id and not e.get("test")),
        None,
    )
    if event is None:
        raise ValueError("Event not in current season")
    end = parse_api_date(event.get("date_end"))
    if end is None or end.date() >= datetime.now(timezone.utc).date():
        raise ValueError("Event has not finished")
    categories = coordinator.static.get("categories", [])
    category_ids = {
        name: str(category.get("id"))
        for category in categories if isinstance(category, dict)
        for name in [_category_name(category.get("name"))]
        if name and category.get("id")
    }
    result: dict[str, Any] = {"event_id": event_id, "source": "pulselive_results", "categories": {}}
    for name in _CATEGORIES:
        cid = category_ids.get(name)
        if cid:
            result["categories"][name] = await _fetch_class(coordinator.api, event_id, cid)
    return result


@websocket_api.websocket_command({
    vol.Required("type"): COMMAND,
    vol.Required("event_id"): str,
})
@websocket_api.async_response
async def websocket_event_results(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    event_id = msg["event_id"].strip()
    if not event_id or len(event_id) > 128:
        connection.send_error(msg["id"], "invalid_event", "Invalid event identifier")
        return
    coordinators = list(hass.data.get(DOMAIN, {}).values())
    if len(coordinators) != 1:
        connection.send_error(msg["id"], "unavailable", "Expected one active MotoGP integration")
        return
    coordinator = coordinators[0]
    if coordinator.no_spoiler:
        connection.send_error(msg["id"], "spoiler_mode", "Results hidden in spoiler mode")
        return

    # Shared short-lived in-memory cache: no disk persistence or lap archive.
    now = asyncio.get_running_loop().time()
    cache = getattr(coordinator, "_event_results_cache", {})
    if not isinstance(cache, dict):
        cache = {}
    cached = cache.get(event_id)
    if cached and cached[0] > now:
        connection.send_result(msg["id"], cached[1])
        return
    try:
        response = await fetch_event_results(coordinator, event_id)
    except (ValueError, MotogpApiError, TypeError) as err:
        _LOGGER.debug("Event results unavailable: %s", err)
        connection.send_error(msg["id"], "not_available", "Event not available")
        return

    # Recheck access after the network calls, since spoiler mode may change.
    if coordinator.no_spoiler or not any(
        isinstance(e, dict) and str(e.get("id")) == event_id
        for e in coordinator.static.get("events", [])
    ):
        connection.send_error(msg["id"], "unavailable", "Event changed or spoiler enabled")
        return
    cache[event_id] = (now + _CACHE_SECONDS, response)
    # Bound cache to the season, and avoid retaining results for older seasons.
    if len(cache) > 30:
        cache = {event_id: cache[event_id]}
    coordinator._event_results_cache = cache
    connection.send_result(msg["id"], response)


def async_register_event_results(hass: HomeAssistant) -> None:
    """Register read-only WS event results; matches existing lap-history commands."""
    websocket_api.async_register_command(hass, websocket_event_results)
