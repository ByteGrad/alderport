import test from 'node:test'
import assert from 'node:assert/strict'
import register from '../src/data/register.json' with { type: 'json' }
import { originalPlan, buildingsFor, analyzeSightline } from '../src/data/index.js'

test('original plan is the register with all eleven fields and original signed measurements', () => {
  assert.deepEqual(originalPlan, register)
  assert.deepEqual(
    originalPlan.find((b) => b.id === 'AP-20'),
    {
      id: 'AP-20',
      name: 'Linden Tower',
      status: 'Proposed',
      use: 'Mixed use',
      year: 2030,
      height_m: 137,
      floors: 37,
      east_m: 29,
      north_m: 400,
      width_m: 42,
      depth_m: 40,
    },
  )
  assert.equal(originalPlan.find((b) => b.id === 'AP-19').east_m, -45)
})

test('the register adds one proposal each year from 2028 to 2030', () => {
  const built = buildingsFor(originalPlan, false)
  assert.equal(built.length, 18)
  assert.equal(analyzeSightline(built).visible, true)
  for (const year of [2028, 2029, 2030]) {
    const active = buildingsFor(originalPlan, true, year)
    assert.equal(active.length, 18 + year - 2027)
    assert.equal(analyzeSightline(active).visible, year < 2030)
  }
  assert.deepEqual(
    analyzeSightline(originalPlan).hits.map((h) => h.building.id),
    ['AP-20'],
  )
})
