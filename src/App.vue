<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import Sea from './three/Sea.js'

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
