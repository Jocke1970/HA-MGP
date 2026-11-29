# HA-MGP 2026.11.0b61 – korrekt tidsangivelse för banväder

**HACS beta:** `2026.11.0b61` · **Frontend:** `0.3.0-dev.104`

- Result API:s sessionsväder saknar verifierad mättidsstämpel. Första hämtning efter omstart är en baslinje, inte en observerad förändring.
- `checked_at`, `last_success_at` och `first_seen_at` skiljs nu från `updated_at` som endast registreras efter jämförelse med tidigare data.
- UI skriver tydligt att tid för mätning/senaste förändring är okänd om ingen förändring observerats, och visar Open-Meteo-modellen som separat fallback.
- Regressionstest täcker omstart och upprepade identiska värden.
- b60:s VM-ställning, liveprognoser och slutmedaljer samt b59:s POS-färger bevaras.

**Test:** Kontrollera vid omstart att ett oförändrat WUP-väder inte får en ny observerad ändringstid. Kontrollera korrekt fallback och växling vid verklig förändring.

**Rollback:** `2026.11.0b60`. `main` orörd.
