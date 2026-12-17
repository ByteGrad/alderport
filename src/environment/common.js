import * as THREE from 'three'

// Seeded layout keeps the waterfront stable when plans change or a page is refreshed.
export function randomSequence(seed) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
}

export function paint(size, painter) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  painter(canvas.getContext('2d'), size)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

export function haloMap() {
  return paint(128, (ctx) => {
    const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
    for (const [stop, a] of [
      [0, 1],
      [0.08, 0.83],
      [0.18, 0.46],
      [0.33, 0.18],
      [0.65, 0.05],
      [1, 0],
    ]) {
      grad.addColorStop(stop, 'rgba(255,255,255,' + a + ')')
    }
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, 128, 128)
  })
}

// A single instanced draw per primitive, including variations in paint and rotation.
export function batch(scene, name, geometry, material = new THREE.MeshLambertMaterial(), shadows = true) {
  const transform = new THREE.Object3D()
  const matrices = [],
    colors = []
  function add(x, y, z, width, height, depth, color, yaw = 0, pitch = 0, roll = 0) {
    transform.position.set(x, y, z)
    transform.scale.set(width, height, depth)
    transform.rotation.set(pitch, yaw, roll, 'YXZ')
    transform.updateMatrix()
    matrices.push(transform.matrix.clone())
    colors.push(new THREE.Color(color))
  }
  function finish() {
    const result = new THREE.InstancedMesh(geometry, material, matrices.length)
    result.name = name
    for (let i = 0; i < matrices.length; i++) {
      result.setMatrixAt(i, matrices[i])
      result.setColorAt(i, colors[i])
    }
    result.castShadow = result.receiveShadow = shadows
    scene.add(result)
    return result
  }
  return { add, finish }
}
