import { Color, PerspectiveCamera, Scene, WebGPURenderer } from 'three/webgpu'
import Backdrop from './Backdrop.js'
import Lights, { OWN_LIGHT_END_Z } from './Lights.js'
import Mist from './Mist.js'
import Water from './Water.js'

const SKY_COLOR = '#101D2B' // dezelfde kleur als het water in de verte
const MOBILE_WIDTH = 768
const CEUTA_X = 70 // waar de stad ligt op de achtergrondfoto, gemeten vanaf het midden van de foto
const MAX_FRAME_SECONDS = 0.1 // na een pauze (ander tabblad) springt het lichtje zo niet vooruit

// Beheert de Three.js-scène: scène, camera, renderer en de animatielus.
// Deze klasse weet niets van Vue, zodat de scène los staat van de componenten.
export default class Sea {
  constructor(container) {
    this.container = container

    this.scene = new Scene()
    this.scene.background = new Color(SKY_COLOR)

    this.camera = new PerspectiveCamera(60, 1, 0.1, 1000)
    this.camera.position.set(0, 2, 10)
    // Een klein beetje omhoog kijken, zodat de horizon onder de titel ligt.
    this.camera.rotation.x = 0.1

    this.backdrop = new Backdrop()
    this.scene.add(this.backdrop.mesh)

    this.water = new Water()
    this.scene.add(this.water.mesh)

    this.lights = new Lights()
    this.scene.add(this.lights.mesh)

    this.mist = new Mist()
    this.scene.add(this.mist.group)

    this.renderer = new WebGPURenderer({ antialias: true })
    this.previousTime = 0 // wanneer het vorige beeld getekend werd

    // Zo blijft "this" naar deze klasse wijzen als de browser de functie oproept.
    this.onResize = this.onResize.bind(this)
    this.render = this.render.bind(this)
  }

  start() {
    this.container.appendChild(this.renderer.domElement)
    this.onResize()
    window.addEventListener('resize', this.onResize)
    this.renderer.setAnimationLoop(this.render)
  }

  onResize() {
    const width = window.innerWidth
    const height = window.innerHeight
    const isMobile = width < MOBILE_WIDTH

    this.camera.aspect = width / height
    this.camera.updateProjectionMatrix()
    // Op een smal scherm schuift de achtergrond, zodat Ceuta in beeld blijft.
    this.backdrop.fitToCamera(this.camera)
    this.lights.setDestination(this.findCeutaX())

    // Op gsm ook minder mist en minder lichtjes.
    this.mist.setMobile(isMobile)
    this.lights.setMobile(isMobile)

    // Op gsm minder pixels tekenen, zodat het vlot blijft lopen.
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, isMobile ? 1.5 : 2))
    this.renderer.setSize(width, height)
  }

  // Waar moet het lichtje uitkomen zodat het voor Ceuta ligt, gezien vanaf de camera?
  // De foto staat veel verder weg dan het einde van de tocht. We trekken een rechte lijn
  // van de camera naar de stad en kijken waar het lichtje op die lijn ligt.
  findCeutaX() {
    const backdrop = this.backdrop.mesh.position
    const cameraZ = this.camera.position.z
    const part = (cameraZ - OWN_LIGHT_END_Z) / (cameraZ - backdrop.z)
    return (backdrop.x + CEUTA_X) * part
  }

  // Laat het lichtje van de bezoeker vertrekken, in de kleur van de gekozen droom.
  launchLight(droom) {
    this.lights.launch(droom)
  }

  // Zet de lichtjes uit de backend op de zee.
  setLights(lichtjes) {
    this.lights.setLights(lichtjes)
  }

  // De browser geeft bij elk beeld de tijd mee, in milliseconden.
  render(now) {
    const seconds = Math.min((now - this.previousTime) / 1000, MAX_FRAME_SECONDS)
    this.previousTime = now
    this.lights.update(seconds)
    this.renderer.render(this.scene, this.camera)
  }

  dispose() {
    this.renderer.setAnimationLoop(null)
    window.removeEventListener('resize', this.onResize)
    this.backdrop.dispose()
    this.water.dispose()
    this.lights.dispose()
    this.mist.dispose()
    this.renderer.dispose()
    this.renderer.domElement.remove()
  }
}
