// 大陸板塊設計：畫面、操作、復原與檔案。
// 板塊的計算在 model.js，畫法在 draw.js，球面、海和調色工具沿用 planet/。
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { TAU, randomFrom } from "../drift/models/kit.js";
import * as land from "../planet/terrain.js";
import * as sky from "../planet/look.js";
import { createPicker } from "../planet/picker.js";
import * as model from "./model.js";
import * as draw from "./draw.js";

const $ = (id) => document.getElementById(id);
const { plates, setup } = model;
const { clamp } = THREE.MathUtils;
const STORE = "plates-design", SEND = "plates-to-planet";
const CELL = 0.035; // 筆刷一格大約是一個三角形的寬度（弧度）
const PULL = 0.04;  // 拖多遠是一公分／年（弧度）

const view = $("view"), map = $("map");
const TOUCH = matchMedia("(pointer: coarse)").matches;
const TOOLS = {
  push: ["推動", "點一塊板塊來選取。按住拖曳，決定它往哪裡漂，拖越遠越快。"],
  cut: ["切開", "從板塊外面按住，劃過整塊板塊到另一邊，就會切成兩塊。"],
  spread: ["改範圍", "從一塊板塊裡面按住往外拖，把它的範圍畫大。"],
  land: ["畫大陸", "按住拖曳，畫出大陸。亮的是大陸，暗的是海洋。"],
  sea: ["畫海洋", "按住拖曳，把大陸變回海洋。"],
  look: ["轉視角", "拖曳轉動視角。"],
};
const BRUSH = ["spread", "land", "sea"];
const hintOf = (tool) => TOOLS[tool][1] + (!TOUCH ? "右鍵拖曳轉視角，球體可以用滾輪縮放。" : tool === "look" ? "其他工具也可以用兩指轉視角。" : "");
const state = { tool: "push", see: "plates", as: "globe", chosen: 0, marks: true, style: "green", turn: 0 };
const chosen = () => plates[state.chosen];

// ---------- 畫面 ----------

const renderer = new THREE.WebGLRenderer({ canvas: view, antialias: true });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x050a1a);
const camera = new THREE.PerspectiveCamera(45, 1, 1, 2400);
camera.position.set(0, 18, 62);
const R = land.shape.radius;
const controls = new OrbitControls(camera, view);
Object.assign(controls, { enablePan: false, minDistance: R * 1.6, maxDistance: R * 7 });
controls.touches.TWO = THREE.TOUCH.DOLLY_ROTATE;

const fill = new THREE.HemisphereLight(0xd6e6ff, 0x5a6a90, 1.5), sun = new THREE.DirectionalLight(0xfff0dc, 2.4);
land.mesh.castShadow = land.mesh.receiveShadow = false;
draw.globe.scale.setScalar(R);
Object.assign(sky.look, { clouds: 0, moons: 0, ring: false, air: 40 }); // 這裡只看地形，雲和衛星留到星球設計再加
scene.add(fill, sun, land.mesh, sky.group, draw.globe, draw.lines);
{
  const random = randomFrom(20261224), at = [], shade = [];
  for (let i = 0; i < 1600; i++) {
    const a = random() * TAU, y = random() * 2 - 1, w = Math.sqrt(1 - y * y), light = 0.12 + 0.6 * random() ** 3;
    at.push(w * Math.sin(a) * 1200, y * 1200, w * Math.cos(a) * 1200);
    shade.push(light * 0.75, light * 0.85, light);
  }
  scene.add(new THREE.Points(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(at, 3)).setAttribute("color", new THREE.Float32BufferAttribute(shade, 3)),
    new THREE.PointsMaterial({ vertexColors: true, size: 2, sizeAttenuation: false })));
}

// 筆刷的圈和切開的線
const WIRE = 600;
const wire = new THREE.Line(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(new Float32Array(WIRE * 3), 3)),
  new THREE.LineBasicMaterial({ depthTest: false, transparent: true, toneMapped: false }));
wire.frustumCulled = false;
wire.renderOrder = 6;
scene.add(wire);
const spot = new THREE.Vector3();
const ground = (d) => (state.see === "land" ? land.surfaceAt(d) : R); // 看得到的表面有多高
function wires() {
  if (stroke?.line) return stroke.line.length > 1 ? [{ dirs: stroke.line, closed: false }] : [];
  const at = BRUSH.includes(state.tool) && pointer ? locate(pointer) : null;
  if (!at) return [];
  const { east, north } = model.compass(at), wide = brushWide();
  return [{ closed: true, dirs: Array.from({ length: 48 }, (_, i) => at.clone().multiplyScalar(Math.cos(wide))
    .addScaledVector(east, Math.sin(wide) * Math.cos(i * TAU / 48)).addScaledVector(north, Math.sin(wide) * Math.sin(i * TAU / 48))) }];
}
function placeWire([one]) {
  wire.visible = !!one;
  if (!one) return;
  const p = wire.geometry.attributes.position, dirs = one.closed ? [...one.dirs, one.dirs[0]] : one.dirs.slice(-WIRE);
  dirs.forEach((d, i) => { spot.copy(d).normalize(); spot.multiplyScalar(ground(spot) * 1.012); p.setXYZ(i, spot.x, spot.y, spot.z); });
  p.needsUpdate = true;
  wire.geometry.setDrawRange(0, dirs.length);
}

// ---------- 重新計算 ----------

let playing = false, clock = 0; // 正在播放漂流，播到第幾百萬年
let dirtyPlates = true, dirtyLand = true, dirtyMap = true, dirtyNames = true, middles = [];
function refresh() {
  if (dirtyPlates) {
    model.moveTo(Number($("time").value));
    model.findEdges();
    middles = model.centers();
    showRelations();
    dirtyLand = true;
  }
  // 看板塊時，等放開滑鼠或播放停下來再算地形，畫的時候比較順
  if (dirtyLand && (state.see === "land" || (!stroke && !playing))) {
    model.terrain(land.heights);
    land.setHeights(land.heights);
    land.rebuild();
    sky.apply();
    dirtyLand = false;
    dirtyPlates = true;
    $("stats").textContent = `${plates.length} 塊板塊｜${land.hasSea() ? `陸地 ${Math.round(land.measure().land * 100)}%` : "沒有海"}`;
  }
  if (dirtyPlates) {
    if (state.see === "plates" || !map.hidden) (state.see === "plates" ? draw.paintPlates : draw.paintTerrain)();
    draw.buildMarks(state.chosen);
    draw.placeMarks(state.see === "plates");
    dirtyMap = dirtyNames = true;
  }
  dirtyPlates = false;
}

const ctx = map.getContext("2d"), backing = document.createElement("canvas"); // 底圖和邊界先畫好，移動筆刷時只重畫圈
let box = { x: 0, y: 0, w: 1, h: 1 };
let lastWires = "";
function drawFlat(list) {
  const key = list.map((w) => w.dirs.length + w.dirs.at(-1).toArray().join()).join();
  if (!dirtyMap && key === lastWires) return;
  if (dirtyMap) {
    draw.drawPicture();
    backing.width = map.width; backing.height = map.height;
    const under = backing.getContext("2d");
    under.fillStyle = "#050a1a";
    under.fillRect(0, 0, map.width, map.height);
    draw.drawMap(under, box, state.turn, state.marks);
  }
  lastWires = key;
  dirtyMap = false;
  ctx.drawImage(backing, 0, 0);
  draw.drawWires(ctx, box, state.turn, list);
}

// 名字放在箭頭起點的旁邊，避開箭頭
const labels = Array.from({ length: model.MAX }, () => $("names").appendChild(document.createElement("span")));
const eye = new THREE.Vector3();
function toScreen(d) {
  if (state.as === "map") {
    const [u, v] = draw.toMap(d, state.turn), k = devicePixelRatio || 1;
    return [(box.x + u * box.w) / k, (box.y + v * box.h) / k];
  }
  spot.copy(d).multiplyScalar(ground(d));
  if (eye.subVectors(camera.position, spot).dot(d) < R * 0.12) return null; // 在背面
  spot.project(camera);
  return [(spot.x + 1) / 2 * view.clientWidth, (1 - spot.y) / 2 * view.clientHeight];
}
function placeNames() {
  labels.forEach((label, n) => {
    const from = state.marks && plates[n] && middles[n]?.at, at = from && toScreen(from);
    label.hidden = !at;
    if (!at) return;
    const tip = draw.arrowTip(n, from), end = tip && toScreen(tip), up = end && end[1] > at[1];
    label.className = n === state.chosen ? "on" : "";
    if (label.textContent !== plates[n].name) label.textContent = plates[n].name;
    const half = label.offsetWidth / 2, x = clamp(at[0], half, Math.max(half, $("scene").clientWidth - half)); // 不要超出畫面
    label.style.transform = `translate(${x}px, ${at[1]}px) translate(-50%, ${up ? "calc(-100% - 14px)" : "14px"})`;
  });
}

// ---------- 復原、自動儲存 ----------

let past = [], now = -1;
const snapshot = () => ({ data: model.pack(), sea: land.shape.sea, style: state.style, chosen: state.chosen });
function restore(s) {
  model.unpack(s.data);
  setStyle(s.style);
  land.shape.sea = s.sea;
  state.chosen = Math.min(s.chosen, plates.length - 1);
  $("time").value = 0;
  changed();
}
function changed() { // 設計換過：重新計算，並讓面板顯示目前的設定
  dirtyPlates = true;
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
  stop();
  now += by;
  restore(past[now]);
  afterChange();
}
function afterChange() {
  $("undo").disabled = now <= 0;
  $("redo").disabled = now >= past.length - 1;
  remember();
}
function remember() {
  try { localStorage.setItem(STORE, JSON.stringify(toFile())); }
  catch { say("這個瀏覽器不能自動儲存，記得存成檔案。"); }
}

// 時間往後推之後再動手改，就從看到的樣子繼續
function settle() {
  stop();
  if (!model.time) return;
  const keep = chosen(), t = model.time, gone = model.settle();
  state.chosen = Math.max(0, plates.indexOf(keep));
  $("time").value = 0;
  model.moveTo(0);
  changed();
  refresh();
  say(`從 ${t} 百萬年後的樣子繼續設計。${gone.length ? `${gone.join("、")} 已經被蓋掉。` : ""}想回到原本的樣子，按「復原」。`);
}

// ---------- 檔案 ----------

const between = (n, lo, hi) => Number.isFinite(n) && n >= lo && n <= hi;
const toFile = () => ({ type: "plates", version: 1, name: $("name").value.trim(), sea: land.shape.sea, style: state.style, ...model.pack() });
function fromFile(data) {
  if (data?.type !== "plates" || data.version !== 1 || !Object.hasOwn(sky.STYLES, data.style)
    || !(data.sea === land.NO_SEA || between(data.sea, -0.2, 0.25))) throw new Error("格式不對");
  model.unpack(data);
  setStyle(data.style);
  land.shape.sea = data.sea;
  state.chosen = 0;
  $("time").value = 0;
  $("name").value = String(data.name ?? "").slice(0, 40);
  changed();
}

// 星球設計讀得懂的檔案：地形用現在看到的樣子，其他是星球設計的預設值
function toPlanet() {
  refresh();
  const round = (n) => Math.round(n * 1e4) / 1e4;
  return JSON.stringify({
    type: "planet", version: 1, name: $("name").value.trim(), style: state.style,
    shape: { radius: 20, sea: land.shape.sea }, colors: { ...land.colors }, look: { ...sky.look, air: 55, clouds: 8, moons: 1 },
    heights: Array.from(land.heights, round), ground: "0".repeat(land.FACES), items: [],
  });
}

function download(blob, ending) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = ($("name").value.trim() || "plates").replace(/[\\/:*?"<>|]/g, "_") + ending;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
  say(`已匯出 ${link.download}`);
}

// ---------- 工具 ----------

let stroke = null, pointer = null; // 正在畫的一筆；游標最後的位置
const raycaster = new THREE.Raycaster(), ball = new THREE.Sphere(new THREE.Vector3(), R);
const brushWide = () => Number($("wide").value) * CELL;

// 螢幕上的位置 → 球面方向，沒碰到是 null
function locate(e) {
  const canvas = state.as === "map" ? map : view, area = canvas.getBoundingClientRect();
  if (state.as === "map") {
    const k = map.width / area.width, u = ((e.clientX - area.left) * k - box.x) / box.w, v = ((e.clientY - area.top) * k - box.y) / box.h;
    return u < 0 || u > 1 || v < 0 || v > 1 ? null : draw.toDirection(u, v, state.turn);
  }
  raycaster.setFromCamera(new THREE.Vector2((e.clientX - area.left) / area.width * 2 - 1, 1 - (e.clientY - area.top) / area.height * 2), camera);
  if (state.see === "land") return land.hit(raycaster.ray);
  return raycaster.ray.intersectSphere(ball, new THREE.Vector3())?.normalize() ?? null;
}

function begin(e) {
  const { tool } = state;
  if (tool === "look") { stroke = { spin: true, x: e.clientX, turn: state.turn }; return; }
  const at = locate(e);
  if (!at) { if (tool === "cut") stroke = { line: [], x: e.clientX, y: e.clientY }; return; } // 切開可以從星球外面開始劃
  settle();
  const plate = model.base.plate[model.nearest(at)];
  if (tool === "push") {
    choose(plate);
    stroke = { start: at, x: e.clientX, y: e.clientY };
  } else if (tool === "cut") stroke = { line: [at], x: e.clientX, y: e.clientY };
  else {
    if (tool === "spread") choose(plate);
    stroke = { last: at };
    brush(at);
  }
}

function brush(at) {
  const hit = state.tool === "spread" ? model.paintPlate(state.chosen, at, brushWide()) : model.paintCrust(state.tool === "land" ? 1 : 0, at, brushWide());
  if (hit) stroke.changed = dirtyPlates = true;
}

function drag(e) {
  if (!stroke) return;
  if (stroke.spin) {
    if (state.as === "map") { state.turn = stroke.turn - (e.clientX - stroke.x) * (map.width / map.clientWidth) / box.w * TAU; dirtyMap = dirtyNames = true; }
    return;
  }
  if (stroke.line) { // 滑鼠很快時補上中間的位置，從星球外面劃進來也接得上
    const { x, y } = stroke, steps = Math.ceil(Math.hypot(e.clientX - x, e.clientY - y) / 5);
    for (let i = 1; i <= steps; i++) {
      const at = locate({ clientX: x + (e.clientX - x) * i / steps, clientY: y + (e.clientY - y) * i / steps });
      if (!at) continue;
      if (!stroke.line.length) settle();
      if (!stroke.line.length || stroke.line.at(-1).distanceTo(at) > 0.012) stroke.line.push(at);
    }
    Object.assign(stroke, { x: e.clientX, y: e.clientY });
    return;
  }
  const at = locate(e);
  if (!at) return;
  if (stroke.start) {
    if (!stroke.changed && Math.hypot(e.clientX - stroke.x, e.clientY - stroke.y) < 8) return;
    const far = stroke.start.angleTo(at);
    if (far < 1e-3) return;
    // 把拖曳的方向搬到板塊中心，箭頭才會跟手的方向一致
    const middle = middles[state.chosen].at, axis = new THREE.Vector3().crossVectors(stroke.start, at).normalize();
    const way = axis.clone().cross(middle);
    if (way.length() < 0.15) return;
    model.push(state.chosen, middle, way.normalize(), Math.max(0.5, Math.round(far / PULL * 2) / 2));
    stroke.changed = dirtyPlates = true;
    showMotion();
  } else if (stroke.last) {
    // 滑鼠很快時補上中間的位置，畫出來才不會斷
    const from = stroke.last.clone(), steps = Math.ceil(from.angleTo(at) / (brushWide() * 0.5));
    for (let i = 1; i <= steps; i++) brush(new THREE.Vector3().lerpVectors(from, at, i / steps).normalize());
    stroke.last = at;
  }
}

function finish() {
  const done = stroke;
  stroke = null;
  if (!done) return;
  if (done.line) {
    if (done.line.length < 2) return say("按住從板塊的一邊劃到另一邊，才能切開。");
    if (plates.length >= model.MAX) return say(`最多 ${model.MAX} 塊板塊。先把其中一塊併入鄰居再切。`);
    const made = model.cut(done.line);
    if (!made) return say("沒有切到底。從板塊的邊界外面開始，劃到另一邊的外面。");
    split(made);
  } else if (done.changed) {
    const keep = chosen(), gone = model.tidy();
    if (gone.length) {
      state.chosen = Math.max(0, plates.indexOf(keep));
      say(`${gone.join("、")} 整塊被蓋掉了。想拿回來，按「復原」。`);
    }
    changed();
    commit();
  }
}
function split({ from, fresh }) {
  state.chosen = fresh;
  changed();
  commit();
  say(`「${plates[from].name}」切成兩塊了，新的一塊往反方向漂。`);
}
function cancel() {
  if (stroke?.changed) restore(past[now]);
  stroke = null;
}

const fingers = new Set();
let slide = null; // 平面圖用右鍵或兩指移動
for (const canvas of [view, map]) {
  canvas.addEventListener("pointerdown", (e) => {
    fingers.add(e.pointerId);
    turning = null;
    pointer = e;
    if (canvas === map) map.setPointerCapture(e.pointerId);
    if (fingers.size > 1 || (canvas === map && e.button === 2)) {
      cancel();
      if (canvas === map) slide = { id: e.pointerId, x: e.clientX, turn: state.turn };
      return;
    }
    if (e.button === 0) begin(e);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (slide) {
      if (slide.id === e.pointerId) { state.turn = slide.turn - (e.clientX - slide.x) * (map.width / map.clientWidth) / box.w * TAU; dirtyMap = dirtyNames = true; }
      return;
    }
    if (fingers.size > 1) return;
    pointer = e;
    drag(e);
  });
  canvas.addEventListener("pointerleave", () => { if (!stroke) pointer = null; });
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
}
addEventListener("pointerup", (e) => {
  fingers.delete(e.pointerId);
  if (slide) { if (slide.id === e.pointerId) slide = null; }
  else if (e.button === 0) finish();
  if (e.pointerType === "touch") pointer = null;
});
addEventListener("pointercancel", (e) => { fingers.delete(e.pointerId); slide = null; cancel(); pointer = null; });
addEventListener("blur", () => { fingers.clear(); slide = null; finish(); });

// 鍵盤：畫面有焦點時可以轉視角，並在畫面中央使用工具
const orbit = new THREE.Spherical();
function useCenter(canvas) {
  const area = canvas.getBoundingClientRect(), e = { clientX: area.left + area.width / 2, clientY: area.top + area.height / 2 };
  if (state.tool === "cut") return say("用鍵盤時，請按下方的「切成兩塊」。");
  camera.updateMatrixWorld();
  begin(e);
  finish();
}
view.addEventListener("keydown", (e) => {
  const turn = { ArrowLeft: [-0.1, 0, 1], ArrowRight: [0.1, 0, 1], ArrowUp: [0, -0.08, 1], ArrowDown: [0, 0.08, 1], "+": [0, 0, 0.9], "=": [0, 0, 0.9], "-": [0, 0, 1.1] }[e.key];
  if (turn && !e.ctrlKey && !e.metaKey) {
    e.preventDefault();
    orbit.setFromVector3(camera.position);
    orbit.theta += turn[0];
    orbit.phi = clamp(orbit.phi + turn[1], 0.05, Math.PI - 0.05);
    orbit.radius = clamp(orbit.radius * turn[2], controls.minDistance, controls.maxDistance);
    camera.position.setFromSpherical(orbit);
    controls.update();
  } else if (e.key === "Enter" && !stroke) { e.preventDefault(); useCenter(view); }
});
map.addEventListener("keydown", (e) => {
  if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
    e.preventDefault();
    state.turn += e.key === "ArrowLeft" ? -0.1 : 0.1;
    dirtyMap = dirtyNames = true;
  } else if (e.key === "Enter" && !stroke) { e.preventDefault(); useCenter(map); }
});
addEventListener("keydown", (e) => {
  if (e.target.matches("input[type=text], input[type=number]")) return;
  const key = e.key.toLowerCase();
  if ((e.ctrlKey || e.metaKey) && (key === "z" || key === "y")) {
    e.preventDefault();
    step(key === "y" || e.shiftKey ? 1 : -1);
  }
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
  if (tab.id === "tab-land") see("land"); // 調地形時看地形，調顏色時看板塊
  if (tab.id === "tab-tint") see("plates");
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
  hintTimer = setTimeout(() => ($("hint").textContent = hintOf(state.tool)), 5000);
}

function choice(parent, entries, current, pick) {
  for (const [value, text] of entries) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = text;
    button.dataset.value = value;
    button.setAttribute("aria-pressed", value === current);
    button.onclick = () => { press(parent, value); pick(value); };
    parent.append(button);
  }
}
const press = (parent, value) => { for (const b of parent.children) b.setAttribute("aria-pressed", b.dataset.value === value); };

function setTool(tool) {
  state.tool = tool;
  $("wideRow").hidden = !BRUSH.includes(tool);
  const look = tool === "look";
  controls.mouseButtons = { LEFT: look ? THREE.MOUSE.ROTATE : null, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE };
  controls.touches.ONE = look ? THREE.TOUCH.ROTATE : null;
  view.style.cursor = map.style.cursor = look ? "grab" : tool === "push" ? "move" : "crosshair";
  clearTimeout(hintTimer);
  $("hint").textContent = hintOf(tool);
}

function see(what) {
  state.see = what;
  for (const b of $("see").children) b.setAttribute("aria-pressed", b.dataset.see === what);
  draw.globe.visible = what === "plates";
  land.mesh.visible = sky.group.visible = what === "land";
  dirtyPlates = true;
}
function showAs(as) {
  state.as = as;
  for (const b of $("as").children) b.setAttribute("aria-pressed", b.dataset.as === as);
  if (as === "map") state.turn = Math.atan2(camera.position.x, camera.position.z); // 接著看球體正面的地方
  else {
    orbit.setFromVector3(camera.position);
    orbit.theta = state.turn;
    camera.position.setFromSpherical(orbit);
  }
  view.hidden = as === "map";
  map.hidden = as !== "map";
  pointer = null;
  dirtyPlates = dirtyMap = true;
  resize();
}
for (const b of $("see").children) b.onclick = () => see(b.dataset.see);
for (const b of $("as").children) b.onclick = () => showAs(b.dataset.as);

function choose(n) {
  if (n === state.chosen) return;
  state.chosen = n;
  changed();
}

// 從清單選到背面的板塊時，把它轉到前面
const quick = matchMedia("(prefers-reduced-motion: reduce)");
let turning = null;
function face(n) {
  const at = model.centers()[n].at;
  if (!at) return;
  if (state.as === "map") return;
  const from = camera.position.clone().normalize();
  if (from.dot(at) > 0.75) return;
  const to = at.clone();
  to.y = clamp(to.y, -0.8, 0.8); // 不要轉到正上方，不然會分不清方向
  turning = { from: new THREE.Spherical().setFromVector3(from), to: new THREE.Spherical().setFromVector3(to), t: quick.matches ? 1 : 0 };
}
function turnCamera(dt) {
  if (!turning) return;
  const { from, to } = turning, t = (turning.t = Math.min(1, turning.t + dt / 0.35)), k = t * t * (3 - 2 * t);
  const round = ((to.theta - from.theta + Math.PI) % TAU + TAU) % TAU - Math.PI;
  camera.position.setFromSpherical(orbit.set(camera.position.length(), from.phi + (to.phi - from.phi) * k, from.theta + round * k));
  if (t === 1) turning = null;
}

const WAYS = ["北", "東北", "東", "東南", "南", "西南", "西", "西北"];
function showMotion() {
  const middle = middles[state.chosen]?.at ?? model.centers(model.base)[state.chosen].at, { angle, speed } = model.heading(state.chosen, middle);
  $("angle").value = Math.round(angle / 5) * 5 % 360;
  $("speed").value = Math.round(speed * 2) / 2;
  $("angleValue").textContent = speed < 0.1 ? "不動" : `${WAYS[Math.round(angle / 45) % 8]} ${$("angle").value}°`;
  $("speedValue").textContent = `${$("speed").value} 公分／年`;
}

// 邊界的記號，和畫面上的一樣
const T = draw.TONES;
const SIGNS = {
  close: `<path d="M0 15h48" stroke="${T.close}" stroke-width="4"/><path d="M6 13l6-9 6 9zM30 13l6-9 6 9z" fill="${T.close}"/>`,
  open: `<path d="M0 8.5h48M0 15.5h48" stroke="${T.open}" stroke-width="3"/>`,
  slide: `<path d="M4 12h10M19 12h10M34 12h10" stroke="${T.slide}" stroke-width="4"/>`,
  still: `<path d="M0 12h48" stroke="${T.still}" stroke-width="2"/>`,
};
let lastRelations = "";
function showRelations() {
  const list = model.relations(state.chosen), key = JSON.stringify([list, plates.map((p) => p.name)]);
  if (key === lastRelations) return; // 沒變就不動，報讀器才不會一直重念
  lastRelations = key;
  $("next").replaceChildren(...list.map(({ other, kind, result }) => {
    const li = document.createElement("li"), text = document.createElement("div"), small = document.createElement("small");
    li.innerHTML = `<svg viewBox="0 0 48 24" aria-hidden="true">${SIGNS[kind]}</svg>`;
    small.textContent = `${model.EDGES[kind]}：${result}`;
    text.append(plates[other].name, small);
    li.append(text);
    return li;
  }));
}

function showChips() {
  for (const holder of document.querySelectorAll(".chips")) {
    while (holder.children.length > plates.length) holder.lastChild.remove();
    while (holder.children.length < plates.length) {
      const button = document.createElement("button"), n = holder.children.length;
      button.type = "button";
      button.append(document.createElement("i"), document.createElement("span"));
      button.onclick = () => { choose(n); face(n); };
      holder.append(button);
    }
    plates.forEach((p, n) => {
      const button = holder.children[n], { sea } = draw.shadesOf(p.color);
      button.setAttribute("aria-pressed", n === state.chosen);
      button.firstChild.style.setProperty("--c", p.color);
      button.firstChild.style.setProperty("--d", `rgb(${sea.join(" ")})`);
      button.lastChild.textContent = p.name;
      button.title = p.name;
    });
  }
}

function showPanel() {
  middles = model.centers(model.time ? model.now : model.base);
  showChips();
  $("plateName").value = chosen().name;
  showMotion();
  $("merge").disabled = plates.length < 2;
  $("halve").disabled = plates.length >= model.MAX;
  picker.show(chosen().name, chosen().color, null);
  $("tall").value = setup.tall;
  $("rough").value = setup.rough;
  $("seaRow").hidden = !land.hasSea();
  if (land.hasSea()) $("seaLevel").value = Math.round(land.shape.sea * 100);
  press($("looks"), state.style);
  label();
}
function label() {
  $("wideValue").textContent = `${$("wide").value} 格`;
  $("countValue").textContent = `${$("count").value} 塊`;
  $("partValue").textContent = `${$("part").value}%`;
  $("tallValue").textContent = `${$("tall").value}%`;
  $("roughValue").textContent = `${$("rough").value}%`;
  $("seaLevelValue").textContent = `${$("seaLevel").value > 0 ? "+" : ""}${$("seaLevel").value}%`;
  $("timeValue").textContent = `${$("time").value} 百萬年`;
}

const picker = createPicker($("picker"), {
  input(hex) { chosen().color = hex; dirtyPlates = true; showChips(); },
  done() { if (past[now].data.plates[state.chosen]?.color !== chosen().color) commit(); },
  say: (text) => say(text),
});

function setStyle(name) {
  state.style = name;
  sky.useStyle(name);
}
choice($("kit"), Object.entries(TOOLS).map(([k, v]) => [k, v[0]]), state.tool, setTool);
choice($("looks"), Object.entries(sky.STYLES).map(([k, v]) => [k, v.name]), state.style, (name) => {
  setStyle(name);
  land.shape.sea = sky.STYLES[name].sea ?? land.NO_SEA;
  changed();
  commit();
});

for (const input of document.querySelectorAll("input[type=range]")) input.addEventListener("input", label);
$("undo").onclick = () => step(-1);
$("redo").onclick = () => step(1);
$("plateName").onchange = () => {
  chosen().name = $("plateName").value.trim() || chosen().name;
  changed();
  commit();
};
for (const id of ["angle", "speed"]) {
  $(id).addEventListener("input", () => {
    const angle = Number($("angle").value), speed = Number($("speed").value); // 接續設計會重設拉桿，先記住
    settle();
    model.setHeading(state.chosen, middles[state.chosen].at, angle, speed);
    if (!speed) $("angleValue").textContent = "不動";
    else $("angleValue").textContent = `${WAYS[Math.round(angle / 45) % 8]} ${angle}°`;
    $("angle").value = angle;
    $("speed").value = speed;
    $("speedValue").textContent = `${speed} 公分／年`;
    dirtyPlates = true;
  });
  $(id).addEventListener("change", commit);
}
$("halve").onclick = () => {
  settle();
  const made = model.halve(state.chosen);
  if (made) split(made); else say("這塊太小了，不能再切。");
};
$("merge").onclick = () => {
  settle();
  const { name } = chosen();
  state.chosen = model.merge(state.chosen);
  changed();
  commit();
  say(`「${name}」併入「${chosen().name}」了。`);
};
for (const [id, value] of [["allLand", 1], ["allSea", 0]]) $(id).onclick = () => {
  settle();
  model.fillCrust(state.chosen, value);
  changed();
  commit();
};
function randomPlates(seed) {
  stop();
  model.randomize(seed, Number($("count").value), Number($("part").value) / 100);
  state.chosen = 0;
  $("time").value = 0;
  changed();
}
$("random").onclick = () => { randomPlates(Math.floor(Math.random() * 1e9)); commit(); say("換了一組新的板塊。想回到上一組，按「復原」。"); };
for (const id of ["tall", "rough"]) $(id).addEventListener("input", () => { setup[id] = Number($(id).value); dirtyPlates = true; });
$("seaLevel").addEventListener("input", () => { land.shape.sea = Number($("seaLevel").value) / 100; dirtyPlates = true; });
for (const id of ["tall", "rough", "seaLevel"]) $(id).addEventListener("change", commit);
$("marks").onclick = () => {
  state.marks = !state.marks;
  $("marks").setAttribute("aria-checked", state.marks);
  draw.lines.visible = state.marks;
  dirtyMap = dirtyNames = true;
};

// 時間：拉桿自己拖，或按播放
function stop() { playing = false; $("play").textContent = "播放"; }
$("time").addEventListener("input", () => { stop(); dirtyPlates = true; });
$("play").onclick = () => {
  if (playing) return stop();
  clock = Number($("time").value) >= model.LONGEST ? 0 : Number($("time").value);
  playing = true;
  $("play").textContent = "暫停";
};

$("name").onchange = remember;
$("save").onclick = () => download(new Blob([JSON.stringify(toFile())], { type: "application/json" }), ".plates.json");
$("open").onclick = () => $("file").click();
$("file").onchange = async () => {
  const file = $("file").files[0];
  $("file").value = "";
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    stop();
    fromFile(data);
    commit();
    say(`已讀取 ${file.name}`);
  } catch {
    say("讀不了這個檔案。請選「存成檔案」產生的 .plates.json。");
  }
};
$("planet").onclick = () => download(new Blob([toPlanet()], { type: "application/json" }), ".planet.json");
$("send").onclick = () => {
  try { localStorage.setItem(SEND, toPlanet()); }
  catch { return say("這個瀏覽器不能直接送過去。請按「存成星球檔案」，再到星球設計讀取。"); }
  location.href = "../planet/";
};
$("shot").onclick = () => {
  const canvas = state.as === "map" ? map : view;
  refresh();
  if (canvas === view) { wire.visible = false; renderer.render(scene, camera); }
  else drawFlat([]);
  canvas.toBlob((blob) => (blob ? download(blob, ".png") : say("圖片存不了，請再試一次。")));
};

// ---------- 開始 ----------

function resize() {
  const w = Math.max($("scene").clientWidth, 1), h = Math.max($("scene").clientHeight, 1), k = devicePixelRatio || 1;
  renderer.setPixelRatio(Math.min(k, 2));
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.fov = w < h ? 60 : 45;
  camera.updateProjectionMatrix();
  map.width = Math.round(w * k);
  map.height = Math.round(h * k);
  const wide = Math.min(w - 16, (h - 16) * 2) * k;
  box = { x: (map.width - wide) / 2, y: (map.height - wide / 2) / 2, w: wide, h: wide / 2 };
  dirtyMap = dirtyNames = true;
}
new ResizeObserver(resize).observe($("scene"));

setTool(state.tool);
see(state.see);
try {
  fromFile(JSON.parse(localStorage.getItem(STORE)));
} catch {
  setStyle(state.style);
  land.shape.sea = sky.STYLES[state.style].sea;
  randomPlates(20);
}
resize();
commit();

let before = 0;
renderer.setAnimationLoop((time) => {
  const dt = Math.min((time - before) / 1000, 0.05);
  before = time;
  if (playing) {
    clock = Math.min(clock + dt * 8, model.LONGEST);
    if (Math.floor(clock * 2) !== Math.floor((clock - dt * 8) * 2)) { $("time").value = clock; dirtyPlates = true; label(); }
    if (clock >= model.LONGEST) stop();
  }
  turnCamera(dt);
  controls.rotateSpeed = clamp(camera.position.length() / R / 3 - 0.35, 0.2, 1); // 靠近時轉慢一點
  controls.update();
  sun.position.set(-0.6, 0.75, 1).applyQuaternion(camera.quaternion).multiplyScalar(R * 4);
  camera.updateMatrixWorld();
  refresh();
  const list = wires();
  if (state.as === "map") {
    if (dirtyNames) placeNames();
    drawFlat(list);
  } else {
    placeNames();
    placeWire(list);
    renderer.render(scene, camera);
  }
  dirtyNames = false;
});
