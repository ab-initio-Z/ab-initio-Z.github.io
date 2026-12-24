// 波希米亞河城：淡粉灰泥、彩繪菱格、紅瓦、巴洛克渦卷，彩塔配銅綠洋蔥頂。
const TAU = Math.PI * 2;
const rhomb = (w, h) => [[0, -h / 2], [w / 2, 0], [0, h / 2], [-w / 2, 0]];
// 一直條彩繪菱格
const painted = (k, x, y, h, n, z) => { for (let i = 0; i < n; i++) k.slab(rhomb(0.42, h / n - 0.05), 0.05, i % 2 ? "accent" : "second", { at: [x, y + (i + 0.5) * h / n, z], bevel: 0 }); };
// 排成一列：把長度分成接近 each 的等份
const along = (length, each, draw) => { const n = Math.max(1, Math.round(length / each)); for (let i = 0; i < n; i++) draw((i + 0.5) * length / n - length / 2, i); };
const plinth = (k) => { k.box(4, 0.42, 0.62, "trim", { surf: "rubble", shade: 0.72, at: [0, 0, 0.04] }); };
const cornice = (k) => { k.box(4, 0.16, 0.66, "trim", { at: [0, 3.62, 0.06] }); k.box(4, 0.24, 0.8, "trim", { at: [0, 3.76, 0.1] }); };
// 洋蔥頂和小燈籠亭
function onion(k, r, y) {
  k.lathe([[r * 1.12, 0], [r * 1.16, r * 0.14], [r * 0.86, r * 0.42], [r * 0.98, r * 0.8], [r * 0.92, r * 1.12], [r * 0.6, r * 1.45], [r * 0.4, r * 1.66]], "metal", { at: [0, y, 0], n: 12, shade: 0.8, top: 1.15, surf: "patina" });
  k.tube(r * 0.5, r * 0.5, r * 0.12, "trim", { at: [0, y + r * 1.64, 0], n: 8 });
  k.around(6, r * 0.34, () => k.box(r * 0.09, r * 0.6, r * 0.09, "trim", { bevel: 0 }), 0);
  k.in({ at: [0, y + r * 1.75, 0] }, () => { k.around(6, r * 0.34, () => k.box(r * 0.1, r * 0.62, r * 0.1, "trim", { bevel: 0 })); k.tube(r * 0.24, r * 0.24, r * 0.6, "dark", { n: 6 }); });
  k.lathe([[r * 0.52, 0], [r * 0.5, r * 0.1], [r * 0.3, r * 0.28], [r * 0.34, r * 0.46], [r * 0.12, r * 0.72], [0.03, r * 1.5]], "metal", { at: [0, y + r * 2.35, 0], n: 8, shade: 0.85, top: 1.2, surf: "patina" });
  k.ball(r * 0.11, "accent", { at: [0, y + r * 3.8, 0], n: 8 });
}
// 環形拱廊陽台
function balcony(k, r, y, n = 10) {
  k.lathe([[r - 0.35, 0], [r + 0.1, 0.42], [r + 0.16, 0.6]], "trim", { at: [0, y, 0], n: 16 });
  k.around(n, r - 0.02, () => { k.tube(0.09, 0.11, 1.35, "trim", { at: [0, y + 0.6, 0], n: 6 }); k.box(0.3, 0.12, 0.3, "trim", { at: [0, y + 1.93, 0], bevel: 0 }); });
  k.lathe([[r - 0.02, 0], [r - 0.02, 0.44]], "second", { at: [0, y + 0.6, 0], n: 16 });
  k.lathe([[r - 0.1, 0.44], [r + 0.05, 0.44], [r + 0.05, 0.54], [r - 0.1, 0.54]], "accent", { at: [0, y + 0.6, 0], n: 16 });
  k.tube(r + 0.12, r + 0.12, 0.2, "trim", { at: [0, y + 2.04, 0], n: 16 });
}
// 圓塔身上斜放的彩繪格
const lattice = (k, r, y, n, rows) => { for (let j = 0; j < rows; j++) k.around(n, r, (i) => k.slab(rhomb(TAU * r / n * 0.62, 0.72), 0.05, (i + j) % 3 ? "second" : "accent", { at: [0, y + j * 0.82, 0], bevel: 0 }), j % 2 ? Math.PI / n : 0); };
// 巴洛克渦卷山牆的輪廓
const scroll = (w, h) => { const right = [[0.5, 0], [0.5, 0.16], [0.46, 0.2], [0.4, 0.24], [0.34, 0.34], [0.31, 0.46], [0.33, 0.52], [0.27, 0.56], [0.2, 0.62], [0.165, 0.74], [0.17, 0.82], [0.12, 0.92], [0.06, 0.98]]; return [...right.map(([x, y]) => [x * w, y * h]), [0, h], ...right.slice().reverse().map(([x, y]) => [-x * w, y * h])]; };

export default {
  names: { base: "河岸石駁岸", wall: "彩繪菱格牆", window: "三角楣雙扇窗", door: "渦卷斷楣門", arcade: "細柱圓拱廊", column: "彩繪柱頭圓柱", roof: "渦卷山牆紅瓦頂", crown: "拱廊陽台彩塔", ornament: "刮畫花形圓章", landmark: "河灣城堡彩塔", prop1: "橋墩石座立像", prop2: "撐篙小木船" },
  base(k, { w, d, h, plain }) {
    k.hip(w + 0.7, h * 0.84, d + 0.7, "trim", { flat: (w + 0.2) / (w + 0.7), surf: "rubble", shade: 0.46, top: 0.66 });
    k.box(w + 0.36, h * 0.17, d + 0.36, "trim", { at: [0, h * 0.83, 0], surf: "stone" });
    const drain = { w: Math.min(1.1, h * 0.8), h: h * 0.5, shape: "round" };
    for (const [length, far, turn] of [[w, d, 0], [w, d, Math.PI], [d, w, Math.PI / 2], [d, w, -Math.PI / 2]]) k.in({ turn: [0, turn, 0] }, () => along(length - 0.6, Math.max(4, length / 4), (x) => {
      if (!plain && turn === 0 && Math.abs(x) < 2.6) return;
      k.pane(drain, 0.1, "dark", { at: [x, 0.02, far / 2 + 0.26] }); k.frame(drain, 0.16, 0.24, "second", { at: [x, 0, far / 2 + 0.24], surf: "stone", shade: 0.9, bevel: 0 });
    }));
    if (plain) return;
    k.steps(3, h, 2, "trim", { at: [0, 0, d / 2], surf: "stone", shade: 0.92 });
    for (const x of [-1.7, 1.7]) { k.box(0.4, h - 0.02, 0.6, "trim", { at: [x, 0, d / 2 + 0.55], surf: "stone" }); k.slab(rhomb(0.26, h * 0.5), 0.06, "accent", { at: [x, h * 0.5, d / 2 + 0.86], bevel: 0 }); }
  },
  wall(k) {
    k.box(4, 4, 0.5, "main"); plinth(k); cornice(k);
    k.mirror(() => { painted(k, 1.62, 0.5, 3.05, 5, 0.265); k.box(0.07, 3.1, 0.07, "trim", { at: [1.33, 0.47, 0.25], bevel: 0 }); k.box(0.07, 3.1, 0.07, "trim", { at: [1.92, 0.47, 0.25], bevel: 0 }); });
    k.box(2.6, 0.07, 0.07, "accent", { at: [0, 3.4, 0.25], bevel: 0 }); k.box(2.6, 0.07, 0.07, "accent", { at: [0, 0.6, 0.25], bevel: 0 });
  },
  window(k) {
    const o = { y: 0.95, w: 1.5, h: 1.95 };
    k.wall(4, 4, 0.5, "main", { openings: [o] }); plinth(k); cornice(k);
    k.pane(o, 0.08, "dark", { at: [0, 0, -0.1] });
    k.frame(o, 0.18, 0.26, "trim", { at: [0, 0, 0.24] });
    for (const x of [-0.375, 0.375]) k.box(0.55, 0.62, 0.03, "glow", { at: [x, 1.08, -0.045], bevel: 0, shade: 0.7 });
    k.box(0.12, 1.95, 0.12, "trim", { at: [0, 0.95, 0.02], bevel: 0 }); for (const y of [1.72, 2.3]) k.box(1.5, 0.08, 0.1, "trim", { at: [0, y, 0.015], bevel: 0 });
    k.box(2.2, 0.16, 0.5, "trim", { at: [0, 0.66, 0.3] }); k.mirror(() => k.box(0.2, 0.26, 0.3, "accent", { at: [0.78, 0.42, 0.3] }));
    k.box(2.24, 0.14, 0.42, "trim", { at: [0, 3.02, 0.32] }); k.gable(2.3, 0.42, 0.34, "trim", { at: [0, 3.16, 0.32] }); k.tube(0.1, 0.1, 0.06, "accent", { at: [0, 3.3, 0.48], turn: [Math.PI / 2, 0, 0], n: 8 });
    k.mirror(() => painted(k, 1.62, 0.5, 3.05, 5, 0.265));
  },
  door(k) {
    const o = { w: 1.7, h: 2.65, shape: "round" };
    k.wall(4, 4, 0.5, "main", { openings: [o] }); cornice(k);
    k.pane({ w: 1.7, h: 2.65, shape: "round" }, 0.12, "wood", { at: [0, 0, -0.08], surf: "plank" });
    k.pane({ y: 1.92, w: 1.5, h: 0.64, shape: "round", rise: 0.6 }, 0.06, "glow", { at: [0, 0, 0.01], shade: 0.8 });
    for (let i = 1; i < 6; i++) { const a = i * Math.PI / 6; k.beam([0, 1.92, 0.06], [Math.cos(a) * 0.74, 1.92 + Math.sin(a) * 0.6, 0.06], 0.05, "trim", { bevel: 0 }); }
    k.box(1.7, 0.1, 0.12, "trim", { at: [0, 1.86, 0.03], bevel: 0 });
    for (const x of [-0.42, 0.42]) { k.slab(rhomb(0.52, 0.8), 0.06, "accent", { at: [x, 1.28, 0.01], bevel: 0 }); k.box(0.56, 0.42, 0.06, "wood", { at: [x, 0.24, 0.01], bevel: 0, shade: 1.25 }); }
    k.box(0.07, 1.9, 0.1, "wood", { at: [0, 0, 0.02], bevel: 0, shade: 0.7 }); k.mirror(() => k.ball(0.05, "metal", { at: [0.12, 1.05, 0.05], n: 6 }));
    k.frame(o, 0.2, 0.24, "trim", { at: [0, 0, 0.3] });
    k.mirror(() => { // 壁柱和往外捲的斷楣
      k.box(0.42, 0.5, 0.46, "trim", { at: [1.42, 0, 0.42], surf: "stone", shade: 0.9 }); k.box(0.3, 2.1, 0.3, "second", { at: [1.42, 0.5, 0.36] }); k.box(0.46, 0.24, 0.46, "trim", { at: [1.42, 2.6, 0.42] });
      k.pipe([[1.72, 2.98, 0.42], [1.5, 3.16, 0.42], [1.1, 3.24, 0.42], [0.72, 3.4, 0.42], [0.48, 3.62, 0.42]], 0.12, "trim", { sides: 6 });
      k.spiral(0.24, 1.3, 0.075, "trim", { at: [0.44, 3.5, 0.44], hand: -1 });
    });
    k.box(3.5, 0.16, 0.52, "trim", { at: [0, 2.82, 0.4] });
    k.slab([[-0.24, -0.34], [0.24, -0.34], [0.3, 0.1], [0, 0.36], [-0.3, 0.1]], 0.2, "accent", { at: [0, 3.34, 0.36] });
    k.box(2.4, 0.12, 0.62, "trim", { at: [0, 0, 0.62], surf: "stone" });
  },
  arcade(k) {
    k.wall(4, 1.78, 0.62, "main", { openings: [{ w: 3, h: 1.46, shape: "round", rise: 1.44 }], at: [0, 2.0, 0] });
    k.box(4, 0.24, 0.9, "trim", { at: [0, 3.76, 0] });
    for (const z of [-0.33, 0.33]) { k.frame({ w: 3, h: 1.46, shape: "round", rise: 1.44 }, 0.16, 0.1, "trim", { at: [0, 2.0, z], bevel: 0 }); for (const x of [-1.72, 1.72]) k.slab(rhomb(0.4, 0.7), 0.05, "accent", { at: [x, 3.3, z], bevel: 0 }); k.box(0.34, 0.5, 0.14, "accent", { at: [0, 3.3, z] }); }
    for (const x of [-1.72, 1.72]) { k.box(0.56, 0.3, 0.72, "trim", { at: [x, 0, 0], surf: "stone", shade: 0.9 }); k.lathe([[0.25, 0], [0.26, 0.1], [0.19, 0.18], [0.2, 0.7], [0.16, 1.4], [0.24, 1.5]], "second", { at: [x, 0.3, 0], n: 10 }); k.box(0.56, 0.22, 0.72, "trim", { at: [x, 1.79, 0] }); }
  },
  column(k) {
    k.box(1.02, 0.3, 1.02, "trim", { surf: "stone", shade: 0.88 }); k.lathe([[0.46, 0], [0.47, 0.12], [0.37, 0.24], [0.38, 1.1], [0.31, 2.56], [0.38, 2.64], [0.36, 2.76]], "second", { at: [0, 0.3, 0], n: 12 });
    k.tube(0.395, 0.405, 0.16, "accent", { at: [0, 1.02, 0], n: 12 }); k.tube(0.36, 0.37, 0.1, "accent", { at: [0, 2.2, 0], n: 12 });
    k.around(8, 0.385, (i) => k.slab(rhomb(0.2, 0.5), 0.04, i % 2 ? "accent" : "main", { at: [0, 1.6, -0.01], bevel: 0 }));
    k.tube(0.56, 0.34, 0.44, "main", { at: [0, 3.04, 0], n: 8 });
    k.around(4, 0.44, () => { k.spiral(0.17, 1.2, 0.05, "accent", { at: [0.22, 3.3, 0.06] }); k.spiral(0.17, 1.2, 0.05, "accent", { at: [-0.22, 3.3, 0.06], hand: -1 }); });
    k.box(1.2, 0.26, 1.2, "trim", { at: [0, 3.48, 0] }); k.box(1.08, 0.26, 1.08, "trim", { at: [0, 3.74, 0], bevel: 0.02 });
  },
  roof(k, { w, d }) {
    const h = Math.min(w * 0.66, 7.6), z = d / 2 + 0.12;
    k.gable(w + 1.1, h, d - 0.1, "roof"); k.box(0.3, 0.2, d - 0.1, "roof", { at: [0, h - 0.13, 0], shade: 0.75, surf: "plain" });
    k.mirror(() => k.box(0.22, 0.24, d + 0.1, "trim", { at: [w / 2 + 0.5, -0.12, 0] }));
    for (const s of [1, -1]) k.in({ turn: [0, s > 0 ? 0 : Math.PI, 0] }, () => { // 兩端的渦卷山牆，比屋頂高一點
      const W = w + 0.9, H = h * 1.16;
      k.slab(scroll(W, H), 0.36, "main", { at: [0, 0, z] });
      k.slab(scroll(W, H), 0.12, "trim", { at: [0, 0, z + 0.2], holes: [scroll(W * 0.93, H * 0.93).map(([x, y]) => [x, y + H * 0.02])], bevel: 0 });
      k.box(W + 0.24, 0.24, 0.62, "trim", { at: [0, -0.06, z] }); k.box(W * 0.62, 0.14, 0.52, "trim", { at: [0, H * 0.5, z + 0.05] });
      k.mirror(() => k.spiral(W * 0.075, 1.4, W * 0.018, "accent", { at: [W * 0.39, H * 0.13 + 0.12, z + 0.2] }));
      const o = { y: H * 0.13, w: W * 0.13, h: H * 0.27, shape: "round" };
      k.pane(o, 0.06, "dark", { at: [0, 0, z + 0.19] }); k.frame(o, W * 0.025, 0.16, "trim", { at: [0, 0, z + 0.22], bevel: 0 });
      k.ring(W * 0.045, W * 0.014, "accent", { at: [0, H * 0.7, z + 0.2], n: 12, sides: 4 }); k.ball(W * 0.03, "metal", { at: [0, H, z], n: 8 });
    });
    // 兩側的小老虎窗
    k.mirror(() => along(d - 2, 3.6, (at) => k.in({ at: [(w + 1.1) / 2 * 0.62, h * 0.38 - 0.35, at], turn: [0, Math.PI / 2, 0] }, () => { k.box(0.8, 0.95, 1, "main", { at: [0, 0, 0.1] }); k.box(0.46, 0.5, 0.05, "dark", { at: [0, 0.32, 0.61], bevel: 0 }); k.gable(1.1, 0.5, 1.5, "roof", { at: [0, 0.94, 0] }); })));
    if (d > 5) k.in({ at: [w * 0.16, h * 0.62, -d * 0.22] }, () => { k.box(0.62, h * 0.38 + 0.5, 0.62, "second"); k.box(0.8, 0.18, 0.8, "trim", { at: [0, h * 0.38 + 0.5, 0] }); });
  },
  crown(k) {
    k.box(4.4, 0.4, 4.4, "trim"); k.hip(4.3, 0.7, 4.3, "roof", { at: [0, 0.4, 0], flat: 0.82 });
    k.tube(1.72, 1.8, 3.1, "main", { at: [0, 0.9, 0], n: 16 }); lattice(k, 1.75, 1.75, 12, 3); k.tube(1.84, 1.84, 0.16, "trim", { at: [0, 1.2, 0], n: 16 });
    balcony(k, 2.0, 3.7); k.tube(1.35, 1.35, 1.8, "main", { at: [0, 4.2, 0], n: 12 });
    k.around(5, 1.35, () => k.pane({ w: 0.42, h: 0.95, shape: "round" }, 0.06, "dark", { at: [0, 4.55, -0.03] }));
    k.lathe([[2.3, 0], [1.75, 0.5], [1.42, 1.1]], "roof", { at: [0, 5.92, 0], n: 16, shade: 0.8, top: 1.1 });
    k.tube(1.18, 1.18, 0.85, "second", { at: [0, 6.95, 0], n: 12 }); k.around(4, 1.17, () => { k.tube(0.3, 0.3, 0.07, "trim", { at: [0, 7.38, 0], turn: [Math.PI / 2, 0, 0], n: 12 }); k.box(0.05, 0.24, 0.1, "dark", { at: [0, 7.38, 0.05], bevel: 0 }); });
    onion(k, 1.18, 7.78);
  },
  ornament(k) {
    k.tube(1.02, 1.02, 0.14, "second", { turn: [Math.PI / 2, 0, 0], n: 24 }); k.ring(1.02, 0.08, "trim", { at: [0, 0, 0.12], square: true, d: 0.24, bevel: 0 });
    for (let i = 0; i < 12; i++) k.slab(rhomb(0.2, 0.3), 0.08, "accent", { at: [Math.cos(i * TAU / 12) * 0.79, Math.sin(i * TAU / 12) * 0.79, 0.16], turn: [0, 0, i * TAU / 12 - Math.PI / 2], bevel: 0 });
    k.ring(0.6, 0.03, "trim", { at: [0, 0, 0.16], n: 20, sides: 4 });
    for (let i = 0; i < 6; i++) k.slab([[0, 0.12], [0.15, 0.3], [0.12, 0.46], [0, 0.55], [-0.12, 0.46], [-0.15, 0.3]], 0.12, "accent", { at: [0, 0, 0.19], turn: [0, 0, i * TAU / 6], bevel: 0.02 });
    k.ball(0.13, "trim", { at: [0, -0.13, 0.22], n: 8 });
  },
  landmark(k) {
    k.tube(5.6, 6.3, 0.9, "trim", { n: 12, surf: "rubble", shade: 0.42, top: 0.62, rough: 0.12 }); k.tube(3.6, 4.6, 1.3, "trim", { at: [-1.4, 0.8, 0], n: 9, surf: "rubble", shade: 0.46, top: 0.7, rough: 0.14 });
    k.in({ at: [-1.6, 1.95, 0] }, () => { // 彩塔
      k.tube(2.15, 2.4, 5.2, "main", { n: 16 }); lattice(k, 2.24, 0.75, 14, 5); k.tube(2.42, 2.46, 0.3, "trim", { n: 16 }); k.tube(2.3, 2.3, 0.16, "trim", { at: [0, 4.4, 0], n: 16 });
      balcony(k, 2.5, 4.85, 12); k.tube(1.75, 1.75, 1.9, "main", { at: [0, 5.3, 0], n: 12 }); k.around(6, 1.75, () => k.pane({ w: 0.48, h: 1, shape: "round" }, 0.06, "dark", { at: [0, 5.65, -0.04] }));
      k.lathe([[2.85, 0], [2.1, 0.65], [1.75, 1.35]], "roof", { at: [0, 7.08, 0], n: 16, shade: 0.8, top: 1.1 });
      k.tube(1.42, 1.42, 1, "second", { at: [0, 8.35, 0], n: 12 }); k.around(4, 1.41, () => k.tube(0.36, 0.36, 0.07, "trim", { at: [0, 8.86, 0], turn: [Math.PI / 2, 0, 0], n: 12 }));
      onion(k, 1.42, 9.32);
    });
    k.in({ at: [2.9, 0.8, -0.3] }, () => { // 靠著塔的宮殿
      k.box(4.2, 3.6, 4.2, "second"); k.box(4.4, 0.2, 4.4, "trim", { at: [0, 3.5, 0] }); k.box(4.36, 0.4, 4.36, "trim", { surf: "rubble", shade: 0.72 });
      k.in({ at: [0, 3.7, 0], turn: [0, 0, 0] }, () => { k.gable(4.9, 2.7, 4.2, "roof"); for (const z of [-2.14, 2.14]) { k.slab(scroll(4.7, 3.1), 0.26, "main", { at: [0, 0, z] }); k.tube(0.3, 0.3, 0.4, "accent", { at: [0, 1.4, z - 0.2], turn: [Math.PI / 2, 0, 0], n: 8 }); } });
      for (const turn of [0, Math.PI / 2, Math.PI]) k.in({ turn: [0, turn, 0] }, () => { for (const x of [-1.3, 0, 1.3]) for (const y of [0.75, 2.2]) { k.box(0.66, 0.95, 0.12, "trim", { at: [x, y, 2.12], bevel: 0 }); k.box(0.44, 0.72, 0.08, "dark", { at: [x, y + 0.11, 2.16], bevel: 0 }); } });
    });
    k.in({ at: [1.5, 0, 4.6] }, () => { k.wall(4.6, 1.5, 1.2, "trim", { surf: "stone", shade: 0.85, openings: [{ w: 1.7, h: 1.1, shape: "round", x: -1 }, { w: 1.7, h: 1.1, shape: "round", x: 1 }] }); k.box(4.8, 0.16, 1.4, "trim", { at: [0, 1.5, 0] }); });
  },
  prop1(k) {
    k.box(1.7, 0.4, 1.7, "trim", { surf: "rubble", shade: 0.68 }); k.box(1.3, 1.05, 1.3, "trim", { at: [0, 0.4, 0], surf: "stone", shade: 0.9 }); k.box(1.52, 0.18, 1.52, "trim", { at: [0, 1.43, 0] });
    for (let i = 0; i < 4; i++) k.in({ turn: [0, i * TAU / 4, 0] }, () => k.slab(rhomb(0.62, 0.7), 0.08, "accent", { at: [0, 0.93, 0.66], bevel: 0 }));
    k.lathe([[0.42, 0], [0.4, 0.3], [0.27, 0.95], [0.32, 1.35], [0.14, 1.5]], "second", { at: [0, 1.6, 0], n: 9, shade: 0.8, top: 1.05 }); k.ball(0.18, "second", { at: [0, 3.05, 0], n: 8 }); // 披斗篷的守橋人
    k.pipe([[0.3, 2.8, 0], [0.48, 2.45, 0.2], [0.42, 2.3, 0.42]], 0.08, "second", { sides: 5 }); k.box(0.05, 2, 0.05, "metal", { at: [0.44, 1.6, 0.46], bevel: 0 }); k.in({ at: [0.44, 3.55, 0.46] }, () => k.tube(0.02, 0.12, 0.3, "accent", { n: 6 }));
  },
  prop2(k) {
    const side = [[-1.62, 0.62], [-1.2, 0.1], [1.2, 0.1], [1.66, 0.7], [1.52, 0.74], [1.1, 0.52], [-1.1, 0.48], [-1.5, 0.66]];
    k.box(2.5, 0.1, 0.72, "wood", { at: [0, 0.08, 0], bevel: 0 });
    for (const s of [-1, 1]) k.slab(side, 0.07, "wood", { at: [0, 0, s * 0.42], turn: [s * 0.22, 0, 0], surf: "plank" });
    k.box(0.1, 0.42, 0.72, "wood", { at: [-1.32, 0.24, 0], turn: [0, 0, 0.5], bevel: 0 }); k.box(0.1, 0.46, 0.72, "wood", { at: [1.36, 0.24, 0], turn: [0, 0, -0.5], bevel: 0 });
    for (const x of [-0.55, 0.45]) k.box(0.26, 0.06, 0.92, "accent", { at: [x, 0.42, 0], bevel: 0 });
    k.beam([-1.5, 0.5, 0.1], [1.2, 1.9, 0.35], 0.05, "wood", { bevel: 0 }); k.box(0.4, 0.34, 0.4, "second", { at: [0.95, 0.18, 0], surf: "cloth" }); k.in({ at: [-1.45, 0.66, 0] }, () => { k.box(0.05, 0.42, 0.05, "metal", { bevel: 0 }); k.ball(0.11, "glow", { at: [0, 0.4, 0], n: 6 }); });
  },
};
