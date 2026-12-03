import { Group, Mesh, MeshBasicNodeMaterial, PlaneGeometry } from 'three/webgpu'
import { color, float, smoothstep, uniform, uv } from 'three/tsl'

const MIST_COLOR = '#DCE6EA' // bijna wit met een zweem blauw, zoals de mist op het storyboard
const HAZE_COLOR = '#5E8A8E' // melkachtig teal, zoals het water bij de horizon op het storyboard
const HAZE_OPACITY = 0.8// dikte van de mist op het water, helemaal bij de horizon
const MOBILE_STRENGTH = 0.6 // op gsm minder mist, zoals AGENTS.md vraagt

// De mist: zachte doorzichtige vlakken die de verte laten vervagen.
// Dezelfde techniek als de gloed in Horizon.js: een vlak met een TSL-verloop.
// Er zijn twee lagen: een verre, bredere laag en een dichtere, lichtere laag voor diepte.
export default class Mist {
  constructor() {
    this.group = new Group()
    this.geometries = []
    this.materials = []

    // Één getal dat de dikte van alle lagen samen bepaalt (1 = volle sterkte).
    this.strength = uniform(1)

    // De verre laag ligt net voor het silhouet van Ceuta (op 98), zodat de mist erover ligt.
    // Wit en heel licht, zodat de oranje zonsondergang erachter oranje blijft.
    this.addLayer({ distance: 90, height: 16, opacity: 0.12 })
    // De dichte laag ligt dichterbij en is nog lichter, zodat de lichtjes naar achteren vervagen.
    this.addLayer({ distance: 55, height: 6, opacity: 0.12 })
    // Mist die plat boven het water ligt en naar de horizon toe dikker wordt.
    this.addGroundHaze()
  }

  addGroundHaze() {
    // Een horizontaal vlak net boven het water, van z = 0 (dichtbij) tot z = -100 (horizon).
    // Na rotateX wijst de bovenkant van het vlak (uv().y = 1) naar de horizon.
    const geometry = new PlaneGeometry(300, 100)
    geometry.rotateX(-Math.PI / 2)
    const material = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false })
    material.colorNode = color(HAZE_COLOR)
    // Dichtbij geen mist, naar de horizon toe steeds meer: het water wordt melkachtig en vaag.
    const buildUp = uv().y.pow(1.2)
    // Vlak voor de horizon loopt de mist weer iets uit, zodat er geen scherp helder streepje ontstaat.
    const easeOut = float(1).sub(smoothstep(float(0.6), float(1), uv().y).mul(0.45))
    material.opacityNode = buildUp.mul(easeOut).mul(HAZE_OPACITY).mul(this.strength)

    const mesh = new Mesh(geometry, material)
    mesh.position.set(0, 0.15, -50)
    // Wordt na de lichtjes getekend, zodat de lichtjes in de verte erdoor vervagen.
    mesh.renderOrder = 1

    this.group.add(mesh)
    this.geometries.push(geometry)
    this.materials.push(material)
  }

  addLayer({ distance, height, opacity }) {
    const geometry = new PlaneGeometry(500, height)
    const material = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false })
    material.colorNode = color(MIST_COLOR)
    // TSL: uv().y is 0 onderaan en 1 bovenaan het vlak. We maken er een waarde van die
    // 1 is in het midden (op de waterlijn) en naar boven en onder zacht naar 0 gaat.
    const middle = float(1).sub(uv().y.mul(2).sub(1).abs())
    material.opacityNode = middle.pow(1.5).mul(opacity).mul(this.strength)

    // Het midden van het vlak ligt op de waterlijn. Het deel onder het water
    // wordt door het water zelf verborgen, dus alleen de mist erboven blijft zichtbaar.
    const mesh = new Mesh(geometry, material)
    mesh.position.set(0, 0, -distance)

    this.group.add(mesh)
    this.geometries.push(geometry)
    this.materials.push(material)
  }

  // Wordt door Sea.js aangeroepen bij het laden en als het venster van grootte verandert.
  setMobile(isMobile) {
    this.strength.value = isMobile ? MOBILE_STRENGTH : 1
  }

  dispose() {
    this.geometries.forEach((geometry) => geometry.dispose())
    this.materials.forEach((material) => material.dispose())
  }
}
