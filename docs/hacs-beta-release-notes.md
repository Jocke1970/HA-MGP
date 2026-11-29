# HA-MGP 2026.11.0b59 – tydligare positionsförändringar

**HACS beta:** `2026.11.0b59` · **Frontend:** `0.3.0-dev.102`

- POS-cellen får grön bakgrund vid vunna placeringar och gul bakgrund vid förlorade placeringar.
- Positionspilen och förändringssiffran ökar från 10 till 14 px och är fortsatt fetstil (900).
- Oförändrade positioner behåller neutral styling; avslutade race och pallmedaljer påverkas inte.
- b58:s rekordkandidater och b57:s timing-/poänglogik behålls.

**Test:** Uppgradera i HACS, starta om Home Assistant och hårdladda webbläsaren. Under pågående race kontrollera POS-färg för upp-/nedflyttningar och att uppdateringarna inte ändras felaktigt efter målgång.

**Rollback:** `2026.11.0b58`. `main` orörd.
