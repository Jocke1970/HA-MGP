# HA-MGP 2026.12.0b2 – VM-ställning, kval, podium och racepoäng

**HACS beta:** `2026.12.0b2` · **Frontend:** `0.3.0-dev.104`

- VM-ställningen läses från MotoGP-sensorns kategoriindelade attribut med fallback till äldre standings-format när det finns. När data saknas visas en tydlig förklaring.
- Saknad Q2-klassificering från integrationens hämtning benämns nu `Kvaldata saknas`, inte att den officiella kvalificeringen saknar verifiering.
- Utökad, explicit igenkänning av Q2-benämningar utan att tolka Q1 som pole position.
- En tydligare pall för raceplacering 1–3, med guld/silver/brons och poäng.
- Snabbaste racevarv och racepoäng visas när Pulselive faktiskt levererar dessa fält; inga saknade tider eller poäng gissas.
- Behåller december-b1:s vinterkalender, 2027 års försäsongstester, historik och tidigare no-spoiler/TV-delay.

**Test i HA:** Granska förarställningen för 2026, både verifierat Q2-resultat och saknad Q2-data, racepodium 1–3, snabbaste varv och poängkolumn för MotoGP/Moto2/Moto3. Kontrollera spoilerläge och årsbyte. Observera att den här releasen inte bekräftar alla enskilda GP-klassificeringar i live-HA.

**Rollback:** `2026.12.0b1`. `main` lämnas orörd.
