import {
  AdditiveBlending,
  Color,
  InstancedMesh,
  MeshBasicNodeMaterial,
  Object3D,
  PlaneGeometry,
} from 'three/webgpu'
import { float, max, positionLocal, smoothstep, uv, vec3 } from 'three/tsl'
import { waveHeight } from './Water.js'

// Elke droom heeft een vaste kleur.
const DREAM_COLORS = {
  thuis: '#F2AD55', // Lantern Gold
  werk: '#36A6A0', // Glowing Turquoise
  studie: '#477FAD', // Mystic Blue
  familie: '#C97860', // Terracotta Rose
  vrijheid: '#E9DFCE', // Warm Ivory
}

const SAMPLE_COUNT = 60 // voorbeeldlichtjes, later komen ze van de bezoekers
const LIGHT_SIZE = 0.6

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
    const core = float(1).sub(smoothstep(0.12, 0.2, distanceToCenter))
    const glow = float(1).sub(distanceToCenter).max(0).pow(3).mul(0.6)
    this.material.opacityNode = max(core, glow)
    // TSL: elk lichtje gaat mee op en neer met de golf op zijn plek.
    const height = waveHeight(positionLocal.x, positionLocal.z)
    this.material.positionNode = positionLocal.add(vec3(0, height, 0))

    this.mesh = new InstancedMesh(this.geometry, this.material, SAMPLE_COUNT)
    this.placeSampleLights()
  }

  placeSampleLights() {
    const dreams = Object.keys(DREAM_COLORS)
    // Eén hulpobject en één kleur die we hergebruiken voor elk lichtje.
    const helper = new Object3D()
    const color = new Color()

    for (let i = 0; i < SAMPLE_COUNT; i++) {
      helper.position.set(randomBetween(-12, 12), LIGHT_SIZE / 4, randomBetween(-40, 4))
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
