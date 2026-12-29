// De open lijn met de backend. Met fetch() vraagt de site zelf iets, hier luistert ze:
// de backend stuurt uit zichzelf een bericht als er ergens een nieuw lichtje bij komt.

// Het adres van de backend komt uit .env (VITE_API_URL), nooit uit de code.
const API_URL = import.meta.env.VITE_API_URL

// Roept `bijNieuwLichtje` op voor elk nieuw lichtje, van welke bezoeker ook.
// Geeft een functie terug die de verbinding weer sluit.
export function luisterNaarLichtjes(bijNieuwLichtje) {
  if (!API_URL) return () => {}
  let primus = null

  // De backend maakt zelf het Primus-bestand voor de browser, dus we hebben geen extra pakketje nodig.
  // Staat de backend uit, dan laadt het niet en gebeurt er niets: de site werkt gewoon verder.
  const script = document.createElement('script')
  script.src = `${API_URL}/primus/primus.js`
  script.onload = () => {
    // Valt de verbinding weg, dan probeert Primus zelf opnieuw te verbinden.
    primus = new window.Primus(API_URL)
    primus.on('data', (bericht) => {
      if (bericht?.event === 'lichtje:nieuw') bijNieuwLichtje(bericht.lichtje)
    })
  }
  document.head.append(script)

  return () => {
    script.onload = null
    script.remove()
    primus?.end()
  }
}
