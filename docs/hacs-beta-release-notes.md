# HA-MGP 2026.12.0b8 – Off-week Hero och VM-ställning

**HACS beta:** `2026.12.0b8` · **Frontend:** `0.3.0-dev.104` (uppdaterat JS-innehåll)

- Ny off-week-presentation med lokal SVG-racinggrafik och navigation till VM-ställning, kalender, historik och tester.
- Championship Edition visar säsongens topp tre med namn, nationsflaggor och poäng när säsongsidentiteten matchar. Generisk presentation om data saknas; spoilerskydd respekteras.
- Testweek-presentation utan VM-poäng i herokortet.
- VM-ställning sparas per säsong och klass för att bevaras vid omstart och tillfälliga API-fel. Sensorattribut anger datakälla och säsongs-ID.
- Nationsflaggor på historiska racepodier samt medaljer i racerader.
- Race, Pole (Q2) och Sprint i samma responsiva varvtidsrad; Moto2/Moto3 har två kolumner. Sektorexpanders kvarstår.
- B7:s PDF-korrigeringar för strukna sektorer och depåvarv bibehålls.

**Efter installation:** Starta om Home Assistant och ladda om webbläsaren. Kontrollera vintervyn, VM-ställning efter omstart, spoilerskydd samt historiska MotoGP-, Moto2- och Moto3-resultat. Verifiera varvtidsraden på desktop och mobil. Herografiken är en illustration, inte fotografier av förarna. Praktisk HA-verifiering återstår; testveckans API-livetiming är inte verifierad i denna release.

**Rollback:** `2026.12.0b7`. Main lämnas orörd.
