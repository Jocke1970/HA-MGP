# HA-MGP 2026.11.0b53 – Open-Meteo sessionsprognos (Valencia-pilot)

**HACS beta:** `2026.11.0b53` · **Frontend:** `0.3.0-dev.101`

- HA-MGP hämtar nu Open-Meteo direkt i backend utan API-nyckel eller extra HA-väderentitet.
- Första verifierade banmatchningen gäller Circuit Ricardo Tormo (Valencia); okända banor får inte påhittade koordinater.
- Separat modellprognos: temperatur/vind nu samt timvis temperatur, regnsannolikhet och nederbörd vid kommande sessioners start.
- MotoGP:s officiella ban-/sessionsväder påverkas inte och blandas inte med Open-Meteos modellvärden.
- Egen cache och fail-open felhantering så att misslyckad väderhämtning inte stoppar livetimingen.
- Fix: förskjuten Valencia Sprint 15:00/15:25 visas inte två gånger om en unik verifierad Results-session matchar.
- Regressionstester för prognosformat, koordinatkrav och den flyttade Sprint-tiden.

**Test:** Uppgradera till b53, starta om HA-integrationen och kontrollera `sensor.motogp_next_race` attributet `openmeteo_forecast` och kortets nya Open-Meteo-rader. Om data inte finns: kontrollera integrationsloggen för Open-Meteo och att aktuellt GP fortfarande är Valencia.

**Begränsning:** Bara Valencia har bankoordinater i piloten; fler banor kommer efter verifiering. Regnchans är timvis vid schemalagd start, inte sannolikhet för hela racet.

**Rollback:** `2026.11.0b52`. `main` orörd.
