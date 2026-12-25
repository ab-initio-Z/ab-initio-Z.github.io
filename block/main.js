// 大陸板塊設計：一塊方形地形的畫面、操作、復原與檔案。
// 地形在 terrain.js，風格在 styles.js，擺的東西在 props.js。
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { TAU, randomFrom } from "../drift/models/kit.js";
import { createPicker } from "../planet/picker.js";
import * as land from "./terrain.js";
import * as props from "./props.js";
import { STYLES } from "./styles.js";

const $ = (id) => document.getElementById(id);
const canvas = $("view");
const { KINDS } = props;
const { clamp, degToRad, radToDeg, euclideanModulo } = THREE.MathUtils;
const STORE = "block-design";

const TOUCH = matchMedia("(pointer: coarse)").matches;
const TOOLS = {
  raise: ["升高", "按住拖曳，把地面推高。"],
  lower: ["降低", "按住拖曳，把地面壓低。壓到水面下就會有水。"],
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
const LOOKING = TOUCH ? "拖曳轉視角，兩指縮放。" : "拖曳轉視角，滾輪縮放。";
const GOTO = "想動手改，按「捏塑」。";

// make 是產生這塊地形用的設定；look 是水和背景的樣子
const make = { land: "island", style: "green", seed: 8, rough: 50, density: 40 };
const look = { sea: "#1f8fb0", seaAlpha: 68, seaGlow: false, back: "#0a1836" };
const state = { tool: "raise", ground: 0, kind: "pine", chosen: [], page: "land", edited: false };
// 捏塑以外的分頁，拖曳一律是轉視角，才不會不小心改到地形
const toolNow = () => (state.page === "shape" ? state.tool : "look");

// ---------- 畫面 ----------

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
scene.background = new THREE.Color();
const camera = new THREE.PerspectiveCamera(40, 1, 0.5, 2400);
const controls = new OrbitControls(camera, canvas);
controls.maxPolarAngle = Math.PI / 2 - 0.02;
controls.touches.TWO = THREE.TOUCH.DOLLY_ROTATE;
const fill = new THREE.HemisphereLight(0xe4eeff, 0x8a8494, 1.7);
const sun = new THREE.DirectionalLight(0xfff0dc, 2.6);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
scene.add(fill, sun, land.mesh, land.walls, land.sea, props.group);

// 把鏡頭放到剛好看得到整塊的距離
const VIEWS = { whole: new THREE.Vector3(0.46, 0.5, 0.73).normalize(), above: new THREE.Vector3(0, 1, 0.006).normalize() };
function view(name) {
  fit();
  const S = land.shape.side, low = land.bottom(), top = land.heights.reduce((a, b) => Math.max(a, b), 0), back = VIEWS[name];
  const right = new THREE.Vector3(0, 1, 0).cross(back).normalize(), up = back.clone().cross(right), corner = new THREE.Vector3();
  const high = Math.tan(degToRad(camera.fov / 2)) * 0.9, wide = high * camera.aspect; // 四周留一點空
  let far = 0;
  for (const x of [-0.5, 0.5]) for (const y of [low, top]) for (const z of [-0.5, 0.5]) {
    corner.set(x, y - (low + top) / 2, z);
    far = Math.max(far, corner.dot(back) + Math.max(Math.abs(corner.dot(right)) / wide, Math.abs(corner.dot(up)) / high));
  }
  controls.target.set(0, (low + top) / 2 * S, 0);
  camera.position.copy(back).multiplyScalar(far * S).add(controls.target);
  controls.update();
}

// 邊長改變時，鏡頭範圍和影子範圍也要跟著變
let fitted = 0;
function fit() {
  const S = land.shape.side;
  if (fitted === S) return;
  if (fitted) { // 看起來一樣大，東西相對變小或變大
    camera.position.multiplyScalar(S / fitted);
    controls.target.multiplyScalar(S / fitted);
  }
  fitted = S;
  controls.minDistance = S * 0.2;
  controls.maxDistance = S * 5;
  camera.near = S / 100;
  camera.far = S * 12;
  camera.updateProjectionMatrix();
  sun.position.set(-0.75, 1.25, 0.6).multiplyScalar(S);
  Object.assign(sun.shadow.camera, { left: -S * 0.8, right: S * 0.8, top: S * 0.8, bottom: -S * 0.8, near: S * 0.3, far: S * 3 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = S / 400;
}
// 平移時不要離開地塊
controls.addEventListener("change", () => {
  const { target } = controls, half = land.shape.side / 2;
  const x = clamp(target.x, -half, half) - target.x, y = clamp(target.y, -half / 2, half) - target.y, z = clamp(target.z, -half, half) - target.z;
  if (!x && !y && !z) return;
  target.set(target.x + x, target.y + y, target.z + z);
  camera.position.set(camera.position.x + x, camera.position.y + y, camera.position.z + z);
});

function applyLook() {
  scene.background.set(look.back);
  land.sea.material = look.seaGlow ? land.MOLTEN : land.WATER;
  land.sea.receiveShadow = !look.seaGlow;
  land.WATER.color.set(look.sea);
  land.WATER.opacity = look.seaAlpha / 100;
  land.MOLTEN.color.set(look.sea).multiplyScalar(1.6);
  if (look.seaGlow) land.foam.uFoam.value.set(look.sea).multiplyScalar(2.2);
  else land.foam.uFoam.value.set(0xeafcff);
}

// 貼著地面的圈。亮色在內、深色在外，什麼顏色的地面上都看得到
const SIDES = 48, EDGES = [-0.14, 0.03, 0.03, 0.14]; // 一圈幾段；四條邊離圈多遠（公尺）
const VERTS = SIDES * EDGES.length, CORNERS = SIDES * 12;
function rings(count) {
  const index = [], color = [], bright = new THREE.Color(0xffd48a).toArray(), dark = new THREE.Color(0x14182c).toArray();
  for (let n = 0; n < count; n++) for (let i = 0; i < SIDES; i++) {
    const a = n * VERTS + i * 4, b = n * VERTS + (i + 1) % SIDES * 4;
    for (const e of [0, 2]) index.push(a + e, a + e + 1, b + e, b + e, a + e + 1, b + e + 1);
    color.push(...bright, ...bright, ...dark, ...dark);
  }
  const mesh = new THREE.Mesh(new THREE.BufferGeometry().setAttribute("color", new THREE.Float32BufferAttribute(color, 3))
    .setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * VERTS * 3), 3)),
  new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, depthTest: false, transparent: true, toneMapped: false }));
  mesh.geometry.setIndex(index);
  mesh.frustumCulled = mesh.visible = false;
  mesh.renderOrder = 5;
  scene.add(mesh);
  // list 裡每一個是 { x, z, size }，size 是公尺
  mesh.userData.draw = (list) => {
    const p = mesh.geometry.attributes.position, S = land.shape.side, wide = Math.max(1, camera.position.distanceTo(controls.target) / 60); // 離得遠就畫粗一點
    let at = 0;
    for (const { x, z, size } of list) for (let i = 0; i < SIDES; i++) for (const edge of EDGES) {
      const far = Math.max(0, size + edge * wide) / S, px = clamp(x + far * Math.cos(i * TAU / SIDES), -0.5, 0.5), pz = clamp(z + far * Math.sin(i * TAU / SIDES), -0.5, 0.5);
      p.setXYZ(at++, px * S, land.surfaceAt(px, pz) * S + 0.1, pz * S);
    }
    p.clearUpdateRanges();
    p.addUpdateRange(0, at * 3);
    p.needsUpdate = true;
    mesh.geometry.setDrawRange(0, list.length * CORNERS);
    mesh.visible = list.length > 0;
  };
  return mesh;
}
const ring = rings(1), mark = rings(props.MAX);

// ---------- 復原、自動儲存 ----------

let past = [], now = -1, dirtyLand = true, dirtyItems = true, dirtyLook = true;
const copyItems = (list) => list.map((i) => ({ ...i }));
const snapshot = () => ({
  heights: land.heights.slice(), ground: land.ground.slice(), items: copyItems(props.items),
  shape: { ...land.shape }, colors: { ...land.colors }, look: { ...look }, make: { ...make }, edited: state.edited,
});

function restore(s) {
  land.heights.set(s.heights);
  land.ground.set(s.ground);
  props.setItems(copyItems(s.items));
  Object.assign(land.shape, s.shape);
  Object.assign(land.colors, s.colors);
  Object.assign(look, s.look);
  Object.assign(make, s.make);
  state.edited = s.edited;
  changed();
}

// 整塊都換過：重新計算，並讓面板顯示目前的設定
function changed() {
  choose([]);
  dirtyLand = dirtyItems = dirtyLook = true;
  showPanel();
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
  const S = land.shape.side;
  $("stats").textContent = `${S} × ${S} 公尺｜最高 ${(land.highest() * S).toFixed(1)} 公尺｜擺了 ${props.items.length} 個`;
  remember();
}

function remember() {
  try { localStorage.setItem(STORE, JSON.stringify(toFile())); }
  catch { say("這個瀏覽器不能自動儲存，記得存成檔案。"); }
}

// ---------- 檔案 ----------

const round = (n, by) => Math.round(n * by) / by;
const toFile = () => ({
  type: "block", version: 1, name: $("name").value.trim(),
  make: { ...make }, shape: { ...land.shape }, colors: { ...land.colors }, look: { ...look }, edited: state.edited,
  heights: Array.from(land.heights, (h) => round(h, 1e5)),
  ground: Array.from(land.ground).join(""),
  items: props.items.map((i) => ({ ...i, x: round(i.x, 1e5), z: round(i.z, 1e5), turn: round(i.turn, 1000), size: round(i.size, 100) })),
});

// 檢查過才套用，壞掉的檔案不會動到目前的地塊
const between = (n, lo, hi) => Number.isFinite(n) && n >= lo && n <= hi;
const isColor = (c) => typeof c === "string" && /^#[0-9a-f]{6}$/i.test(c);
const isBool = (b) => typeof b === "boolean";
function fromFile(data) {
  const { make: m, shape: s, look: l, colors: c } = data ?? {};
  const good = data?.type === "block" && data.version === 1
    && m && Object.hasOwn(land.LANDS, m.land) && Object.hasOwn(STYLES, m.style) && between(m.seed, 0, 1e9) && between(m.rough, 0, 100) && between(m.density, 0, 100)
    && s && between(s.side, 20, 120) && between(s.thick, 0.04, 0.4) && isBool(s.water) && between(s.sea, -0.1, 0.25)
    && l && isColor(l.sea) && isColor(l.back) && between(l.seaAlpha, 0, 100) && isBool(l.seaGlow)
    && c && Object.keys(land.colors).every((k) => isColor(c[k]))
    && Array.isArray(data.heights) && data.heights.length === land.heights.length && data.heights.every(Number.isFinite)
    && typeof data.ground === "string" && data.ground.length === land.ground.length && /^[0-5]*$/.test(data.ground)
    && Array.isArray(data.items) && data.items.length <= props.MAX
    && data.items.every((i) => i && Object.hasOwn(KINDS, i.kind) && between(i.x, -0.5, 0.5) && between(i.z, -0.5, 0.5) && Number.isFinite(i.turn)
      && between(i.size, 0.4, 2.5) && Number.isInteger(i.look) && between(i.look, 0, props.LOOKS - 1));
  if (!good) throw new Error("格式不對");
  for (const [to, from] of [[make, m], [land.shape, s], [look, l], [land.colors, c]]) for (const k of Object.keys(to)) to[k] = from[k]; // 不認得的欄位不要帶進來
  land.setHeights(data.heights);
  land.ground.set(Array.from(data.ground, Number));
  props.setItems(data.items.map(({ kind, x, z, turn, size, look: n, auto }) => ({ kind, x, z, turn, size, look: n, auto: auto === true })));
  state.edited = data.edited === true;
  $("name").value = String(data.name ?? "").slice(0, 40);
  changed();
}

function download(blob, ending) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = (($("name").value.trim() || "block").replace(/[\\/:*?"<>|]/g, "_")) + ending;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
  say(`已匯出 ${link.download}`);
}

async function exportGlb() {
  $("glb").disabled = true;
  try {
    refresh();
    const { GLTFExporter } = await import("three/addons/exporters/GLTFExporter.js");
    const solid = new THREE.MeshStandardMaterial({ name: "block", vertexColors: true, roughness: 0.85 });
    const glow = new THREE.MeshBasicMaterial({ name: "glow", vertexColors: true });
    const water = look.seaGlow ? new THREE.MeshBasicMaterial({ name: "water", color: look.sea })
      : new THREE.MeshStandardMaterial({ name: "water", color: look.sea, transparent: true, opacity: look.seaAlpha / 100, roughness: 0.3 });
    const root = new THREE.Group();
    root.name = "block";
    for (const [part, material] of [[land.mesh, solid], [land.walls, solid], ...(land.sea.visible ? [[land.sea, water]] : [])]) {
      const copy = new THREE.Mesh(land.solid(part), material);
      copy.name = part.name;
      root.add(copy);
    }
    root.add(...props.separate(solid, glow));
    const bytes = await new GLTFExporter().parseAsync(root, { binary: true });
    download(new Blob([bytes], { type: "model/gltf-binary" }), ".glb");
  } catch (e) {
    console.error(e);
    say("匯出失敗，請確認網路後再試一次。");
  }
  $("glb").disabled = false;
}

// ---------- 整塊地形 ----------

const inMeters = (item, d) => Math.hypot(item.x - d.x, item.z - d.z) * land.shape.side;
const onLand = (x, z) => !land.shape.water || land.heightAt(x, z) > land.shape.sea + 0.1 / land.shape.side;

// 依風格重新擺上東西。自己擺的、動過的留著不變
function plant() {
  const { plants } = STYLES[make.style], S = land.shape.side;
  const r = randomFrom(make.seed + 1), list = props.items.filter((i) => !i.auto), own = list.length;
  const wanted = Math.min(Math.round(S * S / 14 * make.density / 100), 420, props.MAX - own);
  for (let n = 0; n < wanted * 6 && list.length - own < wanted; n++) {
    const x = r() - 0.5, z = r() - 0.5, far = 0.5 / S;
    const h = land.heightAt(x, z), zone = land.zoneOf(h);
    if (land.onPath(x, z)) continue; // 不要擋住步道
    if (land.shape.water && (h - land.shape.sea) * S < 0.25) continue;
    if (Math.abs(land.heightAt(x + far, z + far) - land.heightAt(x - far, z - far)) * S > 0.9) continue; // 太陡
    if (r() < 0.35 && zone === "shore") continue; // 低地空曠一點
    const kinds = plants[zone], kind = kinds[Math.floor(r() * kinds.length)], wide = KINDS[kind].radius;
    if ((0.5 - Math.max(Math.abs(x), Math.abs(z))) * S < wide * 0.6) continue; // 不要突出邊界
    if (list.some((o) => inMeters(o, { x, z }) < (KINDS[o.kind].radius + wide) * 0.7)) continue;
    list.push({ kind, x, z, turn: r() * TAU, size: round(0.6 + r() * 0.45, 20), look: Math.floor(r() * props.LOOKS), auto: true });
  }
  props.setItems(list);
}

// 重新產生整塊地形。捏過的地方和擺的東西都會重來
function generate() {
  land.generate(make.land, make.seed, make.rough / 100);
  props.setItems([]);
  plant();
  state.edited = false;
}

function useStyle(name) {
  make.style = name;
  Object.assign(land.colors, STYLES[name].colors);
  Object.assign(look, STYLES[name].look);
}

// ---------- 工具 ----------

let stroke = null; // 正在畫的一筆
let lastPointer = null;
const raycaster = new THREE.Raycaster();
const point = new THREE.Vector3(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0));
const SCULPT = ["raise", "lower", "smooth", "flat"];
const radiusNow = () => (state.tool === "put" ? KINDS[state.kind].radius : Number($("radius").value)); // 公尺

function aim(e) {
  const box = canvas.getBoundingClientRect();
  raycaster.setFromCamera(new THREE.Vector2((e.clientX - box.left) / box.width * 2 - 1, 1 - (e.clientY - box.top) / box.height * 2), camera);
}

// 游標指到的位置。捏地形時沿著一開始的高度移動，地面升起來筆刷才不會往鏡頭跑
function locate() {
  if (stroke?.level === undefined) return land.hit(raycaster.ray, point);
  plane.constant = -stroke.level * land.shape.side;
  if (!raycaster.ray.intersectPlane(plane, point)) return null;
  point.divideScalar(land.shape.side);
  return Math.max(Math.abs(point.x), Math.abs(point.z)) < 0.6 ? point : null;
}

function put({ x, z }) {
  const info = KINDS[state.kind];
  if (props.items.length >= props.MAX) return say(`最多擺 ${props.MAX} 個東西。`);
  if (info.dry && !onLand(x, z)) return say(`${info.name}要放在陸地上。`);
  props.items.push({ kind: state.kind, x, z, turn: Math.random() * TAU, size: round(0.75 + Math.random() * 0.35, 20), look: Math.floor(Math.random() * props.LOOKS), auto: false });
  stroke.last = props.items.at(-1);
  stroke.changed = dirtyItems = true;
}

function begin(e) {
  aim(e);
  const tool = toolNow();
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
    // 記住抓的位置離東西多遠，拖動時才不會跳一下
    stroke = { item, away: at ? { x: item.x - at.x, z: item.z - at.z } : { x: 0, z: 0 }, from: copyItems(state.chosen), sx: e.clientX, sy: e.clientY };
    return;
  }
  const at = land.hit(raycaster.ray, point);
  if (!at) return;
  stroke = {};
  if (SCULPT.includes(tool)) stroke.level = land.surfaceAt(at.x, at.z);
  if (tool === "flat") stroke.goal = land.heightAt(at.x, at.z);
  if (tool === "put") put(at);
  else if (tool === "crater") {
    const size = radiusNow() / 1.6 / land.shape.side;
    land.crater(at.x, at.z, size, size * 0.3 * (0.4 + Number($("power").value) / 8));
    stroke.changed = state.edited = dirtyLand = true;
  } else work(1 / 30);
}

// 按住時每一格執行一次
function work(dt) {
  const at = locate();
  if (!at) return;
  const { tool } = state, size = radiusNow() / land.shape.side, power = Number($("power").value);
  if (SCULPT.includes(tool)) {
    land.brush(tool, at.x, at.z, size, power * dt * (tool === "smooth" || tool === "flat" ? 1.6 : 0.025), stroke.goal);
    stroke.changed = state.edited = dirtyLand = true;
  } else if (tool === "paint") {
    land.paint(state.ground, at.x, at.z, size);
    stroke.changed = state.edited = dirtyLand = true;
  } else if (tool === "erase") {
    const left = props.items.filter((i) => inMeters(i, at) > radiusNow());
    if (left.length === props.items.length) return;
    props.setItems(left);
    stroke.changed = dirtyItems = true;
  } else if (tool === "put") {
    if (stroke.last && inMeters(stroke.last, at) > KINDS[state.kind].radius * 1.7) put(at);
  }
}

// 一起移動，彼此的距離不變，也不會超出地塊
function moveAll(items, from, dx, dz) {
  const keep = (d, axis) => clamp(d, Math.max(...from.map((i) => -0.5 - i[axis])), Math.min(...from.map((i) => 0.5 - i[axis])));
  const x = keep(dx, "x"), z = keep(dz, "z");
  for (const [n, item] of items.entries()) Object.assign(item, { x: clamp(from[n].x + x, -0.5, 0.5), z: clamp(from[n].z + z, -0.5, 0.5), auto: false });
}

function drag(e) {
  if (stroke?.sx === undefined) return;
  if (!stroke.moved && Math.hypot(e.clientX - stroke.sx, e.clientY - stroke.sy) < 5) return;
  stroke.moved = true;
  if (stroke.box) return showBox(e);
  const at = land.hit(raycaster.ray, point);
  if (!at) return;
  const held = stroke.from[state.chosen.indexOf(stroke.item)];
  moveAll(state.chosen, stroke.from, at.x + stroke.away.x - held.x, at.z + stroke.away.z - held.z);
  stroke.changed = dirtyItems = true;
}

function showBox(e) {
  const box = canvas.getBoundingClientRect(), x = [stroke.sx, e.clientX].sort((a, b) => a - b), y = [stroke.sy, e.clientY].sort((a, b) => a - b);
  stroke.area = { x, y };
  Object.assign($("box").style, { left: `${x[0] - box.left}px`, top: `${y[0] - box.top}px`, width: `${x[1] - x[0]}px`, height: `${y[1] - y[0]}px` });
  $("box").hidden = false;
}

function inBox({ x, y }) {
  const box = canvas.getBoundingClientRect(), at = new THREE.Vector3();
  camera.updateMatrixWorld();
  return props.items.filter((item) => {
    at.copy(props.place(item).position);
    at.y += KINDS[item.kind].radius * item.size; // 大約在東西的中間
    at.project(camera);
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
    ball.phi = clamp(ball.phi + turn[1], 0.01, controls.maxPolarAngle);
    ball.radius = clamp(ball.radius * turn[2], controls.minDistance, controls.maxDistance);
    camera.position.setFromSpherical(ball).add(controls.target);
    controls.update();
  } else if (e.key === "Enter" && !stroke) {
    e.preventDefault();
    if (toolNow() === "look") return;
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
  state.page = tab.id.slice(4);
  if (state.page !== "shape") choose([]);
  useTool();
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
const hint = () => (state.page === "shape" ? TOOLS[state.tool][1] + (state.tool === "look" ? "" : MOVE) : LOOKING + GOTO);
function say(text) {
  $("hint").textContent = text;
  clearTimeout(hintTimer);
  hintTimer = setTimeout(() => ($("hint").textContent = hint()), 5000);
}

function choice(parent, entries, pick) {
  for (const [value, ...text] of entries) {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.value = value;
    button.append(...text);
    button.onclick = () => { press(parent, value); pick(value); };
    parent.append(button);
  }
}
const press = (parent, value) => { for (const b of parent.children) b.setAttribute("aria-pressed", b.dataset.value === String(value)); };

// 讓滑鼠、手指和提示符合目前的工具
function useTool() {
  const tool = toolNow(), looking = tool === "look";
  $("groundRow").hidden = tool !== "paint";
  $("kindRow").hidden = tool !== "put";
  $("radiusRow").hidden = ["put", "pick", "look"].includes(tool);
  $("powerRow").hidden = !SCULPT.includes(tool) && tool !== "crater";
  controls.mouseButtons = { LEFT: looking ? THREE.MOUSE.ROTATE : null, MIDDLE: THREE.MOUSE.PAN, RIGHT: THREE.MOUSE.ROTATE };
  controls.touches.ONE = looking ? THREE.TOUCH.ROTATE : null;
  canvas.style.cursor = looking ? "grab" : tool === "pick" ? "pointer" : "crosshair";
  clearTimeout(hintTimer);
  $("hint").textContent = hint();
}

// 選一個時，拉桿是它的方向和大小；選很多個時，拉桿是每一個再多轉多少、放大幾倍
let base = [];
function choose(items) {
  const [item] = items, many = items.length > 1;
  state.chosen = items;
  base = items.map(({ turn, size }) => (many ? { turn, size } : { turn: 0, size: 1 }));
  dirtyItems = true;
  $("chosen").hidden = !item;
  if (!item) return;
  $("chosenName").textContent = many ? `選取了 ${items.length} 個` : `選取中：${KINDS[item.kind].name}`;
  $("turnLabel").textContent = many ? "每個再轉" : "方向";
  $("sizeLabel").textContent = many ? "每個縮放" : "大小";
  $("copy").textContent = many ? `複製 ${items.length} 個` : "複製一個";
  $("remove").textContent = many ? `刪除 ${items.length} 個` : "刪除";
  $("turn").value = many ? 0 : Math.round(radToDeg(euclideanModulo(item.turn, TAU)) / 5) * 5 % 360;
  $("size").value = many ? 1 : item.size;
  label();
}

function removeChosen() {
  const gone = new Set(state.chosen);
  props.setItems(props.items.filter((i) => !gone.has(i)));
  choose([]);
  commit();
}

function label() {
  const S = Number($("wide").value), meters = (id) => `${(S * $(id).value / 100).toFixed(1)} 公尺`;
  $("radiusValue").textContent = `${$("radius").value} 公尺`;
  $("powerValue").textContent = $("power").value;
  for (const id of ["rough", "density"]) $(`${id}Value`).textContent = `${$(id).value}%`;
  $("wideValue").textContent = `${S} 公尺`;
  $("thickValue").textContent = meters("thick");
  $("seaLevelValue").textContent = meters("seaLevel");
  $("turnValue").textContent = `${$("turn").value}°`;
  $("sizeValue").textContent = `${Math.round($("size").value * 100)}%`;
}

choice($("tools"), Object.entries(TOOLS).map(([k, v]) => [k, v[0]]), (tool) => {
  state.tool = tool;
  if (tool !== "pick") choose([]);
  useTool();
});
choice($("groundRow"), [[0, "自動"], [1, "平地"], [2, "低地"], [3, "岩壁"], [4, "高處"]], (v) => (state.ground = v));
choice($("kindRow"), Object.entries(KINDS).map(([k, v]) => [k, v.name]), (v) => (state.kind = v));
press($("tools"), state.tool);
press($("groundRow"), state.ground);
press($("kindRow"), state.kind);
for (const input of document.querySelectorAll("#panel input[type=range]")) input.addEventListener("input", label);

const setChosen = (use) => { for (const [n, item] of state.chosen.entries()) { use(item, base[n]); item.auto = false; } dirtyItems = true; };
$("turn").addEventListener("input", () => setChosen((item, from) => (item.turn = from.turn + degToRad(Number($("turn").value)))));
$("size").addEventListener("input", () => setChosen((item, from) => (item.size = clamp(from.size * Number($("size").value), 0.4, 2.5))));
$("turn").onchange = $("size").onchange = commit;
$("undo").onclick = () => step(-1);
$("redo").onclick = () => step(1);
$("whole").onclick = () => view("whole");
$("above").onclick = () => view("above");
$("remove").onclick = removeChosen;
$("copy").onclick = () => {
  const from = state.chosen;
  if (props.items.length + from.length > props.MAX) return say(`最多擺 ${props.MAX} 個東西，現在有 ${props.items.length} 個。`);
  const aside = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion).setY(0).normalize();
  const wide = Math.max(...from.map((i) => KINDS[i.kind].radius)) * 1.5 / land.shape.side, copies = copyItems(from);
  // 靠邊放不下時，改放另一邊
  const fits = from.every((i) => land.inside(i.x + aside.x * wide, i.z + aside.z * wide)) ? 1 : -1;
  moveAll(copies, from, aside.x * wide * fits, aside.z * wide * fits);
  props.items.push(...copies);
  choose(copies);
  commit();
};

// ---------- 地形 ----------

const REDO = () => (state.edited ? "捏過的地方也重來了。想拿回來，按「復原」。" : "想回到上一個，按「復原」。");
choice($("lands"), Object.entries(land.LANDS).map(([k, v]) => [k, v.name]), (name) => {
  const back = REDO();
  make.land = name;
  land.shape.water = land.LANDS[name].water;
  land.shape.sea = 0;
  generate();
  changed();
  commit();
  say(`換成${land.LANDS[name].name}。${back}`);
});
$("rough").addEventListener("input", () => {
  if (make.rough === Number($("rough").value)) return;
  make.rough = Number($("rough").value);
  land.generate(make.land, make.seed, make.rough / 100, false); // 放開後才開步道
  dirtyLand = true;
});
$("rough").onchange = () => {
  const back = state.edited;
  generate();
  changed();
  commit();
  if (back) say("捏過的地方也重來了。想拿回來，按「復原」。");
};
$("random").onclick = () => {
  const back = REDO();
  make.seed = Math.floor(Math.random() * 1e9);
  generate();
  changed();
  commit();
  say(`換了一個新的${land.LANDS[make.land].name}。${back}`);
};
$("clear").onclick = () => {
  land.heights.fill(0.02);
  land.ground.fill(0);
  props.setItems([]);
  state.edited = true;
  changed();
  commit();
  say("已清成平地。想拿回來，按「復原」。");
};
$("wide").addEventListener("input", () => { land.shape.side = Number($("wide").value); dirtyLand = true; });
$("wide").onchange = () => { plant(); changed(); commit(); };
$("thick").addEventListener("input", () => { land.shape.thick = Number($("thick").value) / 100; dirtyLand = true; });
$("seaLevel").addEventListener("input", () => { land.shape.sea = Number($("seaLevel").value) / 100; dirtyLand = true; });
$("thick").onchange = commit;
// 水面改變後，被淹到的東西不留在水裡
$("seaLevel").onchange = () => { drain(); commit(); };
function drain() {
  const left = props.items.filter((i) => !i.auto || !KINDS[i.kind].dry || onLand(i.x, i.z));
  const gone = props.items.length - left.length;
  props.setItems(left);
  dirtyItems = true;
  if (gone) say(`水淹到的 ${gone} 個東西收起來了。`);
}
$("hasSea").onclick = () => {
  land.shape.water = !land.shape.water;
  drain();
  changed();
  commit();
  if (land.shape.water && land.heights.every((h) => h >= land.shape.sea)) say("現在沒有比水面低的地方。把水面調高，或把地面壓低就會有水。");
};
$("seaGlow").onclick = () => { look.seaGlow = !look.seaGlow; changed(); commit(); };

// ---------- 風格 ----------

choice($("looks"), Object.entries(STYLES).map(([k, { name, colors: c, look: l }]) => {
  const strip = document.createElement("i"), list = [c.plain, c.shore, c.rock, c.peak, c.side, c.leaf, l.sea];
  strip.style.setProperty("--strip", `linear-gradient(90deg, ${list.map((hex, n) => `${hex} ${n * 100 / 7}% ${(n + 1) * 100 / 7}%`).join(", ")})`);
  return [k, strip, name];
}), (name) => {
  useStyle(name);
  plant();
  changed();
  commit();
  say(`換成${STYLES[name].name}風格。想回到上一個，按「復原」。`);
});
$("density").addEventListener("input", () => { make.density = Number($("density").value); plant(); dirtyItems = true; });
$("density").onchange = commit;

// 可以調色的部分：名稱、存在哪裡、不透明度的欄位
const COLORS = {
  plain: ["平地", land.colors], shore: ["低地", land.colors], rock: ["岩壁", land.colors], peak: ["高處", land.colors],
  side: ["切面", land.colors], leaf: ["植物", land.colors], sea: ["水", look, "seaAlpha"], back: ["背景", look],
};
let slotNow = "plain"; // 正在調哪一個
const picker = createPicker($("picker"), {
  input(hex, alpha) {
    const [, to, clear] = COLORS[slotNow];
    to[slotNow] = hex;
    if (alpha !== null) to[clear] = Math.round(alpha * 100);
    if (to === look) dirtyLook = true; else dirtyLand = true;
    showSlots();
  },
  done() { if (JSON.stringify([past[now].colors, past[now].look]) !== JSON.stringify([land.colors, look])) commit(); },
  say: (text) => say(text),
});
for (const [k, [name]] of Object.entries(COLORS)) {
  const button = document.createElement("button");
  button.type = "button";
  button.append(document.createElement("i"), name);
  button.onclick = () => { slotNow = k; showSlots(); showPicker(); };
  $("slots").append(button);
}
const clearNow = (clear) => (clear && !look.seaGlow ? look[clear] : null); // 發光的水不透明
function showSlots() {
  for (const [n, [k, [, from, clear]]] of Object.entries(COLORS).entries()) {
    const button = $("slots").children[n], alpha = clearNow(clear) ?? 100;
    button.setAttribute("aria-pressed", k === slotNow);
    button.firstChild.style.setProperty("--c", from[k] + Math.round(alpha * 2.55).toString(16).padStart(2, "0"));
  }
}
function showPicker() {
  const [name, from, clear] = COLORS[slotNow], alpha = clearNow(clear);
  picker.show(name, from[slotNow], alpha === null ? null : alpha / 100);
}

function showPanel() {
  const { shape } = land;
  $("wide").value = shape.side;
  $("thick").value = shape.thick * 100;
  $("seaLevel").value = shape.sea * 100;
  $("rough").value = make.rough;
  $("density").value = make.density;
  $("hasSea").setAttribute("aria-checked", shape.water);
  $("seaGlow").setAttribute("aria-checked", look.seaGlow);
  $("seaRow").hidden = !shape.water;
  press($("lands"), make.land);
  press($("looks"), make.style);
  showSlots();
  showPicker();
  label();
}

// ---------- 檔案按鈕 ----------

$("name").onchange = remember;
$("save").onclick = () => download(new Blob([JSON.stringify(toFile())], { type: "application/json" }), ".block.json");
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
    say("讀不了這個檔案。請選「存成檔案」產生的 .block.json。");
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
  if (dirtyLand) { land.rebuild(); props.tint(); fit(); }
  if (dirtyItems || dirtyLand) props.sync();
  if (dirtyLook) applyLook();
  dirtyLand = dirtyItems = dirtyLook = false;
}

function resize() {
  const w = Math.max($("scene").clientWidth, 1), h = Math.max($("scene").clientHeight, 1);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe($("scene"));
resize();

try {
  fromFile(JSON.parse(localStorage.getItem(STORE)));
} catch {
  useStyle(make.style);
  generate();
  changed();
}
fit();
view("whole");
useTool();
commit();

let before = 0;
renderer.setAnimationLoop((time) => {
  const dt = Math.min((time - before) / 1000, 0.05);
  before = time;
  controls.update();
  if (lastPointer) {
    camera.updateMatrixWorld();
    aim(lastPointer);
  }
  if (stroke && stroke.sx === undefined && lastPointer) work(dt);
  refresh();
  const at = lastPointer && !["look", "pick"].includes(toolNow()) ? locate() : null;
  ring.userData.draw(at ? [{ x: at.x, z: at.z, size: radiusNow() }] : []);
  mark.userData.draw(state.chosen.map((i) => ({ x: i.x, z: i.z, size: KINDS[i.kind].radius * i.size })));
  renderer.render(scene, camera);
});

// ---------- 場景檢測（check/） ----------

globalThis.checkScene = {
  renderer, scene, camera, skip: [land.sea, ring, mark], why: "單塊地形沒有霧",
  draw(from) {
    ring.visible = mark.visible = false;
    renderer.render(scene, from);
  },
  land() {
    refresh();
    const { side: S, sea } = land.shape, water = land.shape.water && land.heights.some((h) => h < sea), level = water ? sea * S : 0, far = 1.5 / S;
    const around = (p) => [[far, 0], [-far, 0], [0, far], [0, -far]].map(([x, z]) => [p.x / S + x, p.z / S + z]);
    // 沒有水時從邊緣出發，但只算低的那幾段。山脊碰到邊緣的地方本來就很高，不能算
    const { SIDE, CELLS, heights } = land, rim = heights.reduce((low, h, k) => (k % SIDE % CELLS && k >= SIDE && k < SIDE * CELLS ? low : Math.min(low, h)), 9) * S;
    const low = water ? level + 1.5 : rim + Math.max(1.5, (heights.reduce((a, b) => Math.max(a, b), -9) * S - rim) * 0.25);
    return {
      mesh: land.mesh, out: false, base: level, floor: level - 0.2, sea: water ? level : -Infinity, size: S, from: water ? "岸邊" : "低處的邊緣",
      shore: (p) => p.y < low && around(p).some(([x, z]) => (water ? land.heightAt(x, z) < sea : !land.inside(x, z))), // 旁邊是水，或是地塊的邊緣
      items: props.items.map((i) => ({ kind: i.kind, at: props.place(i).position.clone(), radius: KINDS[i.kind].radius * i.size })),
    };
  },
};
dispatchEvent(new Event("checkscene"));
