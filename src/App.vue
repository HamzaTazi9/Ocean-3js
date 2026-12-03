<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import Sea from './three/Sea.js'
import Chapter from './components/Chapter.vue'
import DreamPicker from './components/DreamPicker.vue'

// Voorbeeldhoofdstukken (placeholder). De echte tekst komt later, met bron.
const chapters = [
  { titel: 'Hoofdstuk 1', tekst: 'Voorbeeldtekst voor het eerste hoofdstuk.', bron: 'voorbeeld' },
  { titel: 'Hoofdstuk 2', tekst: 'Voorbeeldtekst voor het tweede hoofdstuk.', bron: 'voorbeeld' },
  { titel: 'Hoofdstuk 3', tekst: 'Voorbeeldtekst voor het derde hoofdstuk.', bron: 'voorbeeld' },
]

// De droom die de bezoeker koos. Leeg tot er op een knop is geklikt.
const gekozenDroom = ref('')

const sceneContainer = ref(null)
let sea = null

onMounted(() => {
  sea = new Sea(sceneContainer.value)
  sea.start()
})

onBeforeUnmount(() => {
  sea.dispose()
})
</script>

<template>
  <div ref="sceneContainer" class="scene"></div>

  <main class="content">
    <h1>Lichtjes op donker water</h1>
    <p class="subtitle">Eind juli 2026 zwommen 50.000 tot 60.000 mensen naar Ceuta.</p>
    <p class="source">Bron: NOS</p>
  </main>

  <div class="chapters">
    <Chapter
      v-for="chapter in chapters"
      :key="chapter.titel"
      :titel="chapter.titel"
      :tekst="chapter.tekst"
      :bron="chapter.bron"
    />
  </div>

  <section class="dream-section">
    <h2>Waar zou jij voor vertrekken?</h2>
    <DreamPicker @kies="gekozenDroom = $event" />
    <p v-if="gekozenDroom" class="chosen">Je koos: {{ gekozenDroom }}</p>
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

/* Alle Vue-inhoud komt boven de scène. */
.content {
  position: relative;
  z-index: 1;
  padding: 2rem;
  box-sizing: border-box;
  min-height: 100vh;
  /* Flexbox: zet de inhoud horizontaal en verticaal in het midden. */
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
}

/* De hoofdstukken komen ook boven de scène te liggen. */
.chapters {
  position: relative;
  z-index: 1;
}

/* Het scherm waar de bezoeker een droom kiest, ook gecentreerd boven de zee. */
.dream-section {
  position: relative;
  z-index: 1;
  box-sizing: border-box;
  min-height: 100vh;
  padding: 2rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
}

.dream-section h2 {
  margin: 0 0 1.5rem;
  color: #ffffff;
}

.chosen {
  margin: 1.5rem 0 0;
  color: #ffffff;
  font-size: 1.125rem;
}

.content h1 {
  margin: 0;
  color: #ffffff;
}

.subtitle {
  margin: 1rem 0 0;
  color: #ffffff;
  font-size: 1.25rem;
}

.source {
  margin: 0.5rem 0 0;
  color: #ffffff;
  font-size: 0.875rem;
}
</style>
