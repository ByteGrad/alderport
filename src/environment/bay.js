import * as THREE from 'three'
import { BEACON } from '../data/index.js'
import { randomSequence } from './common.js'

const waterVS = /* glsl */ `
  varying vec3 vWorld;
  void main() {
    vWorld = (modelMatrix * vec4(position,1.)).xyz;
    gl_Position = projectionMatrix * viewMatrix * vec4(vWorld,1.);
  }
`
const waterFS = /* glsl */ `
  varying vec3 vWorld;
  uniform sampler2D ripples;
  uniform vec3 sunlight;
  uniform vec3 beacon;
  uniform float dusk;
  uniform float seconds;

  void main() {
    vec2 p = vWorld.xz;
    float t = seconds;
    vec3 eye = cameraPosition - vWorld;
    float dist = length(eye);
    vec3 v = normalize(eye);
    vec2 uv = p * vec2(.0018,.0058);
    vec3 chop = texture2D(ripples, uv + vec2(t*.004, t*.019)).rgb-.5;
    vec3 swell = texture2D(ripples, uv*.38 + vec2(-t*.003,t*.002)).rgb-.5;
    vec3 wind = texture2D(ripples, mat2(.72,.36,-.36,.72)*uv - vec2(.0,t*.011)).rgb-.5;
    float turbulence = texture2D(ripples, p*.00038).b;
    vec2 slope = .34*chop.rg + .21*swell.rg + .22*wind.rg;
    slope *= .39+.75*turbulence;
    vec3 n = normalize(vec3(slope.x,1.,slope.y));
    vec3 r = reflect(-v,n);
    float fresnel = pow(1.-clamp(dot(n,v),.0,1.), 4.);
    float soft = exp(-dist*.00044);
    float bands = (swell.b + chop.b + wind.b)*.6;
    float shallow = exp(-abs(p.y+680.)*.013);
    vec3 deep = mix(vec3(.009,.117,.153),vec3(.008,.025,.069),dusk);
    vec3 water = deep * (.73 + .59*turbulence + bands*.16);
    water += vec3(.009,.103,.071)*shallow*(1.-dusk);
    vec3 reflection = mix(vec3(.066,.386,.76),vec3(.29,.145,.16),dusk);
    reflection *= .83 + bands*.41 - .85*max(r.y,0.);
    vec3 color = mix(water, reflection, .048 + .64*fresnel);
    color *= 1.-.33*exp(-abs(p.y+680.)*.07);

    // Project the daymark and breakwater into the reflected ray. Using analytic
    // silhouettes avoids rendering an entire second city for a planar reflection.
    vec2 toRock = beacon.xz - p;
    vec2 heading = normalize(-v.xz+vec2(.0001));
    float l = dot(toRock, heading);
    if (l > 0.) {
      float across = abs(dot(toRock, vec2(-heading.y, heading.x)) + bands*.5 + slope.x*22.);
      float y = l * (v.y + slope.y*.29) / max(.05, length(v.xz));
      float bank = (1.-smoothstep(19.,34.,across))*(1.-smoothstep(3.,10.,y));
      color *= 1.-bank*.67;
      float tower = (1.-smoothstep(2.,5.,across))*(1.-smoothstep(27.,38.,y));
      float stripe = smoothstep(-.1,.2,sin((y-1.)*.64));
      color = mix(color,mix(vec3(.73,.72,.62),vec3(.67,.043,.012),stripe),.43*tower*(1.-dusk*.82));
      color += dusk*exp(-across*.42-abs(y-34.)*.096)*vec3(1.,.51,.19);
    }

    float shine = max(0.,dot(r,sunlight));
    vec3 sun = mix(vec3(1.,.924,.81),vec3(1.,.46,.21),dusk);
    color += sun * (pow(shine,6.)*.11 + pow(shine,70.)*.32 + pow(shine,540.)*3.8);
    float glint = smoothstep(.64,.89, bands + slope.y*2.);
    color += sun*(1.-.8*dusk)*glint*soft*.49;
    float swellLight = max(0.,dot(r,normalize(vec3(-.72,.19,-1.))));
    color += vec3(1.,.89,.71)*(1.-dusk)*(.16*pow(swellLight,46.)+.88*pow(swellLight,360.));
    vec3 haze = mix(vec3(.79,1.05,1.25),vec3(.38,.235,.29),dusk);
    color = mix(color, haze, 1.-exp(-dist*dist*.000000032));
    gl_FragColor = vec4(color,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

// A periodic height field with its two derivatives, shared across swell scales.
// Mipmaps filter sub-pixel waves in the distance without temporal shimmering.
function waterNoise() {
  const size = 256
  const rng = randomSequence(441)
  const data = new Uint8Array(size * size * 4)
  const field = new Float32Array(size * size)
  for (let i = 0; i < field.length; i++) field[i] = rng()
  for (let i = 0; i < field.length; i++) {
    const x = i & 255,
      row = i - x
    data[i * 4] = 128 + (field[row + ((x + 1) & 255)] - field[row + ((x + 255) & 255)]) * 126
    data[i * 4 + 1] = 128 + (field[(i + 256) & 65535] - field[(i - 256) & 65535]) * 126
    data[i * 4 + 2] = field[i] * 255
    data[i * 4 + 3] = 255
  }
  const texture = new THREE.DataTexture(data, size, size)
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.magFilter = THREE.LinearFilter
  texture.minFilter = THREE.LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.anisotropy = 4
  texture.needsUpdate = true
  return texture
}

export function bay(scene, { sunlight, dusk }) {
  const seconds = { value: 0 }
  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(20000, 20000),
    new THREE.ShaderMaterial({
      vertexShader: waterVS,
      fragmentShader: waterFS,
      uniforms: {
        seconds,
        sunlight,
        dusk,
        beacon: { value: new THREE.Vector3(...BEACON) },
        ripples: { value: waterNoise() },
      },
    }),
  )
  water.name = 'Tidal basin'
  water.rotation.x = -Math.PI / 2
  water.position.y = -2.35
  water.renderOrder = 20
  scene.add(water)
  return (elapsed) => {
    seconds.value = elapsed
  }
}

function undulation(t, seed) {
  return (
    Math.sin(t * 7 + seed) +
    0.47 * Math.sin(t * 19 + 73 * seed) +
    0.24 * Math.sin(t * 42 + seed * 0.41) +
    0.12 * Math.sin(t * 91 + seed * 0.17) +
    0.061 * Math.sin(t * 230 + seed * 0.21)
  )
}

export function headlands(scene, { dusk }) {
  const rng = randomSequence(2703)
  // Use kilometre-scale folds for the silhouette and break up the forest
  // canopy at smaller scales. Low-lying mist separates the overlapping ridges.
  const terrainMaterial = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { dusk },
    vertexShader: `
      attribute vec3 color;
      varying vec3 vTerrain, vShade, vNormalWS;
      void main(){
        vTerrain=position;
        vShade=color;
        vNormalWS=normal;
        gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader: `
      varying vec3 vTerrain, vShade, vNormalWS;
      uniform float dusk;
      float hash(vec2 p) {
        vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float noise(vec2 p) {
        vec2 i=floor(p);
        vec2 f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
                   mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      void main(){
        vec3 n=normalize(vNormalWS);
        vec2 p=vec2(vTerrain.x-vTerrain.z,vTerrain.y*1.6+vTerrain.z*.47);
        float forest=.3*noise(p*.026)+.26*noise(p*.08)+.44*noise(p*.31);
        float light=dot(n,normalize(vec3(-.72,.45,.28)));
        float dist=length(vTerrain-cameraPosition);
        vec3 woodland = vShade * (.18+.36*light+.95*forest);
        vec3 mist=mix(vec3(.316,.586,.899),vec3(.35,.207,.245),dusk);
        float veil=1.-exp(-dist*dist*.000000074);
        veil+=.082*exp(-max(0.,vTerrain.y)*.019);
        vec3 land=mix(woodland,woodland*vec3(.45,.32,.49),dusk);
        gl_FragColor=vec4(mix(land,mist,clamp(veil,.12,1.)),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
  function ridge(start, end, radius, height, seed, tint, island = false) {
    const segments = Math.ceil(146 * (end - start)),
      rows = 17
    const terrain = new THREE.PlaneGeometry(1, 1, segments, rows)
    const pos = terrain.attributes.position
    const colors = []
    const tintColor = new THREE.Color(tint)
    for (let j = 0; j <= rows; j++) {
      const t = j / rows
      for (let i = 0; i <= segments; i++) {
        // Weld the full-circle belts along north so there is no seam behind the beacon.
        if (!island && i === segments) {
          const first = j * (segments + 1)
          pos.copyAt(first + i, pos, first)
          colors.push(colors[first * 3], colors[first * 3 + 1], colors[first * 3 + 2])
          rng()
          rng()
          continue
        }
        const a = start + ((end - start) * i) / segments
        const reach = 1 + 0.073 * undulation(a, seed + 7)
        const r = radius * (reach + t * 0.32)
        const shape = Math.sin(t * Math.PI)
        const fold = undulation(a + t * 0.145, seed)
        const peak =
          0.63 +
          0.24 * fold +
          0.16 * undulation(a * 2 - t * 0.1, seed * 2) +
          0.066 * undulation(a * 4 + t * 0.3, seed + 3)
        const taper = island ? Math.pow(Math.sin((Math.PI * i) / segments), 0.88) : 1
        const y = height * peak * shape * taper - 11 + rng() * 8
        pos.setXYZ(j * (segments + 1) + i, Math.sin(a) * r, y, -300 - Math.cos(a) * r)
        const c = tintColor.clone().multiplyScalar((0.62 + 0.49 * rng()) * (0.84 + t * 0.4))
        colors.push(c.r, c.g, c.b)
      }
    }
    terrain.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
    terrain.computeVertexNormals()
    if (!island)
      for (let j = 0; j <= rows; j++) {
        const n = terrain.attributes.normal,
          first = j * (segments + 1)
        n.copyAt(first + segments, n, first)
      }
    const mesh = new THREE.Mesh(terrain, terrainMaterial)
    mesh.name = 'Headland'
    scene.add(mesh)
  }
  ridge(0, Math.PI * 2, 3720, 384, 53, 0x7d919e)
  ridge(0, Math.PI * 2, 2520, 177, 46, 0x486573)
  ridge(-1.86, -0.56, 1670, 112, 12, 0x385358, true)
  ridge(0.38, 1.82, 1660, 103, 14, 0x45675e, true)
  ridge(-0.73, -0.37, 1430, 56, 81, 0x37534b, true)
}
