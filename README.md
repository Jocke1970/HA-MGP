# HA-MGP – Home Assistant MotoGP

Inofficiell Home Assistant-integration för MotoGP, Moto2 och Moto3. Backend och frontend för kalender, sessioner, livetiming, resultat, rekord, VM-ställning och historik.

**Aktuell kod på beta: `2026.11.0b61` · Frontend `0.3.0-dev.104`.**

> OBS: En pushad beta-branch är inte samma sak som en publicerad HACS-release. Kontrollera [GitHub Releases](https://github.com/Jocke1970/HA-MGP/releases) för senast faktiskt installerbara version.

## Nytt i b61
- Banväder skiljer nu första hämtning efter omstart från en verkligt observerad förändring.
- b60:s VM-ställning, slutmedaljer och liveprognoser samt b59:s POS-färger finns kvar.
- b58:s kval-/rekordkandidater och tidigare poäng-/timingfixar är kvar.

## Installation och test
Installera den senaste **publicerade** betan i HACS med förhandsversioner aktiverade. Starta vid behov om Home Assistant och hårdladda webbläsaren för uppdaterad frontend.

- [Aktuella release notes](docs/hacs-beta-release-notes.md)
- [Roadmap – TimingPass och Race Control](docs/roadmap.md)
- [HACS-installation och test](docs/hacs-beta-installation.md)
- [GitHub Releases](https://github.com/Jocke1970/HA-MGP/releases)

## Utvecklingsmodell
`dev → beta → main`. Efter en betarelease ska `dev` och `beta` innehålla samma kod. `main` ändras först när betan är godkänd. Tillfälliga featurebrancher raderas när arbetet är integrerat och verifierat.
