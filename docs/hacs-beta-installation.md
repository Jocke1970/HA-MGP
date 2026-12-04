# HA-MGP 2026.12.0b6 – installation och kontroll

1. Välj **`2026.12.0b6`** i HACS med betaversioner aktiverade. Starta om Home Assistant och hårdladda med `Ctrl+Shift+R`.
2. Bekräfta **backend `2026.12.0b6`** och **frontend `0.3.0-dev.104`**. Beroendet `pypdf` ska installeras automatiskt; kontrollera HA-loggar vid installationsfel.
3. Öppna avslutade Valencia GP 2026. För MotoGP: kontrollera tvåkolumnsrutorna för Q2, Sprint och Race. Expandera alla och kontrollera T1–T4, förare, varvnummer och teoretisk tidsvinst.
4. I Moto2 och Moto3: kontrollera Q2 och Race; ingen Sprint-ruta ska visas.
5. Kontrollvärden för MotoGP Sprint: faktiskt `1:28.888` (Marco Bezzecchi), teoretiskt `1:28.828`. För Moto3 Race: faktiskt `1:37.219`, teoretiskt `1:36.886`.
6. Om ett PDF-dokument saknas eller om tiderna inte kan valideras visas `Ej tillgänglig`, aldrig en gissning. Resultatrutan och no-spoiler ska förbli funktionella.
7. Vid problem: rollback till **`2026.12.0b5`**. `main` förblir oförändrad.
