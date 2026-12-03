import { Mesh, MeshBasicNodeMaterial, PlaneGeometry } from 'three/webgpu'
import {
  Fn,
  color,
  float,
  max,
  mix,
  positionLocal,
  sin,
  smoothstep,
  time,
  vec2,
  vec3,
} from 'three/tsl'

const NEAR_COLOR = '#101D2B' // Midnight Navy: het water dicht bij de camera
const FAR_COLOR = '#17404A' // Deep Teal: het water bij de horizon, waar het licht weerkaatst
const GLINT_COLOR = '#6F9AA0' // de fijne glinstering op het water
const SIZE = 200
const SEGMENTS = 128 // genoeg hoekpunten om te deinen, licht genoeg voor gsm
const WAVE_SHINE = 1.5 // hoeveel lichter (toppen) of donkerder (dalen) het water wordt
const CAMERA_Z = 10 // waar de camera staat (zie Sea.js)

// Eén rustige golf: richting (dirX, dirZ), lengte, snelheid en hoogte.
const wave = (x, z, dirX, dirZ, length, speed, height) =>
  sin(x.mul(dirX).add(z.mul(dirZ)).div(length).add(time.mul(speed))).mul(height)

// Hoe ver ligt plek (x, z) van de camera?
const distanceToCamera = (x, z) => vec2(x, z.sub(CAMERA_Z)).length()

// TSL-functie: hoe hoog is het water op plek (x, z), op dit moment?
// Vier lage, trage golven uit verschillende richtingen: een rustige deining.
// `time` telt TSL zelf op. In de verte wordt het water vlak, zodat de horizon rustig blijft.
// Lights gebruikt dezelfde functie, zodat de lichtjes op de golven blijven.
export const waveHeight = Fn(([x, z]) => {
  const sum = wave(x, z, 1, 0.3, 3.0, 0.4, 0.03)
    .add(wave(x, z, -0.4, 1, 2.2, 0.3, 0.02))
    .add(wave(x, z, 0.7, -0.7, 1.4, 0.5, 0.012))
    .add(wave(x, z, -1, -0.2, 0.9, 0.7, 0.008))
  const calmInTheDistance = float(1).sub(smoothstep(15, 45, distanceToCamera(x, z)))
  return sum.mul(calmInTheDistance)
})

// TSL-functie: fijne, horizontale lijntjes licht die traag over het water schuiven.
// sin() maakt strepen, pow() maakt ze dun. Een tweede golf laat ze wat kronkelen.
const glint = Fn(([x, z]) => {
  const wobble = sin(x.mul(0.25).add(time.mul(0.2))).mul(1.5)
  const stripes = max(sin(z.mul(6).add(wobble).add(time.mul(0.6))), 0).pow(40)
  // Knip de lange lijnen in korte stukjes, zodat het losse glinsteringen worden.
  const pieces = max(sin(x.mul(1.3).add(z.mul(0.7)).add(time.mul(0.3))).mul(sin(x.mul(0.45).sub(z.mul(1.1)))), 0)
  // Dichtbij en heel ver weg minder glinstering, zoals op het storyboard.
  const distance = distanceToCamera(x, z)
  const fade = smoothstep(4, 15, distance).mul(float(1).sub(smoothstep(40, 70, distance)))
  return stripes.mul(pieces).mul(fade)
})

// Het wateroppervlak: donker water dat rustig deint en fijn glinstert.
export default class Water {
  constructor() {
    this.geometry = new PlaneGeometry(SIZE, SIZE, SEGMENTS, SEGMENTS)
    // Een vlak staat standaard rechtop: we leggen het plat, zoals een zee.
    this.geometry.rotateX(-Math.PI / 2)

    this.material = new MeshBasicNodeMaterial()
    const x = positionLocal.x
    const z = positionLocal.z
    const height = waveHeight(x, z)

    // TSL: elk hoekpunt gaat op en neer volgens de golf op zijn plek.
    this.material.positionNode = positionLocal.add(vec3(0, height, 0))

    // TSL: kleurverloop van donker (dichtbij) naar teal (bij de horizon).
    const toHorizon = smoothstep(5, 90, distanceToCamera(x, z)).mul(0.7).add(0.3)
    const gradient = mix(color(NEAR_COLOR), color(FAR_COLOR), toHorizon)
    // De toppen van de golven zijn een tikje lichter, de dalen een tikje donkerder.
    const swell = gradient.mul(float(1).add(height.mul(WAVE_SHINE)))
    // Daarbovenop de fijne glinstering.
    this.material.colorNode = mix(swell, color(GLINT_COLOR), glint(x, z).mul(0.5))

    this.mesh = new Mesh(this.geometry, this.material)
  }

  dispose() {
    this.geometry.dispose()
    this.material.dispose()
  }
}
