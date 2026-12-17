import * as THREE from 'three'

const vertexShader = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = position;
    vec4 projected = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
    gl_Position = projected.xyww;
  }
`
const fragmentShader = /* glsl */ `
  varying vec3 vDir;
  uniform vec3 sunlight;
  uniform float dusk;
  uniform bool capture;

  float hash(vec2 p) {
    vec3 q = fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
    q += dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
  }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
               mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
  }
  float vapour(vec2 p) {
    float a = .5;
    float f = 0.;
    for (int i=0; i<6; i++) {
      f += noise(p)*a;
      p = mat2(1.6,1.3,-1.3,1.6)*p;
      a *= .5;
    }
    return f;
  }

  void main() {
    vec3 dir = normalize(vDir);
    float elevation = max(0.,dir.y);
    float phase = max(0., dot(dir,sunlight));
    vec3 zenith = mix(vec3(.023,.224,.71),vec3(.021,.034,.157),dusk);
    vec3 horizon = mix(vec3(.76,1.11,1.41),vec3(.73,.25,.19),dusk);
    vec3 tint = mix(vec3(1.,.86,.66),vec3(1.,.38,.13),dusk);
    vec3 color = mix(zenith, horizon, exp(-elevation*13.9));
    color += tint * (.68+dusk)*pow(phase, 7.);
    if (elevation > .009) {
      vec2 uv = dir.xz*vec2(1.4,3.8)/(elevation+.05);
      float thick = vapour(uv*.59+.65*noise(uv*.89));
      float coverage = smoothstep(.43,.68,thick)*smoothstep(.013,.14,elevation);
      vec3 sunlit = mix(vec3(1.93,1.85,1.71),vec3(.39,.17,.142),dusk);
      color = mix(color, sunlit + tint*pow(phase,4.)*1.1, coverage*.85);
    }
    color += tint*(23.*smoothstep(.999895,.99994,phase)+1.2*pow(phase,68.)+2.9*pow(phase,550.));

    // The lower hemisphere of the lighting probe approximates city blocks and
    // podiums so that glass falls off towards street level instead of reflecting blue sky.
    if (capture) {
      float lane = atan(dir.z,dir.x)*17.;
      float block = hash(vec2(floor(lane), 17.));
      float edge = .22*pow(block,3.)-.025;
      float grid = step(.23,fract(lane*13.))*step(.24,fract(dir.y*65.));
      vec3 urban = mix(vec3(.055,.105,.15),vec3(.41,.44,.44),hash(vec2(floor(lane),4.)));
      urban *= (1.-.55*grid)*mix(1.,.19,dusk);
      urban += grid*step(.81,hash(floor(vec2(lane*13.,dir.y*65.))))*dusk*vec3(2.,.87,.34);
      color = mix(color,urban,1.-smoothstep(edge-.003,edge,dir.y));
      color = mix(color,vec3(.132,.137,.146)*(1.-.78*dusk),smoothstep(.2,.8,-dir.y));
    }
    gl_FragColor = vec4(color,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

export function atmosphere(scene, renderer) {
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1
  renderer.shadowMap.enabled = true
  renderer.shadowMap.autoUpdate = false
  renderer.shadowMap.type = THREE.PCFShadowMap

  const sun = new THREE.DirectionalLight()
  const fill = new THREE.HemisphereLight()
  sun.target.position.set(0, 35, -300)
  sun.castShadow = true
  const size = Math.min(renderer.capabilities.maxTextureSize, 4096)
  sun.shadow.mapSize.set(size, size)
  Object.assign(sun.shadow.camera, { left: -685, right: 685, top: 605, bottom: -605, near: 40, far: 2550 })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.bias = -0.00012
  sun.shadow.normalBias = 0.23
  sun.shadow.radius = 2.2
  scene.add(sun, sun.target, fill)
  scene.fog = new THREE.FogExp2(0xc9dce6, 0.0003)
  const sunlight = { value: new THREE.Vector3() }
  const dusk = { value: 0 }
  const capture = { value: false }
  const sky = new THREE.Mesh(
    new THREE.BoxGeometry(2, 2, 2),
    new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: { sunlight, dusk, capture },
      side: THREE.BackSide,
      depthWrite: false,
    }),
  )
  sky.name = 'Maritime sky'
  sky.frustumCulled = false
  sky.renderOrder = 50
  const probe = new THREE.Scene()
  const maps = []
  function setDusk(enabled) {
    const id = Number(enabled)
    dusk.value = id
    if (enabled) {
      sunlight.value.set(-0.71, 0.06, -0.85).normalize()
      sun.color.set(0xff9751)
      sun.intensity = 0.96
      fill.color.set(0xa6c7ff)
      fill.groundColor.set(0x9ea0ce)
      fill.intensity = 0.67
      scene.fog.color.set(0x998fa7)
      scene.environmentIntensity = 0.39
    } else {
      sunlight.value.set(-0.78, 0.65, 0.93).normalize()
      sun.color.set(0xffdeba)
      sun.intensity = 4.1
      fill.color.set(0xaccaff)
      fill.groundColor.set(0xeee1ce)
      fill.intensity = 0.79
      scene.fog.color.set(0xafd6f4)
      scene.environmentIntensity = 0.52
    }
    sun.position.copy(sunlight.value).multiplyScalar(1250).add(sun.target.position)
    if (!maps[id]) {
      const pmrem = new THREE.PMREMGenerator(renderer)
      capture.value = true
      probe.add(sky)
      maps[id] = pmrem.fromScene(probe, 0, 0.1, 10)
      scene.add(sky)
      capture.value = false
      pmrem.dispose()
    }
    scene.environment = maps[id].texture
    renderer.shadowMap.needsUpdate = true
  }
  setDusk(false)
  return { setDusk, sunlight, dusk }
}
