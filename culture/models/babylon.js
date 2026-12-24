// 巴比倫：藍釉磚、黃白花帶、階梯城齒，還有排成一列的金色走獸。
const TAU = Math.PI * 2;
const FRONT = [Math.PI / 2, 0, 0];
const along = (length, each, draw) => { const n = Math.max(1, Math.round(length / each)); for (let i = 0; i < n; i++) draw((i + 0.5) * length / n - length / 2, i, length / n); };
const flower = (k, x, y, z, r = 0.15) => { k.tube(r, r, 0.05, "trim", { at: [x, y, z], turn: FRONT, n: 6 }); k.tube(r * 0.42, r * 0.42, 0.08, "accent", { at: [x, y, z], turn: FRONT, n: 5 }); };
// 白、黃線夾著一排小花
function band(k, y, length = 4, z = 0.25, each = 0.5) {
  k.box(length, 0.1, 0.12, "accent", { at: [0, y - 0.24, z], bevel: 0 }); k.box(length, 0.1, 0.12, "accent", { at: [0, y + 0.16, z], bevel: 0 });
  k.box(length, 0.3, 0.06, "main", { at: [0, y - 0.14, z], bevel: 0, shade: 0.62 }); along(length, each, (x) => flower(k, x, y + 0.01, z + 0.03, 0.12));
}
const merlon = (w, h) => [[-w / 2, 0], [w / 2, 0], [w / 2, h * 0.34], [w * 0.32, h * 0.34], [w * 0.32, h * 0.67], [w * 0.15, h * 0.67], [w * 0.15, h], [-w * 0.15, h], [-w * 0.15, h * 0.67], [-w * 0.32, h * 0.67], [-w * 0.32, h * 0.34], [-w / 2, h * 0.34]];
// 四周一圈階梯城齒，w、d 是外緣
function teeth(k, w, d, y, each, h) {
  for (const [length, far, turn] of [[w, d, 0], [w, d, Math.PI], [d, w, Math.PI / 2], [d, w, -Math.PI / 2]]) k.in({ turn: [0, turn, 0] }, () => along(length, each, (x, i, s) => { k.slab(merlon(s * 0.78, h), 0.3, "main", { at: [x, y, far / 2 - 0.16], bevel: 0 }); k.box(s * 0.24, h * 0.16, 0.08, "accent", { at: [x, y + h * 0.4, far / 2 - 0.02], bevel: 0 }); }));
}
// 走獸的側影，朝 +x，長約 1.7、高約 1.15，腳底在 y = 0。先是身體，再疊上鬃毛和靠近的腳
const LION = [[-0.78, 0], [-0.52, 0], [-0.5, 0.12], [-0.6, 0.2], [-0.5, 0.44], [-0.1, 0.5], [0.06, 0.42], [0.02, 0.1], [0.0, 0], [0.26, 0], [0.24, 0.12], [0.3, 0.42], [0.46, 0.56], [0.72, 0.62], [0.88, 0.7], [0.86, 0.82], [0.76, 0.98], [0.6, 1.08], [0.42, 1.1], [0.24, 0.98], [-0.1, 0.88], [-0.5, 0.9], [-0.68, 0.82], [-0.76, 0.6], [-0.78, 0.36], [-0.86, 0.16]];
const BULL = [[-0.76, 0], [-0.58, 0], [-0.56, 0.4], [-0.3, 0.46], [0.18, 0.42], [0.2, 0], [0.38, 0], [0.42, 0.46], [0.6, 0.62], [0.78, 0.58], [0.92, 0.62], [0.96, 0.74], [0.8, 0.92], [0.92, 1.12], [0.86, 1.16], [0.68, 1.0], [0.5, 1.02], [0.3, 0.98], [-0.5, 0.94], [-0.72, 0.86], [-0.78, 0.5]];
function lion(k, s, role = "accent", o = {}) {
  k.in({ ...o, scale: [s, s, s] }, () => {
    k.slab(LION, 0.16, role, { bevel: 0.03 });
    k.slab([[-0.62, 0.0], [-0.34, 0.0], [-0.34, 0.1], [-0.42, 0.18], [-0.3, 0.46], [-0.34, 0.78], [-0.6, 0.8], [-0.7, 0.5]], 0.14, role, { at: [0.05, 0, 0.08], bevel: 0.03, shade: 1.12 });
    k.slab([[0.36, 0.0], [0.64, 0.0], [0.62, 0.1], [0.52, 0.14], [0.5, 0.5], [0.24, 0.62], [0.2, 0.42]], 0.14, role, { at: [0, 0, 0.08], bevel: 0.03, shade: 1.12 });
    k.slab([[0.2, 0.42], [0.42, 0.4], [0.58, 0.56], [0.62, 0.78], [0.62, 1.0], [0.44, 1.14], [0.22, 1.04], [0.08, 0.76]], 0.16, "trim", { at: [0, 0, 0.09], bevel: 0.03, shade: 0.95 }); // 鬃毛
    for (let i = 0; i < 4; i++) k.box(0.03, 0.26, 0.03, role, { at: [0.22 + i * 0.1, 0.5 + i * 0.09, 0.18], turn: [0, 0, -0.35], bevel: 0 });
    k.box(0.05, 0.05, 0.04, "dark", { at: [0.7, 0.88, 0.08], bevel: 0 });
    k.pipe([[-0.74, 0.76, 0], [-0.98, 0.72, 0.02], [-1.06, 0.46, 0.04], [-0.96, 0.3, 0.04]], 0.04, role, { sides: 4, n: 7 }); k.ball(0.075, "trim", { at: [-0.95, 0.18, 0.04], n: 6 });
  });
}
const beast = (k, kind, s, at) => k.slab((kind ? BULL : LION).map(([x, y]) => [x * s, y * s]), 0.12, kind ? "trim" : "accent", { at, bevel: 0 });
const greaves = (k) => { k.box(4, 0.34, 0.62, "second", { at: [0, 0, 0.05] }); band(k, 0.62); band(k, 3.5); k.box(4, 0.22, 0.66, "trim", { at: [0, 3.78, 0.06] }); };
// 棕櫚葉柱頭的渦卷
const palmetto = (k, r, y) => k.around(6, r, () => { k.slab([[-0.05, 0], [0.05, 0], [0.17, 0.4], [0.1, 0.56], [0, 0.6], [-0.1, 0.56], [-0.17, 0.4]], 0.1, "trim", { at: [0, y, 0.02], turn: [0.32, 0, 0], bevel: 0 }); });

export default {
  names: { base: "藍釉花帶磚台", wall: "花帶藍釉牆", window: "雙聯窄拱窗", door: "花邊大拱門", arcade: "藍白花帶拱道", column: "棕櫚渦卷釉柱", roof: "階梯城齒平頂", crown: "外挑城齒門樓", ornament: "行走金獅浮雕", landmark: "百獸藍磚城門", prop1: "公牛石座", prop2: "椰棗樹與水道" },
  base(k, { w, d, h, plain }) {
    k.hip(w + 0.66, h * 0.86, d + 0.66, "second", { flat: (w + 0.2) / (w + 0.66), shade: 0.85, top: 1 }); k.box(w + 0.34, h * 0.16, d + 0.34, "trim", { at: [0, h * 0.84, 0], shade: 0.94 });
    for (const [length, far, turn] of [[w, d, 0], [w, d, Math.PI], [d, w, Math.PI / 2], [d, w, -Math.PI / 2]]) k.in({ at: [0, h * 0.5, 0], turn: [0, turn, 0] }, () => {
      k.box(length + 0.5, h * 0.34, 0.16, "main", { at: [0, -h * 0.17, far / 2 + 0.14], bevel: 0 }); k.box(length + 0.52, h * 0.06, 0.18, "accent", { at: [0, h * 0.17, far / 2 + 0.14], bevel: 0 }); k.box(length + 0.54, h * 0.06, 0.18, "accent", { at: [0, -h * 0.23, far / 2 + 0.16], bevel: 0 });
      along(length, Math.max(1.1, length / 11), (x) => { if (plain || turn !== 0 || Math.abs(x) > 1.8) flower(k, x, 0, far / 2 + 0.21, h * 0.12); });
    });
    if (plain) return;
    k.steps(2.9, h, 2, "second", { at: [0, 0, d / 2], shade: 1.1 });
    k.mirror(() => { k.slab([[0, 0], [1.96, 0], [1.96, h * 0.2], [0.3, h - 0.02], [0, h - 0.02]], 0.34, "main", { at: [1.62, 0, d / 2], turn: [0, -Math.PI / 2, 0] }); });
  },
  wall(k) {
    k.box(4, 4, 0.5, "main"); greaves(k);
    k.mirror(() => { k.box(0.5, 2.44, 0.2, "main", { at: [1.72, 0.8, 0.24], bevel: 0.03, shade: 1.12 }); for (const x of [1.42, 2.0 - 0.03]) k.box(0.07, 2.44, 0.1, "accent", { at: [x, 0.8, 0.25], bevel: 0 }); for (let i = 0; i < 4; i++) flower(k, 1.72, 1.12 + i * 0.6, 0.33, 0.13); });
  },
  window(k) {
    const list = [-0.56, 0.56].map((x) => ({ x, y: 1.02, w: 0.7, h: 2.0, shape: "round" }));
    k.wall(4, 4, 0.5, "main", { openings: list }); greaves(k);
    for (const o of list) {
      k.pane(o, 0.08, "dark", { at: [0, 0, -0.12] }); k.pane({ ...o, h: 0.7, shape: "flat" }, 0.04, "glow", { at: [0, 0, -0.07], shade: 0.5, top: 0.15 });
      k.frame(o, 0.11, 0.2, "accent", { at: [0, 0, 0.24] }); k.frame({ ...o, y: o.y - 0.11, w: o.w + 0.22, h: o.h + 0.22 }, 0.09, 0.14, "trim", { at: [0, 0, 0.24] });
      for (const y of [1.45, 1.9, 2.35]) k.box(0.7, 0.05, 0.06, "metal", { at: [o.x, y, 0.02], bevel: 0 }); k.box(0.06, 1.98, 0.06, "metal", { at: [o.x, 1.02, 0.04], bevel: 0 });
    }
    k.box(2.4, 0.14, 0.42, "trim", { at: [0, 0.86, 0.28] }); k.mirror(() => { for (let i = 0; i < 4; i++) flower(k, 1.66, 1.12 + i * 0.6, 0.25, 0.13); });
  },
  door(k) {
    const o = { w: 1.9, h: 2.95, shape: "round" };
    k.wall(4, 4, 0.5, "main", { openings: [o] }); k.box(4, 0.22, 0.66, "trim", { at: [0, 3.78, 0.06] }); k.box(4, 0.08, 0.6, "accent", { at: [0, 3.68, 0.03], bevel: 0 });
    k.pane(o, 0.1, "wood", { at: [0, 0, -0.1], surf: "plank" }); k.box(0.06, 2.9, 0.08, "dark", { at: [0, 0, -0.03], bevel: 0 });
    for (const y of [0.3, 1.1, 1.9]) k.box(1.86, 0.16, 0.06, "metal", { at: [0, y, -0.02], bevel: 0 }); k.mirror(() => { for (const y of [0.38, 1.18, 1.98]) for (const x of [0.3, 0.68]) k.tube(0.05, 0.07, 0.06, "accent", { at: [x, y, 0.01], turn: FRONT, n: 6 }); });
    k.frame(o, 0.14, 0.34, "accent", { at: [0, 0, 0.28] }); k.frame({ w: 2.18, h: 3.09, shape: "round" }, 0.3, 0.2, "main", { at: [0, 0, 0.3], shade: 0.66 }); k.frame({ w: 2.78, h: 3.39, shape: "round" }, 0.1, 0.24, "trim", { at: [0, 0, 0.3] });
    for (let i = 0; i <= 8; i++) { const a = i * Math.PI / 8; flower(k, Math.cos(a) * 1.24, 2.0 + Math.sin(a) * 1.24, 0.39, 0.115); } k.mirror(() => { for (const y of [0.4, 0.95, 1.5]) flower(k, 1.24, y, 0.39, 0.115); });
    k.mirror(() => { k.box(0.4, 3.66, 0.36, "main", { at: [1.79, 0, 0.36], shade: 1.12 }); for (const y of [0.5, 1.6, 2.7]) { k.box(0.42, 0.08, 0.4, "accent", { at: [1.79, y, 0.36], bevel: 0 }); flower(k, 1.79, y + 0.55, 0.54, 0.13); } });
  },
  arcade(k) {
    const o = { w: 2.7, h: 3.15, shape: "round" };
    k.wall(4, 3.8, 0.7, "main", { openings: [o] }); k.box(4, 0.22, 0.94, "trim", { at: [0, 3.78, 0] });
    for (const turn of [0, Math.PI]) k.in({ turn: [0, turn, 0] }, () => {
      k.frame(o, 0.13, 0.12, "accent", { at: [0, 0, 0.36], bevel: 0 }); k.frame({ w: 2.96, h: 3.28, shape: "round" }, 0.08, 0.1, "trim", { at: [0, 0, 0.36], bevel: 0 });
      k.box(4, 0.08, 0.12, "accent", { at: [0, 3.68, 0.36], bevel: 0 }); k.mirror(() => { k.box(0.6, 0.4, 0.14, "second", { at: [1.7, 0, 0.38] }); flower(k, 1.72, 3.32, 0.35, 0.17); for (const y of [0.75, 1.25]) flower(k, 1.77, y, 0.35, 0.12); });
    });
  },
  column(k) {
    k.box(1.1, 0.3, 1.1, "second"); k.lathe([[0.5, 0], [0.52, 0.12], [0.41, 0.24], [0.41, 2.5], [0.36, 2.62]], "main", { at: [0, 0.3, 0], n: 16 });
    k.around(8, 0.4, () => k.tube(0.07, 0.07, 1.62, "main", { at: [0, 0.98, 0], n: 5, shade: 1.25 }));
    for (const y of [0.72, 2.62]) { k.tube(0.46, 0.46, 0.09, "accent", { at: [0, y, 0], n: 16 }); k.tube(0.46, 0.46, 0.09, "trim", { at: [0, y + 0.12, 0], n: 16 }); }
    k.tube(0.42, 0.32, 0.6, "main", { at: [0, 2.9, 0], n: 8, shade: 0.7 }); palmetto(k, 0.36, 2.88);
    k.around(4, 0.42, () => k.mirror((s) => k.spiral(0.18, 1.3, 0.05, "accent", { at: [0.2, 3.52, 0.06], hand: 1 })));
    k.box(1.12, 0.32, 1.12, "trim", { at: [0, 3.68, 0] });
  },
  roof(k, { w, d }) {
    const W = w + 0.9, D = d + 0.9;
    k.box(W - 0.3, 0.3, D - 0.3, "trim", { at: [0, -0.08, 0] }); k.box(W, 0.9, D, "main", { at: [0, 0.2, 0] }); k.box(W + 0.14, 0.12, D + 0.14, "accent", { at: [0, 0.42, 0], bevel: 0 }); k.box(W + 0.14, 0.12, D + 0.14, "accent", { at: [0, 0.94, 0], bevel: 0 });
    k.box(W - 0.6, 0.1, D - 0.6, "second", { at: [0, 1.06, 0], bevel: 0, shade: 1.1 });
    for (const [length, far, turn] of [[W, D, 0], [W, D, Math.PI], [D, W, Math.PI / 2], [D, W, -Math.PI / 2]]) k.in({ turn: [0, turn, 0] }, () => along(length, Math.max(1.1, length / 10), (x) => flower(k, x, 0.74, far / 2 + 0.01, 0.13)));
    teeth(k, W, D, 1.08, Math.max(1.2, (W + D) / 24), 0.95);
    if (Math.min(w, d) < 3) return;
    const a = w * 0.46, b = d * 0.46; // 屋頂花園：退縮的一層
    k.box(a, 1.5, b, "main", { at: [0, 1.1, -d * 0.1] }); k.box(a + 0.16, 0.14, b + 0.16, "accent", { at: [0, 2.3, -d * 0.1], bevel: 0 }); k.in({ at: [0, 0, -d * 0.1] }, () => teeth(k, a + 0.1, b + 0.1, 2.58, Math.max(0.95, (a + b) / 10), 0.6));
    k.pane({ w: Math.min(1, a * 0.4), h: 1.1, shape: "round" }, 0.08, "dark", { at: [0, 1.15, -d * 0.1 + b / 2 + 0.01] }); k.frame({ w: Math.min(1, a * 0.4), h: 1.1, shape: "round" }, 0.09, 0.14, "trim", { at: [0, 1.15, -d * 0.1 + b / 2 + 0.02], bevel: 0 });
    k.mirror(() => { k.tree(Math.min(3.4, 1.6 + w * 0.22), "palm", { at: [w * 0.34, 1.1, d * 0.24] }); if (d > 6) k.bush(0.5, { at: [w * 0.36, 1.1, -d * 0.02] }); });
  },
  crown(k) {
    k.box(4.2, 0.7, 4.2, "main"); k.hip(4.86, 0.7, 4.86, "main", { at: [0, 1.4, 0], turn: [Math.PI, 0, 0], flat: 0.86, shade: 1, top: 0.7 }); k.box(4.9, 1.9, 4.9, "main", { at: [0, 1.38, 0] });
    for (const y of [0.1, 1.44, 3.04]) k.box(y > 1 ? 5.04 : 4.34, 0.14, y > 1 ? 5.04 : 4.34, "accent", { at: [0, y, 0], bevel: 0 });
    for (let i = 0; i < 4; i++) k.in({ turn: [0, i * TAU / 4, 0] }, () => { beast(k, i % 2, 1.02, [-1.1, 1.78, 2.47]); beast(k, i % 2, 1.02, [1.15, 1.78, 2.47]); for (let j = 0; j < 5; j++) flower(k, -1.6 + j * 0.8, 0.46, 2.1, 0.14); });
    teeth(k, 5.0, 5.0, 3.26, 1.25, 1.05); k.box(4.4, 0.08, 4.4, "second", { at: [0, 3.24, 0], bevel: 0 });
    k.box(2.9, 2.5, 2.9, "main", { at: [0, 3.26, 0], shade: 1.06 }); for (const y of [4.36, 5.5]) k.box(3.02, 0.13, 3.02, "accent", { at: [0, y, 0], bevel: 0 });
    for (let i = 0; i < 4; i++) k.in({ turn: [0, i * TAU / 4, 0] }, () => { const o = { w: 0.8, h: 1.5, shape: "round" }; k.pane(o, 0.06, "dark", { at: [0, 3.6, 1.45] }); k.frame(o, 0.12, 0.14, "trim", { at: [0, 3.6, 1.47], bevel: 0 }); k.mirror(() => flower(k, 1.0, 5.0, 1.45, 0.17)); });
    teeth(k, 3.0, 3.0, 5.72, 1.0, 0.85); k.hip(2.1, 1.1, 2.1, "roof", { at: [0, 5.74, 0], flat: 0.3 }); k.tube(0.06, 0.1, 1.5, "metal", { at: [0, 6.8, 0], n: 6 });
    for (let i = 0; i < 8; i++) k.in({ at: [0, 8.35, 0], turn: [0, 0, i * TAU / 8] }, () => k.slab([[-0.07, 0.2], [0.07, 0.2], [0, 0.56]], 0.08, "metal", { bevel: 0 })); k.tube(0.26, 0.26, 0.12, "accent", { at: [0, 8.35, -0.06], turn: FRONT, n: 12 }); // 頂上的星盤
  },
  ornament(k) {
    k.box(2.16, 1.72, 0.12, "main", { at: [0, 0, 0.06], mid: true, bevel: 0 }); for (const y of [-0.92, 0.92]) k.box(2.24, 0.14, 0.24, "trim", { at: [0, y, 0.12], mid: true, bevel: 0.02 }); k.mirror(() => k.box(0.13, 1.72, 0.22, "trim", { at: [1.055, 0, 0.11], mid: true, bevel: 0.02 }));
    for (let i = 0; i < 6; i++) k.tube(0.075, 0.075, 0.08, "accent", { at: [-0.75 + i * 0.3, 0.7, 0.1], turn: FRONT, n: 6 }); k.box(1.96, 0.05, 0.05, "trim", { at: [0, 0.52, 0.14], mid: true, bevel: 0 }); k.box(1.96, 0.07, 0.1, "trim", { at: [0, -0.66, 0.15], mid: true, bevel: 0 });
    lion(k, 0.92, "accent", { at: [0.05, -0.62, 0.2] });
  },
  landmark(k) {
    k.box(12.8, 0.5, 6.6, "second"); k.box(13, 0.14, 6.8, "trim", { at: [0, 0.42, 0], shade: 0.92 });
    const face = (w, rows, z, y0) => { for (let r = 0; r < rows; r++) { const y = y0 + r * 1.85, n = Math.max(1, Math.floor(w / 1.75)); for (let i = 0; i < n; i++) beast(k, r % 2, 0.82, [(i - (n - 1) / 2) * 1.7, y, z]); k.box(w, 0.07, 0.08, "accent", { at: [0, y - 0.2, z - 0.02], bevel: 0 }); } };
    k.mirror(() => k.in({ at: [4.1, 0.56, 0.6] }, () => { // 兩座方塔
      k.box(3.5, 9, 3.6, "main"); k.box(3.7, 0.5, 3.8, "second"); face(3.4, 4, 1.83, 1.0); k.in({ turn: [0, Math.PI / 2, 0] }, () => face(3.4, 4, 1.78, 1.0)); k.in({ turn: [0, Math.PI, 0] }, () => face(3.4, 2, 1.83, 1.0));
      for (const y of [8.1, 8.75]) k.box(3.64, 0.14, 3.74, "accent", { at: [0, y, 0], bevel: 0 }); for (const x of [-1.2, -0.4, 0.4, 1.2]) flower(k, x, 8.5, 1.82, 0.17);
      k.box(3.9, 0.3, 4.0, "trim", { at: [0, 8.95, 0] }); teeth(k, 3.9, 4.0, 9.24, 1.3, 1.0);
    }));
    const gate = { w: 3.1, h: 5.2, shape: "round" };
    k.wall(5.0, 7.4, 2.6, "main", { at: [0, 0.56, -0.1], openings: [gate] });
    for (const z of [1.24, -1.44]) { k.frame(gate, 0.2, 0.2, "accent", { at: [0, 0.56, z] }); k.frame({ w: 3.5, h: 5.4, shape: "round" }, 0.34, 0.14, "main", { at: [0, 0.56, z], shade: 0.64 }); }
    for (let i = 0; i <= 8; i++) { const a = i * Math.PI / 8; flower(k, Math.cos(a) * 1.93, 4.16 + Math.sin(a) * 1.93, 1.3, 0.13); }
    k.box(5, 0.14, 2.8, "accent", { at: [0, 7.1, -0.1], bevel: 0 }); k.box(5.0, 0.28, 3, "trim", { at: [0, 7.9, -0.1] }); k.in({ at: [0, 0, -0.1] }, () => { for (const z of [1.3, -1.3]) along(4.4, 1.1, (x) => k.slab(merlon(0.86, 0.95), 0.3, "main", { at: [x, 8.16, z], bevel: 0 })); });
    k.box(2.9, 0.06, 6.4, "trim", { at: [0, 0.55, 0], bevel: 0 }); for (const s of [1, -1]) k.steps(3.2, 0.5, 0, "second", { at: [0, 0, s * 3.4], n: 1 });
  },
  prop1(k) {
    k.box(2.7, 0.3, 1.5, "second"); k.box(2.4, 0.8, 1.2, "main", { at: [0, 0.3, 0] }); k.box(2.56, 0.14, 1.36, "accent", { at: [0, 1.08, 0], bevel: 0 }); for (const z of [0.6, -0.65]) for (const x of [-0.8, 0, 0.8]) flower(k, x, 0.7, z, 0.17);
    k.in({ at: [-0.1, 1.2, 0] }, () => { // 石雕公牛
      k.box(1.5, 0.74, 0.66, "trim", { at: [0, 0.62, 0], bevel: 0.1 }); k.box(0.56, 0.86, 0.72, "trim", { at: [0.62, 0.66, 0], bevel: 0.1 }); for (const x of [-0.6, 0.62]) for (const z of [-0.2, 0.2]) { k.box(0.22, 0.72, 0.2, "trim", { at: [x, 0, z] }); k.box(0.26, 0.12, 0.24, "accent", { at: [x, 0, z], bevel: 0 }); }
      k.box(0.44, 0.46, 0.44, "trim", { at: [1.06, 1.12, 0], bevel: 0.07 }); k.box(0.3, 0.26, 0.32, "trim", { at: [1.33, 1.1, 0], bevel: 0.05, shade: 0.85 });
      for (const z of [-1, 1]) { k.pipe([[1.0, 1.5, z * 0.16], [1.02, 1.62, z * 0.42], [1.14, 1.9, z * 0.42]], 0.07, "accent", { sides: 5, n: 7, taper: 0.3 }); k.box(0.05, 0.08, 0.04, "dark", { at: [1.18, 1.36, z * 0.22], bevel: 0 }); }
      k.pipe([[-0.74, 1.3, 0], [-0.98, 1.1, 0], [-0.96, 0.4, 0]], 0.05, "trim", { sides: 4, n: 6 }); k.ball(0.1, "accent", { at: [-0.96, 0.24, 0], n: 6 });
    });
  },
  prop2(k) {
    k.box(3.2, 0.24, 1.5, "second"); k.box(1.4, 0.5, 1.4, "main", { at: [-0.85, 0.2, 0] }); k.box(1.52, 0.1, 1.52, "accent", { at: [-0.85, 0.64, 0], bevel: 0 }); k.box(1.2, 0.06, 1.2, "plant", { at: [-0.85, 0.72, 0], bevel: 0, shade: 0.7 });
    k.tree(3.1, "palm", { at: [-0.88, 0.7, 0] }); for (let i = 0; i < 4; i++) k.ball(0.09, "accent", { at: [-0.48 + Math.cos(i * 1.57) * 0.15, 2.95, Math.sin(i * 1.57) * 0.15], n: 5 });
    k.box(1.6, 0.34, 1.2, "trim", { at: [0.75, 0.2, 0] }); k.box(1.64, 0.05, 0.6, "water", { at: [0.75, 0.52, 0], bevel: 0 }); k.bush(0.3, { at: [0.35, 0.5, -0.46] }); k.bush(0.26, { at: [1.2, 0.5, 0.46] });
  },
};
