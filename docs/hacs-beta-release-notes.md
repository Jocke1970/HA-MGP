# HA-MGP 2026.11.0b56 – helgprognos och slutresultat

**HACS beta:** `2026.11.0b56` · **Frontend:** `0.3.0-dev.101`

- Open-Meteos sessionsprognoser visas i respektive passruta i helgschemat, i stället för en separat lista under Banväder.
- En sammanhållen vädersektion: verifierade sessionsvärden där de är aktuella, annars tydligt märkta Open-Meteo-modellvärden.
- Vind i m/s (konverterat från Open-Meteos km/h).
- Avslutade Race/Sprint visar VINNARE i stället för LEDARE, 🥇🥈🥉 för topp tre och poäng i statuskolumnen.
- Grand Prix: 25,20,16,13,11,10,9,8,7,6,5,4,3,2,1. MotoGP Sprint: 12,9,7,6,5,4,3,2,1.
- Poäng endast för slutklassificerade förare; ingen extra poäng för snabbaste varvet.
- Oförändrad timingloggning, backend och TV-delay. b55:s klassväljarfix och b54:s positionspilar ingår.

**Test:** Uppgradera i HACS, starta om Home Assistant och hårdladda webbläsaren. Öppna helgschemat för sessionsprognoser, kontrollera vindens enhet och avslutade Race/Sprint-tabeller.

**Rollback:** `2026.11.0b55`. `main` orörd.
