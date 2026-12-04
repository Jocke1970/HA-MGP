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

## Inline UI contract (dev)

The calendar result detail now renders a paired **actual vs theoretical** comparison in each session:

- **Race**: directly under the podium in the GP header.
- **Sprint**: inside the existing Sprint tile below its winner (MotoGP only).
- **Q2**: inside the Pole tile, preserving the existing verified Q2 indicator.
- Clicking the comparison's native `<details>` summary expands T1–T4 with sector time, rider name and lap number in place. No popup.
- Missing analysis shows **Ej tillgänglig** and a source-missing explanation instead of synthesizing timing values. The actual lap from Pulselive or the official Sprint Classification PDF remains usable.

The future server response for one class may include:

```json
{
  "theoretical_laps": {
    "race": {
      "available": true,
      "theoretical_time": "1:28.400",
      "gap_to_actual_ms": 1711,
      "sectors": [
        {"sector": 1, "time": "21.200", "rider": "Rider A", "lap": 3},
        {"sector": 2, "time": "21.300", "rider": "Rider B", "lap": 5},
        {"sector": 3, "time": "22.200", "rider": "Rider C", "lap": 7},
        {"sector": 4, "time": "23.700", "rider": "Rider D", "lap": 4}
      ]
    }
  }
}
```

**Example values only, from regression fixtures – not a real race.** The same
contract may include `q2` and `sprint` separately. The backend must compute
and validate these values from official Analysis source, enforce the session
and class boundary, and never expose sector data while no-spoiler is enabled.
The UI does not itself fetch PDF sectors, perform synthetic calculations, or
assert that theoretical times are available. The analysis importer remains
the next separate development step.
