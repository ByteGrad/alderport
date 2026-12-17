import * as THREE from 'three'
import { Batch } from './batch.js'
import { stone, alloy, glazing } from './materials.js'
export { setBuildingDusk } from './materials.js'

// Geometry is repeatable across imports and planning options. The same building
// keeps its detailing even when moved or resized.
function randomFor(id) {
  let state = 0x811c9dc5
  for (const char of String(id)) state = Math.imul(state ^ char.charCodeAt(0), 0x01000193)
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0
    return state / 4294967296
  }
}

// Bay pitch, depth of reveal, fraction occupied by the spandrel, palette.
function design(building, random) {
  const residential = /residential|apartment|housing/i.test(building.use)
  const office = /office|commercial/i.test(building.use)
  if (building.status === 'Proposed') {
    if (residential) {
      return {
        type: 'loggia',
        pitch: 2.45,
        recess: 1.38,
        band: 0.18,
        wall: 0xe09360,
        trim: 0xffb378,
        frame: 0x77412e,
        glass: 0x486573,
      }
    }
    if (office) {
      return {
        type: 'grid',
        pitch: 1.83,
        recess: 0.87,
        band: 0.2,
        wall: 0xd68353,
        trim: 0xf6a366,
        frame: 0x7d4230,
        glass: 0x405e6a,
      }
    }
    return {
      type: 'fluted',
      pitch: 2.01,
      recess: 0.96,
      band: 0.16,
      wall: 0xd17744,
      trim: 0xffae6d,
      frame: 0x874732,
      glass: 0x375667,
    }
  }
  if (building.year < 1945) {
    return {
      type: 'pier',
      pitch: 3.38,
      recess: 0.54,
      band: 0.34,
      wall: office ? 0xd2c1a7 : random() < 0.5 ? 0x99624d : 0xb47b5d,
      trim: 0xe5d6be,
      frame: 0x363434,
      glass: 0x424e56,
    }
  }
  if (building.year < 1980) {
    return {
      type: 'ribbon',
      pitch: 2.44,
      recess: 0.44,
      band: 0.35,
      wall: random() < 0.5 ? 0xccc6b8 : 0xc3b59f,
      trim: 0xebe4d6,
      frame: 0x484c4e,
      glass: 0x485962,
    }
  }
  if (residential || /hotel/i.test(building.use)) {
    return {
      type: 'balcony',
      pitch: 2.62,
      recess: 1.36,
      band: 0.13,
      wall: random() < 0.5 ? 0xf1ebe1 : 0xd7d4cb,
      trim: 0xf4f3ef,
      frame: 0x586165,
      glass: 0x42616e,
    }
  }
  return {
    type: 'curtain',
    pitch: 1.89,
    recess: 0.38,
    band: 0.15,
    wall: random() < 0.5 ? 0x668496 : 0x5c6e74,
    trim: 0xd6d9d4,
    frame: 0x55646b,
    glass: 0x557886,
  }
}

function sections(style, floors, width, depth) {
  const tiers = [{ start: 0, w: width, d: depth, x: 0, z: 0 }]
  // Setbacks start on complete floors. The lower shaft always occupies the
  // surveyed footprint. Heights include the rooftop services and their screen.
  function inset(at, w, d, x = 0, z = 0) {
    tiers.push({ start: Math.round(floors * at), w: width * w, d: depth * d, x: width * x, z: depth * z })
  }
  if (floors >= 12) {
    if (style.type === 'fluted') {
      inset(0.7, 0.84, 0.93, -0.054, -0.02)
      inset(0.9, 0.68, 0.82, -0.11, -0.045)
    } else if (style.type === 'loggia') {
      inset(0.84, 0.84, 0.84, 0.06, -0.06)
    } else if (style.type === 'balcony') {
      inset(0.87, 0.83, 0.8, 0, -0.05)
    } else if (style.type === 'curtain') {
      inset(0.76, 0.77, 0.97, 0.09)
    }
  } else if (floors >= 6 && style.type === 'pier') {
    inset((floors - 1) / floors, 0.83, 0.81)
  }
  return tiers
}

const sides = [
  [0, 1],
  [1, 0],
  [0, -1],
  [-1, 0],
]

// Perimeter only. A handrail should leave open space between glass and deck.
function ring(batch, x, y, z, w, h, d, thickness, color, gain = 1) {
  for (const sign of [-1, 1]) {
    batch.box(x, y, z + (sign * (d - thickness)) / 2, w, h, thickness, color, gain)
    batch.box(x + (sign * (w - thickness)) / 2, y, z, thickness, h, d - thickness * 2, color, gain)
  }
}

// Coordinates within a tier are measured from a wall centre, with increasing
// u running left to right as seen from outside. All projections stay inside
// the plan dimensions, including the corner columns.
function makeTier(ctx, tier, end, last) {
  const { style, wall, metal, glass, masonry, floorY, random, proposed } = ctx
  const { w, d, x, z, start } = tier
  const { type } = style
  const base = floorY(start)
  const top = floorY(end)
  const mid = (base + top) / 2
  const height = top - base
  const floor = (top - base) / (end - start)
  const balcony = type === 'loggia' || type === 'balcony'
  const recess = Math.min(style.recess, w * 0.09, d * 0.09)
  const vertical = type === 'fluted' || type === 'grid' || type === 'pier'
  const rim = Math.min(floor * 0.11, 0.38)
  const corner = recess * (type === 'fluted' ? 1.65 : 1.22)
  const trim = proposed ? metal : masonry

  // Dark structural core also closes the volume for two-sided shadow maps.
  masonry.box(x, mid, z, w - 2.7 * recess, height - rim, d - 2.7 * recess, 0x293135)
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const inset = balcony ? recess * 0.76 : 0
      const size = corner - inset
      wall.box(
        x + sx * (w / 2 - inset - size / 2),
        mid,
        z + sz * (d / 2 - inset - size / 2),
        size,
        height - rim * 0.55,
        size,
        style.wall,
      )
    }

  for (let i = start; i < end; i++) {
    const y = floorY(i)
    const fh = floorY(i + 1) - y
    const belt =
      i > 0 &&
      ((type === 'grid' && i % 4 === 0) ||
        (type === 'fluted' && i % 12 === 0) ||
        (type === 'loggia' && i % 6 === 0) ||
        (type === 'pier' && i === 1) ||
        (type === 'curtain' && i % 8 === 0))
    const band = fh * (i === 0 ? 0.08 : style.band * (belt ? 1.42 : 1))
    const inset = vertical && !belt ? recess * 0.59 : 0.04
    wall.box(
      x,
      y + band * 0.42 + (i === start ? band * 0.08 : 0),
      z,
      w - inset * 2,
      band,
      d - inset * 2,
      style.wall,
      vertical && !belt ? 0.76 : 1,
    )
    if (belt || type === 'pier' || type === 'ribbon' || type === 'fluted') {
      trim.box(
        x,
        y + band * 0.88,
        z,
        w - inset,
        rim * (belt ? 0.83 : 0.32),
        d - inset,
        belt || type !== 'fluted' ? style.trim : style.wall,
      )
    }
    if (balcony && i > 0) {
      // Solid apron, an open slot, then a fine continuous top rail.
      ring(metal, x, y + fh * 0.22, z, w, fh * 0.16, d, 0.1, type === 'loggia' ? 0x9b5434 : 0x819194, 0.8)
      ring(
        metal,
        x,
        y + fh * 0.36,
        z,
        w - 0.03,
        rim * 0.33,
        d - 0.03,
        0.07,
        type === 'loggia' ? style.trim : style.frame,
      )
    }
  }

  for (const [nx, nz] of sides) {
    const span = (nx ? d : w) - 2 * recess
    const front = (nx ? w : d) / 2
    const count = THREE.MathUtils.clamp(Math.round(span / style.pitch), 2, 32)
    const pitch = span / count

    function strip(batch, u, width, inset, color, gain = 1) {
      const thickness = recess * 1.07 - inset
      const center = front - inset - thickness / 2
      batch.box(
        x + nz * u + nx * center,
        mid,
        z - nx * u + nz * center,
        nx ? thickness : width,
        height - rim * 0.6,
        nx ? width : thickness,
        color,
        gain,
      )
    }

    // Recessed entrance with anodized jambs and a projecting canopy on the
    // public face. Depth is limited by the actual reveal in the survey box.
    if (!start && nz === 1 && end > 1) {
      const lobby = floorY(1)
      const n = Math.min(count - 1, count % 2 === 0 ? 2 : 3)
      const width = n * pitch
      metal.box(
        x,
        lobby * 0.82,
        z + front - recess * 0.55,
        width + 0.5,
        lobby * 0.055,
        recess * 1.1,
        style.trim,
      )
      for (const sign of [-1, 1]) {
        metal.box(
          x + (sign * width) / 2,
          lobby * 0.4,
          z + front - recess * 0.74,
          0.2,
          lobby * 0.8,
          recess * 0.6,
          style.frame,
        )
      }
    }

    for (let j = 1; j < count; j++) {
      const u = pitch * j - span / 2
      if (type === 'fluted') {
        const major = j % 3 === 0
        strip(metal, u, pitch * (major ? 0.39 : 0.21), recess * (major ? 0.04 : 0.28), style.wall)
        strip(metal, u - pitch * (major ? 0.15 : 0.07), pitch * 0.052, 0.005, style.trim)
      } else if (type === 'grid' && j % 2 === 0) {
        strip(metal, u, pitch * 0.44, 0.025, style.wall)
        strip(metal, u + pitch * 0.14, pitch * 0.1, 0.005, style.trim)
      } else if (type === 'pier') {
        strip(masonry, u, pitch * 0.38, 0.05, style.wall)
        strip(metal, u - pitch * 0.5, 0.08, recess * 0.77, style.frame)
      } else if (balcony && j % 3 === 0) {
        strip(wall, u, pitch * (proposed ? 0.4 : 0.22), 0.005, style.wall)
      } else if (type === 'ribbon' && j % 5 === 0) {
        strip(masonry, u, pitch * 0.32, 0.03, style.wall)
      } else {
        strip(metal, u, pitch * (type === 'grid' ? 0.13 : 0.067), recess * 0.68, style.frame)
      }
    }

    for (let i = start; i < end; i++) {
      const y = floorY(i)
      const fh = floorY(i + 1) - y
      const floorTint = 0.86 + random() * 0.28
      const occupancy = i === 0 ? 0.79 : 0.15 + random() * 0.34
      let lit
      for (let j = 0; j < count; j++) {
        const u = (j + 0.5) * pitch - span / 2
        if (!j || random() < 0.6) lit = random() < occupancy
        const pane = front - recess
        glass.pane(
          x + nz * u + nx * pane,
          y + fh / 2,
          z - nx * u + nz * pane,
          pitch,
          fh,
          nx,
          nz,
          style.glass,
          floorTint * (0.72 + 0.57 * random()),
          random(),
          lit ? 0.46 + 0.65 * random() : 0,
        )
      }
    }
  }

  // The roof slab doubles as a terrace deck on setback floors.
  ring(trim, x, top - rim / 2, z, w, rim, d, 0.27, style.trim)
  masonry.box(x, top - rim * 0.55, z, w - 0.54, rim * 0.9, d - 0.54, last ? 0x807e76 : 0xa99984)
  if (!last) {
    ring(wall, x, top + rim * 0.81, z, w, rim * 1.62, d, 0.18, style.wall)
    ring(trim, x, top + rim * 1.73, z, w, rim * 0.22, d, 0.2, style.trim)
  }
}

function makeRoof(ctx, tier, y, h) {
  const { masonry, metal, wall, proposed, style, random } = ctx
  const { w, d, x, z } = tier
  const scale = Math.min(w, d, 25) / 25
  const parapet = Math.min(h * 0.31, 0.75)
  const size = 0.27 * scale
  const edge = proposed ? style.wall : style.trim
  ring(wall, x, y + parapet / 2, z, w, parapet, d, size, edge)

  // A screened mechanical penthouse, with taller bronze blades on new towers.
  const pw = w * (proposed ? 0.69 : 0.24 + random() * 0.23)
  const pd = d * (proposed ? 0.51 : 0.23 + random() * 0.19)
  const px = x + w * (proposed ? -0.075 : (random() - 0.5) * 0.32)
  const pz = z - d * (proposed ? 0.1 : 0.08 + random() * 0.1)
  masonry.box(px, y, pz, pw + 1.5 * scale, h * 0.18, pd + 1.5 * scale, 0x44484a)
  wall.box(px, y + h * 0.46, pz, pw, h * 0.92, pd, proposed ? 0x74422f : 0x9d9a8f)
  ring(wall, px, y + h * 0.95, pz, pw + 0.24 * scale, h * 0.1, pd + 0.24 * scale, size, edge)
  masonry.box(px, y + h * 0.94, pz, pw - 0.3 * scale, h * 0.08, pd - 0.3 * scale, 0x93928b)
  for (const [nx, nz] of sides) {
    const span = nx ? pd : pw
    const n = Math.min(32, Math.ceil(span / (1.14 * scale)))
    for (let j = 0; j < n; j++) {
      const u = ((j + 0.5) * span) / n - span / 2
      metal.box(
        px + (nx * pw) / 2 + nz * u,
        y + h / 2,
        pz + (nz * pd) / 2 - nx * u,
        (nx ? 0.64 : 0.3) * scale,
        h * 0.89,
        (nz ? 0.64 : 0.3) * scale,
        proposed ? style.wall : 0x51585a,
      )
    }
  }
  // Converted industrial buildings retain the original ventilation stacks
  // and a row of clerestory skylights.
  if (style.type === 'pier') {
    for (const sign of [-1, 1]) {
      const sx = x + sign * w * 0.385
      masonry.box(sx, y + h * 0.41, z, size * 5, h * 0.9, size * 9, style.wall)
      masonry.box(sx, y + h * 0.82, z, size * 6, h * 0.1, size * 10, style.trim)
      for (let i = -1; i <= 1; i++) {
        metal.box(sx, y + h * 0.92, z + i * size * 3, size * 2, h * 0.16, size * 2, 0x57403a)
      }
    }
    for (let i = -3; i <= 3; i++) {
      const sx = x + i * w * 0.088
      masonry.box(sx, y + h * 0.07, z + d * 0.27, w * 0.084, h * 0.22, d * 0.21, 0xc3bba9)
      metal.box(sx, y + h * 0.19, z + d * 0.27, w * 0.077, h * 0.04, d * 0.2, 0x54717c)
    }
    return
  }

  // Condenser banks with cooling grilles, sized to fit even on small roofs.
  const units = proposed ? 4 : 2 + Math.floor(random() * 4)
  const unitW = (w * 0.58) / units
  for (let i = 0; i < units; i++) {
    const cx = x + w * 0.05 + unitW * (i - (units - 1) / 2)
    const cz = z + d * 0.29
    masonry.box(cx, y, cz, unitW * 0.97, h * 0.256, d * 0.16, 0x4e5051)
    metal.box(cx, y + h * 0.2, cz, unitW * 0.81, h * 0.3, d * 0.132, 0xbfc4bd)
    metal.box(cx, y + h * 0.36, cz, unitW * 0.7, h * 0.04, d * 0.11, 0x343b3e)
    for (let bar = -2; bar <= 2; bar++) {
      metal.box(cx + bar * unitW * 0.125, y + h * 0.39, cz, unitW * 0.034, h * 0.026, d * 0.11, 0xb4bbb5)
    }
  }
}

export function createBuilding(record) {
  const group = new THREE.Group()
  group.name = record.name
  group.userData.building = record
  group.position.set(record.east_m, 0, -record.north_m)
  const random = randomFor(record.id)
  const style = design(record, random)
  const proposed = record.status === 'Proposed'
  const masonry = new Batch(stone)
  const metal = new Batch(alloy)
  const glass = new Batch(glazing)

  // Keep the detail budget finite for unusually large imported buildings and
  // shrink details uniformly on tiny plots, preserving the outer dimensions.
  const floors = Math.min(200, record.floors)
  const width = Math.max(8, record.width_m)
  const depth = Math.max(8, record.depth_m)
  const height = record.height_m
  group.scale.set(record.width_m / width, 1, record.depth_m / depth)
  const roof = Math.min(height * 0.18, (height / floors) * (proposed ? 1.36 : 0.84))
  const storey = (height - roof) / (floors + 0.26)
  const floorY = (i) => (i === 0 ? 0 : (i + 0.26) * storey)
  const wall = proposed || style.type === 'curtain' ? metal : masonry
  const ctx = { style, wall, metal, glass, masonry, floorY, random, proposed }
  const tiers = sections(style, floors, width, depth)
  for (const [i, tier] of tiers.entries()) {
    makeTier(ctx, tier, tiers[i + 1]?.start ?? floors, i === tiers.length - 1)
  }
  makeRoof(ctx, tiers.at(-1), floorY(floors), roof)

  masonry.attach(group, 'Structure and masonry')
  metal.attach(group, proposed ? 'Copper cladding and trim' : 'Metalwork and fittings')
  glass.attach(group, 'Window bays')
  return group
}

export function disposeBuilding(group) {
  group.removeFromParent()
  for (const mesh of group.children) {
    mesh.geometry.dispose()
    mesh.dispose()
  }
}
