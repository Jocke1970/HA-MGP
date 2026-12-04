# HA-MGP 2026.12.0b7 – installation och kontroll

1. Installera **`2026.12.0b7`** via HACS (betaversioner aktiverade). Starta om HA och hårdladda med `Ctrl+Shift+R`.
2. Bekräfta **backend `2026.12.0b7`** och **frontend `0.3.0-dev.104`**. B7 ändrar ingen frontend-JavaScript.
3. Öppna Misano 2026, MotoGP → Pole (Q2): faktisk **`1:29.982`**, teoretisk **`1:29.882`**. Expandera rutan och kontrollera S1–S4.
4. Kontrollera Qatar Q2/Sprint/Race och Valencia MotoGP/Moto2/Moto3. De får inte förlora tidigare verifierade idealvarv.
5. Strukna sektorer (`*`) och depåpassage (`P`) räknas aldrig med. Vid otillräckliga data visas `Ej tillgänglig`.
6. Vid fel: rollback till **`2026.12.0b6`**. `main` är oförändrad.
