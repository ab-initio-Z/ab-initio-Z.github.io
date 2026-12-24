import * as THREE from "three";
import { FOG, SUN, createDome, createWater } from "./sky.js";
import { MAKERS, createBoat } from "./things.js";
import { observer, enterObserver, leaveObserver, flyObserver } from "./observer.js";

const canvas = document.getElementById("view");
const veil = document.getElementById("veil");
const message = document.getElementById("message");

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(FOG, 0.0019);
const camera = new THREE.PerspectiveCamera(62, 1, 0.2, 8000);
camera.rotation.order = "YXZ";

const time = { value: 0 };
const dome = createDome(time);
const water = createWater(time);
const boat = createBoat();
scene.add(dome, water, boat);

scene.add(new THREE.HemisphereLight(0x8a78b8, 0x6fa4ff, 2.6)); // 水下的銀河由下往上照亮東西
const sunLight = new THREE.DirectionalLight(0xffa078, 2.2);
sunLight.position.copy(SUN);
scene.add(sunLight);

/* ---------- 世界：把星海切成格子，靠近時才生成，離開就移除 ---------- */

// size：格子大小；chance：每格出現的機率；reach：往外看幾格
const RULES = {
  planet: { size: 150, chance: 0.15, reach: 4 },
  ruin: { size: 420, chance: 0.35, reach: 2 },
  school: { size: 95, chance: 0.45, reach: 2 },
};
const OPENING = [ // 一開始就看得到的東西
  { kind: "planet", x: -24, z: -62, seed: 5 },
  { kind: "ruin", x: 95, z: -270, seed: 1 },
  { kind: "school", x: 14, z: -30, seed: 4 },
];
const CLEAR = 130; // 起點附近只放 OPENING

function randomFrom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const things = new Map();
let nextPopulate = 0;

function add(key, kind, x, z, random) {
  const thing = MAKERS[kind](random, time);
  thing.group.position.set(x, 0, z);
  if (kind === "ruin") {
    const turn = random() * Math.PI * 2;
    thing.group.rotation.y = turn;
    const c = Math.cos(turn), s = Math.sin(turn);
    thing.blocks = thing.blocks.map((b) => ({ x: b.x * c + b.z * s, z: -b.x * s + b.z * c, r: b.r }));
  }
  scene.add(thing.group);
  things.set(key, { ...thing, kind, x, z });
}

function remove(key) {
  const { group } = things.get(key);
  scene.remove(group);
  group.traverse((o) => {
    o.geometry?.dispose();
    o.material?.dispose();
  });
  things.delete(key);
}

function populate() {
  // 小船和觀察者的鏡頭可能離得很遠，兩邊都要有東西
  const centers = observer.active ? [boat.position, camera.position] : [boat.position];
  centers.forEach(populateAround);
  for (const [key, t] of things) {
    const { size, reach } = RULES[t.kind];
    const isFar = (c) => Math.max(Math.abs(t.x - c.x), Math.abs(t.z - c.z)) > size * (reach + 1.5);
    if (centers.every(isFar)) remove(key);
  }
}

function populateAround(center) {
  OPENING.forEach((o, i) => {
    const { size, reach } = RULES[o.kind];
    const near = Math.max(Math.abs(o.x - center.x), Math.abs(o.z - center.z)) < size * (reach + 1);
    if (near && !things.has(`opening:${i}`)) add(`opening:${i}`, o.kind, o.x, o.z, randomFrom(o.seed));
  });
  Object.entries(RULES).forEach(([kind, { size, chance, reach }], k) => {
    const cx = Math.floor(center.x / size);
    const cz = Math.floor(center.z / size);
    for (let i = cx - reach; i <= cx + reach; i++) {
      for (let j = cz - reach; j <= cz + reach; j++) {
        const key = `${kind}:${i}:${j}`;
        if (things.has(key)) continue;
        const random = randomFrom(Math.imul(i, 73856093) ^ Math.imul(j, 19349663) ^ Math.imul(k + 1, 83492791));
        if (random() > chance) continue;
        const x = (i + 0.2 + random() * 0.6) * size;
        const z = (j + 0.2 + random() * 0.6) * size;
        if (Math.hypot(x, z) < CLEAR + (kind === "ruin" ? 200 : 0)) continue;
        add(key, kind, x, z, random);
      }
    }
  });
}

populate();

/* ---------- 操作 ---------- */

const keys = new Set();
let yaw = 0;
let pitch = 0.85; // 醒來時先看見天上的赤日
let waking = !matchMedia("(prefers-reduced-motion: reduce)").matches;
if (!waking) pitch = -0.2;

const MOVES = ["KeyW", "KeyA", "KeyS", "KeyD", "KeyQ", "KeyE", "ArrowUp", "ArrowLeft", "ArrowDown", "ArrowRight"];
window.addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === "KeyO" && !e.repeat) toggleObserver();
  if (e.code === "KeyH" && !e.repeat && observer.active) showPanel(ui.panel.hidden);
  if (!MOVES.includes(e.code)) return;
  if (e.target === ui.speed && e.code.startsWith("Arrow")) return; // 方向鍵留給速度滑桿
  e.preventDefault();
  keys.add(e.code);
});
window.addEventListener("keyup", (e) => keys.delete(e.code));
window.addEventListener("blur", () => keys.clear());
const pressed = (...codes) => codes.some((c) => keys.has(c));

let drag = null;
canvas.addEventListener("pointerdown", (e) => {
  if (drag) return;
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0 };
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener("pointermove", (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  waking = false;
  drag.moved += Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y);
  yaw += (e.clientX - drag.x) * 0.005;
  pitch = THREE.MathUtils.clamp(pitch + (e.clientY - drag.y) * 0.005, -1.45, 1.45);
  drag.x = e.clientX;
  drag.y = e.clientY;
});
const release = (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  if (observer.active && ui.panel.hidden && drag.moved < 8) showPanel(true); // 點一下叫回介面
  drag = null;
};
canvas.addEventListener("pointerup", release);
canvas.addEventListener("pointercancel", release);

/* ---------- 提示文字 ---------- */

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

const ui = Object.fromEntries(["bar", "observe", "panel", "speed", "speedValue", "hide", "pads", "up", "down"]
  .map((id) => [id, document.getElementById(id)]));

function showPanel(visible) {
  const hadFocus = document.activeElement === ui.hide;
  ui.panel.hidden = !visible;
  ui.bar.hidden = !visible;
  ui.pads.hidden = !visible;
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
    showPanel(true);
  } else {
    enterObserver(camera);
  }
  const on = observer.active;
  say("");
  ui.observe.textContent = on ? "回到小船" : "觀察者模式";
  ui.panel.hidden = !on;
  ui.up.hidden = ui.down.hidden = !on;
  nextPopulate = 0;
}
ui.observe.addEventListener("click", toggleObserver);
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
}, { passive: false });
setSpeed(observer.speed);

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

const velocity = new THREE.Vector3(0, 0, -3);
const forward = new THREE.Vector3();

const steering = () => ({
  ahead: pressed("KeyW", "ArrowUp") - pressed("KeyS", "ArrowDown"),
  right: pressed("KeyD", "ArrowRight") - pressed("KeyA", "ArrowLeft"),
  up: pressed("KeyE") - pressed("KeyQ"),
});

function drift(dt, t) {
  // 海流：不划船也會慢慢往前，方向緩緩改變
  const heading = Math.sin(t * 0.021) * 0.5;
  let vx = Math.sin(heading) * 3;
  let vz = -Math.cos(heading) * 3;
  const { ahead, right } = steering();
  if (!observer.active && (ahead || right)) { // 觀察時按鍵控制鏡頭，小船自己漂
    const n = 14 / Math.hypot(ahead, right);
    vx += (-Math.sin(yaw) * ahead + Math.cos(yaw) * right) * n;
    vz += (-Math.cos(yaw) * ahead - Math.sin(yaw) * right) * n;
  }
  const ease = 1 - Math.exp(-dt * 0.9);
  velocity.x += (vx - velocity.x) * ease;
  velocity.z += (vz - velocity.z) * ease;
  boat.position.addScaledVector(velocity, dt);

  // 碰到星球或遺跡就沿著邊緣滑開
  for (const { x, z, blocks } of things.values()) {
    for (const b of blocks) {
      const dx = boat.position.x - x - b.x;
      const dz = boat.position.z - z - b.z;
      const d = Math.hypot(dx, dz) || 0.001;
      if (d < b.r + 1.7) {
        boat.position.x += (dx / d) * (b.r + 1.7 - d);
        boat.position.z += (dz / d) * (b.r + 1.7 - d);
      }
    }
  }

  boat.position.y = 0.05 + Math.sin(t * 0.9) * 0.07;
  boat.rotation.z = Math.sin(t * 0.7) * 0.035;
  boat.rotation.x = Math.cos(t * 0.55) * 0.03;
  const face = Math.atan2(-velocity.x, -velocity.z);
  const turn = Math.atan2(Math.sin(face - boat.rotation.y), Math.cos(face - boat.rotation.y));
  boat.rotation.y += turn * (1 - Math.exp(-dt * 1.2));
}

function look(dt) {
  if (waking && time.value > 3.5) {
    pitch += (-0.2 - pitch) * (1 - Math.exp(-dt * 0.55));
    if (pitch < -0.19) waking = false;
  }
  camera.rotation.set(pitch, yaw, 0);
  if (observer.active) {
    flyObserver(camera, steering(), dt);
    return;
  }
  forward.set(0, 0, -1).applyEuler(camera.rotation);
  camera.position.copy(boat.position).addScaledVector(forward, -9);
  camera.position.y = Math.max(camera.position.y + 1.6, 1.3); // 抬頭時鏡頭不會跑到水裡
}

function resize() {
  const w = Math.max(window.innerWidth, 1); // 分頁還沒顯示時可能是 0
  const h = Math.max(window.innerHeight, 1);
  const ratio = Math.min(window.devicePixelRatio, 1.5);
  renderer.setPixelRatio(ratio);
  renderer.setSize(w, h, false);
  water.getRenderTarget().setSize(Math.ceil(w * ratio * 0.5), Math.ceil(h * ratio * 0.5));
  camera.aspect = w / h;
  camera.fov = w < h ? 76 : 62;
  camera.updateProjectionMatrix();
}
window.addEventListener("resize", resize);
resize();

let last = performance.now();
renderer.setAnimationLoop((now) => {
  const dt = Math.min(Math.max(now - last, 0) / 1000, 0.1);
  last = now;
  time.value += dt;
  const t = time.value;

  drift(dt, t);
  if (t > nextPopulate) {
    populate();
    nextPopulate = t + 1;
  }
  for (const thing of things.values()) thing.update(t);
  look(dt);

  dome.position.copy(camera.position);
  dome.material.uniforms.uUnder.value = camera.position.y < 0 ? 1 : 0;
  water.position.set(camera.position.x, 0, camera.position.z);
  water.material.uniforms.uBoat.value.set(boat.position.x, boat.position.z);
  renderer.render(scene, camera);
});

/* ---------- 開場 ---------- */

message.style.opacity = 0;
veil.style.opacity = 0;
const touch = matchMedia("(pointer: coarse)").matches;
say("你在一片星海上醒來。", 1500, 7000);
sayLater(touch ? "拖曳看四周，按住「前進」划行" : "拖曳看四周，WASD 或方向鍵划行", 8200, 15000);
