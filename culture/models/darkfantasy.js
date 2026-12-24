// 黑暗奇幻：黑岩壁、鐵刺、細縫冷光、暗紅地衣。形狀不對稱，像從岩石裡硬鑿出來。
const TAU = Math.PI * 2;
const FRONT = [Math.PI / 2, 0, 0];
const along = (length, each, draw) => { const n = Math.max(1, Math.round(length / each)); for (let i = 0; i < n; i++) draw((i + 0.5) * length / n - length / 2, i, length / n); };
// 岩塊：多邊形的錐柱，頂點推歪
const rock = (k, r, h, at, o = {}) => k.tube(r * (o.tip ?? 0.55), r, h, o.role ?? "main", { at, n: o.n ?? 6, turn: [0, k.random() * TAU, 0], rough: r * 0.12, shade: o.shade ?? 0.85, top: o.top ?? 1.35 });
const spike = (k, h, r, at, turn = [0, 0, 0], role = "metal") => k.tube(0, r, h, role, { at, turn, n: 4, shade: 0.9, top: 1.7 });
const chain = (k, from, n, step = 0.13) => { for (let i = 0; i < n; i++) k.ring(0.06, 0.018, "metal", { at: [from[0], from[1] - i * step, from[2]], turn: [0, i % 2 ? Math.PI / 2 : 0, 0], n: 6, sides: 3, scale: [0.8, 1.25, 1], shade: 1.6 }); };
const candle = (k, h, at) => k.in({ at }, () => { k.tube(0.05, 0.07, h, "cloth", { n: 6 }); k.tube(0, 0.045, 0.15, "glow", { at: [0, h, 0], n: 5 }); });
// 荊棘：彎曲的枝，沿路長刺
function thorn(k, points, r, role = "metal", n = 6) {
  k.pipe(points, r, role, { sides: 4, n: points.length * 3, taper: 0.5, shade: 1.3 });
  for (let i = 0; i < points.length - 1; i++) { const [a, b] = [points[i], points[i + 1]], angle = Math.atan2(b[1] - a[1], b[0] - a[0]); for (const s of [1, -1]) spike(k, r * n, r * 0.9, [(a[0] + b[0]) / 2 + s * 0.02, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], [0.4, 0, angle + s * 0.9 - Math.PI / 2 + (s < 0 ? Math.PI : 0)], role); }
}
// 暗紅地衣：幾片大小不一、貼著岩面往下垂
const moss = (k, x, y, z, s, n = 5) => [[0, 0, 0.62, 0], [0.34, -0.2, 0.4, 1], [-0.32, -0.12, 0.36, 2], [0.1, -0.42, 0.3, 3], [-0.14, 0.3, 0.26, 4]].slice(0, n).forEach(([a, b, t, turn], i) => k.slab([[-0.5, 0.12], [-0.34, -0.16], [-0.2, -0.5], [0.02, -0.3], [0.2, -0.62], [0.42, -0.14], [0.5, 0.2], [0.16, 0.4], [-0.24, 0.36]].map(([p, q]) => [p * s * t * 1.3, q * s * t]), 0.035 + i * 0.006, "accent", { at: [x + a * s, y + b * s, z], turn: [0, 0, turn * 0.5 - 0.6], bevel: 0, surf: "leaf", shade: 0.45 + (i % 3) * 0.12 }));
// 牆的共用部分：岩壁、深豎槽、鐵刺線腳
function cliff(k, openings = [], keep = 0) {
  k.wall(4, 4, 0.5, "main", { openings });
  k.box(4, 0.5, 0.7, "second", { at: [0, 0, 0.08], shade: 1.4 }); k.box(4, 0.26, 0.74, "trim", { at: [0, 3.74, 0.1], shade: 0.85 });
  k.mirror((s) => { for (const [x, w, h] of [[1.86, 0.28, 3.24], [1.5, 0.26, s > 0 ? 2.9 : 3.24]]) { k.slab([[-w / 2, 0], [w / 2, 0], [w * 0.36, h], [-w * 0.3, h - 0.12]], 0.3, "main", { at: [x, 0.5, 0.28], bevel: 0.04, shade: 0.95, top: 1.35 }); } k.box(0.1, 3.0, 0.03, "dark", { at: [1.68, 0.5, 0.255], bevel: 0 }); });
  k.box(4, 0.09, 0.16, "metal", { at: [0, 3.46, 0.34], bevel: 0, shade: 1.4 }); along(3.9, 0.39, (x, i) => { if (Math.abs(x) >= keep) spike(k, 0.34 + (i % 3) * 0.05, 0.06, [x, 3.52, 0.38], [0.5, 0, 0]); });
}

export default {
  names: { base: "崎嶇黑岩台", wall: "深槽鑿岩牆", window: "冷光窄縫窗", door: "半掩墓室門", arcade: "鎖鏈尖刺拱", column: "鐵箍燭台柱", roof: "鐵刺破岩頂", crown: "斷裂黑尖塔", ornament: "閉眼荊棘環", landmark: "死者之島", prop1: "刻名船燈柱", prop2: "荊棘石棺" },
  base(k, { w, d, h, plain }) {
    k.hip(w + 0.5, h * 0.88, d + 0.5, "main", { flat: (w + 0.05) / (w + 0.5), shade: 0.75, top: 1.1 }); k.box(w + 0.2, h * 0.16, d + 0.2, "trim", { at: [0, h * 0.84, 0], shade: 0.75, surf: "rock" });
    for (const [length, far, turn] of [[w, d, 0], [w, d, Math.PI], [d, w, Math.PI / 2], [d, w, -Math.PI / 2]]) k.in({ turn: [0, turn, 0] }, () => along(length - 0.5, Math.max(1.0, length / 14), (x, i) => {
      if (!plain && turn === 0 && Math.abs(x) < 2.1) return;
      k.slab([[-0.42, 0], [0.44, 0], [0.36, h * k.between(0.3, 0.6)], [0.05, h * k.between(0.6, 0.92)], [-0.34, h * k.between(0.35, 0.6)]], 0.32, "main", { at: [x, 0, far / 2 + 0.2], turn: [-0.06, 0, 0], bevel: 0.04, shade: 0.85 + (i % 3) * 0.14, top: 1.4 });
      if (i % 4 === 1) moss(k, x + 0.42, h * 0.6, far / 2 + 0.3, 0.4, 2);
    }));
    if (plain) return;
    k.steps(2.7, h, 2, "trim", { at: [0, 0, d / 2], surf: "rock", shade: 0.8 });
    k.mirror(() => { k.box(0.42, h * 0.96, 0.5, "second", { at: [1.66, 0, d / 2 + 0.52], shade: 1.4 }); [0.7, 0.5, 0.3].forEach((t, i) => rock(k, 0.24, h * t, [1.68, 0, d / 2 + 0.95 + i * 0.36])); });
  },
  wall(k) { cliff(k); k.slab([[-1.2, 0.6], [1.2, 0.6], [1.16, 3.2], [0.4, 3.3], [-0.5, 3.18], [-1.18, 3.28]], 0.1, "main", { at: [0, 0, 0.25], bevel: 0.02, shade: 1.15 }); moss(k, -0.92, 0.72, 0.32, 0.34); moss(k, 1.5, 1.0, 0.44, 0.4); },
  window(k) {
    const o = { y: 0.85, w: 0.56, h: 2.45, shape: "pointed" };
    cliff(k, [o]); k.pane(o, 0.08, "glow", { at: [0, 0, -0.12], shade: 0.6, top: 1.05 });
    k.frame(o, 0.3, 0.36, "trim", { at: [0, 0, 0.22], shade: 0.8, surf: "rock" }); k.frame(o, 0.08, 0.44, "metal", { at: [0, 0, 0.24], bevel: 0 });
    for (const y of [1.3, 1.85, 2.4]) { k.box(0.6, 0.06, 0.07, "metal", { at: [0, y, 0.1], bevel: 0, shade: 1.3 }); } k.box(0.05, 2.3, 0.06, "metal", { at: [0, 0.85, 0.12], bevel: 0, shade: 1.3 });
    k.mirror(() => { spike(k, 1.7, 0.13, [0.78, 0.9, 0.34], [0, 0, 0], "trim"); k.box(0.32, 0.3, 0.3, "trim", { at: [0.78, 0.62, 0.32], shade: 0.8 }); }); k.box(1.3, 0.18, 0.5, "trim", { at: [0, 0.6, 0.3], shade: 0.9 }); moss(k, 0.3, 0.56, 0.56, 0.3);
  },
  door(k) {
    const o = { w: 1.8, h: 2.8, shape: "trap" };
    cliff(k, [o], 1.5); k.pane(o, 0.08, "dark", { at: [0, 0, -0.2] }); k.pane({ x: 0.42, w: 0.4, h: 2.5 }, 0.05, "glow", { at: [0, 0, -0.14], shade: 0.5, top: 1 });
    k.slab([[-0.9, 0], [0.36, 0], [0.3, 2.66], [-0.72, 2.7]], 0.2, "trim", { at: [0.02, 0.02, 0.1], turn: [0, 0.16, 0.035], bevel: 0.04, shade: 0.8, surf: "rock" }); // 半掩的石板
    for (const y of [0.7, 1.5, 2.2]) k.box(0.8, 0.09, 0.08, "metal", { at: [-0.28, y, 0.24], turn: [0, 0.16, 0], bevel: 0, shade: 1.3 }); k.ring(0.15, 0.03, "metal", { at: [0.06, 1.2, 0.27], n: 8, sides: 4, shade: 1.5 });
    k.mirror((s) => { k.slab([[0.94, 0], [1.42, 0], [1.24, s > 0 ? 3.0 : 2.84], [0.74, 2.88]], 0.62, "main", { at: [0, 0, 0.4], bevel: 0.06, shade: 1, top: 1.45 }); k.in({ at: [1.6, 0, 0.72] }, () => { rock(k, 0.24, 0.6, [0, 0, 0]); candle(k, 0.3, [0, 0.58, 0]); candle(k, 0.18, [0.12, 0.54, 0.1]); }); });
    k.slab([[-1.5, 2.82], [1.44, 2.86], [1.3, 3.36], [0.5, 3.42], [0.12, 3.62], [-0.4, 3.4], [-1.36, 3.34]], 0.74, "main", { at: [0, 0, 0.42], bevel: 0.07, shade: 1.15, top: 1.4 });
    for (let i = -3; i <= 3; i++) spike(k, 0.44 - Math.abs(i) * 0.05, 0.06, [i * 0.34, 2.86, 0.6], [Math.PI, 0, 0]); moss(k, -0.7, 3.12, 0.8, 0.5); moss(k, 0.9, 3.0, 0.8, 0.34);
  },
  arcade(k) {
    const o = { w: 2.6, h: 3.15, shape: "pointed", rise: 1.75 };
    k.wall(4, 3.78, 0.72, "main", { openings: [o] }); k.box(4, 0.26, 0.96, "trim", { at: [0, 3.74, 0], shade: 0.85 });
    for (const turn of [0, Math.PI]) k.in({ turn: [0, turn, 0] }, () => {
      k.frame(o, 0.16, 0.14, "trim", { at: [0, 0, 0.38], shade: 0.85, surf: "rock" }); k.mirror((s) => { k.slab([[1.44, 0], [2, 0], [2, 2.5], [1.76, 2.9 + s * 0.14], [1.52, 2.3]], 0.2, "main", { at: [0, 0, 0.42], bevel: 0.04, shade: 1, top: 1.4 }); spike(k, 0.55, 0.07, [1.42, 2.75, 0.44], [0.3, 0, 0.5]); spike(k, 0.45, 0.06, [0.86, 3.32, 0.44], [0.3, 0, 0.25]); });
    });
    for (const [x, y, s] of [[1.2, 1.9, 1], [-1.2, 1.9, -1], [0.92, 2.5, 1], [-0.92, 2.5, -1]]) spike(k, 0.4, 0.07, [x * 1.04, y, 0], [0, 0, s * (y > 2 ? 2.1 : 1.75)]); // 往拱裡伸的刺
    chain(k, [0.5, 2.72, 0], 7); chain(k, [-0.62, 2.55, 0.1], 5); k.in({ at: [0, 2.95, 0] }, () => { chain(k, [0, 0, 0], 5); k.tube(0.13, 0.17, 0.3, "metal", { at: [0, -0.98, 0], n: 6, shade: 1.3 }); k.tube(0.1, 0.12, 0.22, "glow", { at: [0, -0.94, 0.05], n: 6 }); spike(k, 0.2, 0.17, [0, -0.68, 0]); });
  },
  column(k) {
    k.box(1.1, 0.34, 1.1, "second", { shade: 1.4 }); k.hip(0.92, 0.3, 0.92, "main", { at: [0, 0.33, 0], flat: 0.78 }); k.box(0.68, 3.0, 0.68, "main", { at: [0, 0.4, 0], bevel: 0.09, shade: 0.85, top: 1.25 });
    k.around(4, 0.34, () => k.box(0.12, 2.0, 0.05, "dark", { at: [0, 0.95, 0], bevel: 0 }));
    for (const y of [0.9, 2.05, 3.05]) { k.box(0.8, 0.15, 0.8, "metal", { at: [0, y, 0], shade: 1.3 }); k.around(4, 0.4, () => { spike(k, 0.16, 0.05, [0.2, y + 0.075, 0], FRONT); spike(k, 0.16, 0.05, [-0.2, y + 0.075, 0], FRONT); }); }
    k.around(4, 0.42, (i) => { k.box(0.3, 0.07, 0.2, "metal", { at: [0, 1.5, 0.08], bevel: 0, shade: 1.4 }); candle(k, 0.16 + (i % 2) * 0.08, [0.05, 1.56, 0.08]); });
    k.hip(1.14, 0.36, 1.14, "main", { at: [0, 3.68, 0], turn: [Math.PI, 0, 0], flat: 0.62 }); k.box(1.18, 0.34, 1.18, "second", { at: [0, 3.66, 0], shade: 1.5 });
  },
  roof(k, { w, d }) {
    const H = Math.min(w * 0.9, 9), D = d + 0.6, W = w + 1.1;
    k.gable(W, H, D, "roof", { shade: 0.95, top: 1.3 }); k.box(W * 0.96, 0.24, D + 0.1, "second", { at: [0, -0.16, 0], shade: 1.4 });
    for (const s of [1, -1]) k.in({ turn: [0, s > 0 ? 0 : Math.PI, 0] }, () => { // 鑿岩山牆，輪廓不齊
      const z = D / 2 + 0.04; k.slab([[-w / 2, 0], [w / 2, 0], [w * 0.38, H * 0.3], [w * 0.3, H * 0.34], [w * 0.16, H * 0.66], [w * 0.08, H * 0.68], [0.02, H * 0.9], [-w * 0.11, H * 0.7], [-w * 0.2, H * 0.52], [-w * 0.24, H * 0.52], [-w * 0.42, H * 0.18]], 0.3, "main", { at: [0, 0, z], bevel: 0.03, top: 1.3 });
      const o = { y: H * 0.14, w: w * 0.085, h: H * 0.42, shape: "pointed" }; k.pane(o, 0.06, "glow", { at: [0, 0, z + 0.15], shade: 0.55, top: 1 }); k.frame(o, w * 0.03, 0.2, "trim", { at: [0, 0, z + 0.18], bevel: 0, shade: 0.8 });
      k.mirror((m) => { const a = Math.atan2(H, W / 2), t = m > 0 ? 1.1 : 1; k.beam([W / 2, -0.05, z + 0.1], [0, H + 0.02, z + 0.1], 0.24, "trim", { d: 0.3, shade: 0.75, surf: "rock" }); for (let i = 1; i < 6; i++) { const f = i / 6; spike(k, 0.55 * t, 0.09, [W / 2 * (1 - f) + 0.05, H * f, z + 0.1], [0, 0, a - Math.PI / 2 - 0.35]); } });
      spike(k, 1.6 + w * 0.06, 0.16, [0, H - 0.1, z + 0.08], [0.06, 0, 0.05]);
    });
    k.box(0.16, 0.14, D, "metal", { at: [0, H - 0.08, 0], bevel: 0, shade: 1.4 }); along(D - 0.6, Math.max(0.5, D / 22), (z, i) => spike(k, 0.45 + (i * 5 % 4) * 0.16, 0.06, [0, H, z], [0, 0, ((i * 3) % 5 - 2) * 0.07]));
    const slope = Math.atan2(H, W / 2); // 塌掉的瓦面露出黑洞和椽
    k.mirror((m) => along(d - 1, Math.max(3.2, d / 4), (z, i) => { const f = m > 0 ? 0.42 : 0.6, s = Math.min(1.5, w * 0.2); k.in({ at: [W / 2 * (1 - f), H * f, z + (i % 2 ? 0.4 : -0.3)], turn: [0, 0, -slope] }, () => { k.in({ turn: [0, Math.PI / 2, 0] }, () => k.in({ turn: [-Math.PI / 2, 0, 0] }, () => k.slab([[-0.55, -0.4], [0.1, -0.55], [0.6, -0.2], [0.42, 0.45], [-0.12, 0.6], [-0.6, 0.2]].map(([x, y]) => [x * s, y * s]), 0.06, "dark", { bevel: 0 }))); for (const q of [-0.25, 0.2]) k.box(s * 1.25, 0.09, 0.09, "wood", { at: [0, 0.02, q * s], bevel: 0, shade: 0.55 }); }); }));
  },
  crown(k) {
    k.box(4.3, 0.5, 4.3, "second", { shade: 1.4 }); k.hip(4.2, 1.2, 4.2, "main", { at: [0, 0.45, 0], flat: 0.7 });
    k.in({ at: [0, 0.4, 0], turn: [0, 0, 0.03] }, () => {
      k.tube(1.05, 1.62, 5.2, "main", { n: 6, rough: 0.09, shade: 0.75, top: 1.15 }); k.tube(0.42, 1.0, 4.4, "main", { at: [0.02, 5.1, 0], n: 6, rough: 0.08, shade: 0.95, top: 1.4 }); k.tube(0, 0.44, 3.6, "main", { at: [0.02, 9.4, 0], turn: [0, 0, -0.14], n: 5, rough: 0.05, top: 1.7 }); // 主尖塔，頂端斷過又往一邊歪
      for (const [x, z, h, r, lean] of [[1.25, 0.6, 7.2, 0.62, -0.06], [-1.2, 0.8, 5.4, 0.58, 0.07], [0.5, -1.3, 8.2, 0.6, -0.02], [-1.15, -0.9, 6.4, 0.66, 0.05], [1.4, -0.7, 4.4, 0.5, -0.1]]) { k.tube(r * 0.5, r, h * 0.62, "main", { at: [x, 0, z], turn: [0, 0, lean], n: 5, rough: 0.06, shade: 0.7, top: 1.2 }); k.tube(0, r * 0.52, h * 0.4, "main", { at: [x - Math.sin(lean) * h * 0.6, h * 0.6, z], turn: [0, 0, lean * 1.6], n: 5, rough: 0.03, top: 1.6 }); }
      k.tube(1.42, 1.3, 0.24, "metal", { at: [0, 4.6, 0], n: 6, shade: 1.3 }); k.around(6, 1.36, () => spike(k, 1.0, 0.11, [0, 4.7, 0], [0.75, 0, 0])); k.tube(0.86, 0.8, 0.18, "metal", { at: [0, 7.3, 0], n: 6, shade: 1.3 }); k.around(6, 0.8, () => spike(k, 0.6, 0.08, [0, 7.36, 0], [0.75, 0, 0]));
      k.around(3, 1.24, () => { const o = { w: 0.3, h: 1.7, shape: "pointed" }; k.pane(o, 0.1, "glow", { at: [0, 2.3, 0.06], turn: [-0.1, 0, 0] }); k.frame(o, 0.12, 0.2, "trim", { at: [0, 2.3, 0.08], turn: [-0.1, 0, 0], bevel: 0, shade: 0.8 }); }, 0); k.around(3, 0.82, () => k.pane({ w: 0.2, h: 1.1, shape: "pointed" }, 0.08, "glow", { at: [0, 5.6, 0.02], turn: [-0.13, 0, 0] }), 0);
    });
    for (let i = 0; i < 7; i++) { const a = i * 0.9 + 0.4; rock(k, 0.36, 0.7 + (i * 3 % 4) * 0.28, [Math.cos(a) * 1.8, 0.45, Math.sin(a) * 1.8], { tip: 0.3 }); } moss(k, 0.6, 0.95, 2.02, 0.7); moss(k, -1.1, 0.8, 2.1, 0.5);
  },
  ornament(k) {
    k.tube(0.8, 0.8, 0.12, "second", { turn: FRONT, n: 14, shade: 1.5 });
    for (const [r, from, o] of [[0.94, 0, 0.06], [0.86, 0.5, -0.05]]) { const ring = Array.from({ length: 13 }, (_, i) => { const a = from + i * TAU / 12; return [Math.cos(a) * (r + (i % 2 ? o : -o)), Math.sin(a) * (r + (i % 2 ? o : -o)), 0.14 + (i % 3) * 0.04]; }); k.pipe(ring, 0.055, "trim", { sides: 4, n: 26 }); }
    for (let i = 0; i < 14; i++) { const a = i * TAU / 14; spike(k, 0.24, 0.05, [Math.cos(a) * 0.9, Math.sin(a) * 0.9, 0.18], [0.35, 0, a - Math.PI / 2 + (i % 2 ? 0.5 : -0.4)], "trim"); }
    const lid = (s) => [[-0.62, 0], [-0.36, -0.2 * s], [0, -0.3 * s], [0.36, -0.2 * s], [0.62, 0]]; // 閉著的眼：上眼瞼、眼縫、垂下的睫毛和一滴淚
    k.slab([[-0.62, 0.02], [0, -0.26], [0.62, 0.02], [0.34, 0.28], [0, 0.37], [-0.34, 0.28]], 0.16, "main", { at: [0, 0.02, 0.16], bevel: 0.04, shade: 1.6 }); k.pipe(lid(1).map(([x, y]) => [x, y + 0.02, 0.27]), 0.045, "accent", { sides: 5, n: 14, shade: 1.6 });
    for (let i = -2; i <= 2; i++) k.slab([[-0.045, 0], [0.045, 0], [i * 0.04, -0.27 + Math.abs(i) * 0.03]], 0.07, "accent", { at: [i * 0.22, -0.24 + Math.abs(i) * 0.07, 0.25], bevel: 0, shade: 1.6 }); k.pipe([[-0.5, 0.34, 0.24], [0, 0.5, 0.25], [0.5, 0.34, 0.24]], 0.035, "accent", { sides: 4, n: 10, shade: 1.6 }); k.slab([[0, 0.14], [0.07, -0.03], [0, -0.12], [-0.07, -0.03]], 0.08, "accent", { at: [0.24, -0.6, 0.17], bevel: 0, shade: 1.8 });
  },
  landmark(k) {
    k.tube(6.4, 6.5, 0.14, "dark", { n: 20, surf: "glass", shade: 1.6 }); k.tube(4.6, 5.3, 0.62, "main", { at: [0, 0, -0.6], n: 12, rough: 0.16, shade: 0.8, top: 1.2 });
    // 環抱的岩壁：兩側最高，正面留缺口
    for (const [a, h, r] of [[0.62, 5.2, 1.15], [0.98, 7.4, 1.35], [1.4, 9.0, 1.45], [1.86, 8.0, 1.4], [2.3, 6.6, 1.35], [2.72, 5.6, 1.3], [3.14, 5.2, 1.3], [-2.72, 5.8, 1.3], [-2.3, 6.9, 1.35], [-1.86, 8.6, 1.4], [-1.4, 9.8, 1.45], [-0.98, 7.9, 1.35], [-0.62, 5.6, 1.15]]) {
      const x = Math.sin(a) * 3.9, z = Math.cos(a) * 3.9 - 0.5; k.tube(r * 0.62, r, h, "main", { at: [x, 0.3, z], turn: [Math.cos(a) * -0.05, a, Math.sin(a) * 0.05], n: 6, rough: 0.16, shade: 0.75, top: 1.45 }); k.tube(r * 0.3, r * 0.7, h * 0.62, "main", { at: [x * 1.18, 0.2, (z + 0.5) * 1.18 - 0.5], turn: [0, a * 2, 0], n: 5, rough: 0.12, shade: 0.7, top: 1.25 });
    }
    k.mirror((s) => { for (const [a, y, t] of [[0.98, 1.3, 1], [1.4, 1.5, 1.1], [1.4, 4.0, 0.9], [0.98, 3.6, 0.8]]) k.in({ at: [Math.sin(a) * 2.72, y, Math.cos(a) * 2.72 - 0.42], turn: [0, a + Math.PI, 0], scale: t }, () => { const o = { w: 0.6, h: 1.15 }; k.frame(o, 0.2, 0.5, "trim", { shade: 1.25 }); k.pane(o, 0.3, "dark"); k.gable(1.25, 0.34, 0.5, "trim", { at: [0, 1.32, 0], shade: 1.3 }); if (s > 0 && y < 1.4) k.pane({ w: 0.1, h: 0.95 }, 0.05, "glow", { at: [0.12, 0, 0.18] }); }); }); // 岩窟墓室
    for (const [x, z, h] of [[0, -1.6, 9.8], [0.75, -1.1, 8.6], [-0.8, -1.2, 9.1], [0.35, -0.4, 7.6], [-0.4, -0.35, 8.2], [1.25, -1.9, 7.2], [-1.3, -2.0, 7.7]]) { k.tube(0.12, 0.16, 1.2, "wood", { at: [x, 0.5, z], n: 5, shade: 0.6 }); k.lathe([[0.05, 0], [0.42, 0.7], [0.52, h * 0.4], [0.3, h * 0.78], [0, h]], "plant", { at: [x, 1.0, z], n: 7, shade: 0.65, top: 1.3, rough: 0.04 }); } // 黑柏樹
    k.box(3.0, 0.62, 0.8, "trim", { at: [0, 0.1, 3.7], shade: 0.95 }); k.steps(1.4, 0.55, 0.8, "trim", { at: [0, 0.08, 4.05], n: 3 }); k.mirror(() => { k.box(0.5, 1.15, 0.5, "trim", { at: [1.45, 0.1, 3.85], shade: 1.15 }); k.hip(0.66, 0.3, 0.66, "trim", { at: [1.45, 1.24, 3.85], shade: 1.3 }); });
    k.in({ at: [0.5, 0.1, 5.65], turn: [0, 0.5, 0] }, () => { k.slab([[-0.95, 0.42], [-0.6, 0], [0.6, 0], [1.0, 0.46], [0.6, 0.26], [-0.6, 0.24]], 0.52, "wood", { bevel: 0.03, shade: 0.6 }); k.lathe([[0.2, 0], [0.17, 0.5], [0.09, 0.86]], "cloth", { at: [0.1, 0.22, 0], n: 7, shade: 1.1 }); k.ball(0.11, "cloth", { at: [0.1, 1.02, 0], n: 7, shade: 1.1 }); k.box(0.6, 0.22, 0.34, "cloth", { at: [0.52, 0.24, 0], shade: 1.05 }); }); // 小船、白衣人
  },
  prop1(k) {
    rock(k, 0.8, 0.42, [0, 0.05, 0], { n: 7, tip: 0.7 }); k.box(0.62, 1.2, 0.34, "trim", { at: [0, 0.3, 0.12], shade: 0.85, surf: "rock" }); for (let i = 0; i < 5; i++) k.box(0.4 - (i * 7 % 3) * 0.08, 0.05, 0.03, "dark", { at: [-0.02, 0.58 + i * 0.16, 0.3], bevel: 0 });
    k.beam([0, 0.3, -0.1], [-0.06, 3.3, -0.1], 0.16, "wood", { shade: 0.6 }); k.pipe([[-0.06, 3.2, -0.1], [0.1, 3.6, 0.0], [0.55, 3.62, 0.1], [0.8, 3.3, 0.12]], 0.06, "metal", { sides: 5, n: 10, shade: 1.4 }); chain(k, [0.8, 3.24, 0.12], 3);
    k.in({ at: [0.8, 2.1, 0.12] }, () => { k.tube(0.24, 0.26, 0.1, "metal", { n: 6, shade: 1.4 }); k.tube(0.16, 0.18, 0.46, "glow", { at: [0, 0.1, 0], n: 6 }); k.around(6, 0.21, () => k.box(0.04, 0.48, 0.04, "metal", { at: [0, 0.09, 0], bevel: 0, shade: 1.4 })); k.tube(0.06, 0.3, 0.24, "metal", { at: [0, 0.56, 0], n: 6, shade: 1.4 }); }); moss(k, -0.2, 0.42, 0.33, 0.26);
  },
  prop2(k) {
    k.box(3.0, 0.28, 1.7, "second", { shade: 1.4 }); k.hip(2.6, 0.86, 1.24, "main", { at: [0, 0.27, 0], flat: 0.92 }); k.box(2.8, 0.2, 1.42, "trim", { at: [0.1, 1.1, 0.06], turn: [0, 0.05, 0], shade: 0.95, surf: "rock" }); k.hip(2.5, 0.3, 1.1, "trim", { at: [0.1, 1.28, 0.06], turn: [0, 0.05, 0], shade: 1.0, surf: "rock" });
    for (const x of [-0.8, 0, 0.8]) k.pane({ x, w: 0.46, h: 0.56, shape: "pointed" }, 0.05, "dark", { at: [0, 0.4, 0.62] });
    thorn(k, [[-1.5, 0.1, 0.8], [-1.15, 0.9, 0.78], [-0.6, 1.6, 0.4], [0.1, 1.72, 0.1], [0.7, 1.5, 0.5], [1.1, 0.9, 0.8], [1.45, 0.2, 0.82]], 0.075, "metal", 4.5); thorn(k, [[1.5, 0.2, -0.6], [1.2, 1.2, -0.5], [0.5, 1.75, -0.1], [-0.3, 1.66, 0.3], [-0.9, 1.2, 0.74], [-1.3, 0.4, 0.86]], 0.06, "metal", 4.5);
    for (const [x, y, z] of [[-0.55, 1.68, 0.44], [0.72, 1.6, 0.52], [1.12, 0.96, 0.84]]) k.in({ at: [x, y, z] }, () => k.around(5, 0.06, () => k.slab([[-0.07, 0], [0.07, 0], [0.1, 0.15], [0, 0.22], [-0.1, 0.15]], 0.04, "accent", { turn: [0.6, 0, 0], bevel: 0, shade: 1.5 })));
  },
};
