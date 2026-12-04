# HA-MGP – Home Assistant MotoGP

Inofficiell Home Assistant-integration för MotoGP, Moto2 och Moto3. Backend och frontend för kalender, sessioner, livetiming, resultat, rekord, VM-ställning och historik.

**Aktuell releasekandidat på dev: `2026.12.0b7` · Frontend `0.3.0-dev.104`.**

> En pushad beta-branch är inte samma sak som en publicerad HACS-release. Kontrollera [GitHub Releases](https://github.com/Jocke1970/HA-MGP/releases) för senast faktiskt installerbara version.

## Nytt i december b7
- Rättar en datavalideringsbugg i officiella Analysis-PDF:er: strukna sektorer markerade med fristående `*` och depåpassager markerade `P` får aldrig bidra till teoretiska idealvarv.
- Verifierat mot verkliga Misano 2026 MotoGP Q2: snabbaste faktiska `1:29.982`, teoretiska `1:29.882`, 51 fullständigt giltiga varv från 12 förare.
- Valencia 2026 7/7 officiella Q2-/Sprint-/Race-regressioner fortsatt gröna. Race-/Sprint-resultat och frontend-layout oförändrade.

## Nytt i december b6
- **Teoretiska Q2-, Sprint- och Race-varvtider** från enbart den valda officiella sessions `Analysis.pdf`: T1–T4 och förare/varv per sektor, i en klickbar inline-expander bredvid faktisk snabbaste tid.
- PDF:erna hämtas tillfälligt vid behov från verifierad Pulselive `session_files`-metadata, begränsad storlek och utan omdirigeringar. Inga fullständiga varvtabeller sparas eller skickas till frontend.
- Säkerhetskontroller för censurerade sektorer (`*`), avvikande summor, dubbla förar-/varvidentiteter, Q2/Q1-isolering och matchning mot officiellt faktiskt snabbaste varv när sådant är känt.
- Den officiella Valencia 2026-regressionen verifierar **7/7** sessioner med verkliga PDF-data inklusive MotoGP, Moto2 och Moto3. Källans rättighetsvillkor för återanvändning gäller fortfarande.
- Nödvändigt PDF-läsarbibliotek `pypdf` installeras via HA-manifestet.

## Nytt i december b5
- Snabbaste racevarv och sprintvarv kan härledas ur Pulselives klassificerade förares explicita `best_lap.time`, när det separata sessionstoppen `fastest_lap` saknas.
- Ingen förväxling med loppets totala sluttid; ogiltiga/felaktiga varvtidsfält avvisas.
- Sprintvinnaren identifieras via officiell P1 även när API-ordningen är osorterad.
- Klassisolering och regressionstester för MotoGP, Moto2 och Moto3.
- Förberedande moduler i dev för officiella Analysis-PDF-länkar och teoretiska sektortider finns, men inget automatiskt PDF-parsande eller historisk varvlista i b5.

## Tidigare i december b4
- GP-resultaten öppnas inline i kalenderkortet, inte längre i en modal popup.
- Snabbaste racevarvet visas direkt under prispallen i headern, när officiell källa ger uppgiften.
- Sprint-rutan visar även snabbaste sprintvarv när det finns i sessionsklassificeringen.
- Q2-tid kan även läsas från explicit best-lap-fält för klassificerad P1, om generiskt tidsfält saknas.
- Backend- och frontendtester verifierar de nya källstyrda fälten.
- Historiska varvlistor och **högsta toppfart per förare** ligger utanför denna release och planeras för nästa dev.

## Tidigare i december b3
- GP-detaljer i större, nästan fullhöjdsvy med prispallen i headern.
- Samma sorterade raceklassificering driver både prispall och resultatlista, så placeringarna överensstämmer.
- Pole och Sprint visas direkt under prispallen; resultatlistan får kompakt livetiminglayout med förare/team, tid och poäng.
- Baninformation flyttas till en separat, utfällbar sektion efter resultatlistan.
- Regressionstester skyddar placeringar och visningsordning.

## Tidigare i december b2
- VM-ställning får tydligare fallback och visas som saknad data i stället för att döljas.
- Kvalstatus skiljer mellan saknad Q2-data i integrationen och officiellt verifierade resultat.
- Förbättrat podium med pallsteg samt källstyrda racepoäng och snabbaste racevarv.
- b1:s vinterläge behåller 2026 års kalender, resultat och tabeller genom januari 2027.
- Preliminärt 2027-schema och separata försäsongstester, med säker fallback när data saknas.
- Sessionshistorik v1 med observerade varvdata per förare och tydligare testsessionsidentitet.
- Tidigare väder-, timing-, no-spoiler- och VM-funktioner behålls.

## Installation och test
Installera den senaste **publicerade** betan i HACS med förhandsversioner aktiverade. Starta vid behov om Home Assistant och hårdladda webbläsaren för uppdaterad frontend.

- [Aktuella release notes](docs/hacs-beta-release-notes.md)
- [Roadmap – TimingPass och Race Control](docs/roadmap.md)
- [HACS-installation och test](docs/hacs-beta-installation.md)
- [GitHub Releases](https://github.com/Jocke1970/HA-MGP/releases)

## Utvecklingsmodell
`dev → beta → main`. Efter en betarelease ska `dev` och `beta` innehålla samma kod. `main` ändras först när betan är godkänd. Tillfälliga featurebrancher raderas när arbetet är integrerat och verifierat.
