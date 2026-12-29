<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'

// Eén stukje tekst van een hoofdstuk: een beat (1 à 2 zinnen) of de titel. Wordt telkens hergebruikt.
// Het stukje staat in een hoog "slot". Zolang het slot in beeld is, blijft de tekst vastzitten
// in het midden van het scherm, terwijl de scène eronder beweegt.
defineProps({
  tekst: { type: String, required: true },
  // true = de titel van een hoofdstuk (een kop in plaats van een gewone alinea).
  kop: { type: Boolean, default: false },
})

// Is true zolang het slot in het midden van het scherm is. Daarna zet CSS de tekst aan of uit.
const slot = ref(null)
const zichtbaar = ref(false)
let observer = null

onMounted(() => {
  // IntersectionObserver is een functie van de browser die meldt wanneer iets in beeld komt of weggaat.
  // rootMargin kijkt maar naar het midden van het scherm: de bovenste en onderste 35% tellen niet mee.
  observer = new IntersectionObserver(
    (entries) => {
      zichtbaar.value = entries[entries.length - 1].isIntersecting
    },
    { rootMargin: '-35% 0px -35% 0px' },
  )
  observer.observe(slot.value)
})

onBeforeUnmount(() => {
  observer.disconnect()
})
</script>

<template>
  <div ref="slot" class="slot" :class="{ zichtbaar, kop }">
    <div class="inhoud">
      <component :is="kop ? 'h2' : 'p'" class="tekst">{{ tekst }}</component>
      <!-- Hier kan een hoofdstuk iets onder de tekst zetten, zoals de bronnen. -->
      <slot />
    </div>
  </div>
</template>

<style scoped>
/* Het slot is hoger dan het scherm: zo lang de bezoeker scrolt, blijft de tekst staan.
   Eerst vh voor oude browsers, daarna svh: dat blijft goed als de adresbalk op een gsm verspringt. */
.slot {
  min-height: 110vh;
  min-height: 110svh;
  /* Ruimte onder de tekst, zodat twee beats nooit tegen elkaar aan staan als de een de ander afwisselt. */
  padding-bottom: 20vh;
  padding-bottom: 20svh;
  display: flex;
  flex-direction: column;
  align-items: center;
}

/* De titel van een hoofdstuk blijft korter staan. */
.slot.kop {
  min-height: 70vh;
  min-height: 70svh;
}

/* sticky = blijft vastzitten op deze hoogte van het scherm, zolang het slot erlangs scrolt. */
.inhoud {
  position: sticky;
  top: 38vh;
  top: 38svh;
  color: #e9dfce;
  /* Begint onzichtbaar en iets lager. */
  opacity: 0;
  transform: translateY(1rem);
  transition:
    opacity 1s ease-out,
    transform 1s ease-out;
}

.slot.zichtbaar .inhoud {
  opacity: 1;
  transform: none;
}

.tekst {
  /* ch hangt van het lettertype af, dus de breedte staat hier en niet op .inhoud. */
  max-width: 34ch;
  margin: 0 auto;
}

p.tekst {
  font-size: clamp(1.25rem, 4vw, 1.75rem);
  line-height: 1.4;
}

/* Wie minder beweging wil: geen verschuiving, alleen een korte fade. */
@media (prefers-reduced-motion: reduce) {
  .inhoud {
    transform: none;
    transition: opacity 0.3s linear;
  }
}
</style>
