import * as THREE from 'three'
import { batch, haloMap, paint, randomSequence } from './common.js'

function blockTexture() {
  const rand = randomSequence(1134)
  // 100 m square centered on a parcel. Each tile contributes half of each
  // adjacent carriageway, so intersections and crosswalks stay aligned.
  const tex = paint(1536, (ctx, size) => {
    ctx.scale(size / 100, size / 100)
    ctx.fillStyle = '#515459'
    ctx.fillRect(0, 0, 100, 100)
    function curb(x, radius, fill) {
      ctx.fillStyle = fill
      ctx.beginPath()
      ctx.roundRect(x, x, 100 - 2 * x, 100 - 2 * x, radius)
      ctx.fill()
    }
    curb(5.4, 4, '#363838')
    curb(5.92, 4, '#888884')
    curb(6.08, 4, '#dcd6c8')
    curb(6.46, 4, '#a5a59d')
    for (let i = 7; i <= 93; i++)
      for (let j = 7; j <= 93; j++) {
        if ((i <= 7 || i >= 92) && (j <= 7 || j >= 92)) continue
        const light = 174 + rand() * 12
        ctx.fillStyle = 'rgb(' + light + ',' + (light - 3) + ',' + (light - 10) + ')'
        ctx.fillRect(i, j, 0.972, 0.978)
      }
    curb(11, 1, '#9b9b8c')
    curb(11.25, 1, '#7c815b')
    curb(14.5, 1, '#85897b')
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = '#cec195'
      ctx.fillRect(11, 0.025, 78, 0.093)
      ctx.fillStyle = '#dbdad0'
      for (let x = 15; x <= 85; x += 6) ctx.fillRect(x, 3.55, 2.1, 0.12)
      for (let s = 0; s < 2; s++) {
        const x = s ? 89 : 8
        for (let j = 0.24; j < 5.4; j += 0.855) ctx.fillRect(x, j, 3, 0.44)
        ctx.fillRect(s ? 88 : 11.8, 0.26, 0.23, 5.08)
        ctx.fillStyle = '#d5d4cb'
      }
      for (let x = 14; x < 85; x += 13) {
        ctx.fillStyle = '#41494b'
        ctx.fillRect(x, 5.29, 0.74, 0.36)
        ctx.fillStyle = '#989589'
        for (let j = 0; j < 4; j++) ctx.fillRect(x + 0.1 + j * 0.16, 5.29, 0.03, 0.35)
      }
      ctx.fillStyle = '#e2e0d6'
      ctx.fillRect(17, 1.71, 2.74, 0.19)
      ctx.beginPath()
      ctx.moveTo(20.3, 1.8)
      ctx.lineTo(19.05, 1.24)
      ctx.lineTo(19.05, 2.36)
      ctx.fill()
      ctx.fillStyle = '#b7b4a9'
      ctx.fillRect(29, 9, 3, 14)
      ctx.fillRect(42, 9, 3, 14)
      ctx.fillRect(64, 9, 3, 14)
      ctx.fillStyle = '#333536'
      ctx.beginPath()
      ctx.arc(26, 3, 0.36, 0, Math.PI * 2)
      ctx.fill()
      ctx.translate(100, 0)
      ctx.rotate(Math.PI * 0.5)
    }
    const image = ctx.getImageData(0, 0, size, size)
    for (let i = 0; i < image.data.length; i += 4) {
      const d = rand() * 19 - 9.5
      for (let k = 0; k < 3; k++) image.data[i + k] += d
    }
    ctx.putImageData(image, 0, 0)
  })
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(31, 18)
  tex.anisotropy = 8
  return tex
}

function foliage() {
  // A stippled canopy is denser at its core, with smaller, brighter outer shoots.
  const rand = randomSequence(773)
  const texture = paint(256, (ctx) => {
    const clusters = []
    for (let i = 0; i < 113; i++) {
      const angle = rand() * Math.PI * 2,
        r = Math.sqrt(rand()) * 96
      clusters.push([128 + Math.cos(angle) * r, 128 + Math.sin(angle) * r, 13 + rand() * 12])
    }
    for (let i = 0; i < 2; i++)
      for (const [x, y, size] of clusters) {
        const c = 147 + rand() * 42 - y * 0.18
        if (i === 0) {
          ctx.fillStyle = '#737373'
          ctx.beginPath()
          ctx.arc(x, y, size * 0.8, 0, Math.PI * 2)
          ctx.fill()
        }
        for (let j = 0; j < 73; j++) {
          const a = rand() * Math.PI * 2,
            r = Math.sqrt(rand()) * size
          const dx = Math.cos(a) * r,
            dy = Math.sin(a) * r
          const l = Math.floor(c + rand() * 69 - dy * 1.6)
          ctx.fillStyle = 'rgb(' + l + ',' + l + ',' + l + ')'
          ctx.beginPath()
          ctx.ellipse(x + dx, y + dy, 1.7 + rand() * 3, 1.2 + rand() * 2.5, a, 0, Math.PI * 2)
          ctx.fill()
        }
      }
  })
  const pos = [],
    uv = [],
    indices = [],
    normals = []
  function card(yaw, pitch, size, up) {
    const first = pos.length / 3
    for (const [x, y] of [
      [-0.5, -0.5],
      [0.5, -0.5],
      [0.5, 0.5],
      [-0.5, 0.5],
    ]) {
      const v = new THREE.Vector3(x, y, 0)
        .applyEuler(new THREE.Euler(pitch, yaw, 0, 'YXZ'))
        .multiplyScalar(size)
      pos.push(v.x, v.y + up, v.z)
      normals.push(...new THREE.Vector3(v.x, 0.55 + v.y * 0.74, v.z).normalize().toArray())
      uv.push(x + 0.5, y + 0.5)
    }
    indices.push(first, first + 1, first + 2, first, first + 2, first + 3)
  }
  for (let i = 0; i < 4; i++) card(i * 0.7854, (-1) ** i * 0.19, 1, 0)
  card(0.52, -1.34, 0.9, 0.09)
  card(1.38, 1.29, 0.72, -0.16)
  const geo = new THREE.BufferGeometry()
  geo.setIndex(indices)
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
  const mat = new THREE.MeshLambertMaterial({ map: texture, alphaTest: 0.39, side: THREE.DoubleSide })
  // Both sides share an upward normal to simulate light scattering through leaves.
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <normal_fragment_begin>',
      '#include <normal_fragment_begin>\nnormal *= faceDirection;',
    )
  }
  return { geo, mat }
}

export function streets(scene) {
  const rand = randomSequence(43523)
  const surface = new THREE.Mesh(
    new THREE.PlaneGeometry(3100, 1800),
    new THREE.MeshLambertMaterial({ map: blockTexture() }),
  )
  surface.name = 'City pavement'
  surface.rotation.x = -Math.PI / 2
  surface.position.set(0, 0, 250)
  surface.receiveShadow = true
  scene.add(surface)
  const objects = batch(scene, 'Streetscape', new THREE.BoxGeometry())
  const { geo, mat } = foliage()
  const leaves = batch(scene, 'Avenue trees', geo, mat)
  const poles = batch(scene, 'Trunks and standards', new THREE.CylinderGeometry(0.41, 0.5, 1, 5, 1, true))
  const nightLights = []
  const green = [0x93aa4c, 0x698a46, 0x9ca840, 0x5e803e, 0x507954, 0x89a046, 0x689251, 0xb7b556]
  const carPaint = [
    0xf8f7ed, 0xe5e3d8, 0x395069, 0x373a3a, 0x343e47, 0x9c5145, 0xa9adaf, 0xf5ebca, 0x6a767a,
  ]
  const choose = (list) => list[Math.floor(rand() * list.length)]
  function tree(x, z, size) {
    if (x > -49 && x < -4 && z > -2 && z < 32) return
    const width = size * (0.77 + 0.32 * rand())
    leaves.add(x, size * 0.63, z, width, size * 0.75, width, choose(green), rand() * 6.28)
    poles.add(x, size * 0.28, z, size * 0.038, size * 0.56, size * 0.038, 0x5d5145)
  }
  function car(x, z, yaw) {
    const color = choose(carPaint)
    const length = 3.9 + rand() * 1.25
    objects.add(x, 0.34, z, 1.79, 0.58, length, 0x242a2c, yaw)
    objects.add(x, 0.63, z, 1.9, 0.65, length, color, yaw)
    objects.add(x, 1.1, z, 1.71, 0.56, length * 0.65, 0x374855, yaw)
    objects.add(x, 1.43, z, 1.65, 0.14, length * 0.51, color, yaw)
  }
  function lamp(x, z) {
    poles.add(x, 3.25, z, 0.21, 6.5, 0.21, 0x434448)
    objects.add(x, 6.48, z, 0.81, 0.21, 0.81, 0x565656)
    nightLights.push(x, 6.67, z)
  }

  for (let ix = -15; ix <= 15; ix++)
    for (let iz = -6; iz <= 11; iz++) {
      const x = ix * 100,
        z = iz * 100
      const near = Math.abs(ix) < 7 && iz <= 4
      for (let edge = 0; edge < 4; edge++) {
        const axis = edge < 2,
          sign = (edge % 2) * 2 - 1
        const across = (offset, dist) =>
          axis ? [x + offset, z + dist * sign] : [x + dist * sign, z + offset]
        if (near) lamp(...across(34, 42))
        else if (rand() < 0.43) {
          const [px, pz] = across(34, 42)
          nightLights.push(px, 6.67, pz)
        }
        for (let i = 0; i < 5; i++) {
          if (rand() > (near ? 0.86 : 0.22)) continue
          tree(...across(-31 + i * 15 + rand() * 4, 39.6 + rand() * 1.9), 7.7 + rand() * 10.8)
        }
        if (near) {
          for (let i = 0; i < 5; i++)
            if (rand() < 0.25) {
              const [px, pz] = across(i * 12 - 26 + rand() * 3, 45.46)
              if (px < -42 && px > -48 && pz > -5 && pz < 33) continue
              car(px, pz, axis ? Math.PI / 2 : 0)
            }
          if (rand() < 0.49) car(...across(rand() * 63 - 31, 48.26), axis ? Math.PI / 2 : 0)
        }
      }
    }
  // Promenade and facing wall, recessed 2.35 m above the waterline.
  objects.add(0, -2.14, -668, 3100, 4.24, 24, 0xb3ada0)
  objects.add(0, -2.14, -653, 3100, 4.24, 6, 0x55595b)
  objects.add(0, 0.19, -679.43, 3100, 0.4, 1.14, 0xd4cab4)
  // Only cap the open sides. A full base just beneath the road surface causes
  // depth precision artefacts on distant blocks when viewed from the terrace.
  objects.add(-1549.9, -2.1, 250, 0.2, 4.18, 1800, 0x8a8882)
  objects.add(1549.9, -2.1, 250, 0.2, 4.18, 1800, 0x8a8882)
  objects.add(0, -2.1, 1149.9, 3100, 4.18, 0.2, 0x8a8882)
  objects.add(0, 0.07, -667, 3100, 0.24, 7.8, 0x82934b)
  for (let x = -1540; x < 1548; x += 12) {
    tree(x, -667 + rand() * 3, 8.4 + rand() * 4.7)
    if (Math.abs(x) < 800) {
      objects.add(x, 0.55, -679, 0.25, 1.14, 0.25, 0x343637)
      objects.add(x + 6, 1.12, -679, 12, 0.092, 0.092, 0x434546)
      if (rand() < 0.42) lamp(x + 3, -673)
      if (rand() < 0.36) {
        objects.add(x, 0.42, -671, 3, 0.65, 0.95, 0x875e4c)
        objects.add(x, 0.92, -670.68, 3, 0.53, 0.17, 0x815b4b)
      }
    }
  }
  leaves.finish()
  poles.finish()
  objects.finish()

  const lights = new THREE.BufferGeometry()
  lights.setAttribute('position', new THREE.Float32BufferAttribute(nightLights, 3))
  const points = new THREE.Points(
    lights,
    new THREE.PointsMaterial({
      map: haloMap(),
      size: 21,
      color: 0xffbf70,
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    }),
  )
  points.name = 'Evening lamps'
  points.visible = false
  scene.add(points)
  return (enabled) => {
    points.visible = enabled
  }
}
