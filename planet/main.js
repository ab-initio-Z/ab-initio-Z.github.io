// 星球設計：畫面、操作、復原與檔案。
// 地形在 terrain.js，擺的東西在 props.js 和 models.js，海、大氣、星環等外觀在 look.js。
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { TAU, randomFrom } from "../drift/models/kit.js";
import * as land from "./terrain.js";
import * as props from "./props.js";
import * as sky from "./look.js";
import { createPicker } from "./picker.js";

const $ = (id) => document.getElementById(id);
const canvas = $("view");
const { KINDS } = props;
const STORE = "planet-design";

const TOUCH = matchMedia("(pointer: coarse)").matches;
const TOOLS = {
  raise: ["升高", "按住拖曳，把地面推高。從海上開始也可以，會長出新的陸地。"],
  lower: ["降低", "按住拖曳，把地面壓低。壓到海面下就變成海。"],
  smooth: ["磨平", "按住拖曳，讓起伏變和緩。"],
  flat: ["整平", "按住的地方是多高，拖過的地方就變多高。"],
  crater: ["隕石坑", "點一下撞出一個坑，筆刷越大坑越大。"],
  paint: ["塗地面", "選一種地面再塗。「自動」會依高度和坡度決定。"],
  put: ["擺東西", "選一種東西，點一下擺一個，拖曳會連續擺。"],
  pick: ["選取", `點一個東西，可以拖動、轉向、縮放或刪除。${TOUCH ? "" : "按住 Shift 再點或拖出方框，可以選很多個。"}`],
  erase: ["擦掉", "拖過的地方，擺的東西會消失，地形不變。"],
  look: ["轉視角", "拖曳轉動視角。"],
};
const MOVE = TOUCH ? "兩指可以隨時轉視角和縮放。" : "右鍵拖曳轉視角，滾輪縮放。";
const state = { tool: "raise", ground: 0, kind: "pine", chosen: [], style: "green", space: false };

// ---------- 畫面 ----------

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x050a1a);
const camera = new THREE.PerspectiveCamera(45, 1, 0.5, 2400);
camera.position.set(0, 26, 72);

const controls = new OrbitControls(camera, canvas);
controls.enablePan = false; // 星球一直在正中央
controls.touches.TWO = THREE.TOUCH.DOLLY_ROTATE;

const fill = new THREE.HemisphereLight(0xd6e6ff, 0x5a6a90);
const sun = new THREE.DirectionalLight(0xfff0dc);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
scene.add(fill, sun, land.mesh, props.group, sky.group);

// 四面八方的星星：大多是藍白色，混一些紫色和紅色
const random = randomFrom(20261224);
const starAt = [], starColor = [], tint = new THREE.Color();
for (let i = 0; i < 2600; i++) {
  const a = random() * TAU, y = random() * 2 - 1, w = Math.sqrt(1 - y * y), pick = random();
  starAt.push(w * Math.sin(a) * 1200, y * 1200, w * Math.cos(a) * 1200);
  tint.set(pick < 0.8 ? 0xbcd0ff : pick < 0.9 ? 0xb58cff : 0xff8f86).multiplyScalar(0.15 + 0.85 * random() ** 3).toArray(starColor, i * 3);
}
scene.add(new THREE.Points(new THREE.BufferGeometry()
  .setAttribute("position", new THREE.Float32BufferAttribute(starAt, 3)).setAttribute("color", new THREE.Float32BufferAttribute(starColor, 3)),
new THREE.PointsMaterial({ vertexColors: true, size: 2, sizeAttenuation: false })));

function setLight(space) {
  state.space = space;
  fill.intensity = space ? 0.22 : 1.5;
  sun.intensity = space ? 3.2 : 2.4;
  $("light").setAttribute("aria-checked", space);
}

// 太空光線的太陽固定在一邊；平常的光跟著鏡頭走，哪一面都看得清楚
const sunAt = new THREE.Vector3();
function moveSun(from = camera) {
  if (state.space) sunAt.set(-0.8, 0.35, 0.5).normalize();
  else sunAt.set(-0.6, 0.75, 1).applyQuaternion(from.quaternion).normalize();
  sun.position.copy(sunAt).multiplyScalar(land.shape.radius * 4);
}

// 大小改變時，鏡頭範圍和影子範圍也要跟著變
function fit() {
  const R = land.shape.radius, s = sun.shadow.camera, wide = R * (sky.look.ring ? 2.6 : 1.75);
  controls.minDistance = R * 1.75;
  controls.maxDistance = R * 9;
  if (s.right !== wide) {
    Object.assign(s, { left: -wide, right: wide, top: wide, bottom: -wide, near: R, far: R * 7 });
    s.updateProjectionMatrix();
    sun.shadow.normalBias = wide / 400;
  }
}

// 筆刷和選取的範圍：貼著地面的圈
const RING = 72;
const ring = new THREE.LineLoop(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(new Float32Array(RING * 3), 3)),
  new THREE.LineBasicMaterial({ depthTest: false, transparent: true, fog: false, toneMapped: false }));
// 選取的圈：亮色在內、深色在外，什麼顏色的地面上都看得到。全部放在同一個模型裡，選幾百個也只畫一次
const SIDES = 36, EDGES = [-0.14, 0.03, 0.03, 0.14]; // 一圈幾段；四條邊離圈多遠（公尺）
const VERTS = SIDES * EDGES.length, CORNERS = SIDES * 12;
const mark = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, depthTest: false, transparent: true, fog: false, toneMapped: false }));
{
  const index = [], color = [], bright = new THREE.Color(0xffd48a).toArray(), dark = new THREE.Color(0x14182c).toArray();
  for (let n = 0; n < props.MAX; n++) for (let i = 0; i < SIDES; i++) {
    const a = n * VERTS + i * 4, b = n * VERTS + (i + 1) % SIDES * 4;
    for (const e of [0, 2]) index.push(a + e, a + e + 1, b + e, b + e, a + e + 1, b + e + 1);
    color.push(...bright, ...bright, ...dark, ...dark);
  }
  mark.geometry.setIndex(index).setAttribute("color", new THREE.Float32BufferAttribute(color, 3))
    .setAttribute("position", new THREE.BufferAttribute(new Float32Array(props.MAX * VERTS * 3), 3));
}
// 星球背面的圈不要透過來
mark.material.onBeforeCompile = (shader) => {
  shader.vertexShader = shader.vertexShader.replace("void main() {", "varying float vFront;\nvoid main() {\n  vFront = dot(position, cameraPosition - position);");
  shader.fragmentShader = shader.fragmentShader.replace("void main() {", "varying float vFront;\nvoid main() {\n  if (vFront < 0.0) discard;");
};
for (const line of [ring, mark]) {
  line.frustumCulled = false;
  line.renderOrder = 5;
  line.visible = false;
}
scene.add(ring, mark);
const along = new THREE.Vector3(), side = new THREE.Vector3(), dot = new THREE.Vector3(), dotAt = new THREE.Vector3();
// 讓 along、side 成為 d 這個位置地面上的兩個方向
function lay(d) {
  along.set(0, 1, 0);
  if (Math.abs(d.y) > 0.9) along.set(1, 0, 0);
  along.cross(d).normalize();
  side.crossVectors(d, along);
}
const around = (d, angle, a) => dot.copy(d).multiplyScalar(Math.cos(angle)).addScaledVector(along, Math.sin(angle) * Math.cos(a)).addScaledVector(side, Math.sin(angle) * Math.sin(a));
function drawRing(d, size) {
  const p = ring.geometry.attributes.position;
  lay(d);
  for (let i = 0; i < RING; i++) {
    around(d, size / land.shape.radius, i * TAU / RING);
    dot.multiplyScalar(land.surfaceAt(dot) + 0.12);
    p.setXYZ(i, dot.x, dot.y, dot.z);
  }
  p.needsUpdate = true;
  ring.visible = true;
}
function drawMarks() {
  const p = mark.geometry.attributes.position, R = land.shape.radius;
  let at = 0;
  for (const item of state.chosen) {
    const size = KINDS[item.kind].radius * item.size;
    lay(dotAt.copy(item));
    for (let i = 0; i < SIDES; i++) {
      const high = land.surfaceAt(around(dotAt, size / R, i * TAU / SIDES)) + 0.12;
      for (const edge of EDGES) {
        around(dotAt, (size + edge) / R, i * TAU / SIDES).multiplyScalar(high);
        p.setXYZ(at++, dot.x, dot.y, dot.z);
      }
    }
  }
  p.clearUpdateRanges();
  p.addUpdateRange(0, at * 3);
  p.needsUpdate = true;
  mark.geometry.setDrawRange(0, state.chosen.length * CORNERS);
}

// ---------- 復原、自動儲存 ----------

let past = [], now = -1, dirtyLand = true, dirtyItems = true, dirtyLook = true, dirtyMarks = true;
const snapshot = () => ({
  heights: land.heights.slice(), ground: land.ground.slice(), items: props.items.map((i) => ({ ...i })),
  shape: { ...land.shape }, colors: { ...land.colors }, look: { ...sky.look }, style: state.style,
});

function restore(s) {
  land.heights.set(s.heights);
  land.ground.set(s.ground);
  props.setItems(s.items.map((i) => ({ ...i })));
  Object.assign(land.shape, s.shape);
  Object.assign(land.colors, s.colors);
  Object.assign(sky.look, s.look);
  state.style = s.style;
  changed();
}

// 整顆星球都換過：重新計算，並讓面板顯示目前的設定
function changed() {
  choose([]);
  dirtyLand = dirtyItems = true;
  showLook();
}

function commit() {
  past.length = now + 1;
  past.push(snapshot());
  if (past.length > 60) past.shift();
  now = past.length - 1;
  afterChange();
}

function step(by) {
  if (stroke || !past[now + by]) return;
  now += by;
  restore(past[now]);
  afterChange();
}

function afterChange() {
  $("undo").disabled = now <= 0;
  $("redo").disabled = now >= past.length - 1;
  const { land: part, top } = land.measure();
  $("stats").textContent = `直徑 ${land.shape.radius * 2} 公尺｜陸地 ${Math.round(part * 100)}%｜最高 ${top.toFixed(1)} 公尺｜擺了 ${props.items.length} 個`;
  remember();
}

function remember() {
  try { localStorage.setItem(STORE, JSON.stringify(toFile())); }
  catch { say("這個瀏覽器不能自動儲存，記得存成檔案。"); }
}

// ---------- 檔案 ----------

const round = (n, by) => Math.round(n * by) / by;
const toFile = () => ({
  type: "planet", version: 1, name: $("name").value.trim(), style: state.style,
  shape: { ...land.shape }, colors: { ...land.colors }, look: { ...sky.look },
  heights: Array.from(land.heights, (h) => round(h, 1e4)),
  ground: Array.from(land.ground).join(""),
  items: props.items.map((i) => ({ ...i, x: round(i.x, 1e5), y: round(i.y, 1e5), z: round(i.z, 1e5), turn: round(i.turn, 1000), size: round(i.size, 100) })),
});

// 檢查過才套用，壞掉的檔案不會動到目前的星球
const between = (n, lo, hi) => Number.isFinite(n) && n >= lo && n <= hi;
const isColor = (c) => typeof c === "string" && /^#[0-9a-f]{6}$/i.test(c);
function fromFile(data) {
  const { shape, look, colors } = data ?? {};
  const good = data?.type === "planet" && data.version === 1 && Object.hasOwn(sky.STYLES, data.style)
    && shape && between(shape.radius, 10, 40) && (shape.sea === land.NO_SEA || between(shape.sea, -0.2, 0.25))
    && colors && Object.keys(land.colors).every((k) => isColor(colors[k]))
    && look && Object.entries(sky.look).every(([k, now]) => (typeof now === "number" ? between(look[k], ...sky.LIMITS[k])
      : typeof now === "boolean" ? typeof look[k] === "boolean" : isColor(look[k])))
    && Array.isArray(data.heights) && data.heights.length === land.POINTS && data.heights.every(Number.isFinite)
    && typeof data.ground === "string" && data.ground.length === land.FACES && /^[0-4]*$/.test(data.ground)
    && Array.isArray(data.items) && data.items.length <= props.MAX
    && data.items.every((i) => i && Object.hasOwn(KINDS, i.kind) && [i.x, i.y, i.z, i.turn].every(Number.isFinite)
      && Math.abs(Math.hypot(i.x, i.y, i.z) - 1) < 0.001 && between(i.size, 0.4, 2.5) && Number.isInteger(i.look) && between(i.look, 0, props.looks - 1));
  if (!good) throw new Error("格式不對");
  const only = (from, like) => Object.fromEntries(Object.keys(like).map((k) => [k, from[k]])); // 不認得的欄位不要帶進來
  Object.assign(land.shape, only(shape, land.shape));
  Object.assign(land.colors, only(colors, land.colors));
  Object.assign(sky.look, only(look, sky.look));
  land.setHeights(data.heights);
  land.ground.set(Array.from(data.ground, Number));
  props.setItems(data.items.map(({ kind, x, y, z, turn, size, look: n }) => ({ kind, x, y, z, turn, size, look: n })));
  state.style = data.style;
  $("name").value = String(data.name ?? "").slice(0, 40);
  changed();
}

function download(blob, ending) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = (($("name").value.trim() || "planet").replace(/[\\/:*?"<>|]/g, "_")) + ending;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
  say(`已匯出 ${link.download}`);
}

async function exportGlb() {
  $("glb").disabled = true;
  try {
    refresh();
    const { GLTFExporter } = await import("three/addons/exporters/GLTFExporter.js");
    const solid = new THREE.MeshStandardMaterial({ name: "planet", vertexColors: true, roughness: 0.85 });
    const glow = new THREE.MeshBasicMaterial({ name: "glow", vertexColors: true });
    const root = new THREE.Group();
    root.name = "planet";
    const ground = new THREE.Mesh(land.geometry, solid);
    ground.name = "terrain";
    root.add(ground, ...props.separate(solid, glow), ...sky.separate(solid));
    const bytes = await new GLTFExporter().parseAsync(root, { binary: true });
    download(new Blob([bytes], { type: "model/gltf-binary" }), ".glb");
  } catch (e) {
    console.error(e);
    say("匯出失敗，請確認網路後再試一次。");
  }
  $("glb").disabled = false;
}

// ---------- 整顆星球 ----------

const inMeters = (item, d) => Math.hypot(item.x - d.x, item.y - d.y, item.z - d.z) * land.shape.radius;

function randomPlanet(seed) {
  const style = sky.STYLES[state.style], R = land.shape.radius;
  land.generate(seed, Number($("rough").value) / 100, style.craters);
  const r = randomFrom(seed + 1), list = [], d = new THREE.Vector3(), next = new THREE.Vector3();
  const sea = land.hasSea() ? land.shape.sea : 0;
  const wanted = Math.min(Math.round(R * R / 3.2), 420);
  for (let n = 0; n < wanted * 5 && list.length < wanted; n++) {
    const y = r() * 2 - 1, a = r() * TAU, w = Math.sqrt(1 - y * y);
    d.set(w * Math.sin(a), y, w * Math.cos(a));
    const h = land.radiusAt(d) / R - 1 - sea;
    if (land.hasSea() && h * R < 0.3 || land.onPath(d)) continue; // 不擋住步道
    next.set(d.x + 0.5 / R, d.y + 0.5 / R, d.z - 0.5 / R).normalize();
    if (Math.abs(land.radiusAt(next) - land.radiusAt(d)) > 0.45) continue; // 太陡
    if (r() < 0.35 && h < 0.03) continue; // 低地空曠一點
    const kinds = style.plants[h < 0.03 ? "shore" : h > 0.22 ? "peak" : "plain"];
    const kind = kinds[Math.floor(r() * kinds.length)];
    if (list.some((o) => inMeters(o, d) < (KINDS[o.kind].radius + KINDS[kind].radius) * 0.8)) continue;
    list.push({ kind, x: d.x, y: d.y, z: d.z, turn: r() * TAU, size: round(0.6 + r() * 0.4, 20), look: Math.floor(r() * props.looks) });
  }
  props.setItems(list);
  changed();
}

// ---------- 工具 ----------

let stroke = null; // 正在畫的一筆
let lastPointer = null;
const raycaster = new THREE.Raycaster();
const point = new THREE.Vector3();
const level = new THREE.Sphere();
const SCULPT = ["raise", "lower", "smooth", "flat"];
const radiusNow = () => (state.tool === "put" ? KINDS[state.kind].radius : Number($("radius").value));

function aim(e) {
  const box = canvas.getBoundingClientRect();
  raycaster.setFromCamera(new THREE.Vector2((e.clientX - box.left) / box.width * 2 - 1, 1 - (e.clientY - box.top) / box.height * 2), camera);
}

// 游標指到的方向。捏地形時沿著一開始的高度移動，地面升起來筆刷才不會往鏡頭跑
function locate() {
  if (stroke?.level === undefined) return land.hit(raycaster.ray, point);
  level.radius = stroke.level;
  return raycaster.ray.intersectSphere(level, point)?.normalize() ?? null;
}

const onLand = (d) => !land.hasSea() || land.radiusAt(d) > land.seaRadius() + 0.1;

function put(d) {
  const info = KINDS[state.kind];
  if (props.items.length >= props.MAX) return say(`最多擺 ${props.MAX} 個東西。`);
  if (info.dry && !onLand(d)) return say(`${info.name}要放在陸地上。`);
  props.items.push({ kind: state.kind, x: d.x, y: d.y, z: d.z, turn: Math.random() * TAU, size: round(0.75 + Math.random() * 0.35, 20), look: Math.floor(Math.random() * props.looks) });
  stroke.last = props.items.at(-1);
  stroke.changed = dirtyItems = true;
}

function begin(e) {
  aim(e);
  const { tool } = state;
  if (tool === "look") return;
  if (tool === "pick") {
    const item = props.pick(raycaster);
    if (e.shiftKey) { // 放開時才知道是點一下還是拉方框
      stroke = { item, box: true, sx: e.clientX, sy: e.clientY };
      return;
    }
    if (!item) return choose([]);
    if (!state.chosen.includes(item)) choose([item]);
    const at = land.hit(raycaster.ray, point);
    // 記住從抓的位置到東西腳下要轉多少，拖動時才不會跳一下
    const away = new THREE.Quaternion();
    if (at) away.setFromUnitVectors(at, dotAt.copy(item));
    stroke = { item, away, from: state.chosen.map((i) => ({ ...i })), sx: e.clientX, sy: e.clientY };
    return;
  }
  const at = land.hit(raycaster.ray, point);
  if (!at) return;
  stroke = {};
  if (SCULPT.includes(tool)) stroke.level = land.surfaceAt(at);
  if (tool === "flat") stroke.goal = land.radiusAt(at) / land.shape.radius - 1;
  if (tool === "put") put(at);
  else if (tool === "crater") {
    land.crater(at, radiusNow() / 1.6, radiusNow() * 0.18 * (0.4 + Number($("power").value) / 8));
    stroke.changed = dirtyLand = dirtyItems = true;
  } else work(1 / 30);
}

// 按住時每一格執行一次
function work(dt) {
  const at = locate();
  if (!at) return;
  const { tool } = state, radius = radiusNow(), power = Number($("power").value);
  if (SCULPT.includes(tool)) {
    land.brush(tool, at, radius, tool === "smooth" || tool === "flat" ? power * 1.6 * dt : power * 1.8 * dt, stroke.goal);
    stroke.changed = dirtyLand = dirtyItems = true;
  } else if (tool === "paint") {
    land.paint(state.ground, at, radius);
    stroke.changed = dirtyLand = true;
  } else if (tool === "erase") {
    const left = props.items.filter((i) => inMeters(i, at) > radius);
    if (left.length === props.items.length) return;
    props.setItems(left);
    stroke.changed = dirtyItems = true;
  } else if (tool === "put") {
    if (stroke.last && inMeters(stroke.last, at) > KINDS[state.kind].radius * 1.7) put(at);
  }
}

// 把 from 裡的東西繞著球心一起轉到新位置，彼此的距離和方向都不變
const move = new THREE.Quaternion(), upright = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
function moveAll(items, from, start, end) {
  move.setFromUnitVectors(start, end);
  for (const [n, item] of items.entries()) {
    const old = from[n];
    dot.copy(old);
    const facing = new THREE.Quaternion().setFromUnitVectors(UP, dot).premultiply(move);
    const { x, y, z } = dot.applyQuaternion(move).normalize();
    facing.premultiply(upright.setFromUnitVectors(UP, dot).invert());
    Object.assign(item, { x, y, z, turn: old.turn + 2 * Math.atan2(facing.y, facing.w) });
  }
}

function drag(e) {
  if (stroke?.sx === undefined) return;
  if (!stroke.moved && Math.hypot(e.clientX - stroke.sx, e.clientY - stroke.sy) < 5) return;
  stroke.moved = true;
  if (stroke.box) return showBox(e);
  const at = land.hit(raycaster.ray, point);
  if (!at) return;
  const held = stroke.from[state.chosen.indexOf(stroke.item)];
  moveAll(state.chosen, stroke.from, dotAt.copy(held), at.applyQuaternion(stroke.away).normalize());
  stroke.changed = dirtyItems = true;
}

function showBox(e) {
  const box = canvas.getBoundingClientRect(), x = [stroke.sx, e.clientX].sort((a, b) => a - b), y = [stroke.sy, e.clientY].sort((a, b) => a - b);
  stroke.area = { x, y };
  Object.assign($("box").style, { left: `${x[0] - box.left}px`, top: `${y[0] - box.top}px`, width: `${x[1] - x[0]}px`, height: `${y[1] - y[0]}px` });
  $("box").hidden = false;
}

// 方框裡看得到的東西。背面的不算
function inBox({ x, y }) {
  const box = canvas.getBoundingClientRect(), at = new THREE.Vector3(), eye = new THREE.Vector3();
  camera.updateMatrixWorld();
  return props.items.filter((item) => {
    at.copy(props.place(item).position);
    if (eye.subVectors(camera.position, at).dot(at) < 0) return false;
    at.addScaledVector(dot.copy(item), KINDS[item.kind].radius * item.size).project(camera); // 大約在東西的中間
    const px = box.left + (at.x + 1) / 2 * box.width, py = box.top + (1 - at.y) / 2 * box.height;
    return px >= x[0] && px <= x[1] && py >= y[0] && py <= y[1];
  });
}

function finish() {
  const done = stroke;
  stroke = null;
  $("box").hidden = true;
  if (!done) return;
  const { item } = done;
  if (done.box) {
    if (done.area) choose([...new Set([...state.chosen, ...inBox(done.area)])]);
    else if (item) choose(state.chosen.includes(item) ? state.chosen.filter((i) => i !== item) : [...state.chosen, item]);
  } else if (item) choose(done.moved ? state.chosen : [item]); // 在一群裡只點一下，就改成只選它
  if (done.changed) commit();
}

function cancel() {
  if (stroke?.changed) restore(past[now]);
  stroke = null;
  $("box").hidden = true;
}

const fingers = new Set();
canvas.addEventListener("pointerdown", (e) => {
  fingers.add(e.pointerId);
  lastPointer = e;
  if (fingers.size > 1) return cancel(); // 第二根手指放上來是要轉視角
  if (e.button === 0) begin(e);
});
canvas.addEventListener("pointermove", (e) => {
  if (fingers.size > 1) return;
  lastPointer = e;
  aim(e);
  drag(e);
});
addEventListener("pointerup", (e) => {
  fingers.delete(e.pointerId);
  if (e.button === 0) finish();
  if (e.pointerType === "touch") lastPointer = null;
});
addEventListener("pointercancel", (e) => { fingers.delete(e.pointerId); cancel(); lastPointer = null; });
canvas.addEventListener("pointerleave", () => { if (!stroke) lastPointer = null; });
canvas.addEventListener("contextmenu", (e) => e.preventDefault());
addEventListener("blur", () => { fingers.clear(); finish(); });

// 鍵盤：畫面有焦點時可以轉視角，並在畫面中央使用工具
const ball = new THREE.Spherical(), arm = new THREE.Vector3();
canvas.addEventListener("keydown", (e) => {
  const turn = { ArrowLeft: [-0.1, 0, 1], ArrowRight: [0.1, 0, 1], ArrowUp: [0, -0.08, 1], ArrowDown: [0, 0.08, 1], "+": [0, 0, 0.9], "=": [0, 0, 0.9], "-": [0, 0, 1.1] }[e.key];
  if (turn && !e.ctrlKey && !e.metaKey) {
    e.preventDefault();
    ball.setFromVector3(arm.subVectors(camera.position, controls.target));
    ball.theta += turn[0];
    ball.phi = THREE.MathUtils.clamp(ball.phi + turn[1], 0.05, Math.PI - 0.05);
    ball.radius = THREE.MathUtils.clamp(ball.radius * turn[2], controls.minDistance, controls.maxDistance);
    camera.position.setFromSpherical(ball).add(controls.target);
    controls.update();
  } else if (e.key === "Enter" && !stroke) {
    e.preventDefault();
    camera.updateMatrixWorld();
    const box = canvas.getBoundingClientRect();
    lastPointer = { clientX: box.left + box.width / 2, clientY: box.top + box.height / 2, shiftKey: e.shiftKey };
    begin(lastPointer);
    if (stroke && SCULPT.includes(state.tool)) work(0.2);
    finish();
  }
});
addEventListener("keydown", (e) => {
  if (e.target.matches("input[type=text], input[type=number]")) return;
  const key = e.key.toLowerCase();
  if ((e.ctrlKey || e.metaKey) && (key === "z" || key === "y")) {
    e.preventDefault();
    step(key === "y" || e.shiftKey ? 1 : -1);
  } else if ((key === "delete" || key === "backspace") && state.chosen.length && !stroke) removeChosen();
});

// ---------- 面板 ----------

const tabs = [...$("tabs").children];
function openTab(tab) {
  for (const t of tabs) {
    t.setAttribute("aria-selected", t === tab);
    t.tabIndex = t === tab ? 0 : -1;
    $(t.getAttribute("aria-controls")).hidden = t !== tab;
  }
  $("panel").scrollTop = 0;
}
for (const [n, tab] of tabs.entries()) {
  tab.onclick = () => openTab(tab);
  tab.onkeydown = (e) => {
    const to = { ArrowLeft: n - 1, ArrowRight: n + 1, Home: 0, End: tabs.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    const next = tabs[(to + tabs.length) % tabs.length];
    openTab(next);
    next.focus();
  };
}

let hintTimer;
function say(text) {
  $("hint").textContent = text;
  clearTimeout(hintTimer);
  hintTimer = setTimeout(() => ($("hint").textContent = TOOLS[state.tool][1] + MOVE), 4000);
}

function choice(parent, entries, current, pick) {
  for (const [value, text] of entries) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = text;
    button.setAttribute("aria-pressed", value === current);
    button.onclick = () => {
      for (const b of parent.children) b.setAttribute("aria-pressed", b === button);
      pick(value);
    };
    parent.append(button);
  }
}

function setTool(tool) {
  state.tool = tool;
  if (tool !== "pick") choose([]);
  $("groundRow").hidden = tool !== "paint";
  $("kindRow").hidden = tool !== "put";
  $("radiusRow").hidden = ["put", "pick", "look"].includes(tool);
  $("powerRow").hidden = !SCULPT.includes(tool) && tool !== "crater";
  const look = tool === "look";
  controls.mouseButtons = { LEFT: look ? THREE.MOUSE.ROTATE : null, MIDDLE: THREE.MOUSE.PAN, RIGHT: THREE.MOUSE.ROTATE };
  controls.touches.ONE = look ? THREE.TOUCH.ROTATE : null;
  canvas.style.cursor = look ? "grab" : tool === "pick" ? "pointer" : "crosshair";
  clearTimeout(hintTimer);
  $("hint").textContent = TOOLS[tool][1] + MOVE;
}

// 選一個時，拉桿是它的方向和大小；選很多個時，拉桿是每一個再多轉多少、放大幾倍
let base = [];
function choose(items) {
  const [item] = items, many = items.length > 1;
  state.chosen = items;
  base = items.map(({ turn, size }) => (many ? { turn, size } : { turn: 0, size: 1 }));
  dirtyMarks = true;
  $("chosen").hidden = !item;
  if (!item) return;
  $("chosenName").textContent = many ? `選取了 ${items.length} 個` : `選取中：${KINDS[item.kind].name}`;
  $("turnLabel").textContent = many ? "每個再轉" : "方向";
  $("sizeLabel").textContent = many ? "每個縮放" : "大小";
  $("copy").textContent = many ? `複製 ${items.length} 個` : "複製一個";
  $("remove").textContent = many ? `刪除 ${items.length} 個` : "刪除";
  $("turn").value = many ? 0 : Math.round(THREE.MathUtils.radToDeg(THREE.MathUtils.euclideanModulo(item.turn, TAU)) / 5) * 5 % 360;
  $("size").value = many ? 1 : item.size;
  label();
}

function removeChosen() {
  const gone = new Set(state.chosen);
  props.setItems(props.items.filter((i) => !gone.has(i)));
  choose([]);
  dirtyItems = true;
  commit();
}

function label() {
  $("radiusValue").textContent = `${$("radius").value} 公尺`;
  $("powerValue").textContent = $("power").value;
  for (const id of ["rough", "air"]) $(`${id}Value`).textContent = `${$(id).value}%`;
  $("wideValue").textContent = `${$("wide").value} 公尺`;
  $("seaLevelValue").textContent = `${$("seaLevel").value > 0 ? "+" : ""}${$("seaLevel").value}%`;
  $("cloudsValue").textContent = `${$("clouds").value} 朵`;
  $("moonsValue").textContent = `${$("moons").value} 顆`;
  $("tiltValue").textContent = `${$("tilt").value}°`;
  $("turnValue").textContent = `${$("turn").value}°`;
  $("sizeValue").textContent = `${Math.round($("size").value * 100)}%`;
}

choice($("tools"), Object.entries(TOOLS).map(([k, v]) => [k, v[0]]), state.tool, setTool);
choice($("groundRow"), [[0, "自動"], [1, "平原"], [2, "低地"], [3, "岩壁"], [4, "山頂"]], 0, (v) => (state.ground = v));
choice($("kindRow"), Object.entries(KINDS).map(([k, v]) => [k, v.name]), state.kind, (v) => (state.kind = v));
for (const input of document.querySelectorAll("input[type=range]")) input.addEventListener("input", label);
$("turn").addEventListener("input", () => {
  for (const [n, item] of state.chosen.entries()) item.turn = base[n].turn + THREE.MathUtils.degToRad(Number($("turn").value));
  dirtyItems = true;
});
$("size").addEventListener("input", () => {
  for (const [n, item] of state.chosen.entries()) item.size = THREE.MathUtils.clamp(base[n].size * Number($("size").value), 0.4, 2.5);
  dirtyItems = true;
});
$("turn").onchange = $("size").onchange = commit;
$("undo").onclick = () => step(-1);
$("redo").onclick = () => step(1);
$("remove").onclick = removeChosen;
$("copy").onclick = () => {
  const from = state.chosen, middle = new THREE.Vector3();
  if (props.items.length + from.length > props.MAX) return say(`最多擺 ${props.MAX} 個東西，現在有 ${props.items.length} 個。`);
  for (const item of from) middle.add(dot.copy(item));
  if (middle.length() < 0.01) middle.copy(from[0]);
  middle.normalize();
  const aside = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion).cross(middle).normalize();
  const wide = Math.max(...from.map((i) => KINDS[i.kind].radius));
  const copies = from.map((i) => ({ ...i }));
  moveAll(copies, from, middle, middle.clone().addScaledVector(aside, wide * 1.5 / land.shape.radius).normalize());
  props.items.push(...copies);
  choose(copies);
  dirtyItems = true;
  commit();
};
$("random").onclick = () => { randomPlanet(Math.floor(Math.random() * 1e9)); commit(); say("換了一顆新的星球。想回到上一顆，按「復原」。"); };
$("clear").onclick = () => {
  land.heights.fill(land.hasSea() ? Math.min(land.shape.sea + 0.02, land.HIGH) : 0);
  land.ground.fill(0);
  props.setItems([]);
  changed();
  commit();
  say("已清成光滑的球。想拿回來，按「復原」。");
};

// ---------- 星球外觀 ----------

// 可以調色的部分：名稱、存在哪裡、不透明度的欄位
const COLORS = {
  plain: ["平原", land.colors], shore: ["低地", land.colors], rock: ["岩壁", land.colors], peak: ["山頂", land.colors],
  seaColor: ["海", sky.look, "seaAlpha"], airColor: ["大氣", sky.look], ringColor: ["星環", sky.look, "ringAlpha"],
};
let slotNow = "plain"; // 正在調哪一個
const picker = createPicker($("picker"), {
  input(hex, alpha) {
    const [, to, clear] = COLORS[slotNow];
    to[slotNow] = hex;
    if (alpha !== null) to[clear] = Math.round(alpha * 100);
    if (to === land.colors) dirtyLand = true; else dirtyLook = true;
    showSlots();
  },
  done() { if (JSON.stringify([past[now].colors, past[now].look]) !== JSON.stringify([land.colors, sky.look])) commit(); },
  say: (text) => say(text),
});
for (const [k, [name]] of Object.entries(COLORS)) {
  const button = document.createElement("button");
  button.type = "button";
  button.append(document.createElement("i"), name);
  button.onclick = () => { slotNow = k; showSlots(); showPicker(); };
  $("slots").append(button);
}
function showSlots() {
  for (const [n, [k, [, from, clear]]] of Object.entries(COLORS).entries()) {
    const button = $("slots").children[n];
    button.setAttribute("aria-pressed", k === slotNow);
    button.firstChild.style.setProperty("--c", from[k] + (clear ? Math.round(from[clear] * 2.55).toString(16).padStart(2, "0") : ""));
  }
}
function showPicker() {
  const [name, from, clear] = COLORS[slotNow];
  picker.show(name, from[slotNow], clear && !(slotNow === "seaColor" && sky.look.seaGlow) ? from[clear] / 100 : null); // 發光的海不透明
}
function showLook() {
  const { shape } = land, { look } = sky;
  $("wide").value = shape.radius * 2;
  if (land.hasSea()) $("seaLevel").value = Math.round(shape.sea * 100);
  for (const id of ["air", "clouds", "moons", "tilt"]) $(id).value = look[id];
  $("hasSea").setAttribute("aria-checked", land.hasSea());
  $("ring").setAttribute("aria-checked", look.ring);
  $("seaRow").hidden = !land.hasSea();
  $("tiltRow").hidden = !look.ring;
  $("seaGlow").setAttribute("aria-checked", look.seaGlow);
  showSlots();
  showPicker();
  for (const [n, k] of Object.keys(sky.STYLES).entries()) $("styles").children[n].setAttribute("aria-pressed", k === state.style);
  label();
}
const seaFromSlider = () => (land.shape.sea = Number($("seaLevel").value) / 100);
choice($("styles"), Object.entries(sky.STYLES).map(([k, v]) => [k, v.name]), state.style, (name) => {
  const { sea } = sky.STYLES[name];
  state.style = name;
  sky.useStyle(name);
  land.shape.sea = sea ?? land.NO_SEA;
  randomPlanet(Math.floor(Math.random() * 1e9));
  commit();
  say(`換成${sky.STYLES[name].name}星球。想回到上一顆，按「復原」。`);
});
$("wide").addEventListener("input", () => {
  const before = land.shape.radius;
  land.shape.radius = Number($("wide").value) / 2;
  camera.position.multiplyScalar(land.shape.radius / before); // 看起來一樣大，東西相對變小或變大
  dirtyLand = dirtyItems = true;
});
$("seaLevel").addEventListener("input", () => { seaFromSlider(); dirtyLand = dirtyItems = true; });
for (const id of ["air", "clouds", "moons", "tilt"]) $(id).addEventListener("input", () => { sky.look[id] = Number($(id).value); dirtyLook = true; });
for (const id of ["wide", "seaLevel", "air", "clouds", "moons", "tilt"]) $(id).onchange = commit;
$("seaGlow").onclick = () => { sky.look.seaGlow = !sky.look.seaGlow; changed(); commit(); };
$("hasSea").onclick = () => {
  if (land.hasSea()) land.shape.sea = land.NO_SEA; else seaFromSlider();
  changed();
  commit();
};
$("ring").onclick = () => { sky.look.ring = !sky.look.ring; changed(); commit(); };
$("light").onclick = () => setLight(!state.space);
$("name").onchange = remember;
$("save").onclick = () => download(new Blob([JSON.stringify(toFile())], { type: "application/json" }), ".planet.json");
$("open").onclick = () => $("file").click();
$("file").onchange = async () => {
  const file = $("file").files[0];
  $("file").value = "";
  if (!file) return;
  try {
    fromFile(JSON.parse(await file.text()));
    commit();
    say(`已讀取 ${file.name}`);
  } catch {
    say("讀不了這個檔案。請選「存成檔案」產生的 .planet.json。");
  }
};
$("glb").onclick = exportGlb;
$("picture").onclick = () => {
  refresh();
  ring.visible = mark.visible = false;
  renderer.render(scene, camera);
  canvas.toBlob((blob) => (blob ? download(blob, ".png") : say("圖片存不了，請再試一次。")));
};

// ---------- 開始 ----------

function refresh() {
  if (dirtyLand) land.rebuild();
  if (dirtyItems || dirtyLand) props.sync();
  if (dirtyLook || dirtyLand) { sky.apply(); fit(); }
  if (dirtyMarks || dirtyItems || dirtyLand) drawMarks();
  dirtyLand = dirtyItems = dirtyLook = dirtyMarks = false;
}

function resize() {
  const w = Math.max($("stage").clientWidth, 1), h = Math.max($("stage").clientHeight, 1);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.fov = w < h ? 60 : 45;
  camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe($("stage"));
resize();

try {
  fromFile(JSON.parse(localStorage.getItem(STORE)));
} catch {
  randomPlanet(8);
}
setTool(state.tool);
setLight(false);
label();
commit();

const still = matchMedia("(prefers-reduced-motion: reduce)");
let before = 0, clock = 0;
renderer.setAnimationLoop((time) => {
  const dt = Math.min((time - before) / 1000, 0.05);
  before = time;
  if (!still.matches) clock += dt;
  sky.drift(clock);
  controls.rotateSpeed = THREE.MathUtils.clamp(camera.position.length() / land.shape.radius / 3 - 0.35, 0.2, 1); // 靠近時轉慢一點
  controls.update();
  moveSun();
  if (lastPointer) {
    camera.updateMatrixWorld();
    aim(lastPointer);
  }
  if (stroke && state.tool !== "pick" && lastPointer) work(dt);
  refresh();
  const at = lastPointer && !["look", "pick"].includes(state.tool) ? locate() : null;
  if (at) drawRing(at, radiusNow());
  else ring.visible = false;
  mark.visible = state.chosen.length > 0;
  renderer.render(scene, camera);
});

// ---------- 場景檢測（check/） ----------

globalThis.checkScene = {
  renderer, scene, camera, skip: [ring, mark, ...sky.group.children.filter((part) => part !== sky.sea)], why: "單顆星球沒有霧",
  draw(from) {
    ring.visible = mark.visible = false;
    moveSun(from);
    renderer.render(scene, from);
  },
  land() {
    refresh();
    const wet = land.hasSea() && land.heights.some((h) => h < land.shape.sea), level = wet ? land.seaRadius() : land.shape.radius;
    const wetNear = (p) => { // 往四個方向各走 1.5 公尺，有沒有碰到海
      const d = p.clone().normalize();
      lay(d);
      return p.length() < level + 1.5 && [0, 1, 2, 3].some((n) => land.radiusAt(around(d, 1.5 / land.shape.radius, n * TAU / 4)) < level);
    };
    return {
      mesh: land.mesh, out: true, base: level, floor: wet ? level - 0.3 : 0, sea: wet ? level : -Infinity, size: land.shape.radius, from: wet ? "岸邊" : "低地",
      shore: wet ? wetNear : (p) => p.length() < level + 0.2,
      items: props.items.map((i) => ({ kind: i.kind, at: props.place(i).position.clone(), radius: KINDS[i.kind].radius * i.size })),
    };
  },
};
dispatchEvent(new Event("checkscene"));
