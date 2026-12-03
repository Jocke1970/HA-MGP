# HA-MGP 2026.12.0b1 – vinterkalender, försäsongstester och sessionshistorik

**HACS beta:** `2026.12.0b1` · **Frontend:** `0.3.0-dev.104`

- Behåller 2026 års GP-kalender, slutresultat och tabeller över årsskiftet och genom januari 2027.
- Visar 2027 års preliminära GP-schema med årskontroll och fallback när leverantörens kalender inte finns eller är ofullständig.
- Visar 2027 års försäsongstester separat från mästerskapets GP-omgångar, utan att gissa test-ID.
- Sessionshistorik v1 erbjuder observerad varv-för-varv-visning per förare. Den är inte samma sak som verifierad officiell klassificering.
- Backend håller testsessioners identiteter och säsongstillhörighet åtskilda från ordinarie tävlingssessioner.
- b61:s korrekta hantering av banvädrets mät- och observationstider samt tidigare timing-, standings- och UI-funktioner bevaras.

**Test i HA:** Kontrollera 2026-resultat och säsongsväljare, 2027 GP-/testkort, historikens varvdata och att no-spoiler/TV-delay fungerar som tidigare. Kontrollera särskilt årsskiftet och att testhelger inte räknas som GP-omgångar.

**Rollback:** `2026.11.0b61`. `main` lämnas orörd.
