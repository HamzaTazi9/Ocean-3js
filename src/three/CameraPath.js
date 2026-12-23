// De haltes van de camera, in de volgorde van het verhaal.
// height = hoe hoog boven het water, z = hoe ver naar achteren (kleiner = dichter bij Ceuta),
// tilt = hoeveel de camera omhoog kijkt.
const COAST = { height: 3, z: 21, tilt: 0.04 } // START: op de kust van Marokko
export const AT_SEA = { height: 2, z: 10, tilt: 0.1 } // op het water, waar het lichtje van de bezoeker vertrekt
// Later komt hier een halte bij voor de oversteek naar Ceuta.
const STOPS = [COAST, AT_SEA]

const SMOOTHNESS = 4 // hoe snel de camera het scrollen volgt: lager = trager en zachter

// Wie in zijn instellingen "minder beweging" heeft gekozen, krijgt een camera die stilstaat op het water.
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

// De weg die de camera aflegt terwijl de bezoeker scrolt.
// Deze klasse weet niets van scrollen: ze krijgt alleen een getal, de plek op de weg.
export default class CameraPath {
  constructor(camera) {
    this.camera = camera
    this.target = null // waar de camera naartoe moet (0 = eerste halte, 1 = tweede halte, 0,5 = halverwege)
    this.current = 0 // waar de camera nu is
    this.placeCamera(reducedMotion ? AT_SEA : COAST)
  }

  // Zegt waar de camera naartoe moet. De camera gaat er in update() rustig heen.
  setProgress(progress) {
    const isFirstTime = this.target === null
    this.target = Math.min(STOPS.length - 1, Math.max(0, progress))
    // Wie de pagina halverwege herlaadt, begint meteen op de juiste plek.
    if (isFirstTime) this.moveTo(this.target)
  }

  // Wordt door Sea.js bij elk beeld aangeroepen. `seconds` is de tijd sinds het vorige beeld.
  // De camera legt telkens een deel van de resterende weg af. Zo schokt ze niet
  // bij elke draai van het muiswiel, en gaat ze op elk scherm even snel.
  update(seconds) {
    if (this.target === null || this.current === this.target) return
    const rest = this.target - this.current
    const isAlmostThere = Math.abs(rest) < 0.0001
    this.moveTo(isAlmostThere ? this.target : this.current + rest * (1 - Math.exp(-SMOOTHNESS * seconds)))
  }

  // Zet de camera op een plek tussen twee haltes.
  moveTo(progress) {
    this.current = progress
    if (reducedMotion) return

    const index = Math.min(Math.floor(progress), STOPS.length - 2)
    const from = STOPS[index]
    const to = STOPS[index + 1]
    const part = progress - index
    const eased = part * part * (3 - 2 * part) // zacht vertrekken en zacht aankomen
    this.camera.position.set(0, mix(from.height, to.height, eased), mix(from.z, to.z, eased))
    this.camera.rotation.x = mix(from.tilt, to.tilt, eased)
  }

  placeCamera(stop) {
    this.camera.position.set(0, stop.height, stop.z)
    this.camera.rotation.x = stop.tilt
  }
}

// Een getal tussen start en end: bij amount 0 is het start, bij amount 1 is het end.
function mix(start, end, amount) {
  return start + (end - start) * amount
}
