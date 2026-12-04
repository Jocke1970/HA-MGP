# HA-MGP 2026.12.0b5 – installation och kontroll

1. Installera **`2026.12.0b5`** från HACS med betaversioner aktiverade efter publicering. Starta om Home Assistant och hårdladda med `Ctrl+Shift+R`.
2. Bekräfta **backend `2026.12.0b5`** och **frontend `0.3.0-dev.104`**.
3. Öppna avslutat GP i MotoGP. Kontrollera vinnare, podium, Pole/Q2 och snabbaste **racevarv under pallen**.
4. Kontrollera **Sprintvinnare** och **snabbaste sprintvarv** i Sprint-rutan (visas endast där källdatan finns).
5. Växla till Moto2 och Moto3. Kontrollera att podium/Q2/race och snabbaste varv kommer från respektive klass; ingen MotoGP-sprintdata får läcka.
6. Om snabbaste varv fortfarande saknas, behöver motsvarande sessionsklassificering inspekteras. Visa aldrig gissade tider.
7. Historiska varvlistor, PDF-parser, teoretiska sektortider och toppfart är **inte färdiga användarfunktioner i b5**. No-spoiler och mobilvy är parkerade för separat praktisk kontroll.
8. Vid fel: rollback till **`2026.12.0b4`**. `main` lämnas orörd.
