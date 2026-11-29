# HA-MGP 2026.11.0b54 – positionsförändring i livetiming

**HACS beta:** `2026.11.0b54` · **Frontend:** `0.3.0-dev.101`

- Live POS-kolumnen visar **grön ▲ + antal platser upp** och **gul ▼ + antal platser ner** vid ändrad klassificering.
- Positionsförändringen jämför samma förar-ID mellan två uppdateringar av samma session; inget påhittat hopp i första snapshot och inget läckage mellan pass.
- POS-kolumnen är något bredare för tydliga markeringar.
- Open-Meteo och direkt sessionsprognos från b53 ingår oförändrat, liksom timingdiagnostiken och Valencia Sprint-fixen.
- Ändringen är read-only i frontend och påverkar inte live-API eller inspelning.

**Test:** Uppgradera i HACS, starta om Home Assistant och hårdladda webbläsaren. När en förare byter position under Moto2 eller MotoGP ska POS visa rörelse, annars bara placeringen. Första snapshot visar inga pilar.

**Rollback:** `2026.11.0b53`. `main` orörd.
