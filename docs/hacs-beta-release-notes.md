# HA-MGP 2026.11.0b58 – rekordkandidater från aktuellt kval

**HACS beta:** `2026.11.0b58` · **Frontend:** `0.3.0-dev.101`

- Rekordpanelen jämför verifierad pole/kvaltid från årets startgrid med den senast publicerade absoluta klasstiden på samma bana.
- En snabbare kvaltid visas som tydligt märkt **★ Rekordkandidat 2026** med den tidigare publicerade rekordtiden som referens; den kallas inte ett officiellt fastställt rekord innan Results-källan uppdateras.
- Tidigare års pole/vinnare och snabbaste racevarv visas fortfarande som historiska resultat.
- Om kvaltiden saknas, är ogiltig eller inte är snabbare än det publicerade rekordet visas det publicerade rekordet oförändrat.
- Endast frontend, bygglåsning och regressionstester har uppdaterats. Timinginsamling, väder och poänglogik från b57 är oförändrade.

**Test:** Uppgradera i HACS, starta om Home Assistant och hårdladda webbläsaren. Öppna "Rekord & 2025 års pole/vinnare" under Valencia. Kontrollera Moto2:s rekordsida mot årets kvaltid.

**Rollback:** `2026.11.0b57`. `main` orörd.
