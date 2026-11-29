# HA-MGP 2026.11.0b57 – verifierad målgång före poäng

**HACS beta:** `2026.11.0b57` · **Frontend:** `0.3.0-dev.101`

- Skärper poängvillkoret efter Race/Sprint: positiv slutplacering och slutklassificering räcker inte ensamma.
- Föraren måste dessutom ha ett **registrerat avslutat sista varv** (`last_lap >= num_lap > 0`) i den avslutade sessionens resultat.
- Brutna förare, förare utan verifierad målgång och förare med föråldrat sista-varv-värde får inga poäng.
- Varvade förare kan fortfarande få poäng när deras eget sista varv är avslutat och de är klassificerade; de behöver inte ha samma antal varv som vinnaren.
- Poängskalor, pallmedaljer, vinnarmarkering, väder och helgschema från b56 är oförändrade.
- Endast frontendpoängvisning är ändrad; ingen ändring i timing- eller JSONL-insamling.

**Test:** Uppgradera i HACS, starta om Home Assistant och hårdladda webbläsaren. Kontrollera slutresultat – en förare med `last_lap < num_lap` ska inte tilldelas poäng.

**Rollback:** `2026.11.0b56`. `main` orörd.
