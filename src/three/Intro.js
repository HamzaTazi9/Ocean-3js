import {
  BufferAttribute,
  Group,
  Mesh,
  MeshBasicNodeMaterial,
  PlaneGeometry,
  SRGBColorSpace,
  TextureLoader,
} from 'three/webgpu'
import { attribute, color, float, mix, mx_fractal_noise_float, positionView, smoothstep, texture, uv, vec2 } from 'three/tsl'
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

// De foto met het land knippen we in twee: de stad waar je overheen gaat, en de heuvel erachter.
// Dit is de kniplijn, langs de daken: [plek van links, plek van boven], van 0 tot 1 (gemeten op de foto).
const CUT_LINE = [
  [0, 0.567], [0.015, 0.585], [0.037, 0.6], [0.06, 0.598], [0.1, 0.615], [0.14, 0.622],
  [0.17, 0.625], [0.18, 0.655], [0.21, 0.667], [0.225, 0.635], [1, 0.635],
]
// Hoe ver ligt de stad? [plek van boven, meter]. Hoe lager op de foto, hoe dichterbij.
// De minaret en de gebouwen (boven 0,76) krijgen één afstand, zodat ze recht blijven staan.
const TOWN_DEPTHS = [[0.76, 8.2], [0.82, 6.2], [0.9, 4.8], [1, 3.7]]
// Hoe ver ligt de heuvel? [plek van links, meter]. Naar rechts loopt hij verder de zee in.
const HILL_DEPTHS = [[0, 26], [0.38, 50], [1, 50]]
const HILL_SHORE = 0.665 // hier houdt de heuvel op en begint het water
const HILL_DARK = '#0B1720' // dichtbij wordt de heuvel een donkere rotswand

// De intro: je vertrekt in Marokko en gaat rechtdoor, over de stad heen, de zee op.
// setProgress(0) = Marokko, setProgress(1) = precies de homepagina.
// De camera blijft op haar plek: de stad en het water komen naar haar toe.
// Zo blijven de horizon, de mist en Ceuta altijd juist staan.
export default class Intro {
  constructor(camera) {
    this.camera = camera
    this.group = new Group()
    this.group.visible = false
    this.farMeshes = [] // { mesh, config }
    this.textures = []
    this.isBuilt = false
    // Hoe zichtbaar de lucht met Ceuta is (1 = helemaal).
    this.backdropFade = 1
    // De camerastand waarmee de foto er precies uitziet zoals het origineel.
    this.startPitch = Math.atan((HORIZON - 0.5) * 2 * Math.tan((camera.fov / 2) * (Math.PI / 180)))
  }

  // De afbeeldingen laden we pas als de intro nodig is (progress onder 1).
  build() {
    this.farGeometry = new PlaneGeometry(1, 1)
    for (const config of FAR_LAYERS) {
      const mesh = new Mesh(this.farGeometry, this.createFarMaterial(config.file))
      mesh.renderOrder = config.order
      this.group.add(mesh)
      this.farMeshes.push({ mesh, config })
    }

    const map = this.loadTexture('3-stad')
    const hill = this.createLand(this.createHillMaterial(map), 2, (left) => readLine(HILL_DEPTHS, left))
    const town = this.createLand(this.createTownMaterial(map), 3, (left, top) => readLine(TOWN_DEPTHS, top))
    this.lands = [hill, town]

    this.isBuilt = true
    this.fit()
  }

  loadTexture(file) {
    const map = new TextureLoader().load(`/images/intro/${file}.webp`)
    map.colorSpace = SRGBColorSpace
    this.textures.push(map)
    return map
  }

  createFarMaterial(file) {
    const image = texture(this.loadTexture(file))
    const material = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false })
    material.colorNode = image.rgb
    material.opacityNode = image.a
    return material
  }

  // De stad: alles onder de kniplijn.
  createTownMaterial(map) {
    const image = texture(map)
    const material = this.createLandMaterial()
    material.colorNode = image.rgb
    material.opacityNode = image.a.mul(smoothstep(-0.002, 0.002, attribute('belowCut', 'float')))
    return material
  }

  // De heuvel: alles boven de kniplijn. Wat achter de daken verborgen zat, staat niet op de foto.
  // Daar tekenen we een donkere helling, tot aan het water.
  createHillMaterial(map) {
    const image = texture(map)
    const material = this.createLandMaterial()
    const belowCut = attribute('belowCut', 'float')
    // TSL: ruis geeft de helling en de rotswand een ruw oppervlak en een grillige rand.
    const rough = mx_fractal_noise_float(vec2(uv().x.mul(70), uv().y.mul(60)), 4)
    const rock = color(HILL_DARK).mul(rough.mul(0.9).add(1).max(0.3))
    const hidden = smoothstep(0.002, 0.012, belowCut)
    // De verborgen helling krijgt de kleuren van de heuvel vlak erboven (gespiegeld), maar donkerder.
    const mirrored = texture(map, uv().add(vec2(0, belowCut.mul(2)))).rgb.mul(0.55)
    const slope = mix(rock, mirrored, 0.75)
    // Heel dichtbij wordt de foto wazig. Daar nemen de donkere rotsen het over.
    const nearby = float(1).sub(smoothstep(9, 24, positionView.z.negate())).mul(0.9)
    material.colorNode = mix(mix(image.rgb, slope, hidden), rock, nearby)
    const isLeft = float(1).sub(smoothstep(0.2, 0.215, uv().x))
    const aboveShore = smoothstep(0, 0.004, uv().y.sub(1 - HILL_SHORE).add(rough.mul(0.012)))
    material.opacityNode = image.a.mul(float(1).sub(hidden).max(isLeft.mul(aboveShore)))
    return material
  }

  // Het land ligt over het water en de lichtjes heen, dus de diepte telt niet mee.
  createLandMaterial() {
    return new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, depthTest: false })
  }

  // Een fijn net van hoekpunten, zodat elk stuk land op zijn eigen afstand kan staan.
  createLand(material, order, measureDepth) {
    const geometry = new PlaneGeometry(1, 1, 200, 120)
    const place = geometry.attributes.uv
    const belowCut = new Float32Array(place.count)
    const depths = new Float32Array(place.count)
    for (let i = 0; i < place.count; i++) {
      const left = place.getX(i)
      const top = 1 - place.getY(i)
      belowCut[i] = top - readLine(CUT_LINE, left)
      depths[i] = measureDepth(left, top)
    }
    geometry.setAttribute('belowCut', new BufferAttribute(belowCut, 1))

    const mesh = new Mesh(geometry, material)
    mesh.renderOrder = order
    mesh.frustumCulled = false // de vorm verandert in fit(), dus Three.js kent de grootte niet
    mesh.userData.depths = depths
    this.group.add(mesh)
    return mesh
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

    this.lands.forEach((mesh) => this.fitLand(mesh, { width, height, shift, centerY, zoom }))
  }

  // Elk hoekpunt schuift over zijn eigen kijklijn naar achteren, tot op zijn afstand.
  // Vanaf het vertrekpunt zie je zo gewoon de foto; de diepte merk je pas als je beweegt.
  fitLand(mesh, { width, height, shift, centerY, zoom }) {
    const place = mesh.geometry.attributes.uv
    const position = mesh.geometry.attributes.position
    for (let i = 0; i < place.count; i++) {
      const distance = mesh.userData.depths[i] / zoom
      const x = (place.getX(i) - 0.5) * width + shift
      const y = (place.getY(i) - 0.5) * height + centerY
      position.setXYZ(i, x * distance, y * distance, -distance)
    }
    position.needsUpdate = true
  }

  // 0 = Marokko, 1 = de homepagina.
  setProgress(progress) {
    const p = Math.min(Math.max(progress, 0), 1)
    if (p < 1 && !this.isBuilt) this.build()
    this.group.visible = p < 1

    // Traag vertrekken, want dichtbij lijkt alles sneller te gaan. En zacht aankomen.
    const travelled = p * p * p * (4 - 3 * p)
    distanceToSail.value = TRAVEL * (1 - travelled)
    const [x, y, z] = REST_POSITION
    if (this.isBuilt) {
      const sailed = TRAVEL * travelled
      this.lands.forEach((mesh) => mesh.position.set(x - this.course * sailed, y, z + sailed))
    }

    const t = Math.min(Math.max((p - SKY_FADE[0]) / (SKY_FADE[1] - SKY_FADE[0]), 0), 1)
    this.backdropFade = t * t * (3 - 2 * t)
    this.camera.rotation.x = this.startPitch * (1 - travelled) + REST_PITCH * travelled
  }

  dispose() {
    distanceToSail.value = 0
    if (!this.isBuilt) return
    this.textures.forEach((map) => map.dispose())
    this.farGeometry.dispose()
    this.farMeshes.forEach(({ mesh }) => mesh.material.dispose())
    this.lands.forEach((mesh) => {
      mesh.geometry.dispose()
      mesh.material.dispose()
    })
  }
}

// Leest een waarde af op een lijn door gemeten punten: [plek, waarde], van klein naar groot.
function readLine(points, place) {
  const next = points.findIndex(([at]) => at >= place)
  if (next === 0) return points[0][1]
  if (next === -1) return points[points.length - 1][1]
  const [startAt, start] = points[next - 1]
  const [endAt, end] = points[next]
  return start + ((place - startAt) / (endAt - startAt)) * (end - start)
}
