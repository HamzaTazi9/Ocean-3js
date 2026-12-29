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
// Zouden die twee zinnen samen te lang zijn om op een gsm te lezen, dan krijgt elke zin een eigen beat.
// Er worden geen woorden aangepast of weggelaten, de tekst blijft zoals hij is.
const SENTENCES_PER_BEAT = 2
const MAX_BEAT_LENGTH = 140 // aantal tekens

const beats = computed(() => {
  const sentences = props.tekst.split(/(?<=[.!?])\s+/)
  const result = []
  let current = []
  for (const sentence of sentences) {
    const tooLong = [...current, sentence].join(' ').length > MAX_BEAT_LENGTH
    if (current.length && (current.length >= SENTENCES_PER_BEAT || tooLong)) {
      result.push(current.join(' '))
      current = []
    }
    current.push(sentence)
  }
  if (current.length) result.push(current.join(' '))
  return result
})
</script>

<template>
  <section class="chapter">
    <Beat kop :tekst="titel" />
    <Beat v-for="(beat, index) in beats" :key="index" :tekst="beat">
      <!-- De bronnen horen bij het hele hoofdstuk: ze staan onder de laatste beat en verdwijnen met hem. -->
      <p v-if="index === beats.length - 1 && bronnen.length" class="chapter-source">
        {{ bronnen.length > 1 ? 'Bronnen:' : 'Bron:' }}
        <template v-for="(bron, bronIndex) in bronnen" :key="bron.url">
          <span v-if="bronIndex > 0"> en </span>
          <a :href="bron.url" target="_blank" rel="noopener noreferrer">{{ bron.naam }}</a>
        </template>
      </p>
    </Beat>
  </section>
</template>

<style scoped>
/* De hoogte komt nu van de slots in Beat.vue. Hier alleen de ruimte aan de zijkant en het midden. */
.chapter {
  box-sizing: border-box;
  padding: 0 2rem;
  text-align: center;
}

.chapter-source {
  margin: 1rem 0 0;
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
