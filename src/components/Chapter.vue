<script setup>
// Eén hoofdstuk van het verhaal. Wordt voor elk hoofdstuk hergebruikt.
import { computed } from 'vue'
import Beat from './Beat.vue'

const props = defineProps({
  titel: { type: String, required: true },
  tekst: { type: String, required: true },
  // Een lijst van bronnen, elk met een naam en een url: { naam, url }.
  bronnen: { type: Array, default: () => [] },
})

// Knipt de tekst op zinsgrenzen (na . ! of ?) en zet telkens twee zinnen in één beat.
// Er worden geen woorden aangepast of weggelaten, de tekst blijft zoals hij is.
const SENTENCES_PER_BEAT = 2

const beats = computed(() => {
  const sentences = props.tekst.split(/(?<=[.!?])\s+/)
  const result = []
  for (let i = 0; i < sentences.length; i += SENTENCES_PER_BEAT) {
    result.push(sentences.slice(i, i + SENTENCES_PER_BEAT).join(' '))
  }
  return result
})
</script>

<template>
  <section class="chapter">
    <h2>{{ titel }}</h2>
    <div class="beats">
      <Beat v-for="(beat, index) in beats" :key="index" :tekst="beat" />
    </div>
    <p v-if="bronnen.length" class="chapter-source">
      {{ bronnen.length > 1 ? 'Bronnen:' : 'Bron:' }}
      <template v-for="(bron, index) in bronnen" :key="bron.url">
        <span v-if="index > 0"> en </span>
        <a :href="bron.url" target="_blank" rel="noopener noreferrer">{{ bron.naam }}</a>
      </template>
    </p>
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
  color: #e9dfce;
}

/* De beats staan onder elkaar met ruimte ertussen. */
.beats {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1.5rem;
}

.chapter-source {
  margin: 0.5rem 0 0;
  color: #e9dfce;
  font-size: 0.875rem;
}

.chapter-source a {
  color: inherit;
  text-decoration: underline;
  text-decoration-color: rgba(233, 223, 206, 0.4);
  text-underline-offset: 0.2em;
  padding: 0.5rem 0.25rem;
}

.chapter-source a:hover,
.chapter-source a:focus-visible {
  text-decoration-color: currentColor;
}
</style>
