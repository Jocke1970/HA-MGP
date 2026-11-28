# HA-MGP 2026.11.0b50 – Q1-platser direkt under Q2

**HACS beta:** `2026.11.0b50` · **Frontend:** `0.3.0-dev.96`

## Nytt sedan b49
- **Q2-startgrid:** verifierade Q1-utslagna visas från P19 (Moto2/Moto3) eller P13 (MotoGP) redan innan Q2 fått sitt första tidtagna varv.
- Q1-platserna visas även om Q2 ännu saknar användbart förarsnapshot. Ingen kvalplats eller förare hittas på.
- Den publicerade fullständiga gridden förblir överordnad preliminär Q1/Q2-visning.
- Samma klass-/sessionsmatchning, TV-delay och spoilerbegränsningar som b49.
- Q1-resultatet hämtas av befintligt backendflöde efter Q2:s schemalagda start; gridden kan därför dröja till nästa datauppdatering och visas inte om Q1-klassificeringen saknas.

## Test i HA
Kontrollera Q2 före första tidtagna varvet, när Q2-tider börjar komma, Q1-utslagna i rätt ordning, telefonbredd och No Spoiler. Kontrollera även att annan klass och ny GP-helg inte visar gammal Q1-data.

**Rollback:** `2026.11.0b49`. `main` oförändrad.
