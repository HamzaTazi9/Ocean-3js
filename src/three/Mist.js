import { Mesh, MeshBasicNodeMaterial, PlaneGeometry } from 'three/webgpu'
import { color, float, uv } from 'three/tsl'

const MIST_COLOR = '#5E7A86' // koel blauwgrijs, net lichter dan het water in de verte
const DISTANCE = 90 // net voor het silhouet van Ceuta (op 98), zodat de mist erover ligt
const MAX_OPACITY = 0.55

// De mist: een zacht vlak bij de horizon dat de verte laat vervagen.
// Dezelfde techniek als de gloed in Horizon.js: één doorzichtig vlak met een TSL-verloop.
export default class Mist {
  constructor() {
    this.geometry = new PlaneGeometry(500, 16)
    this.material = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false })
    this.material.colorNode = color(MIST_COLOR)
    // TSL: uv().y is 0 onderaan en 1 bovenaan het vlak. We maken er een waarde van die
    // 1 is in het midden (op de waterlijn) en naar boven en onder zacht naar 0 gaat.
    const middle = float(1).sub(uv().y.mul(2).sub(1).abs())
    this.material.opacityNode = middle.pow(1.5).mul(MAX_OPACITY)

    this.mesh = new Mesh(this.geometry, this.material)
    // Het midden van het vlak ligt op de waterlijn. Het deel onder het water
    // wordt door het water zelf verborgen, dus alleen de mist erboven blijft zichtbaar.
    this.mesh.position.set(0, 0, -DISTANCE)
  }

  dispose() {
    this.geometry.dispose()
    this.material.dispose()
  }
}
