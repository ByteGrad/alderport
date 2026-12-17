import original from './register.json' with { type: 'json' }
import revised from './revised.json' with { type: 'json' }

// World coordinates are metres east, metres above ground, metres south.
export const APARTMENT = Object.freeze([-36, 48, 0])
export const BEACON = Object.freeze([72, 30, -900])

function parseBuilding(record, row) {
  const fail = (message) => {
    throw new Error(`Record ${row}: ${message}`)
  }
  if (!record || typeof record !== 'object' || Array.isArray(record)) {
    fail('expected a building object.')
  }

  function text(field) {
    const value = record[field]
    if (typeof value !== 'string' || !value.trim()) fail(`${field} must be a non-empty string.`)
    return value.trim()
  }

  function number(field, { positive = false, integer = false } = {}) {
    let value = record[field]
    // Decimal strings from exports are common. Reject blanks, booleans and unit suffixes.
    if (typeof value === 'string' && /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(value.trim())) {
      value = Number(value)
    }
    if (
      !Number.isFinite(value) ||
      Math.abs(value) > Number.MAX_SAFE_INTEGER ||
      (positive && value <= 0) ||
      (integer && !Number.isInteger(value))
    ) {
      fail(`${field} must be a ${positive ? 'positive ' : ''}${integer ? 'integer' : 'number'}.`)
    }
    return value
  }

  const id = Number.isSafeInteger(record.id) ? String(record.id) : text('id')
  const status = text('status').toLowerCase()
  if (status !== 'built' && status !== 'proposed') fail('status must be Built or Proposed.')
  return {
    id,
    name: text('name'),
    status: status === 'built' ? 'Built' : 'Proposed',
    use: text('use'),
    year: number('year', { positive: true, integer: true }),
    height_m: number('height_m', { positive: true }),
    floors: number('floors', { positive: true, integer: true }),
    east_m: number('east_m'),
    north_m: number('north_m'),
    width_m: number('width_m', { positive: true }),
    depth_m: number('depth_m', { positive: true }),
  }
}

/** Validate a whole import before replacing the active plan. Never mutate the input. */
export function parsePlan(source) {
  let raw = source
  if (typeof raw === 'string') {
    try {
      raw = JSON.parse(raw.trim())
    } catch {
      throw new Error('Invalid JSON. Check the file for missing quotes, commas or brackets.')
    }
  }
  const records = Array.isArray(raw)
    ? raw
    : [raw?.buildings, raw?.records, raw?.data, raw?.results].find(Array.isArray)
  if (!records) throw new Error('Expected an array of building records.')
  if (records.length !== 21) {
    throw new Error(`Expected 21 buildings (18 Built and 3 Proposed). Found ${records.length}.`)
  }
  const ids = new Set()
  const plan = Array.from(records, (record, index) => {
    const building = parseBuilding(record, index + 1)
    if (ids.has(building.id)) throw new Error(`Record ${index + 1}: duplicate id “${building.id}”.`)
    ids.add(building.id)
    return building
  })
  const built = plan.filter((b) => b.status === 'Built').length
  if (built !== 18) {
    throw new Error(
      `Expected 18 Built and 3 Proposed. Found ${built} Built and ${plan.length - built} Proposed.`,
    )
  }
  return plan
}

export const originalPlan = parsePlan(original)
export const revisedPlan = parsePlan(revised)

export function buildingsFor(plan, includeProposals, year = Infinity) {
  return plan.filter((b) => b.year <= year && (includeProposals || b.status === 'Built'))
}

// Clip the finite segment origin + t * delta to the building's three axis slabs.
// Each record describes a solid rectangular envelope centred on (east, -north).
function intersectBuilding(building, origin, delta, distance) {
  const { east_m: x, north_m: north, width_m, depth_m, height_m } = building
  const min = [x - width_m / 2, 0, -north - depth_m / 2]
  const max = [x + width_m / 2, height_m, -north + depth_m / 2]
  let entryT = 0
  let exitT = 1
  for (let axis = 0; axis < 3; axis++) {
    if (delta[axis] === 0) {
      if (origin[axis] < min[axis] || origin[axis] > max[axis]) return null
      continue
    }
    const a = (min[axis] - origin[axis]) / delta[axis]
    const b = (max[axis] - origin[axis]) / delta[axis]
    entryT = Math.max(entryT, Math.min(a, b))
    exitT = Math.min(exitT, Math.max(a, b))
    // Allow round-off when the segment grazes a corner or roof.
    if (entryT > exitT + 1e-12) return null
  }
  // A camera on the outer face looking away has no wall in front of it.
  if (exitT <= 0) return null
  entryT = Math.min(entryT, exitT)
  const at = (t) => origin.map((coord, axis) => coord + t * delta[axis])
  return {
    building,
    entryT,
    exitT,
    entry: at(entryT),
    exit: at(exitT),
    distance: entryT * distance,
  }
}

/** Intersections are ordered from the terrace toward the beacon. All distances in metres. */
export function analyzeSightline(buildings, origin = APARTMENT, target = BEACON) {
  const delta = target.map((coord, axis) => coord - origin[axis])
  const distance = Math.hypot(...delta)
  const hits = buildings
    .map((building) => intersectBuilding(building, origin, delta, distance))
    .filter(Boolean)
    .sort((a, b) => a.entryT - b.entryT)
  return { visible: hits.length === 0, hits, distance }
}
