import * as T from 'three'
import { APARTMENT } from './data/index.js'

// A small glazed balcony. The viewer's eye is 1.65 m above its deck.
export function makeTerrace() {
  const group = new T.Group()
  group.name = 'Viewing terrace'
  group.position.set(...APARTMENT)
  const cube = new T.BoxGeometry()
  const cap = new T.MeshStandardMaterial({ color: 0x524d46, roughness: 0.27, metalness: 0.73 })
  const concrete = new T.MeshStandardMaterial({ color: 0xc9c6bd })
  const glazing = new T.MeshStandardMaterial({
    color: 0x88afba,
    metalness: 0.5,
    roughness: 0.09,
    transparent: true,
    opacity: 0.18,
    depthWrite: false,
  })
  const edge = new T.MeshStandardMaterial({ color: 0x4c6c70, metalness: 0.26, roughness: 0.23 })
  function box(x, y, z, w, h, d, m) {
    const part = new T.Mesh(cube, m)
    part.position.set(x, y, z)
    part.scale.set(w, h, d)
    part.receiveShadow = true
    group.add(part)
  }
  box(0, -1.8, -1.25, 10, 0.3, 5.5, concrete)
  box(0, -1.61, -3.95, 10, 0.16, 0.1, cap)
  box(0, -0.52, -3.95, 10, 0.034, 0.057, cap)
  for (let i = 0; i < 5; i++) {
    box(i * 2 - 4, -1.07, -3.95, 1.99, 1.08, 0.015, glazing)
    box(i * 2 - 5, -1.07, -3.95, 0.01, 1.08, 0.017, edge)
  }
  for (const s of [-1, 1]) {
    box(s * 4.97, -1.08, -1.24, 0.04, 1.07, 5.5, glazing)
    box(s * 4.97, -0.52, -1.24, 0.08, 0.048, 5.5, cap)
  }

  // Tufts of ornamental grasses frame the view when looking along the balcony.
  let seed = 1057
  const rand = () => (seed = Math.imul(seed, 48271) >>> 0) / 4294967296
  const pos = [],
    colors = []
  for (const [x, z] of [
    [-1.04, -3.18],
    [1.97, -3.28],
  ]) {
    box(x, -1.23, z, 0.67, 0.84, 0.69, cap)
    for (let i = 0; i < 900; i++) {
      const bend = rand() * Math.PI * 2,
        x1 = Math.sin(bend),
        z1 = Math.cos(bend)
      const length = 0.41 + rand() ** 2 * 0.87,
        reach = 0.1 + rand() * 0.45
      const color = new T.Color().setHSL(0.16 + rand() * 0.09, 0.24 + rand() * 0.24, 0.13 + rand() * 0.23)
      const x0 = x + (rand() - 0.5) * 0.51,
        z0 = z + (rand() - 0.5) * 0.52
      function blade(t, side) {
        const w = 0.009 * side * (1 - t * t)
        const r = reach * t * t
        pos.push(x0 + r * x1 + w * z1, -0.815 + length * t - 0.28 * t * t * t, z0 + r * z1 - w * x1)
        colors.push(color.r * (0.4 + t), color.g * (0.4 + t), color.b * (0.4 + t))
      }
      for (let j = 0; j < 4; j++) {
        const a = j / 4,
          b = (j + 1) / 4
        blade(a, -1)
        blade(a, 1)
        blade(b, 1)
        blade(a, -1)
        blade(b, 1)
        blade(b, -1)
      }
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.computeVertexNormals()
  group.add(new T.Mesh(geo, new T.MeshLambertMaterial({ side: T.DoubleSide, vertexColors: true })))
  return group
}
