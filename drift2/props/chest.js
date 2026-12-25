import * as THREE from "three";
import { Build, TAU, randomFrom } from "../../drift/models/kit.js";
import { KIND } from "../../drift/models/surface.js";
import { AMBER, done } from "./common.js";

const { clamp, lerp, smoothstep } = THREE.MathUtils;

const WHITE = 0xffffff, WHITE_LOW = 0xe2e5ea, DARK = 0x2a313c, DARK_LIGHT = 0x4b5563, STEEL = 0x59626e, STEEL_LIGHT = 0x8e98a5; // 白色外殼、黑灰色邊框、鋼帶和扣環
const DUST = new THREE.Color(0x8f7f69), DUST_LIGHT = new THREE.Color(0xb5a68c);
const GEM = [0x0b5f96, 0x1c9bd0, 0x62d2ee]; // 能量石：暗面、本色、亮面

// 尺寸，單位公尺。正面朝 +z，截面都寫成 [z, y]
const RIM = 0.55, HINGE = -0.475; // 蓋子和箱身的交界高度、後面轉軸的位置
const CUT = 0.36, SEAM = 0.004, STRAP = 0.04; // 左右兩條接縫在哪裡、縫的一半寬、綁帶溝的一半寬
const HALF = 0.66; // 箱子的一半寬
const SHELL = [[-0.42, 0.475], [-0.42, 0.1], [-0.37, 0.05], [0.37, 0.05], [0.42, 0.1], [0.42, 0.475], [0.375, 0.475], [0.375, 0.1], [-0.375, 0.1], [-0.375, 0.475]]; // U 形外殼：前板、底、後板
const LID = [[-0.46, 0.575], [-0.46, 0.63], [-0.36, 0.73], [0.36, 0.73], [0.46, 0.63], [0.46, 0.575]];

// 平滑的雜訊，0 到 1，灰塵才會一塊一塊的
function patch(x, y, z, seed) {
  const at = (i, j, k) => { const n = Math.sin(i * 127.1 + j * 311.7 + k * 74.7 + seed * 17.3) * 43758.5453; return n - Math.floor(n); };
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), s = (v) => v * v * (3 - 2 * v), u = s(x - i), v = s(y - j), w = s(z - k);
  const row = (b, c) => lerp(at(i, b, c), at(i + 1, b, c), u);
  return lerp(lerp(row(j, k), row(j + 1, k), v), lerp(row(j, k + 1), row(j + 1, k + 1), v), w);
}

// 把輪廓繞著中軸轉成曲面，正面 +z 是 0 度。輪廓往上走時面朝外，折回來往下走就面朝裡
function turned(line, sides, from = 0, to = TAU, bend = null) {
  const whole = to - from >= TAU - 1e-6, wide = whole ? sides : sides + 1, points = [], faces = [];
  for (let j = 0; j < line.length; j++) for (let i = 0; i < wide; i++) {
    let r = line[j][0], y = line[j][1], a = from + (to - from) * i / sides;
    if (bend) [r, y, a] = bend(i, j);
    points.push(Math.sin(a) * r, y, Math.cos(a) * r);
  }
  for (let j = 0; j < line.length - 1; j++) for (let i = 0; i < sides; i++) {
    const a = j * wide + i, b = j * wide + (i + 1) % wide;
    faces.push(a, b, b + wide, a, b + wide, a + wide);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  g.setIndex(faces);
  g.computeVertexNormals();
  return g;
}

// 截面往裡縮。點的順序要從後面往上、經過頂端到前面，反過來會變成往外長
function inset(line, deep) {
  const n = line.length, out = line.map((a, i) => { const b = line[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; });
  return line.map(([z, y], i) => {
    const [a, b] = out[(i + n - 1) % n], [c, d] = out[i], k = deep / (1 + a * c + b * d);
    return [z - (a + c) * k, y - (b + d) * k];
  });
}

// 把截面沿著 x 拉長，每個邊都削一道斜角。grid 是格子大小，灰塵畫在格子的頂點上
function bar(line, x0, x1, cut = 0.01, grid = 9) {
  let area = 0;
  line.forEach(([z, y], i) => { const [w, v] = line[(i + 1) % line.length]; area += z * v - w * y; });
  const way = area > 0 ? line.slice().reverse() : line, n = way.length;
  const soft = way.flatMap(([z, y], i) => [way[(i + n - 1) % n], way[(i + 1) % n]].map(([w, v]) => { const l = Math.hypot(w - z, v - y), k = Math.min(cut / l, 0.4); return [z + (w - z) * k, y + (v - y) * k]; }));
  const small = inset(soft, cut * 0.8), split = soft.map(([z, y], i) => { const [w, v] = soft[(i + 1) % soft.length]; return Math.max(1, Math.round(Math.hypot(w - z, v - y) / grid)); });
  const cutUp = (l) => l.flatMap(([z, y], i) => { const [w, v] = l[(i + 1) % l.length]; return Array.from({ length: split[i] }, (_, k) => [z + (w - z) * k / split[i], y + (v - y) * k / split[i]]); });
  const full = cutUp(soft), ends = cutUp(small), long = Math.max(1, Math.round((x1 - x0) / grid));
  const rings = [[x0, ends], ...Array.from({ length: long + 1 }, (_, i) => [x0 + cut + (x1 - x0 - cut * 2) * i / long, full]), [x1, ends]], points = [];
  const put = (x, [z, y]) => points.push(x, y, z);
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < full.length; j++) {
    const k = (j + 1) % full.length, [u, a] = rings[i], [v, b] = rings[i + 1];
    put(u, a[j]); put(u, a[k]); put(v, b[k]);
    put(u, a[j]); put(v, b[k]); put(v, b[j]);
  }
  for (const face of THREE.ShapeUtils.triangulateShape(small.map(([z, y]) => new THREE.Vector2(z, y)), [])) {
    const [a, b, c] = face.map((i) => small[i]), turn = (b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]) > 0; // 正的朝 +x
    for (const p of turn ? [a, b, c] : [a, c, b]) put(x1, p);
    for (const p of turn ? [a, c, b] : [a, b, c]) put(x0, p);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  g.computeVertexNormals();
  return g;
}
const slab = ([w, h, d], cut, grid) => bar([[-d / 2, -h / 2], [-d / 2, h / 2], [d / 2, h / 2], [d / 2, -h / 2]], -w / 2, w / 2, cut, grid);

// 基礎資源箱子：白色的長方形箱子，被丟在這裡很久，積滿灰塵
// open(k) 掀開蓋子，k 從 0 到 1，裡面會透出光
export function chest(random = randomFrom(1)) {
  const body = new Build(), lid = new Build(), light = new Build(), gem = new Build(), seed = random() * 50;
  const tint = new THREE.Color(), dust = new THREE.Color();

  // 灰塵直接畫在頂點上：朝上的面最厚，接縫旁和靠近地面的地方也會積
  const dusty = (build, much) => {
    const { position: p, normal: n, color: c } = build.solid.at(-1).attributes;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), up = n.getY(i);
      const big = patch(x * 5, y * 5, z * 5, seed), small = patch(x * 15, y * 15, z * 15, seed + 9), spots = big * 0.65 + small * 0.35;
      const top = smoothstep(up, 0.15, 0.85) * (0.24 + 0.76 * smoothstep(spots, 0.42, 0.55));
      const low = smoothstep(0.24 - y + spots * 0.2, 0.08, 0.24) * 0.85;
      const crack = (1 - smoothstep(Math.abs(Math.abs(x) - CUT), 0.03, 0.12)) * smoothstep(spots, 0.38, 0.6) * 0.6;
      const film = 0.08 + 0.42 * smoothstep(spots, 0.46, 0.6); // 直立的面也有一塊一塊的
      dust.lerpColors(DUST, DUST_LIGHT, small);
      tint.fromBufferAttribute(c, i).lerp(dust, clamp(Math.max(top, low, crack, film) * much, 0, 0.92)).toArray(c.array, i * 3);
    }
  };
  const add = (build, geometry, color, top, options, much) => { build.add(geometry, color, { top, kind: KIND.plain, ...options }); dusty(build, much); };
  const white = (build, geometry, options) => add(build, geometry, WHITE_LOW, WHITE, options, 1);
  const dark = (build, geometry, options, much = 0.25) => add(build, geometry, DARK, DARK_LIGHT, options, much);
  const steel = (build, geometry, options) => add(build, geometry, STEEL, STEEL_LIGHT, options, 0.35);

  // 箱身：裡面是深色的內箱，外面三塊白色 U 形外殼從前面包到底、再包到後面
  const nudge = () => (random() - 0.5) * 0.006; // 手工拼的，每塊高低差一點點
  const pushed = (line, k) => line.map(([z, y]) => [z + Math.sign(z) * (Math.abs(z) > 0.4 ? k : 0), y]);
  for (const s of [-1, 1]) {
    white(body, bar(pushed(SHELL, 0.012 + nudge()), s > 0 ? CUT + SEAM : -HALF, s > 0 ? HALF : -CUT - SEAM, 0.012, 0.07));
    dark(body, slab([0.035, 0.44, 0.76], 0.008), { at: [s * 0.6, 0.32, 0] }); // 側面
    for (const z of [-0.2, 0.2]) dark(body, slab([0.035, 0.3, 0.13], 0.014), { at: [s * 0.622, 0.25, z] });
    steel(body, slab([0.016, 0.018, 0.72], 0.004), { at: [s * 0.62, 0.425, 0] });
    dark(body, slab([0.05, 0.065, 0.82], 0.01), { at: [s * 0.615, 0.515, 0] }); // 交界的黑灰色邊框
    dark(body, slab([1.2, 0.065, 0.05], 0.01), { at: [0, 0.515, s * 0.392] });
    dark(body, slab([1.2, 0.4, 0.02], 0.004), { at: [0, 0.3, s * 0.365] });
    // 側面的提把
    for (const z of [-0.1, 0.1]) steel(body, slab([0.05, 0.026, 0.026], 0.005), { at: [s * 0.64, 0.36, z] });
    dark(body, slab([0.028, 0.034, 0.25], 0.009), { at: [s * 0.668, 0.36, 0] });
    // 前面兩角的小蓋板和長孔
    dark(body, slab([0.15, 0.07, 0.012], 0.005), { at: [s * 0.52, 0.16, 0.432] });
    steel(body, slab([0.016, 0.026, 0.012], 0.003), { at: [s * 0.52, 0.143, 0.439] });
    dark(body, slab([0.042, 0.014, 0.008], 0.003), { at: [s * 0.57, 0.39, 0.432], turn: [0, 0, s * 0.8] });
    dark(body, slab([0.042, 0.014, 0.008], 0.003), { at: [s * 0.26, 0.42, 0.42], turn: [0, 0, -s * 0.8] });
    // 後面的轉軸
    dark(body, slab([0.12, 0.09, 0.05], 0.01), { at: [s * CUT, 0.5, -0.45] });
  }
  white(body, bar(SHELL, -CUT + SEAM, CUT - SEAM, 0.012, 0.07));
  white(body, slab([0.56, 0.25, 0.02], 0.012, 0.06), { at: [0, 0.255, 0.422] }); // 中間壓出來的面板

  // 蓋子：左、中、右三塊，中間兩道溝各有一條鋼帶，往前折下來變成扣環
  white(lid, bar(LID, -CUT + STRAP, CUT - STRAP, 0.013, 0.05));
  dark(lid, slab([1.14, 0.03, 0.7], 0.008), { at: [0, 0.563, 0] }); // 蓋子底面
  const bracket = [[0.436, 0.35], [0.492, 0.36], [0.5, 0.625], [0.388, 0.748], [0.3, 0.748], [0.3, 0.72], [0.366, 0.72], [0.455, 0.62]].reverse();
  for (const s of [-1, 1]) {
    white(lid, bar(LID.map(([z, y]) => [z, y + nudge() * 0.3]), s > 0 ? CUT + STRAP : -HALF - 0.02, s > 0 ? HALF + 0.02 : -CUT - STRAP, 0.013, 0.05));
    const x = s * CUT;
    dark(lid, bar(inset(LID, 0.022), x - STRAP - 0.01, x + STRAP + 0.01, 0.003));
    steel(lid, bar(inset(LID, 0.006), x - 0.015, x + 0.015, 0.004, 0.09));
    for (const z of [-0.2, 0.16]) steel(lid, slab([0.13, 0.012, 0.02], 0.004), { at: [x, 0.734, z] }); // 橫扣
    for (const k of [-1, 1]) steel(lid, bar(bracket, x + k * 0.052 - 0.012, x + k * 0.052 + 0.012, 0.005));
    dark(lid, bar(inset(bracket, 0.008), x - 0.042, x + 0.042, 0.003));
    steel(lid, slab([0.125, 0.022, 0.06], 0.005), { at: [x, 0.358, 0.466] });
    add(lid, slab([0.07, 0.1, 0.02], 0.007), 0xb9c3c8, 0xdfe6e8, { at: [x, 0.435, 0.49], turn: [-0.03, 0, 0] }, 0.4); // 扳開的扣片
    dark(lid, slab([0.045, 0.012, 0.012], 0.003), { at: [x, 0.462, 0.502] });
    // 蓋子前後緣的缺口
    for (const z of [-1, 1]) dark(lid, slab([0.07, 0.012, 0.045], 0.005), { at: [s * 0.2, 0.7, z * 0.394], turn: [z * Math.PI / 4, 0, 0] });
  }
  dark(lid, slab([0.56, 0.03, 0.03], 0.008), { at: [0, RIM, HINGE] });

  // 積灰：一段一段堆著，兩頭變薄。at(i, 多遠) 回傳那一點的位置
  const heap = (build, wide, high, at) => {
    const sides = 14, seedAt = random() * 9, points = [], faces = [];
    for (let j = 0; j < 4; j++) for (let i = 0; i <= sides; i++) {
      const k = Math.sin(Math.PI * i / sides) ** 0.7 * (0.7 + 0.6 * patch(i * 0.5, 0, 0, seedAt)), [out, up] = [[1, 0], [0.6, 0.55], [0.2, 0.95], [-0.15, 1]][j], [x, y, z] = at(i / sides, out * wide * k);
      points.push(x, y + up * high * k - 0.002, z);
    }
    for (let j = 0; j < 3; j++) for (let i = 0; i < sides; i++) { const a = j * (sides + 1) + i, b = a + sides + 1; faces.push(a, a + 1, b + 1, a, b + 1, b); }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
    g.setIndex(faces);
    g.computeVertexNormals();
    build.add(g, 0x8f7f69, { top: 0xb5a68c, kind: KIND.plain, smooth: true });
  };
  for (const [from, long] of [[0.35, 1.5], [2.5, 1.1], [4.5, 1.3]]) {
    const start = from + (random() - 0.5) * 0.5;
    heap(lid, 0.055, 0.022, (u, out) => { const a = start + long * u, r = 0.168 + out; return [Math.sin(a) * r, 0.73, Math.cos(a) * r]; });
  }
  for (const s of [-1, 1]) { // 外殼側邊的凹槽裡
    const z = (random() - 0.5) * 0.2;
    heap(body, 0.032, 0.05, (u, out) => [s * (0.62 + out), 0.096, z + s * (0.3 - 0.6 * u)]);
  }

  // 蓋子頂上的八角底座，能量石嵌在裡面，四根爪子扣住
  dark(lid, turned([[0.172, 0.72], [0.172, 0.744], [0.158, 0.757], [0.125, 0.757], [0.108, 0.735]], 8, TAU / 16, TAU + TAU / 16));
  for (let i = 0; i < 4; i++) { const a = TAU / 8 + i * TAU / 4; dark(lid, slab([0.045, 0.03, 0.065], 0.006), { at: [Math.sin(a) * 0.118, 0.767, Math.cos(a) * 0.118], turn: [0, a, 0] }); }
  gem.add(turned([[0.112, 0.737], [0.108, 0.767], [0.066, 0.807], [0.0001, 0.811]], 8, TAU / 16, TAU + TAU / 16), GEM[1], { glow: true });
  { // 每個切面一個顏色，發光也看得出形狀
    const { normal: n, color: c } = gem.glow[0].attributes;
    for (let i = 0; i < n.count; i++) {
      const k = clamp(n.getY(i) * 0.45 - n.getX(i) * 0.4 + n.getZ(i) * 0.3, 0, 1);
      tint.set(GEM[k < 0.4 ? 0 : 1]).lerp(dust.set(GEM[k < 0.4 ? 1 : 2]), k < 0.4 ? k / 0.4 : (k - 0.4) / 0.6).toArray(c.array, i * 3);
    }
  }
  light.add(new THREE.PlaneGeometry(1.17, 0.71, 8, 6).rotateX(-Math.PI / 2), AMBER, { at: [0, 0.44, 0], glow: true });
  { const { position: p, color: c } = light.glow[0].attributes; for (let i = 0; i < p.count; i++) tint.set(0x9a3f08).lerp(dust.set(AMBER), 1 - Math.max(Math.abs(p.getX(i)) / 0.585, Math.abs(p.getZ(i)) / 0.355) ** 2).toArray(c.array, i * 3); } // 中間亮、邊緣暗

  const group = new THREE.Group(), top = new THREE.Group(), cover = done(lid), jewel = done(gem), inside = done(light);
  top.position.set(0, RIM, HINGE);
  for (const part of [cover, jewel]) part.position.set(0, -RIM, -HINGE);
  top.add(cover, jewel);
  inside.visible = false;
  group.add(done(body), top, inside);
  return {
    group,
    open(k) {
      top.rotation.x = -clamp(k, 0, 1) * 1.85;
      inside.visible = k > 0.02;
    },
    update() {},
  };
}
