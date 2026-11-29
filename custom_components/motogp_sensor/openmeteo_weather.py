"""Open-Meteo forecast keyed to a verified circuit, never to the user's location.

No API key or Home Assistant weather entity is required. Forecast values are
model estimates, NOT observed track conditions. Keep the two sources separate.
"""
from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Any

# Initial verified pilot; extend with sourced coordinates for future circuits.
# Circuit Ricardo Tormo: 39.485833, -0.628056 (Cheste, Spain).
CIRCUITS = {
    "valencia": {
        "names": ("ricardo tormo", "cheste", "circuito de valencia"),
        "latitude": 39.485833,
        "longitude": -0.628056,
        "source": "https://app.myracingcareer.com/en/track/vcn/",
    },
}
HOURLY = ("temperature_2m", "relative_humidity_2m", "precipitation_probability",
          "precipitation", "weather_code", "wind_speed_10m", "wind_direction_10m")
CURRENT = ("temperature_2m", "relative_humidity_2m", "weather_code",
           "wind_speed_10m", "wind_direction_10m", "precipitation")


def circuit_location(name: str | None) -> dict[str, Any] | None:
    text = str(name or "").casefold()
    matches = [
        {"id": key, **data} for key, data in CIRCUITS.items()
        if any(alias in text for alias in data["names"])
    ]
    return matches[0] if len(matches) == 1 else None


def forecast_parameters(location: dict[str, Any]) -> dict[str, str | float | int]:
    return {
        "latitude": location["latitude"], "longitude": location["longitude"],
        "current": ",".join(CURRENT), "hourly": ",".join(HOURLY),
        "timezone": "UTC", "forecast_days": 7,
    }


def _hourly_rows(data: dict[str, Any]) -> list[dict[str, Any]]:
    hourly = data.get("hourly")
    if not isinstance(hourly, dict) or not isinstance(hourly.get("time"), list):
        return []
    rows: list[dict[str, Any]] = []
    for i, stamp in enumerate(hourly["time"][:168]):
        try:
            when = datetime.fromisoformat(str(stamp).replace("Z", "+00:00"))
            if when.tzinfo is None:
                when = when.replace(tzinfo=timezone.utc)
            when = when.astimezone(timezone.utc)
        except (ValueError, TypeError):
            continue
        row = {"time_utc": when.isoformat()}
        for name in HOURLY:
            col = hourly.get(name)
            row[name] = col[i] if isinstance(col, list) and i < len(col) else None
        rows.append(row)
    return rows


def _session_time(session: dict[str, Any]) -> datetime | None:
    raw = session.get("date_utc")
    if not isinstance(raw, str) or not raw:
        return None
    try:
        when = datetime.fromisoformat(raw.replace("Z", "+00:00"))
        return when.astimezone(timezone.utc) if when.tzinfo else None
    except ValueError:
        return None


def normalise_forecast(
    data: dict[str, Any], *, event_id: str, circuit: dict[str, Any],
    sessions: list[dict[str, Any]], fetched_at: datetime,
) -> dict[str, Any]:
    """Build bounded, source-labelled UTC per-session estimates.

    A session's start hour is used; probability is per hour, not cumulative
    probability of rain over a multi-hour race.
    """
    rows = _hourly_rows(data)
    if not rows:
        raise ValueError("Open-Meteo response has no usable hourly values")
    estimates = []
    seen = set()
    for session in sessions:
        if not isinstance(session, dict):
            continue
        start = _session_time(session)
        if start is None:
            continue
        identity = (str(session.get("category") or ""),
                    str(session.get("type") or session.get("name") or ""),
                    start.isoformat())
        if identity in seen:
            continue
        seen.add(identity)
        # Open-Meteo hourly timestamps label forecast hour starting at HH:00.
        forecast_hour = start.replace(minute=0, second=0, microsecond=0)
        weather = next((r for r in rows if r["time_utc"] == forecast_hour.isoformat()), None)
        if weather is None:
            continue
        estimates.append({
            "category": identity[0], "name": session.get("name") or session.get("type"),
            "session_id": str(session.get("id") or ""),
            "scheduled_start_utc": start.isoformat(),
            **{name: weather.get(name) for name in HOURLY},
            "forecast_hour_utc": forecast_hour.isoformat(),
        })
    current = data.get("current") if isinstance(data.get("current"), dict) else {}
    return {
        "source": "open_meteo", "kind": "model_forecast",
        "event_id": str(event_id), "circuit_id": circuit["id"],
        "circuit": circuit["names"][0], "latitude": circuit["latitude"],
        "longitude": circuit["longitude"], "fetched_at": fetched_at.isoformat(),
        "current": {name: current.get(name) for name in CURRENT},
        "current_time": current.get("time"),
        "sessions": estimates,
    }
