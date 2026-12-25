// 風格編輯器裡可以看的場景。東西都用遊戲裡同一支程式做，調出來的樣子才會和遊戲一樣
// 要多看一種，在 SCENES 加一筆。make 是產生器，做一點就 yield，頁面才不會卡住；回傳 { group, eye, at, focus?, more? }
import * as THREE from "three";
import { Build, PALETTE as P, randomFrom, roughen } from "../drift/models/kit.js";
import { stonesV7 } from "../drift/models/asteroid-v7.js";
import { KIND } from "../drift/models/surface.js";
import { LOOKS, lookOf } from "../drift/models/style.js";
import { createTraveler } from "../drift/models/traveler.js";
import { MATERIAL } from "../culture/material.js";
import { dry } from "../drift2/dry.js";
import { DECK, createHome } from "../drift2/home.js";
import { SOLID as LAND, island, settlerOf } from "../drift2/islands.js";
import { leavesOn } from "../drift2/leaves.js";
import { BRIGHT } from "../drift2/life.js";
import { alchemy } from "../drift2/props/alchemy.js";
import { chest } from "../drift2/props/chest.js";
import { lamppost } from "../drift2/props/lamppost.js";
import { stationsNear } from "../drift2/route.js";
import { ruin, ruinReady } from "../drift2/ruins.js";
import { FACTIONS, settlementReady } from "../drift2/settlement.js";
import { ROUTE } from "../drift2/game/plan.js";

const V = (x, y, z) => new THREE.Vector3(x, y, z);

/* ---------- 樣品：每種材質一塊，形狀相同，才好比較 ---------- */

const KITS = { // 顏色由下往上漸層，和遊戲裡常用的一樣
  wood: [P.wood, P.woodLight], bamboo: [P.bamboo, P.bamboo], rope: [P.rope, P.rope], leaf: [P.leafDark, P.leafLight], ground: [P.grass, P.grass], sand: [P.sand, P.sand],
  rock: [P.rockDark, P.rock], coral: [P.coralPink, P.coralPink], cloth: [P.red, P.cloth], metal: [P.metal, P.metal], plain: [P.blue, P.blue], land: [0x4a5a86, 0x9fb4e6],
};
const TOWNS = ["#cfc6b4", "#a8adb8", "#a9604a", "#8d8577", "#7b5438", "#8f6644", "#d8c7a3", "#9a4f3a", "#4d5566", "#c2a25c", "#8f98a8", "#a87b45", "#b0463c", "#6f9350", "#3f8f96", "#ffb84d", "#3b6fb0", "#7c7f8a", "#bfe2f2"];
const STEP = 1.75, WIDE = 7;

function kitSample(id, kind) {
  const b = new Build(), [low, high] = KITS[id], long = ["wood", "bamboo", "rope"].includes(id);
  if (long) for (const [x, z, h] of [[-0.25, 0.12, 0.95], [0.22, 0.2, 0.72], [0.05, -0.24, 1.15]]) b.add(new THREE.CylinderGeometry(0.17, 0.19, h, 8), low, { at: [x, 0.12 + h / 2, z], top: high, kind });
  else b.add(roughen(new THREE.IcosahedronGeometry(0.52, 1), 0.035, kind), low, { at: [0, 0.62, 0], top: high, kind });
  b.add(new THREE.BoxGeometry(1.25, 0.14, 1.25), low, { at: [0, 0.05, 0], top: high, kind });
  return dry(b.group());
}
function townSample(surf) {
  const g = new THREE.BoxGeometry(1.15, 1.15, 1.15).translate(0, 0.57, 0).toNonIndexed(), { position, normal } = g.attributes, n = position.count;
  const map = new Float32Array(n * 4), color = new Float32Array(n * 3), tone = new THREE.Color(TOWNS[surf]);
  for (let i = 0; i < n; i++) { // 紋路用公尺算：側面是橫的和高，頂面是橫的和深
    const x = Math.abs(normal.getX(i)) > 0.5 ? position.getZ(i) : position.getX(i), y = Math.abs(normal.getY(i)) > 0.5 ? position.getZ(i) : position.getY(i);
    map.set([x + 3, y + 3, x + 3, y + 3], i * 4);
    tone.toArray(color, i * 3);
  }
  g.setAttribute("aMap", new THREE.BufferAttribute(map, 4));
  g.setAttribute("color", new THREE.BufferAttribute(color, 3));
  g.setAttribute("aSurf", new THREE.BufferAttribute(new Uint8Array(n).fill(surf), 1));
  g.setAttribute("aOrder", new THREE.BufferAttribute(new Float32Array(n), 1));
  const mesh = new THREE.Mesh(g, MATERIAL);
  mesh.castShadow = mesh.receiveShadow = true;
  return new THREE.Group().add(mesh);
}
function treeSample() {
  const random = randomFrom(3), group = new THREE.Group();
  group.add(leavesOn([[V(0, 0.65, 0), 0.6]], 110, random, 0.2, 1.1));
  return group;
}
// 隕石：和沿路的碎石同一種亮度
function stone(shape, size, at, turn) {
  const group = new THREE.Group();
  for (const { geometry, material, glow } of shape.parts) {
    const mesh = new THREE.InstancedMesh(geometry, material, 1);
    mesh.setMatrixAt(0, new THREE.Matrix4());
    if (!glow) mesh.setColorAt(0, BRIGHT);
    mesh.castShadow = mesh.receiveShadow = !glow;
    group.add(mesh);
  }
  group.scale.setScalar(size);
  group.position.copy(at);
  group.rotation.set(...turn);
  return dry(group);
}

function* samples() {
  const inner = new THREE.Group(), group = new THREE.Group().add(inner), spots = new Map();
  const list = LOOKS.filter((l) => l.id !== "ruin");
  for (const [n, look] of list.entries()) {
    const made = look.set === "town" ? townSample(look.slot) : look.id === "tree" ? treeSample() : look.id === "asteroid" ? stone(stonesV7().find((s) => !s.small), 0.62, V(0, 0.6, 0), [0.4, 1, 0]) : kitSample(look.id, look.id === "land" ? KIND.rock : look.slot);
    if (look.id === "land") made.traverse((o) => { if (o.isMesh) o.material = LAND; });
    const holder = new THREE.Group().add(made), row = Math.floor(n / WIDE);
    holder.position.set((n % WIDE - (WIDE - 1) / 2) * STEP, row * 0.85, -row * STEP); // 後排高一點，才不會被擋住
    inner.add(holder);
    spots.set(look.id, holder);
    if (n % 8 === 7) yield;
  }
  inner.rotation.y = Math.PI * 1.25; // 讓主光從側面照過來，亮面和暗面都看得到
  group.updateMatrixWorld(true);
  const out = (x, y, z) => inner.localToWorld(V(x, y, z));
  return {
    group, eye: out(0, 7.2, 10.5), at: out(0, 1.7, -3.2),
    focus: (id) => spots.has(id) && { at: spots.get(id).localToWorld(V(0, 0.55, 0)), eye: spots.get(id).localToWorld(V(0.5, 1.7, 3.1)) },
  };
}

/* ---------- 遊戲裡的地方 ---------- */

const still = (home) => { for (let i = 0; i < 4; i++) home.update(1, 1, 0, 0); return home; }; // 燈點亮、葉子停在同一個姿勢，比較時才不會動
function* raft() {
  const group = new THREE.Group(), home = still(createHome()), traveler = createTraveler();
  yield;
  dry(traveler.group);
  traveler.update(0, { stride: 0, pace: 0, dt: 1 / 60 });
  for (const [made, x, z, turn] of [[traveler, 1.7, -5.6, 2.4], [chest(), -2.5, -5.4, 2.6], [alchemy(), -2.7, -1.6, 2.2], [lamppost(), 3, -4.4, 0]]) {
    made.group.position.set(x, DECK, z);
    made.group.rotation.y = turn;
    group.add(made.group);
    yield;
  }
  group.add(home.group);
  return { group, eye: V(-8.4, 5.6, -13), at: V(0, 1.9, -2.2) };
}

export const ISLANDS = stationsNear(0, 0, ROUTE.loop * 10).filter((p) => p.kind === "island");
let which = 1; // 第二座島開始才有聚落
function* isle() {
  yield* until(settlementReady);
  const station = ISLANDS[which], made = yield* island(station), group = new THREE.Group(), home = still(createHome());
  made.group.position.copy(made.offset);
  made.update?.(0);
  group.add(made.group, home.group);
  group.updateMatrixWorld(true);
  const house = made.town?.buildings[0], at = house ? V(house.x, house.floor + 4, house.z) : V(0, (made.top(0, 0) ?? 0) + 1, 0);
  const people = settlerOf(station.order), name = `第 ${which + 1} 座島${people ? `，${FACTIONS[people].name}的聚落` : "，沒有聚落"}`;
  at.add(made.offset);
  return { group, name, people, at, eye: at.clone().add(V(-25, 15, -20)) };
}
// 下一次做島時，換成住著這種聚落的
export const settleOn = (people) => (which = ISLANDS.findIndex((s) => settlerOf(s.order) === people));

function* rocks() {
  const group = new THREE.Group(), all = stonesV7(), random = randomFrom(8);
  for (const [i, [x, y, z, size]] of [[0, 0, 0, 3.4], [-6.5, 1.4, 2.5, 2.3], [5.8, -1.2, -3.2, 2.6], [2.6, 3.6, 5.6, 1.4], [-3.6, -2.8, -5.4, 1.7], [-1.6, 4.2, -3.4, 1], [7.4, 2.6, 2.6, 0.9]].entries()) {
    group.add(stone(all.filter((s) => !s.small)[(i * 3 + 1) % all.filter((s) => !s.small).length], size, V(x, y, z), [random() * 6, random() * 6, random() * 6]));
    yield;
  }
  return { group, eye: V(-12, 5, -12), at: V(0, 0.4, 0) };
}

function* tower() {
  if (!(yield* until(ruinReady))) throw Error("讀不到遺跡的模型。");
  const made = yield* ruin({ seed: 5, order: 1 });
  made.update(0);
  return { group: made.group, eye: V(14, 44, -84), at: V(158, 24, 0) };
}

// 等一個 Promise，回傳它的結果
function* until(promise) {
  let done = false, value;
  promise.then((v) => { value = v; done = true; }, () => (done = true));
  while (!done) yield;
  return value;
}

export const SCENES = {
  samples: { name: "樣品", make: samples, any: true }, // any：不屬於哪裡，調哪裡就看哪裡的
  raft: { name: "木筏", make: raft },
  isle: { name: "島嶼", make: isle, next: { text: "換一座島", go: () => { which = (which + 1) % 6; } } },
  rocks: { name: "隕石", make: rocks },
  ruin: { name: "遺跡", make: tower },
};

/* ---------- 畫面上的東西是哪一種材質 ---------- */

// 回傳 LOOKS 的一筆；"glow" 是自己發光的東西；null 是不能調的
export const placeOf = (object) => object.material.userData.place ?? ""; // 用的是哪個地方的風格，空的是整個遊戲
export function lookAt(object, vertex) {
  const { geometry } = object, material = object.material.userData.plain ?? object.material, { aGrain, aSurf } = geometry.attributes;
  if (material.userData.look) return LOOKS.find((l) => l.id === material.userData.look);
  if (material === MATERIAL) return aSurf && lookOf("town", aSurf.getX(vertex));
  if (material.isMeshStandardMaterial && aGrain) return lookOf("kit", Math.round(aGrain.getW(vertex)));
  return material.isMeshBasicMaterial && !material.transparent && geometry.attributes.color ? "glow" : null;
}
// 這個場景用到哪些材質。給 place 就只看那個地方的東西
export function looksIn(group, place = "") {
  const found = new Set();
  group.traverse((o) => {
    if (!o.isMesh || (place && placeOf(o) !== place)) return;
    const { aGrain, aSurf, position } = o.geometry.attributes;
    for (let i = 0; i < (aGrain || aSurf ? position.count : 1); i += 3) {
      const look = lookAt(o, i);
      if (look?.id) found.add(look.id);
      if (o.material.userData.look) break;
    }
  });
  return found;
}
