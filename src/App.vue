<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import Sea from './three/Sea.js'
import Chapter from './components/Chapter.vue'
import DreamPicker from './components/DreamPicker.vue'
import Navigation from './components/Navigation.vue'
import { haalLichtjesOp, stuurLichtje } from './api.js'

// Het artikel in El País waar het dagboek van Mohamed staat.
const EL_PAIS_URL =
  'https://elpais.com/espana/2026-08-16/el-diario-de-mohamed-tras-15-dias-malviviendo-en-ceuta-en-busca-de-comida-y-lugar-para-dormir.html'

// De hoofdstukken van het verhaal. Bron van alle drie: het dagboek van Mohamed in El País.
const chapters = [
  {
    titel: 'Hoofdstuk 1 — De hoop op een beter leven',
    tekst:
      'Mohamed is een jonge man uit Marokko. Hij studeerde elektrotechniek en werkte in een fabriek, maar verdiende nauwelijks genoeg om van te leven. Zijn familie had het financieel moeilijk en hij wilde hen helpen. Hij zag weinig toekomst in zijn eigen land en besloot de gevaarlijke oversteek naar Ceuta te maken. Hij hoopte in Europa een kans te krijgen om te werken en een beter leven op te bouwen. Op 30 juli 2026 bereikte hij Ceuta. Hij had zijn reis gemaakt, maar wist nog niet wat hem te wachten stond.',
    bronnen: [{ naam: 'El País', url: EL_PAIS_URL }],
  },
  {
    titel: 'Hoofdstuk 2 — Overleven in Ceuta',
    tekst:
      'Mohamed dacht dat zijn aankomst in Ceuta een nieuwe start zou betekenen. In werkelijkheid begon daar een dagelijkse strijd om te overleven. Hij had geen vaste slaapplaats, onvoldoende eten en nauwelijks toegang tot drinkwater. Hij sliep buiten en moest voortdurend zoeken naar een plek om te rusten en iets te eten. In El Tarajal ontmoette hij andere jonge migranten. Samen probeerden ze te overleven door hun geld te delen en elkaar te helpen. Ondanks de moeilijke omstandigheden bleef Mohamed hopen op een toekomst waarin hij kon werken en zijn familie kon ondersteunen.',
    bronnen: [{ naam: 'El País', url: EL_PAIS_URL }],
  },
  {
    titel: 'Hoofdstuk 3 — Een toekomst in onzekerheid',
    tekst:
      'Na vijftien dagen in Ceuta wist Mohamed nog steeds niet wat er met hem zou gebeuren. Hij leefde in onzekerheid en was bang om teruggestuurd te worden naar Marokko. Toch bleef hij geloven dat hij een kans verdiende. Hij wilde werken, bijdragen aan de samenleving en zijn familie helpen. Samen met andere migranten maakte hij spandoeken om hun situatie zichtbaar te maken. Ze wilden duidelijk maken dat ze niet alleen op zoek waren naar een beter leven, maar ook bereid waren om daarvoor te werken. Wanneer de journaliste afscheid van hem neemt, vraagt Mohamed haar om hulp. Zijn woorden tonen hoe groot zijn wanhoop is en hoe sterk zijn hoop op een toekomst blijft.',
    bronnen: [{ naam: 'El País', url: EL_PAIS_URL }],
  },
]

// De droom die de bezoeker koos. Leeg tot er op een knop is geklikt.
const gekozenDroom = ref('')

const sceneContainer = ref(null)
let sea = null

// Onthoudt de gekozen droom, laat het lichtje van de bezoeker vertrekken
// en stuurt de droom naar de backend. We wachten niet op het antwoord:
// het lichtje vertrekt ook als de backend traag is of uit staat.
function kiesDroom(droom) {
  gekozenDroom.value = droom
  sea.launchLight(droom)
  stuurLichtje(droom)
}

onMounted(async () => {
  sea = new Sea(sceneContainer.value)
  sea.start()

  // De lichtjes van alle bezoekers. Lukt dat niet (backend uit), dan blijft de zee zoals ze is.
  const lichtjes = await haalLichtjesOp()
  if (lichtjes) sea.setLights(lichtjes)
})

onBeforeUnmount(() => {
  sea.dispose()
})
</script>

<template>
  <div ref="sceneContainer" class="scene"></div>
  <div class="shade"></div>
  <Navigation />

  <main class="content">
    <h1>Lichtjes op donker water</h1>
    <p class="subtitle">Eind juli 2026 zwommen 50.000 tot 60.000 mensen naar Ceuta.</p>
    <p class="source">
      Bron:
      <a
        href="https://nos.nl/artikel/2625206-stilte-na-de-storm-in-ceuta-en-fnideq-waar-inwoners-achterblijven-met-vragen"
        target="_blank"
        rel="noopener noreferrer"
        >NOS</a
      >
    </p>
  </main>

  <div id="verhaal" class="chapters">
    <Chapter
      v-for="chapter in chapters"
      :key="chapter.titel"
      :titel="chapter.titel"
      :tekst="chapter.tekst"
      :bronnen="chapter.bronnen"
    />
  </div>

  <section class="dream-section">
    <h2>Waar zou jij voor vertrekken?</h2>
    <p class="dream-subtitle">Kies één droom. Je lichtje vertrekt, het toeval beslist.</p>
    <DreamPicker @kies="kiesDroom" />
    <p v-if="gekozenDroom" class="chosen-dream">Je koos: {{ gekozenDroom }}</p>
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
  min-height: 100vh;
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

.source {
  margin: 0.75rem 0 0;
  color: #7fb3b5;
  font-size: 1rem;
  letter-spacing: 0.05em;
}

.source a {
  color: inherit;
  text-decoration: underline;
  text-decoration-color: rgba(127, 179, 181, 0.4);
  text-underline-offset: 0.2em;
  padding: 0.5rem 0.25rem;
}

.source a:hover,
.source a:focus-visible {
  color: #e9dfce;
  text-decoration-color: currentColor;
}
</style>
