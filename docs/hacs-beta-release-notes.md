# HA-MGP 2026.12.0b7 – rättade strukna Q2-sektorer och depåvarv

**HACS beta:** `2026.12.0b7` · **Frontend:** `0.3.0-dev.104` (oförändrad)

- Fixar att officiella `Analysis.pdf` ibland markerar strukna sektortider med ett separat `*` och depåpassager med `P` i ett annat PDF-textfragment.
- Sådana varv filtreras nu bort **innan** idealvarvet beräknas; kontrollen mot officiellt snabbaste varvet är kvar.
- Fixen förklarar varför **Misano 2026 MotoGP Q2** visade faktisk poletid men `Ej tillgänglig` för teoretisk varvtid i b6.
- Verifierat mot officiella Misano Q2: **Marco Bezzecchi 1:29.982** faktiskt, **1:29.882** teoretiskt (−0.100 s), 51 giltiga varv från 12 förare.
- **Valencia 2026: 7/7** tidigare teoretiska Q2-/Sprint-/Race-sessioner fortfarande verifierade.
- Befintliga inline-expanders för S1–S4 och klass-/sessionsisolering är oförändrade. Data förblir tillfällig, utan fullständigt historiskt varvarkiv.

Officiella MotoGP-rapporter kan ha restriktioner för återanvändning. Beta avser begränsad personlig on-demand-analys, inte bulkåterpublicering.

**Efter installation:** Öppna Misano 2026 MotoGP Q2, kontrollera `1:29.882` och expandera sektorerna. Testa även Qatar och Valencia för regressioner. Om ett dokument är ofullständigt förblir det teoretiska resultatet `Ej tillgänglig`.

**Rollback:** `2026.12.0b6`. `main` lämnas orörd.
