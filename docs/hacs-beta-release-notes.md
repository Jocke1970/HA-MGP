# HA-MGP 2026.12.0b4 – inline GP-detaljer, Q2 och snabbaste varv

**HACS beta:** `2026.12.0b4` · **Frontend:** `0.3.0-dev.104`

- GP-detaljerna visas nu i en inline-panel i kalenderkortet i stället för en flytande modal.
- Prispallen och klassificeringen fortsätter att använda samma positionssorterade resultat.
- Snabbaste racevarv visas i headern under pallen när Pulselive faktiskt levererar uppgiften.
- Sprint-rutan kan visa snabbaste sprintvarv från ett uttryckligt officiellt fält, utan att gissa varvtid.
- Pole/Q2 kan läsa den kvalificerade P1-förarens explicita best-lap-tid om ett generellt tidsfält saknas.
- Baninformationen ligger i utfällbar sektion efter resultatlistan.
- Regressionstester täcker inline-visning, identifiering av Q2-best-lap samt snabbaste sprintvarv.

**Ej i b4:** historiska varv-för-varv-listor för äldre GP och högsta toppfart per förare. Det arbetet kommer i nästa dev.

**Test i HA:** Kontrollera Valencia GP och andra avslutade GP, MotoGP/Moto2/Moto3, Pole/Q2, podium och raceklassificering, snabbaste racevarv och sprintvarv samt inline-visningen. Kontrollera no-spoiler och mobilvy. Faktiska Q2-/varvdatakällor behöver fortsatt verifieras mot respektive session.

**Rollback:** `2026.12.0b3`. `main` lämnas orörd.
