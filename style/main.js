// 風格編輯器：調材質、紋路和光，馬上看到在遊戲裡的樣子。畫面用遊戲同一套材質、光和後製
// 數值的定義在 drift/models/style.js，場景在 scenes.js，現成的風格在 presets.js，參考圖在 photo.js
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import "../drift/shadow.js";
import { rgbToOklch, toHex } from "../planet/color.js";
import { ALL, KNOBS, LIGHTS, LOOKS, PLACES, applyStyle, clean, fromLink, idIn, knobOf, looksAt, pack, toLink, valueOf } from "../drift/models/style.js";
import { dress } from "../drift2/dry.js";
import { STARTS } from "../drift2/game/starts.js";
import { createLight, gameStyle } from "../drift2/light.js";
import { createPost } from "../drift2/post.js";
import { SPACE, SUN, createSky, setSkyScale } from "../drift2/sky.js";
import { createPhoto } from "./photo.js";
import { PRESETS } from "./presets.js";
import { SCENES, lookAt, looksIn, placeOf, settleOn } from "./scenes.js";

const $ = (id) => document.getElementById(id);
const make = (tag, props = {}, ...children) => { const n = Object.assign(document.createElement(tag), props); n.append(...children); return n; };
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const { clamp } = THREE.MathUtils;
const say = (text) => ($("hint").textContent = text);

/* ---------- 目前的設計 ---------- */

const SAVE = "style-editor";
const saved = (() => { try { return JSON.parse(localStorage.getItem(SAVE)) ?? {}; } catch { return {}; } })();
const game = await gameStyle(); // 遊戲現在的樣子
let values = clean(saved.values), memo = saved.memo ? clean(saved.memo) : null, look = [ALL, ...LOOKS].some((l) => l.id === saved.look) ? saved.look : "wood";
if (pack(values) === (saved.base ?? "")) values = game; // 上次沒有改過，就跟著遊戲最新的樣子
$("name").value = String(saved.name ?? "我的風格").slice(0, 40);
const past = [], future = [];
function keep() {
  try { localStorage.setItem(SAVE, JSON.stringify({ values, memo, look, place, base: pack(game), name: $("name").value })); } catch { /* 記不了就算了 */ }
}
// 換成新的數值，舊的放進復原
function change(next, text) {
  const to = clean(next);
  if (pack(to) === pack(values)) return;
  past.push(values);
  if (past.length > 200) past.shift();
  future.length = 0;
  values = to;
  refresh();
  if (text) say(text);
}
const travel = (from, to) => { if (!from.length) return; to.push(values); values = from.pop(); refresh(); };
let held = null; // 拉滑桿的途中：拉之前的數值。放開才算一次復原
const slide = (id, v) => { held ??= values; values = put(values, { [id]: v, ...(id.startsWith("tree.") && { "tree.keep": 0 }) }); refresh(id); };
function settle() {
  if (held && pack(held) !== pack(values)) { past.push(held); future.length = 0; }
  held = null;
  refresh();
}

/* ---------- 調哪裡：整個遊戲，或某一種聚落的島 ---------- */

let scope = ""; // 空的是整個遊戲，其他是 PLACES 的編號
const isLight = (id) => id.startsWith("light."); // 光是整個遊戲共用的
const owned = (v, place = scope) => !!v[`${place}/own`];
const get = (id, v = values) => valueOf(scope && !isLight(id) && owned(v) ? idIn(scope, id) : id, v); // 現在調的地方，這一項是多少
const inside = (looks) => Object.fromEntries(Object.entries(looks).map(([id, x]) => [idIn(scope, id), x]));
// 把改動放進現在調的地方。島第一次調的時候，先抄一份整個遊戲的，才不會突然變樣
function put(v, changes) {
  const list = Object.entries(changes), start = scope && !owned(v) && list.some(([id]) => !isLight(id)) ? { [`${scope}/own`]: 1, ...inside(looksAt(v, scope)) } : {};
  return clean({ ...v, ...start, ...Object.fromEntries(list.map(([id, x]) => [scope && !isLight(id) ? idIn(scope, id) : id, x])) });
}
// 選了一種現成風格會變成什麼。調島時只換那些島的材質；調整個遊戲時，有自己材質的島不動
const STYLES = [{ id: "now", name: "遊戲現在的樣子", note: "已經上線的" }, ...PRESETS];
function picked({ id, values: to }, v = values) {
  const keep = (list, test) => Object.fromEntries(Object.entries(list).filter(([key]) => test(key)));
  if (scope) return clean({ ...keep(v, (key) => !key.startsWith(`${scope}/`)), ...(id === "now" ? keep(game, (key) => key.startsWith(`${scope}/`)) : { [`${scope}/own`]: 1, ...inside(looksAt(to)) }) });
  if (id === "now") return game;
  return id === "old" ? {} : clean({ ...keep(v, (key) => key.includes("/") || key === "tree.keep"), ...to });
}
// 換地方調，畫面也跟著換到看得到的地方
function turnTo(to, follow = true) {
  scope = to;
  if (scope && ["tree", "ruin", "asteroid"].includes(look)) look = "all"; // 島上沒有這幾種
  if (shown) wear();
  anchor = null;
  $("matched").hidden = true;
  knobs();
  side();
  keep();
  if (!follow || !scope || SCENES[place].any || shown?.people === scope) return;
  const ready = made.get("isle")?.people === scope;
  if (!ready) settleOn(scope);
  go("isle", !ready);
}
function wear() { // 樣品架穿上現在調的那一種；用到哪些材質也重算
  if (SCENES[place].any) dress(shown.group, scope || null);
  used = looksIn(shown.group, scope);
}

/* ---------- 畫面 ---------- */

const renderer = new THREE.WebGLRenderer({ canvas: $("view") }); // 反鋸齒在 post.js 裡做
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(45, 1, 0.1, 4000);
scene.fog = new THREE.Fog(SPACE, 380, 1250); // 和遊戲相同
const controls = new OrbitControls(camera, renderer.domElement);
controls.maxDistance = 420;
controls.listenToKeyEvents?.($("view"));
const sky = createSky(renderer, false), light = createLight(renderer, scene), post = createPost(renderer);
light.sun.shadow.mapSize.set(2048, 2048);
light.sun.shadow.radius = 0.2;
Object.assign(light.sun.shadow.camera, { left: -38, right: 38, top: 38, bottom: -38, near: 1, far: 260 });
scene.add(sky.group, light.sun, light.sun.target, light.stars, light.fill);
{
  const maker = new THREE.PMREMGenerator(renderer);
  scene.environment = maker.fromScene(new THREE.Scene().add(sky.group.children[0].clone()), 0, 0.1, 10).texture;
  maker.dispose();
}

let split = 0.5, comparing = false, flash = null, stale = true;
const redraw = () => (stale = true);
const beforeValues = () => ($("against").value === "memo" ? memo : picked(STYLES.find((p) => p.id === $("against").value)));
function drawWith(style) {
  applyStyle(style);
  post.render(scene, camera, true);
}
function draw() {
  let now = values;
  if (flash) { // 剛選的材質亮一下，看得出是哪些地方
    const id = `${flash.id}.light`;
    now = put(values, { [id]: get(id) * (1 + 1.1 * flash.power) });
  }
  if (comparing) {
    const w = $("view").clientWidth, h = $("view").clientHeight, x = Math.round(w * split);
    renderer.setScissorTest(true);
    renderer.setScissor(0, 0, x, h);
    drawWith(beforeValues());
    renderer.setScissor(x, 0, w - x, h);
    drawWith(now);
    renderer.setScissorTest(false);
  }
  else drawWith(now);
}
controls.addEventListener("change", redraw);

function resize() {
  const w = Math.max($("scene").clientWidth, 1), h = Math.max($("scene").clientHeight, 1);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.setSize(w, h, false);
  post.setSize(renderer.domElement.width, renderer.domElement.height);
  setSkyScale(renderer.domElement.height);
  camera.aspect = w / h;
  camera.fov = Math.min(2 * THREE.MathUtils.radToDeg(Math.atan(Math.tan(Math.PI / 8) * Math.max(1, 1.3 / camera.aspect))), 85); // 畫面變窄時看廣一點，東西才不會被切掉
  camera.updateProjectionMatrix();
  redraw();
}
new ResizeObserver(resize).observe($("scene"));

/* ---------- 換場景 ---------- */

let place = saved.place in SCENES ? saved.place : "raft", want = null /* 場景做好後要看哪一種材質 */, shown = null, work = null, used = new Set();
const made = new Map(); // 做好的留著，切回來不用再等
function go(name, again = false) {
  place = name;
  for (const b of $("scenes").children) b.setAttribute("aria-pressed", b.dataset.scene === name);
  $("more").hidden = !SCENES[name].next;
  $("more").textContent = SCENES[name].next?.text ?? "";
  if (shown) scene.remove(shown.group);
  if (again && made.has(name)) { made.get(name).group.traverse((o) => { if (!o.isInstancedMesh && !o.userData.keep) o.geometry?.dispose(); }); made.delete(name); }
  shown = null;
  anchor = null;
  work = null;
  if (made.has(name)) return ready(made.get(name));
  say("正在做這個場景…");
  $("scene").classList.add("wait");
  work = SCENES[name].make();
  redraw();
}
function ready(one) {
  made.set(place, one);
  shown = one;
  $("scene").classList.remove("wait");
  scene.add(one.group);
  one.group.updateMatrixWorld(true);
  const to = SCENES[place].any ? scope : place === "isle" && scope ? one.people ?? "" : ""; // 看木筏就調整個遊戲，換一座島就換成那座島的聚落
  if (to !== scope) turnTo(to, false);
  else wear();
  light.sun.target.position.copy(one.at);
  light.sun.position.copy(one.at).addScaledVector(SUN, 130);
  aim(one.eye, one.at);
  marks();
  const id = want;
  want = null;
  if (id && used.has(id)) return point(id, `，在「${SCENES[place].name}」裡看`);
  say(one.name ? `${one.name}。拖曳可以轉，點東西就能調它。` : "拖曳可以轉，點東西就能調它。");
  dispatchEvent(new Event("checkscene"));
}
function aim(eye, at) {
  controls.target.copy(at);
  camera.position.copy(eye);
  controls.update();
  redraw();
}

/* ---------- 選材質 ---------- */

let anchor = null; // 點過的位置，對準時量這裡
const lookBy = (id) => (id === "all" ? ALL : LOOKS.find((l) => l.id === id)), nameOf = (id) => lookBy(id).name;
function choose(id, spot = null) {
  look = id;
  anchor = spot;
  $("which").value = id;
  $("matched").hidden = true;
  knobs();
  if (id === "all") return say("現在拉滑桿，全部材質會一起變。");
  if (!spot && shown && !used.has(id)) { // 這個場景沒有，換到看得到的地方
    want = id;
    go(id === "ruin" ? "ruin" : "samples");
  } else point(id, "", !spot);
}
// 讓選的材質亮一下；樣品架上就靠過去看
function point(id, where = "", closer = true) {
  const near = closer && shown?.focus?.(id);
  if (near) aim(near.eye, near.at);
  flash = { id, power: 1, since: performance.now() };
  say(`選了「${nameOf(id)}」${where}。`);
  redraw();
}
const ray = new THREE.Raycaster(), pointer = new THREE.Vector2();
function hit(x, y) { // 畫面上的位置（0 到 1）碰到什麼
  ray.setFromCamera(pointer.set(x * 2 - 1, 1 - y * 2), camera);
  for (const h of shown ? ray.intersectObject(shown.group, true) : []) {
    let o = h.object, seen = true;
    for (let p = o; p; p = p.parent) seen &&= p.visible;
    const found = seen && h.face && lookAt(o, h.face.a);
    if (found) return { look: found, point: h.point, place: placeOf(o) };
  }
  return null;
}
let press = null;
$("view").addEventListener("pointerdown", (e) => (press = { x: e.clientX, y: e.clientY }));
$("view").addEventListener("pointerup", (e) => {
  if (!press || Math.hypot(e.clientX - press.x, e.clientY - press.y) > 6) return;
  const box = $("view").getBoundingClientRect();
  tap((e.clientX - box.left) / box.width, (e.clientY - box.top) / box.height);
});
function tap(x, y) {
  const found = hit(x, y);
  if (!found) return say("這裡沒有可以調的材質。");
  if (found.look === "glow") { tab("light"); return say("這是自己發光的東西，亮度在「光」裡的「發光的東西多亮」。"); }
  tab("look");
  const to = found.place && (scope === found.place || owned(values, found.place)) ? found.place : ""; // 點到有自己材質的島，就調那些島
  if (to !== scope) turnTo(to, false);
  choose(found.look.id, found.point);
  if (to) say(`選了「${PLACES.find((p) => p.id === to).name}」的「${found.look.name}」。`);
}
$("view").addEventListener("keydown", (e) => {
  const turn = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key], zoom = { "+": 0.88, "=": 0.88, "-": 1.14 }[e.key];
  if (e.key === "Enter") return tap(0.5, 0.5);
  if (!turn && !zoom) return;
  e.preventDefault();
  const way = camera.position.clone().sub(controls.target), ball = new THREE.Spherical().setFromVector3(way);
  if (turn) { ball.theta += turn[0] * 0.12; ball.phi = clamp(ball.phi + turn[1] * 0.12, 0.05, Math.PI - 0.05); }
  else ball.radius *= zoom;
  camera.position.copy(controls.target).add(way.setFromSpherical(ball));
  controls.update();
  redraw();
});

/* ---------- 照參考圖調 ---------- */

let goal = null; // 吸到的顏色
const photo = createPhoto($("photo"), (rgb) => {
  goal = rgb;
  $("goal").style.setProperty("--c", toHex(rgb));
  $("goalText").textContent = `吸到的顏色 ${toHex(rgb)}`;
  $("matched").hidden = true;
  tab("look");
  tools();
  say(`吸到 ${toHex(rgb)}。按「調成這個顏色」，就把「${nameOf(look)}」調過去。`);
});
function tools() {
  $("ref").hidden = !photo.has;
  $("aim").hidden = !goal || !photo.has || look === "all";
  $("pickFile").hidden = photo.has;
  $("refNote").textContent = photo.has && look === "all" ? "先在上面選一種材質，才能照參考圖對顏色。" : photo.has ? (goal ? "在參考圖上點別的地方，可以重新吸顏色。" : "在參考圖上點一下，吸你要的顏色。") : "也可以拖進來或直接貼上。圖片只留在這個瀏覽器，不會上傳。";
  $("match").textContent = `把「${nameOf(look)}」調成這個顏色`;
}
async function take(file) {
  if (!file) return;
  try {
    await photo.put(file);
    goal = null;
    tab("look");
    tools();
    photo.draw();
    say("在參考圖上點一下，吸你要的顏色。");
  } catch { say("這個檔案打不開，請換一張 PNG 或 JPG。"); }
}

const gl = renderer.getContext();
let pixels = new Uint8Array(0);
function shoot(style) { // 畫一張，讀回所有像素
  drawWith(style);
  const { width, height } = renderer.domElement;
  if (pixels.length !== width * height * 4) pixels = new Uint8Array(width * height * 4);
  gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
  return { width, height };
}
// 這種材質在畫面上的哪些像素：把它調暗再畫一次，變暗的就是。點過位置就只量那附近，沒有就量亮的那一半
function spotsOf(id) {
  const key = `${id}.light`, { width, height } = shoot(values), bright = pixels.slice(), sum = (list, i) => list[i] + list[i + 1] + list[i + 2];
  shoot(put(values, { [key]: Math.max(10, get(key) * 0.2) }));
  let near = null;
  if (anchor) {
    const p = anchor.clone().project(camera);
    if (p.z < 1 && Math.abs(p.x) < 1 && Math.abs(p.y) < 1) near = { x: (p.x + 1) / 2 * width, y: (p.y + 1) / 2 * height };
  }
  const reach = 9 * renderer.getPixelRatio(), all = [], close = [];
  for (let i = 0, n = 0; i < bright.length; i += 4, n++) {
    const was = sum(bright, i);
    if (was < 24 || sum(pixels, i) > was * 0.72) continue;
    all.push(i);
    if (near && Math.hypot(n % width - near.x, Math.floor(n / width) - near.y) < reach) close.push(i);
  }
  if (close.length > 12) return { list: close, near };
  all.sort((a, b) => sum(bright, a) - sum(bright, b));
  return { list: all.slice(Math.floor(all.length * 0.5), Math.ceil(all.length * 0.92)), near: null };
}
function measure(style, list) {
  shoot(style);
  const total = [0, 0, 0];
  for (const i of list) for (let c = 0; c < 3; c++) total[c] += pixels[i + c];
  return total.map((v) => v / list.length);
}
const apart = (a, b) => { // Oklab 裡的距離乘 100，2 以下幾乎看不出差別
  const [p, q] = [a, b].map((rgb) => { const [L, C, h] = rgbToOklch(rgb), t = h * Math.PI / 180; return [L, C * Math.cos(t), C * Math.sin(t)]; });
  return 100 * Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
};
let matching = false;
async function match() {
  if (!goal || matching || !shown || look === "all") return;
  matching = true;
  $("match").disabled = true;
  say("正在對顏色…");
  await new Promise((r) => setTimeout(r, 30)); // 先讓文字出現
  try {
    const id = look, at = (field) => `${id}.${field}`, { list, near } = spotsOf(id);
    if (list.length < 8) return say(`畫面上看不清楚「${nameOf(id)}」，轉到看得到的角度再試。`);
    const [wantL, wantC, wantH] = rgbToOklch(goal), was = (field) => get(at(field), trial);
    let trial = values, best = null, dyed = false;
    for (let i = 0; i < 12; i++) {
      const got = measure(trial, list), away = apart(got, goal), [L, C, h] = rgbToOklch(got);
      if (!best || away < best.away) best = { away, got, style: trial };
      if (away < 0.7) break;
      const next = {}, soft = i < 4 ? 1 : 0.6;
      next[at("light")] = clamp(was("light") * (wantL / Math.max(L, 0.05)) ** (2.6 * soft), 10, 500);
      if (!dyed && wantC > 0.035 && (C < 0.012 || (i > 1 && was("sat") >= 300))) { // 灰色的東西轉色相沒有用，直接染
        dyed = true;
        Object.assign(next, { [at("dyeColor")]: toHex(goal), [at("dye")]: 100, [at("hue")]: 0, [at("sat")]: 100 });
      } else {
        next[at("sat")] = clamp(was("sat") * clamp((wantC + 0.002) / (C + 0.002), 0.4, 2.2) ** soft, 0, 300);
        if (C > 0.012 && wantC > 0.012) next[at("hue")] = ((was("hue") + (((wantH - h + 540) % 360) - 180) * soft + 540) % 360) - 180;
      }
      trial = put(trial, { ...next, ...(id === "tree" && { "tree.keep": 0 }) });
      if (i % 3 === 2) await new Promise((r) => setTimeout(r));
    }
    change(best.style);
    const good = best.away < 2, text = good ? "幾乎一樣。" : best.away < 6 ? "接近，還看得出一點差別。" : "差得比較多。這裡的光可能太暗或太亮，換個角度，或點亮一點的地方再試。";
    $("matched").textContent = `目標 ${toHex(goal)}，現在 ${toHex(best.got)}，色差 ${best.away.toFixed(1)}。${text}`;
    $("matched").hidden = false;
    say(`「${nameOf(id)}」調好了，${text}`);
    const seen = near ?? null;
    $("spot").hidden = !seen;
    if (seen) Object.assign($("spot").style, { left: `${seen.x / renderer.domElement.width * 100}%`, top: `${(1 - seen.y / renderer.domElement.height) * 100}%` });
  } finally {
    matching = false;
    $("match").disabled = false;
    redraw();
  }
}
controls.addEventListener("change", () => ($("spot").hidden = true));

/* ---------- 介面 ---------- */

const showing = (k, v) => {
  if (k.field === "rough") return v ? `${v > 0 ? "霧面" : "亮滑"} ${Math.abs(v)}` : "平常";
  if (k.field === "metal") return v ? `${v > 0 ? "更像" : "更不像"} ${Math.abs(v)}` : "平常";
  return k.unit === "°" && v > 0 ? `+${v}°` : `${v}${k.unit}`;
};
const rows = new Map(); // 編號 → 更新那一列
function row(k) {
  const input = make("input", { id: `k-${k.id}`, type: k.min === null ? "color" : "range" }), label = make("label", { textContent: k.name, htmlFor: input.id }), out = make("output");
  out.htmlFor = input.id;
  if (k.min !== null) Object.assign(input, { min: k.min, max: k.max, step: 1 });
  input.addEventListener("input", () => {
    slide(k.id, input.value);
    if (k.field === "dyeColor" && !get(`${k.of}.dye`)) slide(`${k.of}.dye`, 100); // 挑了顏色就染上去，不然看不出變化
  });
  input.addEventListener("change", settle);
  const line = make("div", { className: k.min === null ? "color" : "slider" }, label, out, input);
  rows.set(k.id, () => {
    const v = get(k.id);
    if (input.value !== String(v)) input.value = v;
    out.textContent = k.min === null ? String(v).toUpperCase() : showing(k, v);
    if (k.min !== null) input.setAttribute("aria-valuetext", out.textContent);
    line.classList.toggle("changed", v !== get(k.id, game));
  });
  return line;
}
const section = (title, list) => make("section", {}, make("h2", { textContent: title }), ...list.map(row));
const PARTS = [["顏色", ["hue", "sat", "light", "dyeColor", "dye"]], ["紋路", ["detail", "bump", "size", "age"]], ["反光", ["rough", "metal"]]];
function knobs() {
  for (const id of [...rows.keys()]) if (!id.startsWith("light.")) rows.delete(id);
  const { fields } = lookBy(look);
  $("knobs").replaceChildren(...PARTS.map(([title, list]) => [title, list.filter((f) => fields.includes(f))]).filter(([, list]) => list.length).map(([title, list]) => section(title, list.map((f) => KNOBS.get(`${look}.${f}`)))));
  tools();
  refresh(null, false);
}
function marks() { // 材質清單：改過的加記號
  const groups = new Map(), first = make("option", { value: "all", textContent: `${ALL.name}${touched("all") ? "（改過）" : ""}`, selected: look === "all" });
  for (const l of LOOKS) {
    if (scope && ["tree", "ruin", "asteroid"].includes(l.id)) continue;
    const text = `${l.name}${touched(l.id) ? "（改過）" : ""}${used.size && !used.has(l.id) ? "・這裡沒有" : ""}`;
    if (!groups.has(l.group)) groups.set(l.group, make("optgroup", { label: l.group }));
    groups.get(l.group).append(make("option", { value: l.id, textContent: text, selected: l.id === look }));
  }
  $("which").replaceChildren(first, ...groups.values());
}
const touched = (id) => lookBy(id).fields.some((f) => get(`${id}.${f}`) !== get(`${id}.${f}`, game)); // 和遊戲現在不同
// 和遊戲現在不同的地方，寫成 [哪裡, [改了什麼]]
function changes() {
  const out = new Map(), add = (where, text) => { if (!out.has(where)) out.set(where, []); out.get(where).push(text); };
  const list = (was, is, title) => {
    for (const id of new Set([...Object.keys(was), ...Object.keys(is)])) {
      const k = KNOBS.get(id), v = valueOf(id, is);
      if (v !== valueOf(id, was)) add(title(k), k.field === "keep" ? (v ? k.name : "跟著風格變") : `${k.name} ${k.min === null ? v : showing(k, v)}`);
    }
  };
  for (const { id: place, name } of [{ id: "" }, ...PLACES]) {
    const [was, is] = [game, values].map((v) => owned(v, place));
    if (place && !was && !is) continue;
    if (place && !is) add(name, "跟整個遊戲一樣");
    else list(looksAt(game, place), looksAt(values, place), (k) => `${place ? `${name}：` : ""}${nameOf(k.of)}`);
  }
  const lights = (v) => Object.fromEntries(Object.entries(v).filter(([id]) => isLight(id)));
  list(lights(game), lights(values), (k) => `光：${k.group}`);
  return [...out];
}
let packed = "", turn = 0; // 放進網址的那一段，壓縮要等一下
async function links() {
  const n = ++turn, show = () => ($("play").href = `../drift2/?style=${encodeURIComponent(packed)}${$("from").value ? `&tune=&from=${$("from").value}` : ""}`);
  show(); // 只換起點的話，馬上就是對的
  const text = await toLink(values);
  if (n !== turn) return;
  packed = text;
  show();
}
function refresh(only = null, store = true) {
  for (const [id, update] of rows) if (!only || id === only) update();
  redraw();
  if (only) return;
  marks();
  const text = pack(values), changed = changes(), same = STYLES.find((p) => pack(picked(p)) === text), own = scope && owned(values), others = PLACES.filter((p) => owned(values, p.id));
  for (const b of $("presets").children) b.setAttribute("aria-pressed", b.dataset.preset === same?.id);
  $("undo").disabled = !past.length;
  $("redo").disabled = !future.length;
  $("resetLook").disabled = !touched(look);
  $("resetLight").disabled = LIGHTS.every(({ id }) => get(id) === get(id, game));
  $("scope").value = scope;
  $("whereNote").textContent = own ? "這些島有自己的材質。光是整個遊戲共用的。" : scope ? "現在跟整個遊戲一樣。一調就會有自己的材質。" : `${others.map((p) => p.name).join("、")}有自己的材質，不會跟著變。`;
  $("whereNote").hidden = !scope && !others.length;
  $("rejoin").hidden = !own;
  $("tree").hidden = !!scope;
  $("tree").setAttribute("aria-checked", !valueOf("tree.keep", values));
  $("recall").hidden = !memo;
  $("recall").disabled = !!memo && pack(memo) === text;
  links();
  $("none").hidden = changed.length > 0;
  $("changes").replaceChildren(...changed.map(([of, list]) => make("li", {}, make("b", { textContent: of }), list.join("、"))));
  if (store) keep();
}

for (const [id, { name }] of Object.entries(SCENES)) {
  const b = make("button", { type: "button", textContent: name, onclick: () => { go(id); keep(); } });
  b.dataset.scene = id;
  $("scenes").append(b);
}
$("more").addEventListener("click", () => { SCENES[place].next.go(); go(place, true); });
for (const preset of STYLES) {
  const { id, name, note } = preset, b = make("button", { type: "button", onclick: () => change(picked(preset), `換成「${name}」。`) }, make("span", { textContent: name }), make("small", { textContent: note }));
  b.dataset.preset = id;
  $("presets").append(b);
}
for (const group of new Set(LIGHTS.map((k) => k.group))) $("lights").append(section(group, LIGHTS.filter((k) => k.group === group).map((k) => KNOBS.get(k.id))));
$("which").addEventListener("change", () => choose($("which").value));
$("resetLook").addEventListener("click", () => change(put(values, Object.fromEntries(lookBy(look).fields.map((f) => [`${look}.${f}`, get(`${look}.${f}`, game)]))), `「${nameOf(look)}」回到遊戲現在的樣子。`));
$("resetLight").addEventListener("click", () => change(put(values, Object.fromEntries(LIGHTS.map(({ id }) => [id, get(id, game)]))), "光回到遊戲現在的樣子。"));
$("scope").append(new Option("整個遊戲", ""), ...PLACES.map(({ id, name }) => new Option(name, id)));
$("scope").addEventListener("change", () => turnTo($("scope").value));
$("rejoin").addEventListener("click", () => change(Object.fromEntries(Object.entries(values).filter(([id]) => !id.startsWith(`${scope}/`))), "這些島跟整個遊戲一樣了。"));
$("tree").addEventListener("click", () => { const stay = !valueOf("tree.keep", values); change(put(values, { "tree.keep": stay ? 1 : 0 }), stay ? "發光的樹保持原本的橘色。" : "發光的樹跟著風格變。"); });
$("undo").addEventListener("click", () => travel(past, future));
$("redo").addEventListener("click", () => travel(future, past));
addEventListener("keydown", (e) => {
  if (!(e.ctrlKey || e.metaKey) || /^(text|search)$/.test(e.target.type ?? "")) return;
  const key = e.key.toLowerCase();
  if (key !== "z" && key !== "y") return;
  e.preventDefault();
  key === "y" || e.shiftKey ? travel(future, past) : travel(past, future);
});

// 前後對照
function against() {
  const was = $("against").value;
  $("against").replaceChildren(...STYLES.map((p) => new Option(`和「${p.name}」比`, p.id)), ...(memo ? [new Option("和記下的樣子比", "memo")] : []));
  $("against").value = [...$("against").options].some((o) => o.value === was) ? was : "now";
  side();
}
function side() {
  comparing = $("compare").getAttribute("aria-checked") === "true";
  for (const id of ["against", "split", "was", "is"]) $(id).hidden = !comparing;
  $("was").textContent = $("against").value === "memo" ? "記下的樣子" : STYLES.find((p) => p.id === $("against").value).name;
  $("split").style.left = `${split * 100}%`;
  $("split").setAttribute("aria-valuenow", Math.round(split * 100));
  redraw();
}
$("compare").addEventListener("click", () => { $("compare").setAttribute("aria-checked", !comparing); side(); });
$("against").addEventListener("change", side);
$("memo").addEventListener("click", () => {
  memo = { ...values };
  against();
  $("against").value = "memo";
  side();
  refresh();
  say("記下來了。接著調，再打開「前後對照」比比看。");
});
$("recall").addEventListener("click", () => change(memo, "換回記下的樣子。"));
const pull = (e) => { const box = $("scene").getBoundingClientRect(); split = clamp((e.clientX - box.left) / box.width, 0, 1); side(); };
$("split").addEventListener("pointerdown", (e) => { $("split").setPointerCapture(e.pointerId); pull(e); });
$("split").addEventListener("pointermove", (e) => $("split").hasPointerCapture(e.pointerId) && pull(e));
$("split").addEventListener("keydown", (e) => {
  const to = { ArrowLeft: split - 0.05, ArrowRight: split + 0.05, ArrowDown: split - 0.05, ArrowUp: split + 0.05, Home: 0, End: 1 }[e.key];
  if (to === undefined) return;
  e.preventDefault();
  split = clamp(to, 0, 1);
  side();
});

// 參考圖
$("pickFile").addEventListener("click", () => $("photoFile").click());
$("other").addEventListener("click", () => $("photoFile").click());
$("photoFile").addEventListener("change", () => { take($("photoFile").files[0]); $("photoFile").value = ""; });
$("drop").addEventListener("click", () => { photo.drop(); goal = null; tools(); say("參考圖收起來了。"); });
$("match").addEventListener("click", match);
addEventListener("paste", (e) => { const file = [...(e.clipboardData?.files ?? [])].find((f) => f.type.startsWith("image/")); if (file) { e.preventDefault(); take(file); } });
const dragged = (e) => e.dataTransfer?.types.includes("Files");
addEventListener("dragover", (e) => { if (dragged(e)) { e.preventDefault(); document.body.classList.add("over"); } });
addEventListener("dragleave", (e) => { if (!e.relatedTarget) document.body.classList.remove("over"); });
addEventListener("drop", (e) => {
  if (!dragged(e)) return;
  e.preventDefault();
  document.body.classList.remove("over");
  const file = e.dataTransfer.files[0];
  /\.json$/i.test(file?.name ?? "") ? read(file) : take(file);
});

// 帶走
$("from").append(new Option("接著平常的進度", ""), ...STARTS.map(({ id, name }) => new Option(name, id)));
$("from").addEventListener("change", () => refresh());
$("name").addEventListener("input", keep);
$("link").addEventListener("click", async () => {
  const url = `${location.origin}${location.pathname}?style=${encodeURIComponent(packed)}`;
  try { await navigator.clipboard.writeText(url); say("連結複製好了，貼給對方就行。"); } catch { say("瀏覽器不讓網頁複製，請改用「存成檔案」傳給對方。"); }
});
$("save").addEventListener("click", () => {
  const url = URL.createObjectURL(new Blob([`${JSON.stringify({ name: $("name").value.trim() || "我的風格", values }, null, 2)}\n`], { type: "application/json" }));
  make("a", { href: url, download: "style.json" }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  say("存好了，檔名是 style.json。");
});
async function read(file) {
  try {
    const { name, values: to } = JSON.parse(await file.text());
    if (!to || typeof to !== "object" || Array.isArray(to)) throw Error("沒有 values");
    if (Object.keys(to).length && !Object.keys(to).some(knobOf)) throw Error("認不得的數值");
    if (typeof name === "string" && name.trim()) $("name").value = name.slice(0, 40);
    change(to);
    keep();
    say(`讀好了「${$("name").value}」。`);
  } catch { say("這不是風格編輯器存的檔案，目前的設計沒有動。"); }
}
$("open").addEventListener("click", () => $("file").click());
$("file").addEventListener("change", () => { if ($("file").files[0]) read($("file").files[0]); $("file").value = ""; });

const TABS = ["style", "look", "light", "file"];
function tab(name, focus = false) {
  const was = $("page-" + name).hidden;
  for (const id of TABS) {
    $("page-" + id).hidden = id !== name;
    $("tab-" + id).setAttribute("aria-selected", id === name);
    $("tab-" + id).tabIndex = id === name ? 0 : -1;
  }
  if (name === "style" || name === "look") $("page-" + name).prepend($("where")); // 兩頁都要選調哪裡，共用同一個
  if (was) $("panel").scrollTop = 0;
  if (focus) $("tab-" + name).focus();
}
for (const [i, id] of TABS.entries()) {
  $("tab-" + id).addEventListener("click", () => tab(id));
  $("tab-" + id).addEventListener("keydown", (e) => {
    const to = { ArrowRight: i + 1, ArrowLeft: i - 1 + TABS.length, Home: 0, End: TABS.length - 1 }[e.key];
    if (to !== undefined) { e.preventDefault(); tab(TABS[to % TABS.length], true); }
  });
}

globalThis.checkScene = {
  renderer, scene, camera, skip: [sky.group], why: "這一頁是調材質用的，走過去的樣子請在星海漂流裡測",
  get part() { return SCENES[place].name; },
  draw: (from) => { applyStyle(values); renderer.render(scene, from); redraw(); },
  around() {
    if (!shown) return { error: "場景還沒做好，等一下再測。" };
    const way = shown.eye.clone().sub(shown.at), far = way.length();
    return {
      group: shown.group, base: shown.at.y, floor: -Infinity, sides: [["正面", way.x / far, way.z / far], ["左側", -way.z / far, way.x / far], ["右側", way.z / far, -way.x / far]],
      eye: (to) => shown.at.clone().addScaledVector(to, far).setY(shown.eye.y),
    };
  },
};

/* ---------- 開始 ---------- */

const shared = new URLSearchParams(location.search).get("style");
if (shared !== null) { // 別人給的連結。原本的設計放在復原裡
  history.replaceState(null, "", location.pathname);
  const theirs = await fromLink(shared);
  if (pack(theirs) !== pack(values)) { past.push(values); values = theirs; }
}
against();
knobs();
refresh();
photo.restore().then((ok) => ok && tools());
go(place);

renderer.setAnimationLoop((now) => {
  for (const until = performance.now() + 14; work && performance.now() < until;) {
    try {
      const { done, value } = work.next();
      if (done) { work = null; ready(value); }
    } catch (e) { console.error(e); work = null; $("scene").classList.remove("wait"); say(e.message || "這個場景做不出來，請重新整理。"); }
  }
  if (flash) {
    const k = (now - flash.since) / (calm.matches ? 700 : 900);
    flash = k >= 1 ? null : { ...flash, power: calm.matches ? 0.6 : Math.sin(Math.min(k, 1) * Math.PI) };
    redraw();
  }
  if (stale && !matching) { stale = false; draw(); }
});
