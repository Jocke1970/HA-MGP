# HA-MGP 2026.12.0b2 – installation och kontroll

1. Installera **`2026.12.0b2`** från HACS beta efter publicering. Starta om Home Assistant och hårdladda med `Ctrl+Shift+R`.
2. Bekräfta **backend `2026.12.0b2`** och **frontend `0.3.0-dev.104`**.
3. Öppna kalendern för 2026 och kontrollera VM-ställningen. Om data saknas ska ett tydligt meddelande visas, inte en osynlig sektion.
4. Öppna ett avslutat GP för MotoGP, Moto2 och Moto3. Kontrollera pole/Q2 med korrekt källstatus; `Kvaldata saknas` betyder att integrationens hämtning inte gav tillräcklig information.
5. Kontrollera podium 1–3, snabbaste racevarv och poängkolumn i resultatlistan där källan har levererat uppgifterna.
6. Kontrollera 2027 GP-/testkort, historik och befintligt no-spoiler/TV-delay.
7. Vid fel: rollback till **`2026.12.0b1`**. `main` lämnas orörd.
