// 哥德式：尖拱、扶壁、窗花、往上收尖的小塔。
const LANCET = { w: 1.7, h: 3.1, y: 0.45, shape: "pointed" };
const finial = (k, h, at) => k.in({ at }, () => { // 小尖塔：方柱身、四個小山牆、尖頂
  k.box(0.34, h * 0.42, 0.34, "main");
  for (let i = 0; i < 4; i++) k.in({ turn: [0, i * Math.PI / 2, 0] }, () => k.gable(0.36, 0.3, 0.06, "trim", { at: [0, h * 0.42, 0.17] }));
  k.tube(0.01, 0.23, h * 0.5, "trim", { n: 4, at: [0, h * 0.42, 0] });
  k.ball(0.055, "trim", { n: 6, at: [0, h * 0.9, 0] });
});
const crockets = (k, n, r, h, y) => { for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) { const t = (i + 0.5) / n, a = j * Math.PI / 2 + Math.PI / 4; k.tube(0, 0.1 * (1.2 - t), 0.2 * (1.2 - t), "trim", { n: 4, at: [Math.sin(a) * r * (1 - t), y + h * t, Math.cos(a) * r * (1 - t)] }); } };

export default {
  names: { base: "層疊線腳基座", wall: "扶壁牆", window: "雙格尖拱窗", door: "層層內縮的門廊", arcade: "尖拱廊", column: "束柱", roof: "陡坡石板屋頂", crown: "鏤空石尖塔", ornament: "玫瑰窗", landmark: "雙塔立面", prop1: "滴水獸石座", prop2: "祈願燭台" },
  base(k, { w, d, h, plain }) {
    k.box(w + 0.5, h * 0.3, d + 0.5, "second", { shade: 0.85 });
    k.box(w + 0.24, h * 0.45, d + 0.24, "main", { at: [0, h * 0.3, 0] });
    k.box(w, h * 0.25, d, "trim", { at: [0, h * 0.75, 0] });
    if (plain) return;
    k.steps(3.2, h, 2, "trim", { at: [0, 0, d / 2], shade: 0.92 });
    for (const s of [-1, 1]) k.box(0.34, h * 0.75, 1.5, "main", { at: [s * 1.8, 0, d / 2 + 0.75] });
  },
  wall(k) {
    k.box(4, 4, 0.5, "main");
    k.box(4, 0.35, 0.62, "second", { at: [0, 0, 0.04] });
    k.box(4, 0.16, 0.66, "trim", { at: [0, 3.78, 0.05] });
    // 盲拱：只有框和凹面，不透光。中間要留平，紋飾會掛在這裡
    for (const x of [-0.8, 0, 0.8]) { const o = { x, y: 0.6, w: 0.62, h: 2.8, shape: "pointed" }; k.pane(o, 0.03, "second", { at: [0, 0, 0.25], shade: 0.8 }); k.frame(o, 0.07, 0.08, "trim", { at: [0, 0, 0.28] }); }
    for (const x of [-1.6, 1.6]) { k.box(0.46, 2.9, 0.5, "main", { at: [x, 0, 0.32] }); k.gable(0.46, 0.55, 0.44, "trim", { at: [x, 2.9, 0.34] }); } // 扶壁，上面收成斜面
  },
  window(k) {
    k.wall(4, 4, 0.5, "main", { openings: [LANCET] });
    k.box(4, 0.35, 0.62, "second", { at: [0, 0, 0.04] });
    k.box(4, 0.16, 0.66, "trim", { at: [0, 3.78, 0.05] });
    k.pane(LANCET, 0.06, "accent", { at: [0, 0, -0.1], shade: 0.8, top: 1.3 });
    k.tracery(LANCET, "trim", { bars: 2, at: [0, 0, 0.02] });
    k.frame(LANCET, 0.16, 0.2, "trim", { at: [0, 0, 0.27] });
    k.box(2.2, 0.14, 0.24, "trim", { at: [0, 0.35, 0.34] });
    for (const x of [-1.6, 1.6]) { k.box(0.4, 3.0, 0.3, "main", { at: [x, 0, 0.32] }); k.gable(0.4, 0.45, 0.28, "trim", { at: [x, 3, 0.32] }); }
  },
  door(k) {
    const o = (t) => ({ w: 1.7 + t * 2, h: 2.75 + t * 1.1, shape: "pointed" });
    k.wall(4, 4, 0.5, "main", { openings: [o(0.2)] });
    for (let i = 0; i < 3; i++) k.frame(o(i * 0.2), 0.2, 0.3, i % 2 ? "main" : "trim", { at: [0, 0, 0.02 + i * 0.13] }); // 越外圈越突出
    k.pane({ ...o(0.02), h: 2.72 }, 0.1, "wood", { at: [0, 0, -0.12] });
    k.pane({ y: 1.95, w: 1.6, h: 0.74, shape: "pointed", rise: 0.7 }, 0.1, "accent", { at: [0, 0, -0.03], top: 1.3 });
    k.box(0.07, 1.95, 0.14, "trim", { at: [0, 0, -0.03], bevel: 0 });
    for (const s of [-1, 1]) { for (const y of [0.45, 1.4]) k.box(0.62, 0.07, 0.06, "metal", { at: [s * 0.44, y, -0.05] }); k.ring(0.08, 0.02, "metal", { at: [s * 0.2, 1.05, -0.03], n: 8 }); }
    k.gable(3.3, 1.15, 0.16, "trim", { at: [0, 2.85, 0.24] }); k.gable(2.8, 0.95, 0.1, "second", { at: [0, 2.9, 0.34] });
    k.ring(0.24, 0.05, "trim", { at: [0, 3.25, 0.4], n: 12 });
    for (const s of [-1, 1]) finial(k, 1.6, [s * 1.72, 2.3, 0.3]);
    for (const s of [-1, 1]) k.box(0.42, 2.3, 0.4, "main", { at: [s * 1.72, 0, 0.3] });
  },
  arcade(k) {
    const o = { w: 2.9, h: 3.35, shape: "pointed" };
    k.wall(4, 4, 0.5, "main", { openings: [o] });
    k.frame(o, 0.16, 0.66, "trim");
    for (const s of [-1, 1]) for (const z of [-0.24, 0.24]) { k.tube(0.09, 0.09, 1, "trim", { n: 8, at: [s * 1.66, 0, z * 1.2] }); }
    for (const s of [-1, 1]) { k.box(0.62, 0.3, 0.8, "second", { at: [s * 1.7, 0, 0] }); k.box(0.6, 0.16, 0.76, "trim", { at: [s * 1.7, 0.95, 0] }); const q = { x: s * 1.42, y: 3.05, w: 0.5, h: 0.5, shape: "circle" }; k.pane(q, 0.56, "second", { shade: 0.6 }); k.frame(q, 0.06, 0.62, "trim"); }
    k.box(4, 0.16, 0.7, "trim", { at: [0, 3.84, 0] });
  },
  column(k) {
    k.tube(0.56, 0.6, 0.3, "second", { n: 8 }); k.tube(0.44, 0.54, 0.16, "trim", { n: 8, at: [0, 0.3, 0] });
    k.tube(0.26, 0.26, 2.95, "main", { n: 8, at: [0, 0.4, 0] });
    k.around(8, 0.28, (i) => k.tube(i % 2 ? 0.07 : 0.1, i % 2 ? 0.07 : 0.1, 2.95, "trim", { n: 6, at: [0, 0.4, 0] })); // 一束細柱
    k.tube(0.44, 0.38, 0.14, "trim", { n: 8, at: [0, 1.95, 0] });
    k.tube(0.54, 0.34, 0.4, "main", { n: 8, at: [0, 3.3, 0] }); k.around(8, 0.42, () => k.ball(0.09, "trim", { n: 5, at: [0, 3.45, 0] }));
    k.box(1.05, 0.3, 1.05, "trim", { at: [0, 3.7, 0] });
  },
  roof(k, { w, d }) {
    const h = w * 0.95; // 屋脊沿著 z，正面是山牆
    k.gable(w + 0.7, h, d + 0.3, "roof");
    for (const z of [-1, 1]) {
      k.gable(w + 0.5, h - 0.15, 0.4, "main", { at: [0, 0, z * (d / 2 + 0.12)] });
      for (const s of [-1, 1]) k.beam([s * (w / 2 + 0.3), 0, z * (d / 2 + 0.2)], [0, h + 0.1, z * (d / 2 + 0.2)], 0.24, "trim", { d: 0.5 });
      const r = Math.min(1.1, w * 0.17), y = h * 0.34; // 山牆上的圓窗
      k.in({ at: [0, y, z * (d / 2 + 0.34)] }, () => { k.pane({ y: -r, w: r * 2, h: r * 2, shape: "circle" }, 0.06, "accent", { top: 1.3 }); k.ring(r, 0.09, "trim", { n: 20 }); for (let i = 0; i < 4; i++) k.box(r * 2, 0.07, 0.1, "trim", { turn: [0, 0, i * Math.PI / 4], bevel: 0, mid: true }); });
      finial(k, 1.8, [0, h - 0.1, z * (d / 2 + 0.2)]);
      for (const s of [-1, 1]) finial(k, 2.2, [s * (w / 2 + 0.05), 0, z * (d / 2 + 0.1)]);
    }
    k.box(0.16, 0.2, d, "metal", { at: [0, h - 0.08, 0] });
    for (let z = -d / 2 + 0.6; z < d / 2 - 0.3; z += 0.6) k.tube(0.01, 0.07, 0.34, "metal", { n: 4, at: [0, h + 0.1, z] }); // 屋脊的鐵花
  },
  crown(k) {
    k.box(4.1, 0.3, 4.1, "trim"); k.tube(1.75, 1.85, 2.2, "main", { n: 8, at: [0, 0.3, 0] });
    k.around(8, 1.68, () => { const o = { y: 0.6, w: 0.75, h: 1.6, shape: "pointed" }; k.pane(o, 0.1, "dark", { at: [0, 0, 0.0] }); k.frame(o, 0.09, 0.2, "trim", { at: [0, 0, 0.04] }); k.gable(1.2, 0.7, 0.12, "trim", { at: [0, 2.35, 0.1] }); });
    for (const x of [-1, 1]) for (const z of [-1, 1]) finial(k, 3.6, [x * 1.75, 0.3, z * 1.75]);
    k.tube(0.05, 1.7, 8.2, "main", { n: 8, at: [0, 2.5, 0], top: 1.15 });
    k.around(8, 0, () => k.beam([0, 2.5, 1.68], [0, 10.7, 0.04], 0.13, "trim", { bevel: 0 }), Math.PI / 8); // 八條稜線
    for (let i = 0; i < 4; i++) { const t = 0.12 + i * 0.19, r = 1.7 * (1 - t) * 0.94; k.around(8, r, () => { const q = { y: 2.5 + 8.2 * t, w: r * 0.36, h: r * 0.55, shape: "pointed" }; k.pane(q, 0.14, "dark"); }); }
    crockets(k, 9, 1.62, 8.2, 2.5);
    k.tube(0.05, 0.05, 1.1, "metal", { n: 5, at: [0, 10.6, 0] }); k.box(0.5, 0.08, 0.08, "metal", { at: [0, 11.25, 0], bevel: 0 }); k.ball(0.17, "trim", { n: 8, at: [0, 10.55, 0] });
  },
  ornament(k) {
    k.ring(0.95, 0.1, "trim", { square: true, d: 0.26, at: [0, 0, 0.13], n: 24 }); k.pane({ y: -0.9, w: 1.8, h: 1.8, shape: "circle" }, 0.06, "accent", { at: [0, 0, 0.05], top: 1.3 });
    k.ring(0.26, 0.05, "trim", { at: [0, 0, 0.12], n: 12 });
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; k.box(0.06, 0.6, 0.12, "trim", { at: [Math.cos(a) * 0.56, Math.sin(a) * 0.56, 0.12], turn: [0, 0, a - Math.PI / 2], mid: true, bevel: 0 }); k.ring(0.17, 0.035, "trim", { at: [Math.cos(a + Math.PI / 8) * 0.68, Math.sin(a + Math.PI / 8) * 0.68, 0.12], n: 10 }); }
  },
  landmark(k) {
    // 縮小的雙塔正面：中間是門和玫瑰窗，兩邊是塔
    k.box(10.4, 0.5, 5.4, "second"); k.steps(4, 0.5, 1, "trim", { at: [0, 0, 2.7] });
    k.box(3.6, 6.4, 3.4, "main", { at: [0, 0.5, -0.4] }); k.gable(3.8, 2.6, 3.2, "roof", { at: [0, 6.9, -0.5] });
    for (let i = 0; i < 3; i++) { const o = { w: 1.4 + i * 0.36, h: 2.5 + i * 0.26, shape: "pointed" }; k.frame(o, 0.18, 0.3, i % 2 ? "main" : "trim", { at: [0, 0.5, 1.36 + i * 0.12] }); } k.pane({ w: 1.4, h: 2.5, shape: "pointed" }, 0.1, "wood", { at: [0, 0.5, 1.33] });
    k.gable(2.8, 1.5, 0.16, "trim", { at: [0, 3.2, 1.62] });
    k.in({ at: [0, 5.35, 1.36] }, () => { k.pane({ y: -0.95, w: 1.9, h: 1.9, shape: "circle" }, 0.08, "accent", { top: 1.35 }); k.ring(0.98, 0.1, "trim", { n: 20 }); for (let i = 0; i < 6; i++) k.box(1.9, 0.06, 0.12, "trim", { turn: [0, 0, i * Math.PI / 6], mid: true, bevel: 0 }); });
    for (const s of [-1, 1]) k.in({ at: [s * 3.2, 0.5, 0] }, () => {
      for (let j = 0; j < 3; j++) {
        const y = j * 2.9, r = 1.45 - j * 0.1;
        k.box(r * 2, 2.9, r * 2, "main", { at: [0, y, 0] }); k.box(r * 2 + 0.16, 0.16, r * 2 + 0.16, "trim", { at: [0, y + 2.76, 0] });
        for (const x of [-1, 1]) for (const z of [-1, 1]) k.box(0.36, 2.9, 0.36, "second", { at: [x * r, y, z * r] });
        for (let i = 0; i < 4; i++) if (i !== 2 || j) k.in({ turn: [0, i * Math.PI / 2, 0] }, () => { for (const x of [-0.48, 0.48]) { const o = { x, y: y + 0.45, w: 0.56, h: 2, shape: "pointed" }; k.pane(o, 0.05, j ? "dark" : "accent", { at: [0, 0, r + 0.01] }); k.frame(o, 0.08, 0.14, "trim", { at: [0, 0, r + 0.04], bevel: 0 }); } });
      }
      for (const x of [-1, 1]) for (const z of [-1, 1]) finial(k, 2.3, [x * 1.2, 8.7, z * 1.2]);
      k.tube(0.04, 1.2, 6, "roof", { n: 8, at: [0, 8.7, 0], surf: "stone", top: 1.2 }); crockets(k, 8, 1.15, 6, 8.7);
      k.ball(0.14, "metal", { n: 6, at: [0, 14.6, 0] }); k.tube(0.03, 0.03, 0.7, "metal", { n: 4, at: [0, 14.8, 0] });
    });
    for (const s of [-1, 1]) for (const z of [-1.4, -0.2]) k.beam([s * 5, 0.5, z - 0.4], [s * 4.5, 4.6, z - 0.4], 0.3, "second"); // 扶壁
  },
  prop1(k) {
    k.box(1.1, 0.25, 1.1, "second"); k.tube(0.4, 0.5, 1.2, "main", { n: 8, at: [0, 0.25, 0] }); k.box(1, 0.2, 1, "trim", { at: [0, 1.45, 0] });
    // 蹲著的滴水獸
    k.ball(0.32, "second", { n: 8, at: [0, 1.62, -0.1], squash: 1.25 }); k.beam([0, 2.1, 0], [0, 2.38, 0.4], 0.26, "second"); k.box(0.3, 0.26, 0.42, "second", { at: [0, 2.3, 0.5] }); k.box(0.24, 0.08, 0.3, "second", { at: [0, 2.2, 0.56] });
    k.mirror(() => { k.tube(0.01, 0.06, 0.26, "trim", { n: 5, at: [0.1, 2.52, 0.38], turn: [-0.4, 0, -0.3] }); k.slab([[0, 0], [0.5, 0.75], [0.72, 0.3], [0.5, 0.2], [0.42, -0.1], [0.22, 0.05]], 0.06, "second", { at: [0.2, 1.95, -0.25], turn: [0, 0.5, 0] }); k.beam([0.2, 2.0, 0.1], [0.24, 1.66, 0.34], 0.13, "second"); k.ball(0.035, "glow", { n: 5, at: [0.09, 2.44, 0.7] }); });
  },
  prop2(k) {
    k.tube(0.34, 0.42, 0.14, "metal", { n: 8 }); k.tube(0.05, 0.07, 1.1, "metal", { n: 8, at: [0, 0.14, 0] }); k.ball(0.1, "metal", { n: 8, at: [0, 0.6, 0] });
    k.ring(0.55, 0.035, "metal", { at: [0, 1.25, 0], turn: [Math.PI / 2, 0, 0], n: 16 }); k.box(1.1, 0.05, 0.05, "metal", { at: [0, 1.22, 0] }); k.box(0.05, 0.05, 1.1, "metal", { at: [0, 1.22, 0] });
    k.around(6, 0.55, (i) => { const h = 0.2 + (i * 7 % 4) * 0.06; k.tube(0.09, 0.05, 0.06, "metal", { n: 8, at: [0, 1.26, 0] }); k.tube(0.045, 0.05, h, "cloth", { n: 6, at: [0, 1.32, 0] }); k.flame(0.16, { at: [0, 1.32 + h, 0] }); });
    k.tube(0.05, 0.06, 0.45, "cloth", { n: 6, at: [0, 1.27, 0] }); k.flame(0.2, { at: [0, 1.72, 0] });
  },
};
