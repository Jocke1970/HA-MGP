"""On-demand, bounded first-lap diagnostics using the existing Pulselive poll.

No extra HTTP requests. Every persisted rider value is allowlisted; sector-like
raw fields are captured only with TV delay disabled and ready.
"""
from __future__ import annotations

import json
import os
import re
import threading
from collections import deque
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

_ACTIVE = {"I", "S", "R", "D"}
_FIELD = re.compile(r"(?:sector|split|intermediate|interval|int[1-4]|checkpoint|part_time)", re.I)
_IDENT = re.compile(r"^[A-Za-z0-9._-]{1,80}$")
_RIDER_KEYS = ("rider_id", "number", "position", "num_lap", "last_lap",
               "lap_time", "last_lap_time", "gap_first", "gap_prev",
               "on_pit", "status_id")
_MAX_SECONDS = 2 * 3600
_MAX_BYTES = 16 * 1024 * 1024


def _safe_key(value: Any) -> str:
    value = str(value or "").strip()
    return value if _IDENT.fullmatch(value) else ""


def _scalar(value: Any) -> str | int | float | bool | None:
    if isinstance(value, bool):
        return value
    if isinstance(value, (int, float)):
        return value if abs(value) < 1e9 else None
    if isinstance(value, str) and len(value) <= 64:
        return value
    return None


def _capture_payload(live: dict, now: datetime, raw: dict | None = None) -> dict:
    result: dict[str, Any] = {
        "observed_utc": now.isoformat(),
        "event_id": _safe_key(live.get("event_id")),
        "category": str(live.get("category") or "")[:20],
        "session_id": _safe_key(live.get("session_id")),
        "session": str(live.get("session_shortname") or "")[:20],
        "status": str(live.get("session_status_id") or "")[:5],
        "num_laps": _scalar(live.get("num_laps")),
        "remaining": _scalar(live.get("remaining")),
        "tv_delay_ready": True,
        "riders": [],
    }
    raw_riders = raw.get("rider", {}) if isinstance(raw, dict) else {}
    field_names: set[str] = set()
    for r in (live.get("riders") or [])[:50]:
        if not isinstance(r, dict):
            continue
        row = {k: v for k in _RIDER_KEYS if (v := _scalar(r.get(k))) is not None}
        rid = str(r.get("rider_id") or "")
        if isinstance(raw_riders, dict):
            matches = [item for item in raw_riders.values()
                       if isinstance(item, dict) and str(item.get("rider_id") or "") == rid]
            if len(matches) == 1:
                extra: dict[str, Any] = {}
                for key, value in matches[0].items():
                    if isinstance(key, str) and len(key) <= 64 and _FIELD.search(key):
                        field_names.add(key)
                        scalar = _scalar(value)
                        if scalar is not None:
                            extra[key] = scalar
                if extra:
                    row["candidate_fields"] = dict(list(extra.items())[:24])
        result["riders"].append(row)
    result["candidate_field_names"] = sorted(field_names)[:60]
    return result


class TimingCapture:
    """One idempotent writer per integration; prebuffer and session fencing."""

    def __init__(self, root: str | Path):
        self.root = Path(root) / "api_diagnostics" / "first_laps"
        self.buffer: deque[dict] = deque(maxlen=50)
        self.lock = threading.RLock()
        self.active = False
        self.key: tuple[str, str, str] | None = None
        self.method = ""
        self.started: datetime | None = None
        self.finished: datetime | None = None
        self.path: Path | None = None
        self.rows = 0
        self.bytes_written = 0
        self._eligible_since: datetime | None = None
        self._eligible_key: tuple[str, str, str] | None = None
        self._suppressed_key: tuple[str, str, str] | None = None
        self._last_fingerprint: str | None = None

    def status(self) -> dict:
        return {"active": self.active, "method": self.method,
                "session_id": self.key[2] if self.key else "",
                "category": self.key[1] if self.key else "",
                "rows": self.rows, "started_utc": self.started.isoformat() if self.started else None}

    def _identity(self, live: dict | None) -> tuple[str, str, str] | None:
        if not isinstance(live, dict):
            return None
        vals = tuple(_safe_key(live.get(k)) for k in ("event_id", "category", "session_id"))
        return vals if all(vals) else None

    def start(self, live: dict | None, now: datetime, method: str = "manual") -> dict:
        with self.lock:
            if self.active:
                return self.status()
            key = self._identity(live)
            if not key:
                raise ValueError("No verified current session")
            if live.get("tv_delay_ready") is not True:
                raise ValueError("TV delay is not ready")
            self.active = True
            self.key = key
            self.method = method
            self.started = now
            self.finished = None
            self.rows = 0
            self.bytes_written = 0
            self._last_fingerprint = None
            self._eligible_since = None
            self._eligible_key = key
            filename = now.strftime("%Y%m%dT%H%M%SZ") + "-" + "-".join(key) + ".jsonl"
            self.path = self.root / filename
            return self.status()

    def stop(self) -> dict:
        with self.lock:
            if self.active:
                self._suppressed_key = self.key
            self.active = False
            self._eligible_since = None
            return self.status()

    def observe(self, live: dict | None, now: datetime, *,
                raw: dict | None = None, auto: bool = True) -> list[dict]:
        """Run within the coordinator loop; returns rows for executor persistence."""
        with self.lock:
            key = self._identity(live)
            ready = isinstance(live, dict) and live.get("tv_delay_ready") is True
            current = ready and key is not None and live.get("session_status_id") in _ACTIVE
            if ready and key:
                # The prebuffer is deliberately held in memory only.
                self.buffer.append(_capture_payload(live, now, raw))
                cutoff = now - timedelta(minutes=2)
                while self.buffer and datetime.fromisoformat(self.buffer[0]["observed_utc"]) < cutoff:
                    self.buffer.popleft()
            if not self.active:
                if key != self._eligible_key:
                    self._eligible_since = None
                    self._eligible_key = key
                if auto and current and key != self._suppressed_key:
                    if self._eligible_since is None:
                        self._eligible_since = now
                    elif now - self._eligible_since >= timedelta(seconds=20):
                        self.start(live, now, "automatic")
                        result = [r for r in self.buffer if
                                  (r["event_id"], r["category"], r["session_id"]) == key]
                        self.buffer.clear()
                        return result
                else:
                    self._eligible_since = None
                return []
            if key != self.key:
                # No cross-session data; never guess which session follows.
                self.stop()
                return []
            if self.started and (now-self.started).total_seconds() > _MAX_SECONDS:
                self.stop()
                return []
            if not ready:
                return []
            if current:
                self.finished = None
            elif live.get("session_status_id") in ("F", "C"):
                self.finished = self.finished or now
                if now-self.finished >= timedelta(minutes=5):
                    self.stop()
                    return []
            row = _capture_payload(live, now, raw)
            fingerprint = json.dumps({k:v for k,v in row.items() if k != "observed_utc"}, sort_keys=True)
            if fingerprint == self._last_fingerprint:
                return []
            self._last_fingerprint = fingerprint
            return [row]

    def flush_prebuffer(self) -> list[dict]:
        with self.lock:
            if not self.active or not self.key:
                return []
            rows = [r for r in self.buffer if
                    (r["event_id"], r["category"], r["session_id"]) == self.key]
            self.buffer.clear()
            return rows

    def write(self, records: list[dict]) -> None:
        if not records:
            return
        with self.lock:
            if self.path is None:
                return
            if self.root.is_symlink() or self.path.is_symlink():
                raise ValueError("Capture path must not be a symlink")
            self.root.mkdir(parents=True, exist_ok=True)
            flags = os.O_APPEND | os.O_CREAT | os.O_WRONLY
            if hasattr(os, "O_NOFOLLOW"):
                flags |= os.O_NOFOLLOW
            fd = os.open(self.path, flags, 0o600)
            with os.fdopen(fd, "a", encoding="utf-8") as file:
                for record in records:
                    line = json.dumps(record, ensure_ascii=False, separators=(",", ":")) + "\n"
                    encoded = line.encode("utf-8")
                    if self.bytes_written + len(encoded) > _MAX_BYTES:
                        self.active = False
                        break
                    file.write(line)
                    self.bytes_written += len(encoded)
                    self.rows += 1
