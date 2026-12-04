"""On-demand extraction of an official Sprint's *Fastest Lap* summary.

Only the explicit Fastest Lap row of the official Classification PDF is
accepted. The *Best Race Lap*, *Pole Position* and historical track records
must NEVER be interpreted as the session's fastest lap.

No document archive, full rider table or raw PDF is saved.
"""
from __future__ import annotations

from io import BytesIO
import re
from typing import Any

_FASTEST = re.compile(
    r"Fastest\s+Lap:\s*Lap\s+(?P<lap>\d{1,3})\s+"
    r"(?P<rider>[A-Za-zÀ-ÿ.\-' ]{4,70}?)\s+"
    r"(?P<time>\d{1,2}[':]\d{2}\.\d{3})", re.I
)


def parse_sprint_fastest_text(text: str) -> dict[str, Any] | None:
    """Parse only a real Sprint 'Fastest Lap' row from extracted PDF text."""
    if not isinstance(text, str) or not text or len(text) > 250000:
        return None
    if "SPRINT" not in text.upper() or "FASTEST LAP" not in text.upper():
        return None
    for line in text.splitlines():
        if "Fastest Lap:" not in line:
            continue
        match = _FASTEST.search(line)
        if not match:
            continue
        name = " ".join(match.group("rider").split())
        if len(name.split()) < 2:
            continue
        number = int(match.group("lap"))
        minute, fraction = match.group("time").replace("'", ":").split(":")
        second, milli = fraction.split(".")
        total = (int(minute) * 60 + int(second)) * 1000 + int(milli)
        if not (1 <= number <= 500 and 15000 <= total <= 600000 and int(second) < 60):
            continue
        return {
            "rider": name[:100],
            "time": f"{int(minute):02}:{int(second):02}.{milli}",
            "lap": number,
            "source": "official_sprint_classification_pdf",
        }
    return None


def parse_sprint_fastest_pdf(content: bytes) -> dict[str, Any] | None:
    """Extract first two pages transiently; return only a validated lap."""
    if not isinstance(content, bytes) or len(content) > 1500000 or not content.startswith(b"%PDF"):
        return None
    # Lazy import: optional while the source adapter is under verification.
    from pypdf import PdfReader

    reader = PdfReader(BytesIO(content), strict=True)
    if not 1 <= len(reader.pages) <= 8:
        return None
    first_two = "\n".join(
        page.extract_text(extraction_mode="layout") or ""
        for page in reader.pages[:2]
    )
    return parse_sprint_fastest_text(first_two)
