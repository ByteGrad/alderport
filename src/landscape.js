import * as T from 'three'
import { batch, randomSequence } from './environment/common.js'

// The block plan is expressed in metres, with the same northing as the records.
// Bake the fine garden paths and contact shadows once instead of paying for a
// full-screen ambient occlusion pass while orbiting.
export function landscape(scene) {
  const pavement = scene.getObjectByName('City pavement')
  const trees = scene.getObjectByName('Avenue trees')
  const trunks = scene.getObjectByName('Trunks and standards')
  const base = document.createElement('canvas'),
    plan = document.createElement('canvas')
  base.width = base.height = plan.width = plan.height = 2048
  const g = base.getContext('2d'),
    ctx = plan.getContext('2d')
  g.setTransform(2, 0, 0, 2, 1024, 1460)
  const map = new T.CanvasTexture(plan)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  pavement.material.onBeforeCompile = (shader) => {
    shader.uniforms.gardens = { value: map }
    shader.vertexShader =
      'varying vec2 vGarden;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      vGarden = (position.xy + vec2(512.,44.))/1024.;
    `,
      )
    shader.fragmentShader =
      'varying vec2 vGarden;\nuniform sampler2D gardens;\n' +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `
        #include <map_fragment>
        vec4 garden=texture2D(gardens,vGarden);
        diffuseColor.rgb=mix(diffuseColor.rgb, garden.rgb, garden.a);
      `,
      )
  }
  let added = []
  function shadow(canvas, x, z, w, d) {
    canvas.fillStyle = 'rgba(15,24,36,.12)'
    for (const delta of [0, 0.5, 1.3, 2.4, 4, 6.6, 10]) {
      canvas.beginPath()
      canvas.roundRect(x - w / 2 - delta, z - d / 2 - delta, w + 2 * delta, d + 2 * delta, delta)
      canvas.fill()
    }
  }
  function plant(x, z, size) {
    const gradient = g.createRadialGradient(x, z, 0, x, z, size * 0.87)
    gradient.addColorStop(0, 'rgba(9,21,30,.63)')
    gradient.addColorStop(0.4, 'rgba(26,41,33,.36)')
    gradient.addColorStop(1, 'rgba(15,31,43,0)')
    g.fillStyle = gradient
    g.fillRect(x - size, z - size, 2 * size, 2 * size)
  }
  function rebuild(plots, study) {
    previous = ''
    for (const obj of added) {
      obj.removeFromParent()
      obj.dispose()
    }
    const leaves = batch(scene, 'Garden trees', trees.geometry, trees.material)
    const poles = batch(scene, 'Garden trunks', trunks.geometry, trunks.material)
    const rand = randomSequence(349)
    const sites = [...plots, ...study.map((b) => [b.east_m, -b.north_m, b.width_m, b.depth_m])]
    const green = [0x61843a, 0x829849, 0x687d4d, 0x49705c, 0x9faf56, 0x748142]
    const gardens = ['#828f5a', '#708450', '#969d72', '#89935e', '#7c8f59']
    const pick = (a) => a[Math.floor(rand() * a.length)]
    g.clearRect(-512, -730, 1024, 1024)
    for (let i = -4; i <= 4; i++)
      for (let j = -6; j <= 2; j++) {
        const x = i * 100,
          z = j * 100
        const local = sites.filter(
          ([cx, cz, w, d]) => Math.abs(cx - x) < w / 2 + 40 && Math.abs(cz - z) < d / 2 + 40,
        )
        const park = local.length === 0
        const tint = pick(gardens)
        g.fillStyle = tint
        g.fillRect(x - 38, z - 38, 76, 76)
        for (let n = 0; n < 19; n++) {
          g.fillStyle = n % 2 ? '#433e1115' : '#e5e3ac0f'
          g.fillRect(x - 38, z + n * 4 - 38, 76, 4)
        }
        g.fillStyle = '#b9b7a9'
        g.fillRect(x - 39, z - 2.1, 78, 4.2)
        g.fillRect(x - 2.1, z - 39, 4.2, 78)
        if (!park)
          for (const [cx, cz, w, d] of local) {
            g.fillStyle = '#b3b0a7'
            g.beginPath()
            g.roundRect(cx - w / 2 - 4, cz - d / 2 - 4, w + 8, d + 8, 1.4)
            g.fill()
            g.fillStyle = '#9a978e'
            g.fillRect(cx - w / 2 - 1.6, cz - d / 2 - 1.6, w + 3.2, d + 3.2)
          }
        if (park) {
          g.strokeStyle = '#c2b9a2'
          g.lineWidth = 3.1
          g.beginPath()
          g.arc(x, z, 21, 0, Math.PI * 2)
          g.stroke()
          g.fillStyle = '#b2ab9e'
          g.beginPath()
          g.arc(x, z, 7, 0, Math.PI * 2)
          g.fill()
        }
        const grove = []
        for (let k = 0; k < (park ? 40 : 19); k++) {
          const xx = (rand() - 0.5) * 68,
            zz = (rand() - 0.5) * 68,
            s = 5 + rand() * 12
          if (Math.abs(xx) < 4 || Math.abs(zz) < 4) continue
          if (park && Math.abs(Math.hypot(xx, zz) - 21) < 3) continue
          if (
            local.some(
              ([a, b, w, d]) => Math.abs(a - x - xx) < w / 2 + 5 && Math.abs(b - z - zz) < d / 2 + 5,
            )
          )
            continue
          if (grove.some(([a, b]) => Math.hypot(a - xx, b - zz) < 4)) continue
          grove.push([xx, zz])
          const wide = s * (0.61 + rand() * 0.41)
          leaves.add(x + xx, s * 0.64, z + zz, wide, s * 0.78, wide, pick(green), rand() * 6.28)
          poles.add(x + xx, s * 0.25, z + zz, s * 0.039, s * 0.5, s * 0.039, 0x655546)
          plant(x + xx, z + zz, s)
        }
      }
    added = [leaves.finish(), poles.finish()]
    const mat = new T.Matrix4()
    for (let i = 0; i < trees.count; i++) {
      trees.getMatrixAt(i, mat)
      const x = mat.elements[12],
        z = mat.elements[14]
      if (Math.abs(x) < 495 && z < 270) plant(x, z, mat.elements[13] * 1.4)
    }
    for (const [x, z, w, d] of plots) shadow(g, x, z, w, d)
  }
  let previous = ''
  function refresh(active) {
    const key = JSON.stringify(active)
    if (key === previous) return
    previous = key
    ctx.resetTransform()
    ctx.clearRect(0, 0, 2048, 2048)
    ctx.drawImage(base, 0, 0)
    ctx.setTransform(2, 0, 0, 2, 1024, 1460)
    for (const b of active) shadow(ctx, b.east_m, -b.north_m, b.width_m, b.depth_m)
    map.needsUpdate = true
  }
  return { rebuild, refresh }
}
