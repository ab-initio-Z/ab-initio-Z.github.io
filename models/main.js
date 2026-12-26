// Blender 模型：看兩個私人倉庫裡的 .glb，調材質、和舊版並排，再存成新的 .glb
// 讀倉庫在 github.js，改檔案在 glb.js。光和天空沿用 drift2/，人是 drift/models/traveler.js
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import "../drift/shadow.js";
import { createTraveler } from "../drift/models/traveler.js";
import { dry } from "../drift2/dry.js";
import { createLight, loadStyle } from "../drift2/light.js";
import { createPost } from "../drift2/post.js";
import { SUN, createSky, setSkyScale } from "../drift2/sky.js";
import { KeyError, NEW_KEY, REPOS, download, hasKey, historyOf, listModels, setKey } from "./github.js";
import { readGlb, valuesOf, writeGlb } from "./glb.js";

const $ = (id) => document.getElementById(id);
const make = (tag, props = {}, ...children) => { const n = Object.assign(document.createElement(tag), props); n.append(...children); return n; };
const say = (text) => ($("hint").textContent = text);
const isOn = (id) => $(id).getAttribute("aria-checked") === "true";
const V = (x, y, z) => new THREE.Vector3(x, y, z);

/* ---------- 畫面 ---------- */

const renderer = new THREE.WebGLRenderer({ canvas: $("view"), antialias: true });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100), controls = new OrbitControls(camera, renderer.domElement);
const stage = new THREE.Group(); // 正在畫的模型和人，會搬到攝影棚或遊戲的場景裡

function softSun(sun) {
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.radius = 0.2;
  return sun;
}
const studio = (() => {
  const scene = new THREE.Scene(), sun = softSun(new THREE.DirectionalLight(0xfff4e6, 2.2)), maker = new THREE.PMREMGenerator(renderer);
  scene.background = new THREE.Color(0x5b6480);
  scene.environment = maker.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.7;
  maker.dispose();
  const floor = new THREE.Mesh(new THREE.CircleGeometry(1, 64).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.35 }));
  floor.receiveShadow = true;
  scene.add(sun, sun.target, floor);
  return { scene, sun, floor, way: V(0.55, 1, 0.75).normalize(), exposure: 1 };
})();
let space = null; // 遊戲的光和天空，第一次打開才準備
async function openSpace() {
  if (space) return;
  const scene = new THREE.Scene(), sky = createSky(renderer, true), light = createLight(renderer, scene), post = createPost(renderer);
  softSun(light.sun);
  scene.add(sky.group, light.sun, light.sun.target, light.stars, light.fill);
  const maker = new THREE.PMREMGenerator(renderer);
  scene.environment = maker.fromScene(new THREE.Scene().add(sky.group.children[0].clone()), 0, 0.1, 10).texture;
  maker.dispose();
  await styled;
  space = { scene, sky, sun: light.sun, way: SUN, post, exposure: renderer.toneMappingExposure };
}
const styled = loadStyle();

let now = null, other = null; // 正在看的、拿來並排的
let stale = true, reach = 1, tall = 1;
const redraw = () => (stale = true);
controls.addEventListener("change", redraw);

const person = dry(createTraveler().group);
person.rotation.y = Math.PI; // 面向模型的正面
person.traverse((o) => { o.castShadow = o.receiveShadow = true; });

const place = () => (isOn("game") && space ? space : studio);
function drawOne(one, shift, from = camera) {
  const at = place(), w = $("view").clientWidth, h = $("view").clientHeight;
  stage.clear();
  stage.add(one.group);
  if (isOn("person")) { person.position.copy(one.spot); stage.add(person); }
  if (at.scene !== stage.parent) at.scene.add(stage);
  renderer.toneMappingExposure = at.exposure;
  if (shift) from.setViewOffset(w, h, w * shift, 0, w, h);
  if (at === space) at.post.render(at.scene, from, reach > 1); // 比一公尺小的東西不加角落的陰影，那是照遊戲的大小算的
  else renderer.render(at.scene, from);
  if (shift) from.clearViewOffset();
}
function draw() {
  if (!now) { renderer.setRenderTarget(null); return renderer.render(studio.scene, camera); }
  if (!other) return drawOne(now, 0);
  const w = $("view").clientWidth, h = $("view").clientHeight, half = Math.round(w / 2);
  renderer.setScissorTest(true);
  renderer.setScissor(0, 0, half, h);
  drawOne(now, 0.25);
  renderer.setScissor(half, 0, w - half, h);
  drawOne(other, -0.25);
  renderer.setScissorTest(false);
}

function resize() {
  const w = Math.max($("scene").clientWidth, 1), h = Math.max($("scene").clientHeight, 1);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.setSize(w, h, false);
  space?.post.setSize(renderer.domElement.width, renderer.domElement.height);
  setSkyScale(renderer.domElement.height);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  redraw();
}
new ResizeObserver(resize).observe($("scene"));

// 依模型的大小調好光、影子和鏡頭的範圍
function fit() {
  const all = [now, other].filter(Boolean);
  reach = Math.max(...all.map((o) => o.size.length() / 2), 0.01);
  tall = Math.max(...all.map((o) => o.size.y));
  camera.near = reach / 200;
  camera.far = Math.max(reach * 80, 50);
  camera.updateProjectionMatrix();
  controls.minDistance = reach / 60;
  controls.maxDistance = Math.max(reach * 20, 12); // 小東西也要退得夠遠，才看得到旁邊的人
  for (const at of [studio, space].filter(Boolean)) {
    const { sun, way } = at;
    sun.target.position.set(0, tall / 2, 0);
    sun.position.copy(sun.target.position).addScaledVector(way, reach * 3);
    Object.assign(sun.shadow.camera, { left: -reach * 1.2, right: reach * 1.2, top: reach * 1.2, bottom: -reach * 1.2, near: reach, far: reach * 5 });
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.normalBias = reach * 0.003;
  }
  studio.floor.scale.setScalar(reach * 6);
  studio.floor.position.y = -reach * 0.002;
  redraw();
}
function aim(at, far, way = V(0.55, 0.38, 1)) {
  controls.target.copy(at);
  camera.position.copy(at).addScaledVector(way.normalize(), far);
  controls.update();
  redraw();
}
function whole() {
  if (!now) return;
  const small = isOn("person") && reach < 1.5, r = small ? Math.max(1.15, reach + 0.7) : reach; // 小東西旁邊的人也要整個看得到
  const up = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), slim = Math.min(1, camera.aspect * (other ? 0.5 : 1));
  aim(V(small ? now.spot.x / 2 : 0, (small ? Math.max(tall, 1.8) : tall) / 2, 0), r * 1.02 / Math.sin(Math.atan(up * slim)));
}

/* ---------- 讀模型 ---------- */

const loader = new GLTFLoader();
async function build(bytes, name) {
  const json = readGlb(bytes), { scene, animations, parser } = await loader.parseAsync(bytes, "");
  const group = new THREE.Group().add(scene), box = new THREE.Box3().setFromObject(scene), size = box.getSize(V()), middle = box.getCenter(V());
  scene.position.sub(V(middle.x, box.min.y, middle.z)); // 底部的中央放在原點
  const mats = new Map(), all = new Set();
  let triangles = 0;
  scene.traverse((o) => {
    if (o.isLight || o.isCamera) o.visible = false;
    if (!o.isMesh) return;
    triangles += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3;
    const m = o.material, i = parser.associations.get(m)?.materials;
    o.castShadow = !m.transparent && !m.transmission;
    o.receiveShadow = true;
    all.add(m);
    if (i === undefined) return;
    if (!mats.has(i)) mats.set(i, new Map());
    mats.get(i).set(m, { color: m.color.clone(), rough: m.roughness, metal: m.metalness, glow: m.emissive.clone(), power: m.emissiveIntensity, painted: !!m.map || m.vertexColors });
  });
  group.updateMatrixWorld(true);
  const one = { name, bytes, json, group, scene, size, mats, all, triangles, meshes: json.nodes.filter((n) => n.mesh !== undefined).length, mixer: null, clips: animations };
  if (animations.length) { one.mixer = new THREE.AnimationMixer(scene); for (const c of animations) one.mixer.clipAction(c).play(); one.mixer.update(0); }
  // 大的模型讓人站在上面，小的站在旁邊
  one.spot = V(size.x / 2 + 0.8, 0, 0);
  if (Math.max(size.x, size.z) > 12) {
    ray.set(V(0, size.y + 1, 0), V(0, -1, 0));
    const top = ray.intersectObject(group, true)[0];
    if (top) one.spot.copy(top.point);
  }
  return one;
}
function drop(one) {
  one?.group.removeFromParent();
  one?.group.traverse((o) => o.geometry?.dispose());
  for (const m of one?.all ?? []) {
    for (const t of Object.values(m)) if (t?.isTexture) t.dispose();
    m.dispose();
  }
}
const ray = new THREE.Raycaster(), pointer = new THREE.Vector2();

let models = [], model = null, turn = 0, turnOther = 0;
// 名稱：資料夾和檔名一樣就只寫一次
function nameOf({ path }) {
  const parts = path.replace(/\.glb$/i, "").split("/"), file = parts.pop();
  return parts.at(-1) === file ? parts.join("／") : [...parts, file].join("／");
}
const busy = (on) => { $("scene").classList.toggle("wait", on); $("scene").setAttribute("aria-busy", on); };
function failed(e) {
  console.error(e);
  if (e instanceof KeyError) return door(e.message);
  say(e.message || "這個模型打不開。");
}
async function show(id) {
  const next = models.find((m) => m.id === id), mine = ++turn;
  if (!next) return;
  turnOther++;
  $("model").value = id;
  busy(true);
  say(`正在下載「${nameOf(next)}」…`);
  try {
    const { bytes } = await download(next), one = await build(bytes, nameOf(next));
    if (mine !== turn) return drop(one);
    drop(now);
    drop(other);
    [now, other, model] = [one, null, next];
    history.replaceState(null, "", `?m=${encodeURIComponent(id)}`);
    past.length = future.length = 0;
    edits = restore();
    look = Math.min(...one.mats.keys());
    turned();
    rivals([]);
    fit();
    whole();
    say("拖曳可以轉，滾輪可以縮放，點一個部位就能調它的材質。");
    dispatchEvent(new Event("checkscene"));
    const versions = await historyOf(next).catch((e) => { console.warn(e); return []; }); // 讀不到舊版，不影響看模型
    if (mine === turn) rivals(versions.slice(1));
  } catch (e) { if (mine === turn) failed(e); } finally { if (mine === turn) busy(false); }
}

/* ---------- 並排 ---------- */

function rivals(versions) {
  const was = $("against").value, file = (m) => m.path.split("/").at(-1), same = models.filter((m) => m !== model && file(m) === file(model));
  const group = (label, options) => (options.length ? [make("optgroup", { label }, ...options)] : []);
  $("against").replaceChildren(new Option("不並排", ""), new Option("調之前的樣子", "before"),
    ...group("這個檔案的舊版", versions.map((v) => new Option(`${v.date} ${v.text}`, `ref:${v.ref}`))),
    ...group("同名的其他版本", same.map((m) => new Option(nameOf(m), `id:${m.id}`))),
    ...group("其他模型", models.filter((m) => m !== model && !same.includes(m)).map((m) => new Option(nameOf(m), `id:${m.id}`))));
  $("against").value = other ? was : "";
}
async function compare() {
  const pick = $("against").value, label = $("against").selectedOptions[0].textContent, mine = ++turnOther;
  const swap = (one) => { drop(other); other = one; turned(); fit(); whole(); };
  if (!pick) { swap(null); return say("只看一個。"); }
  busy(true);
  say(`正在準備「${label}」…`);
  try {
    const bytes = pick === "before" ? now.bytes : (await (pick.startsWith("ref:") ? download(model, pick.slice(4)) : download(models.find((m) => m.id === pick.slice(3))))).bytes;
    const one = await build(bytes, label);
    if (mine !== turnOther) return drop(one);
    swap(one);
    say("左邊是現在調的，右邊拿來比。");
  } catch (e) {
    if (mine !== turnOther) return;
    $("against").value = "";
    swap(null);
    failed(e);
  } finally { if (mine === turnOther) busy(false); }
}
$("against").addEventListener("change", compare);

/* ---------- 規格 ---------- */

const long = (m) => (m < 1 ? `${(m * 100).toFixed(1)} 公分` : `${m.toFixed(m < 10 ? 2 : 1)} 公尺`);
const SPEC = [
  ["寬", (o) => long(o.size.x)], ["高", (o) => long(o.size.y)], ["深", (o) => long(o.size.z)],
  ["三角形", (o) => Math.round(o.triangles).toLocaleString()], ["零件", (o) => o.meshes.toLocaleString()],
  ["材質", (o) => o.json.materials?.length ?? 0], ["貼圖", (o) => o.json.images?.length ?? 0], ["動作", (o) => o.clips.length],
  ["檔案", (o) => (o.bytes.byteLength < 1e6 ? `${Math.round(o.bytes.byteLength / 1e3)} KB` : `${(o.bytes.byteLength / 1e6).toFixed(1)} MB`)],
];
function turned() { // 換了模型之後，把面板換成新的內容
  const all = [now, other].filter(Boolean);
  $("spec").replaceChildren(...(other ? [make("tr", {}, make("td"), make("th", { scope: "col", textContent: "左邊" }), make("th", { scope: "col", textContent: "右邊" }))] : []),
    ...SPEC.map(([name, of]) => make("tr", {}, make("th", { scope: "row", textContent: name }), ...all.map((o) => make("td", { textContent: of(o) })))));
  $("line").hidden = $("was").hidden = $("is").hidden = !other;
  $("is").textContent = now.name;
  $("was").textContent = other?.name ?? "";
  $("play").hidden = !all.some((o) => o.mixer);
  for (const o of all) for (const m of o.all) m.wireframe = isOn("wire");
  $("which").replaceChildren(...[...now.mats.keys()].sort((a, b) => a - b).map((i) => new Option(titleOf(i), i)));
  $("near").disabled = $("stand").disabled = !isOn("person");
  refresh();
}

/* ---------- 材質 ---------- */

const SAVE = "glb-material";
let edits = {}, look = 0, flash = null; // edits：{ 第幾個材質: { 改過的數值 } }
const past = [], future = [];
const titleOf = (i) => now.json.materials[i].name || `材質 ${Number(i) + 1}`;
const startOf = (i) => valuesOf(now.json.materials[i]);
const read = () => { try { return JSON.parse(localStorage.getItem(SAVE)) ?? {}; } catch { return {}; } };
// 上次調到一半的接著調。模型更新過，就只留名稱還對得上的材質
function restore() {
  const out = {};
  for (const { name, ...edit } of read()[model.id] ?? []) {
    const i = now.json.materials?.findIndex((m) => m.name === name) ?? -1;
    if (i >= 0 && now.mats.has(i)) out[i] = edit;
  }
  return out;
}
function keep() {
  const all = read(), mine = Object.entries(edits).map(([i, edit]) => ({ name: now.json.materials[i].name, ...edit }));
  if (mine.length) all[model.id] = mine; else delete all[model.id];
  try { localStorage.setItem(SAVE, JSON.stringify(all)); } catch { /* 記不了就算了 */ }
}
function wear() { // 把數值換到畫面上的材質
  if (!now) return;
  for (const [i, set] of now.mats) for (const [m, was] of set) {
    const e = edits[i] ?? {}, p = flash?.i === i ? flash.power : 0;
    "color" in e ? m.color.set(e.color) : m.color.copy(was.color);
    m.roughness = e.rough ?? was.rough;
    m.metalness = e.metal ?? was.metal;
    if ("glow" in e || "power" in e) { const v = { ...startOf(i), ...e }; m.emissive.set(v.glow); m.emissiveIntensity = v.power; }
    else { m.emissive.copy(was.glow); m.emissiveIntensity = was.power; }
    if (p) { m.color.multiplyScalar(1 + p); m.emissive.multiplyScalar(m.emissiveIntensity).addScalar(0.12 * p); m.emissiveIntensity = 1; } // 剛選的亮一下
  }
  redraw();
}
const KNOBS = [
  ["color", "顏色"], ["rough", "粗糙", 0, 100], ["metal", "金屬感", 0, 100], ["glow", "發光的顏色"], ["power", "發光的強度", 0, 10],
];
const showing = (field, v) => (typeof v === "string" ? v : field === "power" ? String(Math.round(v * 10) / 10) : `${Math.round(v * 100)}%`);
const rows = new Map();
for (const [field, name, min, max] of KNOBS) {
  const id = `knob-${field}`, color = min === undefined, part = color || field === "power" ? 1 : 100;
  const input = make("input", color ? { id, type: "color" } : { id, type: "range", min, max, step: field === "power" ? 0.1 : 1 }), out = make("output", { htmlFor: id });
  const row = make("div", { className: color ? "color" : "slider" }, make("label", { htmlFor: id, textContent: name }), out, input);
  input.addEventListener("input", () => put(field, color ? input.value : Number(input.value) / part));
  input.addEventListener("change", settle);
  rows.set(field, { row, input, out, part });
}
$("knobs").append(make("section", {}, make("h2", { textContent: "表面" }), rows.get("color").row, make("p", { id: "painted", className: "note", textContent: "這種材質本身有貼圖或畫好的顏色，這裡的顏色會疊上去。白色是原樣。" }), rows.get("rough").row, rows.get("metal").row),
  make("section", {}, make("h2", { textContent: "發光" }), rows.get("glow").row, rows.get("power").row));

function refresh() {
  if (!now) return;
  const none = !now.mats.size;
  $("undo").disabled = !past.length;
  $("redo").disabled = !future.length;
  $("knobs").hidden = none;
  $("resetOne").disabled = none || !edits[look];
  const list = Object.entries(edits);
  $("resetAll").disabled = $("save").disabled = $("copy").disabled = !list.length;
  $("none").hidden = !!list.length;
  $("changes").replaceChildren(...list.map(([i, edit]) => make("li", {}, make("b", { textContent: titleOf(i) }), changed(i, edit))));
  if (!none) {
    const was = startOf(look), v = { ...was, ...edits[look] };
    $("which").value = look;
    $("painted").hidden = ![...now.mats.get(look).values()].some((b) => b.painted);
    for (const [field, { row, input, out, part }] of rows) {
      if (field === "power") input.max = Math.max(10, Math.ceil(was.power * 2));
      input.value = typeof v[field] === "string" ? v[field] : v[field] * part;
      out.textContent = showing(field, v[field]);
      if (part !== 1 || field === "power") input.setAttribute("aria-valuetext", out.textContent);
      row.classList.toggle("changed", field in (edits[look] ?? {}));
    }
  }
  wear();
}
const changed = (i, edit) => { const was = startOf(i); return KNOBS.filter(([f]) => f in edit).map(([f, name]) => `${name} ${showing(f, was[f])} → ${showing(f, edit[f])}`).join("，"); };

let held = null; // 拉滑桿時，開始前的樣子
function put(field, v) {
  held ??= structuredClone(edits);
  const edit = { ...edits[look], [field]: v }, was = startOf(look);
  if (v === was[field] || (typeof v === "number" && Math.abs(v - was[field]) < 0.0051)) delete edit[field];
  edits = { ...edits, [look]: edit };
  if (!Object.keys(edit).length) delete edits[look];
  refresh();
}
function settle() {
  if (held && JSON.stringify(held) !== JSON.stringify(edits)) { past.push(held); future.length = 0; }
  held = null;
  keep();
  refresh();
}
function change(to, text) {
  settle();
  past.push(edits);
  future.length = 0;
  edits = to;
  settle();
  say(text);
}
function step(from, to, text) {
  settle();
  if (!from.length) return;
  to.push(edits);
  edits = from.pop();
  settle();
  say(text);
}
$("undo").addEventListener("click", () => step(past, future, "復原了一步。"));
$("redo").addEventListener("click", () => step(future, past, "重做了一步。"));
$("resetOne").addEventListener("click", () => { const { [look]: _, ...rest } = edits; change(rest, `「${titleOf(look)}」還原了。`); });
$("resetAll").addEventListener("click", () => change({}, "全部材質都還原了，可以按「復原」拿回來。"));

function choose(i) {
  look = Number(i);
  flash = { i: look, power: 1, since: performance.now() };
  refresh();
  say(`選了「${titleOf(look)}」。`);
}
$("which").addEventListener("change", () => choose($("which").value));

// 點畫面：選材質，或讓人站過去。並排時只有左邊可以點
function hit(e) {
  const r = $("view").getBoundingClientRect();
  let x = (e.clientX - r.left) / r.width;
  if (other) { if (x > 0.5) return null; x += 0.25; }
  now.group.updateMatrixWorld(true);
  ray.setFromCamera(pointer.set(x * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), camera);
  return ray.intersectObject(now.group, true)[0] ?? null;
}
let down = null;
$("view").addEventListener("pointerdown", (e) => (down = [e.clientX, e.clientY]));
$("view").addEventListener("pointerup", (e) => {
  if (!now || e.button || !down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return;
  const found = hit(e);
  if (placing()) {
    if (!found) return say("這裡沒有東西可以站，點模型上面。");
    now.spot.copy(found.point);
    placing(false);
    redraw();
    return say("站好了。");
  }
  if (!found) return other && say("並排時，只有左邊可以點和調。");
  for (const [i, set] of now.mats) if (set.has(found.object.material)) { tab("look"); return choose(i); }
});
$("view").addEventListener("keydown", (e) => {
  const turnBy = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key], zoom = { "+": 0.9, "=": 0.9, "-": 1.11 }[e.key];
  if ((!turnBy && !zoom) || e.ctrlKey || e.metaKey) return;
  e.preventDefault();
  const s = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
  if (turnBy) { s.theta += turnBy[0] * 0.12; s.phi += turnBy[1] * 0.12; s.makeSafe(); }
  if (zoom) s.radius *= zoom;
  camera.position.setFromSpherical(s).add(controls.target);
  controls.update();
  redraw();
});

/* ---------- 開關和按鈕 ---------- */

function placing(on) {
  if (on !== undefined) { $("stand").setAttribute("aria-pressed", on); $("view").classList.toggle("placing", on); }
  return $("stand").getAttribute("aria-pressed") === "true";
}
function flip(id, fn) {
  $(id).addEventListener("click", async () => {
    $(id).setAttribute("aria-checked", !isOn(id));
    await fn(isOn(id));
    redraw();
  });
}
flip("game", async (on) => {
  if (!on) return say("換回攝影棚的光。");
  say("正在準備遊戲的光…");
  await openSpace();
  resize();
  if (now) fit();
  say("這是遊戲裡的光，包含光暈和稜線。赤日在模型後面，轉到背面會比較亮。");
});
flip("wire", (on) => { for (const o of [now, other]) for (const m of o?.all ?? []) m.wireframe = on; });
flip("person", (on) => {
  $("near").disabled = $("stand").disabled = !on;
  placing(false);
  if (now && reach < 1.5) whole();
  if (on) say(reach > 12 ? "人站在模型上面，很小。按「模型」分頁的「靠近人」看比例。" : "旁邊站了一個 1.8 公尺的人。");
});
flip("play", () => {});
$("whole").addEventListener("click", whole);
$("near").addEventListener("click", () => now && aim(now.spot.clone().add(V(0, 1, 0)), 6, V(0.4, 0.25, 1)));
$("stand").addEventListener("click", () => { placing(!placing()); say(placing() ? "點模型上的一個地方，人就會站過去。" : "不換了。"); });
$("model").addEventListener("change", () => show($("model").value));

$("save").addEventListener("click", () => {
  const url = URL.createObjectURL(new Blob([writeGlb(now.bytes, edits)], { type: "model/gltf-binary" })), file = `${model.path.split("/").at(-1).replace(/\.glb$/i, "")}-material.glb`;
  make("a", { href: url, download: file }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  say(`存好了，檔名是 ${file}。`);
});
$("copy").addEventListener("click", async () => {
  const text = [`${model.id} 的材質改動`, ...Object.entries(edits).map(([i, edit]) => `- ${titleOf(i)}：${changed(i, edit)}`)].join("\n");
  try { await navigator.clipboard.writeText(text); say("改動複製好了。"); } catch { say("瀏覽器不讓網頁複製，請直接選取上面的文字。"); }
});
addEventListener("keydown", (e) => {
  if (!(e.ctrlKey || e.metaKey) || !now || !$("door").hidden) return;
  const key = e.key.toLowerCase(), back = key === "z" && !e.shiftKey;
  if (!back && key !== "y" && key !== "z") return;
  e.preventDefault();
  $(back ? "undo" : "redo").click();
});

const TABS = ["model", "look", "file"];
function tab(name, focus = false) {
  for (const id of TABS) {
    $("page-" + id).hidden = id !== name;
    $("tab-" + id).setAttribute("aria-selected", id === name);
    $("tab-" + id).tabIndex = id === name ? 0 : -1;
  }
  $("panel").scrollTop = 0;
  if (focus) $("tab-" + name).focus();
}
for (const [i, id] of TABS.entries()) {
  $("tab-" + id).addEventListener("click", () => tab(id));
  $("tab-" + id).addEventListener("keydown", (e) => {
    const to = { ArrowRight: i + 1, ArrowLeft: i - 1 + TABS.length, Home: 0, End: TABS.length - 1 }[e.key];
    if (to !== undefined) { e.preventDefault(); tab(TABS[to % TABS.length], true); }
  });
}

/* ---------- 鑰匙 ---------- */

$("newKey").href = NEW_KEY;
function door(problem = "") { // 要鑰匙的畫面
  $("door").hidden = false;
  $("bar").hidden = $("tabs").hidden = true;
  for (const id of TABS) $("page-" + id).hidden = true;
  $("keyError").hidden = !problem;
  $("keyError").textContent = problem;
  $("key").value = "";
  busy(false);
  say(problem ? "鑰匙有問題，看右邊的說明。" : "先在右邊貼上鑰匙，模型才會出現。");
  $("key").focus();
}
async function open() {
  say("正在看有哪些模型…");
  $("enter").disabled = true;
  try {
    models = await listModels();
    if (!models.length) throw Error("倉庫裡沒有 .glb 檔案。");
  } catch (e) {
    if (e instanceof KeyError) { setKey(""); return door(e.message); }
    $("enter").disabled = false;
    if (!$("door").hidden) { $("keyError").hidden = false; $("keyError").textContent = e.message; }
    return failed(e);
  } finally { $("enter").disabled = false; }
  $("door").hidden = true;
  $("bar").hidden = $("tabs").hidden = false;
  tab("model");
  $("model").replaceChildren(...REPOS.map(([repo, label]) => make("optgroup", { label: `${label}（${repo}）` }, ...models.filter((m) => m.repo === repo).map((m) => new Option(nameOf(m), m.id)))));
  const want = new URLSearchParams(location.search).get("m");
  show(models.some((m) => m.id === want) ? want : models[0].id);
}
$("door").addEventListener("submit", (e) => { e.preventDefault(); setKey($("key").value); $("key").value = ""; open(); });
$("forget").addEventListener("click", () => {
  setKey("");
  turn++; turnOther++;
  drop(now); drop(other);
  now = other = model = null;
  models = [];
  stage.clear();
  $("line").hidden = $("was").hidden = $("is").hidden = true;
  redraw();
  door();
  say("鑰匙和下載過的模型都從這個瀏覽器清掉了。");
});

/* ---------- 場景檢測（check/） ---------- */

globalThis.checkScene = {
  renderer, scene: studio.scene, camera, skip: [studio.floor], only: ["palette"], why: "單一模型沒有遠近和路線，預覽的背景和光線也和遊戲裡不同。輪廓請看上面四張小圖",
  get part() { return model?.id ?? ""; },
  draw(from) {
    stage.clear();
    if (now) stage.add(now.group);
    studio.scene.add(stage);
    renderer.toneMappingExposure = studio.exposure;
    renderer.render(studio.scene, from);
    redraw();
  },
  around() {
    if (!now) return { error: "模型還沒載入，等一下再測一次。" };
    return {
      group: now.group, base: 0, floor: -Infinity, sides: [["正面", 0, 1], ["左側", -1, 0], ["右側", 1, 0], ["背面", 0, -1]],
      eye: (way, { center, radius }) => center.clone().addScaledVector(way, radius * 2.3).setY(center.y + radius * 0.3),
    };
  },
};

/* ---------- 開始 ---------- */

let last = 0;
renderer.setAnimationLoop((t) => {
  const passed = Math.min((t - last) / 1000, 0.1);
  last = t;
  if (isOn("play") && !$("play").hidden) { now?.mixer?.update(passed); other?.mixer?.update(passed); redraw(); }
  if (flash) {
    const k = (performance.now() - flash.since) / 800;
    flash = k >= 1 ? null : { ...flash, power: Math.sin(Math.min(k, 1) * Math.PI) };
    wear();
  }
  if (stale) { stale = false; draw(); }
});
styled.then(redraw);
if (hasKey()) open(); else door();
