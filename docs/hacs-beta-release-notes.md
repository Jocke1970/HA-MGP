# HA-MGP 2026.12.0b5 – snabbaste race-/sprintvarv och Moto3

**HACS beta:** `2026.12.0b5` · **Frontend:** `0.3.0-dev.104`

- När Pulselives separata `fastest_lap`-fält saknas jämför b5 varje förares dokumenterade `best_lap.time` i **rätt avslutad Race- eller Sprint-session** för respektive klass.
- Varvtider formatkontrolleras, och loppets totala sluttid används aldrig som snabbaste varv.
- Källfält märks `explicit_fastest_lap` respektive `classification_best_lap` så ursprunget kan spåras.
- Sprintvinnaren väljs från klassificerad position P1 även vid osorterad API-ordning.
- MotoGP/Moto2/Moto3 testas för isolerade race-, kval- och varvtidsresultat; Moto3 får ingen MotoGP-sprintruta.
- Under utveckling finns även en begränsad upptäckt av officiella Analysis-PDF-länkar (utan PDF-nedladdning) samt en fristående beräkningsmodul för teoretiska sektortider. Dessa är **inte färdiga varvtidsfunktioner i HA**.

**Verifiering efter installation:** Kontrollera ett avslutat GP för MotoGP, Moto2 och Moto3; jämför snabbaste racevarv, sprintvinnare och snabbaste sprintvarv med officiell klassificering. CI bekräftar logik och layout med kontrollerade data, men verklig 2026-API-täckning och mobil-/spoiler-vy behöver fortsatt praktiskt test.

**Rollback:** `2026.12.0b4`. `main` lämnas orörd.
