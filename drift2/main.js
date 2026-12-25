// 星海漂流 再版（真空）：畫面、操作，以及沿路生成遇到的東西
// 依照 Notion「世界觀」「世界樣貌（再版）」。舊版在 drift/，這裡沿用它的模型，但不改它
import * as THREE from "three";
import "../drift/shadow.js";
import { createHole } from "../drift/blackhole.js";
import { DARK, SPACE, SUN, createDust, createPlane, createRiver, createSky, setSkyScale, setTime } from "./sky.js";
import { darknessAt, nextOf, poseAt, stationsNear } from "./route.js";
import { DECK, EDGE_X, TREE, createHome, upstairs } from "./home.js";
import { EYES, createPlayer } from "./player.js";
import { island, settlerOf } from "./islands.js";
import { settlementReady } from "./settlement.js";
import { ring, ruin, ruinReady } from "./ruins.js";
import { STONES_EVERY, jelly, manta, stones } from "./life.js";
import { createHologram } from "./hologram.js";
import { createPost } from "./post.js";
import { flotsam } from "./flotsam.js";
import { createGarden, middleOf } from "./garden.js";
import { createGuide } from "./guide.js";
import { createHook } from "./hook.js";
import { createFinale } from "./finale.js";
import { createMist } from "./mist.js";
import { createKun } from "./kun.js";
import { createPets } from "./pets.js";
import { createSound } from "./sound.js";
import { hookgun } from "./props/hookgun.js";
import { createHud } from "./hud.js";
import { SKILLS } from "./game/skills.js";
import { kunAt } from "./game/kun.js";
import { weatherAt } from "./game/rain.js";
import { STIR, stirAt } from "./game/turbulence.js";
import { seeThrough } from "./leaves.js";
import { createAngler } from "./fishing.js";
import { createWeather, deckFloor } from "./weather.js";
import { RULES, createGame, goalOf } from "./game/rules.js";
import { ROUTE, SLOW_FROM, STAY } from "./game/plan.js";
import { apply, unpack } from "./game/knobs.js";
import { startAt } from "./game/starts.js";
import { GROW, ITEMS, RECIPES } from "./game/items.js";
import { ANIMALS } from "./game/animals.js";

const $ = (id) => document.getElementById(id);
const canvas = $("view"), veil = $("veil"), message = $("message");
const weak = matchMedia("(pointer: coarse)").matches; // 手機和平板：關掉比較重的效果
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const { clamp, smoothstep } = THREE.MathUtils;
const ease = (k, dt) => 1 - Math.exp(-dt * k);

/* ---------- 畫面 ---------- */

const renderer = new THREE.WebGLRenderer({ canvas }); // 反鋸齒在 post.js 裡做
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(SPACE, 380, 1250); // 只是讓遠方的東西慢慢出現，近處完全清楚
const camera = new THREE.PerspectiveCamera(60, 1, 0.15, 4000);
camera.rotation.order = "YXZ";

const spinHole = createHole(renderer, weak);
const sky = createSky(renderer, weak), plane = createPlane(), dust = createDust(weak);
const weather = createWeather({ weak, calm }), kun = createKun();
// 從調整頁（tune/）過來試玩時，網址會帶著改過的數值，或從哪裡開始（game/starts.js）。進度分開記，不會蓋掉平常玩的
const query = new URLSearchParams(location.search), trial = query.get("tune") ?? (query.has("from") ? "" : null);
if (trial !== null) apply(unpack(trial));
const SAVE = trial === null ? "drift2-save" : "drift2-trial-save"; // 進度記在瀏覽器裡
const begin = startAt(query.get("from"));
if (begin) history.replaceState(null, "", `?tune=${encodeURIComponent(trial)}`); // 重新整理時接著玩，不要再跳回開始點
const saved = begin ?? (() => { try { return localStorage.getItem(SAVE); } catch { return null; } })(); // 有些瀏覽器不讓網頁記東西
const game = createGame(saved);
const home = createHome(), garden = createGarden(home, game), pets = createPets(game, home, calm);
const player = createPlayer(home);
const skyScale = { value: 1 };
const hologram = createHologram(skyScale);
const mist = createMist(), gun = hookgun(); // 黑霧：持續跟在後面的敵人
const angler = createAngler(game, home); // 釣竿
const finale = createFinale(); // 找齊符文後，樹頂的光環
finale.group.position.copy(TREE);
home.group.add(finale.group);
if (game.state.done.finale) finale.set(mist.away = true);
scene.add(sky.group, plane.mesh, dust, home.group, player.group, mist.group, gun.group, angler.group, weather.group, kun.group);
const onDeck = deckFloor(home, (x, z) => garden.covers(x, z));

// 光：赤日是主光，四周的星光是底光，再從鏡頭這邊補一點，背光的面才看得出顏色
const sunLight = new THREE.DirectionalLight(0xc6d4ff, 2.5);
const starLight = new THREE.HemisphereLight(0x6f8fd0, 0x2a3560, 0.75);
const fill = new THREE.DirectionalLight(0xffdcc0, 0.42);
fill.position.set(-0.5, 0.35, 0.8);
sunLight.castShadow = true;
sunLight.shadow.mapSize.setScalar(weak ? 1024 : 2048);
sunLight.shadow.radius = 0.2; // 見 drift/shadow.js
sunLight.shadow.normalBias = 0.05;
Object.assign(sunLight.shadow.camera, { left: -38, right: 38, top: 38, bottom: -38, near: 1, far: 260 });
scene.add(sunLight, sunLight.target, starLight, fill);
{
  const maker = new THREE.PMREMGenerator(renderer);
  scene.environment = maker.fromScene(new THREE.Scene().add(sky.group.children[0].clone()), 0, 0.1, 10).texture;
  maker.dispose();
}
if (!weak) { // 樹的光會投出影子
  const light = home.lights[0];
  light.castShadow = true;
  light.shadow.mapSize.set(512, 512);
  light.shadow.camera.near = 0.6;
  light.shadow.camera.far = 16;
  light.shadow.normalBias = 0.05;
  light.shadow.radius = 2.5;
}
const usual = [sunLight, starLight, fill].map((light) => light.intensity), least = [0.12, 0.10, 0.06]; // 極暗區域裡剩下幾成
function setDark(k) {
  DARK.value = k;
  [sunLight, starLight, fill].forEach((light, i) => (light.intensity = usual[i] * (1 + (least[i] - 1) * k)));
  scene.environmentIntensity = 1 - 0.85 * k;
  scene.fog.color.copy(SPACE).multiplyScalar(1 - 0.8 * k);
}

// 影子的中心一次移動一整格，漂流時邊緣才不會閃
const sunSide = new THREE.Vector3(0, 1, 0).cross(SUN).normalize(), sunTop = new THREE.Vector3().crossVectors(SUN, sunSide);
function aimSun(middle) {
  const cell = 76 / sunLight.shadow.mapSize.x, at = sunLight.target.position.copy(middle);
  for (const way of [sunSide, sunTop]) {
    const d = at.dot(way);
    at.addScaledVector(way, Math.round(d / cell) * cell - d);
  }
  sunLight.position.copy(at).addScaledVector(SUN, 130);
}

/* ---------- 沿路的東西：快到時才做，漂過去就移除 ---------- */

const drifters = (station) => flotsam({ ...station, taken: (key) => game.state.taken[key] });
const river = function* ({ seed }) { return { ...createRiver(sky.band, seed, weak), walls: [] }; };
const MAKERS = { island, manta, jelly, river, ring, ruin, stones, flotsam: drifters };
const AHEAD = { island: 850, manta: 620, jelly: 560, river: 1100, ring: 1250, ruin: 1000, stones: 700 };
const BEHIND = { island: 380, manta: 260, jelly: 260, river: 700, ring: 420, ruin: 480, stones: 480 };
const things = new Map(); // 做好的
let building = null;      // 正在做的，一次只做一個
let ruinHere = false;
ruinReady.then((ok) => (ruinHere = ok));
let townsHere = false; // 蓋房子的模型載好了沒。載入失敗的話，島照樣做，只是沒有房子
const towns = settlementReady.catch(() => {}).then(() => (townsHere = true));

function wanted(s) {
  const list = stationsNear(s, 700, 1250).filter(({ kind, order, s: at }) => MAKERS[kind] && at - s < AHEAD[kind] && s - at < BEHIND[kind] && (kind !== "ruin" || ruinHere) && (kind !== "island" || townsHere || !settlerOf(order)));
  for (let n = Math.max(0, Math.floor((s - 480) / STONES_EVERY)); n * STONES_EVERY < s + 700; n++) list.push({ key: `stones:${n}`, kind: "stones", s: (n + 0.5) * STONES_EVERY, seed: n });
  for (let n = Math.max(0, Math.floor((s - 90) / ROUTE.flotsamEvery)); n * ROUTE.flotsamEvery < s + 300; n++) list.push({ key: `flotsam:${n}`, kind: "flotsam", s: (n + 0.5) * ROUTE.flotsamEvery, seed: n });
  return list;
}
// 碎石不要和島、遺跡疊在一起
const crowded = (s) => stationsNear(s, 400, 400).flatMap((p) => {
  const { position: a } = poseAt(p.s), { position: b } = poseAt(s);
  if (p.kind === "island") return [{ x: a.x - b.x + 38, z: a.z - b.z, r: 62 }];
  if (p.kind === "ruin") return [{ x: a.x - b.x + (p.order % 2 ? 158 : -158), z: a.z - b.z, r: 125 }];
  return [];
});

function place(station, thing) {
  const { position, yaw } = poseAt(station.s), { group } = thing;
  group.position.copy(position);
  if (station.kind !== "stones") group.rotation.y += yaw;
  if (thing.offset) group.position.add(thing.offset.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw));
  group.updateMatrixWorld(true);
  thing.update(clock);
  scene.add(group);
  const made = { ...station, ...thing };
  if (made.ground) Object.assign(made.ground, station);
  if (made.props) made.lid = game.state.opened[station.key] ? 1 : 0; // 資源箱的蓋子
  things.set(station.key, made);
  if (made.kind === "island") pets.enter(made);
}
// 可以站上去的地方：島自己就是，遺跡是裡面的 ground
const groundOf = (thing) => thing.ground ?? (thing.groundAt ? thing : null);
const grounds = () => [home, ...[...things.values()].map(groundOf).filter(Boolean)];
function buildStep(s) {
  if (!building) {
    const next = wanted(s).filter((p) => !things.has(p.key)).sort((a, b) => Math.abs(a.s - s) - Math.abs(b.s - s))[0];
    if (!next) return false;
    building = { station: next, work: MAKERS[next.kind]({ ...next, avoid: next.kind === "stones" || next.kind === "flotsam" ? crowded(next.s) : [] }) };
  }
  const { done, value } = building.work.next();
  if (done) {
    place(building.station, value);
    building = null;
  }
  return true;
}
function clean(s) {
  const keep = new Set(wanted(s).map((p) => p.key));
  for (const [key, thing] of things) {
    if (keep.has(key) || groundOf(thing) === player.place) continue;
    if (hologram.group.parent === thing.group) { hologram.close(); hologram.group.removeFromParent(); }
    if (thing.kind === "island") pets.leave(thing);
    scene.remove(thing.group);
    thing.group.traverse((o) => {
      if (o.isInstancedMesh) o.dispose();
      if (!o.userData.keep) o.geometry?.dispose();
      if (o.material && !o.material.userData.shared) o.material.dispose();
    });
    things.delete(key);
  }
  game.forget((key) => parseInt(key) * ROUTE.flotsamEvery > s - 2000);
}
const islands = () => [...things.values()].filter((t) => t.kind === "island");

/* ---------- 漂流 ---------- */

let clock = 0;
let s = game.state.s; // 漂了多遠
let docked = null; // 正停靠的島
let waited = 0;
const left = new Set(); // 已經離開的島，不再停
const pose = { position: new THREE.Vector3(), yaw: 0 };

function drift(dt) {
  let speed = ROUTE.speed;
  const { place } = player;
  if (free.on) { // 自由鏡頭時停在原地等
    drift.speed = 0;
    return setHome();
  }
  if (place !== home) { // 人在島上或遺跡上：漂浮物自己靠過去，停著等
    const gap = place.s - s, far = Math.abs(gap);
    if (docked && docked.key !== place.key) {
      left.add(docked.key);
      docked = null;
    }
    if (far < 0.05 && place.kind === "island" && !docked) {
      docked = things.get(place.key);
      waited = 0;
    }
    waited = Math.min(waited, 18);
    speed = far < 0.05 ? 0 : Math.sign(gap) * clamp(Math.sqrt(far / SLOW_FROM), 0.036, 1) * ROUTE.speed;
    drift.speed += (speed - drift.speed) * ease(Math.abs(speed) < Math.abs(drift.speed) ? 3 : 0.8, dt);
    s += drift.speed * dt;
    return setHome();
  }
  const next = islands().filter((t) => !left.has(t.key) && t.s > s - 1).sort((a, b) => a.s - b.s)[0];
  if (next && next.s - s < SLOW_FROM) { // 快到島時慢下來
    speed = Math.min(speed, Math.max(0.16, Math.sqrt(Math.max(next.s - s, 0) / SLOW_FROM) * ROUTE.speed));
    if (next.s - s < 0.05 && docked !== next) {
      docked = next;
      waited = 0;
      say(holding() ? "靠岸了，走右邊的跳板上島。" : "靠岸了，走右邊的跳板上島。等一下會自己漂走。", 0, 7000);
    }
  }
  if (docked) {
    speed = 0;
    if (!player.back && !holding() && !onPlank()) waited += dt;
    if (waited > STAY) {
      left.add(docked.key);
      docked = null;
    }
  }
  drift.speed += (speed - drift.speed) * ease(speed < drift.speed ? 3 : 0.8, dt);
  s += drift.speed * dt;
  setHome();
}
drift.speed = ROUTE.speed;
const onPlank = () => player.at.x > EDGE_X; // 站在跳板上時先不要走
// 第一座島：等到換過樹苗、讀過石碑才離開。想先走就按「啟程」
const holding = () => docked?.order === 0 && (!game.state.done.trade || (docked.rune && !game.state.read.includes(0)));
function depart() {
  left.add(docked.key);
  docked = null;
  say("");
}
function setHome() {
  poseAt(s, pose);
  const much = calm ? 0.3 : 1;
  home.group.position.copy(pose.position);
  home.group.position.y = Math.sin(clock * 0.6) * 0.07 * much;
  home.group.rotation.set(Math.cos(clock * 0.42) * 0.010 * much, pose.yaw, Math.sin(clock * 0.5) * 0.012 * much);
  home.group.updateMatrixWorld(true);
}

/* ---------- 提示文字 ---------- */

let sayTimers = [];
function say(text, from = 0, until = 5000, inShow = false) { // 在 from 毫秒後顯示、until 毫秒後淡出；新的會取代舊的
  if (show && !inShow) return; // 結束的演出中不說別的，才不會蓋掉「跳過」
  sayTimers.forEach(clearTimeout);
  sayTimers = [];
  message.style.opacity = 0;
  sayTimers.push(setTimeout(() => (message.textContent = ""), (text ? until : 0) + 700)); // 淡出後清掉，才不會佔位置
  if (!text) return;
  sayTimers.push(setTimeout(() => {
    message.textContent = text;
    message.style.opacity = 1;
  }, from), setTimeout(() => (message.style.opacity = 0), until));
}
const NOTES = { // 快遇到時說一句：提早幾公尺、說什麼
  manta: [60, "發光的生物從頭頂飛過。"], island: [150, "右前方有一座碎片島嶼。"], river: [300, "行動平面下，有一長條密集的星星。"],
  ring: [330, "前方飄著巨大的外星遺跡。"], dark: [190, "周圍暗下來了。抬頭還看得到赤日。"], ruin: [300, "遠處飄著一座外星遺跡。"],
};
const noted = new Set();
function notice() {
  if (docked) return; // 先不要蓋掉靠岸的提示
  for (const p of stationsNear(s, 0, 340)) {
    const [early, text] = NOTES[p.kind] ?? [];
    if (!text || noted.has(p.key) || p.s - s > early) continue;
    noted.add(p.key);
    if (clock > 16 && !free.on && !player.lost) say(text, 0, 5500);
  }
}

/* ---------- 操作 ---------- */

const keys = new Set();
const pressed = (...codes) => codes.some((c) => keys.has(c));
const look = { yaw: 0.02, pitch: 0.62, far: 7 }; // 醒來時先看見天上的赤日
const REST = -0.13;
let waking = !calm && !game.state.s, jump = false; // 接著玩的時候不用再醒來一次
if (!waking) look.pitch = REST;
const free = { on: false, speed: 24, at: new THREE.Vector3(), velocity: new THREE.Vector3() };

const MOVES = ["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowLeft", "ArrowDown", "ArrowRight", "Space", "ControlLeft", "ControlRight"];
addEventListener("keydown", (e) => {
  if (hud.busy) return; // 正在用煉金台
  if (show) return void (e.repeat || endShow());
  if (e.metaKey || e.altKey || (e.ctrlKey && !free.on)) return; // 自由鏡頭用 Ctrl 下降，和舊版一樣
  if (e.code === "Escape" && !ui.places.hidden) return openPlaces(false, true);
  if (e.code === "Escape" && ui.bar.classList.contains("open")) return openMenu(false, true);
  if (!e.repeat && !e.ctrlKey) {
    if (e.code === "KeyO") toggleFree();
    if (e.code === "KeyV") toggleView();
    if (e.code === "KeyM") toggleQuiet();
    if (e.code === "KeyC") document.exitPointerLock?.(); // 場景檢測的面板要用滑鼠按
    if (e.code === "KeyH") showUi(document.body.classList.contains("bare"));
    if (!free.on) hud.press(e.code);
  }
  if (!MOVES.includes(e.code) || (e.code === "Space" && e.target.closest?.("button, a"))) return; // 按鈕上的空白鍵是按下按鈕
  e.preventDefault();
  if (e.code === "Space" && !e.repeat) jump = true;
  if (e.code !== "Space") waking = false;
  keys.add(e.code);
});
addEventListener("keyup", (e) => keys.delete(e.code));
addEventListener("blur", () => keys.clear());
// 按著 Ctrl 下降時再按 W，瀏覽器會關掉分頁。全螢幕時可以擋住，其他時候只能先問一聲
addEventListener("beforeunload", (e) => { if (pressed("ControlLeft", "ControlRight")) e.preventDefault(); });

const touches = new Map();
let pinch = 0, dragged = 0;
canvas.addEventListener("pointerdown", (e) => {
  if (show) return endShow();
  touches.set(e.pointerId, [e.clientX, e.clientY]);
  if (!document.pointerLockElement) canvas.setPointerCapture(e.pointerId); // 滑鼠鎖住時不能再抓
  else if (e.button === 0) (hand ? putDown : throwHook)(); // 滑鼠鎖住時，點一下就是用手上的東西
  dragged = 0;
  pinch = 0;
  openMenu(false);
});
canvas.addEventListener("pointermove", (e) => {
  const last = touches.get(e.pointerId);
  if (!last || document.pointerLockElement) return;
  const dx = e.clientX - last[0], dy = e.clientY - last[1];
  touches.set(e.pointerId, [e.clientX, e.clientY]);
  waking = false;
  if (touches.size === 1) {
    dragged += Math.abs(dx) + Math.abs(dy);
    look.yaw += dx * 0.005;
    look.pitch = clamp(look.pitch + dy * 0.005, -1.45, 1.45);
  } else { // 兩指：拉近拉遠
    const [a, b] = [...touches.values()], wide = Math.hypot(a[0] - b[0], a[1] - b[1]);
    if (pinch) zoom(pinch / wide);
    pinch = wide;
    dragged = 99;
  }
});
for (const type of ["pointerup", "pointercancel"]) canvas.addEventListener(type, (e) => {
  touches.delete(e.pointerId);
  pinch = 0;
  if (type !== "pointerup" || dragged >= 8) return;
  if (document.body.classList.contains("bare")) showUi(true); // 點一下叫回介面
  else if (e.pointerType === "mouse" && !document.pointerLockElement) {
    canvas.requestPointerLock()?.catch?.(() => {}); // 剛按過 Esc 時瀏覽器會拒絕，再點一次就好
  }
});
// 點過畫面後，移動滑鼠就會轉動視角，不用按著。按 Esc 放開滑鼠。和舊版一樣
let justLocked = false;
document.addEventListener("pointerlockchange", () => (justLocked = true));
document.addEventListener("mousemove", (e) => {
  if (document.pointerLockElement !== canvas) return;
  if (justLocked) return void (justLocked = false); // 鎖住滑鼠時的第一下可能是游標歸位，不是真的移動
  if (Math.abs(e.movementX) > 400 || Math.abs(e.movementY) > 400 || show) return; // 瀏覽器偶爾會送出很大的跳動
  waking = false;
  look.yaw -= e.movementX * 0.0025;
  look.pitch = clamp(look.pitch - e.movementY * 0.0025, -1.45, 1.45);
});
function zoom(times) {
  if (free.on) free.speed = clamp(free.speed / times, 4, 160);
  else if (!firstPerson) look.far = clamp(look.far * times, 3, 34);
}
canvas.addEventListener("wheel", (e) => {
  e.preventDefault();
  zoom(e.deltaY < 0 ? 1 / 1.13 : 1.13);
}, { passive: false });

/* ---------- 介面 ---------- */

const ui = Object.fromEntries(["bar", "menu", "book", "go", "places", "person", "free", "full", "quiet", "hide", "again", "aim", "mark", "pads", "up", "down", "hop"].map((id) => [id, $(id)]));
for (const button of document.querySelectorAll("button")) button.addEventListener("click", (e) => e.detail && button.blur()); // 用滑鼠按完，空白鍵還是跳

let sure = false; // 清掉進度要按兩次
function openPlaces(open, focus) {
  ui.places.hidden = !open;
  ui.go.setAttribute("aria-expanded", open);
  sure = false;
  ui.again.textContent = "清掉進度，從頭開始";
  if (open) ui.places.style.maxHeight = `${Math.max(innerHeight - ui.places.getBoundingClientRect().top - 16, 120)}px`; // 放不下就捲動
  if (focus) (open ? ui.places.querySelector("button") : ui.go).focus();
}
// 窄螢幕：上排只留選單、旅人筆記、靜音，其他收在選單裡
function openMenu(open, focus) {
  if (!open) openPlaces(false);
  const inside = !open && ui.bar.contains(document.activeElement);
  ui.bar.classList.toggle("open", open);
  ui.menu.setAttribute("aria-expanded", open);
  if (focus || (inside && !document.activeElement.offsetParent)) ui.menu.focus(); // 正在用的按鈕收起來了，焦點不要消失
}
ui.menu.addEventListener("click", () => openMenu(!ui.bar.classList.contains("open")));
for (const id of ["person", "free", "hide"]) ui[id].addEventListener("click", () => openMenu(false));
const narrow = matchMedia("(max-width: 660px), (max-height: 480px)");
function arrange() { // 真的搬動，用鍵盤切換的順序才會和看到的一樣
  openMenu(false);
  if (narrow.matches) ui.menu.after(ui.book, ui.quiet);
  else { $("notes").append(ui.book); ui.hide.before(ui.quiet); }
}
narrow.addEventListener("change", arrange);
arrange();

ui.again.addEventListener("click", () => {
  if (!sure) {
    sure = true;
    ui.again.textContent = "再按一次就清掉，不能復原";
    return;
  }
  saving = false;
  try { localStorage.removeItem(SAVE); } catch { /* 本來就沒記 */ }
  location.reload();
});
ui.go.addEventListener("click", (e) => openPlaces(ui.places.hidden, !e.detail));

function showUi(visible) {
  document.body.classList.toggle("bare", !visible);
  if (visible) return say("");
  openMenu(false);
  document.activeElement?.blur();
  say(weak ? "點一下畫面，叫回介面" : "按 H 或點一下畫面，叫回介面", 0, 2600);
}
ui.hide.addEventListener("click", () => showUi(false));

// 自由鏡頭和 Minecraft 的觀察者一樣：從旅人的眼睛開始飛，離開時旅人直接落到鏡頭正下方
function toggleFree() {
  setFree(!free.on);
  if (free.on) return say(weak ? "拖曳看四周，按住按鈕飛行" : "WASD 飛行，Space、Ctrl 上升下降，滾輪調整速度，按 O 降落", 0, 6000);
  say("");
  player.landBelow(camera.position, grounds(), look.yaw);
  const { place } = player, gap = place === home ? 0 : place.s - s;
  if (Math.abs(gap) > 90) { // 飛得很遠：漂浮物先跟到附近，再自己漂過來
    s = place.s - Math.sign(gap) * 60;
    docked = null;
    setHome();
  }
  if (Math.abs(gap) > 20) say("漂浮物會自己漂過來等你。", 0, 5000);
}
function setFree(on) {
  waking = false;
  keys.clear();
  free.on = on;
  free.at.copy(player.world).y += EYES;
  free.velocity.set(0, 0, 0);
  ui.free.textContent = on ? "在這裡降落" : "自由鏡頭";
  ui.person.hidden = on;
  ui.bar.classList.toggle("flying", on);
  ui.up.hidden = ui.down.hidden = !on;
  ui.hop.hidden = on;
}
ui.free.addEventListener("click", toggleFree);

let firstPerson = false;
function toggleView() {
  if (free.on) return; // 自由鏡頭本來就是第一人稱
  firstPerson = !firstPerson;
  ui.person.textContent = firstPerson ? "第三人稱" : "第一人稱";
}
ui.person.addEventListener("click", toggleView);

// 全螢幕時請瀏覽器把移動用的按鍵都交給遊戲，Ctrl+W 才不會關掉分頁。只有 Chrome、Edge 這類瀏覽器做得到
ui.full.hidden = weak || !navigator.keyboard?.lock || !document.fullscreenEnabled;
ui.full.addEventListener("click", async () => {
  try {
    if (document.fullscreenElement) return await document.exitFullscreen();
    await document.documentElement.requestFullscreen();
    await navigator.keyboard.lock(MOVES);
  } catch (e) {
    console.warn(e);
    say(document.fullscreenElement ? "無法鎖住按鍵，Ctrl+W 仍會關掉分頁" : "無法進入全螢幕", 0, 5000);
  }
});
document.addEventListener("fullscreenchange", () => {
  const on = Boolean(document.fullscreenElement);
  ui.full.textContent = on ? "離開全螢幕" : "全螢幕";
  if (!on) navigator.keyboard?.unlock?.();
});

// 前往：畫面先暗下來，做好那裡的東西再亮起來
let going = false;
async function travel(kind) {
  if (going) return;
  going = true;
  openMenu(false);
  say("");
  veil.classList.add("quick");
  veil.style.opacity = 1;
  await new Promise((done) => setTimeout(done, calm ? 0 : 450));
  if (free.on) setFree(false);
  hologram.close();
  waking = false;
  docked = null;
  const lead = { manta: 34, island: 21, river: 190, ring: 175, dark: 25, ruin: 150 };
  if (kind === "start") { s = 0; left.clear(); } else {
    const goal = nextOf(kind, s + lead[kind] + 1);
    s = goal.s - lead[kind];
    noted.add(goal.key);
  }
  drift.speed = ROUTE.speed;
  setHome();
  player.reset();
  Object.assign(look, { yaw: { island: -0.5, ruin: 0.36 }[kind] ?? 0.02, pitch: { river: -0.42, dark: 0.10, manta: 0.06, ring: 0.02 }[kind] ?? REST, far: 7 });
  if (kind === "ruin" && nextOf("ruin", s - 1).order % 2) look.yaw = -0.3;
  building = null;
  clean(s);
  for (let step = 0; step < 400 && buildStep(s); step++);
  target.set(0, 0, 0);
  reach = look.far;
  veil.style.opacity = 0;
  going = false;
}
for (const button of ui.places.querySelectorAll("[data-to]")) button.addEventListener("click", (e) => {
  travel(button.dataset.to);
  if (!e.detail) (ui.go.offsetParent ? ui.go : ui.menu).focus();
});

// 觸控按鈕：按住等於按住對應的按鍵
for (const pad of ui.pads.querySelectorAll("button")) {
  pad.addEventListener("pointerdown", (e) => {
    pad.setPointerCapture(e.pointerId);
    waking = false;
    if (pad.dataset.key === "Space") jump = true;
    keys.add(pad.dataset.key);
  });
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) pad.addEventListener(type, () => keys.delete(pad.dataset.key));
  pad.addEventListener("contextmenu", (e) => e.preventDefault());
}

/* ---------- 勾索、採集、建造、煉金台 ---------- */

const here = new THREE.Vector3();
const hook = createHook(scene), sound = createSound();
const QUIET = "drift2-quiet";
function setQuiet(on) {
  sound.muted = on;
  ui.quiet.textContent = on ? "開啟聲音" : "靜音";
}
{
  let quiet = false;
  try { quiet = localStorage.getItem(QUIET) === "1"; } catch { /* 記不了就預設有聲音 */ }
  setQuiet(quiet);
}
function toggleQuiet() {
  setQuiet(!sound.muted);
  try { localStorage.setItem(QUIET, sound.muted ? "1" : "0"); } catch { /* 同上 */ }
}
ui.quiet.addEventListener("click", toggleQuiet);
for (const type of ["pointerup", "keydown"]) addEventListener(type, () => sound.start(), { once: true }); // 玩家第一次操作後，瀏覽器才准出聲
let heat = 0; // 剛交易完，煉金台轉得更快
const hud = createHud(game, {
  onBuild: hold,
  onKind: pickKind,
  onPick: (name) => { sound.play(name); heat = 1; },
  how: weak ? [["拖曳", "看四周"], ["按住「前進」", "往看的方向走"], ["「跳」", "跳一下"]] : [["W A S D", "走動"], ["滑鼠", "看四周。先點一下畫面，按 Esc 放開"], ["Space", "跳"], ["其他", "按鈕上寫著對應的按鍵"]],
  onPet: (kind, out) => (out ? letOut(kind) : putBack(kind)),
  onLearn(id) {
    if (!game.learn(id)) return "";
    sound.play("plant");
    dirty = true;
    return `學會「${SKILLS[id].name}」了。${SKILLS[id].note}`;
  },
  onUnlearn() {
    if (!game.unlearn()) return "";
    dirty = true;
    return `退回來了，有 ${game.points} 點可以重新選。`;
  },
  toNext() {
    if (docked) return null;
    const next = stationsNear(s, 1, ROUTE.loop * 2).find((p) => p.kind === "island" && !left.has(p.key)); // 正要靠岸的也算，離開的不算
    const meters = Math.max(0, next.s - s);
    return { meters, seconds: meters / ROUTE.speed };
  },
});

let stir = stirAt(s); // 空間亂流，見 game/turbulence.js
let prey = null, lead = null; // 瞄準到的碎片；還沒瞄準時，指路指著的那一塊
const eyes = new THREE.Vector3(), ahead = new THREE.Vector3(), spotted = new THREE.Vector3();
const REACH = 34; // 勾得多遠，公尺
const canHook = () => player.place === home && !free.on && !player.lost && !player.back && !hand && !hook.busy && !hud.busy && angler.state === "idle";
function lookForPrey() {
  prey = null;
  let least = 0.34 + STIR.aim * stir.power, aside = Infinity, kept = false; // least：離畫面中央多近才算瞄準到，弧度
  const last = lead;
  lead = null;
  if (canHook()) for (const thing of things.values()) if (thing.pieces) for (const piece of thing.pieces) {
    if (piece.gone) continue;
    piece.node.getWorldPosition(spotted);
    if (spotted.distanceTo(player.world) > REACH + game.power("reach")) continue;
    const off = spotted.sub(camera.position).angleTo(ahead);
    if (off < least) { least = off; prey = piece; }
    if (piece === last) { lead = piece; kept = true; } // 還勾得到就不換，箭頭才不會跳來跳去
    else if (!kept && off < aside) { aside = off; lead = piece; }
  }
  ui.mark.hidden = !prey;
  if (prey) {
    prey.node.getWorldPosition(spotted).project(camera);
    ui.mark.style.left = `${(spotted.x + 1) * 50}%`;
    ui.mark.style.top = `${(1 - spotted.y) * 50}%`;
  }
}
// 「下一步」的東西在哪裡：寫進 goalAt，回傳它的名字；不用指路時是 null
const guide = createGuide($("guide"), message), goalAt = new THREE.Vector3();
function whereNext() {
  if (waking || free.on || hand || show || hud.busy || hologram.open || player.lost || player.back) return null;
  if (swim && gazed < 1.2 && swim.k > (swim.near ? 0.42 : 0.12) && swim.k < 0.8) { goalAt.copy(kun.group.position); return STRANGE; }
  const what = goalOf(game.state, !!docked, docked?.order ?? null)?.[0], aboard = player.place === home;
  const at = (place, { x, y, z }, up, name) => { place.group.localToWorld(goalAt.set(x, y + up, z)); return name; };
  if (what === "amber" || what === "finale") return at(home, TREE, 1.9, aboard ? "樹" : "漂浮物");
  if (what === "hook" || (what === "build" && !game.canPlace("plate"))) {
    if (!aboard || prey || !lead) return null;
    lead.node.getWorldPosition(goalAt);
    return "碎片";
  }
  if (what === "build" || (what === "plant" && game.count("sapling"))) return at(home, { x: 0, y: DECK, z: -7.1 }, 0.9, aboard ? "船頭" : "漂浮物");
  if (!docked || !["trade", "plant", "read"].includes(what)) return null;
  if (aboard) return at(home, { x: EDGE_X + 0.6, y: DECK, z: -1.2 }, 0.9, "跳板");
  if (what === "read") return docked.rune ? at(docked, docked.rune, 3, "石碑") : null;
  return docked.spots?.forge ? at(docked, docked.spots.forge, 1.9, "煉金台") : null;
}
function showWay() {
  const name = whereNext(), far = name ? Math.hypot(goalAt.x - player.world.x, goalAt.z - player.world.z) : 0;
  const plain = name === "碎片" || name === STRANGE; // 不用寫幾公尺
  guide.update(camera, goalAt, name && (plain || far > 3) ? name : null, plain ? 0 : far);
}

// 鯤：每一輪游過一次。時間和路線在 game/kun.js
const STRANGE = "有東西游過去", UP = new THREE.Vector3(0, 1, 0), toKun = new THREE.Vector3();
let swim = null, called = -1, told = -1, gazed = 0; // 現在游到哪裡；第幾輪叫過、說過；這一次看著牠幾秒了
kun.group.rotation.order = "YXZ";
function swimBy(dt) { // 回傳牠有多近，0 到 1
  swim = kunAt(s);
  kun.group.visible = !!swim;
  if (!swim) return gazed = 0;
  const { right, up, ahead: front, yaw, pitch, near, k, glow } = swim, round = Math.floor(s / ROUTE.loop);
  kun.group.position.set(right, up, -front).applyAxisAngle(UP, pose.yaw).add(pose.position);
  kun.group.rotation.set(-pitch, pose.yaw + yaw + Math.PI, 0);
  kun.update(dt, clock, swim);
  if (k > 0.1 && called !== round) { called = round; sound.play("kunCall"); }
  if (k > (near ? 0.26 : 0.14) && told !== round) { told = round; game.meet("kun"); if (!free.on) say(near ? "底下傳來很低的聲音，有什麼游上來了。" : "左邊遠處，有很大的東西慢慢游過去。", 0, 8000); }
  const far = toKun.copy(kun.group.position).sub(camera.position).length();
  if (toKun.dot(ahead) / far > 0.82) gazed += dt;
  return glow * (1 - THREE.MathUtils.smoothstep(far, 50, 260));
}

// 勾索槍：第一人稱在畫面右下角，第三人稱在旅人右手邊。用不到時收起來
const SIDE = new THREE.Vector3(0.3, 1.02, -0.36), CLOSE = new THREE.Vector3(0.25, -0.23, -0.5), mouth = new THREE.Vector3();
function holdGun() {
  gun.group.visible = hook.busy || (canHook() && (firstPerson || !!prey));
  if (!gun.group.visible) return;
  if (firstPerson) gun.group.position.copy(CLOSE).applyQuaternion(camera.quaternion).add(camera.position);
  else gun.group.position.copy(SIDE).applyAxisAngle(aim.set(0, 1, 0), look.yaw).add(player.world);
  gun.group.quaternion.copy(camera.quaternion);
  gun.group.scale.setScalar(firstPerson ? 0.62 : 1); // 太近時會擋住半個畫面
  gun.hook.visible = !hook.busy;
  gun.turning = hook.busy ? 14 : 0;
  gun.update(clock);
}
const muzzle = () => mouth.copy(gun.muzzle).multiply(gun.group.scale).applyQuaternion(gun.group.quaternion).add(gun.group.position);
function throwHook() {
  if (!prey || !canHook()) return;
  const piece = prey, also = game.power("pair") ? nextTo(piece, game.power("pair")) : null;
  for (const one of [piece, also]) if (one) one.gone = true;
  player.yaw = look.yaw - home.group.rotation.y; // 面向目標
  holdGun();
  sound.play("hook");
  hook.fire({ from: muzzle, target: piece.node, also: also?.node, haul: game.power("haul"), done() {
    for (const one of [piece, also]) if (one) {
      one.node.removeFromParent();
      one.node.traverse((o) => { if (!o.userData.keep) o.geometry?.dispose(); });
      game.hook(one.key);
    }
    sound.play("got");
  } });
}
function nextTo(piece, near) { // 離這一塊最近、在 near 公尺內的另一塊
  const from = piece.node.getWorldPosition(new THREE.Vector3());
  let best = null;
  for (const thing of things.values()) for (const one of thing.pieces ?? []) {
    if (one === piece || one.gone) continue;
    const far = one.node.getWorldPosition(spotted).distanceTo(from);
    if (far < near) { near = far; best = one; }
  }
  return best;
}

// 建造時手上的東西：物品的名字；undo 是要拆東西；none 是這一組沒有東西可以放；null 是沒在建造。cell 是瞄準的格子、邊，或要拆的那一樣
let hand = null, cell = null, kind = "house"; // kind：面板上選了哪一組
let tilt = 0; // 剛開始建造時，視線往下帶，才看得到要放在哪一格
const itemsToPlace = () => {
  // 有配方的：有現成的寫數量，沒有就寫材料夠不夠
  const made = (item, name = ITEMS[item].name) => ({ item, name, note: game.count(item) ? `×${game.count(item)}` : Object.entries(RECIPES[item].needs).map(([need, n]) => `${need === "iron" ? "鐵鎳" : ITEMS[need].name} ${game.count(need)}/${n}`).join(" "), ok: game.canPlace(item) });
  const list = [made("plate", "地基")];
  if (game.state.plates.length) list.push(...["wall", "door", "window", "roof", "fence", "lamppost", "bowl"].map((item) => made(item)));
  for (const item of Object.keys(game.state.bag)) if (!RECIPES[item] && (item === "sapling" || item === "seed" || ITEMS[item].deco)) list.push({ item, name: ITEMS[item].name, note: `×${game.count(item)}`, ok: true });
  for (const one of list) {
    one.kind = one.item === "sapling" || one.item === "seed" ? "plant" : ITEMS[one.item].deco ? "deco" : "house";
    if (one.ok && !(one.ok = garden.roomFor(one.item).length > 0)) one.note += `，${one.item === "roof" ? NO_ROOF[game.whyNoRoof()] : "沒有空位"}`; // 只差地方
  }
  return list;
};
const KINDS = [["house", "蓋"], ["plant", "種"], ["deco", "擺"], ["undo", "拆"]];
const NO_ROOF = { full: "都蓋滿了", wall: "旁邊要有牆", tall: "樹和燈柱上面、大樹旁邊不能蓋" };
const NOTHING = { plant: "還沒有樹苗和種子。到煉金台用琥珀換。", deco: "還沒有裝飾。到煉金台用琥珀換，或先鋪一格地基。", undo: "看著要拆的東西。拆下來會收回背包，地基不能拆。" };
function pickKind(next) { // 換一組：先拿放得下去的，沒有就拿第一樣
  kind = next;
  const list = itemsToPlace().filter((i) => i.kind === kind);
  hand = kind === "undo" ? "undo" : (list.find((i) => i.ok) ?? list[0])?.item ?? "none";
}
function hold(item) { // 拿起一樣，null 是結束建造
  hand = item;
  if (item) kind = item === "undo" ? "undo" : itemsToPlace().find((i) => i.item === item)?.kind ?? kind;
}
const firstToPlace = () => { const list = itemsToPlace().filter((i) => i.ok); return (list.find((i) => i.item === "sapling") ?? list[0])?.item ?? null; };
function putDown() {
  if (!hand || !cell || hud.busy) return;
  if (hand === "undo") return takeDown();
  const item = hand, done = item === "plate" ? game.lay(cell) : item === "sapling" ? game.plant(cell) : item === "seed" ? game.sow(cell) : item === "roof" ? game.roof(cell) : ITEMS[item].wall ? game.wall(cell, item) : ITEMS[item].edge ? game.fence(cell) : game.decorate(cell, item);
  if (!done) return say(RECIPES[item] && !game.canPlace(item) ? "材料不夠，再勾幾塊回來。" : "這一格放不下。", 0, 3500);
  if (item === "plate") garden.laid();
  else garden.planted(cell, item);
  sound.play(item === "sapling" || item === "seed" ? "plant" : ITEMS[item].wall || item === "roof" ? "wall" : "build");
  if (ITEMS[item].wall && !game.state.roofs.length && game.state.walls.length === 1) tip = "旁邊有牆的地基，上面就能蓋屋頂。";
  if (item === "seed") say("種好了。站到旁邊用一塊冰澆水，就會開始長。", 0, 6000);
  if (item === "sapling") {
    spread();
    say("樹苗連上了主樹，氧氣的範圍變大了。", 0, 6000);
  }
  // 用完了：同一組還有別的就換過去，都沒有就收工。材料不夠的留在手上，看得到還差多少
  const left = itemsToPlace().filter((i) => i.kind === kind);
  if (!left.some((i) => i.item === hand)) hand = (left.find((i) => i.ok) ?? left[0])?.item ?? null;
}
function takeDown() {
  const { what, where } = cell, done = game.takeDown(what, where);
  if (!done) return;
  garden.removed();
  sound.play("undo");
  dirty = true;
  if (done.fell) tip = "屋頂沒有牆撐著，也收回來了。";
}
function nextToPlace() {
  const list = itemsToPlace().filter((i) => i.kind === kind), at = list.findIndex((i) => i.item === hand);
  if (list.length) hand = list[(at + 1) % list.length].item;
}

// 旅人旁邊的作物。走近時說一句現在怎麼樣
let plot = null;
function lookAtPlots() {
  const was = plot;
  let least = 1.6;
  plot = null;
  if (player.place === home && player.grounded && !hand && !free.on) for (const one of game.state.crops) {
    const { x, z } = middleOf(one.cell, spotted), d = Math.hypot(x - player.at.x, z - player.at.z);
    if (d < least) { least = d; plot = one; }
  }
  if (!plot || plot === was || message.textContent) return;
  if (plot.wait > 0) say(`作物正在長，大約再 ${plot.wait > 90 ? `${Math.round(plot.wait / 60)} 分鐘` : `${Math.ceil(plot.wait / 10) * 10} 秒`}就能收成。`, 0, 3500);
  if (plot.wait === null && !game.count("ice")) say("土是乾的。勾一塊冰回來澆水，作物才會長。", 0, 4500);
}

// 旅人旁邊還沒長大的樹苗、放得下魚的玻璃缸
let young = null, bowl = null, explained = false; // explained：說過長大要什麼了
function closest(cells) {
  let best = null, least = 1.6;
  if (player.place === home && player.grounded && !hand && !free.on) for (const one of cells) {
    const { x, z } = middleOf(one, spotted), d = Math.hypot(x - player.at.x, z - player.at.z);
    if (d < least) { least = d; best = one; }
  }
  return best;
}
function lookAtHome() {
  young = closest(game.state.saplings.filter((c) => !game.state.grown.includes(c)));
  if (young && !explained && !message.textContent) { explained = true; say(`讓樹苗長大要${costs(GROW)}。長大以後，前後左右的格子不能蓋屋頂。`, 0, 8000); }
  bowl = closest(game.state.deco.filter((d) => game.canStock(d.cell)).map((d) => d.cell));
}
function stock() {
  const fish = bowl && game.stock(bowl);
  if (!fish) return;
  sound.play("amber");
  dirty = true;
  say(`${ITEMS[fish].name}在玻璃缸裡慢慢轉了一圈。`, 0, 5000);
}
// 釣竿：在甲板邊拋出去，等浮標沉下去再拉
const RACK = { x: 3.06, z: 3.34 }; // 木筏右舷原本就架著一根釣竿，走到旁邊會問要不要自己做一支
const listed = (needs) => Object.entries(needs);
const costs = (needs) => listed(needs).map(([item, n]) => `${ITEMS[item].name} ${n}`).join("、");
const owned = (needs) => `你有${listed(needs).map(([item]) => `${ITEMS[item].name} ${game.count(item)}`).join("、")}。`;
function makeRod() {
  if (!game.canRod()) return say(`做一支釣竿要${costs(RECIPES.rod.needs)}。${owned(RECIPES.rod.needs)}`, 0, 6000);
  if (!game.make("rod")) return;
  sound.play("build");
  dirty = true;
  tip = "站在邊緣面向外面，就能拋竿。";
}
let edge = false, angled = false; // edge：面前可以拋竿；angled：剛釣到東西
const FAILED = ["跑掉了。浮標還在外面，再等等。", "又跑掉了。下一次會多留一點時間給你。"];
let slipped = 0;
function castOff() {
  if (!angler.cast(player, look.yaw, docked)) return;
  player.yaw = look.yaw - home.group.rotation.y;
  sound.play("cast");
  say(game.state.fished ? "" : "浮標沉下去時，按同一個按鈕拉起來。", 700, 6000);
}
function pullUp() {
  const got = angler.pull();
  if (!got) return say("");
  slipped = 0;
  angled = true;
  dirty = true;
  sound.play("reel");
  if (ITEMS[got]?.fish && !game.state.done.stock && !game.count("bowl") && !game.state.deco.some((d) => d.item === "bowl")) tip = "建造選單的「擺」可以做玻璃缸，把牠養在家裡。";
}
function fish(dt) {
  const news = angler.update(dt, clock, { player, camera, firstPerson, calm, paused: hud.busy || !!show });
  if (news === "bite") { sound.play("bite"); say("浮標沉下去了！", 0, angler.window * 1000); }
  if (news === "slip") say(FAILED[Math.min(slipped++, 1)], 0, 4500);
  if ((hand || free.on) && angler.state !== "idle") angler.stop();
}
function growUp() {
  const why = game.whyNoGrow(young);
  if (why === "roof") return say("旁邊的格子有屋頂，樹長不開。先拆掉那片屋頂，或換個地方種。", 0, 6000);
  if (why === "food") return say(`長大要${costs(GROW)}。${owned(GROW)}`, 0, 6000);
  if (!game.grow(young)) return;
  garden.grown(young);
  sound.play("plant");
  spread();
  say(`樹苗長成大樹了，氧氣範圍變成 ${game.airRadius} 公尺。`, 0, 6000);
}
function spread() { // 氧氣範圍擴散的光圈
  const { x, z } = home.group.localToWorld(here.copy(TREE));
  plane.uniforms.uPierce.value.set(x, z, 0, 1);
  mist.push();
}

// 旅人在不在氧氣範圍外。遺跡裡還留著空氣
const treeAt = new THREE.Vector3();
const outside = () => !player.back && !["ruin", "ring"].includes(player.place.kind) && home.group.localToWorld(treeAt.copy(TREE)).distanceTo(player.world) > game.airRadius;
const onIsle = new THREE.Vector3();
function floorHere(x, z) { // 島上的地面高度，世界座標；島外是 null
  const { group, top } = player.place;
  group.worldToLocal(onIsle.set(x, player.world.y, z));
  const y = top(onIsle.x, onIsle.z);
  return y === null ? null : group.localToWorld(onIsle.setY(y)).y;
}
let tip = ""; // 要跟「拿到什麼」一起說的話
let offered = true; // 還可以提醒玩家能做釣竿了，只說一次
const news = [], NEWS = { kun: "鯤", rain: "光雨", stir: "空間亂流" }; // 第一次遇見、還沒跟玩家說的東西
let warned = false, stirred = false; // 說過亂流快來了、已經到了
let wet = false, hinted = true; // wet：正在下光雨。hinted：還可以提醒玩家能蓋屋子了，只說一次
function live(dt) {
  if (hand && (player.place !== home || free.on || player.lost || player.back)) hand = null;
  const away = outside(), sum = {}, today = weatherAt(s);
  let found = null, watered = false;
  for (const { type, item, n, name, what } of game.tick(dt, !away || hud.busy || free.on, today.rain)) {
    dirty = true;
    if (type === "got") sum[item] = (sum[item] ?? 0) + n; // 同一種合成一項
    if (type === "found") found = name;
    if (type === "airLow") say("氧氣快用完了，往樹的光走回去。", 0, 6000);
    if (type === "rained") watered = true;
    if (type === "met") news.push(what);
    if (type === "grown" && player.place === home) say("作物長好了，可以收成。", 0, 4500);
    if (type === "mealOver") say("果實的效果過了，腳步恢復平常的速度。", 0, 4000);
    if (type === "airOut") { player.goBack(); say("氧氣用完了，樹把你拉了回來。", 0, 6000); }
  }
  const raining = today.rain >= RULES.rainWets;
  if (raining && !wet) game.meet("rain");
  if (stir.coming > 0.1 && !warned) { warned = true; if (!free.on && !player.lost) say("前面的空間像水面一樣折起來了，有亂流。", 0, 6000); }
  if (stir.power > 0.4 && !stirred) { stirred = true; game.meet("stir"); if (!free.on && !player.lost) say("進到亂流裡了。碎片變多，跳起來也飄得比較高。", 0, 6500); }
  if (stir.ahead === null && !stir.power) warned = stirred = false;
  const got = Object.entries(sum).map(([item, n]) => `${ITEMS[item].name} ×${n}`);
  if (watered) say("光雨落下來，幫作物澆了水。", 0, 5500);
  else if (hinted && !hand && player.place === home && !message.textContent && !game.state.done.wall && game.state.plates.length && game.canPlace("wall") && game.state.done.plant) { hinted = false; say("枝條和石塊夠了，可以在地基的邊上裝牆，蓋自己的屋子。", 0, 6500); }
  else if (offered && !hand && player.place === home && !message.textContent && game.state.done.wall && game.canRod()) { offered = false; say("材料夠做一支釣竿了。木筏右邊的釣竿座旁，或甲板邊緣都能做。", 0, 7000); }
  else if (raining && !wet) say("下起光雨了，樹會長得快一點。", 0, 5500);
  else if (news.length && !hand && !hud.busy && !message.textContent) say(`第一次遇見${news.splice(0).map((what) => NEWS[what] ?? ANIMALS[what]?.name ?? ITEMS[what].name).join("、")}，藍圖多了 1 點。${weak ? "打開" : "按 N 打開"}旅人筆記，可以學新的本事。`, 0, 7000);
  wet = raining;
  if (got.length && !hud.busy) say(angled ? (found ? `釣到${found}，裡面有 ${got.join("、")}` : `釣到 ${got.join("、")}${tip && `。${tip}`}`) : found ? `勾到${found}，裡面有 ${got.join("、")}` : `拿到 ${got.join("、")}${tip && `。${tip}`}`, 0, found || tip ? 6000 : 3500);
  else if (tip) say(tip, 0, 6000);
  angled = false;
  tip = "";
  player.haste = game.state.meal > 0 ? RULES.mealPace : 1;
  finale.update(dt, clock);
  if (finale.on) mist.away = finale.opened; // 光推開時，黑霧才開始退
  if (show && (show.t += dt) > SHOW) endShow();
  heat *= 1 - ease(0.7, dt);
  if (tilt > 0) { tilt -= dt; if (look.pitch > -0.34) look.pitch += (-0.36 - look.pitch) * ease(5, dt); }
  if (!learned) {
    if (pressed(...MOVES.slice(0, 8)) && (walked += dt) > 1.5) { learned = true; if (message.textContent === HOW) say(""); }
    else if (clock > 8 && !message.textContent) say(HOW, 0, 1e9);
  }
  player.place.props?.forge?.work(heat);
  for (const thing of things.values()) if (thing.props?.chest) thing.props.chest.open(thing.lid += ((game.state.opened[thing.key] ? 1 : 0) - thing.lid) * ease(3, dt));
  const danger = away && !free.on ? 1 - game.state.air / game.airMost : 0;
  mist.update(dt, { home: home.group.position, yaw: pose.yaw, radius: game.airRadius, player: player.world, danger, floor: player.place.top ? floorHere : null });
  sound.mood({ danger, dark: darknessAt(s), rain: today.rain, kun: swimBy(dt) });
  pets.update(dt, clock, player);
  weather.update(dt, clock, { ...today, home: home.group, player: free.on ? camera.position : player.world, floor: player.place === home ? onDeck : player.place.top ? floorHere : null });
  holdGun();
  hook.update(dt);
  fish(dt);
  hud.update(away && !free.on && !game.state.done.finale, !!docked, docked?.order ?? null);
}

// 操作提示：留到玩家真的走動過才收起來，中間被別的話蓋掉也會再出現
const HOW = weak ? "拖曳看四周，按住「前進」走動" : "按 WASD 走動。點一下畫面，就能用滑鼠看四周";
let learned = !!game.state.s, walked = 0;

let dirty = false, saving = true, kept = 0;
function keep(now) {
  if (!saving || (now && !dirty && now - kept < 15000) || (now && now - kept < 2000)) return;
  kept = now;
  dirty = false;
  game.state.s = s;
  try { localStorage.setItem(SAVE, game.save()); } catch { saving = false; } // 記不了就算了，遊戲照常
}
addEventListener("pagehide", () => keep(0));
document.addEventListener("visibilitychange", () => document.hidden && keep(0));

/* ---------- 現在可以做的事 ---------- */

// 給全息地圖用：接下來的路線和會遇到的東西，縮小成手掌大
function mapAhead() {
  const k = 2 / 1500, turn = -pose.yaw, flat = (at, out = poseAt(at).position.sub(pose.position)) => {
    out.applyAxisAngle(new THREE.Vector3(0, 1, 0), turn).multiplyScalar(k);
    return [out.x, out.z + 0.95];
  };
  return {
    path: Array.from({ length: 190 }, (_, i) => flat(s + i * 7.9)),
    places: stationsNear(s, 0, 1450).map(({ kind, s: at }) => { const [x, z] = flat(at); return { kind, x, z }; }),
  };
}
const runeHere = () => { // 旅人身邊的符文
  if (!player.grounded || player.back) return null;
  if (player.place === home) return Math.hypot(player.at.x - TREE.x, player.at.z - TREE.z) < 3.1 ? { on: home, kind: "voice" } : null;
  const { rune } = player.place;
  return rune && Math.hypot(player.at.x - rune.x, player.at.z - rune.z) < 3.4 ? { on: player.place, kind: "globe" } : null;
};
function touchRune({ on, kind }) {
  if (kind === "voice" && game.ready) return startShow();
  if (kind === "voice") {
    // 影像出現在樹和旅人之間
    const a = Math.atan2(player.at.x - TREE.x, player.at.z - TREE.z), out = new THREE.Vector3(Math.sin(a), 0, Math.cos(a));
    hologram.show(kind, home.group, TREE.clone().addScaledVector(out, 1.75).setY(DECK + 2.35), TREE.clone().addScaledVector(out, 0.5).setY(DECK + 1.5), mapAhead());
  } else {
    const record = game.read(on.order), image = hologram.kinds.includes(record?.image) ? record.image : kind;
    hologram.show(image, on.group, on.rune.clone().add(here.set(0, 5.1, 0)), on.rune.clone().add(here.set(0, 2.2, 0)), game.state.read.length);
    if (record) {
      dirty = true;
      say(record.text, 600, 8600);
      if (record.fresh) {
        sound.play("plant");
        sayTimers.push(setTimeout(() => say(game.ready ? "十個符文都找齊了。回到樹旁，觸碰樹上的符文。" : `找到一個符文，樹的氧氣範圍變成 ${game.airRadius} 公尺，藍圖多了 1 點。${weak ? "" : "按 N "}打開旅人筆記，可以學新的本事。`, 0, 8000), 9400));
      }
      return;
    }
  }
  say("");
}
// 旁邊有沒有可以飄過去的遺跡
const ruinNear = () => [...things.values()].find((t) => t.kind === "ruin" && t.s - s < 155 && s - t.s < 70)?.ground;
// 同一種事永遠用同一個鍵：E 使用、R 符文、Q 餵樹或換一種、F 勾索、B 建造、Y 釣竿、G 去別的地方
const beside = (spot) => spot && player.grounded && Math.abs(player.at.y - spot.y) < 2 && Math.hypot(player.at.x - spot.x, player.at.z - spot.z) < spot.r + 1.4;
const ACTS = {
  back: { key: "G", text: "回到漂浮物", get calm() { return !player.lost; }, run: () => { player.goBack(); say(""); } },
  close: { key: "R", text: "關閉影像", run: () => hologram.close() },
  pick: { key: "E", text: "採下琥珀", run: () => { if (game.pick()) sound.play("amber"); } },
  feed: { key: "Q", text: "餵樹一塊冰", run: () => { if (game.feed()) say("樹吸收了冰，下一顆琥珀會早一點結出來。", 0, 5000); } },
  forge: { key: "E", text: "使用煉金台", run: () => { document.exitPointerLock?.(); keys.clear(); hud.trade(player.place.key); } },
  chest: { key: "E", text: "打開資源箱", run: () => { if (game.open(player.place.key, player.place.spots.chest.far)) sound.play("open"); } },
  harvest: { key: "E", text: "收成", run: () => { if (plot && game.harvest(plot.cell)) sound.play("harvest"); } },
  water: { key: "Q", text: "用一塊冰澆水", run: () => { if (plot && game.water(plot.cell)) { sound.play("plant"); dirty = true; say(`澆好水了，大約 ${Math.round(RULES.cropTime / 6) / 10} 分鐘後可以收成。`, 0, 5000); } } },
  eat: { key: "T", text: "吃果實", run: () => { if (game.eat()) { sound.play("amber"); dirty = true; say(`腳步變輕了，走路快四分之一。離開樹的範圍後，還有 ${RULES.mealTime} 秒。`, 0, 6000); } } },
  hook: { key: "F", text: "用勾索拉回來", run: throwHook },
  catch: { key: "Z", get text() { return `用 ${game.catchPrice} 顆琥珀帶牠回家`; }, run: catchBeast },
  poor: { key: "Z", calm: true, get text() { return `帶牠回家要 ${game.catchPrice} 顆琥珀`; }, run: () => say(`你有 ${game.count("amber")} 顆琥珀，還差 ${game.catchPrice - game.count("amber")} 顆。樹會慢慢結出來。`, 0, 5000) },
  pet: { key: "Z", text: "摸摸牠", calm: true, run: () => { if (beast && pets.pat(beast.order)) sound.play("pet"); } },
  release: { key: "X", get text() { return `放出${ANIMALS[game.petsAt("bag")[0]?.kind]?.name ?? "動物"}`; }, run: () => letOut() },
  build: { key: "B", text: "建造", calm: true, run: () => { const item = firstToPlace(); if (item) hold(item); else pickKind("house"); tilt = 1; } },
  stock: { key: "E", text: "放進一隻星魚", run: stock },
  rod: { key: "Y", calm: true, text: "做一支釣竿", run: makeRod },
  cast: { key: "Y", calm: true, text: "拋竿", run: castOff },
  pull: { key: "Y", get calm() { return angler.state !== "bite"; }, get text() { return angler.state === "bite" ? "拉起來！" : "收竿"; }, run: pullUp },
  grow: { key: "E", text: "讓它長大", get calm() { return !!game.whyNoGrow(young); }, run: growUp },
  put: { key: "E", text: "放在這一格", run: putDown },
  rail: { key: "E", text: "裝在這一邊", run: putDown },
  undo: { key: "E", get text() { return `拆下${cell?.big ? "大樹" : ITEMS[cell?.item]?.name ?? ""}`; }, run: putDown },
  swap: { key: "Q", text: "換一種", run: nextToPlace },
  stop: { key: "B", text: "結束建造", run: () => { hand = null; } },
  depart: { key: "G", text: "啟程", calm: true, run: depart },
  visit: { key: "G", text: "飄到遺跡", run: () => { const ground = ruinNear(); if (ground) player.flyTo(ground, ground.entry); } },
  rune: { key: "R", text: "觸碰符文", run: () => { const rune = runeHere(); if (rune) touchRune(rune); } },
};
// 動物：抓、放、摸。畫面在 pets.js
let beast = null; // 旅人身邊的那一隻
const met = new Set();
function catchBeast() {
  const pet = beast?.wild && game.catch(beast.order);
  if (!pet) return;
  pets.catch(pet.order);
  sound.play("catch");
  dirty = true;
  say(`${ANIMALS[pet.kind].name}在琥珀裡睡著了。回到漂浮物再放牠出來。`, 600, 7000);
}
function letOut(kind) { // 回傳要說的話，筆記裡也用
  const done = game.release(kind);
  if (!done) return "";
  sound.play("melt");
  dirty = true;
  const text = done.back ? `甲板上住滿 ${RULES.petsOut} 隻了，最早的那隻${ANIMALS[done.back.kind].name}先回琥珀裡休息。` : `琥珀化開了，${ANIMALS[done.next.kind].name}在甲板上住下來。`;
  say(text, 0, 6000);
  return text;
}
function putBack(kind) {
  const pet = game.keepPet(kind);
  if (!pet) return "";
  dirty = true;
  return `${ANIMALS[pet.kind].name}回到琥珀裡休息了，隨時可以再放出來。`;
}
let wasLost = false, lastY = 0;
function choose() {
  lookAtPlots();
  lookAtHome();
  edge = !hand && !free.on && angler.state === "idle" && !!angler.spot(player, look.yaw, docked);
  beast = free.on || player.back || player.lost || hand ? null : pets.near(player);
  if (beast) game.meet(beast.kind);
  if (beast?.wild && !met.has(beast.order)) {
    met.add(beast.order);
    if (!message.textContent) say(`${ANIMALS[beast.kind].name}停下來看著你。`, 0, 4500);
  }
  const rune = runeHere(), list = [], { place } = player, { spots } = place;
  if (free.on || player.back) list.length = 0;
  else if (player.lost) list.push(ACTS.back);
  else if (angler.state !== "idle") list.push(ACTS.pull);
  else if (hand) {
    const mine = itemsToPlace().filter((i) => i.kind === kind);
    if (hand === "undo" ? cell?.what : typeof cell === "string" && mine.find((i) => i.item === hand)?.ok) list.push(hand === "undo" ? ACTS.undo : ITEMS[hand].edge ? ACTS.rail : ACTS.put);
    if (mine.length > 1) list.push(ACTS.swap);
    list.push(ACTS.stop);
  }
  else {
    if (place === home && rune) {
      if (game.state.amber.ripe) list.push(ACTS.pick);
      if (game.canFeed()) list.push(ACTS.feed);
    }
    if (plot && !rune) {
      if (plot.wait === 0) list.push(ACTS.harvest);
      else if (plot.wait === null && game.count("ice")) list.push(ACTS.water);
    } else if (bowl && !rune) list.push(ACTS.stock);
    else if (young && !rune) list.push(ACTS.grow);
    if (beside(spots?.forge)) list.push(ACTS.forge);
    else if (beside(spots?.chest) && !game.state.opened[place.key]) list.push(ACTS.chest);
    if (rune) list.push(hologram.open && !(place === home && game.ready) ? ACTS.close : ACTS.rune); // 符文找齊時，在樹旁按下去一定是結束的演出
    if (beast) list.push(!beast.wild ? ACTS.pet : game.canCatch(beast.order) ? ACTS.catch : ACTS.poor);
    if (place === home && player.grounded && game.petsAt("bag").length) list.push(ACTS.release);
    if (prey) list.push(ACTS.hook);
    if (edge && game.count("rod")) list.push(ACTS.cast);
    else if (!game.count("rod") && place === home && player.grounded && ((edge && game.canRod()) || Math.hypot(player.at.x - RACK.x, player.at.z - RACK.z) < 1.9)) list.push(ACTS.rod);
    if (game.canEat() && (docked || place !== home)) list.push(ACTS.eat); // 要出門時才問
    if (place === home && player.grounded && (firstToPlace() || game.state.plates.length)) list.push(ACTS.build);
    if (place !== home) list.push(ACTS.back);
    else if (docked && !onPlank()) list.push(ACTS.depart);
    else if (player.grounded && ruinNear()) list.push(ACTS.visit);
  }
  hud.acts(list);
  hud.build(hand && { kinds: KINDS, kind, items: itemsToPlace().filter((i) => i.kind === kind), held: hand, empty: NOTHING[kind] });
  if (free.on) return;
  if (player.lost && !wasLost) say("腳下什麼都沒有，正慢慢往下掉。", 0, 6000);
  wasLost = player.lost;
  const { x, y, z } = player.world;
  if (player.lost && y < -1.5 && lastY >= -1.5) plane.uniforms.uPierce.value.set(x, z, 0, 1); // 穿過行動平面
  lastY = y;
}

/* ---------- 找齊符文：鏡頭繞著家慢慢拉遠，看得到玩家蓋的一切。按任意鍵跳過 ---------- */

const SHOW = 13;
let show = null; // { t }
async function dip(change) { // 畫面暗下來時換鏡頭
  veil.classList.add("quick");
  veil.style.opacity = 1;
  await new Promise((done) => setTimeout(done, calm ? 0 : 450));
  change();
  veil.style.opacity = 0;
}
function startShow() {
  if (show || !game.finish()) return;
  dirty = true;
  keys.clear();
  hologram.close();
  say("");
  dip(() => {
    show = { t: 0 };
    document.body.classList.add("show");
    finale.play();
    sound.play("finale");
    say(weak ? "點一下畫面跳過" : "按任意鍵跳過", 2500, 5500, true);
  });
}
function endShow() {
  if (!show || show.over || show.t < 0.8) return; // 剛開始時不理會，才不會不小心跳過
  show.over = true;
  dip(() => {
    show = null;
    if (finale.playing) finale.set(true); // 跳過：直接變成播完的樣子
    document.body.classList.remove("show");
    say("黑霧退開了。從現在起，走到哪裡都不耗氧。", 600, 7000);
  });
}
function showCamera() {
  const k = calm ? 1 : smoothstep(show.t, 0, SHOW), a = -2.5 + 0.95 * k, far = 13 + 21 * k; // 從船頭繞到左舷，右舷可能靠著島
  camera.position.set(TREE.x + Math.sin(a) * far, DECK + 3.4 + 9 * k, TREE.z - 2 + Math.cos(a) * far);
  home.group.localToWorld(camera.position);
  camera.lookAt(home.group.localToWorld(aim.set(TREE.x, DECK + 3.6 - 1.2 * k, TREE.z - 2 * k)));
  player.group.visible = true;
}

/* ---------- 每一格畫面 ---------- */

const move = new THREE.Vector3(), forward = new THREE.Vector3(), target = new THREE.Vector3(), aim = new THREE.Vector3(), from = new THREE.Vector3(), away = new THREE.Vector3(), turned = new THREE.Quaternion();
let reach = look.far; // 鏡頭現在離旅人多遠
function steer() {
  const ahead = pressed("KeyW", "ArrowUp") - pressed("KeyS", "ArrowDown"), right = pressed("KeyD", "ArrowRight") - pressed("KeyA", "ArrowLeft");
  move.set(show ? 0 : right, 0, show ? 0 : -ahead);
  if (move.lengthSq() > 1) move.normalize();
  return move;
}

function moveCamera(dt) {
  if (show) return showCamera();
  if (waking && clock > 4) {
    look.pitch += (REST - look.pitch) * ease(0.6, dt);
    if (look.pitch < REST + 0.01) waking = false;
  }
  camera.rotation.set(look.pitch, look.yaw, 0);
  player.group.visible = !free.on && !firstPerson;
  if (free.on) { // 前後左右只在水平方向，高度由上升、下降控制
    steer().applyAxisAngle(aim.set(0, 1, 0), look.yaw).multiplyScalar(free.speed);
    move.y = (pressed("Space") - pressed("ControlLeft", "ControlRight")) * free.speed;
    free.velocity.lerp(move, ease(6, dt));
    camera.position.copy(free.at.addScaledVector(free.velocity, dt));
    return;
  }
  const up = player.lost || player.back ? 0 : smoothstep(look.pitch, 0.08, 0.5); // 抬頭看天空時，鏡頭升到頭頂上，旅人才不會擋住赤日
  aim.copy(player.world).y += firstPerson ? EYES : player.place === home && upstairs(player.at) ? 1.05 : 1.5 + 1.5 * up + (hand ? 1.1 : 0); // 建造時從頭頂上看，旅人才不會擋住格子
  if (target.lengthSq() === 0 || target.distanceToSquared(aim) > 400) target.copy(aim);
  const drop = target.y;
  target.copy(aim).y = drop + (aim.y - drop) * ease(12, dt); // 走樓梯和跳躍時鏡頭不要跟著抖
  if (firstPerson) {
    reach = 0; // 切回第三人稱時從眼睛往後拉
    camera.position.copy(target);
    return;
  }
  forward.set(0, 0, -1).applyEuler(camera.rotation);
  let far = look.far;
  if (forward.y > 0.02 && !player.lost && !player.back) far = Math.min(far, (1.2 + 0.3 * up) / forward.y); // 抬頭看時，鏡頭不要鑽到甲板下面
  // 屋子、樹和山會擋住鏡頭，擋住就靠近一點
  if (!player.lost && !player.back) for (const spot of [home, player.place]) {
    const { group } = spot;
    from.copy(target);
    group.worldToLocal(from);
    away.copy(forward).negate();
    away.y += 0.10;
    away.normalize().applyQuaternion(turned.copy(group.quaternion).invert());
    far = spot.room(from, away, far);
  }
  reach += (Math.max(far, 0.7) - reach) * (far < reach ? ease(14, dt) : ease(2.5, dt));
  camera.position.copy(target).addScaledVector(forward, -reach);
  camera.position.y += reach * 0.10;
}

const post = createPost(renderer);

// 跑不動時自動關掉比較重的效果，還是慢就降低解析度
const quality = { full: !weak, ratio: 1.5, slow: 0, total: 0, count: 0 };
function watchSpeed(dt) {
  if (clock < 8 || dt >= 0.1) return; // 開場和切換分頁時不算
  quality.total += dt;
  if (++quality.count < 90) return;
  quality.slow = quality.total / quality.count > 0.027 ? quality.slow + 1 : 0;
  quality.total = quality.count = 0;
  if (quality.slow < 3) return;
  quality.slow = 0;
  if (quality.full) quality.full = false;
  else if (quality.ratio > 1) {
    quality.ratio = 1;
    resize();
  }
}
function resize() {
  const w = Math.max(innerWidth, 1), h = Math.max(innerHeight, 1); // 分頁還沒顯示時可能是 0
  renderer.setPixelRatio(Math.min(devicePixelRatio, quality.ratio));
  renderer.setSize(w, h, false);
  post.setSize(canvas.width, canvas.height);
  setSkyScale(canvas.height);
  skyScale.value = canvas.height / 760;
  camera.aspect = w / h;
  camera.fov = w < h ? 74 : 60;
  camera.updateProjectionMatrix();
}
addEventListener("resize", resize);

let near = 0, shaded = home; // shaded：旅人站的地方才算影子
function advance(dt) {
  clock += dt;
  setTime(clock);
  drift(dt);
  stir = stirAt(s);
  for (const thing of things.values()) if (thing.pieces) thing.update(clock, calm ? 0 : stir.power); else thing.update(clock); // 減少動態時，碎片變多但不轉彎
  player.light = stir.power * STIR.light;
  steer().applyAxisAngle(aim.set(0, 1, 0), look.yaw);
  if (!free.on) player.update(dt, clock, move, jump, grounds(), calm);
  if (player.place !== shaded) {
    shaded.shade?.(false);
    shaded = player.place;
    shaded.shade?.(true);
  }
  jump = false;
  near = player.place === home && !player.back ? smoothstep(4.6 - Math.hypot(player.at.x - TREE.x, player.at.z - TREE.z), 0, 1.4) : 0;
  home.update(clock, dt, near, hologram.kind === "voice" ? hologram.shown : 0);
  hologram.update(clock, dt);
  garden.update(clock, dt, !!docked);
  live(dt);
  choose();
  notice();
}

function draw(dt) {
  moveCamera(dt);
  camera.updateMatrixWorld();
  camera.getWorldDirection(ahead);
  lookForPrey();
  showWay();
  cell = garden.aim(hand, camera.position, ahead);
  seeThrough(camera.position, aim.copy(player.world).setY(player.world.y + 1.2), firstPerson || free.on || show || waking ? 0 : 0.85);
  garden.see(dt, { from: camera.position, at: player.place === home && !player.back ? player.at : null, clear: !firstPerson && !free.on && !show, hand, cell, others: pets.deck, knock: () => sound.play("door"), calm });
  ui.aim.hidden = free.on || hud.busy || !(document.pointerLockElement || firstPerson || hand);
  paint(camera, free.on ? camera.position : player.world, dt);
}
// 從這個鏡頭畫一張。影子只算 middle 附近
function paint(from, middle, dt) {
  aimSun(middle);
  setDark(darknessAt(-from.position.z));
  spinHole(clock);
  sky.group.position.copy(from.position);
  const p = plane.uniforms;
  plane.mesh.position.set(home.group.position.x, 0, home.group.position.z);
  p.uHome.value.set(home.group.position.x, home.group.position.z);
  p.uAway.value += (clamp(-Math.min(player.world.y, from.position.y) / 14, 0, 1) - p.uAway.value) * ease(1.6, dt);
  p.uPierce.value.z += dt;
  post.render(scene, from, quality.full);
}

/* ---------- 場景檢測（check/）：量離漂浮物最近的地標，沿著路線在三個地方各看一次 ---------- */

const SIGHTS = { // 名稱、提早幾公尺注意到（和 NOTES 相同）、快到時還有幾公尺（要遠到看得見整個地標）
  island: ["碎片島嶼", 150, 60], ring: ["外星遺跡：巨環", 330, 240], ruin: ["外星遺跡：哥德城", 300, 150],
};
// 旅人站的地方：快到時在最前面，離開後在最後面，才不會被漂浮物自己的樹和屋子擋住
const BOW = new THREE.Vector3(3.1, DECK, -4.6), STERN = new THREE.Vector3(1.4, DECK, 8);
const sight = () => [...things.values()].filter((t) => SIGHTS[t.kind]).sort((a, b) => Math.abs(a.s - s) - Math.abs(b.s - s))[0];
globalThis.checkScene = {
  renderer, scene, camera, why: "地標在路線旁邊，會漂過去，不是從岸邊走上去。島上和遺跡上的路請自己走一遍",
  get part() { return SIGHTS[sight()?.kind]?.[0]; },
  get skip() { return [mist.group, gun.group, angler.group, weather.group, kun.group, sky.group, plane.mesh, dust, player.group, hologram.group, ...[...things.values()].filter((t) => t.kind === "river").map((t) => t.group)]; },
  draw: (from) => paint(from, from === camera && !free.on ? player.world : from.position, 0),
  around() {
    const place = sight();
    if (!place) return { error: "附近沒有地標。用「前往」到碎片島嶼、巨環或哥德城，再測一次。" };
    const [, early, soon] = SIGHTS[place.kind], shown = player.group.visible;
    player.group.visible = false; // 旅人留在原地，只移動漂浮物
    this.done = () => {
      player.group.visible = shown;
      setHome();
    };
    return {
      group: place.group, base: 0, floor: -Infinity, whole: true, sides: [["剛看到", 0, -early], ["快到時", 0, -soon], ["離開後", 0, soon]],
      eye(way, { center }) { // 旅人站在漂浮物上，鏡頭在背後 7 公尺，被屋子或樹擋住就靠近一點
        const { position, yaw } = poseAt(place.s + way.z), { group } = home;
        group.position.copy(position);
        group.rotation.set(0, yaw, 0);
        group.updateMatrixWorld(true);
        const at = (way.z < 0 ? BOW : STERN).clone();
        at.y += 1.5;
        const back = group.localToWorld(at.clone()).sub(center).setY(0).normalize();
        back.y = 0.1;
        const far = home.room(at, back.clone().applyQuaternion(group.quaternion.clone().invert()), 7);
        return group.localToWorld(at).addScaledVector(back, far);
      },
    };
  },
};

/* ---------- 開場 ---------- */

resize();
setHome();
player.update(0, 0, move, false, [home], calm);
await Promise.all([ruinReady, towns]);
for (let step = 0; step < 400 && buildStep(s); step++);
await renderer.compileAsync(scene, camera);
draw(0);

let last = performance.now(), frame = 0;
renderer.setAnimationLoop((now) => {
  const dt = clamp((now - last) / 1000, 0, 0.1);
  last = now;
  if (!going) advance(dt);
  if (++frame % 3 === 0) buildStep(s);
  if (frame % 60 === 0) clean(s);
  draw(dt);
  keep(now);
  watchSpeed(dt);
});

dispatchEvent(new Event("checkscene"));
veil.style.opacity = 0;
message.style.opacity = 0;
say(game.state.s ? "歡迎回來。" : "你在一片星海中醒來。", 1500, 6500);
if (learned) sayTimers.push(setTimeout(() => say(HOW, 0, 7000), 8000));

// 測試用：在主控台查看或快轉
window.drift2 = { get state() { return { s, clock, place: player.place === home ? "home" : player.place.key, at: player.at.toArray(), world: player.world.toArray(), grounded: player.grounded, docked: docked?.key, things: [...things.keys()], quality: { ...quality }, info: { ...renderer.info.render } }; }, look, player, home, camera, renderer, travel, things, grounds, keys, free, game, garden, hook, hud, throwHook, putDown, setS: (at) => { s = at; docked = null; setHome(); }, get prey() { return prey; }, get show() { return show; }, get plot() { return plot; }, mist, finale, get hand() { return hand; }, get cell() { return cell; }, skip: (seconds) => { for (let i = 0; i < seconds * 30; i++) { advance(1 / 30); buildStep(s); } clean(s); draw(1 / 30); } };
