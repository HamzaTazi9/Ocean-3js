<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import Sea from './three/Sea.js'
import Chapter from './components/Chapter.vue'
import DreamConfirm from './components/DreamConfirm.vue'
import DreamPicker from './components/DreamPicker.vue'
import Navigation from './components/Navigation.vue'
import { haalLichtjesOp, haalStatsOp, stuurLichtje } from './api.js'
import { luisterNaarLichtjes } from './live.js'

// Het artikel in El País waar het dagboek van Mohamed staat.
const EL_PAIS_URL =
  'https://elpais.com/espana/2026-08-16/el-diario-de-mohamed-tras-15-dias-malviviendo-en-ceuta-en-busca-de-comida-y-lugar-para-dormir.html'

// Het artikel van NOS met de cijfers over de oversteek.
const NOS_URL =
  'https://nos.nl/artikel/2625206-stilte-na-de-storm-in-ceuta-en-fnideq-waar-inwoners-achterblijven-met-vragen'

// De vier hoofdstukken van het verhaal, in volgorde. Elk hoofdstuk noemt zijn bronnen.
const chapters = [
  {
    titel: 'Hoofdstuk 1: Wie is Mohamed?',
    tekst:
      'Mohamed is 26 jaar en studeerde elektrotechniek. Zijn ouders werkten in Ceuta, tot de grens dichtging tijdens de coronapandemie. Toen verloren ze hun werk en hun inkomen. Mohamed voelt zich de laatste hoop van zijn familie.',
    bronnen: [{ naam: 'El País', url: EL_PAIS_URL }],
  },
  {
    titel: 'Hoofdstuk 2: Zijn leven in Marokko',
    tekst:
      'Mohamed werkt in een fabriek in Tétouan, twaalf uur per dag en zes dagen per week. Hij verdient ongeveer 300 euro per maand. Zo ziet hij geen manier om een toekomst op te bouwen. Een jaar eerder probeerde hij al naar Spanje te gaan, maar de Marokkaanse politie stuurde hem terug.',
    bronnen: [{ naam: 'El País', url: EL_PAIS_URL }],
  },
  {
    titel: 'Hoofdstuk 3: De oversteek naar Ceuta',
    tekst:
      'Op 30 juli 2026 zwemt Mohamed naar Ceuta. Hij is niet de enige. In enkele dagen bereiken 50.000 tot 60.000 mensen de stad over zee. De meesten zijn kort daarna alweer terug in Marokko. De Spaanse autoriteiten tellen 67 doden. Hoeveel mensen er in Marokkaanse wateren stierven, is niet bekend.',
    bronnen: [
      { naam: 'El País', url: EL_PAIS_URL },
      { naam: 'NOS (stand op 1 augustus)', url: NOS_URL },
    ],
  },
  {
    titel: 'Hoofdstuk 4: Het leven in Ceuta',
    tekst:
      'Mohamed heeft de overkant bereikt, maar zijn problemen zijn niet voorbij. Hij slaapt buiten op de grond en zoekt elke dag naar eten. Met nieuwe vrienden deelt hij het weinige dat hij heeft. Om hen heen groeit de spanning, met bijna elke dag ruzie. Samen met anderen maakt hij spandoeken: ze kunnen werken en willen een kans. Na vijftien dagen weet hij nog altijd niet of hij mag blijven.',
    bronnen: [{ naam: 'El País', url: EL_PAIS_URL }],
  },
]

// Onder deze naam onthoudt de browser de keuze (localStorage), ook na het herladen.
const KEUZE_SLEUTEL = 'lichtjes-gekozen-droom'

// De droom die de bezoeker koos. Leeg tot er op een knop is geklikt, of de keuze van een vorig bezoek.
const gekozenDroom = ref(leesKeuze())

// true = de keuze staat vast en de knoppen werken niet meer. Zo telt elke bezoeker maar één keer.
const keuzeVast = ref(gekozenDroom.value !== '')

// De droom waarop net geklikt is, maar die nog niet bevestigd is. Leeg = er staat geen vraag open.
const teBevestigen = ref('')

// Hoeveel andere mensen dezelfde droom kozen. null = nog niet bekend, dan tonen we geen zin.
const aantalAnderen = ref(null)

// Maakt van het aantal een zin die ook klopt bij 0 en bij 1.
const anderenZin = computed(() => {
  if (aantalAnderen.value === null) return ''
  if (aantalAnderen.value === 0) return `Jij bent de eerste die ${gekozenDroom.value} koos.`
  if (aantalAnderen.value === 1) return `1 andere persoon koos ook ${gekozenDroom.value}.`
  return `${aantalAnderen.value} mensen kozen ook ${gekozenDroom.value}.`
})

const sceneContainer = ref(null)
const startSection = ref(null)
const headSection = ref(null)
const dreamPicker = ref(null)
let sea = null
let stopMetLuisteren = null

// Het antwoord van de backend op de eigen keuze. null = deze bezoeker koos nog niets.
let eigenAntwoord = null

// Leest de bewaarde keuze. Sommige browsers blokkeren localStorage: dan begint de bezoeker gewoon opnieuw.
function leesKeuze() {
  try {
    return localStorage.getItem(KEUZE_SLEUTEL) ?? ''
  } catch {
    return ''
  }
}

// Bewaart de keuze in de browser van de bezoeker. Alleen de naam van de droom, geen persoonsgegevens.
function bewaarKeuze(droom) {
  try {
    localStorage.setItem(KEUZE_SLEUTEL, droom)
  } catch {
    // Geblokkeerd: de keuze blijft dan vast tot de pagina herladen wordt.
  }
}

// Een klik op een droom stelt eerst de vraag. Er vertrekt nog niets.
function vraagBevestiging(droom) {
  if (!keuzeVast.value) teBevestigen.value = droom
}

// Ja: nu pas ligt de keuze vast en vertrekt het lichtje.
function bevestig() {
  const droom = teBevestigen.value
  teBevestigen.value = ''
  kiesDroom(droom)
}

// Nee: de vraag verdwijnt en de bezoeker kan opnieuw kiezen. De focus gaat terug naar de droomknoppen.
async function annuleer() {
  const droom = teBevestigen.value
  teBevestigen.value = ''
  await nextTick()
  dreamPicker.value.focusDroom(droom)
}

// Onthoudt de gekozen droom, laat het lichtje van de bezoeker vertrekken
// en stuurt de droom naar de backend. Het lichtje wacht niet op het antwoord:
// het vertrekt ook als de backend traag is of uit staat.
async function kiesDroom(droom) {
  if (keuzeVast.value) return
  // Meteen vastzetten, zodat snel dubbelklikken geen twee lichtjes geeft.
  keuzeVast.value = true
  gekozenDroom.value = droom
  aantalAnderen.value = null
  sea.launchLight(droom)

  eigenAntwoord = stuurLichtje(droom)
  const lichtje = await eigenAntwoord
  if (!lichtje) {
    // Niet bewaard (backend uit): de bezoeker mag het opnieuw proberen.
    keuzeVast.value = false
    return
  }
  bewaarKeuze(droom)
  toonAantalAnderen(droom)
}

// Zet het lichtje van een andere bezoeker op zee. De backend stuurt het bericht naar iedereen, ook naar
// wie het lichtje zelf koos. Is de eigen keuze nog onderweg, dan wachten we eerst op het antwoord:
// daarin staat het _id waaraan we ons eigen lichtje herkennen. Dat vaart al, dus dat slaan we over.
async function toonNieuwLichtje(lichtje) {
  const eigenLichtje = await eigenAntwoord
  if (eigenLichtje?._id === lichtje._id) return
  sea.addLight(lichtje.droom)
}

// Vraagt aan de backend hoeveel mensen deze droom kozen en trekt het eigen lichtje daarvan af.
async function toonAantalAnderen(droom) {
  const stats = await haalStatsOp()
  const telling = stats?.dromen[droom]
  // Geen antwoord van de backend? Dan tonen we geen zin.
  if (!telling) return
  aantalAnderen.value = Math.max(0, telling.totaal - 1)
}

// Rekent uit hoe ver de bezoeker voorbij START gescrold is en geeft dat door aan de scène.
// 0 = helemaal bovenaan, 1 = hoofdstuk 1 begint.
function volgScroll() {
  sea.setScroll(window.scrollY / startSection.value.offsetHeight)
  // Hetzelfde voor hoofdstuk 1: 0 = het begint, 1 = het is voorbij. Zo weet het waterhoofd hoe hoog het moet staan.
  sea.setHeadProgress((window.scrollY - headSection.value.offsetTop) / headSection.value.offsetHeight)
}

onMounted(async () => {
  sea = new Sea(sceneContainer.value)
  sea.start()
  volgScroll()
  // passive: we kijken alleen mee, zodat het scrollen zelf vlot blijft.
  window.addEventListener('scroll', volgScroll, { passive: true })
  window.addEventListener('resize', volgScroll)

  // Vanaf nu verschijnen nieuwe lichtjes van andere bezoekers vanzelf, zonder te herladen.
  stopMetLuisteren = luisterNaarLichtjes(toonNieuwLichtje)

  // Koos deze bezoeker al bij een vorig bezoek? Dan tonen we meteen weer hoeveel anderen dat ook deden.
  if (keuzeVast.value) toonAantalAnderen(gekozenDroom.value)

  // De lichtjes van alle bezoekers. Lukt dat niet (backend uit), dan blijft de zee zoals ze is.
  const lichtjes = await haalLichtjesOp()
  if (lichtjes) sea.setLights(lichtjes)
})

onBeforeUnmount(() => {
  window.removeEventListener('scroll', volgScroll)
  window.removeEventListener('resize', volgScroll)
  stopMetLuisteren()
  sea.dispose()
})
</script>

<template>
  <div ref="sceneContainer" class="scene"></div>
  <div class="shade"></div>
  <Navigation />

  <main ref="startSection" class="content">
    <h1>Lichtjes op donker water</h1>
    <p class="subtitle">Van Marokko naar de zee</p>
    <p class="intro">
      Dit verhaal begint in Marokko, in een stad vlak bij Ceuta. Scroll naar beneden en reis met
      Mohamed mee naar de zee.
    </p>
  </main>

  <!-- Hoofdstuk 1 begint met een leeg stuk zee: daar komt het waterhoofd omhoog, vóór de tekst. -->
  <div ref="headSection" class="chapters head-section">
    <Chapter
      id="verhaal"
      :titel="chapters[0].titel"
      :tekst="chapters[0].tekst"
      :bronnen="chapters[0].bronnen"
    />
  </div>

  <div class="chapters">
    <Chapter
      v-for="chapter in chapters.slice(1)"
      :key="chapter.titel"
      :titel="chapter.titel"
      :tekst="chapter.tekst"
      :bronnen="chapter.bronnen"
    />
  </div>

  <section class="dream-section">
    <h2>Waar zou jij voor vertrekken?</h2>
    <p class="dream-subtitle">Kies één droom. Je lichtje vertrekt, het toeval beslist.</p>
    <DreamPicker
      ref="dreamPicker"
      :gekozen="teBevestigen ? '' : gekozenDroom"
      :aangeklikt="teBevestigen"
      :vast="keuzeVast"
      @kies="vraagBevestiging"
    />
    <!-- key: bij een andere droom begint de vraag opnieuw, met de focus op de nieuwe vraag. -->
    <DreamConfirm
      v-if="teBevestigen"
      :key="teBevestigen"
      :droom="teBevestigen"
      @ja="bevestig"
      @nee="annuleer"
    />
    <p v-if="gekozenDroom && !teBevestigen" class="chosen-dream">Je koos: {{ gekozenDroom }}</p>
    <p v-if="anderenZin && !teBevestigen" class="same-dream">{{ anderenZin }}</p>
  </section>
</template>

<style>
body {
  margin: 0;
  background: #020a14;
  color: #f2f2f2;
  font-family: system-ui, sans-serif;
}

/* De scène ligt vast achter alles, ook als je scrolt. */
.scene {
  position: fixed;
  inset: 0;
  z-index: 0;
}

/* Een zachte donkere gloed in het midden, tussen de zee en de tekst.
   Zo blijft de tekst goed leesbaar boven de mist, de horizon en de lichtjes. */
.shade {
  position: fixed;
  inset: 0;
  z-index: 0;
  pointer-events: none;
  background: radial-gradient(ellipse at center, rgba(2, 10, 20, 0.55) 0%, transparent 70%);
}

/* Alle Vue-inhoud komt boven de scène. */
.content {
  position: relative;
  z-index: 1;
  /* Bovenaan veel ruimte, zodat de titel net onder de navigatie staat. */
  padding: 7rem 2rem 2rem;
  box-sizing: border-box;
  /* Zo lang duurt de reis van Marokko naar de zee: 100vh = één schermhoogte scrollen.
     Hoger = trager, lager = sneller. */
  min-height: 150vh;
  /* Flexbox: zet de inhoud horizontaal in het midden, bovenaan het scherm. */
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-start;
  text-align: center;
}

/* De hoofdstukken komen ook boven de scène te liggen,
   in hetzelfde klassieke lettertype als de titel. */
.chapters {
  position: relative;
  z-index: 1;
  font-family: 'Cormorant Garamond', Georgia, serif;
}

/* Eén schermhoogte lege zee boven de tekst van hoofdstuk 1, zodat het waterhoofd kan opkomen. */
.head-section {
  padding-top: 100vh;
}

/* Het scherm waar de bezoeker een droom kiest. De tekst en de knoppen staan bovenaan, in de lucht,
   zodat de zee vrij blijft en je je lichtje de hele tocht kunt volgen. */
.dream-section {
  position: relative;
  z-index: 1;
  box-sizing: border-box;
  min-height: 100vh;
  padding: 6.5rem 1.5rem 2rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-start;
  text-align: center;
}

.dream-section {
  font-family: 'Cormorant Garamond', Georgia, serif;
  color: #e9dfce;
}

.dream-section h2 {
  margin: 0;
  color: #e9dfce;
  font-size: clamp(1.8rem, 4vw, 3rem);
  font-weight: 400;
}

.dream-subtitle {
  margin: 0.75rem 0 2rem;
  color: #e9dfce;
  font-size: clamp(1.05rem, 1.8vw, 1.35rem);
  font-style: italic;
}

/* De zin "Je koos: ...". Een eigen naam, zodat deze stijl niet ook op de gekozen knop
   in DreamPicker.vue terechtkomt (daar heet de klasse .chosen). */
.chosen-dream {
  margin: 2rem 0 0;
  color: #e9dfce;
  font-size: 1.25rem;
  font-style: italic;
}

/* De zin "7 mensen kozen ook thuis.", vlak onder "Je koos: ...". */
.same-dream {
  margin: 0.4rem 0 0;
  color: #e9dfce;
  font-size: 1.25rem;
}

/* De titel en de ondertitel in een klassiek lettertype met schreef. */
.content {
  font-family: 'Cormorant Garamond', Georgia, serif;
}

/* Grote titel: hoofdletters, veel ruimte tussen de letters, warm ivoor.
   clamp() laat de tekst meegroeien met het scherm, maar nooit te klein of te groot. */
.content h1 {
  margin: 0;
  color: #e9dfce;
  font-size: clamp(1.6rem, 3.4vw, 3.5rem);
  font-weight: 400;
  letter-spacing: 0.12em;
  line-height: 1.15;
  text-transform: uppercase;
}

.subtitle {
  margin: 1.25rem 0 0;
  color: #e9dfce;
  font-size: clamp(1rem, 1.6vw, 1.4rem);
  font-style: italic;
}

.intro {
  max-width: 34ch;
  margin: 1.25rem 0 0;
  color: #e9dfce;
  font-size: clamp(1.25rem, 4vw, 1.75rem);
  line-height: 1.4;
}
</style>
