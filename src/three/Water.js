import { Mesh, MeshBasicNodeMaterial, PlaneGeometry } from 'three/webgpu'
import {
  Fn,
  cameraPosition,
  color,
  cos,
  dot,
  float,
  max,
  mix,
  normalize,
  positionLocal,
  reflect,
  sin,
  smoothstep,
  time,
  vec2,
  vec3,
} from 'three/tsl'

// Kleuren uit ons storyboard.
const DEEP_COLOR = '#0A1520' // het diepe water, nog donkerder dan Midnight Navy
const BODY_COLOR = '#17404A' // Deep Teal: licht dat door de golftoppen schijnt
const SKY_TOP = '#1E3247' // de navy lucht recht boven ons (wordt weerspiegeld vooraan)
const SKY_HORIZON = '#4A5A63' // de grijze, mistige lucht bij de horizon
const SUNSET = '#C66B35' // de oranje gloed van de zonsondergang
const SUN_GLINT = '#F2A65A' // de amberkleurige schittering van de zon op de golven

// Waar de zon staat: laag boven de horizon, iets naar rechts (richting Ceuta).
const SUN_DIRECTION = [0.3, 0.06, -1]

const CAMERA_Z = 10 // waar de camera op het water staat (AT_SEA in CameraPath.js)
const FRONT_Z = 26 // waar de zee vooraan begint: net achter het beginpunt van de camera
const WIDTH = 240 // breedte van de zee
const DEPTH = 126 // van vooraan (z = 26) tot de horizon (z = -100)
const SEGMENTS_DESKTOP = [480, 366] // veel hoekpunten (breedte, diepte), zodat je de kleine golven echt ziet
const SEGMENTS_MOBILE = [240, 183] // op gsm minder, zodat het vlot blijft
const MOBILE_WIDTH = 768

// Wie in zijn instellingen "minder beweging" heeft gekozen, krijgt een bijna stille zee.
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
const MOTION_SPEED = reducedMotion ? 0.1 : 1

// De golven: richting, golflengte (in meter), hoogte en snelheid.
// Veel kleine, korte golven uit verschillende richtingen door elkaar, zodat het patroon
// onregelmatig blijft en je geen lange, parallelle lijnen ziet. Laag en traag: een rustige zee.
const WAVES = [
  { direction: [1, 0.35], length: 6.5, height: 0.06, speed: 0.35 },
  { direction: [0.45, 1], length: 5.2, height: 0.05, speed: 0.3 },
  { direction: [-0.85, 0.55], length: 4.1, height: 0.04, speed: 0.4 },
  { direction: [0.25, -1], length: 3.3, height: 0.03, speed: 0.35 },
  { direction: [-1, -0.2], length: 2.6, height: 0.025, speed: 0.45 },
  { direction: [0.75, -0.65], length: 2.1, height: 0.018, speed: 0.4 },
]

// De kleine golfjes bovenop de golven. Die tekenen we per pixel (niet met hoekpunten),
// zodat het oppervlak fijne ribbels krijgt zonder dat het zwaar wordt.
const RIPPLES = [
  { direction: [0.8, 0.6], length: 1.4, height: 0.01, speed: 0.6 },
  { direction: [-0.5, 1], length: 1.05, height: 0.008, speed: 0.55 },
  { direction: [1, -0.4], length: 0.8, height: 0.006, speed: 0.7 },
  { direction: [-0.9, -0.6], length: 0.6, height: 0.0045, speed: 0.65 },
  { direction: [0.3, 1], length: 0.45, height: 0.0035, speed: 0.8 },
  { direction: [-0.2, -1], length: 0.34, height: 0.0025, speed: 0.9 },
]

// Hoe ver ligt plek (x, z) van de camera op het water?
// Dit is een vaste plek, zodat de golven niet veranderen als de camera beweegt.
const distanceToCamera = (x, z) => vec2(x, z.sub(CAMERA_Z)).length()

// Hoe ver een golf al is opgeschoven op plek (x, z).
const wavePhase = (wave, x, z) => {
  const [dirX, dirZ] = wave.direction
  const size = Math.hypot(dirX, dirZ)
  const frequency = (2 * Math.PI) / wave.length
  return x.mul(dirX / size).add(z.mul(dirZ / size)).mul(frequency).sub(time.mul(wave.speed * MOTION_SPEED))
}

// TSL-functie: hoe hoog is het water op plek (x, z), op dit moment?
// Elke golf is een sinus. Met pow() worden de toppen smal en de dalen breed, zoals bij echte golven.
// In de verte worden de golven lager, zodat de horizon rustig blijft.
// Lights gebruikt dezelfde functie, zodat de lichtjes op de golven blijven drijven.
export const waveHeight = Fn(([x, z]) => {
  let sum = float(0)
  for (const wave of WAVES) {
    const crest = sin(wavePhase(wave, x, z)).add(1).mul(0.5).pow(2) // tussen 0 en 1, smalle toppen
    sum = sum.add(crest.sub(0.375).mul(wave.height * 2))
  }
  const calmInTheDistance = float(1).sub(smoothstep(30, 90, distanceToCamera(x, z)).mul(0.7))
  return sum.mul(calmInTheDistance)
})

// TSL-functie: hoe schuin staan de kleine golfjes op plek (x, z)?
// We rekenen de helling (afgeleide) van elke sinus uit: cos() geeft de helling van sin().
const rippleSlope = Fn(([x, z]) => {
  let slope = vec2(0, 0)
  for (const ripple of RIPPLES) {
    const [dirX, dirZ] = ripple.direction
    const size = Math.hypot(dirX, dirZ)
    const steepness = ripple.height * ((2 * Math.PI) / ripple.length)
    const tilt = cos(wavePhase(ripple, x, z)).mul(steepness)
    slope = slope.add(vec2(dirX / size, dirZ / size).mul(tilt))
  }
  return slope
})

// Het wateroppervlak: een dicht net van hoekpunten dat met de golven op en neer gaat,
// met een watermateriaal dat de lucht en de zonsondergang weerspiegelt.
export default class Water {
  constructor() {
    const [across, deep] = window.innerWidth < MOBILE_WIDTH ? SEGMENTS_MOBILE : SEGMENTS_DESKTOP
    this.geometry = new PlaneGeometry(WIDTH, DEPTH, across, deep)
    // Een vlak staat standaard rechtop: we leggen het plat, zoals een zee,
    // en schuiven het zo dat het van de camera tot aan de horizon loopt.
    this.geometry.rotateX(-Math.PI / 2)
    this.geometry.translate(0, 0, FRONT_Z - DEPTH / 2)

    this.material = new MeshBasicNodeMaterial()
    this.material.positionNode = this.createWaves()
    this.material.colorNode = this.createWaterColor()

    this.mesh = new Mesh(this.geometry, this.material)
  }

  // TSL, per hoekpunt: elk hoekpunt gaat op en neer volgens de golven op zijn plek.
  // We meten ook de helling van het water (de normal): we kijken hoeveel hoger
  // het water een klein stapje naar rechts en naar voren ligt.
  createWaves() {
    const x = positionLocal.x
    const z = positionLocal.z
    const step = 0.05
    const height = waveHeight(x, z)
    const slopeX = waveHeight(x.add(step), z).sub(height)
    const slopeZ = waveHeight(x, z.add(step)).sub(height)

    // toVarying(): reken dit per hoekpunt uit en geef het door aan elke pixel ertussen.
    this.surface = vec3(x, height, z).toVarying()
    this.waveNormal = vec3(slopeX.negate(), step, slopeZ.negate()).toVarying()

    return positionLocal.add(vec3(0, height, 0))
  }

  // TSL, per pixel: de kleur van het water.
  createWaterColor() {
    const x = this.surface.x
    const z = this.surface.z
    // De echte afstand tot de camera, ook terwijl die beweegt.
    const distance = vec2(x, z).sub(cameraPosition.xz).length()

    // 1. De richting van het oppervlak: de grote golven plus de kleine golfjes.
    //    Ver weg laten we de kleine golfjes weg, anders gaan ze flikkeren.
    const rippleStrength = float(1).sub(smoothstep(8, 45, distance))
    const ripple = rippleSlope(x, z).mul(rippleStrength)
    const normal = normalize(this.waveNormal.normalize().sub(vec3(ripple.x, 0, ripple.y)))

    // 2. Waar kijken we vandaan? `view` wijst van het water naar de camera.
    const view = normalize(cameraPosition.sub(this.surface))

    // 3. Fresnel: als je schuin op water kijkt, weerspiegelt het meer.
    //    Daarom is het water bij de horizon lichter en vooraan donkerder.
    const facing = max(dot(normal, view), 0)
    const fresnel = float(1).sub(facing).pow(5).mul(0.98).add(0.02)

    // 4. Wat weerspiegelt het water? We volgen de lichtstraal die van het water terugkaatst
    //    en kijken welke kleur de lucht daar heeft: oranje bij de horizon (vooral richting de zon),
    //    grijs bij de horizon elders, en navy hoger in de lucht.
    const reflected = reflect(view.negate(), normal)
    const sun = normalize(vec3(...SUN_DIRECTION))
    const towardsSun = max(dot(normalize(vec2(reflected.x, reflected.z)), normalize(vec2(sun.x, sun.z))), 0).pow(30)
    const horizonColor = mix(color(SKY_HORIZON), color(SUNSET), towardsSun.mul(0.8))
    const skyColor = mix(horizonColor, color(SKY_TOP), smoothstep(0, 0.3, reflected.y))

    // 5. De kleur van het water zelf: diep en donker, met wat teal op de golftoppen
    //    (daar is het water dun en schijnt het licht erdoor).
    const crest = smoothstep(-0.04, 0.1, this.surface.y)
    const bodyColor = mix(color(DEEP_COLOR), color(BODY_COLOR), crest.mul(0.6))

    // 6. Schitteringen van de zon op de golven (Blinn-Phong): waar een golfje precies
    //    zo schuin staat dat het zonlicht naar de camera kaatst, zie je een amberkleurige glinstering.
    const halfway = normalize(sun.add(view))
    const glint = max(dot(normal, halfway), 0).pow(600).mul(1.6)

    const water = mix(bodyColor, skyColor, fresnel).add(color(SUN_GLINT).mul(glint))

    // 7. Ver weg vervaagt het water in de mist, zodat de overgang naar de lucht zacht is.
    const haze = smoothstep(45, 100, distance).mul(0.6)
    return mix(water, color(SKY_HORIZON), haze)
  }

  dispose() {
    this.geometry.dispose()
    this.material.dispose()
  }
}
