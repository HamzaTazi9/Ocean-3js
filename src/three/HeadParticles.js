import { InstancedBufferAttribute, InstancedMesh, Matrix4, MeshBasicNodeMaterial, PlaneGeometry, Vector3 } from 'three/webgpu'
import { attribute, color, float, positionLocal, smoothstep, uniform, uv, vec3 } from 'three/tsl'

const MAX_PARTICLES = 6000
const MOBILE_PARTICLES = 2500
const GRAVITY = 9 // hoe snel de deeltjes versnellen naar beneden (meter per seconde per seconde)
const FALL_SECONDS = 1.5 // hoe lang het uiteenvallen duurt als je helemaal doorgescrold bent
const HEAD_CENTER_Y = 1.4 // het midden van het hoofd, in meters boven het water: daarvandaan vliegen ze weg
const MIN_SIZE = 0.05
const MAX_SIZE = 0.1
const PARTICLE_COLOR = '#9FCBD2' // dezelfde sfeer als het water in het hoofd

// Gaat zacht van 0 naar 1 tussen start en end.
function ease(value, start, end) {
  const part = Math.min(1, Math.max(0, (value - start) / (end - start)))
  return part * part * (3 - 2 * part)
}

// Een eenvoudige dobbelsteen die bij hetzelfde zaadje altijd dezelfde getallen geeft.
// Zo vallen de deeltjes bij elke bezoeker op dezelfde manier uiteen.
function createDice(seed) {
  let state = seed
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296
    return state / 4294967296
  }
}

// De wolk deeltjes waarin het waterhoofd uiteenvalt.
// Waar een deeltje is, volgt uit één getal: hoe ver het uiteenvallen is (0 = nog heel, 1 = gevallen).
// Daarom zet het hoofd zich vanzelf weer in elkaar als je terugscrolt.
export default class HeadParticles {
  // `geometry` is de vorm van het hoofd, `scale` en `turn` zijn hoe groot en hoe gedraaid het hoofd staat.
  constructor(geometry, scale, turn) {
    this.geometry = new PlaneGeometry(1, 1)
    this.fall = uniform(0) // 0 = het hoofd is heel, 1 = alles is gevallen
    this.appear = uniform(0) // 0 = deeltjes onzichtbaar (het echte hoofd staat er nog), 1 = zichtbaar
    this.origin = uniform(new Vector3()) // waar het hoofd staat (x, y, z in meters)
    this.createParticles(geometry, scale, turn)

    this.material = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false })
    this.material.colorNode = color(PARTICLE_COLOR)
    this.createLook()

    this.mesh = new InstancedMesh(this.geometry, this.material, MAX_PARTICLES)
    // Alle kopieën blijven op de plek (de formule hierboven verplaatst ze), dus een lege matrix volstaat.
    const still = new Matrix4()
    for (let i = 0; i < MAX_PARTICLES; i++) this.mesh.setMatrixAt(i, still)
    this.mesh.frustumCulled = false // de deeltjes vliegen buiten het vlakje waar Three.js van uitgaat
    this.mesh.renderOrder = 2 // net als het hoofd: na de zee en de lichtjes
    this.mesh.visible = false
  }

  // Kiest willekeurige punten van het hoofd en geeft elk punt een eigen richting en grootte.
  createParticles(headGeometry, scale, turn) {
    const positions = headGeometry.attributes.position
    const dice = createDice(7)

    // Alle punten in willekeurige volgorde: zo is ook het begin van de lijst een eerlijk monster
    // van het hele hoofd, en kunnen we op gsm gewoon minder deeltjes tekenen.
    const order = Array.from({ length: positions.count }, (_, i) => i)
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(dice() * (i + 1))
      ;[order[i], order[j]] = [order[j], order[i]]
    }

    this.landings = [] // waar en wanneer deeltjes het water raken: de rimpels gebruiken dit
    const start = new Float32Array(MAX_PARTICLES * 3)
    const velocity = new Float32Array(MAX_PARTICLES * 3)
    const size = new Float32Array(MAX_PARTICLES)
    const cos = Math.cos(turn)
    const sin = Math.sin(turn)

    for (let i = 0; i < MAX_PARTICLES; i++) {
      const index = order[i % order.length]
      // Van de ruimte van het model naar de ruimte op zee: eerst groter maken, dan draaien om de y-as.
      const x = positions.getX(index) * scale
      const y = positions.getY(index) * scale
      const z = positions.getZ(index) * scale
      const startX = x * cos + z * sin
      const startZ = -x * sin + z * cos
      start.set([startX, y, startZ], i * 3)

      // Ze vliegen weg van het midden van het hoofd, met een eigen snelheid en een duwtje omhoog.
      const length = Math.hypot(startX, y - HEAD_CENTER_Y, startZ) || 1
      const speed = 0.6 + dice() * 1.8
      const speedX = (startX / length) * speed + (dice() - 0.5) * 0.8
      const speedY = ((y - HEAD_CENTER_Y) / length) * speed + 0.5 + dice() * 1.5
      const speedZ = (startZ / length) * speed + (dice() - 0.5) * 0.8
      velocity.set([speedX, speedY, speedZ], i * 3)
      this.rememberLanding(startX, y, startZ, speedX, speedY, speedZ)
      size[i] = MIN_SIZE + dice() * (MAX_SIZE - MIN_SIZE)
    }

    this.geometry.setAttribute('start', new InstancedBufferAttribute(start, 3))
    this.geometry.setAttribute('velocity', new InstancedBufferAttribute(velocity, 3))
    this.geometry.setAttribute('size', new InstancedBufferAttribute(size, 1))
  }

  // Rekent uit wanneer en waar een deeltje het water raakt (hoogte 0), met dezelfde formule als de shader:
  // hoogte = begin + snelheid x tijd - de helft van g x tijd x tijd.
  rememberLanding(x, y, z, speedX, speedY, speedZ) {
    if (y < 0.3) return // dit stukje hoofd zit al bij het water
    const seconds = (speedY + Math.sqrt(speedY * speedY + 2 * GRAVITY * y)) / GRAVITY
    this.landings.push({ x: x + speedX * seconds, z: z + speedZ * seconds, fall: seconds / FALL_SECONDS })
  }

  // TSL: waar een deeltje op dit moment is, en hoe het eruitziet.
  createLook() {
    const seconds = this.fall.mul(FALL_SECONDS)
    // Beweging met zwaartekracht: plek = begin + snelheid x tijd - de helft van g x tijd x tijd.
    const pull = vec3(0, 0.5 * GRAVITY, 0).mul(seconds.mul(seconds))
    const drop = attribute('velocity', 'vec3').mul(seconds).sub(pull)
    const center = attribute('start', 'vec3').add(drop).add(this.origin).toVarying()
    // Het vlakje staat rechtop naar de camera, net als de lichtjes. Het midden volgt de formule.
    this.material.positionNode = center.add(positionLocal.mul(attribute('size', 'float')))

    // Een zacht rond puntje.
    const distanceToCenter = uv().sub(0.5).length().mul(2)
    const soft = float(1).sub(smoothstep(0.3, 1, distanceToCenter))
    // Vlak boven het water lossen ze op in de zee, net als het hoofd zelf.
    const nearWater = smoothstep(0, 0.9, center.y)
    this.material.opacityNode = soft.mul(nearWater).mul(this.appear).mul(0.7)
  }

  // Waar het hoofd staat (in meters). Wordt door WaterHead doorgegeven.
  setOrigin(x, y, z) {
    this.origin.value.set(x, y, z)
  }

  // Op gsm tekenen we minder deeltjes.
  setMobile(isMobile) {
    this.mesh.count = isMobile ? MOBILE_PARTICLES : MAX_PARTICLES
  }

  // 0 = het hoofd is heel, 1 = alle deeltjes zijn gevallen.
  setFall(amount) {
    this.fall.value = amount
    // De eerste stukjes van het uiteenvallen: het echte hoofd verdwijnt en de deeltjes verschijnen.
    this.appear.value = ease(amount, 0, 0.1)
    this.mesh.visible = amount > 0 // onder water zijn de deeltjes onzichtbaar, daar zorgt de zee voor
  }

  dispose() {
    this.geometry.dispose()
    this.material.dispose()
  }
}
