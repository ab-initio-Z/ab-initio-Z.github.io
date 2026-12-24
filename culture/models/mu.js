// 姆大陸：黑火山岩、六角玄武岩柱、赭黃石帶、巨浪紋，裂縫裡透出岩漿的橘光。
const TAU = Math.PI * 2;
const FRONT = [Math.PI / 2, 0, 0];
const along = (length, each, draw) => { const n = Math.max(1, Math.round(length / each)); for (let i = 0; i < n; i++) draw((i + 0.5) * length / n - length / 2, i, length / n); };
// 一道往右捲的浪，寬和高約 1，底在 y = 0
const WAVE = [[-0.5, 0], [0.5, 0], [0.36, 0.1], [0.3, 0.24], [0.34, 0.4], [0.46, 0.52], [0.6, 0.54], [0.66, 0.46], [0.62, 0.38], [0.74, 0.42], [0.76, 0.58], [0.64, 0.72], [0.42, 0.78], [0.18, 0.7], [0.0, 0.5], [-0.14, 0.26], [-0.3, 0.1]];
const wave = (k, x, y, z, s, role = "accent", d = 0.07) => k.slab(WAVE.map(([a, b]) => [a * s, b * s]), d, role, { at: [x, y, z], bevel: 0 });
// 海浪帶：上下各一道線，中間一排浪
function sea(k, y, length = 4, z = 0.26, h = 0.42, each = 0.5) {
  k.box(length, h, 0.12, "second", { at: [0, y, z], bevel: 0, shade: 0.92 }); k.box(length, 0.07, 0.18, "second", { at: [0, y - 0.05, z], bevel: 0 }); k.box(length, 0.07, 0.18, "second", { at: [0, y + h, z], bevel: 0 });
  along(length, each, (x, i, s) => wave(k, x - s * 0.12, y + 0.05, z + 0.08, s * 0.8 > h ? h : s * 0.8, "accent", 0.06));
}
// 一排六角玄武岩柱，高低不齊
function basalt(k, from, to, y, h, z = 0, jag = 0.0) {
  const n = Math.round((to - from) / 0.5), s = (to - from) / n;
  for (let i = 0; i < n; i++) k.tube(s / 1.74, s / 1.72, h - (i % 3) * jag, "main", { at: [from + (i + 0.5) * s, y, z + (i % 2) * 0.035], n: 6, shade: 0.8 + (i % 3) * 0.14, top: 1 + (i % 2) * 0.2 });
}
// 發光的裂縫：一條折線
const crack = (k, points, t = 0.07, d = 0.08) => { for (let i = 0; i < points.length - 1; i++) k.beam(points[i], points[i + 1], t * (1 - i * 0.1), "glow", { d, bevel: 0 }); };
// 抽象的長臉石像。寬約 1、高約 h，朝 +z
function face(k, h, o = {}, body = true) {
  k.in(o, () => {
    k.slab([[-0.42, 0], [0.42, 0], [0.5, h * 0.2], [0.46, h * 0.62], [0.52, h * 0.9], [0.4, h], [-0.4, h], [-0.52, h * 0.9], [-0.46, h * 0.62], [-0.5, h * 0.2]], 0.62, "main", { bevel: 0.07, shade: 0.95, top: 1.25 });
    k.box(0.98, h * 0.07, 0.26, "main", { at: [0, h * 0.72, 0.32], shade: 1.3 }); // 眉
    k.slab([[-0.1, h * 0.72], [0.1, h * 0.72], [0.2, h * 0.36], [-0.2, h * 0.36]], 0.3, "main", { at: [0, 0, 0.42], bevel: 0.03, shade: 1.3 }); // 長鼻
    k.mirror(() => { k.box(0.2, h * 0.075, 0.08, "glow", { at: [0.25, h * 0.625, 0.31], bevel: 0 }); k.box(0.12, h * 0.42, 0.34, "main", { at: [0.53, h * 0.42, 0], shade: 1.1 }); });
    k.box(0.52, h * 0.035, 0.12, "dark", { at: [0, h * 0.24, 0.3], bevel: 0 }); k.box(0.6, h * 0.05, 0.16, "main", { at: [0, h * 0.27, 0.31], bevel: 0.02, shade: 1.25 }); k.box(0.56, h * 0.1, 0.18, "main", { at: [0, h * 0.08, 0.3], shade: 1.2 });
    if (body) k.box(0.9, h * 0.1, 0.7, "second", { at: [0, h * 0.97, 0] });
  });
}
const sill = (k) => { k.box(4, 0.42, 0.66, "main", { at: [0, 0, 0.05], shade: 1.1 }); sea(k, 3.3); k.box(4, 0.24, 0.72, "second", { at: [0, 3.76, 0.08] }); };
// 退縮的塔身，每層往 +x 偏一點：整座塔像被浪推過
function stepped(k, w, tiers, h, lean) {
  let y = 0;
  for (let i = 0; i < tiers; i++) {
    const s = w * (1 - i * 0.2), next = w * (1 - (i + 1) * 0.2), x = lean * i;
    k.in({ at: [x, y, 0] }, () => {
      k.hip(s, h * 0.78, s, "main", { flat: 0.9, shade: 0.85 + i * 0.06, top: 1.1 + i * 0.06 }); k.box(s * 1.0, h * 0.16, s * 1.0, "second", { at: [0, h * 0.74, 0] }); k.box(next * 1.02, h * 0.14, next * 1.02, "glow", { at: [lean, h * 0.88, 0], bevel: 0, shade: 0.75 });
      for (let q = 0; q < 4; q++) k.in({ turn: [0, q * TAU / 4, 0] }, () => { const z = s * 0.475; along(s * 0.7, s * 0.24, (a) => k.box(s * 0.11, h * 0.5, 0.08, "dark", { at: [a, h * 0.12, z], bevel: 0 })); });
    });
    y += h;
  }
  return y;
}

export default {
  names: { base: "熔裂黑岩台", wall: "六角玄武岩牆", window: "銅框梯形窗", door: "雙面石像巨門", arcade: "浪紋巨石門", column: "玄武岩束柱", roof: "船翹厚石頂", crown: "火口階梯塔", ornament: "巨浪與太陽盤", landmark: "傾斜雙塔大道", prop1: "長臉石像", prop2: "熔岩裂石與倒柱" },
  base(k, { w, d, h, plain }) {
    k.hip(w + 0.7, h * 0.84, d + 0.7, "main", { flat: (w + 0.24) / (w + 0.7), shade: 0.8, top: 1.15 }); k.box(w + 0.34, h * 0.18, d + 0.34, "second", { at: [0, h * 0.82, 0] });
    for (const [length, far, turn] of [[w, d, 0], [w, d, Math.PI], [d, w, Math.PI / 2], [d, w, -Math.PI / 2]]) k.in({ turn: [0, turn, 0] }, () => along(length - 0.4, Math.max(1.9, length / 9), (x, i, s) => {
      if (!plain && turn === 0 && Math.abs(x) < 2.2) return;
      const z = (v) => far / 2 + 0.36 - v * 0.24, a = [k.between(-0.3, 0.3), k.between(-0.3, 0.3), k.between(-0.2, 0.2)]; // 裂縫貼著斜面
      crack(k, [[x + a[0] * s, 0.02, z(0)], [x + a[1] * s, h * 0.3, z(0.36)], [x + a[2] * s, h * 0.55, z(0.65)], [x + a[0] * s * 0.6, h * 0.8, z(0.95)]], 0.1);
      crack(k, [[x + a[1] * s, h * 0.3, z(0.36)], [x + a[1] * s + s * 0.24, h * 0.46, z(0.55)]], 0.07);
    }));
    if (plain) return;
    k.steps(2.8, h, 2, "second", { at: [0, 0, d / 2], shade: 0.95 });
    k.mirror(() => [0.62, 0.8, 0.45, 0.6].forEach((t, i) => k.tube(0.26, 0.27, h * t, "main", { at: [1.72, 0, d / 2 + 0.52 + i * 0.4], n: 6, shade: 1.1, top: 1.5 }))); // 階梯兩側的六角石柱
  },
  wall(k) { k.box(4, 4, 0.34, "main", { at: [0, 0, -0.08], shade: 0.7 }); basalt(k, -2, 2, 0.4, 2.94, 0.02); sill(k); k.mirror(() => { k.tube(0.3, 0.31, 2.5, "main", { at: [1.68, 0.4, 0.26], n: 6, shade: 1.1, top: 1.4 }); k.tube(0.24, 0.25, 1.5, "main", { at: [1.42, 0.4, 0.3], n: 6, shade: 0.9, top: 1.3 }); }); },
  window(k) {
    const o = { y: 0.95, w: 1.7, h: 2.0, shape: "trap" };
    k.wall(4, 4, 0.34, "main", { at: [0, 0, -0.08], shade: 0.7, openings: [o] }); basalt(k, -2, -0.95, 0.4, 2.94, 0.02); basalt(k, 0.95, 2, 0.4, 2.94, 0.02); sill(k);
    k.slab([[1.1, 0.4], [1.1, 3.3], [-1.1, 3.3], [-1.1, 0.4]], 0.42, "main", { at: [0, 0, 0.02], holes: [o], bevel: 0, shade: 1.05 }); k.pane(o, 0.08, "dark", { at: [0, 0, -0.14] });
    k.frame(o, 0.16, 0.34, "metal", { at: [0, 0, 0.24] });
    for (const [y, r] of [[1.12, "glow"], [1.5, "metal"], [1.88, "metal"], [2.26, "metal"]]) k.box(1.6 - (y - 1) * 0.24, r === "glow" ? 0.14 : 0.08, 0.1, r, { at: [0, y, -0.02], bevel: 0 });
    k.box(2.3, 0.22, 0.52, "second", { at: [0, 0.62, 0.24] }); k.box(1.9, 0.2, 0.46, "second", { at: [0, 3.02, 0.24] });
  },
  door(k) {
    const o = { w: 1.7, h: 2.7, shape: "trap" };
    k.wall(4, 4, 0.5, "main", { openings: [o] }); k.box(4, 0.24, 0.72, "second", { at: [0, 3.76, 0.08] }); k.pane(o, 0.08, "dark", { at: [0, 0, -0.18] });
    k.slab([[-0.8, 0], [-0.1, 0], [-0.06, 2.62], [-0.64, 2.62]], 0.14, "main", { at: [0, 0, -0.05], shade: 1.4 }); k.slab([[0.06, 0], [0.8, 0], [0.64, 2.62], [0.02, 2.62]], 0.14, "main", { at: [0, 0, -0.09], shade: 1.3 }); k.box(0.1, 2.6, 0.06, "glow", { at: [-0.01, 0, -0.12], bevel: 0 });
    k.frame(o, 0.22, 0.4, "second", { at: [0, 0, 0.26] }); k.slab([[-1.5, 0], [1.5, 0], [1.4, 0.62], [-1.4, 0.62]], 0.72, "main", { at: [0, 2.92, 0.3], bevel: 0.06, shade: 1.25 }); for (let i = -2; i <= 2; i++) wave(k, i * 0.5 - 0.06, 3.0, 0.7, 0.46);
    k.mirror(() => face(k, 2.8, { at: [1.5, 0, 0.5], scale: [0.86, 1, 0.8] })); k.box(2.1, 0.12, 0.8, "second", { at: [0, 0, 0.6] });
  },
  arcade(k) {
    for (const s of [1, -1]) {
      k.slab([[s * 2, 0], [s * 2, 3.2], [s * 1.36, 3.2], [s * 1.2, 0]], 0.84, "main", { bevel: 0.07, shade: 0.95, top: 1.3 }); k.box(0.86, 0.26, 0.98, "second", { at: [s * 1.56, 0, 0] });
      for (const z of [0.42, -0.42]) { crack(k, [[s * 1.8, 0.4, z], [s * 1.62, 1.0, z], [s * 1.78, 1.5, z], [s * 1.6, 2.2, z]], 0.06, 0.06); }
    }
    k.box(4, 0.62, 1.0, "main", { at: [0, 3.14, 0], bevel: 0.06, shade: 1.2 }); k.box(4, 0.24, 1.08, "second", { at: [0, 3.76, 0] });
    for (const turn of [0, Math.PI]) k.in({ turn: [0, turn, 0] }, () => { k.box(3.9, 0.06, 0.06, "second", { at: [0, 3.17, 0.51], bevel: 0 }); for (let i = 0; i < 7; i++) wave(k, -1.72 + i * 0.55, 3.22, 0.52, 0.5); });
    k.box(0.5, 0.34, 1.06, "second", { at: [0, 3.0, 0] });
  },
  column(k) {
    k.tube(0.62, 0.64, 0.34, "main", { n: 6, shade: 1.1 }); k.tube(0.27, 0.28, 3.1, "main", { at: [0, 0.3, 0], n: 6, shade: 1, top: 1.3 });
    k.around(6, 0.3, (i) => k.tube(0.2, 0.21, [2.9, 2.2, 2.9, 1.7, 2.9, 2.5][i], "main", { at: [0, 0.32, 0], n: 6, shade: 0.85 + (i % 3) * 0.12, top: 1.2 + (i % 2) * 0.2 })); k.tube(0.54, 0.54, 0.16, "metal", { at: [0, 1.4, 0], n: 6 }); k.around(6, 0.47, () => k.box(0.12, 0.08, 0.06, "glow", { at: [0, 1.44, 0], bevel: 0 }));
    k.tube(0.6, 0.42, 0.34, "second", { at: [0, 3.2, 0], n: 6 }); k.around(4, 0.44, () => wave(k, -0.04, 3.24, 0.04, 0.32)); k.box(1.1, 0.24, 1.1, "second", { at: [0, 3.52, 0] }); k.box(1.0, 0.26, 1.0, "main", { at: [0, 3.74, 0], shade: 1.3 });
  },
  roof(k, { w, d }) {
    const half = w / 2 + 1.1, t = 0.72, up = Math.min(0.9 + w * 0.12, 2.6), D = d + 1.1;
    const curve = (y, r) => Array.from({ length: 11 }, (_, i) => { const x = -1 + i * 0.2; return [x * half * r, y + up * Math.pow(Math.abs(x), 3.2)]; }), low = curve(-0.02, 1), high = curve(t, 1.0);
    k.slab([...low, ...high.slice().reverse()], D, "roof", { bevel: 0.05, shade: 1.1 }); // 兩端翹起的厚石板
    k.box(w + 0.1, 0.2, d + 0.1, "second", { at: [0, -0.1, 0] });
    const under = Array.from({ length: 9 }, (_, i) => { const x = (1 - i / 4) * w / 2; return [x, 0.12 + up * Math.pow(Math.abs(x) / half, 3.2)]; });
    k.slab([[-w / 2, 0], [w / 2, 0], ...under], d, "main", { bevel: 0, shade: 1.1 }); // 翹起的石板和牆頂之間補滿
    for (const z of [D / 2 + 0.02, -D / 2 - 0.02]) k.in({ turn: [0, z > 0 ? 0 : Math.PI, 0] }, () => { k.slab([...curve(0.62, 1.01), ...curve(0.78, 1.01).reverse()], 0.14, "second", { at: [0, 0, D / 2 + 0.02], bevel: 0 }); along(half * 1.36, Math.max(0.62, w / 12), (x, i, s) => wave(k, x - s * 0.1, 0.08 + up * Math.pow(Math.abs(x) / half, 3.2), D / 2 + 0.03, Math.min(0.6, s * 0.82))); });
    for (const s of [1, -1]) { k.box(0.34, 0.4, D + 0.12, "second", { at: [s * (half - 0.12), up + t - 0.24, 0] }); along(D, Math.max(1.3, D / 9), (z) => k.tube(0.1, 0.17, 0.5, "metal", { at: [s * (half - 0.12), up + t + 0.14, z], n: 6 })); }
    const a = w * 0.5, b = d * 0.6; k.hip(a, 0.9, b, "main", { at: [0, t - 0.05, 0], flat: 0.8, shade: 1.1 }); k.box(a * 0.86, 0.22, b * 0.86, "second", { at: [0, t + 0.82, 0] }); k.box(a * 0.5, 0.2, b * 0.62, "glow", { at: [0, t + 0.92, 0], bevel: 0, shade: 0.9 }); // 透出火光的天窗
    for (const x of [-1, 1]) k.box(a * 0.13, 0.42, b * 0.76, "main", { at: [x * a * 0.32, t + 1.0, 0], shade: 1.3 }); along(b * 0.62, 1.1, (z) => k.box(a * 0.62, 0.16, 0.2, "main", { at: [0, t + 1.18, z], bevel: 0, shade: 1.3 }));
  },
  crown(k) {
    k.box(4.5, 0.3, 4.5, "second"); let top = 0; k.in({ at: [-0.18, 0.28, 0] }, () => { top = stepped(k, 4.2, 4, 1.75, 0.13); });
    k.in({ at: [0.34, 0.28 + top, 0], turn: [0, 0, -0.05] }, () => { k.tube(0.95, 0.6, 0.6, "second", { n: 6 }); k.tube(0.78, 0.78, 0.06, "glow", { at: [0, 0.58, 0], n: 6 }); k.flame(1.9, { at: [0, 0.5, 0] }); k.flame(1.1, { at: [0.36, 0.5, 0.14] }); k.flame(1.0, { at: [-0.34, 0.5, -0.1] }); k.around(6, 0.82, () => k.box(0.24, 0.42, 0.2, "main", { at: [0, 0.46, 0], shade: 1.3 })); });
    for (let i = 0; i < 4; i++) k.in({ at: [0, 0.3, 0], turn: [0, i * TAU / 4 + Math.PI / 4, 0] }, () => k.slab([[0, 0], [0.62, 0], [0.7, 1.1], [0.52, 1.9], [0.2, 1.1]], 0.34, "main", { at: [2.35, 0, 0], shade: 1.1, top: 1.5, bevel: 0.04 })); // 四角的獠牙石
  },
  ornament(k) {
    k.tube(1.02, 1.02, 0.14, "main", { turn: FRONT, n: 20, shade: 1.2 }); k.ring(1.02, 0.08, "second", { at: [0, 0, 0.13], square: true, d: 0.26, n: 20, bevel: 0 });
    k.tube(0.3, 0.3, 0.1, "accent", { at: [0.3, 0.38, 0.12], turn: FRONT, n: 12 }); for (let i = 0; i < 10; i++) k.slab([[-0.045, 0.35], [0.045, 0.35], [0, 0.52]], 0.08, "accent", { at: [0.3, 0.38, 0.17], turn: [0, 0, i * TAU / 10], bevel: 0 });
    const big = WAVE.map(([x, y]) => [x * 1.34 - 0.2, y * 1.5 - 0.72]); k.slab(big, 0.16, "accent", { at: [0, 0, 0.24], bevel: 0.02 }); k.slab([[-0.78, -0.5], [-0.6, -0.72], [0, -0.92], [0.6, -0.72], [0.8, -0.5], [0.4, -0.6], [0, -0.52], [-0.4, -0.62]], 0.14, "accent", { at: [0, 0, 0.22], bevel: 0, shade: 0.82 });
    k.pipe([[-0.5, -0.56, 0.33], [-0.14, -0.2, 0.34], [0.12, 0.16, 0.34], [0.42, 0.28, 0.33], [0.62, 0.18, 0.32]], 0.03, "second", { sides: 4, n: 14 }); k.pipe([[-0.24, -0.6, 0.33], [0.0, -0.3, 0.34], [0.2, -0.04, 0.34], [0.34, 0.06, 0.33]], 0.026, "second", { sides: 4, n: 12 });
  },
  landmark(k) {
    k.box(13, 0.7, 7.4, "main", { bevel: 0.08, shade: 0.9 }); k.box(12.6, 0.2, 7.0, "second", { at: [0, 0.66, 0] }); k.box(3.0, 0.08, 7.1, "second", { at: [0, 0.84, 0], bevel: 0, shade: 1.15 });
    k.in({ at: [-3.9, 0.84, 0] }, () => { const y = stepped(k, 4.6, 4, 2.7, 0.0); k.tube(0.8, 0.5, 0.6, "second", { at: [0, y, 0], n: 6 }); k.flame(1.7, { at: [0, y + 0.4, 0] }); k.flame(0.9, { at: [0.3, y + 0.4, 0.1] }); });
    k.in({ at: [3.7, 0.55, 0], turn: [0.03, 0, -0.1] }, () => { // 被推歪、裂開的那一座
      const y = stepped(k, 4.6, 4, 2.7, 0.06); k.tube(0.8, 0.5, 0.6, "second", { at: [0.24, y, 0], n: 6 }); crack(k, [[-0.9, 0.1, 2.33], [-0.4, 1.0, 2.25], [-0.8, 1.7, 2.2], [-0.3, 2.3, 2.2]], 0.16, 0.12); crack(k, [[0.1, 2.8, 1.88], [0.5, 3.6, 1.82], [0.2, 4.4, 1.76], [0.6, 5.0, 1.76]], 0.14, 0.12);
    });
    k.slab([[-2.6, 6.2], [2.4, 6.0], [2.5, 6.9], [-2.6, 7.1]], 1.5, "main", { bevel: 0.08, shade: 1.2 }); for (const z of [0.79, -0.79]) for (let i = 0; i < 5; i++) wave(k, -1.72 + i * 0.86, 6.24, z, 0.72, "accent", 0.1); // 連接兩塔的巨樑
    k.mirror(() => { for (const z of [2.5, -2.5]) face(k, 2.4, { at: [1.95, 0.84, z], turn: [0, z > 0 ? 0 : Math.PI, 0], scale: [0.8, 1, 0.8] }); }); for (const s of [1, -1]) k.box(3.2, 0.36, 1.4, "second", { at: [0, 0, s * 4.0] });
    for (let i = 0; i < 9; i++) k.tube(0.4, 0.42, 0.9 + (i * 7 % 5) * 0.28, "main", { at: [5.6 - (i % 2) * 0.62 + (i % 3) * 0.1, 0, -3.4 + i * 0.84], n: 6, shade: 0.9, top: 1.4 });
  },
  prop1(k) { k.tube(0.95, 1.15, 0.3, "second", { n: 6 }); face(k, 3.0, { at: [0, 0.28, 0], turn: [0, 0, -0.05], scale: [1.15, 1, 1.25] }); },
  prop2(k) {
    for (const s of [1, -1]) k.tube(0.42, 0.78, 1.5, "main", { at: [-0.55 + s * 0.3, 0.24, -0.1], turn: [0, s, s * -0.24], n: 6, rough: 0.09, shade: 0.9, top: 1.4 }); k.tube(0.16, 0.46, 1.1, "glow", { at: [-0.55, 0.05, 0.02], n: 5, rough: 0.05 }); k.tube(0.95, 1.08, 0.24, "main", { at: [-0.5, 0, 0], n: 7, shade: 0.8 }); k.tube(0.8, 0.86, 0.06, "glow", { at: [-0.5, 0.22, 0.06], n: 7, shade: 0.7 });
    k.in({ at: [1.24, 0.37, 0.9], turn: [0, 1.1, 0] }, () => { for (const [z, l] of [[-1.7, 0.95], [-0.68, 0.75]]) k.tube(0.27, 0.29, l, "main", { at: [0, 0, z], turn: FRONT, n: 6, shade: 1.1 }); k.tube(0.36, 0.36, 0.22, "second", { at: [0, 0, 0.1], turn: FRONT, n: 6 }); }); for (let i = 0; i < 5; i++) k.tube(0.1, 0.17, 0.2, "main", { at: [0.3 + i * 0.24, 0, -0.25 - (i % 2) * 0.3], n: 5, turn: [0, i, 0], shade: 1.3 });
  },
};
