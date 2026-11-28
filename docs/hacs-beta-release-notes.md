# HA-MGP 2026.11.0b51 – Startgrid, historik och rekord

**HACS beta:** `2026.11.0b51` · **Frontend:** `0.3.0-dev.100`

## Nytt sedan b50
- **MotoGP Sprint / Race:** kommande startgrid får företräde vid T−15 min, även om föregående Moto2 Q2 har kvar en gammal schemastatus. Verifierad live-data har högsta prioritet.
- **Historikpanelen:** explicit öppna/stäng med knappen **✕ Stäng**. En sensoruppdatering ska inte kollapsa rekordpanelen.
- **Rekordinformation:** absolut banrekord per klass visas i historikpanelen, med klassmatchade, verifierade rekord från Results API när dessa finns. Valencia 2025-källorna fungerar som historiskt fallbackunderlag. 
- **Livetiming-header:** aktuell pole-tid och snabbaste racevarv när verifierade värden finns; absolutrekord dubbleras inte här.
- **Inför Sprint/Race:** pole/race-info visas även om fullständig publicerad grid saknas. Inga rekord eller tider hittas på.
- **Tidigare b50:** Q1-utslagna visas under Q2 även utan Q2-tid.

## Test i HA
Testa Moto2 Q2 → MotoGP Sprint vid T−15 min, Q1-tail, T−15-startgrid med kvaltider, historikpanelens Stäng och omrendering, klassens absolutrekord, headers pole/race samt No Spoiler och mobilbredd.

**Rollback:** `2026.11.0b50`. **main** oförändrad.
