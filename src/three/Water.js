import { Mesh, MeshBasicNodeMaterial, PlaneGeometry } from 'three/webgpu'
import { color, mix, uv } from 'three/tsl'

const NEAR_COLOR = '#17404A' // Deep Teal: het water dicht bij de camera
const FAR_COLOR = '#101D2B' // Midnight Navy: het water in de verte
const SIZE = 200

// Het wateroppervlak: een groot, plat vlak met een kleurverloop.
// Nog zonder golven of mist.
export default class Water {
  constructor() {
    this.geometry = new PlaneGeometry(SIZE, SIZE)

    // TSL: uv().y loopt van 0 (dichtbij) tot 1 (ver weg).
    // mix() mengt de twee kleuren volgens die waarde.
    this.material = new MeshBasicNodeMaterial()
    this.material.colorNode = mix(color(NEAR_COLOR), color(FAR_COLOR), uv().y)

    this.mesh = new Mesh(this.geometry, this.material)
    // Een vlak staat standaard rechtop: we leggen het plat, zoals een zee.
    this.mesh.rotation.x = -Math.PI / 2
  }

  dispose() {
    this.geometry.dispose()
    this.material.dispose()
  }
}
