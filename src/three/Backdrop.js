import {
  Mesh,
  MeshBasicNodeMaterial,
  PlaneGeometry,
  SRGBColorSpace,
  TextureLoader,
} from 'three/webgpu'
import { texture } from 'three/tsl'

const IMAGE_URL = '/images/achtergrond.webp'
const IMAGE_RATIO = 1778 / 1002 // breedte gedeeld door hoogte van de afbeelding
const HEIGHT = 180 // groot genoeg om de hele lucht te vullen, ook op een breed scherm
const DISTANCE = 101 // net achter het einde van het water (dat stopt op 100)

// De achtergrond: de echte avondlucht met Ceuta en de mist, uit ons moodboard.
// De horizon ligt in het midden van de afbeelding. Daaronder is ze doorzichtig,
// zodat je het 3D-water blijft zien.
export default class Backdrop {
  constructor() {
    this.texture = new TextureLoader().load(IMAGE_URL)
    this.texture.colorSpace = SRGBColorSpace

    this.geometry = new PlaneGeometry(HEIGHT * IMAGE_RATIO, HEIGHT)
    this.material = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false })
    // TSL: de kleur en de doorzichtigheid komen rechtstreeks uit de afbeelding.
    const image = texture(this.texture)
    this.material.colorNode = image.rgb
    this.material.opacityNode = image.a

    this.mesh = new Mesh(this.geometry, this.material)
    // Het midden van het vlak (de horizon in de afbeelding) ligt op de waterlijn.
    this.mesh.position.set(0, 0, -DISTANCE)
  }

  dispose() {
    this.texture.dispose()
    this.geometry.dispose()
    this.material.dispose()
  }
}
