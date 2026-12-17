import * as T from 'three'
import { APARTMENT, BEACON } from './data/index.js'
import { icon } from './icons.js'

const $ = (id) => document.getElementById(id)
const origin = new T.Vector3(...APARTMENT),
  beacon = new T.Vector3(...BEACON)
const entry = new T.Vector3(),
  tracked = new T.Vector3()
const a = new T.Vector3(),
  b = new T.Vector3(),
  p = new T.Vector3()
const seen = (point) =>
  point.z >= -1 && point.z <= 1 && Math.abs(point.x) < 1.02 && Math.abs(point.y) < 1.04
const px = (point) => ((point.x + 1) * innerWidth) / 2
const py = (point) => ((1 - point.y) * innerHeight) / 2
function place(el, point, enabled = true) {
  el.hidden = !enabled || !seen(point)
  if (el.hidden) return
  const x = px(point),
    y = py(point)
  el.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0)'
  if (el.firstElementChild.className === 'tag') {
    const left = Math.max(0, 69 - x),
      right = Math.min(0, innerWidth - x - 69)
    el.firstElementChild.style.marginLeft = left + right + 'px'
  }
}
function line(id, x, y, show) {
  const el = $(id)
  el.style.display = show ? '' : 'none'
  if (!show) return
  el.setAttribute('x1', px(x))
  el.setAttribute('y1', py(x))
  el.setAttribute('x2', px(y))
  el.setAttribute('y2', py(y))
}
export function createOverlay(rig, select) {
  let first,
    selected,
    dirty = true
  const previous = new T.Matrix4(),
    current = new T.Matrix4()
  $('lineToggle').onchange = () => {
    dirty = true
  }
  window.addEventListener('resize', () => {
    dirty = true
  })
  const camera = rig.camera
  function report({ visible, hits, distance }) {
    dirty = true
    first = hits[0]
    if (first) entry.fromArray(first.entry)
    $('status').classList.toggle('clear', visible)
    $('overlay').classList.toggle('clear', visible)
    $('verdict').querySelector('strong').textContent = visible ? 'Visible' : 'Obstructed'
    $('verdict').querySelector('i').innerHTML = icon(visible ? 'visible' : 'hidden')
    const reason = $('reason')
    reason.disabled = visible
    reason.title = visible ? '' : 'Inspect ' + first.building.name
    reason.innerHTML = '<span></span>' + (visible ? '' : icon('arrow'))
    reason.firstChild.textContent = visible
      ? 'Clear sightline · ' + Math.round(distance) + ' m'
      : first.building.name + ' · ' + Math.round(first.distance) + ' m'
    reason.onclick = () => first && select(first.building)
  }
  function track(building) {
    dirty = true
    selected = building
    if (!selected) return
    tracked.set(selected.east_m, selected.height_m, -selected.north_m)
    $('tracked').firstElementChild.textContent = selected.name
  }
  function update() {
    current.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    if (!dirty && previous.equals(current)) return
    previous.copy(current)
    dirty = false
    const view = camera.matrixWorld.elements
    $('heading').style.transform = 'rotate(' + Math.atan2(view[8], view[10]) + 'rad)'
    const terrace = rig.view === 'terrace'
    const enabled = $('lineToggle').checked
    a.copy(origin).project(camera)
    b.copy(beacon).project(camera)
    p.copy(entry).project(camera)
    const aerial = enabled && !terrace && a.z < 1 && b.z < 1 && a.z > -1 && b.z > -1
    line('lineShadow', a, b, aerial)
    line('ahead', a, first ? p : b, aerial)
    line('behind', p, b, aerial && !!first)
    place($('origin'), a, enabled && !terrace)
    place($('destination'), b, enabled && (!terrace || !first))
    place($('impact'), p, enabled && !!first)
    if (selected && !terrace) {
      place(
        $('tracked'),
        p.copy(tracked).project(camera),
        !enabled || Math.abs(px(a) - px(p)) > 95 || Math.abs(py(a) - py(p)) > 50,
      )
    } else $('tracked').hidden = true
  }
  return { report, track, update }
}
