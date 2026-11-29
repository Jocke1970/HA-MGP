# HA-MGP 2026.11.0b60 – VM-prognos och slutmedaljer

**HACS beta:** `2026.11.0b60` · **Frontend:** `0.3.0-dev.103`

- Efter säsongens sista GP (48 timmar efter kalenderns slut): 🏆 för P1, 🥈 för P2 och 🥉 för P3 samt texten VÄRLDSMÄSTARE för P1, endast i officiell slutställning.
- Från ungefär halva säsongen: flikarna Officiell, Live och Mästerskapskamp.
- Live är en uttryckligt preliminär prognos från aktuell Race/Sprint-placering för samma klass, och ändrar aldrig backendens officiella poäng.
- Mästerskapskamp visar ett konservativt övre tak för kvarvarande poäng baserat på kalenderns återstående GP-helger (MotoGP högst 37/helg, Moto2/3 högst 25/helg). Pågående helg kan överskatta återstående möjlighet.
- Om kalender, aktuell raceklass eller tillförlitligt matchad liveförarlista saknas visas officiell ställning utan påhittad prognos.
- b58:s rekordfix och b59:s POS-färger bevaras.

**Test:** Uppgradera i HACS, starta om Home Assistant och hårdladda webbläsaren. Kontrollera efter säsongen topp tre i officiell VM-ställning för samtliga tre klasser. Live-/titel-lägen testas med aktiv säsong och race.

**Rollback:** `2026.11.0b59`. `main` orörd.
