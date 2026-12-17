import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  APARTMENT,
  BEACON,
  analyzeSightline,
  buildingsFor,
  parsePlan,
  revisedPlan,
} from '../src/data/index.js'

import sample from './original-sample.json' with { type: 'json' }
const originalPlan = parsePlan(sample)

function withFirstRow(changes) {
  return [{ ...originalPlan[0], ...changes }, ...originalPlan.slice(1)]
}

test('both sample plans contain the same 18 existing buildings and 3 proposals', () => {
  for (const plan of [originalPlan, revisedPlan]) {
    assert.equal(plan.length, 21)
    assert.equal(new Set(plan.map((b) => b.id)).size, 21)
    assert.equal(buildingsFor(plan, false).length, 18)
    assert.equal(plan.filter((b) => b.status === 'Proposed').length, 3)
  }
  assert.deepEqual(buildingsFor(originalPlan, false), buildingsFor(revisedPlan, false))
})

test('plain JSON and common wrappers support numeric strings, IDs and whitespace', () => {
  const rows = withFirstRow({
    id: 17,
    name: ' Alder House ',
    status: ' built ',
    floors: '15',
    year: '2008',
    height_m: '49.0',
    east_m: ' -26 ',
    north_m: '-16',
    width_m: '42',
    depth_m: '30',
  })
  for (const source of [rows, { records: rows }, { buildings: rows }, { data: rows }, { results: rows }]) {
    const plan = parsePlan('\uFEFF' + JSON.stringify(source))
    assert.deepEqual(plan[0], { ...originalPlan[0], id: '17' })
  }
  assert.equal(rows[0].floors, '15')
})

test('malformed files, partial plans and incorrect status counts fail clearly', () => {
  assert.throws(() => parsePlan('['), /Invalid JSON/)
  assert.throws(() => parsePlan({ records: null }), /array/)
  assert.throws(() => parsePlan(originalPlan.slice(1)), /21 buildings/)
  assert.throws(() => parsePlan(withFirstRow({ status: 'Proposed' })), /18 Built and 3 Proposed/)
})

test('all fields are required and errors identify the affected record and field', () => {
  for (const key of Object.keys(originalPlan[0])) {
    const records = withFirstRow({ [key]: undefined })
    assert.throws(() => parsePlan(records), new RegExp(`Record 1: ${key}`))
  }
  for (const [field, value] of [
    ['id', ' '],
    ['status', 'Planned'],
    ['use', null],
    ['name', ''],
    ['floors', 0],
    ['floors', 2.5],
    ['year', '2020.5'],
    ['year', 0],
    ['height_m', -1],
    ['height_m', '9m'],
    ['width_m', 0],
    ['depth_m', false],
    ['east_m', ''],
    ['north_m', Infinity],
    ['north_m', NaN],
  ]) {
    assert.throws(() => parsePlan(withFirstRow({ [field]: value })), new RegExp(`Record 1: ${field}`))
  }
})

test('duplicate IDs are detected after normalization', () => {
  const rows = withFirstRow({ id: 123 })
  rows[1] = { ...rows[1], id: ' 123 ' }
  assert.throws(() => parsePlan(rows), /Record 2: duplicate id/)
})

test('timeline includes buildings in their completion year, with proposals opt-in', () => {
  assert.equal(buildingsFor(originalPlan, true, 1893).length, 0)
  assert.equal(buildingsFor(originalPlan, true, 1894).length, 1)
  assert.equal(buildingsFor(originalPlan, true, 2029).length, 18)
  assert.equal(buildingsFor(originalPlan, true, 2030).length, 21)
  assert.equal(buildingsFor(originalPlan, false, 2030).length, 18)
})

test('the sample terrace sees the beacon except in the original proposal', () => {
  assert.deepEqual(APARTMENT, [-36, 48, 0])
  assert.deepEqual(BEACON, [72, 30, -900])
  assert.equal(analyzeSightline(buildingsFor(originalPlan, false)).visible, true)
  assert.equal(analyzeSightline(buildingsFor(originalPlan, true, 2029)).visible, true)
  assert.equal(analyzeSightline(revisedPlan).visible, true)
  const { visible, hits, distance } = analyzeSightline(originalPlan)
  assert.equal(visible, false)
  assert.equal(hits.length, 1)
  assert.equal(hits[0].building.id, 'tower-a')
  assert.ok(Math.abs(distance - 906.63553868) < 1e-8)
  assert.ok(Math.abs(hits[0].distance - 297.17498212) < 1e-8)
  assert.deepEqual(
    hits[0].entry.map((n) => +n.toFixed(5)),
    [-0.6, 42.1, -295],
  )
  assert.deepEqual(
    hits[0].exit.map((n) => +n.toFixed(5)),
    [4.2, 41.3, -335],
  )
})

// At 300m north the sightline is at x = 0, y = 42. It descends 0.02m per metre north.
const box = { east_m: 0, north_m: 300, height_m: 60, width_m: 30, depth_m: 20 }

test('the beam may enter through the roof after passing above the near wall', () => {
  const { hits } = analyzeSightline([{ ...box, height_m: 42 }])
  assert.deepEqual(hits[0].entry, [0, 42, -300])
  assert.equal(hits[0].exit[2], -310)
  assert.equal(analyzeSightline([{ ...box, height_m: 41.8 }]).visible, false)
  assert.equal(analyzeSightline([{ ...box, height_m: 41.799 }]).visible, true)
})

test('a corner graze blocks and a small lateral shift clears', () => {
  const grazing = { ...box, east_m: 2.2, width_m: 2 }
  assert.equal(analyzeSightline([grazing]).visible, false)
  assert.equal(analyzeSightline([{ ...grazing, east_m: 2.201 }]).visible, true)
})

test('the finite sightline ignores structures behind the apartment or beyond the beacon', () => {
  const behind = { ...box, east_m: -42, north_m: -50 }
  const beyond = { ...box, east_m: 78, north_m: 950 }
  assert.deepEqual(analyzeSightline([behind, beyond]).hits, [])
  assert.equal(analyzeSightline([{ ...beyond, north_m: 910 }]).visible, false)
})

test('the origin alone on an outward-facing wall is clear, entering solid space is blocked', () => {
  const wall = { ...box, east_m: -36, north_m: -10 }
  assert.equal(analyzeSightline([wall]).visible, true)
  assert.equal(analyzeSightline([{ ...wall, north_m: 10 }]).visible, false)
  assert.equal(analyzeSightline([{ ...wall, north_m: 0 }]).hits[0].entryT, 0)
})

test('axis-parallel rays handle boundary contact without a division by zero', () => {
  const testBox = { ...box, east_m: 15, height_m: 10 }
  const visibleFrom = (x) => analyzeSightline([testBox], [x, 10, 0], [x, 10, -400]).visible
  assert.equal(visibleFrom(0), false)
  assert.equal(visibleFrom(-1), true)
})

test('multiple hits are sorted by entry, regardless of record order', () => {
  const farther = { ...box, east_m: 36, north_m: 600 }
  const { hits } = analyzeSightline([farther, box])
  assert.deepEqual(
    hits.map((hit) => hit.building),
    [box, farther],
  )
  assert.ok(hits[0].exitT < hits[1].entryT)
  assert.ok(hits[0].distance < hits[1].distance)
})
