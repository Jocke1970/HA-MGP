"""Conservative one-session MotoGP Analysis PDF sector reader.

Returns only complete, reconciled, non-cancelled laps to the separate
theoretical_lap engine. No PDF text, document bytes or full lap tables
are included in the websocket payload or stored on disk.
"""
from __future__ import annotations

from io import BytesIO
import re
from typing import Any

_LAP_TIME = re.compile(r"^[0-9]{1,2}[':][0-5][0-9]\.[0-9]{3}\*?$")
_NAME = re.compile(r"^[A-ZÀ-Þ][a-zà-ÿ]+(?: [A-ZÀ-Þ][a-zà-ÿ]+)* (?:[A-ZÀ-Þ]{2,}|[A-ZÀ-Þ]'[A-ZÀ-Þ]{2,})(?: [A-ZÀ-Þ]{2,}){0,2}$")
_CLOCK = re.compile(r"^(\d{1,2})[':]([0-5]\d)\.(\d{3})$")
_NUM = re.compile(r"^\d{2,3}\.\d{1,3}\*?$")
_JOIN = re.compile(r"(\d{3}\.\d)(\d{2}\.\d{3})")


def _milliseconds(text: str) -> int | None:
    m = _CLOCK.fullmatch(text)
    if not m:
        return None
    ms = (int(m[1]) * 60 + int(m[2])) * 1000 + int(m[3])
    return ms if 15000 <= ms <= 600000 else None


def _read_fragments(page: Any) -> list[tuple[float, float, str]]:
    result: list[tuple[float, float, str]] = []

    def visitor(raw, cm, tm, font, font_size):
        text = str(raw or "").strip()
        if text:
            result.append((round(float(tm[4]), 1), round(float(tm[5]), 1), text))

    page.extract_text(visitor_text=visitor)
    return result


def _parse_page(page: Any, session_id: str, category: str) -> list[dict[str, Any]]:
    items = _read_fragments(page)
    rows: list[dict[str, Any]] = []
    rider = ""
    for i, (x, y, value) in enumerate(items):
        name = " ".join(value.split())
        # Rider names appear in their own fragment, shortly before the
        # Runs= declaration. Footer's Fastest Lap rider is not a new block.
        if _NAME.fullmatch(name) and any(
            "Runs=" in items[k][2] for k in range(i + 1, min(i + 8, len(items)))
        ):
            rider = name
            continue
        if not rider or not _LAP_TIME.fullmatch(value) or _milliseconds(value.rstrip("*")) is None:
            continue
        # Table lap-time column: x ~= 59 (left) or x ~= 331 (right).
        # Excludes separately printed fastest-lap footer on each page.
        if not (50 <= x <= 80 or 315 <= x <= 350):
            continue
        # Lap number is emitted after lap time at the same row y.
        lap_index = next((
            j for j in range(i + 1, min(i + 4, len(items)))
            if items[j][2].isdigit() and 1 <= int(items[j][2]) <= 500
            and abs(items[j][1] - y) < 1.6
        ), None)
        if lap_index is None:
            continue
        lap = int(items[lap_index][2])
        fragments: list[str] = []
        for j in range(lap_index + 1, min(i + 9, len(items))):
            nx, ny, raw = items[j]
            if _LAP_TIME.fullmatch(raw) or "Runs=" in raw or "Fastest Lap:" in raw:
                break
            if (ny != 0 and abs(ny - y) > 2.0) and fragments:
                break
            fragments.append(raw)
        raw_data = " ".join(fragments)
        # PDF text chunks can glue e.g. '332.123.233' = 332.1 km/h
        # followed by 23.233 seconds; distinguish using precision.
        raw_data = _JOIN.sub(r"\1 \2", raw_data)
        # The source sometimes emits cancellation and pit markers as
        # independent text fragments (not appended to the lap/sector token).
        # Inspect the complete row segment before filtering numeric values.
        # Never use an in-lap or a cancelled sector to form an ideal lap.
        annotations = re.findall(r"(?<![A-Za-z])(?:\\*|P)(?![A-Za-z])", raw_data)
        parts = [piece for piece in raw_data.split() if _NUM.fullmatch(piece)]
        if (len(parts) != 5 or "*" in value or annotations or
                any("*" in p for p in parts)):
            continue
        speeds = [float(p) for p in parts if float(p) >= 100]
        sectors = [p for p in parts if float(p) < 100 and re.fullmatch(r"\d{2}\.\d{3}", p)]
        if len(speeds) != 1 or len(sectors) != 4:
            continue
        measured = _milliseconds(value)
        total = sum(round(float(p) * 1000) for p in sectors)
        if measured is None or abs(measured - total) > 10:
            continue
        rows.append({
            "session_id": session_id, "category": category,
            "rider_id": rider.casefold(), "rider": rider,
            "lap": lap, "lap_time": value.replace("'", ":"),
            "sectors": sectors, "speed_kmh": speeds[0], "valid": True,
        })
    return rows


def parse_analysis_pdf(content: bytes, *, session_id: str, category: str) -> list[dict[str, Any]]:
    """Parse only bounded official text data from a single Analysis PDF."""
    if (not session_id or not category or not isinstance(content, bytes) or
            len(content) > 1500000 or not content.startswith(b"%PDF")):
        return []
    from pypdf import PdfReader

    reader = PdfReader(BytesIO(content), strict=True)
    if not 1 <= len(reader.pages) <= 24:
        return []
    pages: list[dict[str, Any]] = []
    for page in reader.pages:
        pages.extend(_parse_page(page, session_id, category))
        if len(pages) > 4000:
            return []
    # De-duplicate page-split rows only if they agree; reject ambiguity.
    seen: dict[tuple[str, int], dict[str, Any]] = {}
    for row in pages:
        key = (row["rider_id"], row["lap"])
        if key in seen and seen[key] != row:
            return []
        seen[key] = row
    return list(seen.values())
