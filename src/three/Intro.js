import { Group, Mesh, MeshBasicNodeMaterial, PlaneGeometry, SRGBColorSpace, TextureLoader } from 'three/webgpu'
import { texture, uniform } from 'three/tsl'
import { distanceToSail } from './Water.js'

// De camera van de homepagina. Sea.js gebruikt deze waarden ook, zodat er maar één plek is.
export const REST_POSITION = [0, 2, 10]
export const REST_PITCH = 0.1 // een klein beetje omhoog kijken

const TRAVEL = 40 // hoeveel meter je vooruit gaat, van de heuvel in Marokko tot op open zee
const IMAGE_RATIO = 2576 / 1429 // breedte gedeeld door hoogte van elke laag
const HORIZON = 0.565 // de horizon ligt op 56,5% van boven in elke laag (gemeten)
const FOCUS_X = 0.3 // de minaret ligt op 30% van links; die moet op een smal scherm in beeld blijven
const SKY_FADE = [0.45, 0.9] // tussen deze momenten gaat de lucht van Marokko over in die van Ceuta

// De verre beelden: zo ver weg dat ze niet dichterbij komen terwijl je vaart.
const FAR_LAYERS = [
  { file: '1-lucht', distance: 170, order: -4 },
  { file: '2-bergen', distance: 165, order: -3 },
]

const FAR_MARGIN = 1.12

// Hoe ver ligt het land (de stad en de heuvel samen)? In meter.
// Alles staat op één afstand. Zo groeit de foto als één geheel, zonder scheve huizen of gaten.
const LAND_DISTANCE = 14
// Tussen deze twee afstanden (in meter gevaren) vervaagt het land. Na ongeveer 10 meter is het
// al onder en naast het beeld geschoven, dus het moet daarvoor klaar zijn. Anders zie je er niets van.
const LAND_FADE = [6, 9.5]

// De intro: je vertrekt in Marokko en gaat rechtdoor, over de stad heen, de zee op.
// setProgress(0) = Marokko, setProgress(1) = precies de homepagina.
// De camera blijft op haar plek: het land en het water komen naar haar toe.
// Zo blijven de horizon, de mist en Ceuta altijd juist staan.
export default class Intro {
  constructor(camera) {
    this.camera = camera
    this.group = new Group()
    this.group.visible = false
    this.farMeshes = [] // { mesh, config }
    this.textures = []
    this.isBuilt = false
    this.sailed = 0 // hoeveel meter je al gevaren hebt
    this.landOpacity = uniform(1) // 1 = het land is helemaal te zien, 0 = het is weg
    // Hoe zichtbaar de lucht met Ceuta is (1 = helemaal).
    this.backdropFade = 1
    // De camerastand waarmee de foto er precies uitziet zoals het origineel.
    this.startPitch = Math.atan((HORIZON - 0.5) * 2 * Math.tan((camera.fov / 2) * (Math.PI / 180)))
  }

  // De afbeeldingen laden we pas als de intro nodig is (progress onder 1).
  build() {
    this.layerGeometry = new PlaneGeometry(1, 1)
    for (const config of FAR_LAYERS) {
      const mesh = new Mesh(this.layerGeometry, this.createLayerMaterial(config.file))
      mesh.renderOrder = config.order
      this.group.add(mesh)
      this.farMeshes.push({ mesh, config })
    }

    // Het land ligt over het water en de lichtjes heen, dus de diepte telt niet mee.
    const landMaterial = this.createLayerMaterial('3-stad', this.landOpacity)
    landMaterial.depthTest = false
    this.land = new Mesh(this.layerGeometry, landMaterial)
    this.land.renderOrder = 3
    this.group.add(this.land)

    this.isBuilt = true
    this.fit()
  }

  loadTexture(file) {
    const map = new TextureLoader().load(`/images/intro/${file}.webp`)
    map.colorSpace = SRGBColorSpace
    this.textures.push(map)
    return map
  }

  // `fade` is optioneel: een uniform van 0 tot 1 dat de hele laag doorzichtiger maakt.
  createLayerMaterial(file, fade) {
    const image = texture(this.loadTexture(file))
    const material = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false })
    material.colorNode = image.rgb
    material.opacityNode = fade ? image.a.mul(fade) : image.a
    return material
  }

  // Zet de beelden zo dat ze samen het hele scherm vullen.
  // Wordt aangeroepen bij het laden en als het venster van grootte verandert.
  fit() {
    if (!this.isBuilt) return
    const aspect = this.camera.aspect
    const viewHeight = 2 * Math.tan((this.camera.fov / 2) * (Math.PI / 180)) // op 1 meter afstand
    const zoom = Math.max(1, aspect / IMAGE_RATIO) // op een breed scherm moet de foto groter
    const height = viewHeight * zoom
    const width = height * IMAGE_RATIO

    // Op een smal scherm zie je maar een stuk van de foto. We schuiven ze naar rechts,
    // zodat de stad (links) in beeld komt, maar nooit verder dan de linkerrand.
    const maxShift = Math.max(0, (width - viewHeight * aspect) / 2)
    const shift = Math.min((0.5 - FOCUS_X) * width, maxShift)
    const centerY = (HORIZON - 0.5) * height
    // Je vaart altijd naar het midden van de foto, waar de open zee ligt. Op een smal scherm
    // ligt dat rechts in beeld. Zonder dit zou je op een gsm recht op de heuvel varen.
    this.course = shift

    for (const { mesh, config } of this.farMeshes) {
      const { distance } = config
      // Iets breder dan nodig, want de camera kijkt een beetje omhoog en ziet zo meer van de randen.
      mesh.scale.set(width * distance * FAR_MARGIN, height * distance * FAR_MARGIN, 1)
      mesh.position.set(shift * distance, REST_POSITION[1] + centerY * distance * FAR_MARGIN, REST_POSITION[2] - distance)
    }

    // Het land vult aan het begin precies het scherm, net als de originele foto.
    this.land.scale.set(width * LAND_DISTANCE, height * LAND_DISTANCE, 1)
    this.land.position.y = REST_POSITION[1] + centerY * LAND_DISTANCE
    this.moveLand()
  }

  // Zet het land op de juiste plek voor het stuk dat je al gevaren hebt.
  moveLand() {
    this.land.position.x = this.course * (LAND_DISTANCE - this.sailed)
    this.land.position.z = REST_POSITION[2] - LAND_DISTANCE + this.sailed
  }

  // 0 = Marokko, 1 = de homepagina.
  setProgress(progress) {
    const p = Math.min(Math.max(progress, 0), 1)
    if (p < 1 && !this.isBuilt) this.build()
    this.group.visible = p < 1

    // Traag vertrekken, want dichtbij lijkt alles sneller te gaan. En zacht aankomen.
    const travelled = p * p * p * (4 - 3 * p)
    distanceToSail.value = TRAVEL * (1 - travelled)
    this.sailed = TRAVEL * travelled
    if (this.isBuilt) this.moveLand()
    // Het land wordt langzaam doorzichtig terwijl je er bijna doorheen vaart.
    const landFade = Math.min(Math.max((this.sailed - LAND_FADE[0]) / (LAND_FADE[1] - LAND_FADE[0]), 0), 1)
    this.landOpacity.value = 1 - landFade * landFade * (3 - 2 * landFade)

    const t = Math.min(Math.max((p - SKY_FADE[0]) / (SKY_FADE[1] - SKY_FADE[0]), 0), 1)
    this.backdropFade = t * t * (3 - 2 * t)
    this.camera.rotation.x = this.startPitch * (1 - travelled) + REST_PITCH * travelled
  }

  dispose() {
    distanceToSail.value = 0
    if (!this.isBuilt) return
    this.textures.forEach((map) => map.dispose())
    this.layerGeometry.dispose()
    this.farMeshes.forEach(({ mesh }) => mesh.material.dispose())
    this.land.material.dispose()
  }
}
