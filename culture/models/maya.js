// 瑪雅：層層後退的基座、陡直的階梯、疊澀拱、方塊狀的象形文字，和高聳的屋脊。
const glyphRow = (k, n, size, at, role = "accent", turn = [0, 0, 0]) => k.in({ at, turn }, () => { for (let i = 0; i < n; i++) k.glyph(size * 0.94, role, { at: [(i - (n - 1) / 2) * size, 0, 0] }); });
// 大面具：方眼、鉤鼻、耳飾
const mask = (k, s, at, turn = [0, 0, 0]) => k.in({ at, turn, scale: s }, () => {
  k.box(1.5, 1.2, 0.14, "second", { at: [0, -0.6, 0.07] }); k.box(1.2, 0.2, 0.22, "accent", { at: [0, 0.4, 0.14] });
  for (const x of [-1, 1]) { k.box(0.36, 0.3, 0.16, "trim", { at: [x * 0.36, 0, 0.2] }); k.box(0.16, 0.16, 0.1, "metal", { at: [x * 0.32, 0.04, 0.3] }); k.box(0.26, 0.5, 0.22, "accent", { at: [x * 0.84, -0.3, 0.12] }); k.tube(0.09, 0.09, 0.1, "metal", { n: 8, at: [x * 0.84, -0.05, 0.22], turn: [Math.PI / 2, 0, 0] }); }
  k.beam([0, 0.2, 0.2], [0, -0.12, 0.42], 0.2, "trim"); k.beam([0, -0.12, 0.42], [0, 0.02, 0.56], 0.16, "trim");
  k.box(0.8, 0.12, 0.2, "trim", { at: [0, -0.4, 0.16] }); for (const x of [-0.24, 0, 0.24]) k.box(0.12, 0.16, 0.14, "trim", { at: [x, -0.56, 0.2] });
});

export default {
  names: { base: "斜面台基與陡階", wall: "象形文字牆", window: "疊澀窗", door: "面具門", arcade: "疊澀拱廊", column: "紀年刻柱", roof: "平頂與斜簷", crown: "高聳屋脊神廟", ornament: "日名刻石", landmark: "階梯金字塔", prop1: "紀念石碑與祭壇", prop2: "香爐" },
  base(k, { w, d, h, plain }) {
    k.hip(w + 0.6, h * 0.72, d + 0.6, "main", { flat: (w + 0.1) / (w + 0.6), shade: 0.85, top: 1 });
    k.box(w + 0.3, h * 0.28, d + 0.3, "trim", { at: [0, h * 0.72, 0] }); // 上緣突出的一圈
    for (const s of [-1, 1]) k.box(w + 0.42, h * 0.1, 0.1, "accent", { at: [0, h * 0.56, s * (d / 2 + 0.2)], bevel: 0 });
    if (plain) return;
    k.steps(3, h, 2, "trim", { at: [0, 0, d / 2], n: Math.max(4, Math.round(h / 0.22)) });
    for (const s of [-1, 1]) k.slab([[0, 0], [2, 0], [2, h * 0.18], [0.12, h], [0, h]], 0.4, "main", { at: [s * 1.7, 0, d / 2], turn: [0, -Math.PI / 2, 0] }); // 階梯兩側的斜護牆
  },
  wall(k) {
    k.box(4, 4, 0.5, "main"); k.box(4, 0.4, 0.6, "second", { at: [0, 0, 0.05] });
    k.box(4, 0.8, 0.54, "accent", { at: [0, 3.05, 0.01], surf: "plaster", shade: 0.8 });
    glyphRow(k, 5, 0.76, [0, 3.45, 0.28], "trim");
    k.box(4, 0.18, 0.66, "trim", { at: [0, 2.95, 0.06] }); k.box(4, 0.24, 0.7, "trim", { at: [0, 3.76, 0.08] });
    for (const x of [-1.55, 1.55]) k.box(0.6, 2.3, 0.6, "main", { at: [x, 0.5, 0.05] });
    k.box(2.2, 2.1, 0.06, "second", { at: [0, 0.7, 0.26] }); // 中間留平，紋飾會掛在這裡
  },
  window(k) {
    const o = { y: 0.9, w: 1.3, h: 1.25, shape: "step", rise: 0.7 };
    k.wall(4, 4, 0.5, "main", { openings: [o] }); k.pane(o, 0.06, "dark", { at: [0, 0, -0.18] });
    k.frame(o, 0.18, 0.2, "trim", { at: [0, 0, 0.27] }); k.box(4, 0.4, 0.6, "second", { at: [0, 0, 0.05] });
    k.box(4, 0.22, 0.66, "trim", { at: [0, 2.5, 0.06] }); k.box(4, 0.26, 0.7, "trim", { at: [0, 3.74, 0.08] });
    for (const x of [-1.42, 1.42]) k.in({ at: [x, 1.5, 0.25] }, () => { k.box(0.8, 0.8, 0.08, "accent", { at: [0, -0.4, 0.04], surf: "plaster" }); k.glyph(0.72, "trim", { at: [0, 0, 0.08] }); });
    for (let i = 0; i < 7; i++) k.box(0.34, i % 2 ? 0.45 : 0.75, 0.12, i % 2 ? "accent" : "second", { at: [(i - 3) * 0.54, 2.84, 0.3], surf: "plain" }); // 回紋般的突塊
  },
  door(k) {
    const o = { w: 1.6, h: 2.5, shape: "step", rise: 0.8 };
    k.wall(4, 4, 0.5, "main", { openings: [o] }); k.pane(o, 0.06, "dark", { at: [0, 0, -0.18] });
    k.frame(o, 0.24, 0.26, "trim", { at: [0, 0, 0.27] }); k.box(4, 0.26, 0.7, "trim", { at: [0, 3.74, 0.08] });
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) k.glyph(0.72, "second", { at: [s * 1.5, 0.55 + i * 0.8, 0.25] });
    mask(k, 0.92, [0, 3.1, 0.24]);
    for (const s of [-1, 1]) k.box(0.5, 1, 0.2, "second", { at: [s * 1.6, 2.65, 0.28] });
  },
  arcade(k) {
    const o = { w: 2.7, h: 3.2, shape: "step", rise: 1.6 };
    k.wall(4, 4, 0.6, "main", { openings: [o] }); k.frame(o, 0.16, 0.74, "trim");
    for (const s of [-1, 1]) { k.box(0.66, 0.4, 0.86, "second", { at: [s * 1.67, 0, 0] }); for (const z of [1, -1]) k.glyph(0.54, "accent", { at: [s * 1.7, 2.6, z * 0.3], turn: [0, z > 0 ? 0 : Math.PI, 0] }); }
    k.box(4, 0.26, 0.86, "trim", { at: [0, 3.74, 0] });
  },
  column(k) {
    k.box(1.1, 0.35, 1.1, "second"); k.box(0.86, 3.1, 0.86, "main", { at: [0, 0.35, 0] });
    for (let f = 0; f < 4; f++) k.in({ turn: [0, f * Math.PI / 2, 0] }, () => { for (let i = 0; i < 4; i++) k.glyph(0.68, "second", { at: [0, 0.8 + i * 0.74, 0.42], d: 0.06 }); });
    k.box(1, 0.2, 1, "accent", { at: [0, 3.45, 0], surf: "plaster" }); k.box(1.15, 0.35, 1.15, "trim", { at: [0, 3.65, 0] });
  },
  roof(k, { w, d }) {
    k.hip(w + 1, 1.5, d + 1, "main", { flat: 0.84 }); k.box(w + 1.2, 0.26, d + 1.2, "trim", { at: [0, -0.1, 0] });
    k.box(w * 0.84 + 0.7, 0.3, d * 0.84 + 0.7, "trim", { at: [0, 1.5, 0] });
    for (const z of [-1, 1]) { const n = Math.floor(w / 1.5); for (let i = 0; i < n; i++) k.in({ at: [(i - (n - 1) / 2) * 1.5, 0.78, z * (d / 2 + 0.36)], turn: [z > 0 ? -0.24 : 0.24, z > 0 ? 0 : Math.PI, 0] }, () => { if (i % 2) k.box(0.9, 0.8, 0.1, "accent", { at: [0, -0.4, 0.04], surf: "plaster" }); else k.glyph(1.05, "accent", {}); }); }
    // 屋脊：一片直立的石牆，中間鏤空
    const n = Math.max(2, Math.round(w * 0.6 / 1.1)), W = n * 1.1 + 0.4, holes = [];
    for (let j = 0; j < 2; j++) for (let i = 0; i < n; i++) holes.push({ x: (i - (n - 1) / 2) * 1.1, y: 0.5 + j * 1.15, w: 0.6, h: 0.75, shape: "trap" });
    k.slab([[-W / 2, 0], [W / 2, 0], [W / 2 - 0.25, 2.8], [-W / 2 + 0.25, 2.8]], 0.6, "second", { at: [0, 1.8, 0], holes, surf: "stone" });
    k.box(W, 0.24, 0.9, "trim", { at: [0, 1.8, 0] }); k.box(W - 0.2, 0.26, 0.9, "trim", { at: [0, 4.55, 0] });
  },
  crown(k) {
    k.box(4.2, 0.5, 4.2, "second"); k.box(3.7, 0.4, 3.7, "trim", { at: [0, 0.5, 0] });
    const o = { w: 1.1, h: 1.9, shape: "step", rise: 0.6 };
    k.box(3.2, 2.7, 2.9, "main", { at: [0, 0.9, -0.1] }); k.pane(o, 0.06, "dark", { at: [0, 0.9, 1.37] }); k.frame(o, 0.18, 0.2, "trim", { at: [0, 0.9, 1.38] });
    k.box(3.5, 0.2, 3.2, "trim", { at: [0, 3.0, -0.1] }); k.hip(3.5, 1.1, 3.2, "main", { flat: 0.82, at: [0, 3.6, -0.1] }); mask(k, 0.9, [0, 4.15, 1.4], [-0.2, 0, 0]);
    // 屋脊往上收三段
    for (let j = 0; j < 3; j++) { const W = 2.9 - j * 0.4, y = 4.7 + j * 1.6; k.wall(W, 1.6, 0.9 - j * 0.12, "second", { at: [0, y, -0.4], openings: [-1, 0, 1].map((i) => ({ x: i * W * 0.29, y: 0.42, w: 0.4, h: 0.72, shape: "trap" })) }); k.box(W + 0.24, 0.22, 1.1 - j * 0.12, "trim", { at: [0, y + 1.42, -0.4] }); }
    k.box(1.3, 0.9, 0.24, "accent", { at: [0, 7.2, 0.08], surf: "plaster" }); k.glyph(0.95, "trim", { at: [0, 7.65, 0.2] });
    for (const x of [-0.8, 0, 0.8]) k.box(0.4, 0.5, 0.5, "trim", { at: [x, 9.5, -0.4] });
  },
  ornament(k) {
    k.box(1.9, 1.9, 0.14, "second", { at: [0, -0.95, 0.07] });
    k.glyph(1.05, "accent", { at: [0, 0, 0.14], d: 0.14 });
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { const a = (i - 1.5) * 0.48; k.glyph(0.42, "accent", { at: [a, s * 0.72, 0.14], d: 0.09 }); if (i === 1 || i === 2) k.glyph(0.42, "accent", { at: [s * 0.74, a, 0.14], d: 0.09 }); }
  },
  landmark(k) {
    let y = 0;
    for (let i = 0; i < 6; i++) { const s = 11 - i * 1.55, h = 1.35; k.hip(s, h * 0.76, s, "main", { flat: (s - 0.4) / s, at: [0, y, 0], shade: 0.86, top: 1 }); k.box(s - 0.16, h * 0.24, s - 0.16, "trim", { at: [0, y + h * 0.76, 0] }); y += h; }
    k.steps(2.3, y, 4.9, "trim", { at: [0, 0, 1.55], n: 30, bevel: 0 });
    for (const s of [-1, 1]) k.beam([s * 1.32, -0.1, 6.35], [s * 1.32, y - 0.1, 1.5], 0.34, "main", { d: 0.5 });
    k.in({ at: [0, y, -0.1], scale: 0.72 }, () => this.crown(k));
    for (const s of [-1, 1]) mask(k, 0.8, [s * 2.7, 2.1, 4.35]);
  },
  prop1(k) {
    k.box(1.5, 0.3, 0.9, "second", { at: [0, 0, -0.6] }); k.slab([[-0.55, 0], [0.55, 0], [0.6, 2.3], [0.35, 2.65], [-0.35, 2.65], [-0.6, 2.3]], 0.4, "main", { at: [0, 0.3, -0.6] });
    for (let j = 0; j < 4; j++) for (const x of [-0.26, 0.26]) k.glyph(0.5, "second", { at: [x, 0.72 + j * 0.54, -0.4], d: 0.06 });
    k.tube(0.62, 0.68, 0.42, "trim", { n: 12, at: [0, 0, 0.75] }); k.around(8, 0.66, () => k.box(0.28, 0.2, 0.06, "accent", { at: [0, 0.1, 0], bevel: 0 })); 
  },
  prop2(k) {
    k.tube(0.42, 0.5, 0.2, "second", { n: 10 }); k.lathe([[0.3, 0.2], [0.24, 0.5], [0.34, 0.8], [0.52, 1.15], [0.56, 1.3], [0.44, 1.3], [0.36, 1.1]], "accent", { n: 12, surf: "plaster" });
    k.around(6, 0.43, () => k.tube(0.02, 0.08, 0.16, "trim", { n: 5, at: [0, 0.95, 0], turn: [Math.PI / 2, 0, 0] })); mask(k, 0.42, [0, 0.72, 0.28]);
    k.ball(0.36, "dark", { n: 8, at: [0, 0.98, 0], squash: 0.5 }); k.flame(0.75, { at: [0, 1.2, 0] }); k.flame(0.45, { at: [0.16, 1.2, 0.1] }); k.flame(0.5, { at: [-0.15, 1.2, -0.06] });
  },
};
