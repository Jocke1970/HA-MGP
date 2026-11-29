# Historik v1 – avslutade pass under aktuell GP-helg

Status: **första förar- och varvdetaljsteget implementerat på `dev`**, inte release-testat eller överfört till `beta`.

## Redan implementerat

- Knappen **Visa varv** för ett verifierat avslutat pass i helgschemat, per klass och session.
- Skrivskyddad och spoiler-skyddad WebSocket-läsning av lokalt inspelade varv i `motogp_data`.
- Sammanfattning med förare, registrerade varv, senaste och snabbaste observerade varv.
- Klicka på föraren för att se **varje faktiskt arkiverat varv** i ordning; markera progressivt observerat PB och snabbaste observerade varv.
- Tillbaka-knapp till förarlistan, stängning och tydlig indikation på ofullständig loggning.
- Förarrader och tidigare/nya pass hålls isolerade; försenade WebSocket-svar får inte läcka mellan sessioner.
- Tester utökade för backendfält, förardetalj och frontendnavigation.

## Begränsningar och nästa steg

- **Arkivet är inte en fullständig officiell varvdatabas.** Det innehåller bara sådant som HA såg medan loggningen pågick. Missade varv fylls aldrig i artificiellt.
- **Nuvarande lista sorteras efter snabbaste observerade varv**, inte efter officiell målordning eller resultatposition. Vyn behöver därför kompletteras med **Results API-klassificering**, separat källmärkt och knuten till verifierad session UUID.
- Utred om Results API tillhandahåller komplett varv-för-varv-historik (även när HA var avstängt). Utgå inte från att classification-endpointen innehåller den.
- Enhetliga resultatkolumner för Race/Sprint/kval, med klassificering, gap, status, PB och eventuella sektorer endast där källan faktiskt tillhandahåller data.
- Integrations- och UI-tester mot riktiga arkiv samt alla klasser och sessionstyper innan beta.
- v2: återanvänd samma resultatkomponent via kalendern för historiska GP och tidigare säsonger.

## Releaser

Pågående arbete får **inte** ändra `beta` eller `main`. Vid senare release krävs nytt versionsnummer, uppdaterade byggpins, full GitHub Actions-körning och explicit beslut om merge.
