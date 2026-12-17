import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { BEACON } from '../data/index.js'
import { batch, haloMap, randomSequence } from './common.js'

const beaconPosition = new THREE.Vector3(...BEACON)
const [lightX, , lightZ] = BEACON
const towerRed = 0xe4392a,
  chalk = 0xfffcf4,
  iron = 0x232e36

function tower(scene, boxes) {
  const parts = []
  function add(geometry, color, height) {
    geometry.translate(0, height, 0)
    const rgb = new THREE.Color(color)
    const colors = []
    for (let i = 0; i < geometry.attributes.position.count; i++) colors.push(rgb.r, rgb.g, rgb.b)
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
    parts.push(geometry)
  }
  function tier(y1, y2, base, top, color) {
    add(new THREE.CylinderGeometry(top, base, y2 - y1, 48), color, (y1 + y2) / 2)
  }
  function ring(radius, y, r, color) {
    add(new THREE.TorusGeometry(radius, r, 6, 48).rotateX(Math.PI / 2), color, y)
  }
  tier(-2.7, 1.9, 8.2, 7.85, 0x676863)
  tier(1.9, 2.38, 7.95, 7.95, 0xcdc6b6)
  tier(2.38, 2.99, 5.25, 4.87, iron)
  const radius = (y) => 4.93 - y * 0.082
  for (let i = 0; i < 5; i++) {
    const y = 2.99 + 4.57 * i
    tier(y, y + 4.57, radius(y), radius(y + 4.57), i % 2 ? towerRed : chalk)
  }
  tier(25.84, 26.36, 2.9, 3.54, 0xd7d8d1)
  tier(26.36, 26.9, 3.54, 4.4, 0xe2ddd1)
  tier(26.9, 27.28, 4.54, 4.54, iron)
  tier(27.28, 28.56, 2.68, 2.68, towerRed)
  tier(28.56, 28.74, 2.75, 2.75, iron)
  tier(31.3, 31.61, 2.9, 2.9, iron)
  tier(31.61, 33.66, 2.91, 0.54, towerRed)
  tier(33.66, 34.4, 0.51, 0.5, iron)
  tier(34.4, 36.37, 0.099, 0.063, iron)
  ring(4.36, 27.92, 0.057, iron)
  ring(4.36, 28.63, 0.081, iron)
  ring(2.55, 29.3, 0.06, iron)
  ring(2.55, 30.77, 0.06, iron)
  function post(a, r, y, w, h, d, c) {
    boxes.add(lightX + Math.sin(a) * r, y, lightZ + Math.cos(a) * r, w, h, d, c, a)
  }
  for (let i = 0; i < 24; i++) {
    const a = (i * Math.PI) / 12
    post(a, 4.36, 27.93, 0.105, 1.46, 0.105, iron)
    if (i % 2 === 0) post(a, 2.52, 30, 0.127, 2.7, 0.127, iron)
  }
  for (let i = 0; i < 5; i++) {
    const y = 4.66 + 4.57 * i
    const a = (i % 2) * Math.PI - 0.46
    const w = i === 0 ? 1.64 : 0.8,
      h = i === 0 ? 2.99 : 1.53
    post(a, radius(y), y, w, h, 0.32, iron)
    post(a, radius(y) + 0.06, y - h * 0.51, w + 0.35, 0.2, 0.39, 0xa69d8e)
  }
  const body = new THREE.Mesh(mergeGeometries(parts), new THREE.MeshLambertMaterial({ vertexColors: true }))
  body.name = 'Alderport Light'
  body.position.set(lightX, 0, lightZ)
  body.castShadow = body.receiveShadow = true
  scene.add(body)
  const fresnel = new THREE.Mesh(
    new THREE.CylinderGeometry(2.31, 2.31, 2.64, 24),
    new THREE.MeshBasicMaterial({ color: 0xffe6a3, toneMapped: false }),
  )
  fresnel.position.copy(beaconPosition)
  scene.add(fresnel)
  const halo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: haloMap(),
      color: 0xffbb60,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
      toneMapped: false,
    }),
  )
  halo.name = 'Lantern glow'
  scene.add(halo)
  const offset = new THREE.Vector3()
  return (elapsed, camera, dusk) => {
    const flare = Math.pow(0.5 + 0.5 * Math.cos(elapsed * 1.54), 14)
    // Keep the halo in front of the glazing but depth-test against intervening structures.
    halo.position.copy(beaconPosition).add(offset.subVectors(camera.position, beaconPosition).setLength(3))
    halo.scale.setScalar((dusk ? 29 : 19) + flare * 9)
    halo.material.opacity = (dusk ? 0.89 : 0.59) + flare * 0.26
  }
}

function rocks(scene) {
  const rng = randomSequence(1452)
  const shape = new THREE.IcosahedronGeometry(0.5, 1)
  const pos = shape.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i)
    const r = 1 + Math.sin(x * 11 + y * 14 + z * 13) * 0.17
    pos.setXYZ(i, x * r, y * r, z * r)
  }
  shape.computeVertexNormals()
  const boulders = batch(scene, 'Granite breakwater', shape)
  const stone = [0x625e57, 0x5e5c55, 0x474747, 0x56595a, 0x959084, 0x80786c]
  for (let i = 0; i < 393; i++) {
    const angle = rng() * 2 * Math.PI
    const r = Math.pow(rng(), 0.63)
    const x = lightX + Math.cos(angle) * r * 32
    const z = lightZ + Math.sin(angle) * r * 19 + Math.cos(angle) * r * 6
    const s = 2.1 + rng() * 5.6
    boulders.add(
      x,
      0.1 - r * 2.7,
      z,
      s * 1.4,
      s * 0.92,
      s,
      stone[Math.floor(rng() * stone.length)],
      rng() * 6,
      rng() * 0.69,
      rng() * 0.7,
    )
  }
  boulders.finish()
}

function marina(scene, boxes) {
  const rand = randomSequence(8263)
  const white = 0xf6f2e7
  // Only the upper run of the hull and the cabin roof are above the waterline.
  const hull = batch(scene, 'Moorings', new THREE.SphereGeometry(0.5, 12, 4, 0, Math.PI * 2, 0, 1.66))
  const sail = new THREE.BufferGeometry()
  sail.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(
      [
        0.03, 0.16, 0, 0.13, 0.16, 0.29, 0.03, 0.16, 0.47, 0.028, 1, 0.04, -0.06, 0.175, -0.45, -0.1, 0.175,
        -0.21, -0.06, 0.175, -0.01, -0.046, 0.84, -0.03,
      ],
      3,
    ),
  )
  sail.setIndex([0, 1, 3, 1, 2, 3, 4, 5, 7, 5, 6, 7])
  sail.computeVertexNormals()
  const sails = batch(scene, 'Regatta', sail, new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }))
  function boat(x, z, length, yaw, underSail) {
    const size = length / 12
    const paint = rand() < 0.51 ? white : 0x263e53
    const y = -2.35
    hull.add(x, y, z, 3.8 * size, 2.65 * size, length, paint, yaw)
    hull.add(x, y + 0.97 * size, z, 3.1 * size, 0.96 * size, length * 0.82, white, yaw)
    boxes.add(x, y + size * 1.53, z, 2.4 * size, size * 0.68, size * 4.06, 0x344653, yaw)
    boxes.add(x, y + size * 1.92, z, 2.51 * size, size * 0.27, size * 4.26, white, yaw)
    const mastHeight = length * (underSail ? 1.32 : 1.11)
    boxes.add(x, y + mastHeight * 0.5, z, 0.12, mastHeight, 0.12, 0xb7bbb9, yaw)
    if (underSail) sails.add(x, y, z, length, mastHeight, length, white, yaw)
  }
  for (const [x, length] of [
    [-740, 110],
    [-530, 65],
    [-365, 112],
    [-310, 98],
    [-255, 89],
    [-200, 75],
    [211, 92],
    [269, 114],
    [329, 95],
    [695, 90],
    [736, 73],
    [1140, 144],
  ]) {
    boxes.add(x, -1.47, -680 - length * 0.5, 5, 0.95, length, 0x9b8064)
    boxes.add(x, -0.86, -686, 4, 0.54, 14, 0xbeb9ac, 0, -0.116)
    for (let i = 13; i < length; i += 9) {
      boxes.add(x, -2, -680 - i, 5.1, 2, 0.61, 0x524e4a)
      for (const sign of [-1, 1]) {
        boxes.add(x + 2.35 * sign, -1.53, -680 - i, 0.48, 3.2, 0.51, 0x664c39)
        if (i > length - 7 || rand() < 0.25) continue
        boxes.add(x + 8.8 * sign, -1.45, -680 - i, 13, 0.83, 0.97, 0xad8d70)
        boat(x + sign * 10, -684.5 - i, 8 + rand() * 5, Math.PI * 0.5, false)
      }
    }
  }
  for (const [x, z, length, yaw] of [
    [-310, -953, 17, 1.17],
    [-119, -842, 15, 0.8],
    [262, -1068, 21, 1.9],
    [412, -875, 14, -0.96],
    [-470, -1300, 24, 1.23],
    [-737, -968, 18, 1.12],
    [965, -1040, 24, 0.87],
    [477, -1420, 18, 2.4],
    [-44, -1252, 18, -1.17],
  ])
    boat(x, z, length, yaw, true)
  hull.finish()
  sails.finish()
}

export function harbour(scene) {
  const boxes = batch(scene, 'Docks and fittings', new THREE.BoxGeometry())
  rocks(scene)
  marina(scene, boxes)
  const lantern = tower(scene, boxes)
  boxes.finish()
  return lantern
}
