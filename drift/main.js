import * as THREE from "three";
import "./shadow.js";
import { FOG, SUN, SUN_COLOR, createDome, createWater } from "./sky.js";
import { MAKERS, createBoat } from "./things.js";
import { randomFrom, setSeaTime } from "./models/kit.js";
import { gothicRuinReady } from "./models/gothic-ruin.js";
import { shardReady } from "./models/shard.js";
import { createZones } from "./zones.js";
import { createHole } from "./blackhole.js";
import { paintGalaxies } from "./galaxy.js";
import { createPost } from "./post.js";
import { giveFooting } from "./footing.js";
import { EYES, clearLand, clearView, createWalker } from "./walker.js";
import { observer, enterObserver, leaveObserver, flyObserver } from "./observer.js";

const canvas = document.getElementById("view");
const veil = document.getElementById("veil");
const message = document.getElementById("message");

const renderer = new THREE.WebGLRenderer({ canvas }); // 反鋸齒在 post.js 裡做
const weak = matchMedia("(pointer: coarse)").matches; // 手機和平板：關掉比較重的效果
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(FOG, 0.0019);
const camera = new THREE.PerspectiveCamera(62, 1, 0.2, 8000);
camera.rotation.order = "YXZ";
const UNDERWATER = 1; // 整個在水下的東西放這一層，水面倒影就不用再畫一次
camera.layers.enable(UNDERWATER);

const time = { value: 0 };
const spinHole = createHole(renderer, weak);
paintGalaxies(renderer, weak);
const dome = createDome(time);
const water = createWater(time);
const raft = createBoat();
const boat = raft.group;
scene.add(dome, water, boat);
const walker = createWalker(scene, raft);

// 環境光：整體的底光、天空與水面的上下光，再加上天空本身的反射（金屬和濕木頭看得出來）
const ambient = new THREE.AmbientLight(0xc4cfe6, 0.35);
const skyLight = new THREE.HemisphereLight(0xc8d6ee, 0x4f7f9c, 0.95); // 水下的銀河由下往上照亮東西
const fill = new THREE.DirectionalLight(0xffdfc2, 1.0); // 從鏡頭這邊補的柔光，背光的面才看得出顏色
fill.position.set(-0.45, 0.5, 0.8);
scene.add(ambient, skyLight, fill);
{
  const skyOnly = new THREE.Scene().add(createDome(time));
  const maker = new THREE.PMREMGenerator(renderer);
  scene.environment = maker.fromScene(skyOnly, 0, 0.1, 2000).texture;
  scene.environmentIntensity = 0.9;
  maker.dispose();
}
const sunLight = new THREE.DirectionalLight(SUN_COLOR, 1.35);
sunLight.castShadow = true;
sunLight.shadow.mapSize.setScalar(weak ? 1024 : 2048);
sunLight.shadow.radius = 0.2; // 見 shadow.js
sunLight.shadow.normalBias = 0.06;
Object.assign(sunLight.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 260 });
scene.add(sunLight, sunLight.target);
// 影子的中心一次移動一整格，漂流時邊緣才不會閃
const sunSide = new THREE.Vector3(0, 1, 0).cross(SUN).normalize();
const sunTop = new THREE.Vector3().crossVectors(SUN, sunSide);
function aimSun(middle) {
  const cell = 90 / sunLight.shadow.mapSize.x;
  const at = sunLight.target.position.set(middle.x, 0, middle.z);
  for (const way of [sunSide, sunTop]) {
    const d = at.dot(way);
    at.addScaledVector(way, Math.round(d / cell) * cell - d);
  }
  sunLight.position.copy(at).addScaledVector(SUN, 140);
}

// 掛燈會投出影子
if (!weak) {
  raft.light.castShadow = true;
  raft.light.shadow.mapSize.set(512, 512);
  raft.light.shadow.camera.near = 0.35; // 燈罩自己不要擋光
  raft.light.shadow.normalBias = 0.05;
  raft.light.shadow.radius = 2.5;
}

const enterZone = createZones(scene, [[ambient, 0.10], [skyLight, 0.07], [fill, 0.02], [sunLight, 0.03], [raft.light, 6]]); // 掛燈在暗處反而亮一點

/* ---------- 世界：把星海切成格子，靠近時才生成，離開就移除 ---------- */

// size：格子大小；chance：每格出現的機率；reach：往外看幾格；seed：決定位置的亂數，每種不同
const RULES = {
  belt: { size: 800, chance: 0.6, reach: 1, seed: 6 },
  monument: { size: 420, chance: 0, reach: 2, seed: 7 }, // 只有正中央那一座
  shard: { size: 420, chance: 0, reach: 2, seed: 8 }, // 只有遺跡旁邊那一片
};
const OPENING = [ // 一開始就看得到的東西
  { kind: "belt", x: 10, z: -95, seed: 2 },
];
const MONUMENT = { kind: "monument", x: 0, z: -150, seed: 1 }; // 正中央的遺跡，下載好才加進 OPENING
const SHARD = { kind: "shard", x: 92, z: -172, seed: 1 }; // 遺跡右邊的星球殘骸，同上
const CLEAR = 130; // 起點附近只放 OPENING

const things = new Map();
const waiting = new Map(); // 等著生成的東西，分散在不同格畫面做，才不會卡住
let nextPopulate = 0;

function add(key, kind, x, z, random) {
  let thing = MAKERS[kind](random, time);
  if (thing.solids) thing = giveFooting(kind, thing);
  thing.group.position.set(x, 0, z);
  if (kind === "belt") thing.group.traverse((o) => o.layers.set(UNDERWATER));
  scene.add(thing.group);
  things.set(key, { ...thing, kind, x, z });
}

function remove(key) {
  const { group } = things.get(key);
  scene.remove(group);
  group.traverse((o) => {
    o.geometry?.dispose();
    if (o.isInstancedMesh) o.dispose();
    if (!o.material?.userData.shared) o.material?.dispose();
  });
  things.delete(key);
}

function populate() {
  // 木筏、旅人和觀察者的鏡頭可能離得很遠，每一邊都要有東西
  const centers = [boat.position];
  if (!walker.aboard) centers.push(walker.position);
  if (observer.active) centers.push(camera.position);
  centers.forEach(populateAround);
  for (const [key, t] of things) {
    const { size, reach } = RULES[t.kind];
    const isFar = (c) => Math.max(Math.abs(t.x - c.x), Math.abs(t.z - c.z)) > size * (reach + 1.5);
    if (centers.every(isFar)) remove(key);
  }
  for (const [key, w] of waiting) {
    const { size, reach } = RULES[w.kind];
    if (centers.every((c) => Math.max(Math.abs(w.x - c.x), Math.abs(w.z - c.z)) > size * (reach + 1.5))) waiting.delete(key);
  }
}

// 先做離鏡頭最近的
function buildNext() {
  let nearest = null;
  let best = Infinity;
  for (const [key, w] of waiting) {
    const d = Math.hypot(w.x - camera.position.x, w.z - camera.position.z);
    if (d < best) [best, nearest] = [d, key];
  }
  if (nearest === null) return;
  const { kind, x, z, random } = waiting.get(nearest);
  waiting.delete(nearest);
  add(nearest, kind, x, z, random);
}

function populateAround(center) {
  OPENING.forEach((o, i) => {
    const { size, reach } = RULES[o.kind];
    const near = Math.max(Math.abs(o.x - center.x), Math.abs(o.z - center.z)) < size * (reach + 1);
    const key = `opening:${i}`;
    if (near && !things.has(key) && !waiting.has(key)) waiting.set(key, { ...o, random: randomFrom(o.seed) });
  });
  Object.entries(RULES).forEach(([kind, { size, chance, reach, seed }]) => {
    const cx = Math.floor(center.x / size);
    const cz = Math.floor(center.z / size);
    for (let i = cx - reach; i <= cx + reach; i++) {
      for (let j = cz - reach; j <= cz + reach; j++) {
        const key = `${kind}:${i}:${j}`;
        if (things.has(key) || waiting.has(key)) continue;
        const random = randomFrom(Math.imul(i, 73856093) ^ Math.imul(j, 19349663) ^ Math.imul(seed, 83492791));
        if (random() > chance) continue;
        const x = (i + 0.2 + random() * 0.6) * size;
        const z = (j + 0.2 + random() * 0.6) * size;
        if (Math.hypot(x, z) < CLEAR + (kind === "belt" ? 450 : 0)) continue;
        waiting.set(key, { kind, x, z, random });
      }
    }
  });
}

populate();
for (let i = 0; i < OPENING.length; i++) buildNext(); // 開場看得到的先做好，其餘邊漂邊做

/* ---------- 操作 ---------- */

const keys = new Set();
let yaw = 0;
let pitch = 0.66; // 醒來時先看見天上的赤日
let waking = !matchMedia("(prefers-reduced-motion: reduce)").matches;
if (!waking) pitch = -0.2;

const MOVES = ["KeyW", "KeyA", "KeyS", "KeyD", "Space", "ControlLeft", "ControlRight", "ArrowUp", "ArrowLeft", "ArrowDown", "ArrowRight"];
window.addEventListener("keydown", (e) => {
  if (e.metaKey || e.altKey) return;
  if (!e.ctrlKey && !e.repeat) {
    if (e.code === "KeyO") toggleObserver();
    if (e.code === "KeyR") toggleRay();
    if (e.code === "KeyV") toggleView();
    if (e.code === "KeyC") document.exitPointerLock?.(); // 場景檢測的面板要用滑鼠按
    if (e.code === "KeyH" && observer.active) showPanel(ui.panel.hidden);
  }
  if (!MOVES.includes(e.code)) return;
  if (e.target === ui.speed && e.code.startsWith("Arrow")) return; // 方向鍵留給速度滑桿
  if (e.target.matches("button") && e.code === "Space") return; // 用鍵盤選到按鈕時，Space 是按下按鈕
  e.preventDefault();
  keys.add(e.code);
});
window.addEventListener("keyup", (e) => keys.delete(e.code));
window.addEventListener("blur", () => keys.clear());
const pressed = (...codes) => codes.some((c) => keys.has(c));
// 用滑鼠點過按鈕後放開焦點，Space 才會回到控制旅人
document.addEventListener("click", (e) => {
  if (e.detail) e.target.closest("button")?.blur();
});
// 按著 Ctrl 下潛時再按 W，瀏覽器會關掉分頁。全螢幕時可以擋住，其他時候只能先問一聲
window.addEventListener("beforeunload", (e) => {
  if (pressed("ControlLeft", "ControlRight")) e.preventDefault();
});

let drag = null;
canvas.addEventListener("pointerdown", (e) => {
  if (drag) return;
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0 };
  if (!document.pointerLockElement) canvas.setPointerCapture(e.pointerId); // 滑鼠鎖住時不能再抓
});
canvas.addEventListener("pointermove", (e) => {
  if (document.pointerLockElement || !drag || e.pointerId !== drag.id) return;
  waking = false;
  drag.moved += Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y);
  yaw += (e.clientX - drag.x) * 0.005;
  pitch = THREE.MathUtils.clamp(pitch + (e.clientY - drag.y) * 0.005, -1.45, 1.45);
  drag.x = e.clientX;
  drag.y = e.clientY;
});
const release = (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  const clicked = e.type === "pointerup" && drag.moved < 8;
  drag = null;
  if (!clicked) return;
  if (observer.active && ui.panel.hidden) showPanel(true); // 點一下叫回介面
  else if (e.pointerType === "mouse" && !document.pointerLockElement) {
    canvas.requestPointerLock()?.catch?.(() => {}); // 剛按過 Esc 時瀏覽器會拒絕，再點一次就好
  }
};
// 點過畫面後，移動滑鼠就會轉動視角，不用按著。按 Esc 放開滑鼠
let justLocked = false;
document.addEventListener("pointerlockchange", () => (justLocked = true));
document.addEventListener("mousemove", (e) => {
  if (document.pointerLockElement !== canvas) return;
  if (justLocked) return void (justLocked = false); // 鎖住滑鼠時的第一下可能是游標歸位，不是真的移動
  if (Math.abs(e.movementX) > 400 || Math.abs(e.movementY) > 400) return; // 瀏覽器偶爾會送出很大的跳動
  waking = false;
  yaw -= e.movementX * 0.0025;
  pitch = THREE.MathUtils.clamp(pitch - e.movementY * 0.0025, -1.45, 1.45);
});
canvas.addEventListener("pointerup", release);
canvas.addEventListener("pointercancel", release);

/* ---------- 提示文字 ---------- */

const touch = matchMedia("(pointer: coarse)").matches;
let sayTimers = [];
// 在 from 毫秒後顯示、until 毫秒後淡出；新的提示會取代還沒播完的
function say(text, from = 0, until = 0) {
  sayTimers.forEach(clearTimeout);
  sayTimers = [];
  message.style.opacity = 0;
  if (text) sayLater(text, from, until);
}
function sayLater(text, from, until) {
  sayTimers.push(setTimeout(() => {
    message.textContent = text;
    message.style.opacity = 1;
  }, from), setTimeout(() => (message.style.opacity = 0), until));
}

/* ---------- 觀察者模式與介面 ---------- */

const ui = Object.fromEntries(["bar", "observe", "panel", "speed", "speedValue", "hide", "pads", "up", "down", "row", "person", "full", "ray", "rayInfo", "save"]
  .map((id) => [id, document.getElementById(id)]));

function showPanel(visible) {
  const hadFocus = document.activeElement === ui.hide;
  ui.panel.hidden = !visible;
  ui.bar.hidden = !visible;
  ui.pads.hidden = !visible;
  ui.rayInfo.hidden = ui.save.hidden = !visible || !ray.on;
  if (visible) {
    say("");
  } else {
    if (hadFocus) document.activeElement.blur();
    say("按 H 或點一下畫面，叫回介面", 0, 3000);
  }
}

function toggleObserver() {
  waking = false;
  keys.clear();
  if (observer.active) {
    leaveObserver();
    walker.landBelow(camera.position, [...things.values()]);
    fetchRaft();
    showPanel(true);
  } else {
    if (walker.aboard) velocity.set(0, 0, 0); // 木筏馬上停住，再按一次才會落回原處
    enterObserver(walker.position.setY(walker.position.y + EYES));
  }
  const on = observer.active;
  say("");
  ui.observe.textContent = on ? "在這裡降落" : "觀察者模式";
  ui.panel.hidden = !on;
  ui.person.hidden = on;
  nextPopulate = 0;
}
ui.observe.addEventListener("click", toggleObserver);

// 飛到很遠的地方降落時，把木筏也帶過來，才不會找不到
function fetchRaft() {
  const { x, z } = walker.position;
  if (walker.aboard || Math.hypot(boat.position.x - x, boat.position.z - z) < 80) return;
  for (let far = 14; far < 200; far += 6) {
    for (let k = 0; k < 12; k++) {
      const bx = x + Math.sin(yaw + k * Math.PI / 6) * -far;
      const bz = z + Math.cos(yaw + k * Math.PI / 6) * -far;
      const hits = [...things.values()].some((o) => o.blocks.some((b) => Math.hypot(bx - o.x - b.x, bz - o.z - b.z) < b.r + raft.radius + 1));
      if (hits) continue;
      boat.position.set(bx, boat.position.y, bz);
      velocity.set(0, 0, 0);
      return;
    }
  }
}

let firstPerson = false;
function toggleView() {
  if (observer.active) return; // 觀察者模式本來就是第一人稱
  firstPerson = !firstPerson;
  ui.person.textContent = firstPerson ? "第三人稱" : "第一人稱";
}
ui.person.addEventListener("click", toggleView);

// 全螢幕時請瀏覽器把移動用的按鍵都交給遊戲，Ctrl+W 才不會關掉分頁。只有 Chrome、Edge 這類瀏覽器做得到
ui.full.hidden = touch || !navigator.keyboard?.lock || !document.fullscreenEnabled;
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
ui.hide.addEventListener("click", () => showPanel(false));

function setSpeed(value) {
  observer.speed = THREE.MathUtils.clamp(value, Number(ui.speed.min), Number(ui.speed.max));
  ui.speed.value = observer.speed;
  ui.speedValue.textContent = Math.round(observer.speed);
}
ui.speed.addEventListener("input", () => setSpeed(Number(ui.speed.value)));
canvas.addEventListener("wheel", (e) => {
  e.preventDefault();
  if (observer.active) setSpeed(observer.speed * (e.deltaY < 0 ? 1.15 : 1 / 1.15));
  else distance = THREE.MathUtils.clamp(distance * (e.deltaY < 0 ? 1 / 1.15 : 1.15), 3, 20);
}, { passive: false });
setSpeed(observer.speed);

/* ---------- 拍照模式：畫面定格，用光線追蹤慢慢算出真實的光 ---------- */

const ray = { on: false, busy: false, tracer: null };
async function toggleRay() {
  if (ray.busy) return;
  if (ray.on) {
    ray.on = false;
    ui.ray.setAttribute("aria-pressed", "false");
    ui.rayInfo.hidden = ui.save.hidden = true;
    return;
  }
  ray.busy = true;
  waking = false;
  ui.rayInfo.hidden = false;
  ui.rayInfo.textContent = "正在準備拍照，第一次約 20 秒…";
  try {
    if (!ray.tracer) {
      const { createTracer } = await import("./raytrace.js");
      const tracer = createTracer(renderer, { time, ambient, skyLight, lantern: raft.light, show: post.show });
      await tracer.prepare();
      ray.tracer = tracer;
    }
    const objects = [boat, ...(walker.aboard ? [] : [walker.body]), ...[...things.values()].map((thing) => thing.group)];
    ray.tracer.build(objects, camera.position, matchMedia("(pointer: coarse)").matches ? 150000 : 400000);
    ray.on = true;
    ui.ray.setAttribute("aria-pressed", "true");
    ui.rayInfo.hidden = ui.save.hidden = ui.bar.hidden; // 介面隱藏時不要蓋在照片上
    if (ui.panel.hidden) say("畫面已定格，停住不動會越來越清楚", 0, 5000); // 窄螢幕上會和面板重疊
  } catch (e) {
    console.error(e);
    ui.rayInfo.textContent = "這個裝置無法使用拍照模式";
    setTimeout(() => (ui.rayInfo.hidden = !ray.on), 5000);
  }
  ray.busy = false;
}
ui.ray.addEventListener("click", toggleRay);
ui.save.addEventListener("click", () => {
  traceFrame(0); // 畫完要馬上讀，不然畫布會被清空
  canvas.toBlob((blob) => {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "星海漂流.png";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10000);
  });
});

function traceFrame(dt) {
  look(dt);
  ray.tracer.render(camera, dt);
  const text = ray.tracer.samples >= ray.tracer.goal ? "照片完成" : `照片 ${Math.floor((ray.tracer.samples / ray.tracer.goal) * 100)}%`;
  if (ui.rayInfo.textContent !== text) ui.rayInfo.textContent = text;
}

// 觸控按鈕：按住等於按住對應的按鍵
for (const pad of ui.pads.querySelectorAll("button")) {
  pad.addEventListener("pointerdown", (e) => {
    pad.setPointerCapture(e.pointerId);
    waking = false;
    keys.add(pad.dataset.key);
  });
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
    pad.addEventListener(type, () => keys.delete(pad.dataset.key));
  }
  pad.addEventListener("contextmenu", (e) => e.preventDefault());
}

/* ---------- 每一格畫面 ---------- */

const { velocity, current } = raft;
const forward = new THREE.Vector3();

// 在木筏上時 WASD 走路、方向鍵划船；在水裡或觀察時沒有船可以划，兩組都能移動
const letters = () => ({ ahead: pressed("KeyW") - pressed("KeyS"), right: pressed("KeyD") - pressed("KeyA") });
const arrows = () => ({ ahead: pressed("ArrowUp") - pressed("ArrowDown"), right: pressed("ArrowRight") - pressed("ArrowLeft") });
const STILL = { ahead: 0, right: 0, up: 0 };
const rowing = () => !observer.active && walker.mode === "deck";
function steering() {
  const a = letters();
  const b = rowing() ? STILL : arrows();
  return {
    ahead: Math.sign(a.ahead + b.ahead),
    right: Math.sign(a.right + b.right),
    up: pressed("Space") - pressed("ControlLeft", "ControlRight"),
  };
}

function drift(dt, t) {
  // 海流：不划船也會慢慢往前，方向緩緩改變
  const heading = Math.sin(t * 0.021) * 0.5;
  let vx = Math.sin(heading) * 3;
  let vz = -Math.cos(heading) * 3;
  if (raft.moored || observer.active) vx = vz = 0; // 上岸或觀察時停在原地等
  current.set(vx, 0, vz);
  const { ahead, right } = rowing() ? arrows() : STILL; // 沒有人划時，木筏自己漂
  if (ahead || right) {
    const n = 14 / Math.hypot(ahead, right);
    vx += (-Math.sin(yaw) * ahead + Math.cos(yaw) * right) * n;
    vz += (-Math.cos(yaw) * ahead - Math.sin(yaw) * right) * n;
  }
  const ease = 1 - Math.exp(-dt * 0.9);
  velocity.x += (vx - velocity.x) * ease;
  velocity.z += (vz - velocity.z) * ease;
  boat.position.addScaledVector(velocity, dt);

  // 碰到遺跡就沿著邊緣滑開
  for (const { x, z, blocks } of things.values()) {
    for (const b of blocks) {
      const dx = boat.position.x - x - b.x;
      const dz = boat.position.z - z - b.z;
      const d = Math.hypot(dx, dz) || 0.001;
      if (d < b.r + raft.radius) {
        boat.position.x += (dx / d) * (b.r + raft.radius - d);
        boat.position.z += (dz / d) * (b.r + raft.radius - d);
      }
    }
  }

  boat.position.y = 0.05 + Math.sin(t * 0.9) * 0.07;
  boat.rotation.z = Math.sin(t * 0.7) * 0.02;
  boat.rotation.x = Math.cos(t * 0.55) * 0.018;
  const face = Math.atan2(-velocity.x, -velocity.z);
  const turn = Math.atan2(Math.sin(face - boat.rotation.y), Math.cos(face - boat.rotation.y));
  boat.rotation.y += turn * (1 - Math.exp(-dt * 1.2));
}

let distance = 10; // 鏡頭離旅人多遠，用滾輪調整
let pulled = distance; // 被牆擋住時會暫時拉近
const head = new THREE.Vector3();
const back = new THREE.Vector3();
const boatTurn = new THREE.Quaternion();

function followWalker(dt) {
  head.copy(walker.position);
  head.y += EYES;
  if (firstPerson) {
    camera.position.copy(head);
    pulled = 0; // 切回第三人稱時從眼睛往後拉
    if (!walker.aboard && Math.abs(head.y) < 0.2) camera.position.y = head.y < 0 ? -0.2 : 0.2; // 不要剛好切在水面
    return;
  }
  forward.set(0, 0, -1).applyEuler(camera.rotation);
  // 往後退，並稍微抬高，旅人在畫面中央偏下
  back.copy(forward).multiplyScalar(-1);
  back.y += 0.2;
  let room = clearLand(head, back, distance, things.values());
  if (walker.aboard) {
    boat.updateMatrixWorld();
    const start = boat.worldToLocal(camera.position.copy(head));
    room = clearView(start, back.clone().applyQuaternion(boatTurn.copy(boat.quaternion).invert()), room);
  }
  pulled = Math.min(room, pulled + (distance - pulled) * (1 - Math.exp(-dt * 4)));
  camera.position.copy(head).addScaledVector(back, pulled);
  // 鏡頭和旅人的頭在水面的同一邊
  if (walker.submerged) camera.position.y = Math.min(camera.position.y, -0.4);
  else camera.position.y = Math.max(camera.position.y, walker.mode === "swim" ? 0.8 : 1.3);
}

function look(dt) {
  if (waking && time.value > 3.5) {
    pitch += (-0.2 - pitch) * (1 - Math.exp(-dt * 0.55));
    if (pitch < -0.19) waking = false;
  }
  camera.rotation.set(pitch, yaw, 0);
  walker.body.visible = !observer.active && !firstPerson;
  if (observer.active) {
    flyObserver(camera, steering(), dt);
    return;
  }
  followWalker(dt);
}

const post = createPost(renderer, time);

// 跑不動時自動關掉比較重的效果，還是慢就降低解析度
const quality = { full: !weak, ratio: 1.5, slow: 0, total: 0, count: 0 };
function watchSpeed(dt) {
  if (time.value < 8 || dt >= 0.1) return; // 開場和切換分頁時不算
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
  const w = Math.max(window.innerWidth, 1); // 分頁還沒顯示時可能是 0
  const h = Math.max(window.innerHeight, 1);
  const ratio = Math.min(window.devicePixelRatio, quality.ratio);
  renderer.setPixelRatio(ratio);
  renderer.setSize(w, h, false);
  post.setSize(canvas.width, canvas.height);
  water.getRenderTarget().setSize(Math.ceil(w * ratio * 0.5), Math.ceil(h * ratio * 0.5));
  camera.aspect = w / h;
  camera.fov = w < h ? 76 : 62;
  camera.updateProjectionMatrix();
}
window.addEventListener("resize", resize);
resize();

// 先把會用到的材質都準備好（畫面和水面倒影各一份），漂流時遇到新東西才不會頓住
{
  const jobs = [gothicRuinReady, shardReady];
  for (const target of [water.getRenderTarget(), post.target]) {
    renderer.setRenderTarget(target);
    jobs.push(renderer.compileAsync(scene, camera));
  }
  renderer.setRenderTarget(null);
  const [hasRuin, hasShard] = await Promise.all(jobs);
  if (hasRuin) OPENING.push(MONUMENT);
  if (hasShard) OPENING.push(SHARD);
  populate();
  while (OPENING.some((_, i) => waiting.has(`opening:${i}`))) buildNext();
  look(0);
  aimSun(boat.position);
  post.render(scene, camera, quality.full); // 影子和後製的部分要真的畫一次才會準備好
}

// 觸控按鈕的文字和提示，跟著旅人的狀態換
let hinted = "";
function updateHints() {
  const state = observer.active ? "observer" : walker.mode === "climb" ? hinted : walker.mode;
  if (state !== hinted) {
    ui.up.textContent = { observer: "上升", lift: "上升", swim: "上浮", deck: "跳躍", land: "跳躍" }[state];
    ui.down.textContent = state === "swim" ? "下潛" : "下降";
    ui.down.hidden = state === "deck" || state === "land";
    ui.row.hidden = state !== "deck";
    if (state === "swim") say(touch ? "按住「上浮」或「下潛」，靠近木筏或岩壁按「上浮」爬上去" : "Space 上浮，Ctrl 下潛，靠近木筏或岩壁按 Space 爬上去", 300, 6500);
    if (state === "lift") say(touch ? "光柱會托著你，按住「上升」往上，到頂再往旁邊走" : "光柱會托著你，按住 Space 往上，到頂再往旁邊走", 0, 6000);
    hinted = state;
  }
}

let frame = 0;
function advance(dt) {
  time.value += dt;
  const t = time.value;
  setSeaTime(t);
  drift(dt, t);
  raft.update(t);
  if (!observer.active) walker.update(dt, t, steering(), yaw, [...things.values()]);
  updateHints();
  if (++frame % 4 === 0) buildNext();
  if (t > nextPopulate) {
    populate();
    nextPopulate = t + 1;
  }
  for (const thing of things.values()) thing.update(t);
}

// 從這個鏡頭畫一張。影子只算 middle 附近
function draw(from, middle) {
  aimSun(middle);
  enterZone(from.position);
  dome.position.copy(from.position);
  dome.material.uniforms.uUnder.value = from.position.y < 0 ? 1 : 0;
  water.position.set(from.position.x, 0, from.position.z);
  water.material.uniforms.uBoat.value.set(boat.position.x, boat.position.z);
  post.render(scene, from, quality.full);
}

let last = performance.now();
renderer.setAnimationLoop((now) => {
  const dt = Math.min(Math.max(now - last, 0) / 1000, 0.1);
  last = now;
  if (ray.on) return traceFrame(dt);
  if (!ray.busy) advance(dt); // 準備光線追蹤時先定格
  look(dt);

  spinHole(time.value);
  draw(camera, observer.active ? camera.position : walker.position);
  watchSpeed(dt);
});

/* ---------- 場景檢測（check/）：把木筏放到遺跡的前後左右，各看一次 ---------- */

const AWAY = 150; // 離遺跡多遠，和開場一樣
globalThis.checkScene = {
  renderer, scene, camera, skip: [dome, water], why: "這裡只從木筏上看。遺跡和殘骸上的路請自己走一遍",
  draw: (from) => draw(from, boat.position),
  around() {
    const ruin = things.get(`opening:${OPENING.indexOf(MONUMENT)}`);
    if (!ruin) return { error: "遺跡不在附近。重新整理網頁回到起點，再測一次。" };
    const home = boat.position.clone(), face = boat.rotation.y;
    this.done = () => { boat.position.copy(home); boat.rotation.y = face; };
    return {
      group: ruin.group, base: 0, floor: 0, whole: true, sides: [["開場", 0, 1], ["左側", -1, 0], ["右側", 1, 0], ["回程", 0, -1]],
      eye(way) { // 鏡頭在木筏後面，和開場時一樣
        boat.position.set(MONUMENT.x + way.x * AWAY, home.y, MONUMENT.z + way.z * AWAY);
        boat.rotation.y = Math.atan2(way.x, way.z);
        return boat.position.clone().addScaledVector(way, 11).setY(6);
      },
    };
  },
};
dispatchEvent(new Event("checkscene"));

/* ---------- 開場 ---------- */

message.style.opacity = 0;
veil.style.opacity = 0;
say("你在一片星海上醒來。", 1500, 7000);
sayLater(touch ? "拖曳看四周，按住「前進」走路、「划船」划木筏" : "點一下畫面，移動滑鼠看四周。WASD 走路，Space 跳躍，方向鍵划木筏，V 換視角", 8200, 16000);
