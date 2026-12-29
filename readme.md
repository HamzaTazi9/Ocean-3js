# Lichtjes op donker water (frontend)

De frontend van **"Lichtjes op donker water"**: een 3D-scrollytelling-site over de oversteek naar Ceuta eind juli 2026, verteld door één jongen (Mohamed). Op onze zee laat elke bezoeker een eigen lichtje achter.

Dit is een schoolproject van Amel en Hamza (Build: Digital products, Thomas More). De site is voor jongeren van 16 tot 30 jaar in België en Nederland en is in het Nederlands.

De backend staat in een aparte repo: [Ocean-3js-backend](https://github.com/HamzaTazi9/Ocean-3js-backend) (Node.js, Express en MongoDB).

## Wat doet de site?
- De bezoeker scrolt door het verhaal van Mohamed, in hoofdstukken.
- Aan het einde kiest de bezoeker een droom: `thuis`, `werk`, `studie`, `familie` of `vrijheid`. Elke droom heeft een eigen kleur.
- Het lichtje van de bezoeker drijft naar Ceuta.
- De droom gaat naar de backend en wordt bewaard. Bij het laden van de site verschijnen de lichtjes van andere bezoekers op de zee.

## Stack
- Vue 3 (Composition API met `<script setup>`) en Vite
- Three.js met `WebGPURenderer` en shaders in TSL (Three Shading Language)
- Backend: aparte repo, de frontend praat ermee via `fetch()`
- Hosting: Vercel (gepland)

## Starten
1. `npm install`
2. Kopieer `.env.example` naar `.env` en vul de waarde in (zie hieronder).
3. `npm start`
4. Open het adres dat Vite toont, meestal `http://localhost:5173`.

Een productiebuild maak je met `npm run build`.

De site werkt ook zonder backend: de zee en het verhaal laden gewoon, alleen de echte lichtjes van andere bezoekers ontbreken en je eigen lichtje wordt dan niet bewaard. Wil je alles samen proberen, start dan eerst de backend (zie de README van [Ocean-3js-backend](https://github.com/HamzaTazi9/Ocean-3js-backend)).

## Omgevingsvariabelen
Alles wat instelbaar is, staat in `.env`. Dit bestand komt **nooit** in git. In `.env.example` staat alleen de naam, zonder echte waarde.

| Naam | Waarvoor |
| --- | --- |
| `VITE_API_URL` | Het adres van de backend, bijvoorbeeld `http://localhost:3000` lokaal. |

**Let op:** alles wat met `VITE_` begint, komt in de browser terecht en is voor iedereen te lezen. Zet hier dus nooit een geheim in (geen wachtwoord, geen `MONGODB_URI`). Die horen alleen in de backend.

## Structuur van `src/`
```
src/
├── main.js              start de Vue-app
├── App.vue              de hele pagina: verhaal, droomkeuze, koppeling met de scene
├── api.js               praat met de backend (lichtjes ophalen en versturen)
├── components/          Vue-componenten
│   ├── Chapter.vue      één hoofdstuk van het verhaal
│   ├── Beat.vue         één korte beat (1 à 2 zinnen) van een hoofdstuk
│   ├── DreamPicker.vue  de vijf knoppen om een droom te kiezen
│   └── Navigation.vue   de links bovenaan
└── three/               de Three.js-scene, los van Vue
    ├── Sea.js           zet de scene, camera en renderer op en roept de rest aan
    ├── Water.js         het water
    ├── Lights.js        alle lichtjes in één InstancedMesh, met hun weerspiegeling
    ├── Mist.js          de mist boven het water
    ├── WaterHead.js     het hoofd van water dat in hoofdstuk 1 uit de zee komt
    └── Backdrop.js      de achtergrondfoto
```
De Three.js-scene draait permanent op de achtergrond en weet niets van Vue. `App.vue` maakt de scene aan, geeft de gekozen droom door en ruimt alles op als de pagina verdwijnt. Afbeeldingen staan in `public/images/`. Het 3D-model staat in `public/models/`.

## Bron van het 3D-model
`public/models/waterhoofd.glb` is ons eigen model, in Blender gebouwd op het basismodel van [MakeHuman](http://www.makehumancommunity.org/) (licentie CC0 1.0). Het toont geen echt persoon.

## Werkwijze
Alle afspraken staan in [AGENTS.md](AGENTS.md): eerst een issue, één branch per issue (`naam/issueN`), een pull request met review van de andere student, en een reflectie bij het sluiten van een issue.

### Commits: Conventional Commits
Elke commit gebruikt het formaat `<type>(optionele scope): <beschrijving>`.

- **Types:** `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`.
- **Beschrijving:** in het Engels, in de gebiedende wijs, met een kleine letter en zonder punt aan het eind.
- **Breaking change:** zet een `!` achter het type (`feat!: ...`) of gebruik een `BREAKING CHANGE:`-regel.
- **User story in de body:** "As a ..., I want ..., so that ...".
- **Issue:** sluit af met `Refs #N` tijdens het werk en `Fixes #N` als het issue klaar is.

Voorbeeld:
```
feat(lights): keep the lights of my dream bright

As a visitor, I want the lights with the same dream as mine to stay bright
while the others fade, so that I see I am part of a group with the same dream.

Refs #60
```

## Feiten en bronnen
Dit gaat over echte mensen. We verzinnen geen feiten, cijfers of citaten. Elk cijfer op de site heeft zijn bron (NOS, El País).
