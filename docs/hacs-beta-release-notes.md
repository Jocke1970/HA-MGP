# HA-MGP 2026.11.0b52 – manuell timingdiagnostik + automatisk redundans

**HACS beta:** `2026.11.0b52` · **Frontend:** `0.3.0-dev.101`

## Nytt
- **⏺ Starta loggning** i livetimingens header, synlig när feed och HA WebSocket finns.
- När backend bekräftat start ersätts knappen med **🔴 Spelar in** och en liten **Stoppa**-knapp.
- Automatisk reservstart vid verifierat aktivt pass efter 20 sekunder om manuell start inte skett; inga parallella inspelningar.
- 2 minuter tidsbegränsad förbuffert i minnet. På start skrivs matchande förbuffert till JSONL under `/config/motogp_data/api_diagnostics/first_laps/`.
- Befintliga Pulselive-uppdateringar används utan extra API-pollning. Status, position, varvräknare, senaste varv, luckor och sektorliknande observerade fält loggas endast som källdata; inga sektortider hittas på. Råa fältvärden loggas bara när TV-delay är 0 sekunder.
- Begränsad filstorlek, session- och klassfencing, administratörskrav, No Spoiler-spärr; manuellt stopp hindrar automatisk omstart i samma pass.
- Tidigare b51-behavior för Sprint-gridden, rekordpanelen, Q1/Q2 och T−15 kvarstår.

## Kontroll i HA
Verifiera att b52 / dev.101 laddats, testa **Starta loggning → Spelar in**, manuellt stopp, auto-reservstart nästa pass, förändring från 13 till 12 varv och att inspelningsfil innehåller pre-first-lap data. Jämför tidsstämplade kandidatfält med klassens verkliga sektortider; förändringsmönster ensamma är inte bevis.

Rollback: `2026.11.0b51`. `main` oförändrad.
