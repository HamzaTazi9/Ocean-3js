import {
  AdditiveBlending,
  Color,
  InstancedMesh,
  MeshBasicNodeMaterial,
  Object3D,
  PlaneGeometry,
} from 'three/webgpu'
import {
  float,
  fract,
  instanceIndex,
  max,
  positionLocal,
  sin,
  smoothstep,
  time,
  uv,
  vec3,
} from 'three/tsl'
import { waveHeight } from './Water.js'

// Elke droom heeft een vaste kleur.
const DREAM_COLORS = {
  thuis: '#F2AD55', // Lantern Gold
  werk: '#36A6A0', // Glowing Turquoise
  studie: '#477FAD', // Mystic Blue
  familie: '#C97860', // Terracotta Rose
  vrijheid: '#E9DFCE', // Warm Ivory
}

const MAX_LIGHTS = 500 // voorbeeldlichtjes op desktop, later komen ze van de bezoekers
const MOBILE_LIGHTS = 200 // op gsm tekenen we er minder, zodat het vlot blijft
const LIGHT_SIZE = 0.65 // grootte van het vlakje; bepaalt ook hoe ver de gloed om het lichtje reikt

// Alle lichtjes samen, getekend in één InstancedMesh:
// één vorm en één materiaal, maar veel kopieën met elk een eigen plek en kleur.
export default class Lights {
  constructor() {
    // Een rechtopstaand vlakje dat naar de camera kijkt, net boven het water.
    this.geometry = new PlaneGeometry(LIGHT_SIZE, LIGHT_SIZE)

    this.material = new MeshBasicNodeMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    })
    // TSL: elk vierkantje wordt een rond lichtje met een scherpe kern
    // en een zachte gloed eromheen. 0 = midden, 1 = rand van het vlakje.
    const distanceToCenter = uv().sub(0.5).length().mul(2)
    const core = float(1).sub(smoothstep(0.13, 0.22, distanceToCenter))
    const glow = float(1).sub(distanceToCenter).max(0).pow(3).mul(0.7)
    // TSL: elk lichtje blinkt zacht, met een eigen ritme. instanceIndex is het nummer van het lichtje,
    // daaruit maken we per lichtje een eigen beginpunt (phase) en een eigen snelheid (speed).
    // toVarying() rekent dit één keer per lichtje uit, in plaats van voor elke pixel.
    const index = instanceIndex.toFloat()
    const phase = index.mul(12.9898)
    const speed = fract(index.mul(0.618)).mul(1.2).add(0.6)
    const wave = sin(time.mul(speed).add(phase)).mul(0.5).add(0.5) // loopt van 0 tot 1
    const twinkle = wave.mul(0.45).add(0.55).toVarying() // blijft tussen 0,55 en 1: zacht blinken
    this.material.opacityNode = max(core, glow).mul(twinkle)
    // TSL: elk lichtje gaat mee op en neer met de golf op zijn plek.
    const height = waveHeight(positionLocal.x, positionLocal.z)
    this.material.positionNode = positionLocal.add(vec3(0, height, 0))

    this.mesh = new InstancedMesh(this.geometry, this.material, MAX_LIGHTS)
    this.placeSampleLights()
  }

  // Wordt door Sea.js aangeroepen bij het laden en als het venster van grootte verandert.
  // mesh.count bepaalt hoeveel van de lichtjes echt getekend worden.
  setMobile(isMobile) {
    this.mesh.count = isMobile ? MOBILE_LIGHTS : MAX_LIGHTS
  }

  placeSampleLights() {
    const dreams = Object.keys(DREAM_COLORS)
    // Eén hulpobject en één kleur die we hergebruiken voor elk lichtje.
    const helper = new Object3D()
    const color = new Color()

    for (let i = 0; i < MAX_LIGHTS; i++) {
      helper.position.set(randomBetween(-18, 18), LIGHT_SIZE / 4, randomBetween(-60, 4))
      helper.updateMatrix()
      this.mesh.setMatrixAt(i, helper.matrix)

      const dream = dreams[i % dreams.length]
      this.mesh.setColorAt(i, color.set(DREAM_COLORS[dream]))
    }
  }

  dispose() {
    this.geometry.dispose()
    this.material.dispose()
    this.mesh.dispose()
  }
}

function randomBetween(min, max) {
  return min + Math.random() * (max - min)
}
