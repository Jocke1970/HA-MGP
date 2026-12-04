# HA-MGP 2026.12.0b3 – livetiminglayout för GP-resultat

**HACS beta:** `2026.12.0b3` · **Frontend:** `0.3.0-dev.104`

- GP-detaljerna använder en bredare, nästan fullhöjdsvy i stället för en liten flytande popup.
- Prispallen visas i headern och byggs direkt från samma rangsorterade, officiella resultatlista som klassificeringen.
- Podiumplacering 1–3 verifieras mot rank i regressionstesterna, inklusive osorterade API-svar.
- Pole och Sprint ligger under prispallen, före resultatlistan.
- Klassificeringen använder kompakt, livetimingliknande layout med förare/team, tider och eventuella poäng från källan.
- Baninformation och banbild ligger i en separat expander efter resultatlistan.
- Tidigare vinterkalender, VM-ställning, Q2-kontroller, snabbaste racevarv och spoiler-/TV-delay-funktioner behålls.

**Test i HA:** Öppna avslutat GP och kontrollera att vinnaren, P2 och P3 i headern överensstämmer med resultatlistan; kontrollera placering/ordning, Pole, Sprint, snabbaste varv, poäng, klassbyte MotoGP/Moto2/Moto3 och mobilvyn. Källdata för enskilda GP behöver fortfarande verifieras i din HA-installation.

**Rollback:** `2026.12.0b2`. `main` lämnas orörd.
