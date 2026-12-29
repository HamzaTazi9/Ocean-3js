import { InstancedBufferAttribute, InstancedMesh, Matrix4, MeshBasicNodeMaterial, PlaneGeometry, Vector3 } from 'three/webgpu'
import { abs, attribute, color, float, positionLocal, smoothstep, uniform, uv, vec3 } from 'three/tsl'
import { waveHeight } from './Water.js'

const MAX_RIPPLES = 60
const MOBILE_RIPPLES = 30
const RIPPLE_SIZE = 1.8 // doorsnede van het vlakje waarin een ring uitdijt (meter)
const RIPPLE_LIFE = 0.4 // hoe lang een ring leeft, als deel van het uiteenvallen
const FIRST_LANDING = 0.12 // eerder dan dit landt er nog niets
const LAST_LANDING = 1 - RIPPLE_LIFE // later landen we niet: dan zouden de ringen blijven staan als je klaar bent met scrollen
const RIPPLE_COLOR = '#CFE6EA'

// De ringen op het water op de plekken waar de deeltjes van het hoofd landen.
// Net als bij de deeltjes volgt alles uit één getal (hoe ver het uiteenvallen is),
// dus ook de ringen draaien terug als je terugscrolt.
export default class HeadRipples {
  // `landings` is de lijst met plekken en tijden die HeadParticles heeft uitgerekend.
  constructor(landings) {
    this.geometry = new PlaneGeometry(RIPPLE_SIZE, RIPPLE_SIZE)
    this.geometry.rotateX(-Math.PI / 2) // plat, zoals het water
    this.fall = uniform(0) // hoe ver het uiteenvallen is (0 tot 1)
    this.origin = uniform(new Vector3()) // waar het hoofd staat
    this.createRipples(landings)

    this.material = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false })
    this.material.colorNode = color(RIPPLE_COLOR)
    this.createLook()

    this.mesh = new InstancedMesh(this.geometry, this.material, MAX_RIPPLES)
    const still = new Matrix4()
    for (let i = 0; i < MAX_RIPPLES; i++) this.mesh.setMatrixAt(i, still)
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 2
    this.mesh.visible = false
  }

  // Kiest plekken verspreid over alle landingen: elke ring krijgt zijn eigen plek en landingstijd.
  createRipples(landings) {
    const usable = landings.filter((landing) => landing.fall > FIRST_LANDING && landing.fall < LAST_LANDING)
    const centers = new Float32Array(MAX_RIPPLES * 3)
    const times = new Float32Array(MAX_RIPPLES)
    for (let i = 0; i < MAX_RIPPLES; i++) {
      // Is er te weinig, dan zetten we de ring ver weg in de tijd, zodat hij nooit zichtbaar wordt.
      const landing = usable[Math.floor((i / MAX_RIPPLES) * usable.length)]
      if (landing) centers.set([landing.x, 0, landing.z], i * 3)
      times[i] = landing ? landing.fall : 10
    }
    this.geometry.setAttribute('center', new InstancedBufferAttribute(centers, 3))
    this.geometry.setAttribute('landing', new InstancedBufferAttribute(times, 1))
  }

  // TSL: waar de ring ligt (op de golf) en hoe hij eruitziet.
  createLook() {
    // Hoe oud de ring is: 0 = net geland, 1 = weer weg.
    const age = this.fall.sub(attribute('landing', 'float')).div(RIPPLE_LIFE)
    const center = attribute('center', 'vec3').add(this.origin)
    const x = center.x.add(positionLocal.x)
    const z = center.z.add(positionLocal.z)
    // De ring ligt een heel klein beetje boven de golf, zodat hij niet door het water heen steekt.
    this.material.positionNode = vec3(x, waveHeight(x, z).add(0.02), z)

    // Een dunne ring die uitdijt van het midden naar de rand van het vlakje.
    const distanceToCenter = uv().sub(0.5).length().mul(2)
    const ring = float(1).sub(smoothstep(0, 0.12, abs(distanceToCenter.sub(age))))
    const isAlive = age.greaterThan(0).and(age.lessThan(1))
    const fade = float(1).sub(age).pow(2)
    this.material.opacityNode = isAlive.select(ring.mul(fade).mul(0.8), float(0))
  }

  setOrigin(x, y, z) {
    this.origin.value.set(x, y, z)
  }

  // Op gsm tekenen we minder ringen.
  setMobile(isMobile) {
    this.mesh.count = isMobile ? MOBILE_RIPPLES : MAX_RIPPLES
  }

  // 0 = het hoofd is heel, 1 = alles is gevallen.
  setFall(amount) {
    this.fall.value = amount
    this.mesh.visible = amount > FIRST_LANDING && amount < 1
  }

  dispose() {
    this.geometry.dispose()
    this.material.dispose()
  }
}
