<script setup>
import { ref } from 'vue'

// De vijf dromen met hun kleur. De kleuren zijn dezelfde als in src/three/Lights.js.
// Later kunnen beide bestanden de kleuren uit één gedeeld bestand halen.
const dreams = [
  { naam: 'thuis', kleur: '#F2AD55' },
  { naam: 'werk', kleur: '#36A6A0' },
  { naam: 'studie', kleur: '#477FAD' },
  { naam: 'familie', kleur: '#C97860' },
  { naam: 'vrijheid', kleur: '#E9DFCE' },
]

// Onthoudt welke droom is gekozen, zodat die knop sterker kan gloeien.
const gekozen = ref('')

// Geeft de gekozen droom door aan het component dat dit gebruikt (App.vue).
const emit = defineEmits(['kies'])

function kies(naam) {
  gekozen.value = naam
  emit('kies', naam)
}
</script>

<template>
  <div class="dream-picker">
    <button
      v-for="dream in dreams"
      :key="dream.naam"
      type="button"
      class="dream-button"
      :class="{ chosen: gekozen === dream.naam }"
      :style="{ '--kleur': dream.kleur }"
      :aria-pressed="gekozen === dream.naam"
      @click="kies(dream.naam)"
    >
      <span class="naam">{{ dream.naam }}</span>
      <span v-if="gekozen === dream.naam" class="label">gekozen</span>
    </button>
  </div>
</template>

<style scoped>
.dream-picker {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  align-items: flex-start;
  /* Eerst de ruimte tussen de rijen, dan tussen de knoppen naast elkaar. Op gsm staan er twee rijen:
     daar moet het woordje "gekozen" tussen passen. */
  gap: 1.9rem 0.9rem;
  /* Ruimte onder de knoppen voor het woordje "gekozen". */
  padding-bottom: 1.6rem;
  max-width: 40rem;
}

/* Donkere, half-transparante knop met een dunne rand in de droomkleur. */
.dream-button {
  position: relative;
  display: inline-flex;
  align-items: center;
  padding: 0.7rem 1.4rem;
  border: 1px solid color-mix(in srgb, var(--kleur) 60%, transparent);
  border-radius: 6px;
  background: rgba(16, 29, 43, 0.72);
  color: #e9dfce;
  font-family: 'Cormorant Garamond', Georgia, serif;
  font-size: 1.25rem;
  font-weight: 500;
  cursor: pointer;
  transition: box-shadow 0.25s, border-color 0.25s, background 0.25s;
}

.dream-button:hover {
  border-color: var(--kleur);
  background: rgba(23, 64, 74, 0.78);
  box-shadow: 0 0 1rem color-mix(in srgb, var(--kleur) 35%, transparent);
}

.dream-button:focus-visible {
  outline: 2px solid var(--kleur);
  outline-offset: 3px;
}

/* De gekozen knop wordt een licht: gevuld met de droomkleur en gloeiend. */
.dream-button.chosen {
  border-color: var(--kleur);
  background: var(--kleur);
  color: #101d2b;
  box-shadow:
    0 0 1.2rem var(--kleur),
    0 0 3rem color-mix(in srgb, var(--kleur) 60%, transparent);
}

.label {
  position: absolute;
  top: 100%;
  left: 0;
  right: 0;
  margin-top: 0.25rem;
  font-size: 0.95rem;
  font-style: italic;
  color: var(--kleur);
}
</style>
