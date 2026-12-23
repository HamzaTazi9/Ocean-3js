import { Color, PerspectiveCamera, Scene, WebGPURenderer } from 'three/webgpu'
import Backdrop from './Backdrop.js'
import Lights from './Lights.js'
import Mist from './Mist.js'
import Water from './Water.js'

const SKY_COLOR = '#101D2B' // dezelfde kleur als het water in de verte
const MOBILE_WIDTH = 768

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

    // Op gsm ook minder mist en minder lichtjes.
    this.mist.setMobile(isMobile)
    this.lights.setMobile(isMobile)

    // Op gsm minder pixels tekenen, zodat het vlot blijft lopen.
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, isMobile ? 1.5 : 2))
    this.renderer.setSize(width, height)
  }

  // Laat het lichtje van de bezoeker vertrekken, in de kleur van de gekozen droom.
  launchLight(droom) {
    this.lights.launch(droom)
  }

  render() {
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
