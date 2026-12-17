import * as T from 'three'
import { createBuilding, setBuildingDusk, disposeBuilding } from './architecture/index.js'
import { createEnvironment } from './environment/index.js'
import { buildingsFor, analyzeSightline } from './data/index.js'
import { cityBlocks, setContextDusk } from './context.js'
import { landscape } from './landscape.js'
import { makeTerrace } from './terrace.js'
import { createCamera } from './camera.js'
import { createOverlay } from './overlay.js'
import { createPlans } from './plans.js'
import { setIcons, icon } from './icons.js'

const $ = (id) => document.getElementById(id)
const canvas = $('city')
setIcons()
function init() {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  const scene = new T.Scene()
  const rig = createCamera(canvas, pick)
  const { camera } = rig
  const environment = createEnvironment(scene, renderer)
  const terrace = makeTerrace()
  const gardens = landscape(scene)
  scene.add(terrace)
  // The viewing apartment is outside the public tower register. Keep it
  // as context only, separate from the 21 records and their sightline test.
  const apartment = createBuilding({
    id: 'home',
    name: 'Alder House',
    status: 'Built',
    use: 'Residential',
    east_m: -26,
    north_m: -16,
    height_m: 49,
    width_m: 42,
    depth_m: 30,
    floors: 15,
    year: 2008,
  })
  scene.add(apartment)
  const overlay = createOverlay(rig, select)
  const plans = createPlans((mode) => {
    rebuildContext()
    switchPlan(mode)
  })
  const groups = new Map()
  const raycaster = new T.Raycaster()
  const pointer = new T.Vector2()
  const selectionBox = new T.Box3()
  const outline = new T.Box3Helper(selectionBox, 0xffeee0)
  outline.material.toneMapped = false
  outline.visible = false
  scene.add(outline)
  let context, plan, mode, active, selected, report, year
  let boxes = [],
    hasTerrace = false
  const slider = $('slider')

  function size() {
    const w = window.innerWidth,
      h = window.innerHeight
    const scale = Math.min(devicePixelRatio, 2, Math.sqrt(3600000 / (w * h)))
    renderer.setPixelRatio(scale)
    renderer.setSize(w, h, false)
    rig.resize(w, h)
  }
  window.addEventListener('resize', size)
  size()

  function press(id, key, value) {
    for (const button of $(id).children)
      button.setAttribute('aria-pressed', String(button.dataset[key] === value))
  }
  function changeView(next) {
    rig.change(next)
    press('views', 'view', next)
    $('compass').title = next === 'terrace' ? 'Look toward lighthouse' : 'Face north'
    $('compass').setAttribute('aria-label', $('compass').title)
    select(null)
  }
  for (const button of $('views').children) button.onclick = () => changeView(button.dataset.view)
  for (const button of $('lighting').children)
    button.onclick = () => {
      const time = button.dataset.time
      const dusk = time === 'dusk'
      press('lighting', 'time', time)
      environment.setDusk(dusk)
      setBuildingDusk(dusk)
      setContextDusk(dusk)
      renderer.shadowMap.needsUpdate = true
    }
  $('zoomIn').onclick = () => rig.zoom(0.77)
  $('zoomOut').onclick = () => rig.zoom(1 / 0.77)
  $('reset').onclick = () => {
    rig.reset()
    select(null)
  }
  $('compass').onclick = () => rig.north()
  document.addEventListener('keydown', (e) => {
    if (document.querySelector('dialog[open]')) return
    if (e.key === 'Escape') select(null)
    if (e.key.toLowerCase() === 'r' && !e.metaKey && !e.ctrlKey) $('reset').click()
  })

  function rebuildContext() {
    // Reserve the union of both footprints. Changes in the application
    // should never move an unrelated block between the two comparisons.
    const all = [...plans.original, ...plans.revised]
    if (context) {
      context.removeFromParent()
      context.children.forEach((mesh) => mesh.geometry.dispose())
    }
    context = cityBlocks(all)
    scene.add(context)
    gardens.rebuild(context.userData.plots, all)
  }
  function loadPlan(next) {
    const records = new Map(next.map((r) => [r.id, r]))
    for (const [id, group] of groups) {
      const record = records.get(id)
      if (!record || JSON.stringify(record) !== JSON.stringify(group.userData.building)) {
        disposeBuilding(group)
        groups.delete(id)
      } else {
        group.traverse((mesh) => {
          mesh.userData.building = record
        })
      }
    }
    for (const record of next) {
      if (!groups.has(record.id)) {
        const group = createBuilding(record)
        groups.set(record.id, group)
        scene.add(group)
      }
    }
    plan = next
  }
  function refresh() {
    year = +slider.value
    $('year').textContent = String(year)
    const span = slider.max - slider.min
    $('scale').style.setProperty('--fill', (span ? (year - slider.min) / span : 1) * 100 + '%')
    const next = buildingsFor(plan, mode !== 'existing', year)
    if (active && next.length === active.length && next.every((b, i) => b === active[i])) return
    active = next
    for (const group of groups.values()) group.visible = false
    boxes = active.map((b) => {
      const group = groups.get(b.id)
      group.visible = true
      return {
        b,
        group,
        box: new T.Box3().setFromCenterAndSize(
          new T.Vector3(b.east_m, b.height_m / 2, -b.north_m),
          new T.Vector3(b.width_m, b.height_m, b.depth_m),
        ),
      }
    })
    hasTerrace = active.some(
      (b) =>
        Math.abs(b.east_m + 36) <= b.width_m / 2 &&
        Math.abs(b.north_m) <= b.depth_m / 2 + 2 &&
        b.height_m >= 46,
    )
    apartment.visible =
      plan === plans.original &&
      !plan.some(
        (b) =>
          Math.abs(b.east_m + 26) < b.width_m / 2 + 21 && Math.abs(b.north_m + 16) < b.depth_m / 2 + 15,
      )
    hasTerrace ||= apartment.visible
    gardens.refresh(active)
    report = analyzeSightline(active)
    overlay.report(report)
    if (selected && !active.includes(selected)) select(null)
    else if (!$('info').hidden && !selected) openList()
    renderer.shadowMap.needsUpdate = true
  }
  function switchPlan(next) {
    active = null
    mode = next
    press('plans', 'plan', mode)
    const data = mode === 'revised' ? plans.revised : plans.original
    if (data !== plan) loadPlan(data)
    const dates = buildingsFor(plan, mode !== 'existing').map((b) => b.year)
    const start = Math.min(...dates),
      end = Math.max(...dates)
    slider.min = start
    slider.max = end
    slider.value = end
    slider.disabled = start === end
    $('ticks').innerHTML = '<b></b>'.repeat(41)
    $('years').innerHTML = Array.from(
      new Set([0, 0.25, 0.5, 0.75, 1].map((t) => Math.round(start + (end - start) * t))),
    )
      .map((y) => '<span>' + y + '</span>')
      .join('')
    select(null)
    refresh()
  }
  slider.oninput = refresh
  for (const button of $('plans').children) button.onclick = () => switchPlan(button.dataset.plan)

  function setRay(x, y) {
    pointer.set((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2)
    raycaster.setFromCamera(pointer, camera)
    return boxes.filter((item) => raycaster.ray.intersectsBox(item.box))
  }
  function pick(x, y) {
    const choices = setRay(x, y)
    const match =
      choices.length > 0
        ? raycaster.intersectObjects([context, ...choices.map((c) => c.group)], true)[0]
        : null
    select(match?.object.userData.building || null)
  }
  canvas.addEventListener('pointermove', (e) => {
    if (!e.buttons) canvas.classList.toggle('pick', !!setRay(e.clientX, e.clientY).length)
  })

  function select(b) {
    selected = b
    overlay.track(b)
    outline.visible = !!b
    $('info').hidden = !b
    if (!b) return
    const location = new T.Vector3(b.east_m, b.height_m * 0.5, -b.north_m).project(camera)
    $('info').classList.toggle('left', location.x > 0.22)
    selectionBox.copy(boxes.find((it) => it.b === b).box).expandByScalar(0.35)
    $('list').hidden = $('listTitle').hidden = true
    $('detail').hidden = $('back').hidden = false
    $('info').scrollTop = 0
    $('name').textContent = b.name
    $('kind').textContent = b.status + '  ·  ' + b.year
    $('use').textContent = b.use
    const hit = report.hits.find((h) => h.building === b)
    const specs = {
      Height: b.height_m + ' m',
      Floors: b.floors,
      Footprint: b.width_m + ' × ' + b.depth_m + ' m',
      'East / north': b.east_m + ' / ' + b.north_m + ' m',
      Sightline: hit ? 'Blocked at ' + Math.round(hit.distance) + ' m' : 'Clear',
    }
    $('specs').replaceChildren()
    for (const [name, value] of Object.entries(specs)) {
      const term = document.createElement('dt'),
        data = document.createElement('dd')
      term.textContent = name
      data.textContent = value
      $('specs').append(term, data)
    }
  }
  function openList() {
    select(null)
    $('info').hidden = $('list').hidden = $('listTitle').hidden = false
    $('detail').hidden = $('back').hidden = true
    $('info').classList.remove('left')
    $('listTitle').textContent = 'Buildings · ' + active.length
    $('list').replaceChildren()
    for (const b of [...active].sort((a, b) => b.height_m - a.height_m)) {
      const btn = document.createElement('button')
      btn.innerHTML = '<span>' + b.height_m + ' m</span>' + icon('next')
      btn.prepend(document.createTextNode(b.name))
      if (b.status === 'Proposed') btn.className = 'proposal'
      btn.onclick = () => select(b)
      $('list').append(btn)
    }
  }
  $('focus').onclick = () => {
    press('views', 'view', 'aerial')
    rig.focus(selected)
    $('info').classList.remove('left')
    $('compass').title = 'Face north'
    $('compass').setAttribute('aria-label', 'Face north')
    if (innerWidth <= 745) select(null)
  }
  $('buildings').onclick = () => ($('info').hidden || selected ? openList() : select(null))
  $('closeInfo').onclick = () => select(null)
  $('back').onclick = openList
  rebuildContext()
  switchPlan('existing')

  let last = 0
  function render(now) {
    const dt = Math.min(0.1, (now - last) / 1000)
    last = now
    rig.update(now, dt)
    terrace.visible = camera.position.distanceTo(terrace.position) < 80 || hasTerrace
    environment.update(now / 1000, camera)
    overlay.update()
    renderer.render(scene, camera)
    requestAnimationFrame(render)
  }
  render(performance.now())
  $('loading').classList.add('done')
  setTimeout(() => $('loading').remove(), 600)
}
try {
  init()
} catch (error) {
  console.error(error)
  $('loading').textContent = 'Unable to start the 3D view. ' + error.message
}
