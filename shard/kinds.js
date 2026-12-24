// 星球殘骸上可以擺的東西：名稱、大小和模型。世界是魔法文明，星球炸掉後只剩石造遺跡、還沒散掉的魔力，和漂著的碎塊。
// 新增一種：在 KINDS 加一筆，build 裡用 Build 把零件組起來，底部在 y = 0，稍微往下埋一點。
// 顏色用下面三個函式，換風格時會自動跟著變；其他顏色（金屬、枯木）固定不變。
import * as THREE from "three";
import { TAU, roughen } from "../drift/models/kit.js";

// 只用紅、綠、藍其中一個通道，當作「哪一種材料、多亮」的記號，props.js 再換成真正的顏色
const channel = (k, shift) => Math.round(new THREE.Color().setRGB(k / 1.8, 0, 0).convertLinearToSRGB().r * 255) << shift;
const rock = (k = 1) => channel(k, 16), ruin = (k = 1) => channel(k, 8), mana = (k = 1) => channel(k, 0);
const IRON = 0x4c5468, GOLD = 0xc9a14a, GOLDDARK = 0x8a6528, WOOD = 0x5b5052, WOODLIGHT = 0x8d7f7c;

const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const tube = (top, bottom, h, n = 8) => new THREE.CylinderGeometry(top, bottom, h, n);
const worn = (g, much, random) => roughen(g, much, random() * 100); // 缺角、風化
const lit = (b, g, options = {}, k = 1) => b.add(g, mana(k * 0.75), { top: mana(k * 1.25), ...options, glow: true });
const slab = (b, random, size, at, turn = [0, 0, 0], k = 1) =>
  b.add(worn(box(...size), Math.min(...size) * 0.09, random), ruin(0.78 * k), { at, turn, top: ruin(1.05 * k) });
const stone = (b, random, at, scale, k = 1) =>
  b.add(worn(new THREE.IcosahedronGeometry(1, 1), 0.12, random), rock(0.6 * k), { at, scale, turn: [0, random() * TAU, 0], top: rock(1.15 * k) });
const shard = (b, at, h, w, turn = [0, 0, 0]) => { // 六角晶柱
  const g = tube(w * 0.8, w, h * 0.72, 6).translate(0, h * 0.36, 0), tip = tube(0, w * 0.8, h * 0.28, 6).translate(0, h * 0.86, 0);
  b.add(g, mana(0.5), { at, turn, top: mana(1), glow: true });
  b.add(tip, mana(1), { at, turn, top: mana(1.6), glow: true });
};
// 站在圓周上、面向外的位置
const round = (a, r, y) => ({ at: [Math.sin(a) * r, y, Math.cos(a) * r], turn: [0, a, 0] });
// 刻在 xy 平面上的發光符文：幾條短線
function glyph(b, random, at, size, turn = [0, 0, 0], depth = 0.05) {
  const matrix = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...turn)).setPosition(...at);
  const line = (x, y, w, h, tilt = 0) => lit(b, box(w * size, h * size, depth), { at: [x * size, y * size, 0], turn: [0, 0, tilt], matrix });
  line(0, 0, 0.12, 1);
  for (let j = 0; j < 3; j++) {
    const s = random() < 0.5 ? -1 : 1;
    line(s * 0.2, 0.36 - j * 0.34, 0.42, 0.12, s * (random() < 0.5 ? 0.7 : -0.7));
  }
}
const ringOf = (b, r, w, color, options) => b.add(new THREE.TorusGeometry(r, w, 5, 28), color, options);

export const GROUPS = { ruins: "遺跡", magic: "魔法", rocks: "岩石", drift: "漂浮（可以擺在虛空）" };

// radius：大約佔多大；flat：貼著地面傾斜；lift：漂在地表上方多高（公尺），有寫的可以擺在虛空
export const KINDS = {
  // ---------- 遺跡 ----------
  column: { name: "斷柱", group: "ruins", radius: 1.2, build(b, random) {
    slab(b, random, [1.7, 0.7, 1.7], [0, 0.05, 0]);
    const n = 3 + Math.floor(random() * 3);
    let y = 0.4;
    for (let j = 0; j < n; j++) {
      const h = 0.95 + random() * 0.2, last = j === n - 1;
      b.add(worn(tube(last ? 0.42 : 0.56, 0.6, h, 10), last ? 0.13 : 0.035, random), ruin(0.8), { at: [(random() - 0.5) * 0.14, y + h / 2, (random() - 0.5) * 0.14], turn: [0, random() * TAU, last ? 0.12 : 0], top: ruin(1.05) });
      y += h;
    }
    b.add(worn(tube(0.56, 0.58, 1.1, 10), 0.05, random), ruin(0.75), { at: [1.35, 0.42, 0.5], turn: [Math.PI / 2, 0, random() * 2], top: ruin(1) });
  } },
  arch: { name: "殘破拱門", group: "ruins", radius: 2.6, build(b, random) {
    for (const s of [-1, 1]) for (let j = 0; j < (s < 0 ? 4 : 3); j++) slab(b, random, [1 - j * 0.03, 0.86, 1.1], [s * 2, 0.2 + j * 0.86, 0], [0, (random() - 0.5) * 0.1, 0], 0.9 + random() * 0.2);
    // 拱石從左邊往右接，最後幾塊沒掉下來，被魔力托在半空
    for (let j = 0; j < 8; j++) {
      const a = Math.PI - (j + 0.5) * Math.PI / 8, loose = j > 4 ? j - 4 : 0;
      if (j === 7) continue;
      slab(b, random, [0.95, 0.72, 1], [Math.cos(a) * (2 + loose * 0.18), 3.3 + Math.sin(a) * 2 + loose * 0.3, loose * 0.14], [loose * 0.15, 0, a + loose * 0.22], 0.92 + random() * 0.18);
      if (loose) lit(b, new THREE.OctahedronGeometry(0.13), { at: [Math.cos(a + 0.2) * 2, 3.35 + Math.sin(a + 0.2) * 2 + loose * 0.2, loose * 0.1] });
    }
    slab(b, random, [0.9, 0.7, 1], [2.9, 0.2, 1.2], [0.3, 0.8, 0.2]);
  } },
  wall: { name: "斷牆", group: "ruins", radius: 2.4, build(b, random) {
    const tall = [5, 5, 4, 3, 2, 1].map((h) => Math.max(1, h - Math.floor(random() * 1.6)));
    if (random() < 0.5) tall.reverse();
    for (const [i, h] of tall.entries()) for (let j = 0; j < h; j++) {
      if (h > 3 && i % 3 === 1 && j === 2) { lit(b, box(0.5, 0.42, 0.2), { at: [-2 + i * 0.8, 1.48, 0] }, 0.8); continue; } // 窗洞裡還有一點魔光
      slab(b, random, [0.79, 0.6, 0.6], [-2 + i * 0.8 + (j % 2 ? 0.1 : 0), 0.08 + j * 0.6, 0], [0, (random() - 0.5) * 0.08, 0], 0.85 + random() * 0.3);
    }
    for (let j = 0; j < 3; j++) slab(b, random, [0.6, 0.5, 0.5], [random() * 3 - 1.5, 0.12, 0.8 + random() * 0.5], [random(), random() * 3, 0]);
  } },
  tower: { name: "塔樓殘骸", group: "ruins", radius: 3, build(b, random) {
    const n = 12, r = 2.1, from = random() * TAU;
    for (let j = 0; j < 11; j++) for (let i = 0; i < n; i++) {
      const a = (i + (j % 2) / 2) * TAU / n, left = 6.5 + 4.6 * Math.cos(a - from) - random() * 1.3; // 一側高、一側塌掉
      if (j > left) continue;
      const { at, turn } = round(a, r, 0.05 + j * 0.62);
      if (j % 4 === 3 && i % 4 === 0) { lit(b, box(0.3, 0.62, 0.3), { at, turn }); continue; }
      slab(b, random, [1.12, 0.62, 0.55], at, turn, 0.85 + random() * 0.3);
    }
    b.add(tube(r, r, 0.3, 12), ruin(0.55), { at: [0, 0.05, 0] });
    for (let j = 0; j < 5; j++) { const { at } = round(from + Math.PI + (random() - 0.5) * 1.6, 2.7 + random() * 0.8, 0.12); slab(b, random, [0.9, 0.6, 0.55], at, [random(), random() * 3, random()]); }
  } },
  stairs: { name: "斷階", group: "ruins", radius: 2, build(b, random) {
    for (let j = 0; j < 9; j++) {
      const loose = Math.max(0, j - 5), h = loose ? 0.34 : 0.4 + j * 0.42; // 最後幾階浮在空中，通往已經不在的樓層
      slab(b, random, [1.9, h, 0.62], [loose * 0.12 * (random() - 0.5), 0.42 * (j + 1) + loose * 0.18 - h / 2 - 0.2, 1.7 - j * 0.6 - loose * 0.1], [0, loose * (random() - 0.5) * 0.25, loose * (random() - 0.5) * 0.14], 0.9 + random() * 0.15);
      if (loose) lit(b, box(1.3, 0.05, 0.3), { at: [0, 0.42 * (j + 1) + loose * 0.18 - h - 0.27, 1.7 - j * 0.6 - loose * 0.1] });
    }
  } },
  statue: { name: "斷頭雕像", group: "ruins", radius: 1.4, build(b, random) {
    slab(b, random, [2, 0.9, 2], [0, 0.1, 0]);
    b.add(worn(tube(0.42, 0.85, 2.4, 9), 0.05, random), ruin(0.75), { at: [0, 1.75, 0], top: ruin(1.05) }); // 長袍
    b.add(worn(tube(0.62, 0.42, 1, 8), 0.04, random), ruin(0.9), { at: [0, 3.4, 0], scale: [1, 1, 0.7], top: ruin(1.1) });
    b.add(worn(tube(0.2, 0.24, 0.3, 7), 0.05, random), ruin(0.9), { at: [0, 3.98, 0], turn: [0, 0, 0.2] });
    b.add(tube(0.15, 0.2, 1.3, 6), ruin(0.9), { at: [0.72, 3.25, 0.42], turn: [1.1, 0, 0.35], top: ruin(1.05) });
    b.add(worn(tube(0.16, 0.2, 0.45, 6), 0.05, random), ruin(0.9), { at: [-0.68, 3.62, 0], turn: [0, 0, -0.7] }); // 斷臂
    shard(b, [0.95, 3.35, 1.05], 0.7, 0.13);
    b.add(worn(new THREE.IcosahedronGeometry(0.46, 1), 0.05, random), ruin(0.85), { at: [-1.1, 0.35, 1.2], scale: [0.85, 1.1, 0.9], turn: [0.6, random() * 3, 0.8], top: ruin(1.05) });
  } },
  pave: { name: "石板地", group: "ruins", radius: 2, flat: true, build(b, random) {
    b.add(tube(1.9, 1.7, 0.3, 7), rock(0.7), { at: [0, -0.1, 0] });
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) {
      if (Math.hypot(i, j) > 2.4 || random() < 0.16) continue;
      slab(b, random, [0.72, 0.2, 0.72], [i * 0.78, 0.12 + random() * 0.07, j * 0.78], [(random() - 0.5) * 0.1, (random() - 0.5) * 0.12, (random() - 0.5) * 0.1], 0.8 + random() * 0.35);
    }
    lit(b, box(3, 0.04, 0.07), { at: [0, 0.13, 0.39], turn: [0, 0.02, 0] }, 0.8);
    lit(b, box(0.07, 0.04, 2.6), { at: [-0.39, 0.13, 0] }, 0.8);
  } },
  // ---------- 魔法 ----------
  crystal: { name: "魔晶簇", group: "magic", radius: 1, build(b, random) {
    stone(b, random, [0, 0, 0], [1, 0.38, 0.9]);
    shard(b, [0, 0, 0], 2.3 + random() * 0.8, 0.3, [0.06, random(), -0.08]);
    for (let j = 0; j < 6; j++) {
      const a = j * TAU / 6 + random() * 0.6, lean = 0.35 + random() * 0.35;
      shard(b, [Math.sin(a) * 0.4, 0.05, Math.cos(a) * 0.4], 0.8 + random(), 0.13 + random() * 0.1, [Math.cos(a) * lean, 0, -Math.sin(a) * lean]);
    }
  } },
  rune: { name: "符文石碑", group: "magic", radius: 1, build(b, random) {
    const h = 2.7 + random() * 0.9, lean = (random() - 0.5) * 0.24, matrix = new THREE.Matrix4().makeRotationZ(lean);
    b.add(worn(tube(0.48, 0.68, h, 5), 0.05, random), rock(0.7), { at: [0, h / 2 - 0.3, 0], scale: [1, 1, 0.5], matrix, top: rock(1.2) });
    for (let j = 0; j < 3; j++) {
      const y = 0.65 + j * (h - 1.3) / 2.6;
      for (const s of [-1, 1]) glyph(b, random, [-Math.sin(lean) * y, y, s * 0.31], 0.5, [0, 0, lean], 0.12);
    }
    stone(b, random, [0.7, 0.05, 0.3], [0.4, 0.25, 0.35]);
    stone(b, random, [-0.6, 0.05, -0.2], [0.35, 0.3, 0.4]);
  } },
  portal: { name: "傳送殘環", group: "magic", radius: 2.4, build(b, random) {
    slab(b, random, [3, 0.6, 1.8], [0, 0.05, 0]);
    slab(b, random, [2.2, 0.3, 1.4], [0, 0.45, 0], [0, 0, 0], 1.1);
    const n = 16, gone = 2 + Math.floor(random() * 2);
    for (let j = 0; j < n; j++) {
      const a = (j + 0.5) * TAU / n - Math.PI / 2, away = j < n / 2 && j >= n / 2 - gone ? j - (n / 2 - gone) + 1 : 0; // 炸開的缺口，碎片還浮在旁邊
      const r = 2.1 + away * 0.42, at = [Math.cos(a) * r, 2.65 + Math.sin(a) * r, away * 0.2];
      slab(b, random, [0.55, 0.82, 0.75], at, [away * 0.3, 0, a + away * 0.25], 0.85 + random() * 0.3);
      if (!away) lit(b, box(0.1, 0.72, 0.4), { at: [Math.cos(a) * 1.8, 2.65 + Math.sin(a) * 1.8, 0], turn: [0, 0, a] });
    }
    for (let j = 0; j < 7; j++) { // 中間殘留的漩渦
      const a = j * 0.9 + random(), r = 0.25 + j * 0.19;
      lit(b, new THREE.OctahedronGeometry(0.2 - j * 0.013), { at: [Math.cos(a) * r, 2.65 + Math.sin(a) * r, 0], scale: [1.5, 0.5, 0.4], turn: [0, 0, a + 1.6] });
    }
  } },
  circle: { name: "魔法陣", group: "magic", radius: 2.2, flat: true, build(b, random) {
    b.add(tube(2.2, 2.05, 0.3, 24), ruin(0.5), { at: [0, -0.02, 0], top: ruin(0.62) });
    const flat = [Math.PI / 2, 0, 0], y = 0.15;
    for (const [r, w] of [[2, 0.05], [1.62, 0.035], [0.55, 0.035]]) ringOf(b, r, w, mana(1.1), { at: [0, y, 0], turn: flat, glow: true });
    for (let s = 0; s < 2; s++) for (let j = 0; j < 3; j++) { // 六芒星
      const a = j * TAU / 3 + s * Math.PI / 3, { at, turn } = round(a, 0.81, y);
      lit(b, box(2.8, 0.05, 0.06), { at, turn });
    }
    for (let j = 0; j < 12; j++) { const { at, turn } = round(j * TAU / 12, 1.81, y); if (random() < 0.85) lit(b, box(0.08 + random() * 0.18, 0.05, 0.2), { at, turn }); }
  } },
  lamp: { name: "魔導燈", group: "magic", radius: 0.7, build(b, random) {
    slab(b, random, [0.9, 0.5, 0.9], [0, 0.05, 0]);
    b.add(tube(0.09, 0.14, 2.6, 6), IRON, { at: [0, 1.5, 0], top: 0x76809a });
    for (let j = 0; j < 3; j++) { // 三根爪子托著一顆浮著的晶石
      const a = j * TAU / 3;
      b.add(box(0.07, 0.75, 0.07).rotateX(0.5), GOLDDARK, { ...round(a, 0.2, 3), top: GOLD });
      b.add(box(0.07, 0.4, 0.07).rotateX(-0.35), GOLD, round(a, 0.3, 3.45));
    }
    lit(b, new THREE.OctahedronGeometry(0.3), { at: [0, 3.5, 0], scale: [0.8, 1.35, 0.8] }, 1.2);
  } },
  orrery: { name: "觀星儀", group: "magic", radius: 1.6, build(b, random) {
    b.add(worn(tube(1, 1.3, 0.8, 8), 0.05, random), ruin(0.8), { at: [0, 0.1, 0], top: ruin(1.05) });
    b.add(tube(0.12, 0.25, 1, 8), GOLDDARK, { at: [0, 0.95, 0], top: GOLD });
    for (const [r, x, z] of [[1.35, 1.2, 0.3], [1.1, 0.3, 0.9], [0.85, 2, 0.5]]) ringOf(b, r, 0.055, GOLDDARK, { at: [0, 2.7, 0], turn: [x + random() * 0.4, 0, z], top: GOLD });
    lit(b, new THREE.IcosahedronGeometry(0.34, 1), { at: [0, 2.7, 0] }, 1.1); // 只剩下碎掉的星球
    for (let j = 0; j < 5; j++) { const a = random() * TAU; stone(b, random, [Math.sin(a) * 0.62, 2.7 + (random() - 0.5) * 0.7, Math.cos(a) * 0.62], 0.08 + random() * 0.08, 1.2); }
  } },
  altar: { name: "祭壇", group: "magic", radius: 2, build(b, random) {
    for (let j = 0; j < 3; j++) slab(b, random, [3.4 - j * 0.8, 0.45, 3.4 - j * 0.8], [0, 0.02 + j * 0.42, 0], [0, 0, 0], 0.85 + j * 0.1);
    slab(b, random, [1.2, 0.8, 0.9], [0, 1.45, 0], [0, 0, 0], 1.1);
    for (const s of [-1, 1]) glyph(b, random, [0, 1.47, s * 0.47], 0.5);
    for (const [n, x] of [-1.3, 1.3].entries()) for (const z of [-1.3, 1.3]) {
      const h = n && z > 0 ? 0.5 : 1.5;
      b.add(worn(box(0.32, h, 0.32), 0.03, random), ruin(0.8), { at: [x, 0.2 + h / 2, z], top: ruin(1.1) });
      if (h > 1) lit(b, new THREE.OctahedronGeometry(0.16), { at: [x, 2.05, z] });
    }
    lit(b, new THREE.IcosahedronGeometry(0.4, 0), { at: [0, 2.7, 0], turn: [random(), random(), 0] }, 1.1); // 星核的碎片
    ringOf(b, 0.62, 0.03, mana(1), { at: [0, 2.7, 0], turn: [1.3, 0.3, 0], glow: true });
  } },
  // ---------- 岩石 ----------
  spire: { name: "尖岩", group: "rocks", radius: 1.4, build(b, random) {
    const lean = random() * TAU;
    for (const [n, h] of [3.4 + random() * 1.8, 2 + random(), 1.2 + random() * 0.6].entries()) {
      const a = lean + n * 2.2, out = n ? 0.75 : 0;
      b.add(worn(new THREE.ConeGeometry(0.85 - n * 0.17, h, 6, 3), 0.13, random), rock(0.55), { at: [Math.sin(a) * out, h / 2 - 0.35, Math.cos(a) * out], turn: [0.16 * Math.cos(a), a, -0.16 * Math.sin(a)], top: rock(1.3) });
    }
  } },
  rubble: { name: "碎石堆", group: "rocks", radius: 1.1, build(b, random) {
    for (let j = 0; j < 7; j++) {
      const a = j * 2.4, r = j ? 0.35 + random() * 0.65 : 0, s = j ? 0.2 + random() * 0.25 : 0.6;
      stone(b, random, [Math.sin(a) * r, s * 0.35, Math.cos(a) * r], [s, s * 0.8, s * 1.1], 0.85 + random() * 0.3);
    }
  } },
  meteor: { name: "焦黑隕石", group: "rocks", radius: 1.7, build(b, random) {
    for (let j = 0; j < 9; j++) { const { at } = round(j * TAU / 9 + random() * 0.3, 1.35, 0); stone(b, random, at, [0.42, 0.22 + random() * 0.2, 0.36], 0.8); }
    lit(b, worn(new THREE.IcosahedronGeometry(0.86, 1), 0.02, random), { at: [0, 0.45, 0] }, 0.8); // 裂縫裡的餘熱
    const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position, v = new THREE.Vector3(), mid = new THREE.Vector3();
    for (let i = 0; i < p.count; i += 3) { // 每一片外殼往中間縮，露出縫隙
      mid.set(0, 0, 0);
      for (let k = 0; k < 3; k++) mid.add(v.fromBufferAttribute(p, i + k));
      mid.divideScalar(3);
      const much = 0.84 + random() * 0.08, out = 1 + random() * 0.09;
      for (let k = 0; k < 3; k++) { v.fromBufferAttribute(p, i + k).sub(mid).multiplyScalar(much).add(mid).multiplyScalar(out); p.setXYZ(i + k, v.x, v.y, v.z); }
    }
    b.add(g, 0x1d1a24, { at: [0, 0.45, 0], top: 0x4a4350 });
  } },
  deadtree: { name: "石化枯樹", group: "rocks", radius: 1.4, build(b, random) {
    const limb = (from, dir, long, wide, deep) => {
      const to = from.clone().addScaledVector(dir, long), g = tube(wide * 0.6, wide, long * 1.06, 6);
      const spin = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir));
      b.add(g, WOOD, { at: from.clone().add(to).multiplyScalar(0.5).toArray(), turn: [spin.x, spin.y, spin.z], top: WOODLIGHT });
      if (deep) for (let j = 0, a = random() * TAU; j < 2 + (deep > 1); j++, a += 2 + random() * 0.6) {
        const next = dir.clone().add(new THREE.Vector3(Math.sin(a), 0.15, Math.cos(a)).multiplyScalar(0.75)).normalize();
        limb(to, next, long * (0.62 + random() * 0.2), wide * 0.58, deep - 1);
      } else if (random() < 0.3) lit(b, new THREE.OctahedronGeometry(0.1), { at: to.toArray() });
    };
    limb(new THREE.Vector3(0, -0.3, 0), new THREE.Vector3((random() - 0.5) * 0.4, 1, (random() - 0.5) * 0.4).normalize(), 1.9 + random() * 0.5, 0.36, 3);
    for (let j = 0; j < 4; j++) { const a = j * TAU / 4 + random(); b.add(tube(0.07, 0.17, 1.1, 5).rotateX(1.25), WOOD, { ...round(a, 0.5, 0.08) }); }
  } },
  // ---------- 漂浮 ----------
  driftrock: { name: "浮石", group: "drift", radius: 1.2, lift: 2, build(b, random) {
    b.add(worn(new THREE.ConeGeometry(0.95, 1.6, 7, 2).rotateX(Math.PI), 0.14, random), rock(0.5), { at: [0, -0.55, 0], top: rock(0.95) });
    stone(b, random, [0, 0.25, 0], [1, 0.42, 0.95], 1.05);
    for (let j = 0; j < 4; j++) { const { at } = round(random() * TAU, 1.3 + random() * 0.4, random() * -1.2); stone(b, random, at, 0.1 + random() * 0.16); }
  } },
  driftruin: { name: "漂浮斷垣", group: "drift", radius: 1.7, lift: 2.5, build(b, random) {
    const matrix = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler((random() - 0.5) * 0.7, random() * 3, (random() - 0.5) * 0.9));
    if (random() < 0.5) for (let j = 0; j < 3; j++) b.add(worn(tube(0.55, 0.58, 1, 10), 0.07, random), ruin(0.8), { at: [j * 0.06, -1.1 + j * 1.12, 0], turn: [0, random() * 3, j * 0.06], top: ruin(1.05), matrix });
    else for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) if (random() < 0.8) b.add(worn(box(0.78, 0.58, 0.6), 0.05, random), ruin(0.75), { at: [-1.2 + i * 0.8, -0.6 + j * 0.6, 0], turn: [0, (random() - 0.5) * 0.1, 0], top: ruin(1.05), matrix });
    for (let j = 0; j < 4; j++) { const { at } = round(random() * TAU, 1.6, (random() - 0.5) * 1.8); slab(b, random, [0.3, 0.26, 0.28], at, [random() * 3, random() * 3, 0]); }
  } },
  driftcrystal: { name: "漂浮魔晶", group: "drift", radius: 0.9, lift: 2.5, build(b, random) {
    b.add(new THREE.OctahedronGeometry(1), mana(0.6), { scale: [0.42, 1.25 + random() * 0.4, 0.42], turn: [0.15, random(), 0.2], top: mana(1.5), glow: true });
    for (let j = 0; j < 5; j++) { const { at } = round(j * TAU / 5 + random(), 0.75, (random() - 0.5) * 1.5); lit(b, new THREE.OctahedronGeometry(1), { at, scale: [0.08, 0.22 + random() * 0.14, 0.08], turn: [random(), 0, random()] }); }
  } },
  driftrune: { name: "浮空符文", group: "drift", radius: 1.2, lift: 2.5, build(b, random) {
    ringOf(b, 1.1, 0.04, mana(1), { glow: true });
    ringOf(b, 0.86, 0.025, mana(0.8), { glow: true });
    glyph(b, random, [0, 0, 0], 1);
    for (let j = 0; j < 6; j++) { const a = j * TAU / 6; lit(b, new THREE.OctahedronGeometry(0.09), { at: [Math.cos(a) * 1.3, Math.sin(a) * 1.3, 0] }); }
  } },
  chain: { name: "斷裂封印鏈", group: "drift", radius: 2, lift: 2, build(b, random) {
    const bend = 0.5 + random() * 0.6, n = 9;
    for (let j = 0; j < n; j++) {
      const t = (j - (n - 1) / 2) / n, at = [t * 5.2, -bend * Math.cos(t * 4) + t * 1.5, Math.sin(t * 5) * 0.4], snapped = j === 5;
      b.add(new THREE.TorusGeometry(0.36, 0.1, 5, 10, snapped ? 4.4 : TAU).scale(1.15, 0.75, 1), IRON, { at, turn: [j % 2 ? Math.PI / 2 : 0, 0, bend * Math.sin(t * 4) * 0.8 + 0.25], top: 0x7d88a4 });
      if (snapped) lit(b, new THREE.OctahedronGeometry(0.2), { at });
    }
  } },
};
