import {
  Group,
  Mesh,
  MeshBasicNodeMaterial,
  PlaneGeometry,
  SRGBColorSpace,
  TextureLoader,
} from 'three/webgpu'
import { texture, uniform } from 'three/tsl'

// De camera van de homepagina. Sea.js gebruikt deze waarden ook, zodat er maar één plek is.
export const REST_POSITION = [0, 2, 10]
export const REST_PITCH = 0.1 // een klein beetje omhoog kijken

const START_X = -4 // waar de camera begint: links van het midden (de stad ligt links)
const IMAGE_RATIO = 2576 / 1429 // breedte gedeeld door hoogte van elke laag
const HORIZON = 0.565 // de horizon ligt op 56,5% van boven in elke laag (gemeten)
const FOCUS_X = 0.3 // de minaret van de stad ligt op 30% van links; die moet op een smal scherm in beeld blijven
const FADE_START = 0.7 // vanaf hier gaan de lagen langzaam over in de homepagina (tot 1)

// Van achter naar voren. z = afstand tot de camera: hoe verder weg, hoe minder de laag schuift.
// order bepaalt wat bovenop komt. Het water tekent daartussen, de lagen leggen zich erover.
const LAYERS = [
  { file: '1-lucht', z: -160, order: -4, cover: true },
  { file: '2-bergen', z: -120, order: -3 },
  { file: '4-lichtjes', z: -30, order: 1 },
  { file: '3-stad', z: 0, order: 2 },
]

// De intro: Marokko in vier losse lagen met diepte.
// setProgress(0) = Marokko, setProgress(1) = precies de homepagina zoals die nu is.
// Alles daartussen (scrollen, timing) is voor de animatie.
export default class Intro {
  constructor(camera) {
    this.camera = camera
    this.group = new Group()
    this.group.visible = false
    this.layers = [] // { mesh, config }
    this.textures = []
    this.isBuilt = false
    // Hoe zichtbaar de lagen zijn (1 = helemaal), en hoe zichtbaar de oude achtergrond moet zijn.
    this.layersFade = uniform(1)
    this.backdropFade = 1
    // De camerastand waarmee de foto er precies uitziet zoals het origineel:
    // zo ver omhoog gekeken dat de horizon op 56,5% van boven valt.
    this.startPitch = Math.atan((HORIZON - 0.5) * 2 * Math.tan((camera.fov / 2) * (Math.PI / 180)))
  }

  // De afbeeldingen laden we pas als de intro nodig is (progress onder 1).
  build() {
    this.geometry = new PlaneGeometry(1, 1)
    const loader = new TextureLoader()

    for (const config of LAYERS) {
      const map = loader.load(`/images/intro/${config.file}.webp`)
      map.colorSpace = SRGBColorSpace
      this.textures.push(map)

      // De lagen leggen zich over het water heen, dus de diepte telt niet mee.
      const material = new MeshBasicNodeMaterial({
        transparent: true,
        depthWrite: false,
        depthTest: false,
      })
      // TSL: kleur en doorzichtigheid komen rechtstreeks uit de afbeelding.
      const image = texture(map)
      material.colorNode = image.rgb
      material.opacityNode = image.a.mul(this.layersFade)

      const mesh = new Mesh(this.geometry, material)
      mesh.renderOrder = config.order
      this.group.add(mesh)
      this.layers.push({ mesh, config })
    }
    this.isBuilt = true
    this.fit()
  }

  // Maakt elke laag net groot genoeg om het beeld te vullen, op haar eigen afstand.
  // Wordt aangeroepen bij het laden en als het venster van grootte verandert.
  fit() {
    if (!this.isBuilt) return
    const halfAngle = (this.camera.fov / 2) * (Math.PI / 180)
    const aspect = this.camera.aspect

    for (const { mesh, config } of this.layers) {
      const distance = REST_POSITION[2] - config.z
      const viewHeight = 2 * Math.tan(halfAngle) * distance
      const viewHalfWidth = (viewHeight * aspect) / 2

      // Op een breed scherm moet de laag breder worden, anders blijft er een rand leeg.
      let height = viewHeight * Math.max(1, aspect / IMAGE_RATIO)
      // De lucht moet ook vol blijven als de camera naar rechts glijdt.
      if (config.cover) height *= 1 + Math.abs(START_X) / viewHalfWidth

      const width = height * IMAGE_RATIO
      mesh.scale.set(width, height, 1)

      // Op een smal scherm zie je maar een stuk van de laag. We schuiven de laag naar rechts,
      // zodat de stad (links) in beeld komt, maar nooit verder dan de linkerrand van de laag.
      const wantedShift = (0.5 - FOCUS_X) * width
      const maxShift = Math.max(0, (width - viewHalfWidth * 2) / 2)
      const shift = Math.min(wantedShift, maxShift)

      // De horizon van de laag ligt op de hoogte van de camera (dezelfde als de horizon van het water).
      mesh.position.set(START_X + shift, REST_POSITION[1] + (HORIZON - 0.5) * height, config.z)
    }
  }

  // 0 = Marokko, 1 = de homepagina. De camera schuift van links naar het midden.
  setProgress(progress) {
    const p = Math.min(Math.max(progress, 0), 1)

    if (p < 1 && !this.isBuilt) this.build()
    this.group.visible = p < 1

    // Het laatste stuk (FADE_START tot 1): de lagen vervagen, de oude achtergrond komt terug.
    const t = Math.min(Math.max((p - FADE_START) / (1 - FADE_START), 0), 1)
    this.backdropFade = t * t * (3 - 2 * t) // zacht begin en einde
    this.layersFade.value = 1 - this.backdropFade

    // Zo wordt het bij p = 1 precies de homepagina-waarde, zonder afrondingsverschil.
    this.camera.position.x = START_X * (1 - p) + REST_POSITION[0] * p
    this.camera.rotation.x = this.startPitch * (1 - p) + REST_PITCH * p
  }

  dispose() {
    if (!this.isBuilt) return
    this.textures.forEach((map) => map.dispose())
    this.geometry.dispose()
    this.layers.forEach(({ mesh }) => mesh.material.dispose())
  }
}
