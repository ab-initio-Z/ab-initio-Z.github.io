// 高棉：層層線腳的石台、火焰形山牆、蓮花苞塔，還有七頭蛇欄杆。
const TAU = Math.PI * 2;
const along = (length, each, draw) => { const n = Math.max(1, Math.round(length / each)); for (let i = 0; i < n; i++) draw((i + 0.5) * length / n - length / 2, i, length / n); };
// 束腰線腳：上下往外、中間往內。w、d 是最窄處
function mould(k, w, d, y, h, role = "main") {
  for (const [at, tall, out, r, shade] of [[0, 0.16, 0.38, role, 0.86], [0.16, 0.12, 0.24, "trim", 1], [0.28, 0.1, 0.1, role, 0.8], [0.38, 0.24, 0, "second", 0.92], [0.62, 0.1, 0.1, role, 0.95], [0.72, 0.12, 0.24, "trim", 1], [0.84, 0.16, 0.36, role, 1.06]]) k.box(w + out, h * tall, d + out, r, { at: [0, y + h * at, 0], shade, bevel: Math.min(0.03, h * tall * 0.25) });
}
// 火焰形山牆的輪廓：下緣兩端往外捲，頂端成尖
const flame = (w, h) => { const right = [[0.5, 0], [0.58, 0.05], [0.62, 0.15], [0.57, 0.24], [0.5, 0.25], [0.51, 0.34], [0.46, 0.43], [0.38, 0.5], [0.36, 0.58], [0.26, 0.68], [0.16, 0.76], [0.08, 0.87], [0, 1]]; return [...right.map(([x, y]) => [x * w, y * h]), ...right.slice(0, -1).reverse().map(([x, y]) => [-x * w, y * h])]; };
const bud = (w, h) => [[w * 0.5, 0], [w * 0.6, h * 0.2], [w * 0.42, h * 0.5], [0, h], [-w * 0.42, h * 0.5], [-w * 0.6, h * 0.2], [-w * 0.5, 0]]; // 簡化的小山牆，用在塔身
function pediment(k, w, h, at, relief = true) {
  k.in({ at }, () => {
    k.slab(flame(w, h), 0.2, "trim", { bevel: 0.02 }); k.slab(flame(w * 0.84, h * 0.84), 0.12, "second", { at: [0, h * 0.02, 0.1], bevel: 0 }); k.slab(flame(w * 0.68, h * 0.7), 0.1, "main", { at: [0, h * 0.03, 0.17], bevel: 0 });
    if (!relief) return;
    k.mirror(() => k.spiral(w * 0.12, 1.3, w * 0.02, "accent", { at: [w * 0.15, h * 0.2, 0.24] })); k.tube(w * 0.07, w * 0.07, 0.07, "accent", { at: [0, h * 0.42, 0.21], turn: [Math.PI / 2, 0, 0], n: 8 });
  });
}
const petals = (k, n, r, y, h, role = "trim", lean = 0.4) => k.around(n, r, () => k.slab([[-0.5 * r * 0.9, 0], [0.5 * r * 0.9, 0], [0.5 * r * 0.86, h * 0.55], [0, h], [-0.5 * r * 0.86, h * 0.55]].map(([x, yy]) => [x * 6.4 / n, yy]), 0.06, role, { at: [0, y, 0], turn: [lean, 0, 0], bevel: 0 }));
const lines = (k) => { // 牆上下的密線腳
  for (const [y, h, z, r] of [[0, 0.24, 0.74, "main"], [0.24, 0.13, 0.66, "trim"], [0.37, 0.1, 0.58, "second"], [3.4, 0.11, 0.58, "second"], [3.51, 0.13, 0.68, "trim"], [3.64, 0.1, 0.6, "main"], [3.74, 0.26, 0.8, "main"]]) k.box(4, h, z, r, { at: [0, y, (z - 0.5) / 2], bevel: 0.02 });
  along(3.84, 0.32, (x) => k.slab([[-0.12, 0], [0.12, 0], [0.12, 0.12], [0, 0.2], [-0.12, 0.12]], 0.05, "trim", { at: [x, 3.2, 0.27], bevel: 0 }));
};
const pilaster = (k) => k.mirror(() => { k.box(0.5, 2.9, 0.18, "main", { at: [1.7, 0.46, 0.3], shade: 1.1 }); k.slab([[0, -0.9], [0.15, -0.5], [0.11, 0.1], [0.15, 0.6], [0, 0.95], [-0.15, 0.6], [-0.11, 0.1], [-0.15, -0.5]], 0.07, "second", { at: [1.7, 1.9, 0.4], bevel: 0 }); });
// 一層層往上縮的蓮花苞塔。r 是底層半寬
function prang(k, r, y, tiers = 7, detail = true) {
  const f = [1, 0.985, 0.93, 0.84, 0.72, 0.57, 0.4, 0.26], tall = r * 0.62;
  let at = y;
  for (let i = 0; i < tiers; i++) {
    const s = r * f[Math.round(i * 7 / tiers)], h = tall * (1 - i * 0.075);
    k.in({ at: [0, at, 0] }, () => {
      k.box(s * 1.72, h * 0.7, s * 1.72, "main", { shade: 0.86 + i * 0.03, bevel: 0 }); k.box(s * 1.98, h * 0.66, s * 1.1, "main", { bevel: 0, shade: 0.9 + i * 0.03 }); k.box(s * 1.1, h * 0.66, s * 1.98, "main", { bevel: 0, shade: 0.9 + i * 0.03 }); // 折角的平面
      k.box(s * 1.9, h * 0.2, s * 1.9, "trim", { at: [0, h * 0.68, 0], bevel: 0 }); k.box(s * 2.14, h * 0.18, s * 1.24, "trim", { at: [0, h * 0.7, 0], bevel: 0 }); k.box(s * 1.24, h * 0.18, s * 2.14, "trim", { at: [0, h * 0.7, 0], bevel: 0 });
      if (!detail) return;
      k.around(4, s * 0.98, () => { k.slab(bud(s * 0.66, h * 0.98), s * 0.1, "trim", { at: [0, h * 0.06, 0.04], bevel: 0 }); }); // 每一面中間的小山牆
      if (i < tiers - 1) k.around(4, s * 1.2, () => k.hip(s * 0.2, h * 0.7, s * 0.2, "second", { at: [0, h * 0.86, 0], shade: 1.2 }), Math.PI / 4); // 角飾
    });
    at += h * 0.88;
  }
  const c = r * 0.36;
  petals(k, 8, c * 0.9, at - 0.02, c * 0.9, "trim", 0.3); k.lathe([[c * 0.95, 0], [c, c * 0.35], [c * 0.6, c * 0.95], [c * 0.72, c * 1.2], [c * 0.3, c * 1.7], [c * 0.34, c * 1.9], [0.02, c * 2.9]], "accent", { at: [0, at, 0], n: 8 });
  return at + c * 2.9;
}
// 竹筒般的石拱頂。輪廓朝 z 擠出
const vault = (half, h, n = 7) => { const right = Array.from({ length: n }, (_, i) => { const a = i / (n - 1); return [half * Math.cos(a * Math.PI / 2) ** 0.8, h * (0.82 * Math.sin(a * Math.PI / 2) + 0.18 * a)]; }); return [...right, ...right.slice(0, -1).reverse().map(([x, y]) => [-x, y])]; };
// 七頭蛇：一排蛇頸扇形張開
function naga(k, s, at) {
  k.in({ at, scale: s }, () => {
    k.slab([[-0.3, 0], [0.3, 0], [0.62, 0.5], [0.95, 1.15], [0.8, 1.62], [0.42, 1.95], [0, 2.1], [-0.42, 1.95], [-0.8, 1.62], [-0.95, 1.15], [-0.62, 0.5]], 0.2, "main", { bevel: 0.05 });
    for (let i = -3; i <= 3; i++) { const a = i * 0.3, r = 1.95 - Math.abs(i) * 0.09, x = Math.sin(a) * r * 0.86, y = Math.cos(a) * r; k.pipe([[Math.sin(a) * 0.32, 0.45, 0.12], [x * 0.72, y * 0.66, 0.2], [x, y, 0.16], [x * 1.05, y * 1.05, 0.42]], 0.085, "trim", { sides: 5, n: 8 }); k.box(0.17, 0.13, 0.22, "trim", { at: [x * 1.06, y * 1.05, 0.45], turn: [0.25, 0, -a], mid: true, bevel: 0 }); k.box(0.1, 0.03, 0.05, "accent", { at: [x * 1.06, y * 1.05 - 0.03, 0.57], mid: true, bevel: 0 }); }
    k.tube(0.17, 0.17, 0.08, "accent", { at: [0, 0.95, 0.1], turn: [Math.PI / 2, 0, 0], n: 8 });
  });
}

export default {
  names: { base: "三層束腰高台", wall: "蓮瓣線腳石牆", window: "葫蘆欞石窗", door: "火焰山牆門", arcade: "蓮頭方柱廊", column: "蓮瓣方柱", roof: "竹節石拱頂", crown: "蓮花苞高塔", ornament: "蔓草火焰浮雕", landmark: "五塔水上神廟", prop1: "七頭蛇欄首", prop2: "石燈與荷池" },
  base(k, { w, d, h, plain }) {
    mould(k, w, d, 0, h); // 上下線腳，頂面剛好在 h
    for (const [length, far, turn] of [[w, d, 0], [w, d, Math.PI], [d, w, Math.PI / 2], [d, w, -Math.PI / 2]]) k.in({ turn: [0, turn, 0] }, () => along(length, Math.max(0.9, length / 14), (x) => { if (plain || turn !== 0 || Math.abs(x) > 1.9) k.slab([[-0.2, 0], [0.2, 0], [0.2, h * 0.13], [0, h * 0.24], [-0.2, h * 0.13]], 0.08, "trim", { at: [x, h * 0.38, far / 2 + 0.03], bevel: 0 }); }));
    if (plain) return;
    k.steps(2.5, h, 2, "trim", { at: [0, 0, d / 2], n: Math.max(4, Math.round(h / 0.2)) });
    k.mirror(() => { // 扶手墩和坐獅
      k.box(0.5, h * 0.45, 1.72, "main", { at: [1.55, 0, d / 2 + 1.06] });
      k.in({ at: [1.55, h * 0.45, d / 2 + 1.5], scale: h * 0.42 }, () => { k.slab([[-0.5, 0], [0.42, 0], [0.4, 0.16], [0.2, 0.2], [0.24, 0.7], [0.36, 0.92], [0.3, 1.22], [0.02, 1.28], [-0.14, 1.0], [-0.42, 0.5]], 0.5, "trim", { turn: [0, -Math.PI / 2, 0], bevel: 0.05 }); k.tube(0.3, 0.34, 0.16, "second", { at: [0, 0.86, 0.1], n: 8 }); });
    });
  },
  wall(k) { k.box(4, 4, 0.5, "main"); lines(k); pilaster(k); k.box(2.5, 2.44, 0.06, "main", { at: [0, 0.62, 0.25], shade: 0.9, bevel: 0 }); },
  window(k) {
    const o = { y: 0.98, w: 2.0, h: 1.9 };
    k.wall(4, 4, 0.5, "main", { openings: [o] }); lines(k); pilaster(k); k.pane(o, 0.08, "dark", { at: [0, 0, -0.17] });
    k.frame(o, 0.14, 0.3, "trim", { at: [0, 0, 0.24] }); k.frame({ y: 0.84, w: 2.28, h: 2.18 }, 0.1, 0.16, "second", { at: [0, 0, 0.27] });
    for (let i = 0; i < 6; i++) k.lathe([[0.11, 0], [0.11, 0.16], [0.07, 0.24], [0.12, 0.42], [0.085, 0.62], [0.13, 0.95], [0.085, 1.28], [0.12, 1.48], [0.07, 1.66], [0.11, 1.74], [0.11, 1.9]], "trim", { at: [-0.835 + i * 0.334, 0.98, 0.02], n: 7 });
  },
  door(k) {
    const o = { w: 1.5, h: 2.35 };
    k.wall(4, 4, 0.5, "main", { openings: [o] }); lines(k); pilaster(k);
    k.pane(o, 0.1, "dark", { at: [0, 0, -0.12] }); k.pane({ w: 0.62, h: 2.2 }, 0.05, "wood", { at: [-0.44, 0, -0.03] }); k.pane({ w: 0.62, h: 2.2 }, 0.05, "wood", { at: [0.44, 0, -0.03] }); for (const x of [-0.44, 0.44]) for (const y of [0.55, 1.15, 1.75]) k.tube(0.13, 0.13, 0.05, "accent", { at: [x, y, 0], turn: [Math.PI / 2, 0, 0], n: 6 });
    k.frame(o, 0.16, 0.36, "trim", { at: [0, 0, 0.3] });
    k.mirror(() => { k.box(0.42, 0.24, 0.5, "trim", { at: [1.16, 0, 0.5] }); k.lathe([[0.17, 0], [0.17, 0.2], [0.12, 0.3], [0.13, 1.0], [0.17, 1.08], [0.12, 1.16], [0.13, 1.9], [0.19, 2.02]], "main", { at: [1.16, 0.24, 0.5], n: 8, shade: 1.1 }); k.box(0.46, 0.18, 0.5, "trim", { at: [1.16, 2.24, 0.5] }); });
    k.box(2.9, 0.36, 0.42, "main", { at: [0, 2.42, 0.42], shade: 1.05 }); for (let i = -3; i <= 3; i++) k.tube(0.1, 0.1, 0.05, i ? "trim" : "accent", { at: [i * 0.36, 2.6, 0.62], turn: [Math.PI / 2, 0, 0], n: 6 });
    pediment(k, 2.6, 1.2, [0, 2.78, 0.5]); k.box(1.9, 0.12, 0.7, "trim", { at: [0, 0, 0.62] });
  },
  arcade(k) {
    k.box(4, 0.3, 1.0, "main", { at: [0, 3.7, 0] }); k.box(4, 0.16, 0.86, "trim", { at: [0, 3.55, 0] }); k.box(4, 0.42, 0.62, "main", { at: [0, 3.14, 0], shade: 0.92 });
    for (const x of [-1.68, 1.68]) {
      k.box(0.64, 0.24, 0.84, "main", { at: [x, 0, 0] }); k.box(0.54, 0.14, 0.72, "trim", { at: [x, 0.23, 0] }); k.box(0.42, 2.4, 0.56, "main", { at: [x, 0.36, 0], shade: 1.08 }); k.box(0.52, 0.12, 0.7, "trim", { at: [x, 2.7, 0] }); k.box(0.62, 0.24, 0.84, "main", { at: [x, 2.82, 0] }); k.box(0.56, 0.12, 0.74, "second", { at: [x, 3.05, 0] });
      for (const z of [-0.3, 0.3]) k.slab([[0, -0.75], [0.12, -0.4], [0.08, 0.1], [0.12, 0.5], [0, 0.8], [-0.12, 0.5], [-0.08, 0.1], [-0.12, -0.4]], 0.05, "second", { at: [x, 1.5, z], bevel: 0 });
    }
    for (const turn of [0, Math.PI]) k.in({ turn: [0, turn, 0] }, () => { // 楣樑上的蓮瓣和垂花
      along(3.84, 0.32, (x) => k.slab([[-0.12, 0.2], [0, 0], [0.12, 0.2], [0.12, 0.32], [-0.12, 0.32]], 0.06, "trim", { at: [x, 3.2, 0.33], bevel: 0 }));
      const arc = (m, y) => [[m * 1.42, 3.14], [m * 1.3, y - 0.5], [m * 0.9, y - 0.16], [m * 0.4, y - 0.06], [0, y - 0.22], [0, 3.14]];
      for (const m of [1, -1]) k.slab(arc(m, 3.06), 0.2, "main", { at: [0, 0, 0.12], bevel: 0, shade: 0.85 }); k.tube(0.13, 0.13, 0.08, "accent", { at: [0, 3.02, 0.22], turn: [Math.PI / 2, 0, 0], n: 8 });
    });
  },
  column(k) {
    k.box(1.1, 0.26, 1.1, "main"); k.box(0.94, 0.14, 0.94, "trim", { at: [0, 0.25, 0] }); petals(k, 8, 0.4, 0.38, 0.3, "trim", 0.12);
    k.box(0.68, 2.5, 0.68, "main", { at: [0, 0.38, 0], shade: 1.06 }); k.box(0.76, 1.9, 0.44, "main", { at: [0, 0.66, 0], bevel: 0.02 }); k.box(0.44, 1.9, 0.76, "main", { at: [0, 0.66, 0], bevel: 0.02 });
    k.around(4, 0.38, () => { k.slab([[0, -0.7], [0.14, -0.35], [0.1, 0.1], [0.14, 0.5], [0, 0.75], [-0.14, 0.5], [-0.1, 0.1], [-0.14, -0.35]], 0.06, "second", { at: [0, 1.62, 0.01], bevel: 0 }); k.tube(0.1, 0.1, 0.06, "accent", { at: [0, 1.62, 0.02], turn: [Math.PI / 2, 0, 0], n: 6 }); });
    k.box(0.8, 0.12, 0.8, "trim", { at: [0, 2.86, 0] }); k.tube(0.56, 0.4, 0.5, "second", { at: [0, 2.97, 0], n: 8 }); petals(k, 10, 0.44, 2.98, 0.48, "trim", 0.35);
    k.box(1.02, 0.16, 1.02, "main", { at: [0, 3.46, 0] }); k.box(1.2, 0.2, 1.2, "trim", { at: [0, 3.61, 0] }); k.box(1.08, 0.2, 1.08, "main", { at: [0, 3.8, 0] });
  },
  roof(k, { w, d }) {
    const half = w / 2 + 0.45, low = Math.min(w * 0.24, 2), up = w * 0.31, wall = Math.min(0.7, w * 0.1), H = Math.min(w * 0.42, 5), D = d + 0.5;
    k.box(w + 1.1, 0.24, D + 0.1, "trim", { at: [0, -0.12, 0] });
    const skirt = vault(half, low + 0.5, 6); k.slab(skirt, D, "roof", { at: [0, 0.1, 0], bevel: 0, shade: 0.95 }); // 下層半拱
    k.box(up * 2 - 0.1, wall + 0.3, D - 0.1, "second", { at: [0, low + 0.3, 0] }); k.box(up * 2 + 0.3, 0.16, D + 0.06, "trim", { at: [0, low + 0.3 + wall, 0], bevel: 0 });
    const y = low + 0.42 + wall, big = vault(up + 0.1, H); k.slab(big, D, "roof", { at: [0, y, 0], bevel: 0 });
    const ribs = Math.max(0.62, D / 15); // 竹節
    along(D - 0.1, ribs, (z) => { k.slab(vault(up + 0.2, H + 0.1), ribs * 0.42, "roof", { at: [0, y, z], bevel: 0, shade: 1.13 }); k.slab(vault(half + 0.1, low + 0.6, 5), ribs * 0.42, "roof", { at: [0, 0.1, z], bevel: 0, shade: 1.1 }); });
    along(D - 0.3, Math.max(0.75, D / 12), (z) => k.lathe([[0.11, 0], [0.15, 0.14], [0.06, 0.26], [0.1, 0.38], [0, 0.62]], "trim", { at: [0, y + H + 0.08, z], n: 6 }));
    for (const s of [1, -1]) k.in({ turn: [0, s > 0 ? 0 : Math.PI, 0] }, () => { pediment(k, w * 0.84, (y + H) * 0.96, [0, 0.1, D / 2 + 0.08]); pediment(k, up * 1.5, H * 0.95, [0, y - 0.1, D / 2 + 0.16], false); });
  },
  crown(k) {
    k.box(4.5, 0.36, 4.5, "main"); k.box(4.7, 0.2, 4.7, "trim", { at: [0, 0.34, 0] });
    k.around(4, 0, () => { k.box(1.9, 1.6, 0.5, "main", { at: [0, 0.5, 1.9] }); const o = { w: 0.8, h: 1.2 }; k.pane(o, 0.06, "dark", { at: [0, 0.54, 2.16] }); k.frame(o, 0.12, 0.14, "trim", { at: [0, 0.54, 2.17], bevel: 0 }); pediment(k, 1.95, 1.75, [0, 1.8, 2.18]); });
    prang(k, 1.95, 0.5, 8);
  },
  ornament(k) {
    k.slab(flame(1.78, 2.2), 0.14, "main", { at: [0, -1.1, 0.07], bevel: 0 }); k.slab(flame(1.78, 2.2), 0.26, "trim", { at: [0, -1.1, 0.13], holes: [flame(1.5, 1.86).map(([x, y]) => [x, y + 0.1])], bevel: 0.02 });
    k.mirror(() => { k.spiral(0.3, 1.5, 0.055, "accent", { at: [0.42, -0.62, 0.2] }); k.spiral(0.22, 1.4, 0.05, "accent", { at: [0.36, -0.06, 0.2], hand: -1 }); k.pipe([[0.1, -0.86, 0.18], [0.12, -0.4, 0.2], [0.14, 0.1, 0.2], [0.06, 0.44, 0.18]], 0.045, "accent", { sides: 4, n: 10 }); });
    for (let i = 0; i < 8; i++) k.slab([[0, 0.06], [0.09, 0.2], [0, 0.36], [-0.09, 0.2]], 0.1, "accent", { at: [0, -0.24, 0.22], turn: [0, 0, i * TAU / 8], bevel: 0 }); k.ball(0.11, "trim", { at: [0, -0.35, 0.24], n: 8 });
    k.slab([[-0.12, 0], [0.12, 0], [0, 0.42]], 0.1, "accent", { at: [0, 0.42, 0.18], bevel: 0 });
  },
  landmark(k) {
    k.box(13, 0.3, 13, "trim", { shade: 0.8 }); k.box(12.4, 0.08, 12.4, "water", { at: [0, 0.26, 0], bevel: 0 });
    mould(k, 9.4, 9.4, 0.2, 1.2); mould(k, 7.2, 7.2, 1.4, 1.0); k.box(2, 0.42, 2, "main", { at: [0, 0.2, 5.6] }); k.steps(1.8, 1.3, 1.3, "trim", { at: [0, 0.2, 4.7], n: 5 }); k.steps(1.5, 1.0, 0.8, "trim", { at: [0, 1.4, 3.6], n: 4 });
    for (const s of [1, -1]) for (const q of [0, Math.PI / 2]) k.in({ turn: [0, q, 0], at: [0, 1.4, 0] }, () => { const z = s * 4.1; k.box(7.6, 0.75, 0.7, "main", { at: [0, 0, z], bevel: 0 }); along(6.4, 0.8, (x) => k.box(0.42, 0.42, 0.74, "dark", { at: [x, 0.16, z], bevel: 0 })); k.in({ at: [0, 0.75, z], turn: [0, Math.PI / 2, 0] }, () => k.slab(vault(0.5, 0.5, 4), 7.6, "roof", { bevel: 0 })); }); // 迴廊
    for (const x of [-3.95, 3.95]) for (const z of [-3.95, 3.95]) k.in({ at: [x, 1.4, z] }, () => { k.box(1.7, 0.8, 1.7, "main"); prang(k, 0.86, 0.8, 5, false); });
    k.in({ at: [0, 2.4, 0] }, () => { k.box(3.8, 1.9, 3.8, "main"); k.around(4, 0, () => { k.box(1.5, 1.5, 1.1, "main", { at: [0, 0, 2.1] }); k.box(0.62, 1.05, 0.08, "dark", { at: [0, 0, 2.66], bevel: 0 }); pediment(k, 1.55, 1.35, [0, 1.42, 2.6], false); }); prang(k, 1.95, 1.8, 7); });
    k.mirror(() => { k.box(0.24, 0.5, 1.8, "trim", { at: [1.05, 0.2, 5.6] }); naga(k, 0.62, [1.05, 0.6, 6.1]); });
  },
  prop1(k) {
    k.box(1.3, 0.3, 1.5, "main"); k.box(1.1, 0.18, 1.3, "trim", { at: [0, 0.29, 0] }); naga(k, 1.28, [0, 0.42, 0.2]); k.pipe([[0, 0.72, 0.1], [0, 0.86, -0.4], [0, 0.72, -0.9], [0, 0.74, -1.55]], 0.2, "main", { sides: 7, n: 10 }); for (const z of [-0.6, -1.25]) k.box(0.34, 0.6, 0.24, "second", { at: [0, 0, z] });
  },
  prop2(k) {
    k.tube(1.2, 1.3, 0.34, "main", { at: [0.3, 0, 0], n: 12 }); k.tube(1.02, 1.02, 0.05, "water", { at: [0.3, 0.32, 0], n: 12 });
    for (const [x, z, r] of [[0.7, 0.4, 0.26], [0.1, 0.62, 0.2], [0.85, -0.3, 0.22]]) k.tube(r, r, 0.03, "plant", { at: [x, 0.38, z], n: 8 });
    for (const [x, z, s] of [[0.42, 0.12, 1], [0.86, 0.12, 0.7]]) k.in({ at: [x, 0.38, z], scale: s }, () => { k.tube(0.03, 0.03, 0.34, "plant", { n: 4 }); petals(k, 7, 0.09, 0.32, 0.3, "accent", 0.5); k.ball(0.08, "glow", { at: [0, 0.36, 0], n: 6 }); });
    k.in({ at: [-1.05, 0, 0] }, () => { k.box(0.7, 0.24, 0.7, "main"); k.tube(0.13, 0.19, 1.3, "trim", { at: [0, 0.24, 0], n: 8 }); k.tube(0.4, 0.2, 0.22, "main", { at: [0, 1.5, 0], n: 8 }); k.box(0.4, 0.44, 0.4, "glow", { at: [0, 1.72, 0], bevel: 0, shade: 0.9 }); for (const x of [-0.22, 0.22]) for (const z of [-0.22, 0.22]) k.box(0.1, 0.46, 0.1, "main", { at: [x, 1.71, z], bevel: 0 }); k.hip(0.96, 0.4, 0.96, "roof", { at: [0, 2.16, 0], flat: 0.35 }); k.lathe([[0.17, 0], [0.2, 0.12], [0.08, 0.26], [0, 0.5]], "accent", { at: [0, 2.54, 0], n: 8 }); });
  },
};
