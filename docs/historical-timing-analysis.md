# Historical Timing – read-only document discovery (dev)

## Verified source
Official MotoGP timing reports include sprint/race lap analysis with lap time, sectors and speed. A 2026 Le Mans Sprint report also contains the sprint's official fastest lap and separate best speed reports. "Event Best Maximum Speed" is **not** the same as the max measured during that one sprint.

## Stage 1 – now implemented
- Use only a verified Pulselive session from an already allowlisted event and category.
- Discover only an *explicit* `session_files` Analysis link from that session; do not guess short event codes or construct candidate URLs.
- Require HTTPS, an official document host and an `Analysis.pdf` path.
- Surface a source link, not copied lap tables. No PDF is downloaded, archived or parsed.

## Stage 2 – Sprint fastest lap now implemented in dev

- Official Pulselive session metadata includes both `session_files.classification.url` and `session_files.analysis.url` for the verified, finished Valencia 2026 MotoGP Sprint.
- When the Sprint Results classification lacks `fastest_lap`, the backend may fetch **only its linked official `Classification.pdf`** over HTTPS from the approved MotoGP resource host. The PDF is read in memory with a strict byte limit and no redirects.
- The parser extracts only the explicit **Fastest Lap** row from the first two pages, including rider, lap number and time; it rejects Pole Position, Best Race Lap, and All-Time Lap Record.
- Verified against the real, two-page Valencia Sprint 2026 Classification PDF: **Marco Bezzecchi, lap 2, 1:28.888**. Source: MotoGP Tissot official timing.
- The HA result card already displays `sprint_fastest_lap` when supplied. No frontend layout changes required.
- Parser and WebSocket fallback regression tests run in Frontend CI; a transient on-demand PDF read is never a full historic lap archive.

## Stage 3 – theoretical Q2/Sprint/Race summary implemented in dev

The `analysis_sector_pdf.py` adapter parses only complete valid lap/sector
rows from a verified finished session's Analysis PDF, reconciles four splits
against the measured lap and ignores starred cancellations. The
`theoretical_lap.py` engine produces a four-sector ideal summary and best
actual lap, with each sector attributed to its original rider/lap.

The WebSocket result returns **only the theoretical summary** for each
session and its provenance, not all lap rows, PDF pages or bulk rider data.
7/7 Valencia 2026 Q2/Sprint/Race analyses validated against real official
reports in the read-only GitHub diagnostic. The user's on-demand Home
Assistant view remains subject to MotoGP timing rights restrictions.

### Future scope – complete rider lap archives not implemented
- Verify live session_files payloads against a real 2026 GP; there may be no Analysis link in some responses.
- Evaluate terms/licensing. Official 2026 MotoGP timing reports explicitly restrict reproduction, storage and transmission of their results without consent; do not silently crawl or archive.
- If permission/access allows, implement on-demand PDF parsing with verified rider number, session and lap identity; handle two-column PDF layout, out/in laps, asterisk-cancelled laps and incomplete rider entries.
- Race/Sprint fastest lap is the shortest **valid** lap in that session; never confuse it with Q2/pole or event-wide all-time records.
- Summarize **only the single highest speed per rider per session**, never a per-lap speed column in the UI.
- Preserve no-spoiler controls; no arbitrary URLs or client-supplied event/session IDs, and no persistent bulk cache.

## Fallback behavior
If an Analysis document is absent, indicate unavailable. Do not invent fastest laps or substitute a different session.
