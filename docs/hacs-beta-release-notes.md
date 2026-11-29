# HA-MGP 2026.11.0b55 – API-verktygets klassväljare

**HACS beta:** `2026.11.0b55` · **Frontend:** `0.3.0-dev.101`

- Åtgärdar att klassväljaren under API-verktyg hoppar tillbaka till MotoGP när Moto2 eller Moto3 väljs.
- Native Results-session-väljaren kan nu slutföra sitt val innan kortet ritas om.
- Regressionstester omfattar byte MotoGP → Moto2 → Moto3, återrendering och korrekt Results-UUID.
- Alla förbättringar från b54 finns kvar: gröna/gula POS-pilar, Open-Meteo och timingdiagnostik.
- Inga ändringar i API-polling eller timinginspelning.

**Test:** Uppgradera till b55, starta om Home Assistant, hårdladda webbläsaren och välj Moto2/Moto3 under API-verktyg. Result-sessionerna ska följa vald klass utan att menyn hoppar tillbaka.

**Rollback:** `2026.11.0b54`. `main` oförändrad.
