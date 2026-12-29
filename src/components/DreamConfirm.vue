<script setup>
import { onMounted, ref } from 'vue'

// De vraag voor het lichtje vertrekt: zo kan een bezoeker een verkeerde klik nog herstellen.
defineProps({
  droom: { type: String, required: true },
})

// Meldt het antwoord aan het component dat dit gebruikt (App.vue).
const emit = defineEmits(['ja', 'nee'])

// Zet de focus op de vraag, zodat je met het toetsenbord meteen verder kunt (Tab, Enter of Escape)
// en een schermlezer de vraag voorleest.
const vraag = ref(null)
onMounted(() => vraag.value.focus())
</script>

<template>
  <div
    ref="vraag"
    class="confirm"
    role="group"
    aria-labelledby="confirm-vraag"
    tabindex="-1"
    @keydown.esc="emit('nee')"
  >
    <p id="confirm-vraag" class="vraag">
      Kies je {{ droom }}?
      <span class="uitleg">Dit kun je niet meer veranderen.</span>
    </p>
    <div class="antwoorden">
      <button type="button" class="antwoord ja" @click="emit('ja')">Ja, vertrek</button>
      <button type="button" class="antwoord" @click="emit('nee')">Nee, kies opnieuw</button>
    </div>
  </div>
</template>

<style scoped>
.confirm {
  margin-top: 1rem;
  padding: 1.1rem 1.5rem 1.3rem;
  border: 1px solid rgba(233, 223, 206, 0.3);
  border-radius: 6px;
  background: rgba(16, 29, 43, 0.85);
  color: #e9dfce;
}

/* De vraag krijgt de focus via code, daar is geen rand voor nodig. De knoppen houden die wel. */
.confirm:focus {
  outline: none;
}

.vraag {
  margin: 0 0 1rem;
  font-size: 1.4rem;
}

.uitleg {
  display: block;
  margin-top: 0.2rem;
  font-size: 1.1rem;
  font-style: italic;
}

.antwoorden {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.75rem;
}

.antwoord {
  padding: 0.6rem 1.2rem;
  border: 1px solid rgba(233, 223, 206, 0.6);
  border-radius: 6px;
  background: transparent;
  color: #e9dfce;
  font-family: inherit;
  font-size: 1.15rem;
  cursor: pointer;
}

.antwoord:hover {
  border-color: #e9dfce;
  background: rgba(23, 64, 74, 0.78);
}

.antwoord:focus-visible {
  outline: 2px solid #e9dfce;
  outline-offset: 3px;
}

.ja,
.ja:hover {
  border-color: #e9dfce;
  background: #e9dfce;
  color: #101d2b;
}
</style>
