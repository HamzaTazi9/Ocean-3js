import {
  Group,
  Mesh,
  MeshBasicNodeMaterial,
  PlaneGeometry,
  Shape,
  ShapeGeometry,
} from 'three/webgpu'
import { color, float, mix, uv } from 'three/tsl'

const GLOW_COLOR = '#C66B35' // Moroccan Ember: de warme gloed aan de horizon
const HOT_COLOR = '#F2A25A' // lichter oranje: het hete midden van de zon, vlak bij de horizon
const SILHOUETTE_COLOR = '#0A131B' // net iets donkerder dan de lucht
const DISTANCE = 98 // hoe ver weg de horizon ligt (het water stopt op 100)

// Hoogtes van de gebouwen van Ceuta, van links naar rechts.
// Vaste getallen, zodat de skyline er altijd hetzelfde uitziet.
const BUILDINGS = [1.2, 1.8, 1.4, 2.4, 1.6, 2.0, 1.1, 2.8, 1.9, 1.3, 2.2, 1.5, 1.7, 1.2]
const BUILDING_WIDTH = 1.8
const CITY_START_X = 6 // Ceuta ligt iets rechts van het midden, zoals op het storyboard

// De horizon: een warme gloed in de lucht en het donkere silhouet van Ceuta ervoor.
export default class Horizon {
  constructor() {
    this.group = new Group()
    this.createGlow()
    this.createSilhouette()
  }

  createGlow() {
    // Een breed vlak achter de stad: de zonsondergang als smalle oranje band vlak boven de horizon.
    // Onderaan (op de waterlijn) de volle oranje kleur, naar boven toe snel doorzichtiger.
    this.glowGeometry = new PlaneGeometry(500, 10)
    this.glowMaterial = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false })
    // TSL: uv().y is 0 onderaan en 1 bovenaan het vlak.
    const fromHorizon = float(1).sub(uv().y)
    // De zon is vlak bij de horizon het heetst: daar mengen we een beetje naar lichter oranje.
    const hotCenter = fromHorizon.pow(10).mul(0.6)
    this.glowMaterial.colorNode = mix(color(GLOW_COLOR), color(HOT_COLOR), hotCenter)
    this.glowMaterial.opacityNode = fromHorizon.pow(1.8)

    const glow = new Mesh(this.glowGeometry, this.glowMaterial)
    glow.position.set(0, 4.8, -DISTANCE - 1) // onderkant precies op de waterlijn
    this.group.add(glow)
  }

  createSilhouette() {
    // We tekenen de omtrek van de stad als één platte vorm (Shape):
    // een trap van gebouwen, en rechts de heuvel (Monte Hacho).
    const shape = new Shape()
    let x = CITY_START_X
    shape.moveTo(x, -2)

    for (const height of BUILDINGS) {
      shape.lineTo(x, height)
      x += BUILDING_WIDTH
      shape.lineTo(x, height)
    }

    // De heuvel: een zachte boog naar beneden.
    const hillEnd = x + 26
    shape.quadraticCurveTo(x + 8, 7, x + 14, 5.5)
    shape.quadraticCurveTo(x + 21, 4, hillEnd, 0)
    shape.lineTo(hillEnd, -2)
    shape.lineTo(CITY_START_X, -2)

    this.silhouetteGeometry = new ShapeGeometry(shape)
    this.silhouetteMaterial = new MeshBasicNodeMaterial()
    this.silhouetteMaterial.colorNode = color(SILHOUETTE_COLOR)

    const silhouette = new Mesh(this.silhouetteGeometry, this.silhouetteMaterial)
    silhouette.position.z = -DISTANCE
    this.group.add(silhouette)
  }

  dispose() {
    this.glowGeometry.dispose()
    this.glowMaterial.dispose()
    this.silhouetteGeometry.dispose()
    this.silhouetteMaterial.dispose()
  }
}
