// 島嶼設計：畫面、操作、復原與檔案。地形在 terrain.js，擺的東西在 props.js。
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { TAU, randomFrom, setSeaTime } from "../drift/models/kit.js";
import * as land from "./terrain.js";
import * as props from "./props.js";

const $ = (id) => document.getElementById(id);
const canvas = $("view");
const { KINDS } = props;
const STORE = "island-design";

const TOOLS = {
  raise: ["升高", "按住拖曳，把地面推高。從海上開始也可以。"],
  lower: ["降低", "按住拖曳，把地面壓低。壓到水面下就變成海。"],
  smooth: ["磨平", "按住拖曳，讓起伏變和緩。"],
  flat: ["整平", "按住的地方是多高，拖過的地方就變多高。"],
  paint: ["塗地面", "選一種地面再塗。「自動」會依高度和坡度決定。"],
  put: ["擺東西", "選一種東西，點一下擺一個，拖曳會連續擺。"],
  pick: ["選取", "點一個東西，可以拖動、轉向、縮放或刪除。"],
  erase: ["擦掉", "拖過的地方，擺的東西會消失，地形不變。"],
  look: ["轉視角", "拖曳轉動視角。"],
};
const MOVE = matchMedia("(pointer: coarse)").matches ? "兩指可以隨時轉視角和縮放。" : "右鍵拖曳轉視角，滾輪縮放，中鍵拖曳平移。";
const state = { tool: "raise", ground: 0, kind: "palm", chosen: null, night: false };

// ---------- 畫面 ----------

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
scene.background = new THREE.Color();
scene.fog = new THREE.Fog(0, 120, 420);
const camera = new THREE.PerspectiveCamera(45, 1, 0.3, 900);
camera.position.set(38, 34, 52);

const controls = new OrbitControls(camera, canvas);
controls.target.set(0, 2, 0);
controls.minDistance = 6;
controls.maxDistance = 160;
controls.maxPolarAngle = Math.PI / 2 - 0.04; // 不要鑽到水面下
controls.touches.TWO = THREE.TOUCH.DOLLY_ROTATE;

const sky = new THREE.HemisphereLight();
const sun = new THREE.DirectionalLight();
sun.position.set(-45, 70, 40);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.normalBias = 0.08;
Object.assign(sun.shadow.camera, { left: -58, right: 58, top: 58, bottom: -58, near: 1, far: 190 });
scene.add(sky, sun, land.mesh, props.group);

const sea = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600).rotateX(-Math.PI / 2),
  new THREE.MeshStandardMaterial({ transparent: true, depthWrite: false, roughness: 0.35 }));
sea.renderOrder = 2;
scene.add(sea);

const random = randomFrom(20261224);
const starAt = new Float32Array(1500 * 3);
for (let i = 0; i < 1500; i++) {
  const a = random() * TAU, y = random(), w = Math.sqrt(1 - y * y);
  starAt.set([w * Math.sin(a) * 700, y * 700, w * Math.cos(a) * 700], i * 3);
}
const stars = new THREE.Points(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(starAt, 3)),
  new THREE.PointsMaterial({ color: 0xbcd0ff, size: 1.6, sizeAttenuation: false, fog: false }));
scene.add(stars);

function setLight(night) {
  state.night = night;
  const [back, water, opacity, up, down, fill, beam, power] = night
    ? [0x050a1a, 0x0a2a4c, 0.62, 0x7f9fe0, 0x14203c, 0.7, 0xbcd4ff, 1.1]
    : [0x9ccbdc, 0x1f8fb0, 0.6, 0xd6efff, 0x6f9c8c, 1.7, 0xffe6c4, 2.6];
  scene.background.set(back);
  scene.fog.color.set(back);
  sea.material.color.set(water);
  sea.material.opacity = opacity;
  sky.color.set(up); sky.groundColor.set(down); sky.intensity = fill;
  sun.color.set(beam); sun.intensity = power;
  stars.visible = night;
  $("light").setAttribute("aria-pressed", night);
}

// 筆刷和選取的範圍：貼著地面的圈
const RING = 72;
const ring = new THREE.LineLoop(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(new Float32Array(RING * 3), 3)),
  new THREE.LineBasicMaterial({ depthTest: false, transparent: true, fog: false, toneMapped: false }));
ring.frustumCulled = false;
ring.renderOrder = 5;
ring.visible = false;
const mark = ring.clone();
mark.geometry = ring.geometry.clone();
mark.material = ring.material.clone();
mark.material.color.set(0xffb020);
scene.add(ring, mark);
function drawRing(line, x, z, radius) {
  const p = line.geometry.attributes.position;
  for (let i = 0; i < RING; i++) {
    const px = x + radius * Math.sin(i * TAU / RING), pz = z + radius * Math.cos(i * TAU / RING);
    p.setXYZ(i, px, Math.max(land.heightAt(px, pz), 0) + 0.12, pz);
  }
  p.needsUpdate = true;
  line.visible = true;
}

// ---------- 復原、自動儲存 ----------

let past = [], now = -1, dirtyLand = true, dirtyItems = true;
const snapshot = () => ({ heights: land.heights.slice(), ground: land.ground.slice(), items: props.items.map((i) => ({ ...i })) });

function restore(s) {
  land.heights.set(s.heights);
  land.ground.set(s.ground);
  props.setItems(s.items.map((i) => ({ ...i })));
  choose(null);
  dirtyLand = dirtyItems = true;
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
  const { wide, deep, top } = land.measure();
  $("stats").textContent = `陸地 ${wide} × ${deep} 公尺｜最高 ${top.toFixed(1)} 公尺｜擺了 ${props.items.length} 個`;
  remember();
}

function remember() {
  try { localStorage.setItem(STORE, JSON.stringify(toFile())); }
  catch { say("這個瀏覽器不能自動儲存，記得存成檔案。"); }
}

// ---------- 檔案 ----------

const round = (n, by) => Math.round(n * by) / by;
const toFile = () => ({
  type: "island", version: 1, name: $("name").value.trim(), cells: land.CELLS,
  heights: Array.from(land.heights, (h) => round(h, 100)),
  ground: Array.from(land.ground).join(""),
  items: props.items.map((i) => ({ ...i, x: round(i.x, 100), z: round(i.z, 100), turn: round(i.turn, 1000), size: round(i.size, 100) })),
});

// 檢查過才套用，壞掉的檔案不會動到目前的島
function fromFile(data) {
  const good = data?.type === "island" && data.version === 1 && data.cells === land.CELLS
    && Array.isArray(data.heights) && data.heights.length === land.heights.length && data.heights.every(Number.isFinite)
    && typeof data.ground === "string" && data.ground.length === land.ground.length && /^[0-3]*$/.test(data.ground)
    && Array.isArray(data.items) && data.items.length <= props.MAX
    && data.items.every((i) => i && Object.hasOwn(KINDS, i.kind) && [i.x, i.z, i.turn, i.size].every(Number.isFinite)
      && land.inside(i.x, i.z) && i.size >= 0.4 && i.size <= 2.5 && Number.isInteger(i.look) && i.look >= 0 && i.look < props.looks);
  if (!good) throw new Error("格式不對");
  land.setHeights(data.heights);
  land.ground.set(Array.from(data.ground, Number));
  props.setItems(data.items.map(({ kind, x, z, turn, size, look }) => ({ kind, x, z, turn, size, look })));
  $("name").value = String(data.name ?? "").slice(0, 40);
  choose(null);
  dirtyLand = dirtyItems = true;
}

function download(blob, ending) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = (($("name").value.trim() || "island").replace(/[\\/:*?"<>|]/g, "_")) + ending;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
  say(`已匯出 ${link.download}`);
}

async function exportGlb() {
  $("glb").disabled = true;
  try {
    refresh();
    const { GLTFExporter } = await import("three/addons/exporters/GLTFExporter.js");
    const solid = new THREE.MeshStandardMaterial({ name: "island", vertexColors: true, roughness: 0.85 });
    const glow = new THREE.MeshBasicMaterial({ name: "glow", vertexColors: true });
    const root = new THREE.Group();
    root.name = "island";
    const ground = new THREE.Mesh(land.solidGeometry(), solid);
    ground.name = "terrain";
    root.add(ground, ...props.separate(land.heightAt, solid, glow));
    const bytes = await new GLTFExporter().parseAsync(root, { binary: true });
    download(new Blob([bytes], { type: "model/gltf-binary" }), ".glb");
  } catch (e) {
    console.error(e);
    say("匯出失敗，請確認網路後再試一次。");
  }
  $("glb").disabled = false;
}

// ---------- 整座島 ----------

function randomIsland(seed) {
  const wide = Number($("wide").value);
  land.generate(seed, wide, Number($("tall").value));
  const r = randomFrom(seed + 1), list = [];
  const wanted = Math.round(wide * wide / 13);
  for (let n = 0; n < wanted * 6 && list.length < wanted; n++) {
    const x = (r() - 0.5) * wide * 1.4, z = (r() - 0.5) * wide * 1.4, dice = r();
    if (!land.inside(x, z)) continue;
    const h = land.heightAt(x, z);
    const slope = Math.hypot(land.heightAt(x + 0.5, z) - land.heightAt(x - 0.5, z), land.heightAt(x, z + 0.5) - land.heightAt(x, z - 0.5));
    if (h < -1.5) continue;
    let kind;
    if (h < 0.4) kind = dice < 0.05 ? "crag" : dice < 0.13 ? "rock" : null;
    else if (slope > 0.8) kind = dice < 0.1 ? "rock" : null;
    else if (h < 1.5) kind = dice < 0.25 ? "palm" : dice < 0.35 ? "rock" : null;
    else kind = dice < 0.1 ? "palm" : dice < 0.24 ? "bamboo" : dice < 0.5 ? "bush" : dice < 0.93 ? "flowers" : dice < 0.98 ? "rock" : "crystal";
    if (!kind) continue;
    if (list.some((o) => Math.hypot(o.x - x, o.z - z) < (KINDS[o.kind].radius + KINDS[kind].radius) * 0.75)) continue;
    list.push({ kind, x, z, turn: r() * TAU, size: 0.8 + r() * 0.45, look: Math.floor(r() * props.looks) });
  }
  props.setItems(list);
  choose(null);
  dirtyLand = dirtyItems = true;
}

// ---------- 工具 ----------

let stroke = null; // 正在畫的一筆
let lastPointer = null;
const raycaster = new THREE.Raycaster();
const point = new THREE.Vector3();
const flatPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0));
const SCULPT = ["raise", "lower", "smooth", "flat"];
const radiusNow = () => (state.tool === "put" ? KINDS[state.kind].radius : Number($("radius").value));

function aim(e) {
  const box = canvas.getBoundingClientRect();
  raycaster.setFromCamera(new THREE.Vector2((e.clientX - box.left) / box.width * 2 - 1, 1 - (e.clientY - box.top) / box.height * 2), camera);
}

// 游標指到的位置。捏地形時沿著一開始的高度移動，地面升起來筆刷才不會往鏡頭跑
function locate() {
  if (stroke?.level === undefined) return land.hit(raycaster.ray, point);
  flatPlane.constant = -stroke.level;
  return raycaster.ray.intersectPlane(flatPlane, point) && land.inside(point.x, point.z) ? point : null;
}

function put(x, z) {
  const info = KINDS[state.kind];
  if (props.items.length >= props.MAX) return say(`最多擺 ${props.MAX} 個東西。`);
  if (info.dry && land.heightAt(x, z) < 0.1) return say(`${info.name}要放在陸地上。`);
  props.items.push({ kind: state.kind, x, z, turn: Math.random() * TAU, size: round(0.85 + Math.random() * 0.35, 20), look: Math.floor(Math.random() * props.looks) });
  stroke.last = { x, z };
  stroke.changed = dirtyItems = true;
}

function begin(e) {
  aim(e);
  const { tool } = state;
  if (tool === "look") return;
  if (tool === "pick") {
    const item = props.pick(raycaster);
    choose(item);
    if (!item) return;
    const at = land.hit(raycaster.ray, point);
    stroke = { item, dx: at ? item.x - at.x : 0, dz: at ? item.z - at.z : 0, sx: e.clientX, sy: e.clientY };
    return;
  }
  const at = land.hit(raycaster.ray, point);
  if (!at) return;
  stroke = {};
  if (SCULPT.includes(tool)) stroke.level = Math.max(at.y, 0);
  if (tool === "flat") stroke.goal = land.heightAt(at.x, at.z);
  if (tool === "put") put(at.x, at.z);
  else work(1 / 30);
}

// 按住時每一格執行一次
function work(dt) {
  const at = locate();
  if (!at) return;
  const { tool } = state, radius = radiusNow(), power = Number($("power").value);
  if (SCULPT.includes(tool)) {
    land.brush(tool, at.x, at.z, radius, tool === "smooth" || tool === "flat" ? power * 1.6 * dt : power * 1.8 * dt, stroke.goal);
    stroke.changed = dirtyLand = dirtyItems = true;
  } else if (tool === "paint") {
    land.paint(state.ground, at.x, at.z, radius);
    stroke.changed = dirtyLand = true;
  } else if (tool === "erase") {
    const left = props.items.filter((i) => Math.hypot(i.x - at.x, i.z - at.z) > radius);
    if (left.length === props.items.length) return;
    props.setItems(left);
    stroke.changed = dirtyItems = true;
  } else if (tool === "put") {
    if (stroke.last && Math.hypot(at.x - stroke.last.x, at.z - stroke.last.z) > KINDS[state.kind].radius * 1.7) put(at.x, at.z);
  }
}

function drag(e) {
  if (!stroke?.item) return;
  if (!stroke.changed && Math.hypot(e.clientX - stroke.sx, e.clientY - stroke.sy) < 5) return;
  const at = land.hit(raycaster.ray, point);
  if (!at) return;
  const x = at.x + stroke.dx, z = at.z + stroke.dz;
  if (!land.inside(x, z)) return;
  Object.assign(stroke.item, { x, z });
  stroke.changed = dirtyItems = true;
}

function finish() {
  const changed = stroke?.changed;
  stroke = null;
  if (changed) commit();
}

function cancel() {
  if (stroke?.changed) restore(past[now]);
  stroke = null;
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
    ball.phi = THREE.MathUtils.clamp(ball.phi + turn[1], 0.05, controls.maxPolarAngle);
    ball.radius = THREE.MathUtils.clamp(ball.radius * turn[2], controls.minDistance, controls.maxDistance);
    camera.position.setFromSpherical(ball).add(controls.target);
    controls.update();
  } else if (e.key === "Enter" && !stroke) {
    e.preventDefault();
    camera.updateMatrixWorld();
    const box = canvas.getBoundingClientRect();
    lastPointer = { clientX: box.left + box.width / 2, clientY: box.top + box.height / 2 };
    begin(lastPointer);
    if (stroke && SCULPT.includes(state.tool)) work(0.2);
    finish();
  }
});
addEventListener("keydown", (e) => {
  if (e.target.matches("input[type=text]")) return;
  const key = e.key.toLowerCase();
  if ((e.ctrlKey || e.metaKey) && (key === "z" || key === "y")) {
    e.preventDefault();
    step(key === "y" || e.shiftKey ? 1 : -1);
  } else if ((key === "delete" || key === "backspace") && state.chosen && !stroke) removeChosen();
});

// ---------- 面板 ----------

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
  if (tool !== "pick") choose(null);
  $("groundRow").hidden = tool !== "paint";
  $("kindRow").hidden = tool !== "put";
  $("radiusRow").hidden = ["put", "pick", "look"].includes(tool);
  $("powerRow").hidden = !SCULPT.includes(tool);
  const look = tool === "look";
  controls.mouseButtons = { LEFT: look ? THREE.MOUSE.ROTATE : null, MIDDLE: THREE.MOUSE.PAN, RIGHT: THREE.MOUSE.ROTATE };
  controls.touches.ONE = look ? THREE.TOUCH.ROTATE : null;
  canvas.style.cursor = look ? "grab" : tool === "pick" ? "pointer" : "crosshair";
  clearTimeout(hintTimer);
  $("hint").textContent = TOOLS[tool][1] + MOVE;
}

function choose(item) {
  state.chosen = item;
  $("chosen").hidden = !item;
  mark.visible = false;
  if (!item) return;
  $("chosenName").textContent = `選取中：${KINDS[item.kind].name}`;
  $("turn").value = Math.round(THREE.MathUtils.radToDeg(THREE.MathUtils.euclideanModulo(item.turn, TAU)) / 5) * 5 % 360;
  $("size").value = item.size;
  label();
}

function removeChosen() {
  props.setItems(props.items.filter((i) => i !== state.chosen));
  choose(null);
  dirtyItems = true;
  commit();
}

function label() {
  $("radiusValue").textContent = `${$("radius").value} 公尺`;
  $("powerValue").textContent = $("power").value;
  $("wideValue").textContent = `約 ${$("wide").value} 公尺`;
  $("tallValue").textContent = `約 ${$("tall").value} 公尺`;
  $("turnValue").textContent = `${$("turn").value}°`;
  $("sizeValue").textContent = `${Math.round($("size").value * 100)}%`;
}

choice($("tools"), Object.entries(TOOLS).map(([k, v]) => [k, v[0]]), state.tool, setTool);
choice($("groundRow"), [[0, "自動"], [1, "草地"], [2, "沙地"], [3, "岩石"]], 0, (v) => (state.ground = v));
choice($("kindRow"), Object.entries(KINDS).map(([k, v]) => [k, v.name]), state.kind, (v) => (state.kind = v));
for (const input of document.querySelectorAll("input[type=range]")) input.addEventListener("input", label);
$("turn").addEventListener("input", () => { state.chosen.turn = THREE.MathUtils.degToRad(Number($("turn").value)); dirtyItems = true; });
$("size").addEventListener("input", () => { state.chosen.size = Number($("size").value); dirtyItems = true; });
$("turn").onchange = $("size").onchange = commit;
$("undo").onclick = () => step(-1);
$("redo").onclick = () => step(1);
$("remove").onclick = removeChosen;
$("copy").onclick = () => {
  if (props.items.length >= props.MAX) return say(`最多擺 ${props.MAX} 個東西。`);
  const from = state.chosen, away = KINDS[from.kind].radius * 1.5;
  const x = from.x + away < land.HALF ? from.x + away : from.x - away;
  const item = { ...from, x };
  props.items.push(item);
  choose(item);
  dirtyItems = true;
  commit();
};
$("random").onclick = () => { randomIsland(Math.floor(Math.random() * 1e9)); commit(); say("換了一座新的島。想回到上一座，按「復原」。"); };
$("clear").onclick = () => {
  land.heights.fill(land.FLOOR);
  land.ground.fill(0);
  props.setItems([]);
  choose(null);
  dirtyLand = dirtyItems = true;
  commit();
  say("已清空，只剩海面。想拿回來，按「復原」。");
};
$("light").onclick = () => setLight(!state.night);
$("name").onchange = remember;
$("save").onclick = () => download(new Blob([JSON.stringify(toFile())], { type: "application/json" }), ".island.json");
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
    say("讀不了這個檔案。請選「存成檔案」產生的 .island.json。");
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
  if (dirtyItems || dirtyLand) props.sync(land.heightAt);
  dirtyLand = dirtyItems = false;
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
  randomIsland(8);
}
setTool(state.tool);
setLight(false);
label();
commit();

const still = matchMedia("(prefers-reduced-motion: reduce)");
let before = 0;
renderer.setAnimationLoop((time) => {
  const dt = Math.min((time - before) / 1000, 0.05);
  before = time;
  if (!still.matches) setSeaTime(time / 1000);
  controls.update();
  if (lastPointer) {
    camera.updateMatrixWorld();
    aim(lastPointer);
  }
  if (stroke && !stroke.item && lastPointer) work(dt);
  refresh();
  const at = lastPointer && !["look", "pick"].includes(state.tool) ? locate() : null;
  if (at) drawRing(ring, at.x, at.z, radiusNow());
  else ring.visible = false;
  if (state.chosen) drawRing(mark, state.chosen.x, state.chosen.z, KINDS[state.chosen.kind].radius * state.chosen.size);
  renderer.render(scene, camera);
});
