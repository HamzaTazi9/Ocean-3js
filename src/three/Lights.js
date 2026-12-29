import {
  AdditiveBlending,
  Color,
  CustomBlending,
  InstancedBufferAttribute,
  InstancedMesh,
  MeshBasicNodeMaterial,
  Object3D,
  OneFactor,
  OneMinusSrcAlphaFactor,
  PlaneGeometry,
} from 'three/webgpu'
import {
  abs,
  attribute,
  exp,
  float,
  fract,
  instanceIndex,
  max,
  output,
  positionLocal,
  sin,
  smoothstep,
  time,
  uniform,
  uv,
  vec2,
  vec3,
  vec4,
} from 'three/tsl'
import { distanceToSail, waveHeight } from './Water.js'

// Elke droom heeft een vaste kleur.
const DREAM_COLORS = {
  thuis: '#F2AD55', // Lantern Gold
  werk: '#36A6A0', // Glowing Turquoise
  studie: '#477FAD', // Mystic Blue
  familie: '#C97860', // Terracotta Rose
  vrijheid: '#E9DFCE', // Warm Ivory
}

// Het nummer van elke droom: thuis = 0, werk = 1, studie = 2, enzovoort.
// Elk lichtje onthoudt dit nummer, zodat de shader weet welke lichtjes bij elkaar horen.
const DREAM_NAMES = Object.keys(DREAM_COLORS)

const MAX_LIGHTS = 500 // voorbeeldlichtjes op desktop, later komen ze van de bezoekers
const MOBILE_LIGHTS = 200 // op gsm tekenen we er minder, zodat het vlot blijft
const NEAREST_Z = 12 // net achter de camera: daar verdwijnt een lichtje dat je voorbijvaart
const FARTHEST_Z = -60 // en hier, in de verte, komt er dan een nieuw bij
const LIGHT_SIZE = 0.65 // grootte van het vlakje; bepaalt ook hoe ver de gloed om het lichtje reikt
const REFLECTION_WIDTH = 1.4 // breedte van het stukje water onder elk lichtje
const REFLECTION_LENGTH = 3.2 // lengte: de weerspiegeling loopt naar de camera toe
const REFLECTION_BEHIND = 0.15 // welk deel van het stukje achter het lichtje ligt

// Het lichtje van de bezoeker is kopie nummer 0 in de InstancedMesh.
const OWN_LIGHT = 0
const OWN_LIGHT_SCALE = 3 // duidelijk groter dan de andere, zodat je het meteen ziet
const OWN_LIGHT_END_SCALE = 8 // in de verte lijkt alles kleiner; daarom groeit het onderweg
const OWN_LIGHT_START = { x: 0, z: 3 } // vooraan op het water, dicht bij de camera
export const OWN_LIGHT_END_Z = -45 // zo ver drijft het; verder weg is het te klein om nog te volgen
const ENTRANCE_SECONDS = 2 // zo lang blijft het eerst vooraan, terwijl het opgloeit
const TRAVEL_SECONDS = 18 // hoe lang de tocht daarna duurt
const SPEED_UP = 0.7 // hoeveel het onderweg versnelt: 0 = altijd even snel, 1 = heel traag vertrekken
const OWN_LIGHT_COLOR = 1.2 // hoeveel sterker de droomkleur is dan bij de andere lichtjes
const OWN_LIGHT_CENTER = 0.35 // hoeveel wit licht er in het midden bijkomt
const DIMMED = 0.03 // zo zwak worden de andere lichtjes als dat van de bezoeker vertrekt: bijna doorzichtig
const GROUP_COLOR = 1.5 // hoeveel feller de lichtjes met dezelfde droom schijnen als het lichtje vertrekt
const RETURN_START = 0.3 // pas na dit deel van de tocht (0 tot 1) komen de andere lichtjes terug

// Een nieuw lichtje van een andere bezoeker gloeit eerst groot op en wordt dan een gewoon lichtje.
const ARRIVAL_SECONDS = 6 // hoe lang dat samen duurt
const ARRIVAL_RISE = 0.15 // het deel van die tijd waarin het opgloeit, daarna dooft het rustig uit
const ARRIVAL_SCALE = 4 // hoeveel keer groter het is als het het felst schijnt
const ARRIVAL_NEAR = 7 // het verschijnt minstens zo ver van de camera (in meter) ...
const ARRIVAL_FAR = 14 // ... en hoogstens zo ver, zodat je het goed ziet

// Wie in zijn instellingen "minder beweging" heeft gekozen, krijgt bijna stille weerspiegelingen.
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
const MOTION_SPEED = reducedMotion ? 0.1 : 1

// Alle lichtjes samen, getekend in één InstancedMesh:
// één vorm en één materiaal, maar veel kopieën met elk een eigen plek en kleur.
export default class Lights {
  constructor() {
    // Een rechtopstaand vlakje dat naar de camera kijkt, net boven het water.
    this.geometry = new PlaneGeometry(LIGHT_SIZE, LIGHT_SIZE)
    // Per lichtje één getal: het nummer van zijn droom. Eén lijst voor alle lichtjes,
    // dus ze blijven samen in één InstancedMesh.
    this.dreamIds = new InstancedBufferAttribute(new Float32Array(MAX_LIGHTS), 1)
    this.geometry.setAttribute('dream', this.dreamIds)
    // En per lichtje zijn plek van voor naar achter, zodat je er in de intro voorbij kunt varen.
    this.startZ = new InstancedBufferAttribute(new Float32Array(MAX_LIGHTS), 1)
    this.geometry.setAttribute('startZ', this.startZ)

    // Per lichtje hoe hard het nog opgloeit omdat het nieuw is: 1 = net aangekomen, 0 = gewoon.
    this.arrivals = new InstancedBufferAttribute(new Float32Array(MAX_LIGHTS), 1)
    this.geometry.setAttribute('arrival', this.arrivals)

    this.material = new MeshBasicNodeMaterial({
      transparent: true,
      depthWrite: false,
      // Zelf gekozen menging: we tellen het licht op bij het water (zoals AdditiveBlending),
      // maar met alfa bepalen we hoeveel van het water erachter verdwijnt.
      // Alfa 0 = het water blijft helemaal zichtbaar, alfa 1 = je kijkt er niet meer door.
      blending: CustomBlending,
      blendSrc: OneFactor,
      blendDst: OneMinusSrcAlphaFactor,
    })
    // TSL: elk vierkantje wordt een rond lichtje met een scherpe kern
    // en een zachte gloed eromheen. 0 = midden, 1 = rand van het vlakje.
    const distanceToCenter = uv().sub(0.5).length().mul(2)
    const core = float(1).sub(smoothstep(0.13, 0.22, distanceToCenter))
    const glow = float(1).sub(distanceToCenter).max(0).pow(3).mul(0.7)
    // TSL: elk lichtje blinkt zacht, met een eigen ritme. instanceIndex is het nummer van het lichtje,
    // daaruit maken we per lichtje een eigen beginpunt (phase) en een eigen snelheid (speed).
    // toVarying() rekent dit één keer per lichtje uit, in plaats van voor elke pixel.
    const index = instanceIndex.toFloat()
    const phase = index.mul(12.9898)
    const speed = fract(index.mul(0.618)).mul(1.2).add(0.6)
    const wave = sin(time.mul(speed).add(phase)).mul(0.5).add(0.5) // loopt van 0 tot 1
    const twinkle = wave.mul(0.45).add(0.55).toVarying() // blijft tussen 0,55 en 1: zacht blinken
    // TSL: het lichtje van de bezoeker blinkt niet, maar schijnt altijd op volle kracht.
    // De andere lichtjes kunnen we samen zwakker maken met één getal (een uniform).
    this.othersStrength = uniform(1)
    // TSL: hoeveel feller de lichtjes van de gekozen droom schijnen. Dit zakt weer naar 1 (normaal).
    this.groupStrength = uniform(1)
    // TSL: het nummer van de gekozen droom (-1 = nog niets gekozen). Lichtjes met dezelfde droom
    // horen bij de groep van de bezoeker: die dimmen niet mee met de andere lichtjes.
    this.chosenDream = uniform(-1)
    const isOwn = instanceIndex.equal(OWN_LIGHT)
    const sameDream = attribute('dream', 'float').equal(this.chosenDream)
    // TSL: een nieuw lichtje blijft helder, ook als de andere lichtjes net zwakker zijn.
    const arrival = attribute('arrival', 'float')
    const strength = max(
      isOwn.select(float(1), sameDream.select(float(1), this.othersStrength)),
      arrival,
    ).toVarying()
    // Het midden is bijna wit en naar buiten toe zie je de droomkleur, zoals bij een echte lantaarn.
    // `output` is de kleur die Three.js al berekend heeft; daar tellen we wit licht bij op.
    const whiteLight = isOwn.select(float(OWN_LIGHT_CENTER), arrival.mul(OWN_LIGHT_CENTER)).toVarying()
    const center = float(1).sub(smoothstep(0, 0.2, distanceToCenter))
    const colorStrength = isOwn
      .select(float(OWN_LIGHT_COLOR), sameDream.select(this.groupStrength, float(1)))
      .toVarying()
    const light = output.rgb.mul(colorStrength).add(center.mul(whiteLight)).mul(output.a)
    // Alleen de kern van het eigen lichtje is ondoorzichtig. De gloed en de andere lichtjes niet.
    const solid = isOwn.select(float(1), float(0)).toVarying()
    this.material.outputNode = vec4(light, core.mul(solid))
    // Zijn gloed is ook voller: die dooft minder snel uit naar de rand.
    const ownGlow = float(1).sub(distanceToCenter).max(0).pow(2)
    const shape = max(core, isOwn.select(ownGlow, glow))
    this.material.opacityNode = shape.mul(isOwn.select(float(1), twinkle)).mul(strength)
    // TSL: elk lichtje gaat mee op en neer met de golf op zijn plek.
    this.material.positionNode = this.floatOnWater()

    this.mesh = new InstancedMesh(this.geometry, this.material, MAX_LIGHTS)
    this.placeSampleLights()
    this.createOwnLight()
    this.prepareArrivals()
    this.createReflections()
  }

  // TSL: een lichtje ligt op de golf op zijn plek. In de intro schuift het naar je toe terwijl je vaart.
  // Lichtjes die te ver weg zouden liggen, zetten we vooraan: zo vaar je van bij het begin tussen de lichtjes.
  floatOnWater() {
    const startZ = attribute('startZ', 'float')
    const z = startZ.sub(distanceToSail)
    const isTooFar = z.lessThan(FARTHEST_Z).and(instanceIndex.notEqual(OWN_LIGHT))
    const shift = isTooFar.select(z.add(NEAREST_Z - FARTHEST_Z), z).sub(startZ)
    const height = waveHeight(positionLocal.x, positionLocal.z.add(shift))
    return positionLocal.add(vec3(0, height, shift))
  }

  // Onder elk lichtje een plat stukje water dat mee golft. Daarop tekenen we
  // de weerspiegeling (een streep licht naar de camera toe) en zachte kringen in het water.
  // Ook dit is één InstancedMesh, met dezelfde plekken en kleuren als de lichtjes.
  createReflections() {
    // Een plat vlakje met genoeg hoekpunten om de golven te volgen.
    this.reflectionGeometry = new PlaneGeometry(REFLECTION_WIDTH, REFLECTION_LENGTH, 6, 16)
    this.reflectionGeometry.rotateX(-Math.PI / 2)
    // Naar beneden tot op het water, en naar voren zodat het grootste deel tussen lichtje en camera ligt.
    const forward = REFLECTION_LENGTH * (0.5 - REFLECTION_BEHIND)
    this.reflectionGeometry.translate(0, -LIGHT_SIZE / 4 + 0.01, forward)
    // Dezelfde lijst met dromen als de lichtjes, zodat de weerspiegeling bij het juiste lichtje hoort.
    this.reflectionGeometry.setAttribute('dream', this.dreamIds)
    this.reflectionGeometry.setAttribute('startZ', this.startZ)
    this.reflectionGeometry.setAttribute('arrival', this.arrivals)

    this.reflectionMaterial = new MeshBasicNodeMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    })

    // TSL: de plek op het vlakje in meter. `side` = opzij, `toCamera` = hoe ver richting camera.
    // Het lichtje zelf staat op (0, 0).
    const side = uv().x.sub(0.5).mul(REFLECTION_WIDTH)
    const toCamera = float(1 - REFLECTION_BEHIND).sub(uv().y).mul(REFLECTION_LENGTH)
    // De tijd die de weerspiegeling laat bewegen (trager bij "minder beweging").
    const clock = time.mul(MOTION_SPEED)

    // De weerspiegeling: een smalle streep die naar de camera toe uitdooft.
    // De golfjes breken ze in stukjes en laten ze een beetje heen en weer wiegen.
    const wobble = sin(toCamera.mul(6).add(clock.mul(0.8))).mul(0.05)
    const across = exp(side.add(wobble).div(0.16).pow(2).negate())
    const along = exp(abs(toCamera).div(toCamera.greaterThan(0).select(1.1, 0.2)).negate())
    const broken = sin(toCamera.mul(14).sub(clock.mul(1.2)).add(side.mul(4))).mul(0.5).add(0.5).pow(2)
    const reflection = across.mul(along).mul(broken.mul(0.65).add(0.35))

    // De kringen: zachte ringen die traag van het lichtje weg bewegen en uitdoven.
    // De golfjes van het water maken de kringen een beetje onregelmatig, zodat het geen perfecte cirkels zijn.
    const distance = vec2(side, toCamera).length().add(sin(side.mul(9).add(clock.mul(0.7))).mul(0.03))
    const ring = sin(distance.mul(22).sub(clock.mul(1.4))).mul(0.5).add(0.5).pow(6)
    const ringFade = smoothstep(0.12, 0.25, distance).mul(float(1).sub(smoothstep(0.3, 0.7, distance)))
    const ripples = ring.mul(ringFade).mul(0.08)

    // Als de andere lichtjes zwakker worden, wordt hun weerspiegeling dat ook.
    // Lichtjes met de gekozen droom blijven helder, net als het lichtje zelf.
    const sameDream = attribute('dream', 'float').equal(this.chosenDream)
    const strength = max(
      instanceIndex.equal(OWN_LIGHT).select(float(1), sameDream.select(float(1), this.othersStrength)),
      attribute('arrival', 'float'),
    ).toVarying()
    this.reflectionMaterial.opacityNode = reflection.mul(0.5).add(ripples).mul(strength)
    // TSL: het vlakje golft mee, net als het water eronder.
    this.reflectionMaterial.positionNode = this.floatOnWater()

    this.reflections = new InstancedMesh(this.reflectionGeometry, this.reflectionMaterial, MAX_LIGHTS)
    // Dezelfde plekken en kleuren als de lichtjes: we delen de gegevens, in plaats van ze te kopiëren.
    this.reflections.instanceMatrix = this.mesh.instanceMatrix
    this.reflections.instanceColor = this.mesh.instanceColor
    // Als kind van de lichtjes komt het vanzelf mee in de scène.
    this.mesh.add(this.reflections)
  }

  // Wordt door Sea.js aangeroepen bij het laden en als het venster van grootte verandert.
  // mesh.count bepaalt hoeveel van de lichtjes echt getekend worden.
  setMobile(isMobile) {
    this.mesh.count = isMobile ? MOBILE_LIGHTS : MAX_LIGHTS
    this.reflections.count = this.mesh.count
  }

  placeSampleLights() {
    const dreams = Object.keys(DREAM_COLORS)
    // Eén hulpobject en één kleur die we hergebruiken voor elk lichtje.
    const helper = new Object3D()
    const color = new Color()

    // Nummer 0 slaan we over: dat is het lichtje van de bezoeker.
    for (let i = OWN_LIGHT + 1; i < MAX_LIGHTS; i++) {
      helper.position.set(randomBetween(-18, 18), LIGHT_SIZE / 4, randomBetween(FARTHEST_Z, 4))
      helper.updateMatrix()
      this.mesh.setMatrixAt(i, helper.matrix)

      const dreamNumber = i % dreams.length
      this.mesh.setColorAt(i, color.set(DREAM_COLORS[dreams[dreamNumber]]))
      this.dreamIds.setX(i, dreamNumber)
      this.startZ.setX(i, helper.position.z)
    }
  }

  // Zet de lichtjes uit de backend op de zee: elk voorbeeldlichtje krijgt de kleur van de droom
  // van een echt lichtje. De plek blijft zoals die was. Zijn er minder echte lichtjes dan plekken,
  // dan blijven de overige voorbeeldlichtjes staan. De nieuwste lichtjes staan vooraan in de lijst,
  // dus die zie je ook op gsm, waar we er minder tekenen.
  setLights(lichtjes) {
    const color = new Color()
    const count = Math.min(lichtjes.length, MAX_LIGHTS - (OWN_LIGHT + 1))
    for (let i = 0; i < count; i++) {
      const droomKleur = DREAM_COLORS[lichtjes[i].droom]
      if (!droomKleur) continue // een droom die we niet kennen, slaan we over
      this.mesh.setColorAt(OWN_LIGHT + 1 + i, color.set(droomKleur))
      this.dreamIds.setX(OWN_LIGHT + 1 + i, DREAM_NAMES.indexOf(lichtjes[i].droom))
    }
    // Zegt aan Three.js dat de kleuren en dromen veranderd zijn. De weerspiegelingen delen ze.
    this.mesh.instanceColor.needsUpdate = true
    this.dreamIds.needsUpdate = true
  }

  // Alles wat we nodig hebben om nieuwe lichtjes te laten verschijnen.
  prepareArrivals() {
    this.newLights = [] // de lichtjes die nu aan het opgloeien zijn
    this.nextPlace = 0 // welke kopie het volgende nieuwe lichtje krijgt, zie takePlace()
    this.cameraZ = 0 // waar de camera staat en hoeveel meter je opzij ziet, zie setView()
    this.viewSlope = 1
    this.arrivalHelper = new Object3D() // hergebruiken we voor elk nieuw lichtje
    this.arrivalColor = new Color()
  }

  // Wordt door Sea.js aangeroepen. Zo weten we welk stuk water in beeld is, ook op een smal scherm.
  setView(camera) {
    this.cameraZ = camera.position.z
    // Per meter afstand zie je zoveel meter naar links en naar rechts.
    this.viewSlope = Math.tan((camera.fov / 2) * (Math.PI / 180)) * camera.aspect
  }

  // Zet een nieuw lichtje van een andere bezoeker op het water, ergens dichtbij en in beeld.
  addLight(droom) {
    const dreamNumber = DREAM_NAMES.indexOf(droom)
    if (dreamNumber === -1) return // een droom die we niet kennen, slaan we over

    const index = this.takePlace()
    const distance = randomBetween(ARRIVAL_NEAR, ARRIVAL_FAR)
    const side = distance * this.viewSlope * 0.8 // 0,8: niet helemaal tegen de rand van het scherm
    this.mesh.setColorAt(index, this.arrivalColor.set(DREAM_COLORS[droom]))
    this.mesh.instanceColor.needsUpdate = true
    this.dreamIds.setX(index, dreamNumber)
    this.dreamIds.needsUpdate = true

    const newLight = {
      index,
      x: randomBetween(-side, side),
      z: this.cameraZ - distance,
      elapsed: 0,
    }
    this.startZ.setX(index, newLight.z)
    this.startZ.needsUpdate = true
    this.newLights.push(newLight)
    this.placeNewLight(newLight)
  }

  // Er komt geen kopie bij, want dan zou de zee steeds zwaarder worden om te tekenen.
  // Het nieuwe lichtje neemt de plaats in van een ander, te beginnen bij het laatste dat we tekenen.
  // Daar staan de voorbeeldlichtjes, of anders de oudste echte lichtjes.
  takePlace() {
    this.nextPlace -= 1
    const isValid = this.nextPlace > OWN_LIGHT && this.nextPlace < this.mesh.count
    if (!isValid) this.nextPlace = this.mesh.count - 1
    return this.nextPlace
  }

  // Schrijft de grootte en de gloed van een nieuw lichtje in de InstancedMesh.
  placeNewLight({ index, x, z, elapsed }) {
    const progress = Math.min(1, elapsed / ARRIVAL_SECONDS)
    const appear = Math.min(1, progress / ARRIVAL_RISE) // eerst van niets naar groot en fel
    const fade = Math.max(0, (progress - ARRIVAL_RISE) / (1 - ARRIVAL_RISE)) // en daarna rustig terug
    const glow = appear * (1 - smooth(fade))
    const scale = appear * mix(1, ARRIVAL_SCALE, glow)

    // Een groter lichtje moet ook iets hoger liggen, net als het eigen lichtje.
    this.arrivalHelper.position.set(x, (LIGHT_SIZE / 4) * scale, z)
    this.arrivalHelper.scale.setScalar(scale)
    this.arrivalHelper.updateMatrix()
    this.mesh.setMatrixAt(index, this.arrivalHelper.matrix)
    this.mesh.instanceMatrix.needsUpdate = true
    this.arrivals.setX(index, glow)
    this.arrivals.needsUpdate = true
  }

  // Laat de nieuwe lichtjes een stukje verder opgloeien of uitdoven.
  updateNewLights(seconds) {
    // Van achter naar voor, zodat we een lichtje dat klaar is veilig uit de lijst kunnen halen.
    for (let i = this.newLights.length - 1; i >= 0; i--) {
      const newLight = this.newLights[i]
      newLight.elapsed += seconds
      this.placeNewLight(newLight)
      if (newLight.elapsed >= ARRIVAL_SECONDS) this.newLights.splice(i, 1)
    }
  }

  // Het lichtje van de bezoeker. Het bestaat al, maar met grootte 0,
  // zodat je het pas ziet als er een droom gekozen is.
  createOwnLight() {
    this.ownLight = new Object3D()
    this.ownColor = new Color()
    this.ownLight.scale.setScalar(0)
    this.isTravelling = false // is het lichtje onderweg?
    this.elapsed = 0 // hoeveel seconden geleden er een droom gekozen werd
    this.destinationX = 0 // hoe ver naar rechts Ceuta ligt, zie setDestination()
    this.placeOwnLight()
    this.mesh.setColorAt(OWN_LIGHT, this.ownColor)
  }

  // Schrijft de plek en de grootte van het eigen lichtje in de InstancedMesh.
  placeOwnLight() {
    this.ownLight.updateMatrix()
    this.mesh.setMatrixAt(OWN_LIGHT, this.ownLight.matrix)
    // Zegt aan Three.js dat de gegevens veranderd zijn en opnieuw naar de videokaart moeten.
    this.mesh.instanceMatrix.needsUpdate = true
  }

  // Laat het lichtje van de bezoeker (opnieuw) vertrekken, in de kleur van de gekozen droom.
  launch(droom) {
    this.mesh.setColorAt(OWN_LIGHT, this.ownColor.set(DREAM_COLORS[droom]))
    this.mesh.instanceColor.needsUpdate = true
    this.chosenDream.value = DREAM_NAMES.indexOf(droom) // de lichtjes van deze droom blijven helder
    this.groupStrength.value = GROUP_COLOR // en schijnen meteen feller
    this.elapsed = 0
    this.isTravelling = true // vanaf nu beweegt update() het lichtje
  }

  // Wordt door Sea.js aangeroepen: hoe ver naar links of rechts het lichtje moet uitkomen.
  setDestination(x) {
    this.destinationX = x
  }

  // Wordt door Sea.js bij elk beeld aangeroepen. `seconds` is de tijd sinds het vorige beeld.
  // Zo drijft het lichtje op elk scherm even snel, ook als dat minder beelden per seconde toont.
  update(seconds) {
    this.updateNewLights(seconds)
    if (!this.isTravelling) return

    this.elapsed += seconds
    // Eerst verschijnt het vooraan (entrance), pas daarna begint de tocht (travelled).
    // Allebei lopen ze van 0 (begin) tot 1 (klaar).
    const entrance = Math.min(1, this.elapsed / ENTRANCE_SECONDS)
    const travelTime = Math.max(0, this.elapsed - ENTRANCE_SECONDS) * MOTION_SPEED
    const travelled = Math.min(1, travelTime / TRAVEL_SECONDS)
    // Hoe ver is het lichtje op zijn weg? Een mengeling van twee snelheden:
    // `travelled` gaat altijd even snel, dus het lichtje vertrekt meteen zichtbaar.
    // `travelled * travelled` begint traag en versnelt. Dichtbij lijkt alles sneller te bewegen,
    // dus zo blijft de tocht er rustig uitzien.
    const eased = mix(travelled, travelled * travelled, SPEED_UP)

    // Bij het verschijnen groeit het uit het niets, gloeit even extra groot op en wordt dan rustig.
    const appear = Math.min(1, entrance * 3) + Math.sin(entrance * Math.PI) * 0.6
    const scale = mix(OWN_LIGHT_SCALE, OWN_LIGHT_END_SCALE, eased) * appear
    this.ownLight.scale.setScalar(scale)
    // Een groter lichtje moet ook iets hoger liggen, anders zakt zijn weerspiegeling onder het water.
    this.ownLight.position.set(
      mix(OWN_LIGHT_START.x, this.destinationX, eased),
      (LIGHT_SIZE / 4) * scale,
      mix(OWN_LIGHT_START.z, OWN_LIGHT_END_Z, eased),
    )
    this.dimOthers(travelled, seconds)
    this.isTravelling = travelled < 1
    this.placeOwnLight()
  }

  // De andere lichtjes worden zwak bij het vertrek. Pas als het lichtje een eind op weg is,
  // komen ze rustig terug, en de lichtjes van de gekozen droom zakken mee terug naar normaal.
  dimOthers(travelled, seconds) {
    // `back` loopt van 0 tot 1 vanaf RETURN_START; het zachte begin en einde maken het rustig.
    const back = Math.min(1, Math.max(0, (travelled - RETURN_START) / (1 - RETURN_START)))
    const soft = smooth(back)
    const step = Math.min(1, seconds * 2) // elk beeld een klein stukje dichter bij het doel
    this.othersStrength.value = mix(this.othersStrength.value, mix(DIMMED, 1, soft), step)
    this.groupStrength.value = mix(this.groupStrength.value, mix(GROUP_COLOR, 1, soft), step)
    // Aan het einde zetten we alles precies op normaal, zodat er niets halfdonker blijft.
    if (travelled >= 1) {
      this.othersStrength.value = 1
      this.groupStrength.value = 1
    }
  }

  dispose() {
    this.geometry.dispose()
    this.material.dispose()
    this.mesh.dispose()
    this.reflectionGeometry.dispose()
    this.reflectionMaterial.dispose()
    this.reflections.dispose()
  }
}

// Een getal tussen start en end: bij amount 0 is het start, bij amount 1 is het end.
function mix(start, end, amount) {
  return start + (end - start) * amount
}

// Maakt een beweging van 0 naar 1 zacht aan het begin en aan het einde.
function smooth(amount) {
  return amount * amount * (3 - 2 * amount)
}

function randomBetween(min, max) {
  return min + Math.random() * (max - min)
}
