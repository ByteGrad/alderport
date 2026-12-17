import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import "./style.css";
import plan from "../fixtures/plan.json";
import revision from "../fixtures/revision.json";
import { validate, obstruction, eye, lamp } from "./data.js";
const $ = (q) => document.querySelector(q),
  V = (...v) => new T.Vector3(...v);
async function snapshot(id, backup) {
  const r = await fetch("./live-" + id + ".json", { cache: "no-store" });
  if (r.status === 404 || r.headers.get("content-type")?.includes("text/html"))
    return { rows: validate(backup), source: "Sample" };
  if (!r.ok) throw Error("Failed to load " + id);
  return { rows: validate(await r.json()), source: "Imported" };
}
const [a, b] = await Promise.all([
  snapshot("plan", plan),
  snapshot("revision", revision),
]);
const renderer = new T.WebGLRenderer({
  antialias: true,
  preserveDrawingBuffer: true,
});
renderer.setPixelRatio(Math.min(1.6, devicePixelRatio));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFShadowMap;
renderer.shadowMap.autoUpdate = false;
$("#scene").append(renderer.domElement);
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(42, 1, 0.6, 13000);
const controls = new OrbitControls(camera, renderer.domElement);
controls.maxPolarAngle = 1.53;
controls.minDistance = 40;
controls.maxDistance = 2100;
const sun = new T.DirectionalLight(0xffe7c2, 2.1),
  sky = new T.HemisphereLight(0xe4f6ff, 0xa9a4a6, 1.8);
sun.position.set(-490, 630, 230);
sun.target.position.set(0, 0, -350);
Object.assign(sun.shadow.camera, {
  left: -720,
  right: 720,
  top: 720,
  bottom: -720,
  near: 1,
  far: 2200,
});
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.normalBias = 0.24;
sun.castShadow = true;
scene.add(sun, sky, sun.target);
let dusk = false,
  stage = 0,
  terrace = false,
  trace = false,
  moving = false,
  seed = 314;
const rand = () =>
  (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
function backdrop() {
  const c = document.createElement("canvas");
  c.width = 2;
  c.height = 512;
  const ctx = c.getContext("2d"),
    g = ctx.createLinearGradient(0, 0, 0, 512);
  const tones = dusk
    ? ["#17264a", "#746393", "#ed9882", "#ffc681"]
    : ["#5698c7", "#9ed8ea", "#ffe6c6", "#fbce99"];
  tones.forEach((v, i) => g.addColorStop([0, 0.42, 0.55, 1][i], v));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 2, 512);
  scene.background?.dispose();
  scene.background = new T.CanvasTexture(c);
  scene.background.colorSpace = T.SRGBColorSpace;
  scene.fog = new T.FogExp2(
    dusk ? 0x836580 : 0xc2dedf,
    dusk ? 0.00084 : 0.00061,
  );
  sun.intensity = dusk ? 1.05 : 2.45;
  sky.intensity = dusk ? 1.12 : 2.1;
  sun.color.set(dusk ? 0xff9065 : 0xffe5bf);
  sky.color.set(dusk ? 0x939cfc : 0xd9efff);
  renderer.shadowMap.needsUpdate = true;
}
const base = new T.BoxGeometry(),
  cyl = new T.CylinderGeometry(0.5, 0.5, 1, 10),
  tree = new T.IcosahedronGeometry(0.5, 0);
const material = new T.MeshStandardMaterial({ roughness: 0.79 });
const parts = [];
function piece(x, y, z, w, h, d, color, geo = base) {
  parts.push([x, y, z, w, h, d, color, geo]);
}
function flush() {
  const group = new T.Group();
  for (const geo of [base, cyl, tree]) {
    const list = parts.filter((p) => p[7] === geo);
    if (!list.length) continue;
    const m = new T.InstancedMesh(geo, material, list.length);
    list.forEach(([x, y, z, w, h, d, c], i) => {
      m.setMatrixAt(i, new T.Matrix4().makeScale(w, h, d).setPosition(x, y, z));
      m.setColorAt(i, new T.Color(c));
    });
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
  }
  parts.length = 0;
  return group;
}
function plant(x, z) {
  const h = 3 + rand() * 5;
  piece(x, h * 0.3, z, 0.5, h * 0.6, 0.5, 0x765741, cyl);
  piece(
    x,
    h * 0.8,
    z,
    h * 0.78,
    h * 0.94,
    h * 0.76,
    [0x548263, 0x638d59, 0x32755b][Math.floor(rand() * 3)],
    tree,
  );
}
// A low waterfront apron and long open plaza at the eye-to-beacon corridor.
piece(0, -4, -300, 1060, 7.8, 760, 0x638c76);
for (let z of [0, -54, -165, -265, -355, -450, -550, -653]) {
  piece(0, 0.01, z, 1030, 0.24, 16, 0x536369);
  for (let x = -509; x < 515; x += 13)
    piece(x, 0.15, z, 5, 0.02, 0.32, 0xd3cdb3);
  for (let side of [-1, 1]) {
    piece(0, 0.22, z + side * 10, 1030, 0.42, 4, 0xcbbb9e);
    for (let x = -498; x < 510; x += 18) plant(x, z + side * 10);
  }
}
for (let x of [-270, -12, 295]) {
  piece(x, 0.17, -318, 13, 0.1, 711, 0x596568);
  for (let z = 20; z > -650; z -= 12)
    piece(x, 0.235, z, 0.35, 0.025, 5, 0xffdda4);
}
for (let i = 0; i < 110; i++) {
  const x = (i % 2 === 0 ? -1 : 1) * (321 + Math.floor(i / 20) * 34),
    z = 33 - Math.floor((i % 20) / 2) * 77;
  const h = 6 + rand() * 23;
  piece(x, h / 2, z, 24, h, 34, [0xbb9a7f, 0xe4d2b2, 0xa7bab5][i % 3]);
  piece(x, h, z, 25, 1, 35, 0xdcd8cd);
  for (let j = 3; j < h; j += 3.5) piece(x, j, z, 24.3, 1.75, 34.3, 0x516e79);
}
for (let i = 0; i < 1250; i++) {
  const x = rand() * 990 - 495,
    z = -rand() * 663;
  if (
    Math.abs(x + 12) > 12 &&
    plan.every(
      (a) =>
        Math.abs(a.east_m - x) > a.width_m / 2 + 5 ||
        Math.abs(-a.north_m - z) > a.depth_m / 2 + 5,
    ) &&
    ![54, 165, 265, 355, 450, 550, 653].some((n) => Math.abs(z + n) < 13)
  )
    plant(x, z);
}
for (const x of [-273, 292]) {
  for (let z = 20; z > -660; z -= 25) {
    piece(x, 3, z, 0.22, 6, 0.22, 0x283e49);
    piece(x, 6, z, 0.9, 0.42, 0.9, 0xffedc3);
  }
}
for (let x of [-475, -335, -175, 205, 340, 425]) {
  piece(x, 0, -713, 17, 2, 80, 0xbe9a72);
  for (let j = 0; j < 5; j++)
    piece(x + 13, 0, -687 - 14 * j, 13, 1.4, 2, 0xd6c6ac);
}
for (let i = 0; i < 95; i++) {
  const x = rand() * 3400 - 1700,
    h = 75 + rand() * 260;
  piece(x, -65, -1670 - rand() * 500, 470, h, 450, 0x325861, tree);
}
piece(-36, 23, 19, 48, 46, 44, 0x365968);
for (let i = 0; i < 13; i++)
  piece(-36, 3.55 * i, 19, 48.5, 0.4, 44.5, 0xf5ebd7);
piece(-36, 46, 19, 49, 1, 45, 0xf5ebd7);
piece(72, -2, -900, 83, 8, 50, 0x6e797e, cyl);
for (let j = 0; j < 5; j++)
  piece(
    72,
    4.6 + j * 5.2,
    -900,
    14 - j * 1.2,
    5.2,
    14 - j * 1.2,
    j % 2 ? 0xc33827 : 0xfff6dd,
    cyl,
  );
piece(72, 28, -900, 13, 1, 13, 0x233d47, cyl);
piece(72, 33, -900, 11, 2, 11, 0xc13922, cyl);
piece(72, 35, -900, 5, 3, 5, 0x2e4151, cyl);
scene.add(flush());
const beacon = new T.Mesh(
  new T.SphereGeometry(4.4, 16, 10),
  new T.MeshBasicMaterial({ color: 0xfff4a8, fog: false }),
);
beacon.position.set(...lamp);
scene.add(beacon);
const water = new T.Mesh(
  new T.PlaneGeometry(18000, 18000),
  new T.ShaderMaterial({
    uniforms: { t: { value: 0 }, night: { value: 0 } },
    vertexShader:
      "varying vec3 v;void main(){v=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(v,1.);}",
    fragmentShader: `varying vec3 v;uniform float t,night;
 void main(){
 float a=sin(.39*v.z+sin(v.x*.08+t)+t*.7)+.4*sin(v.x*.26+v.z*.74-t*.6);
 float g=smoothstep(.89,1.35,a);
 vec3 col=mix(vec3(.026,.29,.34),vec3(.014,.047,.115),night)+.025*a;
 col+=g*vec3(.26,.26,.18)*(.23+.77*exp(-abs(v.x+135.)*.008));
 col=mix(col,mix(vec3(.57,.76,.82),vec3(.32,.19,.28),night),smoothstep(600.,2200.,distance(v,cameraPosition)));
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
 }`,
  }),
);
water.rotation.x = -Math.PI / 2;
water.position.y = -1;
scene.add(water);
const towers = [],
  facades = [];
function tower(r) {
  const x = r.east_m,
    z = -r.north_m,
    h = r.height_m,
    w = r.width_m,
    d = r.depth_m,
    step = h / r.floors;
  const prop = r.status === "Proposed",
    idx = Number(r.id.slice(-2));
  const glass = prop
    ? 0xc75c30
    : [0x345971, 0x317784, 0x668c96, 0x394f69, 0x42928a][idx % 5];
  const trim = prop
    ? 0xffbb60
    : [0xefe1c8, 0xcacfd2, 0xd1bb9d, 0x87a5a9][idx % 4];

  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 1024;
  const ctx = c.getContext("2d");
  for (let j = 0; j < r.floors; j++)
    for (let k = 0; k < 14; k++) {
      const bright = rand();
      ctx.fillStyle =
        bright > 0.72 ? "#ffcd79" : bright > 0.6 ? "#ffe9b7" : "#03080a";
      ctx.fillRect(
        (k * 512) / 14 + 2,
        (j * 1024) / r.floors + 3,
        512 / 14 - 4,
        1024 / r.floors - 6,
      );
    }
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  const m = new T.MeshStandardMaterial({
    color: glass,
    emissive: 0xffe6bd,
    emissiveMap: tex,
    emissiveIntensity: 0,
    roughness: 0.27,
    metalness: 0.18,
  });
  facades.push(m);
  const skin = new T.Mesh(new T.BoxGeometry(w + 0.05, h, d + 0.05), m);
  skin.position.y = h / 2;
  skin.receiveShadow = true;
  for (let j = 0; j <= r.floors; j++) {
    const ledge = idx % 3 === 0 || j % 6 === 0;
    piece(
      0,
      j * step,
      0,
      w + (ledge ? 1.1 : 0.28),
      ledge ? 0.54 : 0.27,
      d + (ledge ? 1.1 : 0.28),
      trim,
    );
  }
  for (let k = 1; k < 14; k++) {
    const u = k / 14 - 0.5;
    const rib = k % 7 === 0 ? 1.15 : idx % 3 === 1 ? 0.44 : 0.21;
    for (const side of [-1, 1]) {
      piece(w * u, h / 2, (side * d) / 2, rib, h, 0.41, trim);
      piece((side * w) / 2, h / 2, d * u, 0.41, h, rib, trim);
    }
  }
  for (const side of [-1, 1])
    for (const dir of [-1, 1])
      piece((w / 2) * side, h / 2, (d / 2) * dir, 1.1, h, 1.1, trim);
  piece(0, 0.29, 0, w + 9, 0.55, d + 9, 0xcdbca8);
  piece(0, 4.7, 0, w + 3, 0.6, d + 3, trim);
  piece(0, h + 0.5, 0, w - 2, 1.1, d - 2, 0x69777c);
  piece(0, h + 2, 0, w * 0.42, 4, d * 0.42, trim);
  for (let j = 0; j < 4; j++)
    piece(w * 0.31, h + 1.6, (j - 1.5) * 4, 3.8, 1.6, 3.3, 0x92a2a3);
  if (idx % 4 === 0) {
    piece(0, h + 4.5, 0, w * 0.28, 1, d * 0.3, 0x405262);
    piece(0, h + 9, 0, 0.7, 10, 0.7, 0x425366, cyl);
    piece(0, h + 14, 0, 0.9, 0.9, 0.9, 0xc45c44, cyl);
  }
  const g = flush();
  g.add(skin);
  g.position.set(x, 0, z);
  g.userData = r;
  towers.push(g);
  scene.add(g);
}
a.rows.forEach(tower);
b.rows.forEach(tower);
const fleet = [];
for (let i = 0; i < 42; i++) {
  const boat = i < 5;
  piece(
    0,
    0,
    0,
    boat ? 14 : 4.7,
    boat ? 2 : 1.25,
    boat ? 5 : 2.1,
    [0xf4ece1, 0xd26c43, 0xecc63d, 0xc4d9d5][i % 4],
  );
  piece(
    0,
    boat ? 1.5 : 0.85,
    0,
    boat ? 7 : 2.6,
    boat ? 2 : 1,
    boat ? 4 : 1.85,
    boat ? 0xe9ebde : 0x2d4551,
  );
  const g = flush();
  g.position.set(
    ((i * 113) % 910) - 455,
    boat ? 0.15 : 0.96,
    boat
      ? -755 - 40 * i
      : -[54, 165, 265, 355, 450, 550, 653][i % 7] + (i % 2 ? 3 : -3),
  );
  fleet.push(g);
  scene.add(g);
}
const sight = new T.Mesh(
  new T.CylinderGeometry(1.05, 1.05, eyeDistance(), 10),
  new T.MeshBasicMaterial({
    color: 0xffcf53,
    depthTest: false,
    fog: false,
    transparent: true,
    opacity: 0.91,
  }),
);
function eyeDistance() {
  return V(...eye).distanceTo(V(...lamp));
}
sight.quaternion.setFromUnitVectors(
  V(0, 1, 0),
  V(...lamp)
    .sub(V(...eye))
    .normalize(),
);
sight.position.addVectors(V(...eye), V(...lamp)).multiplyScalar(0.5);
sight.renderOrder = 10;
scene.add(sight);
function update() {
  const year = +$("input").value;
  const selection = stage === 2 ? b : a;
  const rows = selection.rows.filter(
    (r) => stage || (r.status === "Built" && r.year <= year),
  );
  towers.forEach((g) => (g.visible = rows.includes(g.userData)));
  const block = obstruction(rows);
  $("#report").textContent = block
    ? block.name + " blocks the beacon"
    : "Lighthouse in view";
  $("#source").textContent =
    selection.source +
    " · " +
    rows.length +
    " towers · " +
    (terrace ? "Terrace" : "Aerial");
  $("output").textContent = stage ? "2030" : year;
  $("input").disabled = !!stage;
  document
    .querySelectorAll("nav button")
    .forEach((el, i) => el.classList.toggle("on", i === stage));
  $("#view").textContent = terrace ? "Aerial" : "Terrace";
  $("#night").textContent = dusk ? "Daylight" : "Dusk";
  $("#line").classList.toggle("on", trace);
  sight.visible = trace && !terrace;
  $("#card").hidden = true;
  renderer.shadowMap.needsUpdate = true;
}
const look = V(0, 36, -355),
  aerial = V(315, 308, 190);
function setCamera() {
  controls.enabled = !terrace;
  controls.target.copy(terrace ? V(...lamp) : look);
  camera.position.copy(terrace ? V(...eye) : aerial);
  camera.fov = terrace ? 28 : 42;
  camera.updateProjectionMatrix();
  camera.lookAt(controls.target);
  if (!terrace) controls.update();
  update();
}
let start = 0;
$("#flight").onclick = () => {
  terrace = false;
  moving = true;
  controls.enabled = false;
  start = performance.now();
  update();
};
$("#view").onclick = () => {
  moving = false;
  terrace = !terrace;
  setCamera();
};
$("#night").onclick = () => {
  dusk = !dusk;
  backdrop();
  facades.forEach((m) => (m.emissiveIntensity = dusk ? 1.6 : 0.04));
  water.material.uniforms.night.value = +dusk;
  update();
};
$("#line").onclick = () => {
  trace = !trace;
  if (terrace) {
    terrace = false;
    moving = false;
    setCamera();
  }
  update();
};
document.querySelectorAll("nav button").forEach(
  (el, i) =>
    (el.onclick = () => {
      stage = i;
      $("input").value = 2026;
      update();
    }),
);
$("input").oninput = update;
const ray = new T.Raycaster();
let down;
renderer.domElement.onpointerdown = (e) => (down = [e.clientX, e.clientY]);
renderer.domElement.onpointerup = (e) => {
  if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return;
  ray.setFromCamera(
    new T.Vector2(
      (e.clientX / innerWidth) * 2 - 1,
      1 - (e.clientY / innerHeight) * 2,
    ),
    camera,
  );
  const r = ray.intersectObjects(
    towers.filter((g) => g.visible),
    true,
  )[0]?.object.parent.userData;
  $("#card").hidden = !r;
  if (r) {
    const card = $("#card");
    card.replaceChildren();
    for (const [tag, str] of [
      ["small", r.id + " · " + r.status],
      ["strong", r.name],
      ["div", r.use + " · " + r.year],
      ["div", r.height_m + " m · " + r.floors + " floors"],
      ["div", "E " + r.east_m + " m / N " + r.north_m + " m"],
    ]) {
      const el = document.createElement(tag);
      el.textContent = str;
      card.append(el);
    }
  }
};
$("#card").onclick = () => ($("#card").hidden = true);
window.addEventListener("keydown", (e) => {
  if (e.key === "h") document.body.classList.toggle("clean");
});
function resize() {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
}
window.onresize = resize;
resize();
backdrop();
setCamera();
renderer.setAnimationLoop((time) => {
  const t = time * 0.001;
  if (moving) {
    const f = Math.min(1, Math.max(0, (time - start) / 5500)),
      p = f * f * (3 - 2 * f);
    camera.position.copy(aerial).lerp(V(...eye), p);
    camera.position.y += Math.sin(Math.PI * p) * 44;
    camera.lookAt(look.clone().lerp(V(...lamp), p));
    camera.fov = 42 - p * 14;
    camera.updateProjectionMatrix();
    if (f >= 1) {
      moving = false;
      terrace = true;
      setCamera();
    }
  }
  water.material.uniforms.t.value = t;
  fleet.forEach(
    (g, i) =>
      (g.position.x =
        (i % 2 ? 1 : -1) *
        (((i * 113 + t * (i < 5 ? 4 : 11 + (i % 6))) % 930) - 465)),
  );
  renderer.render(scene, camera);
});
