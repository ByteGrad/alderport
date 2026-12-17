import * as THREE from 'three'
import { glazing } from './materials.js'

// Top surfaces catch the sky. A slight gradient along vertical faces keeps
// projecting sills and parapets legible at the scale of a city block.
function shadedBox() {
  const box = new THREE.BoxGeometry()
  const { position, normal } = box.attributes
  const colors = []
  for (let i = 0; i < position.count; i++) {
    const k = normal.getY(i) < 0 ? 0.53 : position.getY(i) < 0 ? 0.76 : 1
    colors.push(k, k, k)
  }
  box.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  return box
}

const linear = new THREE.Color()

// A separate instance batch per material and building enables native Three.js
// picking, frustum culling and removal at the building level.
export class Batch {
  matrices = []
  colors = []
  rooms = []

  constructor(material) {
    this.material = material
  }

  box(x, y, z, width, height, depth, color, gain = 1) {
    this.matrices.push(width, 0, 0, 0, 0, height, 0, 0, 0, 0, depth, 0, x, y, z, 1)
    this.tint(color, gain)
  }

  pane(x, y, z, width, height, nx, nz, color, gain, blind, lamp) {
    // Orient the unit pane along the wall tangent, with its normal facing out.
    this.matrices.push(width * nz, 0, -width * nx, 0, 0, height, 0, 0, nx, 0, nz, 0, x, y, z, 1)
    this.tint(color, gain)
    this.rooms.push(blind, lamp)
  }

  tint(color, gain) {
    linear.setHex(color).multiplyScalar(gain)
    this.colors.push(linear.r, linear.g, linear.b)
  }

  attach(group, name) {
    if (!this.colors.length) return
    const geometry = this.material === glazing ? new THREE.PlaneGeometry() : shadedBox()
    if (this.rooms.length) {
      geometry.setAttribute('room', new THREE.InstancedBufferAttribute(new Float32Array(this.rooms), 2))
    }
    const mesh = new THREE.InstancedMesh(geometry, this.material, this.colors.length / 3)
    mesh.instanceMatrix.array.set(this.matrices)
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(this.colors), 3)
    mesh.name = name
    mesh.castShadow = true
    mesh.receiveShadow = true
    mesh.userData.building = group.userData.building
    mesh.computeBoundingBox()
    mesh.computeBoundingSphere()
    group.add(mesh)
  }
}
