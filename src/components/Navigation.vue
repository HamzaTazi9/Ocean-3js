<script setup>
// De links bovenaan. Elke link springt naar een deel van de pagina met dat id.
const links = [
  { label: 'Het verhaal', href: '#verhaal' },
  { label: 'De oversteek', href: '#oversteek' },
  { label: 'De cijfers', href: '#cijfers' },
]
</script>

<template>
  <nav class="navigation">
    <a class="brand" href="#">Lichtjes op donker water</a>
    <ul class="links">
      <li v-for="link in links" :key="link.href">
        <a :href="link.href">{{ link.label }}</a>
      </li>
    </ul>
  </nav>
</template>

<style scoped>
/* De balk blijft bovenaan staan, ook als je scrolt. */
.navigation {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 1.25rem 2rem;
  font-family: 'Cormorant Garamond', Georgia, serif;
}

/* De naam van de site: klein, in hoofdletters, met veel ruimte tussen de letters. */
.brand {
  color: #7fb3b5;
  font-size: 0.95rem;
  letter-spacing: 0.2em;
  text-transform: uppercase;
  text-decoration: none;
}

.links {
  display: flex;
  gap: 2.5rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.links a {
  color: #e9dfce;
  font-size: 1.1rem;
  text-decoration: none;
  /* Een dun lijntje eronder dat pas verschijnt als je erover gaat. */
  border-bottom: 1px solid transparent;
  padding-bottom: 0.25rem;
  transition: border-color 0.3s, color 0.3s;
}

.links a:hover {
  color: #7fb3b5;
  border-bottom-color: #7fb3b5;
}

/* Op een smal scherm staan de naam en de links onder elkaar, in het midden. */
@media (max-width: 600px) {
  .navigation {
    flex-direction: column;
    gap: 0.5rem;
    padding: 1rem;
  }

  .links {
    gap: 1.25rem;
  }

  .links a {
    font-size: 1rem;
  }
}
</style>
