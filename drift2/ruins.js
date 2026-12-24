// 飄在太空中的巨大外星遺跡
import * as THREE from "three";
import { Build, TAU, randomFrom, roughen } from "../drift/models/kit.js";
import { gothicRuin, gothicRuinReady } from "../drift/models/gothic-ruin.js";
import { DRY, GLOW, dry } from "./dry.js";
import { glyph } from "./home.js";
import { bake, solidGround } from "./ground.js";
import { lighten, swapByDistance } from "./far.js";

/* ---------- 斷掉的巨環：直徑約 260 公尺，漂浮物從中間穿過 ---------- */

const R = 118, PARTS = 36;
const STONE = 0x47536f, STONE_TOP = 0x8492b0, COPPER = 0x8a4e30, COPPER_TOP = 0xd08a55, MANA = 0x63e6ff, LAMP = 0xffc37a;
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);

// 一段弧：x 往外、y 沿著環、z 是環的厚度方向
function arc(b, random, matrix, n, broken) {
  const add = (g, color, options) => b.add(g, color, { ...options, matrix });
  const long = TAU * R / PARTS;
  add(roughen(box(6, long + 0.6, 15), broken ? 1 : 0.25, n), STONE, { at: [5, 0, 0], top: STONE_TOP });
  add(box(1.4, long + 0.4, 17), STONE, { at: [8.4, 0, 0], top: STONE_TOP });
  for (const z of [-6.4, 6.4]) {
    add(box(2, long + 0.2, 2.2), COPPER, { at: [-8, 0, z], top: COPPER_TOP }); // 內圈的銅軌
    for (const y of [-long / 3, 0, long / 3]) {
      add(box(10, 1.2, 1.2), STONE, { at: [-2.6, y, z], top: STONE_TOP });
      add(box(1, 1.9, 1.9), COPPER, { at: [-6.6, y, z], top: COPPER_TOP });
    }
    for (const y of [-long / 6, long / 6, long / 2]) for (const s of [-1, 1]) add(box(5.2, 0.8, 0.9), STONE, { at: [-0.4, y + s * 1.55, z], turn: [0, 0, -s * 0.62], top: STONE_TOP }); // 尖拱
    for (let i = 0; i < 9; i++) if (random() < 0.34) add(box(0.7, 1.1, 0.16), LAMP, { at: [3 + Math.floor(random() * 3) * 1.7, (random() - 0.5) * long * 0.9, Math.sign(z) * 7.55], glow: true }); // 還亮著的窗
    add(box(0.35, long * 0.94, 0.3), MANA, { at: [-9.05, 0, z], glow: true });
  }
  if (n % 2) { // 內側的符文板
    add(box(1.4, 11, 9.4), STONE, { at: [-7.6, 0, 0], top: STONE_TOP });
    const place = new THREE.Object3D();
    place.position.set(-8.45, 0, 0);
    place.rotation.set(0, -Math.PI / 2, 0);
    place.updateMatrix();
    glyph(b, random, matrix.clone().multiply(place.matrix), 7.4, MANA, 0.3);
  } else { // 外側的尖塔
    for (const [z, h] of [[0, 21], [-5, 11], [5, 11]]) {
      add(new THREE.CylinderGeometry(h / 11, h / 8, h * 0.45, 6).rotateZ(-Math.PI / 2), STONE, { at: [8.6 + h * 0.22, 0, z], top: STONE_TOP });
      add(new THREE.ConeGeometry(h / 8, h * 0.75, 6).rotateZ(-Math.PI / 2), COPPER, { at: [8.6 + h * 0.8, 0, z], top: COPPER_TOP });
    }
  }
}
function gear(radius, random) {
  const b = new Build(), teeth = Math.round(radius * 3);
  b.add(new THREE.TorusGeometry(radius, radius * 0.13, 6, 30), COPPER, { top: COPPER_TOP });
  for (let i = 0; i < teeth; i++) { const a = i * TAU / teeth; b.add(box(radius * 0.26, radius * 0.15, radius * 0.24), COPPER, { at: [Math.cos(a) * radius * 1.16, Math.sin(a) * radius * 1.16, 0], turn: [0, 0, a], top: COPPER_TOP }); }
  for (let i = 0; i < 3; i++) b.add(box(radius * 2, radius * 0.12, radius * 0.12), COPPER, { turn: [0, 0, i * Math.PI / 3 + random() * 0.05], top: COPPER_TOP });
  b.add(new THREE.CylinderGeometry(radius * 0.2, radius * 0.2, radius * 0.4, 8).rotateX(Math.PI / 2), STONE, { top: STONE_TOP });
  return dry(b.group());
}

export function* ring({ seed }) {
  const random = randomFrom(seed), group = new THREE.Group(), turning = new THREE.Group(), first = Math.floor(random() * PARTS);
  const still = new Build(), loose = [], matrix = new THREE.Matrix4(), slide = new THREE.Matrix4();
  for (let i = 0; i < PARTS; i++) {
    const from = (i - first + PARTS) % PARTS; // 從缺口開始數
    if (from < 4) continue; // 完全不見了
    const a = (i + 0.5) * TAU / PARTS;
    matrix.makeRotationZ(a).multiply(slide.makeTranslation(R, 0, 0));
    if (from < 8 || from > PARTS - 2) { // 缺口旁邊：一段一段散開，各自慢慢轉
      const b = new Build(), part = new THREE.Group();
      arc(b, random, new THREE.Matrix4(), i, true);
      part.add(dry(b.group()));
      const away = from < 8 ? 9 - from : 2;
      part.position.set(Math.cos(a) * (R + away * 6), Math.sin(a) * (R + away * 6), (random() - 0.5) * away * 9);
      part.rotation.set((random() - 0.5) * away * 0.16, (random() - 0.5) * away * 0.16, a + (random() - 0.5) * away * 0.14);
      turning.add(part);
      loose.push({ part, y: part.position.y, z: part.rotation.z, x: part.rotation.x, phase: random() * TAU });
    } else arc(still, random, matrix.clone(), i, false);
    if (i % 5 === 4) yield;
  }
  yield;
  const whole = dry(still.group());
  turning.add(whole);
  yield;
  const bvh = bake(whole.children.map((mesh) => { mesh.updateMatrix(); return { geometry: mesh.geometry, matrix: mesh.matrix }; }));
  yield;
  const gears = [[2.4, 8, 6], [2.75, 5, -7.5], [4.4, 9, 7]].map(([a, r, z], i) => {
    const g = gear(r, random);
    g.position.set(Math.cos(a) * (R - 4), Math.sin(a) * (R - 4), z > 0 ? 9.4 : -9.4);
    turning.add(g);
    return { g, speed: (i % 2 ? -1 : 1) * 0.9 / r };
  });
  turning.rotation.set(0.10, -0.24, 0);
  turning.position.y = 24;
  group.add(turning);
  for (const mesh of [...turning.children]) mesh.traverse((o) => { o.castShadow = o.receiveShadow = false; }); // 離得遠，不算影子
  const ground = solidGround(bvh, turning, 0.55); // 散開的那幾段和齒輪會動，不能站
  return {
    group, walls: [], ground,
    update(t) {
      ground.follow();
      for (const { part, y, z, x, phase } of loose) {
        part.position.y = y + Math.sin(t * 0.11 + phase) * 2.4;
        part.rotation.z = z + Math.sin(t * 0.07 + phase) * 0.05;
        part.rotation.x = x + Math.sin(t * 0.05 + phase * 2) * 0.05;
      }
      for (const { g, speed } of gears) g.rotation.z = t * speed;
    },
  };
}

/* ---------- 哥德 × 瑪雅 × 工業革命遺跡 v3（Cyu 製作） ---------- */

const painted = new Map([[DRY, DRY.clone()]]);
{ // 舊版的場景很暗，所以模型調得很亮；這裡的光比較強，調回來一點
  const m = painted.get(DRY);
  m.color.setScalar(0.85);
  m.onBeforeCompile = DRY.onBeforeCompile;
  m.customProgramCacheKey = DRY.customProgramCacheKey;
}
const RUIN = 1.75; // 比舊版放大幾倍
let ruinShape = null;
const LIGHTER = [[120, 0.13], [260, 0.22], [450, 0.55]]; // 離鏡頭多遠，就把多大範圍裡的頂點併成一個（模型的單位，乘 2.8 是公尺）
const lighter = new Map(); // 原本的形狀 → 遠景用的形狀
// 換算要零點幾秒，在開場時先做好，漂流途中才不會頓一下
export const ruinReady = gothicRuinReady.then((ok) => {
  if (!ok) return false;
  const big = new THREE.Matrix4().makeScale(RUIN, RUIN, RUIN);
  const model = gothicRuin();
  model.group.traverse(({ geometry }) => {
    if (!geometry) return;
    let last = geometry; // 從上一級繼續簡化，比每次從頭算快
    lighter.set(geometry, LIGHTER.map(([far, cell]) => [far, (last = lighten(last, cell))]));
  });
  ruinShape = bake(model.solids.parts().map(({ geometry, matrix }) => ({ geometry, matrix: matrix.clone().premultiply(big) })));
  return true;
});
export function* ruin({ seed, order }) {
  const random = randomFrom(seed), made = gothicRuin(), group = new THREE.Group(), side = order % 2 ? 1 : -1;
  yield;
  dry(made.group).traverse((o) => {
    if (o.material === DRY) o.material = painted.get(DRY);
    o.castShadow = o.receiveShadow = false;
    if (o.isMesh) o.userData.keep = true; // 每次共用同一份模型，不要釋放
  });
  const meshes = [];
  made.group.traverse((o) => { if (o.isMesh) meshes.push(o); });
  for (const o of meshes) swapByDistance(o, lighter.get(o.geometry));
  made.group.scale.setScalar(RUIN);
  made.group.position.set(side * 158, -26, 0);
  made.group.rotation.set(0.05, side * -0.95 + (random() - 0.5) * 0.2, side * 0.07); // 正面朝著漂過來的方向
  group.add(made.group);
  const ground = solidGround(ruinShape, made.group, 1); // 階梯跟著放大了，一階約 0.9 公尺
  ground.entry = new THREE.Vector3(1.6, 0, 32).multiplyScalar(RUIN); // 從漂浮物飄過來時落在哪裡：階梯前面
  ground.entry.y = ground.groundAt(ground.entry.x, ground.entry.z, 6 * RUIN);
  ground.shade = (on) => made.group.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = on; }); // 有人上去時才算影子
  return {
    group, walls: [], ground,
    update(t) {
      made.update(t);
      made.group.position.y = -26 + Math.sin(t * 0.08) * 1.5;
      ground.follow();
    },
  };
}
export { GLOW };
