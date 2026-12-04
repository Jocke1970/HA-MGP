# Theoretical best lap – design and safety contract

For **each separate verified session** (Q2, Sprint and Race) and category,
the *theoretical* lap combines the four best **valid** sector readings among
all riders (not necessarily the same rider, or even the same lap).

Show T1–T4 sector times, rider identity, lap number and their sum. Compare to
the fastest *actually completed* valid lap. Make the label **Teoretisk tid**,
never `official fastest lap`. A separate per-rider theoretical best can
be derived later using only one rider's rows, but must be labeled differently.

Implementation: `custom_components/motogp_sensor/theoretical_lap.py` is a
**pure calculation module** plus tests. It does NOT fetch/parse PDFs or expose
new data in HA until a source/permission-safe historical timing adapter is ready.
Inputs require explicit valid-lap flags and reconcile measured lap time to the
four sector splits within 0.010 sec. Cancelled or partial laps never contribute.

Highest speed: retain **one maximum speed in km/h per rider/session**, never
a per-lap speed column in the UI. Every computation is fenced to an explicitly
verified session ID and category.

Documentation source: official MotoGP Analysis PDFs contain columns
`Lap | Lap Time | T1 | T2 | T3 | T4 | Speed`. Analyze the actual source's
validity symbols before normalizing into this contract. Do not mix Q1/Q2,
Sprint and Race. License constraints described in historical-timing-analysis.md
remain in force.
