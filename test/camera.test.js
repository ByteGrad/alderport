import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { createCamera } from '../src/camera.js'
import { APARTMENT, BEACON } from '../src/data/index.js'

function setup(width, height, reduceMotion = false) {
  const handlers = {}
  const canvas = {
    addEventListener(key, fn) {
      handlers[key] = fn
    },
  }
  const viewport = { innerWidth: width, innerHeight: height, matchMedia: () => ({ matches: reduceMotion }) }
  const rig = createCamera(canvas, () => {}, viewport)
  return { rig, camera: rig.camera, handlers }
}

test('the initial and reset aerial cameras frame both sightline endpoints', () => {
  for (const [w, h] of [
    [390, 844],
    [768, 1024],
    [1041, 761],
    [1366, 768],
    [1600, 900],
    [1920, 1080],
  ]) {
    const { rig, camera } = setup(w, h)
    const home = camera.position.clone()
    for (const endpoint of [APARTMENT, BEACON]) {
      const p = new Vector3(...endpoint).project(camera)
      assert.ok(Math.abs(p.x) < 0.92 && Math.abs(p.y) < 0.9 && p.z < 1, w + '×' + h)
    }
    rig.zoom(0.6)
    rig.update(performance.now() + 1000, 1)
    assert.ok(camera.position.distanceTo(home) > 1)
    rig.reset()
    rig.update(performance.now() + 3000, 1)
    assert.ok(camera.position.distanceTo(home) < 1e-6)
  }
})

test('the terrace flight lands at the fixed 28-degree view and looks directly at the beacon', () => {
  const { rig, camera } = setup(1440, 900)
  const start = camera.position.clone(),
    eye = new Vector3(...APARTMENT)
  rig.change('terrace')
  rig.update(performance.now() + 980, 1)
  assert.ok(rig.moving)
  assert.ok(camera.position.distanceTo(start) > 1 && camera.position.distanceTo(eye) > 1)
  rig.update(performance.now() + 2200, 1)
  assert.ok(!rig.moving)
  assert.equal(camera.fov, 28)
  assert.ok(camera.position.distanceTo(eye) < 1e-9)
  const target = new Vector3(...BEACON).project(camera)
  assert.ok(Math.abs(target.x) + Math.abs(target.y) < 1e-8)
  rig.change('aerial')
  rig.update(performance.now() + 2200, 1)
  assert.ok(camera.position.distanceTo(start) < 1e-6)
})

test('turning and magnifying the terrace view never move the observer', () => {
  const { rig, camera, handlers } = setup(1280, 720, true)
  rig.change('terrace')
  rig.update(performance.now() + 10, 1)
  const pose = camera.quaternion.clone()
  handlers.keydown({ key: 'ArrowRight', preventDefault() {} })
  rig.zoom(0.5)
  rig.update(performance.now() + 20, 1)
  assert.ok(!pose.equals(camera.quaternion))
  assert.ok(camera.fov < 28)
  assert.deepEqual(camera.position.toArray(), APARTMENT)
  rig.reset()
  rig.update(performance.now() + 20, 1)
  assert.equal(camera.fov, 28)
})
