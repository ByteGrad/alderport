import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Box3, Vector3, Raycaster } from 'three'
import { APARTMENT, BEACON, originalPlan, revisedPlan, analyzeSightline } from '../data/index.js'
import { createBuilding, disposeBuilding } from './index.js'

test('all generated buildings fit their records and are independently selectable', () => {
  for (const record of [...originalPlan, ...revisedPlan]) {
    const { width_m, height_m, depth_m, north_m, east_m } = record
    const building = createBuilding(record)
    const box = new Box3().setFromObject(building)
    const min = new Vector3(east_m - width_m / 2, 0, -north_m - depth_m / 2)
    const max = new Vector3(east_m + width_m / 2, height_m, -north_m + depth_m / 2)
    assert.ok(box.min.distanceTo(min) < 1e-4, record.name)
    assert.ok(box.max.distanceTo(max) < 1e-4, record.name)
    const ray = new Raycaster(new Vector3(east_m, height_m + 10, -north_m), new Vector3(0, -1, 0))
    assert.equal(ray.intersectObject(building)[0].object.userData.building, record)
    disposeBuilding(building)
  }
})

test('sample mesh occlusion agrees with the envelope analysis in all three views', () => {
  const eye = new Vector3(...APARTMENT)
  const beacon = new Vector3(...BEACON)
  const ray = new Raycaster(eye, beacon.clone().sub(eye).normalize(), 0, eye.distanceTo(beacon))
  const existing = originalPlan.filter((record) => record.status === 'Built')
  for (const plan of [existing, originalPlan, revisedPlan]) {
    const groups = plan.map(createBuilding)
    for (const group of groups) group.updateMatrixWorld()
    const hits = ray.intersectObjects(groups)
    const blockers = [...new Set(hits.map((hit) => hit.object.userData.building.id))]
    assert.deepEqual(
      blockers,
      analyzeSightline(plan).hits.map((hit) => hit.building.id),
    )
    groups.forEach(disposeBuilding)
  }
})
