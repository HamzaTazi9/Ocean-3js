import { AnimationMixer, Group, Mesh, MeshBasicNodeMaterial } from 'three/webgpu'
import {
  color,
  dot,
  float,
  max,
  mix,
  normalMap,
  normalView,
  normalize,
  positionWorld,
  positionViewDirection,
  reflect,
  screenUV,
  smoothstep,
  texture,
  time,
  uniform,
  uv,
  vec2,
  vec3,
  viewportSharedTexture,
} from 'three/tsl'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import HeadParticles from './HeadParticles.js'
import HeadRing from './HeadRing.js'
import HeadRipples from './HeadRipples.js'

const MODEL_URL = '/models/waterhoofd.glb'

// Kleuren uit ons storyboard, dezelfde sfeer als de zee.
const WATER_TINT = '#8FC4C8' // het water in het hoofd kleurt het licht een beetje teal
const DEEP_COLOR = '#1B5560' // Deep Teal: de donkere kern van het hoofd
const SKY_COLOR = '#A9C6D2' // de avondlucht die in het hoofd weerspiegelt
const GLINT_COLOR = '#F2A65A' // de amberkleurige schittering van de zon

// Waar de zon staat, gezien vanaf de camera: ver weg, laag en iets naar rechts.
const SUN_DIRECTION = [0.45, 0.35, 0.6]

const SCALE = 8 // het model is op ware grootte (een halve meter); op zee maken we het groot
const DISTANCE_Z = 2 // de camera staat op z = 10, dus het hoofd staat 8 meter verder
const SIDE = 0.53 // op een breed scherm staat het hoofd links, halverwege tussen de tekst en de rand
const LOOK_RIGHT = 0.75 // het hoofd is naar rechts gedraaid, zodat het naar Ceuta kijkt (in radialen)
const HIDDEN_Y = -4 // zo diep dat het hoofd helemaal onder water zit
const WIDE_ASPECT = 1.3 // vanaf deze verhouding (breedte / hoogte) past het hoofd naast de tekst

// Wanneer het hoofd stijgt en uiteenvalt, als deel van hoofdstuk 1 (0 = begin, 1 = einde).
const RISE_START = 0
const RISE_END = 0.30
const BURST_START = 0.68
const BURST_END = 0.95
// Hoe sterk de gouden lijntjes van het model oplichten. Laag houdt het gezicht rustig, zonder uitdrukking.
const GOLD_STRENGTH = 0.25
const SPLIT_FADE = 0.1 // zo snel (als deel van het uiteenvallen) maakt het hoofd plaats voor de deeltjes
const LOAD_FROM = -0.6 // het model laadt pas als hoofdstuk 1 dichterbij komt

const DROPLET_COLOR = '#CFE6EA' // druppels en bubbels zijn iets lichter dan het hoofd zelf
const LIFE_ANIMATIONS = ['Bubbels_Drijven', 'Druppels_Drijven'] // de animaties van het model die we afspelen

const SMOOTHNESS = 2.4 // hoe snel het hoofd het scrollen volgt: lager = trager en rustiger

// Wie "minder beweging" heeft gekozen, ziet het hoofd meteen staan, zonder stijgen of zakken.
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

// Gaat zacht van 0 naar 1 tussen start en end: traag vertrekken en traag aankomen.
function ease(value, start, end) {
  const part = Math.min(1, Math.max(0, (value - start) / (end - start)))
  return part * part * (3 - 2 * part)
}

// Het hoofd van water dat in hoofdstuk 1 uit de zee komt.
// Het stelt Mohamed voor, maar toont geen echt persoon.
export default class WaterHead {
  constructor(scene) {
    this.scene = scene
    this.mesh = null // komt er pas als het model geladen is
    this.isLoading = false
    this.isDisposed = false
    this.target = 0 // hoe hoog het hoofd moet komen (0 = onder water, 1 = helemaal boven)
    this.height = 0 // hoe hoog het nu is
    this.burstTarget = 0 // hoever het hoofd uiteen moet vallen (0 = heel, 1 = helemaal gevallen)
    this.burst = 0 // hoever het nu is
    this.particles = null // komt er pas als het model geladen is
    this.ripples = null // de ringen op het water waar de deeltjes landen
    this.ring = null // de rimpelring om het hoofd
    this.life = null // de druppels en bubbels, uit het model
    this.mixer = null // speelt hun animatie af
    this.isMobile = false
    this.dissolve = uniform(1) // 1 = het hoofd is helemaal te zien, 0 = het is vervangen door deeltjes
    this.x = 0
  }

  // Wordt aangeroepen bij het scrollen: 0 = hoofdstuk 1 begint, 1 = hoofdstuk 1 is voorbij.
  setProgress(progress) {
    if (progress > LOAD_FROM) this.load()
    this.target = ease(progress, RISE_START, RISE_END)
    this.burstTarget = ease(progress, BURST_START, BURST_END)
    if (reducedMotion) {
      this.target = Math.round(this.target)
      this.burstTarget = Math.round(this.burstTarget)
    }
  }

  async load() {
    if (this.isLoading) return
    this.isLoading = true
    try {
      const model = await new GLTFLoader().loadAsync(MODEL_URL)
      this.build(model.scene, model.animations)
    } catch {
      // Lukt het laden niet, dan blijft de zee gewoon zonder hoofd.
      console.warn('Het waterhoofd kon niet geladen worden.')
    }
  }

  // Haalt het hoofd uit het model en geeft het ons eigen watermateriaal.
  build(model, animations) {
    if (this.isDisposed) return
    const head = model.getObjectByName('Waterhoofd')
    this.goldMap = head.material.emissiveMap
    this.waveMap = head.material.normalMap
    this.geometry = head.geometry
    this.material = this.createMaterial()

    this.mesh = new Mesh(this.geometry, this.material)
    this.mesh.scale.setScalar(SCALE)
    this.mesh.rotation.y = LOOK_RIGHT
    this.mesh.renderOrder = 2 // na de zee, de mist en de lichtjes: die zie je door het hoofd heen
    this.particles = new HeadParticles(this.geometry, SCALE, LOOK_RIGHT)
    this.particles.setMobile(this.isMobile)
    this.ripples = new HeadRipples(this.particles.landings)
    this.ripples.setMobile(this.isMobile)
    this.ring = new HeadRing(reducedMotion)
    this.createLife(model, animations)
    this.place()
    this.scene.add(this.mesh)
    this.scene.add(this.particles.mesh)
    this.scene.add(this.ripples.mesh)
    this.scene.add(this.ring.mesh)
    this.scene.add(this.life)
  }

  // Haalt de druppels en bubbels uit het model, geeft ze ons watermateriaal en speelt hun animatie af.
  createLife(model, animations) {
    this.life = new Group()
    this.life.scale.setScalar(SCALE)
    this.life.rotation.y = LOOK_RIGHT
    this.lifeMaterial = this.createDropletMaterial()
    for (const name of ['Bubbels', 'Druppels']) {
      const part = model.getObjectByName(name)
      part.material.dispose() // het glasmateriaal uit het model gebruiken we niet
      part.material = this.lifeMaterial
      part.renderOrder = 3 // na het hoofd
      this.life.add(part)
    }
    // De animaties in het model laten de druppels en bubbels langzaam drijven.
    this.mixer = new AnimationMixer(this.life)
    for (const clip of animations) {
      if (LIFE_ANIMATIONS.includes(clip.name)) this.mixer.clipAction(clip).play()
    }
  }

  // TSL: een druppel of bubbel van water: je ziet de zee erdoor, met een lichte rand en een glinstering.
  createDropletMaterial() {
    const material = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false })
    const facing = max(dot(normalView, positionViewDirection), 0)
    const edge = float(1).sub(facing).pow(2)
    const behind = viewportSharedTexture(screenUV.add(normalView.xy.mul(0.04))).rgb
    material.colorNode = mix(behind.mul(color(WATER_TINT)), color(DROPLET_COLOR), edge.mul(0.8).add(0.1))
    // Vlak boven het water lossen ze op in de zee, net als het hoofd, en ze verdwijnen met het hoofd.
    material.opacityNode = smoothstep(0, 0.9, positionWorld.y).mul(this.dissolve).mul(0.85)
    return material
  }

  // TSL: de kleur van het hoofd, per pixel.
  createMaterial() {
    const material = new MeshBasicNodeMaterial({ transparent: true })

    // 1. De richting van het oppervlak, met rimpels die langzaam naar beneden stromen.
    const flow = uv().add(vec2(0, time.mul(reducedMotion ? 0 : 0.015)))
    const normal = normalize(normalMap(texture(this.waveMap, flow), vec2(1.1)))
    const facing = max(dot(normal, positionViewDirection), 0)

    // 2. Water breekt het licht: we tonen wat achter het hoofd ligt, een beetje verschoven.
    const behind = viewportSharedTexture(screenUV.add(vec2(normal.x, normal.y.negate()).mul(0.14))).rgb
    const inside = mix(behind.mul(color(WATER_TINT)), color(DEEP_COLOR), 0.2)

    // 3. Aan de randen (waar je er schuin op kijkt) weerspiegelt water de lucht.
    const edge = float(1).sub(facing).pow(2.8)
    const mirrored = reflect(positionViewDirection.negate(), normal)
    const sky = color(SKY_COLOR).mul(smoothstep(-0.4, 0.9, mirrored.y).mul(0.9).add(0.1))

    // 4. De zon schittert op de natte rand, en de gouden lijntjes komen uit het model.
    const sun = normalize(vec3(...SUN_DIRECTION))
    const glint = max(dot(mirrored, sun), 0).pow(110).mul(1.5)
    const gold = texture(this.goldMap).rgb.mul(GOLD_STRENGTH)

    material.colorNode = mix(inside, sky, edge.mul(0.95).add(0.05))
      .add(color(GLINT_COLOR).mul(glint))
      .add(gold)
    // 5. Vlak boven het water lost het hoofd op in de zee, zodat er geen harde rand is.
    material.opacityNode = smoothstep(0, 0.9, positionWorld.y).mul(this.dissolve)
    return material
  }

  // Wordt door Sea.js aangeroepen als het venster van grootte verandert.
  // Op een smal scherm is er geen plaats naast de tekst: daar staat het hoofd in het midden.
  fit(camera) {
    const halfAngle = (camera.fov / 2) * (Math.PI / 180)
    // Hoe breed de camera kijkt op de afstand van het hoofd, vanaf het midden tot de rand.
    const visibleHalfWidth = Math.tan(halfAngle) * (camera.position.z - DISTANCE_Z) * camera.aspect
    this.x = camera.aspect > WIDE_ASPECT ? -visibleHalfWidth * SIDE : 0
    this.place()
  }

  // Op gsm tekenen we minder deeltjes.
  setMobile(isMobile) {
    this.isMobile = isMobile
    if (this.particles) this.particles.setMobile(isMobile)
    if (this.ripples) this.ripples.setMobile(isMobile)
  }

  place() {
    if (!this.mesh) return
    const y = HIDDEN_Y * (1 - this.height)
    this.mesh.position.set(this.x, y, DISTANCE_Z)
    this.life.position.copy(this.mesh.position)
    this.ring.setOrigin(this.x, DISTANCE_Z)
    this.particles.setOrigin(this.x, y, DISTANCE_Z)
    this.ripples.setOrigin(this.x, y, DISTANCE_Z)
    // Onder water tekenen we het hoofd niet, en als het uiteengevallen is ook niet meer.
    this.mesh.visible = this.height > 0.001 && this.burst < SPLIT_FADE
    this.life.visible = this.mesh.visible
  }

  // Wordt bij elk beeld aangeroepen: het hoofd volgt het scrollen rustig, zonder schokken.
  update(seconds) {
    if (!this.mesh) return
    const step = reducedMotion ? 1 : 1 - Math.exp(-SMOOTHNESS * seconds)
    this.height += (this.target - this.height) * step
    this.burst += (this.burstTarget - this.burst) * step
    this.dissolve.value = 1 - ease(this.burst, 0, SPLIT_FADE)
    // Bij "minder beweging" staan de druppels en bubbels stil.
    if (!reducedMotion) this.mixer.update(seconds)
    this.ring.setStrength(this.height * this.dissolve.value)
    this.particles.setFall(this.burst)
    this.ripples.setFall(this.burst)
    this.place()
  }

  dispose() {
    this.isDisposed = true
    if (!this.mesh) return
    this.scene.remove(this.mesh)
    this.scene.remove(this.particles.mesh)
    this.scene.remove(this.ripples.mesh)
    this.scene.remove(this.ring.mesh)
    this.scene.remove(this.life)
    this.mixer.stopAllAction()
    this.lifeMaterial.dispose()
    for (const part of this.life.children) part.geometry.dispose()
    this.ring.dispose()
    this.particles.dispose()
    this.ripples.dispose()
    this.geometry.dispose()
    this.material.dispose()
    this.goldMap.dispose()
    this.waveMap.dispose()
  }
}
