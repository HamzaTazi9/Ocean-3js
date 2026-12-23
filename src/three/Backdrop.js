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
export const CAMERA_DISTANCE = 111 // zo ver blijft de foto altijd van de camera
const CEUTA_RIGHT = 100 // hoe ver rechts van het midden Ceuta in de foto eindigt (in eenheden van het vlak)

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
    // Altijd als eerste van de doorzichtige lagen tekenen, zodat de mist ervoor blijft liggen.
    this.mesh.renderOrder = -1
  }

  // Wordt door Sea.js aangeroepen bij het laden en als het venster van grootte verandert.
  // Op een smal (staand) scherm zie je maar een smal stukje uit het midden van de foto.
  // Dan schuiven we het vlak naar links, zodat Ceuta (rechts in de foto) in beeld blijft.
  // Op een breed scherm past Ceuta er al op, en dan schuift er niets.
  fitToCamera(camera) {
    const halfAngle = (camera.fov / 2) * (Math.PI / 180)
    // Hoe breed de camera kijkt op de afstand van de foto, vanaf het midden tot de rand.
    const visibleHalfWidth = Math.tan(halfAngle) * DISTANCE * camera.aspect
    this.mesh.position.x = Math.min(0, visibleHalfWidth - CEUTA_RIGHT)
  }

  // Wordt door Sea.js bij elk beeld aangeroepen. De lucht en de stad zijn heel ver weg,
  // dus ze schuiven mee met de camera. Zo zie je ook op een heel breed scherm nooit de rand van de foto.
  followCamera(camera) {
    this.mesh.position.z = camera.position.z - CAMERA_DISTANCE
  }

  dispose() {
    this.texture.dispose()
    this.geometry.dispose()
    this.material.dispose()
  }
}
