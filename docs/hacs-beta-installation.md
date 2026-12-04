# HA-MGP 2026.12.0b4 – installation och kontroll

1. Installera **`2026.12.0b4`** från HACS med betaversioner aktiverade efter publicering. Starta om Home Assistant och hårdladda med `Ctrl+Shift+R`.
2. Bekräfta **backend `2026.12.0b4`** och **frontend `0.3.0-dev.104`**.
3. Klicka på ett avslutat GP: detaljvyn ska visas **inline i kalenderkortet**, utan modal popup.
4. Kontrollera att podiumet och P1–P3 motsvarar resultatlistan och att snabbaste racevarv visas i headern när officiell data finns.
5. Kontrollera Pole/Q2, Sprint med ev. snabbaste sprintvarv, poäng, klassbyte MotoGP/Moto2/Moto3 och mobilvy.
6. Bekräfta att baninformation är utfällbar och att spoilerläget inte exponerar resultat.
7. Historiska varvtidslistor och toppfart är **inte** del av b4. Vid fel: rollback till **`2026.12.0b3`**. `main` lämnas orörd.
