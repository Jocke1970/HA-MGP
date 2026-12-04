"""Find verified MotoGP Analysis PDF metadata for a known session.

This resolver never constructs an event/session URL from guessed short codes,
fetches a PDF, or persists licensed timing records. It accepts explicit
PulseLive session_files links only and allows MotoGP's document hosts.
"""
from __future__ import annotations

from typing import Any
from urllib.parse import urlsplit

_HOSTS = frozenset({"resources.motogp.com", "resources.motogp.pulselive.com"})
_MAX_NODES = 30


def _official_analysis_url(candidate: Any) -> str | None:
    if not isinstance(candidate, str) or not 1 <= len(candidate) <= 1024:
        return None
    try:
        parts = urlsplit(candidate)
        if (parts.scheme != "https" or parts.hostname not in _HOSTS or
                parts.username or parts.password or parts.port is not None or
                parts.query or parts.fragment):
            return None
        if not parts.path.lower().endswith("/analysis.pdf"):
            return None
        if ".." in parts.path or "\\" in parts.path or "%2f" in parts.path.lower():
            return None
    except ValueError:
        return None
    return candidate


def analysis_pdf_from_session(session: dict[str, Any]) -> str | None:
    """Return a directly supplied official Analysis PDF, or None.

    Only entries with explicit 'analysis' labels are accepted. A generic
    'classification' PDF must not be reinterpreted as a lap analysis.
    """
    if not isinstance(session, dict):
        return None
    root = session.get("session_files")
    if not isinstance(root, (dict, list)):
        return None
    queue: list[tuple[str, Any]] = [("", root)]
    count = 0
    while queue and count < _MAX_NODES:
        label, value = queue.pop(0)
        count += 1
        if isinstance(value, dict):
            new_label = str(value.get("name") or value.get("type") or
                            value.get("title") or label).lower()
            for key, child in value.items():
                if key in ("name", "type", "title"):
                    continue
                queue.append((new_label if key in ("file", "url", "href") else str(key).lower(), child))
        elif isinstance(value, list):
            queue.extend((label, entry) for entry in value[:_MAX_NODES])
        elif "analysis" in label.lower():
            result = _official_analysis_url(value)
            if result:
                return result
    return None


def classification_pdf_from_session(session: dict[str, Any]) -> str | None:
    """Return only the official Classification PDF linked by this session."""
    if not isinstance(session, dict):
        return None
    files = session.get("session_files")
    if not isinstance(files, dict):
        return None
    item = files.get("classification")
    url = item.get("url") if isinstance(item, dict) else None
    if not isinstance(url, str) or not url.endswith("/Classification.pdf"):
        return None
    # Reuse the same host/URL safety rules as Analysis.
    # The path suffix is the only intentional difference.
    return (url if _official_analysis_url(
        url[:-len("Classification.pdf")] + "Analysis.pdf"
    ) else None)
