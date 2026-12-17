import * as THREE from 'three'

// Shared materials let every building respond to a time change without rebuilding it.
const dusk = { value: 0 }

export function setBuildingDusk(value) {
  dusk.value = THREE.MathUtils.clamp(Number(value), 0, 1)
}

export const stone = new THREE.MeshStandardMaterial({ roughness: 0.87, vertexColors: true })
export const alloy = new THREE.MeshStandardMaterial({
  roughness: 0.33,
  metalness: 0.61,
  envMapIntensity: 0.59,
  vertexColors: true,
})

export const glazing = new THREE.MeshStandardMaterial({
  roughness: 0.21,
  metalness: 0.3,
  envMapIntensity: 0.42,
})

// Keep the standard light, shadow and fog response. Only the appearance of the
// pane itself and its interior illumination are procedural. Each instance has
// persistent room data, so lights and blinds remain stable while orbiting.
glazing.onBeforeCompile = (shader) => {
  shader.uniforms.uDusk = dusk
  shader.vertexShader =
    /* glsl */ `
    attribute vec2 room;
    varying vec4 vPane;
    varying vec3 vPanePosition;
  ` +
    shader.vertexShader.replace(
      '#include <begin_vertex>',
      /* glsl */ `
    #include <begin_vertex>
    vPane = vec4(uv, room);
    vPanePosition = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz;
  `,
    )

  shader.fragmentShader =
    /* glsl */ `
    uniform float uDusk;
    varying vec4 vPane;
    varying vec3 vPanePosition;
  ` +
    shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      /* glsl */ `
    #include <emissivemap_fragment>
    vec2 p = vPane.xy;
    float blind = vPane.z;
    float lamp = vPane.w;
    vec2 aa = clamp(fwidth(p) * 0.5, 0.003, 0.4);
    vec2 edge = smoothstep(vec2(0.01), vec2(0.055) + aa, min(p, 1.0 - p));
    float interior = 0.35 + 0.65 * edge.x * edge.y;

    // Project the reflected ray onto a simplified street wall to suggest
    // adjacent buildings at grazing angles, without a second scene render.
    vec3 paneNormal = transformDirectionByInverseViewMatrix(normal, viewMatrix);
    vec3 reflected = reflect(normalize(vPanePosition - cameraPosition), paneNormal);
    vec3 facing = vPanePosition + reflected * (97.0 / max(0.4, dot(reflected, paneNormal)));
    float across = abs(paneNormal.z) > 0.5 ? facing.x : facing.z;
    float roof = 19.0 + fract(floor(across / 38.0 + 0.5) * 0.713) * 56.0;
    float sky = smoothstep(roof - 3.0, roof + 2.0, facing.y + (blind - 0.5) * 2.0);
    float haze = 1.0 - smoothstep(0.05, 0.75, abs(reflected.y));
    diffuseColor.rgb *= mix(0.38, 1.23, sky) * interior;
    totalEmissiveRadiance += vec3(0.038, 0.072, 0.12) * haze * sky
                             * mix(1.0, 0.24, uDusk) * interior;

    // Blinds, a transom and the warmer ceiling light behind the glass.
    float shade = smoothstep(blind - aa.y, blind + aa.y, p.y) * step(0.52, blind);
    float rail = 1.0 - smoothstep(0.012, 0.026 + aa.y, abs(p.y - 0.76));
    diffuseColor.rgb += shade * vec3(0.065, 0.060, 0.050) * interior;
    diffuseColor.rgb *= (1.0 - 0.59 * rail) * (.66 + blind*.51);
    float ceiling = smoothstep(0.16, 0.85, p.y);
    vec3 lightColor = mix(vec3(1.0, 0.48, 0.19), vec3(1.0, 0.78, 0.52), blind);
    totalEmissiveRadiance += lightColor * lamp * (0.008 + 1.14 * uDusk)
                            * (0.49 + 0.76 * ceiling) * interior
                            * (1.0 - 0.66 * rail) * (1.0 - 0.41 * shade);
  `,
    )
}
