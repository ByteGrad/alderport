// Procedural city blocks around the measured parcels. The surrounding buildings are
// deliberately low in the observation corridor and never participate in the study.
import * as T from 'three'

function randomSource(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

// A repeating window atlas. The alpha channel encodes interior light for dusk.
function facade(kind) {
  const rand = randomSource(kind + 41)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  const g = canvas.getContext('2d')
  const rect = (x, y, w, h, c) => {
    g.fillStyle = c
    g.fillRect(x, y, w, h)
  }
  rect(0, 0, 512, 512, '#fff')
  const [ww, wh] = [
    [38, 39],
    [54, 41],
    [32, 45],
    [60, 51],
    [44, 34],
    [27, 39],
  ][kind]
  for (let i = 0; i < 8; i++)
    for (let j = 0; j < 8; j++) {
      const x = i * 64 + (64 - ww) / 2,
        y = j * 64 + (64 - wh) / 2
      if (kind === 2 || kind === 5) {
        for (let b = 0; b < 16; b++)
          for (let a = 0; a < 5; a++)
            rect(
              i * 64 + a * 14 - (b % 2) * 7,
              j * 64 + b * 4,
              13.7,
              3.8,
              'rgba(48,33,23,' + rand() * 0.16 + ')',
            )
      }
      if (kind !== 5) rect(i * 64, j * 64, 64, 3, kind === 4 ? '#8f9193' : '#d0ced0')
      if (kind === 4) rect(i * 64, j * 64 + 3, 64, 9, '#a8a7a5')
      rect(x - 2, y - 2, ww + 4, wh + 5, '#c7c4c0')
      // Neutral blue interiors are masked against the wall tint by the shader.
      rect(x, y, ww, wh, '#202938')
      const glass = g.createLinearGradient(0, y, 0, y + wh)
      const v = 50 + Math.floor(rand() * 52)
      glass.addColorStop(0, 'rgb(' + (v - 15) + ',' + (v + 9) + ',' + (v + 19) + ')')
      glass.addColorStop(1, 'rgb(' + (v - 23) + ',' + (v - 6) + ',' + (v + 8) + ')')
      rect(x + 1, y + 1, ww - 2, wh - 2, glass)
      const lit = rand() < 0.36
      if (rand() < 0.48) rect(x + 2, y + 2, ww - 4, 2 + rand() * wh * 0.72, 'rgba(194,204,217,.32)')
      if (rand() < 0.45)
        rect(x + 2 + rand() * (ww - 8), y + 2, 3 + rand() * 5, wh - 4, 'rgba(181,196,211,.26)')
      if (lit) {
        g.globalCompositeOperation = 'destination-out'
        rect(x + 2, y + 2, ww - 4, wh - 4, 'rgba(0,0,0,' + (0.22 + rand() * 0.48) + ')')
        g.globalCompositeOperation = 'source-over'
      }
      rect(x, y, ww, 4, 'rgba(6,16,24,.34)')
      rect(x, y, 3, wh, 'rgba(6,16,24,.26)')
      const n = kind === 5 ? 1 : kind === 3 ? 4 : kind === 1 ? 3 : 2
      for (let k = 1; k < n; k++) rect(x + (k * ww) / n, y, kind === 2 ? 2 : 1, wh, '#343c42')
      if (kind !== 0 && kind !== 4) rect(x, y + wh * 0.27, ww, 1, '#363e45')
      if (kind !== 3) {
        rect(x - 3, y + wh, ww + 6, 3, '#efeded')
        rect(x - 2, y + wh + 3, ww + 5, 3, 'rgba(43,40,48,.25)')
      }
    }
  const map = new T.CanvasTexture(canvas)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.anisotropy = 4
  map.colorSpace = T.SRGBColorSpace
  return map
}

const mix = { value: 0 }
function wallMaterial(index) {
  const mat = new T.MeshLambertMaterial({ map: facade(index), vertexColors: true })
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.twilight = mix
    shader.fragmentShader =
      'uniform float twilight;\n' +
      shader.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
        vec4 texel = texture2D(map, vMapUv);
        float glass = 1. - smoothstep(.16, .6, texel.r);
        diffuseColor.rgb *= texel.rgb;
      `,
        )
        .replace(
          '#include <color_fragment>',
          `
        diffuseColor.rgb *= mix(vColor.rgb, vec3(.91,.97,1.),glass);
        totalEmissiveRadiance += (1. - texel.a) * twilight * vec3(2.2,1.12,.42);
      `,
        )
  }
  return mat
}

function batch() {
  const pos = [],
    uvs = [],
    indices = [],
    colors = []
  function face(a, b, c, d, color, u = 1, v = 1, ao = 1) {
    const start = pos.length / 3
    indices.push(start, start + 1, start + 2, start + 2, start + 3, start)
    pos.push(...a, ...b, ...c, ...d)
    uvs.push(0, 0, u, 0, u, v, 0, v)
    for (let i = 0; i < 4; i++) {
      const o = i > 1 ? 1 : ao
      colors.push(color.r * o, color.g * o, color.b * o)
    }
  }
  function box(x, z, w, d, b, h, color, u = 0, v = 0) {
    const l = x - w / 2,
      r = x + w / 2,
      f = z + d / 2,
      k = z - d / 2,
      t = b + h
    const a = [l, b, f],
      m = [r, b, f],
      c = [r, b, k],
      e = [l, b, k],
      A = [l, t, f],
      M = [r, t, f],
      C = [r, t, k],
      E = [l, t, k]
    const tint = new T.Color(color)
    const count = (n) => Math.max(1, Math.round(n / u)) / 8
    const W = u ? count(w) : 1,
      D = u ? count(d) : 1,
      ao = u ? 0.55 : 0.78
    face(a, m, M, A, tint, W, v / 8, ao)
    face(m, c, C, M, tint, D, v / 8, ao)
    face(c, e, E, C, tint, W, v / 8, ao)
    face(e, a, A, E, tint, D, v / 8, ao)
    if (!u) face(A, M, C, E, tint)
  }
  function mesh(mat) {
    const geo = new T.BufferGeometry()
    geo.setIndex(indices)
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    geo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2))
    geo.computeVertexNormals()
    const m = new T.Mesh(geo, mat)
    m.castShadow = m.receiveShadow = true
    return m
  }
  return { face, box, mesh }
}

const facadeMats = [],
  slab = new T.MeshLambertMaterial({ vertexColors: true })
export function setContextDusk(dusk) {
  mix.value = +dusk
}

export function cityBlocks(records) {
  const rand = randomSource(43321)
  const choose = (a) => a[Math.floor(rand() * a.length)]
  const walls = Array.from({ length: 6 }, batch),
    solids = batch()
  const roofs = [0x96928a, 0xb3aea2, 0x697077, 0x858581, 0xcac5ba, 0x9f9e99]
  const stone = [0xd0c7b9, 0xc9cbc5, 0xf5ebd6, 0xc2b5a4, 0xe9ddd0, 0xdededd, 0x9a9289]
  const brick = [0x955e4b, 0xb08269, 0xb77a58, 0xbcb2a6, 0x805a46, 0xca9878]
  const metal = [0x76848c, 0x546774, 0xc4c6bf, 0x89857e, 0x567078]
  const occupied = new Map(),
    plots = []
  for (const r of records) {
    const D = r.depth_m / 2 + 4,
      W = r.width_m / 2 + 4,
      X = r.east_m,
      N = r.north_m
    for (
      let i = Math.max(-15, Math.round((X - W) / 100));
      i <= Math.min(15, Math.round((X + W) / 100));
      i++
    )
      for (
        let j = Math.max(-11, Math.round((N - D) / 100));
        j <= Math.min(6, Math.round((N + D) / 100));
        j++
      ) {
        const key = i + ',' + j
        if (!occupied.has(key)) occupied.set(key, [])
        occupied.get(key).push({ X, N, W, D })
      }
  }
  function structure(x, z, w, d, floors, near) {
    if (near && Math.abs(x) < 462 && z < 254) plots.push([x, z, w, d])
    const kind = choose([0, 1, 2, 2, 3, 4, 0, 5])
    const color = choose(kind === 2 || kind === 5 ? brick : kind === 3 ? metal : stone)
    const h = floors * (3.08 + rand() * 0.45)
    const roof = choose(roofs)
    walls[kind].box(x, z, w, d, 0, h, color, kind === 5 ? 2.45 : 3.26, floors)
    solids.box(x, z, w + 0.45, d + 0.45, h, 0.46, color)
    solids.box(x, z, w - 0.55, d - 0.55, h + 0.46, 0.055, roof)
    if (!near) return
    const box = solids.box
    box(x, z, w + 0.25, d + 0.25, 0, 0.8, 0x817e78)
    if (kind === 0 || kind === 4 || kind === 2) {
      box(x, z, w + 0.4, d + 0.4, 3.3, 0.28, 0xdbd6c6)
      box(x, z, w + 0.24, d + 0.24, h - 0.82, 0.4, color)
    }
    if (kind === 4) {
      for (let i = 1; i < floors; i++) {
        box(x, z, w + 1, d + 1, (i * h) / floors - 0.15, 0.27, 0xd2cfc0)
      }
    }
    const ex = x + (rand() - 0.5) * w * 0.55,
      ez = z + (rand() - 0.5) * d * 0.55
    box(ex, ez, 6, 5, h + 0.5, 1.8, color)
    box(ex, ez, 6.45, 5.45, h + 2.3, 0.27, 0xa7a49b)
    const dx = x - w * 0.3,
      dz = z + d * 0.19
    for (let i = 0; i < Math.floor(w / 9); i++) {
      box(dx + i * 3, dz, 2.1, 3, h + 0.5, 0.9, 0xbdc0bc)
      box(dx + i * 3, dz, 1.6, 2.4, h + 1.4, 0.15, 0x4a5357)
    }
    if (rand() > 0.5) {
      box(x, z - d * 0.32, w * 0.6, 1.1, h + 0.5, 0.55, 0xd6d2c9)
      box(x + w * 0.32, z - d * 0.27, 1.4, 1.4, h + 0.5, 2.1, 0x747478)
    }
  }
  for (let i = -15; i <= 15; i++)
    for (let j = -11; j <= 6; j++) {
      const x = i * 100,
        n = j * 100
      const near = Math.abs(i) < 6 && j > -4
      const reserved = occupied.get(i + ',' + j)
      if (rand() < (near ? 0.055 : 0.09) && !reserved) continue
      const density = Math.pow(rand(), 3)
      const farTowers = Math.abs(i) > 4 && Math.abs(i) < 13 && rand() < 0.18
      const splitX = rand() < 0.76 || reserved,
        splitN = rand() < 0.75 || reserved
      const width = splitX ? 36 : 72,
        depth = splitN ? 36 : 72
      for (const cx of splitX ? [-19, 19] : [0])
        for (const cn of splitN ? [-19, 19] : [0]) {
          if (rand() < 0.18) continue
          const w = width * (0.63 + 0.31 * rand()),
            d = depth * (0.59 + 0.35 * rand())
          const X = x + cx + (width - w) * (rand() - 0.5),
            N = n + cn + (depth - d) * (rand() - 0.5)
          const floors = 2 + Math.floor(rand() * 4 + density * 2 + (farTowers ? rand() * 24 : 0))
          if (reserved?.some((p) => Math.abs(X - p.X) < w / 2 + p.W && Math.abs(N - p.N) < d / 2 + p.D))
            continue
          if (Math.abs(X + 36) < w / 2 + 8 && Math.abs(N) < d / 2 + 9) continue
          structure(X, -N, w, d, floors, near)
        }
    }
  const group = new T.Group()
  group.name = 'City context'
  group.userData.plots = plots
  walls.forEach((g, i) => group.add(g.mesh((facadeMats[i] ??= wallMaterial(i)))))
  group.add(solids.mesh(slab))
  return group
}
