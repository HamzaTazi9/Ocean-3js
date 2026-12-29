// Alle gesprekken met de backend staan in dit bestand. De rest van de site
// hoeft niet te weten hoe fetch() werkt, die vraagt het alleen aan deze functies.

// Het adres van de backend komt uit .env (VITE_API_URL), nooit uit de code.
const API_URL = import.meta.env.VITE_API_URL

// Haalt de laatste lichtjes op voor de zee.
// Geeft een lijst terug, of null als dat niet lukt (bijvoorbeeld als de backend uit staat).
export async function haalLichtjesOp() {
  try {
    const response = await fetch(`${API_URL}/lichtjes`)
    if (!response.ok) return null
    return await response.json()
  } catch {
    return null
  }
}

// Haalt op hoeveel lichtjes er zijn, per droom en per afloop.
// Geeft de aantallen terug, of null als dat niet lukt.
export async function haalStatsOp() {
  try {
    const response = await fetch(`${API_URL}/lichtjes/stats`)
    if (!response.ok) return null
    return await response.json()
  } catch {
    return null
  }
}

// Stuurt de gekozen droom naar de backend. De backend kiest de afloop en bewaart het lichtje.
// Geeft het opgeslagen lichtje terug, of null als dat niet lukt.
export async function stuurLichtje(droom) {
  try {
    const response = await fetch(`${API_URL}/lichtjes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ droom }),
    })
    if (!response.ok) return null
    return await response.json()
  } catch {
    return null
  }
}
