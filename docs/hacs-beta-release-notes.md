# HA-MGP 2026.12.0b6 – teoretiska bästa Q2-, Sprint- och Racevarv

**HACS beta:** `2026.12.0b6` · **Frontend:** `0.3.0-dev.104`

- Visar **snabbaste faktiska varv** och **teoretiskt snabbaste varv** sida vid sida i en klickbar inline-ruta. Q2 i Pole-rutan, Sprint i Sprint-rutan och Race under pallen.
- Expandera en ruta för snabbaste giltiga S1–S4, förare och varvnummer; jämförelsen visar teoretisk tidsvinst. **Teoretisk tid är inte ett officiellt körbart varvrekord.**
- Officiell `Analysis.pdf` hämtas enbart från den färdiga sessionens verifierade Pulselive-metadata, tillfälligt i minnet och utan omdirigeringar. Strukna (`*`), ofullständiga, motstridiga och matematiskt orimliga varv räknas inte. Korrekt klass- och sessionsidentitet krävs.
- Faktiskt snabbaste Race hämtas från `records.fastestLap`, snabbaste Sprint från `Classification.pdf` när Pulselive saknar fältet.
- Mot riktig **Valencia 2026** har Q2/Sprint/Race i MotoGP samt Q2/Race i Moto2 och Moto3 validerats: **7 av 7 sessioner** har komplett idealvarvsresultat och korrekt faktisk snabbaste tid.
- **Exempel:** MotoGP Sprint `1:28.888` faktiskt / `1:28.828` teoretiskt; Moto3 Race `1:37.219` faktiskt / `1:36.886` teoretiskt.
- Vid saknad/ogiltig analys visar UI `Ej tillgänglig` i stället för en gissad tid. No-spoiler-kontrollen och allmänna resultatskydd förblir aktiva.
- Biblioteket `pypdf` installeras av Home Assistant. PDF-innehåll och kompletta varvlistor lagras inte.

**Viktigt:** Officiella MotoGP-rapporter anger restriktioner för reproduktion, lagring och överföring av tidtagningsresultat. Denna beta är avsedd för begränsad personlig on-demand-analys, inte bulkinsamling eller återpublicering. Kontrollera rättigheter vid annan användning.

**Efter installation:** Verifiera i HA mot Valencia 2026 för MotoGP/Moto2/Moto3 och kontrollera att S1–S4 expanderas och att Sprint saknas i Moto2/Moto3.

**Rollback:** `2026.12.0b5`. `main` lämnas orörd.
