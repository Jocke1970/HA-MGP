# Historical Timing – read-only document discovery (dev)

## Verified source
Official MotoGP timing reports include sprint/race lap analysis with lap time, sectors and speed. A 2026 Le Mans Sprint report also contains the sprint's official fastest lap and separate best speed reports. "Event Best Maximum Speed" is **not** the same as the max measured during that one sprint.

## Stage 1 – now implemented
- Use only a verified Pulselive session from an already allowlisted event and category.
- Discover only an *explicit* `session_files` Analysis link from that session; do not guess short event codes or construct candidate URLs.
- Require HTTPS, an official document host and an `Analysis.pdf` path.
- Surface a source link, not copied lap tables. No PDF is downloaded, archived or parsed.

## Stage 2 – NOT implemented
- Verify live session_files payloads against a real 2026 GP; there may be no Analysis link in some responses.
- Evaluate terms/licensing. Official 2026 MotoGP timing reports explicitly restrict reproduction, storage and transmission of their results without consent; do not silently crawl or archive.
- If permission/access allows, implement on-demand PDF parsing with verified rider number, session and lap identity; handle two-column PDF layout, out/in laps, asterisk-cancelled laps and incomplete rider entries.
- Race/Sprint fastest lap is the shortest **valid** lap in that session; never confuse it with Q2/pole or event-wide all-time records.
- Summarize **only the single highest speed per rider per session**, never a per-lap speed column in the UI.
- Preserve no-spoiler controls; no arbitrary URLs or client-supplied event/session IDs, and no persistent bulk cache.

## Fallback behavior
If an Analysis document is absent, indicate unavailable. Do not invent fastest laps or substitute a different session.
