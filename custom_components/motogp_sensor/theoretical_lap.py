"""Calculate a source-honest theoretical best lap for ONE verified session.

Input is normalized, already-authorized timing data (not arbitrary API/PDF text).
Only complete, explicitly VALID laps contribute sectors and top speeds.
Never combine riders/classes/sessions. No archive or PDF download occurs here.
"""
from __future__ import annotations

import math
from typing import Any


def _seconds(value: Any) -> int | None:
    """Parse numeric seconds or M:SS.mmm to integer milliseconds."""
    if isinstance(value, bool):
        return None
    if isinstance(value, (int, float)):
        if not math.isfinite(value) or value <= 0:
            return None
        return round(value * 1000)
    if not isinstance(value, str) or not value.strip():
        return None
    raw = value.strip().replace("'", ":")
    parts = raw.split(":")
    if len(parts) not in (1, 2):
        return None
    try:
        if len(parts) == 2:
            if not parts[0].isdigit():
                return None
            minutes = int(parts[0])
            seconds = float(parts[1])
            if not (0 <= seconds < 60):
                return None
            total = minutes * 60 + seconds
        else:
            total = float(parts[0])
        if not math.isfinite(total) or total <= 0 or total > 3600:
            return None
        return round(total * 1000)
    except ValueError:
        return None


def _time(ms: int) -> str:
    minutes, rem = divmod(ms, 60000)
    sec, milli = divmod(rem, 1000)
    return f"{minutes}:{sec:02}.{milli:03}" if minutes else f"{sec}.{milli:03}"


def theoretical_session_lap(
    laps: list[dict[str, Any]], *, session_id: str, category: str
) -> dict[str, Any]:
    """Sum fastest valid T1–T4, including winner identity per sector.

    A theoretical best may combine different riders and laps. It must not be
    presented as an official lap record. Missing or cancelled sectors cause
    output status 'unavailable' (no partial synthetic lap).
    """
    if not session_id or not category or not isinstance(laps, list) or len(laps) > 20000:
        raise ValueError("Invalid session identity or number of laps")
    best: list[tuple[int, str, str, int] | None] = [None] * 4
    actual: tuple[int, str, int] | None = None
    highest_speed: dict[str, float] = {}
    valid_laps = 0
    for row in laps:
        if not isinstance(row, dict):
            continue
        if row.get("session_id") != session_id or row.get("category") != category:
            continue
        # The PDF parser must make cancellation/validity explicit.
        if row.get("valid") is not True:
            continue
        rider_id = str(row.get("rider_id") or "").strip()
        rider = str(row.get("rider") or "").strip()
        lap_number = row.get("lap")
        sectors = row.get("sectors")
        if (not rider_id or not rider or len(rider_id) > 128 or
                not isinstance(lap_number, int) or isinstance(lap_number, bool) or
                not 1 <= lap_number <= 500 or not isinstance(sectors, (list, tuple)) or
                len(sectors) != 4):
            continue
        parsed = [_seconds(x) for x in sectors]
        if any(x is None for x in parsed):
            continue
        measured = _seconds(row.get("lap_time"))
        total = sum(parsed)
        # Exclude malformed/partial rows or timing that cannot reconcile.
        if measured is None or abs(measured - total) > 10:
            continue
        valid_laps += 1
        if actual is None or (measured, rider_id, lap_number) < actual:
            actual = (measured, rider_id, lap_number)
        for i, t in enumerate(parsed):
            old = best[i]
            if old is None or (t, rider_id, lap_number) < (old[0], old[1], old[3]):
                best[i] = (t, rider_id, rider, lap_number)
        speed = row.get("speed_kmh")
        if isinstance(speed, (int, float)) and not isinstance(speed, bool) and math.isfinite(speed) and 0 < speed < 500:
            highest_speed[rider_id] = max(float(speed), highest_speed.get(rider_id, 0.0))
    if not all(best):
        return {"available": False, "session_id": session_id, "category": category,
                "valid_laps": valid_laps, "sectors": [], "top_speed_by_rider": highest_speed}
    total = sum(item[0] for item in best)
    return {
        "available": True, "session_id": session_id, "category": category,
        "valid_laps": valid_laps, "theoretical_ms": total,
        "theoretical_time": _time(total),
        "fastest_actual_time": _time(actual[0]) if actual else None,
        "gap_to_actual_ms": (actual[0] - total) if actual else None,
        "sectors": [
            {"sector": i + 1, "ms": item[0], "time": _time(item[0]),
             "rider_id": item[1], "rider": item[2], "lap": item[3]}
            for i, item in enumerate(best)
        ],
        "top_speed_by_rider": highest_speed,
    }
