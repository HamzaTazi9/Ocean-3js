import { Mesh, MeshBasicNodeMaterial, PlaneGeometry, Vector3 } from 'three/webgpu'
import { abs, color, float, fract, positionLocal, smoothstep, time, uniform, uv, vec3 } from 'three/tsl'
import { waveHeight } from './Water.js'

const SIZE = 9 // doorsnede van het vlak waarin de ringen uitdijen (meter)
const HEAD_RADIUS = 1.7 // zo breed is het hoofd (met schouders) op het water
const SPREAD = 2.4 // hoe ver een ring uitdijt voor hij verdwenen is
const RINGS = 3 // hoeveel ringen tegelijk onderweg zijn
const SPEED = 0.12 // hoe snel de ringen uitdijen (ringen per seconde)
const RING_COLOR = '#CFE6EA'

// Een dunne ring op de plek waar het hoofd uit het water komt, met zachte golfjes die uitdijen.
// Zo staat het hoofd niet op het water geplakt, maar komt het er echt uit.
export default class HeadRing {
  constructor(reducedMotion) {
    this.geometry = new PlaneGeometry(SIZE, SIZE)
    this.geometry.rotateX(-Math.PI / 2) // plat, zoals het water
    this.origin = uniform(new Vector3()) // waar het hoofd staat
    this.strength = uniform(0) // 0 = geen ring, 1 = volle sterkte

    this.material = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false })
    this.material.colorNode = color(RING_COLOR)
    this.createLook(reducedMotion)

    this.mesh = new Mesh(this.geometry, this.material)
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 2
    this.mesh.visible = false
  }

  // TSL: de ring ligt op de golf, en je ziet een vaste rand om het hoofd plus ringen die uitdijen.
  createLook(reducedMotion) {
    const x = this.origin.x.add(positionLocal.x)
    const z = this.origin.z.add(positionLocal.z)
    this.material.positionNode = vec3(x, waveHeight(x, z).add(0.07), z)

    // Afstand tot het midden in meters.
    const distance = uv().sub(0.5).length().mul(SIZE)
    const line = (radius, width) => float(1).sub(smoothstep(0, width, abs(distance.sub(radius))))

    // De vaste rand waar het water het hoofd raakt.
    let light = line(HEAD_RADIUS, 0.18).mul(0.4)
    // Ringen die om beurt uitdijen en vervagen. Bij "minder beweging" staan ze stil.
    const clock = reducedMotion ? float(0) : time.mul(SPEED)
    for (let i = 0; i < RINGS; i++) {
      const age = fract(clock.add(i / RINGS)) // 0 = net begonnen, 1 = weg
      const fade = float(1).sub(age).pow(2)
      light = light.add(line(float(HEAD_RADIUS).add(age.mul(SPREAD)), age.mul(0.12).add(0.08)).mul(fade).mul(0.45))
    }
    const edge = float(1).sub(smoothstep(0.6, 1, uv().sub(0.5).length().mul(2)))
    this.material.opacityNode = light.mul(edge).mul(this.strength)
  }

  setOrigin(x, z) {
    this.origin.value.set(x, 0, z)
  }

  // 0 = geen ring, 1 = volle sterkte. Het hoofd bepaalt dit.
  setStrength(amount) {
    this.strength.value = amount
    this.mesh.visible = amount > 0.01
  }

  dispose() {
    this.geometry.dispose()
    this.material.dispose()
  }
}
