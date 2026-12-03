<script setup>
// De vijf dromen met hun kleur. De kleuren zijn dezelfde als in src/three/Lights.js.
// Later kunnen beide bestanden de kleuren uit één gedeeld bestand halen.
const dreams = [
  { naam: 'thuis', kleur: '#F2AD55' },
  { naam: 'werk', kleur: '#36A6A0' },
  { naam: 'studie', kleur: '#477FAD' },
  { naam: 'familie', kleur: '#C97860' },
  { naam: 'vrijheid', kleur: '#E9DFCE' },
]

// Geeft de gekozen droom door aan het component dat dit gebruikt (App.vue).
const emit = defineEmits(['kies'])
</script>

<template>
  <div class="dream-picker">
    <button
      v-for="dream in dreams"
      :key="dream.naam"
      type="button"
      class="dream-button"
      :style="{ backgroundColor: dream.kleur }"
      @click="emit('kies', dream.naam)"
    >
      {{ dream.naam }}
    </button>
  </div>
</template>

<style scoped>
.dream-picker {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.75rem;
}

.dream-button {
  padding: 0.75rem 1.5rem;
  border: none;
  border-radius: 999px;
  color: #020a14;
  font-size: 1.125rem;
  font-weight: 600;
  text-transform: capitalize;
  cursor: pointer;
}

.dream-button:hover {
  filter: brightness(1.1);
}
</style>
