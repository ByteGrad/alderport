import { PerspectiveCamera, Vector3, Quaternion, MathUtils } from 'three'
import { APARTMENT, BEACON } from './data/index.js'

const { clamp, lerp } = MathUtils
const UP = new Vector3(0, 1, 0)
const eye = new Vector3(...APARTMENT)
const beacon = new Vector3(...BEACON)
const home = new Vector3(313, 265, 325)
const center = new Vector3(-33, 54, -295)
const baseline = home.clone().sub(center)
const range = baseline.length()
const pitch = Math.asin(baseline.y / range)
const yaw = Math.atan2(baseline.x, baseline.z)
const fixedYaw = Math.atan2(eye.x - beacon.x, eye.z - beacon.z)
const fixedPitch = Math.asin((eye.y - beacon.y) / eye.distanceTo(beacon))
const shortTurn = (a) => Math.atan2(Math.sin(a), Math.cos(a))
const ease = (t) => t * t * t * (10 + t * (-15 + 6 * t))

function offset(az, el, length) {
  return new Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(
    length,
  )
}

function initial(view, portrait = false) {
  if (portrait && view === 'aerial') {
    const target = new Vector3(-30, 34, -343),
      pos = new Vector3(254, 415, 443).sub(target)
    return {
      target,
      az: Math.atan2(pos.x, pos.z),
      el: Math.asin(pos.y / pos.length()),
      r: pos.length(),
      zoom: 1,
    }
  }
  const aerial = view === 'aerial'
  return {
    az: aerial ? yaw : fixedYaw,
    el: aerial ? pitch : fixedPitch,
    r: range,
    target: center.clone(),
    zoom: 1,
  }
}

export function createCamera(canvas, onPick, viewport = window) {
  const camera = new PerspectiveCamera(38, 1, 0.35, 10000)
  const frame = new PerspectiveCamera()
  const reduced = viewport.matchMedia('(prefers-reduced-motion: reduce)')
  let view = 'aerial',
    goal = initial(view),
    state = initial(view),
    flight = null
  let pointers = new Map(),
    pressed,
    drag = false,
    aerialFov
  const getDistance = () => {
    const [a, b] = pointers.values()
    return Math.hypot(a.x - b.x, a.y - b.y)
  }
  let portrait = false
  function resize(w, h) {
    if (portrait !== w / h < 0.82) {
      portrait = !portrait
      if (view === 'aerial') {
        state = initial(view, portrait)
        goal = initial(view, portrait)
      }
    }
    camera.aspect = w / h
    // Keep the entire study line in the frame on narrower displays.
    aerialFov = (2 * Math.atan((portrait ? 0.28 : 0.46) / camera.aspect) * 180) / Math.PI
    aerialFov = clamp(aerialFov, 32.5, 95)
    camera.updateProjectionMatrix()
  }
  function position(s) {
    if (view === 'aerial') {
      frame.position.copy(s.target).add(offset(s.az, s.el, s.r))
      frame.lookAt(s.target)
      frame.fov = aerialFov
    } else {
      frame.position.copy(eye)
      frame.lookAt(eye.clone().sub(offset(s.az, s.el, 1)))
      frame.fov = 28 / s.zoom
    }
  }
  function goTo(nextView, next = initial(nextView, portrait), duration = 1100) {
    const crossing = view !== nextView
    view = nextView
    state = next
    goal = { ...state, target: state.target.clone() }
    flight = {
      start: performance.now(),
      duration: reduced.matches ? 1 : duration,
      pos: camera.position.clone(),
      fov: camera.fov,
      rot: camera.quaternion.clone(),
      crossing,
    }
  }
  function update(now, dt) {
    const t = reduced.matches ? 1 : 1 - Math.exp(-13 * dt)
    state.az += shortTurn(goal.az - state.az) * t
    if (Math.abs(shortTurn(goal.az - state.az)) < 1e-7) state.az = goal.az
    for (const k of ['el', 'r', 'zoom']) state[k] = lerp(state[k], goal[k], t)
    state.target.lerp(goal.target, t)
    position(state)
    if (flight) {
      const p = clamp((now - flight.start) / flight.duration, 0, 1)
      const u = ease(p)
      camera.position.lerpVectors(flight.pos, frame.position, u)
      if (flight.crossing)
        camera.position.y +=
          Math.sin(u * Math.PI) * Math.min(95, frame.position.distanceTo(flight.pos) * 0.18)
      camera.quaternion.slerpQuaternions(flight.rot, frame.quaternion, u)
      camera.fov = lerp(flight.fov, frame.fov, u)
      if (p === 1) flight = null
    } else {
      camera.position.copy(frame.position)
      camera.quaternion.copy(frame.quaternion)
      camera.fov = frame.fov
    }
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
  }
  function rotate(dx, dy) {
    if (view === 'aerial') {
      goal.az -= dx * 0.004
      goal.el = clamp(goal.el + dy * 0.003, 0.065, 1.5)
    } else {
      goal.az = clamp(goal.az + dx * 0.0013, fixedYaw - 0.95, fixedYaw + 0.95)
      goal.el = clamp(goal.el - dy * 0.0013, -0.56, 0.54)
    }
  }
  function zoom(factor) {
    if (view === 'aerial') goal.r = clamp(goal.r * factor, 58, 1580)
    else goal.zoom = clamp(goal.zoom / factor, 1, 4)
  }
  function slide(dx, dy) {
    if (view !== 'aerial') return
    const unit = (2 * goal.r * Math.tan((aerialFov * Math.PI) / 360)) / canvas.clientHeight
    goal.target.add(new Vector3(-dx, 0, -dy).applyAxisAngle(UP, goal.az).multiplyScalar(unit))
    goal.target.x = clamp(goal.target.x, -600, 600)
    goal.target.z = clamp(goal.target.z, -800, 230)
  }
  canvas.addEventListener('contextmenu', (e) => e.preventDefault())
  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pointers.size === 1) {
      pressed = { x: e.clientX, y: e.clientY, pan: e.button !== 0 || e.shiftKey }
      drag = false
    } else drag = true
  })
  canvas.addEventListener('pointermove', (e) => {
    const ref = pointers.get(e.pointerId)
    if (!ref) return
    const dx = e.clientX - ref.x,
      dy = e.clientY - ref.y
    if (!drag && Math.hypot(e.clientX - pressed.x, e.clientY - pressed.y) > 4) drag = true
    if (!drag) return
    canvas.classList.add('dragging')
    const pinch = pointers.size === 2 && getDistance()
    ref.x = e.clientX
    ref.y = e.clientY
    if (pinch) {
      zoom(pinch / Math.max(1, getDistance()))
      slide(dx / 2, dy / 2)
    } else if (pressed.pan) slide(dx, dy)
    else rotate(dx, dy)
  })
  function end(e) {
    if (!pointers.delete(e.pointerId)) return
    if (!drag && e.button === 0 && e.type === 'pointerup') onPick(e.clientX, e.clientY)
    if (!pointers.size) canvas.classList.remove('dragging')
  }
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture'])
    canvas.addEventListener(name, end)
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault()
      zoom(Math.exp(clamp(e.deltaY * (e.deltaMode ? 0.048 : 0.0016), -0.38, 0.38)))
    },
    { passive: false },
  )
  canvas.addEventListener('keydown', (e) => {
    const keys = {
      ArrowUp: () => rotate(0, 24),
      ArrowDown: () => rotate(0, -24),
      ArrowLeft: () => rotate(-24, 0),
      ArrowRight: () => rotate(24, 0),
      '+': () => zoom(0.82),
      '=': () => zoom(0.82),
      '-': () => zoom(1 / 0.82),
    }
    if (Object.hasOwn(keys, e.key)) {
      e.preventDefault()
      keys[e.key]()
    }
  })
  resize(viewport.innerWidth, viewport.innerHeight)
  update(performance.now(), 1)
  return {
    camera,
    resize,
    update,
    zoom,
    get view() {
      return view
    },
    get moving() {
      return !!flight
    },
    change(v) {
      goTo(v, initial(v, portrait), view === v ? 910 : 1950)
    },
    reset() {
      goTo(view)
    },
    north() {
      if (view === 'terrace') goTo(view)
      else goTo(view, { ...goal, az: 0, el: Math.max(0.5, goal.el) })
    },
    focus(b) {
      const next = initial('aerial')
      next.target.set(b.east_m, b.height_m * 0.48, -b.north_m)
      next.r = Math.max(b.height_m, b.depth_m, b.width_m) * (portrait ? 2.85 : 2.48)
      next.az = state.az
      next.el = 0.34
      goTo('aerial', next, 1250)
    },
  }
}
