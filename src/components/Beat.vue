<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'

// Eén korte beat (1 à 2 zinnen) van een hoofdstuk. Wordt voor elke beat hergebruikt.
defineProps({
  tekst: { type: String, required: true },
})

// Wordt true zodra de beat in beeld komt. Daarna laat CSS hem zacht verschijnen.
const beat = ref(null)
const zichtbaar = ref(false)
let observer = null

onMounted(() => {
  // IntersectionObserver is een functie van de browser die meldt wanneer iets in beeld komt.
  observer = new IntersectionObserver(
    ([entry]) => {
      if (entry.isIntersecting) {
        zichtbaar.value = true
        observer.disconnect()
      }
    },
    { threshold: 0.3 },
  )
  observer.observe(beat.value)
})

onBeforeUnmount(() => {
  observer.disconnect()
})
</script>

<template>
  <p ref="beat" class="beat" :class="{ zichtbaar }">{{ tekst }}</p>
</template>

<style scoped>
.beat {
  max-width: 28ch;
  margin: 0;
  color: #ffffff;
  font-size: clamp(1.25rem, 4vw, 1.75rem);
  line-height: 1.4;
  /* Begint onzichtbaar en iets lager. */
  opacity: 0;
  transform: translateY(1rem);
  transition:
    opacity 1s ease-out,
    transform 1s ease-out;
}

.beat.zichtbaar {
  opacity: 1;
  transform: none;
}

/* Wie minder beweging wil: geen verschuiving, alleen een korte fade. */
@media (prefers-reduced-motion: reduce) {
  .beat {
    transform: none;
    transition: opacity 0.3s linear;
  }
}
</style>
