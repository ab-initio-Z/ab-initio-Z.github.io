// 北歐維京：直立木板、交叉的龍頭山牆、一層層陡屋頂，雕刻順著構件纏繞。
import * as THREE from "three";
const TAU = Math.PI * 2;
const along = (length, each, draw) => { const n = Math.max(1, Math.round(length / each)); for (let i = 0; i < n; i++) draw((i + 0.5) * length / n - length / 2, i, length / n); };
// 往前上方探出去的龍頭。原點在脖子根部，朝 +x
function dragon(k, s, role = "trim", o = {}) {
  k.in({ ...o, scale: s }, () => {
    k.pipe([[-0.5, -0.5, 0], [-0.08, 0.05, 0], [0.12, 0.55, 0], [0.42, 0.86, 0]], 0.15, role, { sides: 6, n: 8, taper: 0.8 });
    k.slab([[0.2, 0.62], [0.72, 0.64], [1.14, 0.74], [1.2, 0.86], [0.86, 0.95], [0.6, 1.16], [0.34, 1.1]], 0.26, role, { bevel: 0.03 });
    k.slab([[0.5, 0.56], [1.0, 0.5], [1.08, 0.58], [0.62, 0.66]], 0.18, role, { bevel: 0, shade: 0.8 });
    k.pipe([[0.42, 1.05, 0], [0.2, 1.34, 0], [-0.06, 1.34, 0], [-0.1, 1.16, 0]], 0.06, "accent", { sides: 4, n: 7, taper: 0.4 });
    for (const z of [-0.14, 0.14]) k.box(0.09, 0.09, 0.03, "glow", { at: [0.68, 0.88, z], bevel: 0 });
  });
}
// 兩條交錯的波浪帶
function weave(k, length, amp, at, role = "trim", other = "accent") {
  const n = Math.max(4, Math.round(length / 0.42)), path = (s) => Array.from({ length: n + 1 }, (_, i) => [i / n * length - length / 2, Math.sin(i * Math.PI / 2 + Math.PI / 4) * amp * s, Math.cos(i * Math.PI / 2) * 0.015 * s]);
  k.in(at, () => { k.pipe(path(1), 0.045, role, { sides: 4, n: n * 2 }); k.pipe(path(-1), 0.045, other, { sides: 4, n: n * 2 }); });
}
// 一片片直立的木板，中間可以留開口
function staves(k, skip = 0) {
  along(3.6, 0.45, (x, i, w) => { if (Math.abs(x) >= skip) k.box(w - 0.02, 3.3, 0.14, "main", { at: [x, 0.32, i % 2 ? 0.2 : 0.235], surf: "wood", shade: i % 3 ? 1 : 0.88, bevel: 0.02 }); });
}
const sills = (k) => { k.box(4, 0.34, 0.6, "second", { at: [0, 0, 0.05] }); k.box(4, 0.4, 0.62, "second", { at: [0, 3.6, 0.06] }); weave(k, 3.9, 0.1, { at: [0, 3.8, 0.4] }); };
const posts = (k) => k.mirror(() => { k.tube(0.17, 0.2, 3.28, "trim", { at: [1.8, 0.33, 0.26], n: 8, bevel: 0 }); for (const y of [0.55, 3.2]) k.tube(0.225, 0.225, 0.12, "accent", { at: [1.8, y, 0.26], n: 8 }); });
// 帶龍頭的山牆：兩片封簷板交叉伸出去
function barge(k, half, h, z, t, s) {
  const over = 0.42 * s, a = Math.atan2(h, half);
  for (const m of [1, -1]) {
    k.beam([m * half, 0, z], [-m * over * Math.cos(a), h + over * Math.sin(a), z + m * t * 0.24], t, "trim", { d: t * 0.4 });
    k.in({ at: [-m * over * Math.cos(a), h + over * Math.sin(a), z + m * t * 0.24], scale: [-m, 1, 1] }, () => dragon(k, s * 0.62, "trim", { at: [0.05, 0.12, 0], turn: [0, 0, 0.35] }));
  }
}
// 四面陡坡加前後兩面小山牆
function tier(k, w, h, y, top, gable) {
  k.hip(w, h, w, "roof", { at: [0, y, 0], flat: top / w }); k.box(w + 0.08, 0.12, w + 0.08, "second", { at: [0, y - 0.1, 0] });
  for (let i = 0; i < 4; i++) k.in({ at: [0, y, 0], turn: [0, i * TAU / 4, 0] }, () => { const z = w / 2 - 0.16; k.gable(gable, gable * 0.95, 0.9, "main", { at: [0, 0, z - 0.3], surf: "wood" }); for (const m of [1, -1]) k.beam([m * (gable / 2 + 0.12), -0.02, z + 0.2], [0, gable * 0.95 + 0.14, z + 0.2], 0.13, "trim", { d: 0.1, bevel: 0 }); });
}
// 船身：t 從 -1（船尾）到 1（船頭）。回傳某一條船板邊緣的位置，j 是 0 到 1（龍骨到船舷）
const hull = (t, j) => { const e = Math.abs(t), half = 1.55 * Math.pow(Math.max(0, 1 - Math.pow(e, 2.6)), 0.7), keel = 0.75 + 2.1 * Math.pow(e, 5), rail = 2.05 + 2.4 * Math.pow(e, 4.2); return [t * 5.3, keel + (rail - keel) * Math.pow(j, 1.35), half * Math.sin(j * Math.PI / 2 * 0.98)]; };
function strakes(k, rows = 5, n = 16) {
  for (const s of [1, -1]) for (let r = 0; r < rows; r++) {
    const out = [], quad = (a, b, c, d) => { const f = s > 0 ? [a, b, c, a, c, d] : [a, c, b, a, d, c]; for (const p of f) out.push(...p); };
    const at = (i, j, push) => { const [x, y, z] = hull(-1 + 2 * i / n, j); return [x, y, s * (z + push)]; };
    for (let i = 0; i < n; i++) {
      const lo = r / rows, hi = (r + 1) / rows + 0.02;
      quad(at(i, lo, 0.09), at(i + 1, lo, 0.09), at(i + 1, hi, 0.03), at(i, hi, 0.03)); // 外側，一片搭一片
      quad(at(i, lo, 0.0), at(i + 1, lo, 0.0), at(i + 1, lo, 0.09), at(i, lo, 0.09)); // 下緣的厚度
      quad(at(i + 1, lo, -0.05), at(i, lo, -0.05), at(i, hi, -0.05), at(i + 1, hi, -0.05)); // 內側
    }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(out, 3));
    k.add(g, r % 2 ? "main" : "trim", { surf: "wood", shade: r % 2 ? 1.05 : 0.86 });
  }
}
function shield(k, r, role, at) { k.in(at, () => { k.tube(r, r, 0.07, role, { turn: [Math.PI / 2, 0, 0], n: 10, bevel: 0 }); k.box(r * 1.7, r * 0.3, 0.03, "cloth", { at: [0, 0, 0.08], mid: true, bevel: 0 }); k.tube(r * 0.18, r * 0.3, 0.1, "metal", { at: [0, 0, 0.07], turn: [Math.PI / 2, 0, 0], n: 6 }); }); }

function ship(k) {
  for (const x of [-2.9, 0, 2.9]) { k.tube(0.22, 0.22, 4.4, "second", { at: [x, 0.22, 2.2], turn: [-Math.PI / 2, 0, 0], n: 7, shade: 1.8 }); for (const z of [-1.35, 1.35]) k.beam([x, 0.2, z * 1.35], [x, 1.35, z * 0.72], 0.2, "wood"); } // 船架
  strakes(k); k.pipe([-1, -0.8, -0.5, 0, 0.5, 0.8, 1].map((t) => { const [x, y] = hull(t, 0); return [x, y - 0.02, 0]; }), 0.13, "second", { sides: 6, n: 20, shade: 1.5 });
  for (const s of [1, -1]) k.pipe(Array.from({ length: 11 }, (_, i) => { const [x, y, z] = hull(-0.98 + i * 0.196, 1); return [x, y + 0.03, s * (z + 0.03)]; }), 0.075, "accent", { sides: 5, n: 28 });
  k.box(7.4, 0.1, 2.2, "wood", { at: [0, 1.35, 0], surf: "plank" }); for (const x of [-2.6, -1.3, 1.3, 2.6]) k.box(0.3, 0.1, 2.5, "trim", { at: [x, 1.72, 0], bevel: 0 });
  const [px, py] = hull(1, 1); // 船頭的龍、船尾的捲
  k.pipe([[px - 0.35, 2.4, 0], [px + 0.2, py - 0.3, 0], [px + 0.35, py + 0.7, 0], [px + 0.2, py + 1.3, 0]], 0.17, "trim", { sides: 6, n: 12, taper: 0.85 }); dragon(k, 1.15, "trim", { at: [px - 0.02, py + 0.75, 0] });
  k.pipe([[-px + 0.35, 2.4, 0], [-px - 0.2, py - 0.3, 0], [-px - 0.4, py + 0.8, 0], [-px - 0.1, py + 1.7, 0], [-px + 0.5, py + 1.8, 0], [-px + 0.62, py + 1.3, 0], [-px + 0.28, py + 1.12, 0]], 0.17, "trim", { sides: 6, n: 22, taper: 0.4 });
  k.tube(0.11, 0.16, 8.4, "trim", { at: [0, 1.4, 0], n: 8 }); k.beam([0, 8.7, -3.1], [0, 8.7, 3.1], 0.17, "wood");
  // 鼓起來的條紋帆
  for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) { const z = -2.6 + (i + 0.5) * 0.65, bulge = (v) => 0.28 + 1.0 * Math.sin(v * Math.PI) * (1 - Math.pow((z) / 3.6, 2)), a = j / 4, b = (j + 1) / 4; k.beam([bulge(a), 8.6 - a * 4.6, z], [bulge(b), 8.6 - b * 4.6, z], 0.05, i % 2 ? "cloth" : "accent", { d: 0.66, bevel: 0 }); }
  for (const [x, z] of [[-4.2, 0], [4.4, 0]]) k.beam([0, 9.6, 0], [x, 2.9, z], 0.035, "wood", { bevel: 0 });
  for (const s of [1, -1]) for (let i = 0; i < 7; i++) { const t = -0.6 + i * 0.2, [x, y, z] = hull(t, 1); shield(k, 0.4, ["accent", "second", "trim"][i % 3], { at: [x, y - 0.12, s * (z + 0.14)], turn: [0, s > 0 ? 0 : Math.PI, 0] }); if (i % 2) k.beam([x + 0.3, y - 0.2, s * z], [x - 0.5, 0.35, s * (z + 2.3)], 0.07, "wood", { bevel: 0 }); }
}

export default {
  names: { base: "船形石圍木台", wall: "直立木板雕帶牆", window: "蛇紋小圓窗", door: "纏獸雕花門", arcade: "彎撐木拱廊", column: "盤蛇圓木柱", roof: "交叉龍頭長屋頂", crown: "三層木板塔", ornament: "纏獸圓盾", landmark: "龍首長船", prop1: "蛇帶盧恩石", prop2: "火塘吊鍋" },
  base(k, { w, d, h, plain }) {
    k.box(w + 0.1, h * 0.8, d + 0.1, "second", { surf: "rubble", shade: 2.1, top: 2.6 });
    k.box(w + 0.34, h * 0.2, d + 0.34, "main", { at: [0, h * 0.8, 0], bevel: 0.03 });
    for (const [length, far, turn] of [[w, d, 0], [w, d, Math.PI], [d, w, Math.PI / 2], [d, w, -Math.PI / 2]]) k.in({ turn: [0, turn, 0] }, () => {
      along(length, Math.max(1.05, length / 14), (x, i) => { if (!plain && turn === 0 && Math.abs(x) < 1.9) return; k.tube(0.2, 0.32, h * (0.5 + 0.14 * (i % 3)), "second", { at: [x, 0, far / 2 + 0.03], n: 5, turn: [0, (i % 3) * 0.2, 0], surf: "rock", shade: 2.2, top: 3, scale: [1.4, 1, 0.75] }); });
      along(length, Math.max(1.9, length / 9), (x) => k.box(0.2, 0.2, 0.34, "trim", { at: [x, h * 0.66, far / 2 + 0.12], bevel: 0 }));
    });
    if (plain) return;
    k.steps(2.8, h, 2, "main", { at: [0, 0, d / 2] });
    k.mirror(() => { k.slab([[0.02, 0], [1.96, 0], [1.96, 0.12], [0.02, h - 0.02]], 0.2, "trim", { at: [1.52, 0, d / 2], turn: [0, -Math.PI / 2, 0] }); });
  },
  wall(k) { k.box(4, 4, 0.36, "second", { at: [0, 0, -0.06] }); staves(k); sills(k); posts(k); },
  window(k) {
    const o = { y: 1.15, w: 1.3, h: 1.7, shape: "round" };
    k.wall(4, 4, 0.36, "second", { openings: [o], at: [0, 0, -0.06] }); staves(k, 1.1); k.wall(1.86, 3.3, 0.14, "main", { openings: [{ y: 0.83, w: 1.3, h: 1.7, shape: "round" }], at: [0, 0.32, 0.22], surf: "plank" });
    sills(k); posts(k); k.pane(o, 0.08, "glow", { at: [0, 0, -0.14], shade: 0.62, top: 0.95 });
    k.frame(o, 0.2, 0.24, "trim", { at: [0, 0, 0.32] });
    k.box(0.1, 1.7, 0.1, "second", { at: [0, 1.15, 0.05], bevel: 0 }); k.box(1.3, 0.1, 0.1, "second", { at: [0, 1.85, 0.05], bevel: 0 });
    k.box(1.9, 0.18, 0.42, "trim", { at: [0, 0.86, 0.3] });
    k.mirror(() => { k.pipe([[0.78, 1.0, 0.48], [0.9, 1.4, 0.5], [0.72, 1.8, 0.48], [0.86, 2.25, 0.5], [0.62, 2.72, 0.48], [0.2, 2.96, 0.48]], 0.055, "accent", { sides: 4, n: 14 }); k.spiral(0.17, 1.3, 0.05, "accent", { at: [0.17, 3.05, 0.47], hand: -1 }); });
  },
  door(k) {
    const o = { w: 1.7, h: 2.7, shape: "round" };
    k.wall(4, 4, 0.36, "second", { openings: [o], at: [0, 0, -0.06] }); staves(k, 1.3); sills(k); posts(k);
    k.pane(o, 0.12, "wood", { at: [0, 0, -0.06], surf: "wood", shade: 1.1 }); for (const x of [-0.42, 0, 0.42]) k.box(0.05, 2.3, 0.05, "second", { at: [x, 0, 0.01], bevel: 0 });
    for (const y of [0.6, 1.75]) { k.box(1.45, 0.12, 0.05, "metal", { at: [0, y, 0.03], bevel: 0 }); k.mirror(() => k.spiral(0.2, 1.1, 0.03, "metal", { at: [0.45, y + 0.26, 0.05] })); }
    k.ring(0.13, 0.03, "metal", { at: [0.3, 1.32, 0.06], n: 8, sides: 4 });
    k.frame(o, 0.36, 0.34, "trim", { at: [0, 0, 0.3] }); k.box(1.9, 0.14, 0.7, "second", { at: [0, 0, 0.55], surf: "rock", shade: 2.4 });
    // 門框上兩條互相纏繞的長獸，頭在拱頂交會
    k.mirror(() => {
      const p = [[1.02, 0.1, 0.5], [0.92, 0.5, 0.54], [1.16, 0.9, 0.5], [0.92, 1.3, 0.55], [1.16, 1.7, 0.5], [0.94, 2.1, 0.55], [0.86, 2.5, 0.52], [0.5, 2.84, 0.55], [0.06, 2.98, 0.6]], q = p.map(([x, y, z], i) => [i < 6 ? 2.08 - x : x + 0.12, y, z - 0.02]);
      k.pipe(p, 0.075, "accent", { sides: 5, n: 24, taper: 0.9 }); k.pipe(q, 0.06, "main", { sides: 4, n: 20, taper: 0.7 });
      dragon(k, 0.62, "accent", { at: [0.34, 2.86, 0.6], turn: [0, 0, 0.2] });
    });
  },
  arcade(k) {
    k.box(4, 0.4, 0.62, "second", { at: [0, 3.6, 0] }); for (const z of [-0.36, 0.36]) weave(k, 3.9, 0.1, { at: [0, 3.8, z] });
    k.box(4, 0.22, 0.4, "trim", { at: [0, 3.36, 0] });
    k.mirror(() => {
      k.tube(0.2, 0.25, 3.4, "trim", { at: [1.72, 0, 0], n: 8 }); k.tube(0.3, 0.33, 0.3, "second", { at: [1.72, 0, 0], n: 8, surf: "rock", shade: 2.2 }); for (const y of [0.9, 2.2]) k.tube(0.265, 0.265, 0.11, "accent", { at: [1.72, y, 0], n: 8 });
      const arc = (R, back) => Array.from({ length: 7 }, (_, i) => { const a = (back ? 6 - i : i) * Math.PI / 12; return [1.62 - R + Math.cos(a) * R, 1.75 + Math.sin(a) * R * 1.05]; });
      k.slab([...arc(1.55), ...arc(1.32, true).map(([x, y]) => [x - 0.02, y])], 0.26, "main", { surf: "wood" }); // 彎曲的斜撐
      for (const z of [-0.2, 0.2]) k.beam([1.72, 2.35, z], [0.75, 3.42, z], 0.09, "second", { bevel: 0, shade: 1.6 });
    });
    for (const z of [-0.26, 0.26]) shield(k, 0.34, "accent", { at: [0, 3.36, z], turn: [0, z > 0 ? 0 : Math.PI, 0] });
  },
  column(k) {
    k.tube(0.5, 0.56, 0.36, "second", { n: 7, surf: "rock", shade: 2, top: 2.6 }); k.tube(0.31, 0.37, 3, "trim", { at: [0, 0.34, 0], n: 10 });
    const coil = (from, r) => Array.from({ length: 17 }, (_, i) => { const a = from + i * 0.75; return [Math.cos(a) * (r - i * 0.003), 0.6 + i * 0.15, Math.sin(a) * (r - i * 0.003)]; });
    k.pipe(coil(0, 0.37), 0.075, "accent", { sides: 5, n: 48 }); k.pipe(coil(Math.PI, 0.37), 0.05, "main", { sides: 4, n: 48, shade: 1.25 });
    k.tube(0.42, 0.34, 0.2, "second", { at: [0, 3.2, 0], n: 10 });
    k.around(4, 0.3, () => { k.slab([[-0.22, 0], [0.22, 0], [0.3, 0.32], [0.16, 0.42], [0, 0.34], [-0.16, 0.42], [-0.3, 0.32]], 0.26, "trim", { at: [0, 3.36, 0.08] }); k.mirror(() => k.box(0.08, 0.08, 0.04, "glow", { at: [0.11, 3.56, 0.22], bevel: 0 })); }); // 四面獸臉
    k.box(1.06, 0.24, 1.06, "second", { at: [0, 3.76, 0] });
  },
  roof(k, { w, d }) {
    const half = w / 2 + 0.9, low = Math.min(w * 0.22, 1.9), H = Math.min(w * 0.82, 8.4), step = w * 0.36;
    // 下層比較緩，上層陡，中間露出一小段木板
    for (const s of [1, -1]) { k.slab([[s * half, -0.36], [s * step, low + 0.1], [s * step, low - 0.16], [s * (half - 0.12), -0.56]], d + 1.2, "roof", { bevel: 0 }); }
    k.slab([[-w / 2 - 0.05, 0], [w / 2 + 0.05, 0], [step + 0.02, low], [step + 0.02, low + 0.42], [-step - 0.02, low + 0.42], [-step - 0.02, low]], d + 0.1, "main", { bevel: 0, surf: "wood" });
    k.in({ at: [0, low + 0.36, 0] }, () => {
      const g = H - low; k.gable(step * 2 + 1.1, g, d + 1.4, "roof"); for (const z of [1, -1]) k.gable(step * 2 + 0.3, g * 0.78, 0.1, "main", { at: [0, 0.02, z * (d / 2 + 0.72)], surf: "wood" });
      for (const z of [d / 2 + 0.82, -d / 2 - 0.82]) { barge(k, step + 0.62, g + 0.1, z, 0.26, Math.min(1.5, 0.55 + w * 0.09)); k.box(step * 1.5, 0.16, 0.12, "accent", { at: [0, g * 0.2, z], bevel: 0 }); k.tube(w * 0.045, w * 0.045, 0.12, "dark", { at: [0, g * 0.42, z - 0.06], turn: [Math.PI / 2, 0, 0], n: 10 }); }
      along(d + 1.2, Math.max(0.85, d / 16), (z) => k.slab([[-0.09, 0], [0.09, 0], [0.13, 0.26], [0, 0.44], [-0.13, 0.26]], 0.12, "trim", { at: [0, g - 0.06, z], turn: [0, Math.PI / 2, 0], bevel: 0 }));
      k.box(0.2, 0.18, d + 1.3, "second", { at: [0, g - 0.12, 0] });
    });
    for (const z of [d / 2 + 0.64, -d / 2 - 0.64]) k.mirror(() => k.beam([half, -0.42, z], [step, low + 0.06, z], 0.2, "trim", { d: 0.12, bevel: 0 }));
  },
  crown(k) {
    k.box(4.3, 0.3, 4.3, "second"); tier(k, 5.02, 1.9, 0.32, 2.7, 1.7);
    k.box(2.66, 1.3, 2.66, "main", { at: [0, 2.1, 0], surf: "wood" }); for (const x of [-1.33, 1.33]) for (const z of [-1.33, 1.33]) k.tube(0.13, 0.13, 1.3, "trim", { at: [x, 2.1, z], n: 6 });
    k.in({ at: [0, 2.2, 0] }, () => { for (let i = 0; i < 4; i++) k.in({ turn: [0, i * TAU / 4, 0] }, () => { for (const x of [-0.7, 0, 0.7]) k.tube(0.17, 0.17, 0.06, i % 2 ? "dark" : "glow", { at: [x, 0.55, 1.32], turn: [Math.PI / 2, 0, 0], n: 8 }); }); });
    tier(k, 3.7, 1.7, 3.45, 1.7, 1.25); k.box(1.66, 1.1, 1.66, "main", { at: [0, 5.0, 0], surf: "wood" }); k.box(1.74, 0.14, 1.74, "accent", { at: [0, 5.45, 0], bevel: 0 });
    k.hip(2.5, 4.2, 2.5, "roof", { at: [0, 6.08, 0] }); k.box(2.56, 0.12, 2.56, "second", { at: [0, 5.98, 0] });
    for (const [y, r, s] of [[2.0, 1.32, 1.05], [4.95, 0.86, 0.8]]) for (let i = 0; i < 4; i++) k.in({ at: [0, y, 0], turn: [0, Math.PI / 4 + i * TAU / 4, 0] }, () => dragon(k, s, "trim", { at: [r * 1.34, 0.05, 0] }));
    k.tube(0.05, 0.09, 1.5, "metal", { at: [0, 9.9, 0], n: 6 }); k.slab([[0, 0], [0.75, 0.1], [0.62, 0.4], [0, 0.46]], 0.05, "accent", { at: [0.04, 10.7, 0], bevel: 0 }); k.ball(0.12, "metal", { at: [0, 11.3, 0], n: 6 });
  },
  ornament(k) {
    k.tube(1.0, 1.0, 0.12, "main", { turn: [Math.PI / 2, 0, 0], n: 20, surf: "plank" }); k.ring(0.99, 0.08, "metal", { at: [0, 0, 0.11], square: true, d: 0.2, n: 20, bevel: 0 });
    for (let i = 0; i < 10; i++) k.tube(0.045, 0.045, 0.05, "trim", { at: [Math.cos(i * TAU / 10) * 0.99, Math.sin(i * TAU / 10) * 0.99, 0.2], turn: [Math.PI / 2, 0, 0], n: 5 });
    for (let i = 0; i < 3; i++) k.in({ turn: [0, 0, i * TAU / 3] }, () => { // 三隻首尾相接的長獸
      k.pipe([[0.2, 0.06, 0.18], [0.5, 0.0, 0.2], [0.74, 0.26, 0.16], [0.6, 0.6, 0.2], [0.24, 0.72, 0.16], [0.02, 0.5, 0.21], [0.14, 0.28, 0.17]], 0.07, "accent", { sides: 5, n: 22, taper: 0.55 });
      k.slab([[-0.02, -0.12], [0.2, -0.1], [0.36, 0.04], [0.2, 0.14], [0.0, 0.12]], 0.1, "accent", { at: [0.02, 0.2, 0.2], turn: [0, 0, 1.9], bevel: 0 });
    });
    k.tube(0.13, 0.26, 0.24, "metal", { at: [0, 0, 0.1], turn: [Math.PI / 2, 0, 0], n: 10 });
  },
  landmark(k) { k.in({ at: [-0.42, 0, 0] }, () => ship(k)); },
  prop1(k) {
    const stone = [[-0.85, 0], [0.8, 0], [0.92, 1.3], [0.78, 2.5], [0.3, 3.15], [-0.35, 3.05], [-0.82, 2.35], [-0.95, 1.2]];
    k.tube(1.05, 1.3, 0.22, "plant", { n: 9, rough: 0.05 }); k.slab(stone, 0.46, "metal", { at: [0, 0.12, 0], surf: "rock", shade: 1.5, top: 1.9, bevel: 0.08 });
    const band = [[-0.52, 0.55], [-0.62, 1.3], [-0.52, 2.2], [-0.1, 2.72], [0.4, 2.5], [0.6, 1.8], [0.55, 1.0], [0.2, 0.6], [-0.12, 0.9], [-0.05, 1.5], [0.15, 1.9]];
    k.pipe(band.map(([x, y]) => [x, y + 0.12, 0.25]), 0.075, "accent", { sides: 4, n: 34, taper: 0.7 }); k.slab([[-0.16, -0.06], [0.1, -0.12], [0.24, 0.02], [0.1, 0.14], [-0.14, 0.1]], 0.1, "accent", { at: [0.2, 2.1, 0.27], turn: [0, 0, 1.1], bevel: 0 });
    for (let i = 0; i < 5; i++) { const y = 1.0 + i * 0.3; k.box(0.045, 0.2, 0.04, "second", { at: [-0.32, y, 0.24], bevel: 0 }); k.box(0.16, 0.04, 0.04, "second", { at: [-0.26, y + (i % 2 ? 0.13 : 0.06), 0.24], turn: [0, 0, i % 2 ? 0.6 : -0.6], bevel: 0 }); }
  },
  prop2(k) {
    k.around(9, 0.82, (i) => k.tube(0.17, 0.24, 0.26 + (i % 3) * 0.05, "metal", { n: 5, turn: [0, i, 0], surf: "rock", shade: 1.5, top: 2 })); k.tube(0.75, 0.75, 0.08, "dark", { n: 9 });
    for (let i = 0; i < 4; i++) k.beam([Math.cos(i * 1.57 + 0.4) * 0.55, 0.12, Math.sin(i * 1.57 + 0.4) * 0.55], [0, 0.42, 0], 0.13, "wood", { bevel: 0 }); k.flame(0.75, { at: [0, 0.18, 0] }); k.flame(0.45, { at: [0.25, 0.15, 0.15] }); k.flame(0.4, { at: [-0.22, 0.15, 0.1] });
    for (let i = 0; i < 3; i++) { const a = i * TAU / 3 + 0.5; k.beam([Math.cos(a) * 1.3, 0, Math.sin(a) * 1.3], [-Math.cos(a) * 0.12, 2.9, -Math.sin(a) * 0.12], 0.1, "trim", { bevel: 0 }); }
    k.box(0.03, 1.1, 0.03, "metal", { at: [0, 1.55, 0], bevel: 0 }); k.lathe([[0.02, 0], [0.36, 0.08], [0.44, 0.32], [0.34, 0.54], [0.4, 0.62]], "metal", { at: [0, 1.0, 0], n: 10 }); k.tube(0.33, 0.33, 0.04, "accent", { at: [0, 1.53, 0], n: 10 });
  },
};
