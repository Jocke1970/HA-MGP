# HA-MGP – Home Assistant MotoGP

Inofficiell Home Assistant-integration för MotoGP, Moto2 och Moto3. Backend och frontend för kalender, sessioner, livetiming, resultat, rekord, VM-ställning och historik.

**Aktuell releasekandidat på dev: `2026.12.0b2` · Frontend `0.3.0-dev.104`.**

> En pushad beta-branch är inte samma sak som en publicerad HACS-release. Kontrollera [GitHub Releases](https://github.com/Jocke1970/HA-MGP/releases) för senast faktiskt installerbara version.

## Nytt i december b2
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
