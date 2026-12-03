<script setup>
// Eén hoofdstuk van het verhaal. Wordt voor elk hoofdstuk hergebruikt.
// De namen komen overeen met het API-contract (hoofdstukken: titel, tekst, bron).
defineProps({
  titel: { type: String, required: true },
  tekst: { type: String, required: true },
  bron: { type: String, default: '' },
})
</script>

<template>
  <section class="chapter">
    <h2>{{ titel }}</h2>
    <p class="chapter-text">{{ tekst }}</p>
    <p v-if="bron" class="chapter-source">Bron: {{ bron }}</p>
  </section>
</template>

<style scoped>
/* Elk hoofdstuk vult minstens het scherm en staat gecentreerd. */
.chapter {
  box-sizing: border-box;
  min-height: 100vh;
  padding: 2rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
}

.chapter h2 {
  margin: 0 0 1rem;
  color: #ffffff;
}

.chapter-text {
  max-width: 40ch;
  margin: 0;
  color: #ffffff;
  font-size: 1.25rem;
}

.chapter-source {
  margin: 0.5rem 0 0;
  color: #ffffff;
  font-size: 0.875rem;
}
</style>
