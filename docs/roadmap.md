# HA-MGP – Roadmap

Planerade förbättringar för Home Assistant-integrationen. Roadmap-punkter är **inte** implementerade eller tidsatta releaser.

## Våren 2027 – valfri MotoGP TimingPass-adapter (utredning)

**Förutsättning:** Användaren överväger ett MotoGP TimingPass-abonnemang under våren 2027. Utveckling och aktivering sker först när tillgång, autentisering, teknisk dokumentation och användningsvillkor har verifierats. Ingen prenumeration krävs för befintlig HA-MGP-funktionalitet.

### Undersök i prioriterad ordning

1. **Race Direction / Race Control:** Verifiera autentiserat liveflöde för `flashMessage`, `officialMessage` och eventuella `penalty`-poster; spåra exempelvis Long Lap Penalty (LLP), dubbel LLP, tilldelad/avtjänad/återstående, varningar, gridstraff och andra officiella beslut. Visa bara status som källan faktiskt bekräftar.
2. **Live-VM-ställning:** Undersök om TimingPass tillhandahåller officiellt avgränsade liveprognoser eller ställningsdata, och jämför med HA-MGP:s befintliga separata officiella respektive simulerade VM-poäng.
3. **Historik/replay:** Utred om tidigare sessioners meddelanden kan hämtas för verifiering och testning utan att störa pågående timing.
4. **Protokoll och drift:** Granska det öppna projektet [eXhumer/motogp-live-timing](https://github.com/eXhumer/motogp-live-timing) som forskningsspår, utan att förutsätta att dess endpoints, licensmodell eller schema fortfarande är giltiga.

### Arkitektur och säkerhetskrav

- **Frivillig, separat och skrivskyddad adapter.** Befintliga Pulselive/Results-livetiming- och kalendersensorer fortsätter fungera utan TimingPass.
- Kontohantering genom säker HA-config flow och säkert lagrade autentiseringsuppgifter; ingen token i loggar, diagnostik eller Git.
- Koppla händelser till **exakt event, klass, session och förare**. Ingen gissning baserad på långsamma varvtider eller efternamn.
- Källmärk Race Control-status tydligt: tilldelad, pågående, avtjänad, upphävd eller okänd **endast när verifierbart i flödet**. Datera med leverantörens faktiska händelsetid när sådan finns; skilj annars mottagningstid från händelsetid.
- Bevara *no spoiler*, TV-delay och sessionsisolering; misslyckad TimingPass-inloggning får inte påverka grundintegrationen.
- Läs/validera rättighets- och användningsvillkor innan anslutning; ingen bypass av licensspärrar.
- Separata inspelade eller syntetiska testfixturer för LLP, dubbel LLP, Race Direction-uppdatering och session restart innan UI-releaser.

### Leveransmål (när åtkomst har verifierats)

1. Read-only API/protokoll-probe med anonymiserad dokumentation.
2. Race Control-backend med frivilliga HA-entiteter och historik.
3. UI-indikator för bestraffning i livetiming samt en nedfällbar Race Control-panel.
4. Eventuellt koppla in kompletterande live-VM-data efter oberoende källjämförelse.

**Inte i b61:** Ingen TimingPass-integration, ingen tokenhantering och ingen förändring av existerande liveflöde.
