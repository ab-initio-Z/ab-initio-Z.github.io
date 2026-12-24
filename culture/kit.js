// 文明素材的建模工具。每個文明用同一套尺寸做部件，所以任何文明的部件都接得起來。
// 一格寬 4 公尺、一層高 4 公尺。零件只記「哪一種顏色」（角色），真正的顏色由色盤決定，換色盤不用重做模型。
import * as THREE from "three";

export const TAU = Math.PI * 2;
export const CELL = 4;
export const STOREY = 4;

// 顏色的角色。前七個由每個文明的色盤決定，後面的有預設值，色盤也可以改
export const ROLES = ["main", "second", "trim", "roof", "accent", "metal", "glow", "dark", "wood", "cloth", "plant", "water"];
export const DEFAULTS = { dark: "#1d1f26", wood: "#7b5438", cloth: "#d9ccb0", plant: "#6f9350", water: "#3f8f96" };
// 表面的紋路，畫法在 material.js
export const SURFS = ["plain", "stone", "brick", "rubble", "wood", "plank", "plaster", "tile", "slate", "thatch", "metal", "patina", "cloth", "leaf", "glass", "glow", "glaze", "rock", "ice"];
// 沒有指定時，每種角色用什麼紋路
export const ROLE_SURF = { main: "stone", second: "stone", trim: "plain", roof: "tile", accent: "plain", metal: "metal", glow: "glow", dark: "plain", wood: "wood", cloth: "cloth", plant: "leaf", water: "glass" };

export function randomFrom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- 開口的輪廓 ----------

// 拱的形狀：從右邊起拱點到左邊起拱點，寬和高都是 1（x 從 0.5 到 -0.5）
const ARCHES = {
  round: () => Array.from({ length: 13 }, (_, i) => [Math.cos(i * Math.PI / 12) / 2, Math.sin(i * Math.PI / 12)]),
  pointed: () => {
    const right = Array.from({ length: 7 }, (_, i) => { const a = i * Math.PI / 18; return [Math.cos(a) - 0.5, Math.sin(a) / Math.sin(Math.PI / 3)]; });
    return [...right, ...right.slice(0, -1).reverse().map(([x, y]) => [-x, y])];
  },
  ogee: () => {
    const right = [[0.5, 0], [0.49, 0.18], [0.44, 0.34], [0.34, 0.48], [0.22, 0.58], [0.12, 0.68], [0.05, 0.82], [0, 1]];
    return [...right, ...right.slice(0, -1).reverse().map(([x, y]) => [-x, y])];
  },
  trefoil: () => { // 三個圓瓣
    const out = [], lobe = (cx, cy, r, from, to) => { for (let i = 0; i <= 6; i++) { const a = from + (to - from) * i / 6; out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r * 1.05]); } };
    lobe(0.24, 0.3, 0.26, -0.6, 1.75); lobe(0, 0.68, 0.3, 0.1, Math.PI - 0.1); lobe(-0.24, 0.3, 0.26, Math.PI - 1.75, Math.PI + 0.6);
    return out;
  },
  step: () => { // 疊澀：一階一階往內收
    const right = [[0.5, 0], [0.5, 0.25], [0.38, 0.25], [0.38, 0.5], [0.26, 0.5], [0.26, 0.75], [0.14, 0.75], [0.14, 1]];
    return [...right, ...right.slice().reverse().map(([x, y]) => [-x, y])];
  },
  tri: () => [[0.5, 0], [0.07, 1], [-0.07, 1], [-0.5, 0]],
  flat: () => [[0.5, 1], [-0.5, 1]],
  trap: () => [[0.39, 1], [-0.39, 1]], // 上窄下寬
};
const RISE = { round: 0.5, pointed: 0.87, ogee: 0.85, trefoil: 0.8, step: 0.7, tri: 0.9, flat: 0, trap: 0 };

// 開口 { x, y, w, h, shape, rise }：x 是中心，y 是底，h 是總高（含拱）。回傳逆時針的點，從右下角開始
export function outline({ x = 0, y = 0, w, h, shape = "flat", rise, points }) {
  if (points) return points.map(([a, b]) => [a + x, b + y]);
  if (shape === "circle") return Array.from({ length: 24 }, (_, i) => [x + Math.cos(i * TAU / 24) * w / 2, y + h / 2 + Math.sin(i * TAU / 24) * h / 2]);
  if (!RISE[shape]) return [[x + w / 2, y], ...ARCHES[shape]().map(([a, b]) => [x + a * w, y + b * h]), [x - w / 2, y]];
  const up = Math.min(rise ?? RISE[shape] * w, h * 0.85);
  return [[x + w / 2, y], ...ARCHES[shape]().map(([a, b]) => [x + a * w, y + h - up + b * up]), [x - w / 2, y]];
}
// 把開口往外擴 t，做外框用。落地的開口底部不擴
function widen(o, t) {
  const floor = (o.y ?? 0) <= 0.001 && o.shape !== "circle", w = o.w + t * 2;
  const rise = RISE[o.shape ?? "flat"] ? Math.min(o.rise ?? RISE[o.shape] * o.w, o.h * 0.85) * w / o.w : undefined;
  return { ...o, y: (o.y ?? 0) - (floor ? 0 : t), w, h: o.h + (floor ? t : t * 2), rise };
}

// ---------- 幾何 ----------

const fromTriangles = (list, light) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(list, 3));
  if (light) g.userData.light = light;
  return g;
};

// 倒角的方塊，倒角的面亮一點，稜線才會清楚
function chamfer(w, h, d, c) {
  const half = [w / 2, h / 2, d / 2], out = [], light = [];
  const at = (axis, s) => s.map((v, k) => v * (k === axis ? half[k] : half[k] - c));
  const face = (points, bright) => {
    const [a, b, e] = points, n = [0, 1, 2].map((k) => (b[(k + 1) % 3] - a[(k + 1) % 3]) * (e[(k + 2) % 3] - a[(k + 2) % 3]) - (b[(k + 2) % 3] - a[(k + 2) % 3]) * (e[(k + 1) % 3] - a[(k + 1) % 3]));
    const mid = [0, 1, 2].map((k) => points.reduce((sum, p) => sum + p[k], 0));
    if (n[0] * mid[0] + n[1] * mid[1] + n[2] * mid[2] < 0) points.reverse();
    for (let i = 1; i < points.length - 1; i++) { out.push(...points[0], ...points[i], ...points[i + 1]); light.push(bright, bright, bright); }
  };
  const sign = [-1, 1];
  for (let a = 0; a < 3; a++) {
    const b = (a + 1) % 3, e = (a + 2) % 3;
    for (const sa of sign) {
      face([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sb, se]) => { const s = []; s[a] = sa; s[b] = sb; s[e] = se; return at(a, s); }), 1);
      for (const sb of sign) {
        const s = (se) => { const v = []; v[a] = sa; v[b] = sb; v[e] = se; return v; };
        face([at(a, s(-1)), at(a, s(1)), at(b, s(1)), at(b, s(-1))], 1.2);
      }
    }
  }
  for (const x of sign) for (const y of sign) for (const z of sign) face([0, 1, 2].map((k) => at(k, [x, y, z])), 1.25);
  return fromTriangles(out, light);
}

function extrude(points, depth, holes, c) {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  shape.holes = holes.map((h) => new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y))));
  const g = new THREE.ExtrudeGeometry(shape, c > 0
    ? { depth: depth - c * 2, bevelEnabled: true, bevelThickness: c, bevelSize: c, bevelOffset: -c, bevelSegments: 1, curveSegments: 1 }
    : { depth, bevelEnabled: false, curveSegments: 1 });
  g.translate(0, 0, -depth / 2 + Math.max(c, 0));
  if (c > 0) {
    g.computeVertexNormals();
    const n = g.attributes.normal;
    g.userData.light = Array.from({ length: n.count }, (_, i) => { const z = Math.abs(n.getZ(i)); return z > 0.2 && z < 0.95 ? 1.2 : 1; });
  }
  return g;
}

const UP = new THREE.Vector3(0, 1, 0);
const va = new THREE.Vector3(), vb = new THREE.Vector3(), vc = new THREE.Vector3(), vn = new THREE.Vector3(), vu = new THREE.Vector3(), vv = new THREE.Vector3(), vl = new THREE.Vector3(), vg = new THREE.Vector3();
const placer = new THREE.Object3D();

/*
  基本約定
  - 單位公尺，y 往上，正面朝 +z。
  - 每個零件的原點在「底面中心」，at 是底面中心的位置，turn 是繞原點的弧度。加上 mid: true 時原點改在正中央。
  - 顏色只寫角色："main" 主體、"second" 次要、"trim" 框線、"roof" 屋頂、"accent" 重點、"metal" 金屬、"glow" 發光，
    以及 "dark" 洞內暗處、"wood"、"cloth"、"plant"、"water"。
  共用選項 { at, turn, scale, mid, shade, top, surf, smooth, rough }
    shade  明暗倍數，預設 1；top 頂端的明暗，由下往上漸層
    surf   紋路，見 SURFS；沒寫就用這個文明替該角色選的紋路
    smooth 圓滑的面（預設是一面一面的）
    rough  把頂點推歪幾公尺，用在石頭、廢墟
*/
export class Kit {
  constructor(seed = 1) {
    this.random = randomFrom(seed);
    this.seed = seed;
    this.data = { position: [], normal: [], map: [], role: [], shade: [], surf: [], order: [] };
    this.count = 0;
    this.stack = [new THREE.Matrix4()];
  }
  get triangles() { return this.data.role.length / 3; }

  // 隨機小工具
  between(a, b) { return a + (b - a) * this.random(); }
  chance(p) { return this.random() < p; }
  one(list) { return list[Math.floor(this.random() * list.length)]; }

  // 把一組零件一起搬動：k.in({ at, turn, scale }, () => { ... })。scale 可以是負的（鏡射）
  in({ at = [0, 0, 0], turn = [0, 0, 0], scale = 1 }, draw) {
    placer.position.set(...at); placer.rotation.set(...turn);
    placer.scale.set(...(Array.isArray(scale) ? scale : [scale, scale, scale]));
    placer.updateMatrix();
    this.stack.push(this.stack.at(-1).clone().multiply(placer.matrix));
    draw(); this.stack.pop();
    return this;
  }
  // 左右對稱：draw 會執行兩次，s 是 1 和 -1（-1 那次會鏡射）
  mirror(draw) { for (const s of [1, -1]) this.in({ scale: [s, 1, 1] }, () => draw(s)); return this; }
  // 繞著 y 軸平均排 n 份：k.around(8, 2, (i, angle) => { ... })，每份的 +z 朝外、位在半徑 r
  around(n, r, draw, from = 0) {
    for (let i = 0; i < n; i++) { const a = from + i * TAU / n; this.in({ at: [Math.sin(a) * r, 0, Math.cos(a) * r], turn: [0, a, 0] }, () => draw(i, a)); }
    return this;
  }

  add(geometry, role, { at = [0, 0, 0], turn = [0, 0, 0], scale = 1, mid = false, shade = 1, top = shade, surf, smooth = false, rough = 0 } = {}) {
    if (!ROLES.includes(role)) throw new Error(`沒有這種顏色角色：${role}`);
    if (surf && !SURFS.includes(surf)) throw new Error(`沒有這種紋路：${surf}`);
    const { light } = geometry.userData;
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    if (mid) { g.computeBoundingBox(); g.translate(0, -(g.boundingBox.min.y + g.boundingBox.max.y) / 2, 0); }
    if (rough) {
      const p = g.attributes.position;
      const wobble = (x, y, z, k) => { const n = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719 + this.seed * 4.13 + k * 19.19) * 43758.5453; return (n - Math.floor(n) - 0.5) * 2 * rough; };
      for (let i = 0; i < p.count; i++) {
        const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => Math.round(v * 500) / 500);
        p.setXYZ(i, x + wobble(x, y, z, 1), y + wobble(x, y, z, 2), z + wobble(x, y, z, 3));
      }
    }
    if (!g.attributes.normal || !smooth || rough) g.computeVertexNormals();
    g.computeBoundingBox();
    const { min, max } = g.boundingBox, size = [max.x - min.x, max.y - min.y, max.z - min.z];
    placer.position.set(...at); placer.rotation.set(...turn);
    placer.scale.set(...(Array.isArray(scale) ? scale : [scale, scale, scale]));
    placer.updateMatrix();
    const matrix = this.stack.at(-1).clone().multiply(placer.matrix), normals = new THREE.Matrix3().getNormalMatrix(matrix), flip = matrix.determinant() < 0;
    const across = size.map((s, k) => s * placer.scale.getComponent(k)), longest = across.indexOf(Math.max(...across));
    vl.set(0, 0, 0).setComponent(longest, 1).transformDirection(matrix); // 木紋順著零件最長的方向
    const p = g.attributes.position, n = g.attributes.normal, out = this.data, r = ROLES.indexOf(role), s = surf ? SURFS.indexOf(surf) : -1, turnIn = this.count ? 1 + (this.count - 1) % 55 : 0; // 55 是試出來撞號最少的
    this.count++;
    for (let i = 0; i < p.count; i += 3) {
      const order = flip ? [i, i + 2, i + 1] : [i, i + 1, i + 2];
      const [a, b, c] = [va, vb, vc].map((v, k) => v.fromBufferAttribute(p, order[k]).applyMatrix4(matrix));
      vn.copy(b).sub(a).cross(vu.copy(c).sub(a));
      if (vn.lengthSq() < 1e-14) continue; // 沒有面積的三角形
      vn.normalize();
      // 這個面上的兩個方向：橫向和往上，磚縫、瓦片才會排整齊
      if (Math.abs(vn.y) > 0.95) { vu.set(1, 0, 0); vv.set(0, 0, 1); } else { vu.crossVectors(UP, vn).normalize(); vv.crossVectors(vn, vu); }
      vg.crossVectors(vn, vl); if (vg.lengthSq() < 0.05) vg.copy(vu); vg.normalize();
      for (const [k, v] of [a, b, c].entries()) {
        out.position.push(v.x, v.y, v.z);
        out.map.push(v.dot(vu), v.dot(vv), v.dot(vg), v.dot(vl));
        const j = order[k];
        out.role.push(r); out.surf.push(s); out.order.push(turnIn);
        const up = size[1] ? (p.getY(j) - min.y) / size[1] : 0;
        out.shade.push((shade + (top - shade) * up) * (light ? light[j] : 1));
      }
      for (const j of order) {
        if (smooth) vu.fromBufferAttribute(n, j).applyMatrix3(normals).normalize(); else vu.copy(vn);
        out.normal.push(vu.x, vu.y, vu.z);
      }
    }
    geometry.dispose();
    return this;
  }

  // ---------- 基本形狀 ----------

  // 方塊。夠厚的會自動倒角，bevel: 0 取消
  box(w, h, d, role, o = {}) {
    const small = Math.min(w, h, d), c = o.bevel ?? (small >= 0.16 ? Math.min(0.045, small * 0.14) : 0);
    return this.add((c > 0 ? chamfer(w, h, d, c) : new THREE.BoxGeometry(w, h, d)).translate(0, h / 2, 0), role, o);
  }
  // 圓柱、圓錐、多角柱：上半徑、下半徑、高。n 是邊數，turn 不寫時平的一面朝前（n 為 4 的倍數時）
  tube(rt, rb, h, role, o = {}) {
    const n = o.n ?? 12;
    return this.add(new THREE.CylinderGeometry(rt, rb, h, n, 1, o.open ?? false).rotateY(n % 4 === 0 ? Math.PI / n : 0).translate(0, h / 2, 0), role, o);
  }
  // 球。原點在底部；squash 是高和寬的比例
  ball(r, role, o = {}) {
    return this.add(new THREE.SphereGeometry(r, o.n ?? 12, Math.max(4, Math.round((o.n ?? 12) * 0.6))).scale(1, o.squash ?? 1, 1).translate(0, r * (o.squash ?? 1), 0), role, o);
  }
  // 半球屋頂：半徑、高
  dome(r, h, role, o = {}) {
    return this.add(new THREE.SphereGeometry(r, o.n ?? 16, 6, 0, TAU, 0, Math.PI / 2).scale(1, h / r, 1), role, o);
  }
  // 車床：[[半徑, y], ...] 由下往上，繞 y 軸轉一圈
  lathe(points, role, o = {}) {
    return this.add(new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(Math.max(r, 0.0001), y)), o.n ?? 16), role, o);
  }
  // 平面輪廓 [[x, y], ...]（逆時針）擠出厚度，前後置中於 z。holes 可以放開口物件或點的陣列。原點就是輪廓的 (0, 0)
  slab(points, depth, role, o = {}) {
    const holes = (o.holes ?? []).map((h) => (Array.isArray(h) ? h : outline(h)));
    return this.add(extrude(points, depth, holes, o.bevel ?? Math.min(0.03, depth * 0.15)), role, o);
  }
  // 牆：寬、高、厚，openings 是開口的陣列 [{ x, y, w, h, shape, rise }]。y 是 0 的開口會落地
  wall(w, h, d, role, o = {}) {
    const all = o.openings ?? [], low = (q) => (q.points ? Math.min(...outline(q).map((p) => p[1])) : q.y ?? 0);
    const onFloor = all.filter((q) => low(q) <= 0.001 && q.shape !== "circle").sort((a, b) => (a.x ?? 0) - (b.x ?? 0));
    const points = [[-w / 2, 0], ...onFloor.flatMap((q) => outline(q.points ? q : { ...q, y: 0 }).reverse()), [w / 2, 0], [w / 2, h], [-w / 2, h]];
    return this.slab(points, d, role, { bevel: 0, ...o, holes: all.filter((q) => !onFloor.includes(q)) });
  }
  // 開口的外框：t 是框的寬度，d 是厚度
  frame(opening, t, d, role, o = {}) {
    const inner = outline(opening), outer = outline(widen(opening, t));
    if ((opening.y ?? 0) <= 0.001 && opening.shape !== "circle") return this.slab([...outer, ...inner.reverse()], d, role, o);
    return this.slab(outer, d, role, { ...o, holes: [inner] });
  }
  // 把開口填起來：玻璃、暗處、門板
  pane(opening, d, role, o = {}) { return this.slab(outline(opening), d, role, { bevel: 0, ...o }); }
  // 哥德窗花：直欞、小尖拱和上方的圓花。bars 是分成幾格
  tracery(opening, role, { bars = 2, t = 0.09, d = 0.16, ...o } = {}) {
    const { x = 0, y = 0, w, h, shape = "pointed" } = opening, up = Math.min(opening.rise ?? RISE[shape] * w, h * 0.85), spring = y + h - up, each = w / bars;
    return this.in(o, () => {
      for (let i = 1; i < bars; i++) this.box(t, spring - y + up * 0.12, d, role, { at: [x - w / 2 + i * each, y, 0], bevel: 0 });
      for (let i = 0; i < bars; i++) this.frame({ x: x - w / 2 + (i + 0.5) * each, y: spring - each * 0.5, w: each - t, h: each * 0.5 + up * 0.36, shape: "pointed", rise: up * 0.36 }, t / 2, d * 0.8, role, { bevel: 0 });
      const r = w * (shape === "round" ? 0.17 : 0.16), cy = spring + up * 0.56;
      this.ring(r, t * 0.5, role, { at: [x, cy, 0], n: 16 });
      for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + TAU / 8; this.box(r, t * 0.5, d * 0.5, role, { at: [x + Math.cos(a) * r * 0.5, cy + Math.sin(a) * r * 0.5, 0], turn: [0, 0, a], bevel: 0, mid: true }); }
    });
  }
  // 三角形山牆或屋頂：屋脊沿著 z，三角形朝前。ridge: "x" 時屋脊改成左右向
  gable(w, h, d, role, o = {}) {
    if (o.ridge === "x") { const g = extrude([[-d / 2, 0], [d / 2, 0], [0, h]], w, [], o.bevel ?? 0); return this.add(g.rotateY(Math.PI / 2), role, o); }
    return this.slab([[-w / 2, 0], [w / 2, 0], [0, h]], d, role, { bevel: 0, ...o });
  }
  // 四面坡屋頂。ridge 是屋脊長度（沿較長的一邊），0 就是金字塔；flat 是頂部平台的比例（0 到 1）
  hip(w, h, d, role, o = {}) {
    const flat = o.flat ?? 0, ridge = o.ridge ?? Math.abs(w - d), tx = flat ? w / 2 * flat : w >= d ? ridge / 2 : 0, tz = flat ? d / 2 * flat : d > w ? ridge / 2 : 0;
    const b = [[-w / 2, 0, d / 2], [w / 2, 0, d / 2], [w / 2, 0, -d / 2], [-w / 2, 0, -d / 2]], t = [[-tx, h, tz], [tx, h, tz], [tx, h, -tz], [-tx, h, -tz]], out = [];
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; out.push(...b[i], ...b[j], ...t[j], ...b[i], ...t[j], ...t[i]); }
    out.push(...t[0], ...t[1], ...t[2], ...t[0], ...t[2], ...t[3], ...b[0], ...b[2], ...b[1], ...b[0], ...b[3], ...b[2]);
    return this.add(fromTriangles(out), role, o);
  }
  // 階梯：寬、總高、總深。最高一階靠 z = 0，往 +z 走下來
  steps(w, h, run, role, o = {}) {
    const n = o.n ?? Math.max(2, Math.round(h / 0.25));
    return this.in(o, () => { for (let i = 0; i < n; i++) this.box(w, h * (n - i) / n, run / n + (i ? 0.02 : 0), role, { shade: o.shade, surf: o.surf, bevel: o.bevel ?? 0.02, at: [0, 0, run * (i + 0.5) / n] }); });
  }
  // 兩點之間的方樑。t 是寬，d 是厚（預設相同）
  beam(from, to, t, role, o = {}) {
    va.set(...from); vb.set(...to);
    const length = va.distanceTo(vb), g = (Math.min(t, o.d ?? t) >= 0.16 && o.bevel !== 0 ? chamfer(t, length, o.d ?? t, 0.025) : new THREE.BoxGeometry(t, length, o.d ?? t)).translate(0, length / 2, 0);
    const light = g.userData.light;
    vb.sub(va).normalize();
    // 樑的寬面盡量朝前
    const z = Math.abs(vb.z) > 0.99 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 0, 1), xAxis = new THREE.Vector3().crossVectors(vb, z).normalize();
    g.applyMatrix4(new THREE.Matrix4().makeBasis(xAxis, vb.clone(), new THREE.Vector3().crossVectors(xAxis, vb))).translate(...from);
    if (light) g.userData.light = light;
    return this.add(g, role, { ...o, at: [0, 0, 0], turn: [0, 0, 0] });
  }
  // 圓環，畫在 xy 平面上，中心在原點。arc 是弧度；square: true 時是扁平的方形斷面，d 是厚度
  ring(r, t, role, o = {}) {
    if (o.square) {
      const n = o.n ?? 24, arc = o.arc ?? TAU, part = (R, back) => Array.from({ length: n + 1 }, (_, i) => { const a = arc * (back ? n - i : i) / n; return [Math.cos(a) * R, Math.sin(a) * R]; });
      return arc >= TAU - 0.001 ? this.slab(part(r + t).slice(0, -1), o.d ?? t, role, { ...o, holes: [part(r - t).slice(0, -1)] }) : this.slab([...part(r + t), ...part(r - t, true)], o.d ?? t, role, o);
    }
    return this.add(new THREE.TorusGeometry(r, t, o.sides ?? 5, o.n ?? 20, o.arc ?? TAU), role, o);
  }
  // 沿著一串點彎曲的管子：藤蔓、水管、繩子、捲曲的船首。taper 是尾端粗細的比例
  pipe(points, r, role, o = {}) {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), n = o.n ?? points.length * 4, sides = o.sides ?? 6;
    const g = new THREE.TubeGeometry(curve, n, r, sides, false), p = g.attributes.position, taper = o.taper ?? 1;
    if (taper !== 1) for (let i = 0; i <= n; i++) {
      const c = curve.getPointAt(i / n), k = 1 + (taper - 1) * i / n;
      for (let j = 0; j <= sides; j++) { const at = i * (sides + 1) + j; p.setXYZ(at, c.x + (p.getX(at) - c.x) * k, c.y + (p.getY(at) - c.y) * k, c.z + (p.getZ(at) - c.z) * k); }
    }
    return this.add(g, role, o);
  }
  // 平面上的螺旋，畫在 xy 平面。r 外半徑、turns 圈數、t 粗細。hand: -1 反向
  spiral(r, turns, t, role, o = {}) {
    const n = Math.round(turns * 10), points = Array.from({ length: n + 1 }, (_, i) => { const a = i / n * turns * TAU, k = r * (1 - i / n * 0.92); return [Math.cos(a) * k * (o.hand ?? 1), Math.sin(a) * k, 0]; });
    return this.pipe(points, t, role, { n: n * 2, sides: 5, taper: 0.55, ...o });
  }

  // ---------- 常用的小東西 ----------

  // 六角晶柱
  crystal(h, r, role = "glow", o = {}) {
    return this.in(o, () => { this.tube(r * 0.8, r, h * 0.7, role, { n: 6, shade: 0.75, top: 1, surf: o.surf }); this.tube(0, r * 0.8, h * 0.3, role, { n: 6, at: [0, h * 0.7, 0], shade: 1, top: 1.3, surf: o.surf }); });
  }
  // 刻紋方塊：一格象形符號，size 是邊長，畫在 xy 平面、中心在原點。每次的圖案不同
  glyph(size, role, { d = 0.08, ...o } = {}) {
    const s = size / 2, t = size * 0.07, line = (x, y, w, h, a = 0) => this.box(w * size, h * size, d, role, { at: [x * size, y * size, d / 2], turn: [0, 0, a], bevel: 0, mid: true });
    return this.in(o, () => {
      const c = s * 0.55; // 圓角外框
      this.slab([[s, -c], [s, c], [c, s], [-c, s], [-s, c], [-s, -c], [-c, -s], [c, -s]], d, role, { at: [0, 0, d / 2], bevel: 0, holes: [[[s, -c], [s, c], [c, s], [-c, s], [-s, c], [-s, -c], [-c, -s], [c, -s]].map(([x, y]) => [x * (1 - t / s * 1.4), y * (1 - t / s * 1.4)])] });
      const kind = Math.floor(this.random() * 6);
      if (kind === 0) { for (let i = 0; i < 3; i++) this.tube(0.07 * size, 0.07 * size, d, role, { n: 8, at: [(i - 1) * 0.21 * size, 0.2 * size, 0], turn: [Math.PI / 2, 0, 0] }); line(0, -0.02, 0.6, 0.1); line(0, -0.2, 0.6, 0.1); }
      else if (kind === 1) this.spiral(0.3 * size, 1.6, 0.04 * size, role, { at: [0, 0, d / 2], hand: this.chance(0.5) ? 1 : -1 });
      else if (kind === 2) { line(-0.16, 0.12, 0.14, 0.14); line(0.16, 0.12, 0.14, 0.14); line(0, -0.02, 0.1, 0.22); line(0, -0.24, 0.42, 0.09); }
      else if (kind === 3) { this.ring(0.17 * size, 0.035 * size, role, { at: [0, 0, d / 2], n: 12, sides: 4 }); for (let i = 0; i < 4; i++) line(Math.cos(i * TAU / 4) * 0.3, Math.sin(i * TAU / 4) * 0.3, 0.14, 0.08, i * TAU / 4); }
      else if (kind === 4) { line(0, 0.24, 0.6, 0.08); line(-0.12, 0.08, 0.36, 0.08); line(-0.26, -0.08, 0.08, 0.3); line(0.06, -0.2, 0.4, 0.08); line(0.22, -0.04, 0.08, 0.24); }
      else { line(0, 0.18, 0.08, 0.3); line(-0.18, -0.08, 0.34, 0.08, 0.7); line(0.18, -0.08, 0.34, 0.08, -0.7); line(0, -0.26, 0.5, 0.08); }
    });
  }
  // 火焰
  flame(h, o = {}) { return this.in(o, () => { this.lathe([[0, 0], [h * 0.24, h * 0.22], [h * 0.17, h * 0.55], [0, h]], "glow", { n: 7, shade: 1.2, top: 0.8 }); }); }
  // 一叢葉子：半徑
  bush(r, o = {}) {
    return this.in(o, () => { for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + this.random(), q = i ? r * 0.62 : r * 0.8; this.add(new THREE.IcosahedronGeometry(q, 1).translate(0, q * 0.8, 0), "plant", { at: i ? [Math.cos(a) * r * 0.55, 0, Math.sin(a) * r * 0.55] : [0, r * 0.15, 0], shade: 0.7, top: 1.15 + this.random() * 0.15, rough: r * 0.07 }); } });
  }
  // 樹：kind 可以是 "round"（圓冠）、"pine"（針葉）、"cypress"（柏樹）、"palm"（棕櫚）、"dead"（枯樹）
  tree(h, kind = "round", o = {}) {
    return this.in(o, () => {
      const r = this.random() * TAU;
      if (kind === "dead") {
        this.pipe([[0, 0, 0], [0.04 * h, h * 0.3, 0], [-0.02 * h, h * 0.62, 0.02 * h], [0.05 * h, h, 0]], h * 0.045, "wood", { taper: 0.2 });
        for (let i = 0; i < 6; i++) { const a = r + i * 2.4, y = h * (0.36 + i * 0.09), l = h * (0.36 - i * 0.03); this.pipe([[0, y, 0], [Math.cos(a) * l * 0.5, y + l * 0.2, Math.sin(a) * l * 0.5], [Math.cos(a) * l * 0.8, y + l * 0.62, Math.sin(a) * l * 0.8]], h * 0.02, "wood", { taper: 0.2, sides: 4, n: 6 }); }
        return;
      }
      if (kind === "palm") {
        this.pipe([[0, 0, 0], [0.06 * h, h * 0.4, 0], [0.13 * h, h * 0.82, 0]], h * 0.035, "wood", { taper: 0.7 });
        for (let i = 0; i < 9; i++) { const a = r + i * TAU / 9, l = h * 0.38; this.in({ at: [0.13 * h, h * 0.82, 0], turn: [0, a, 0] }, () => { this.slab([[0, -0.02], [l * 0.5, h * 0.07], [l, -h * 0.13], [l * 0.5, h * 0.01]], h * 0.09, "plant", { bevel: 0, shade: 0.85 + (i % 3) * 0.12 }); }); }
        return;
      }
      this.tube(h * 0.03, h * 0.045, h * 0.4, "wood", { n: 7 });
      if (kind === "pine") for (let i = 0; i < 4; i++) this.tube(0, h * (0.24 - i * 0.045), h * 0.32, "plant", { n: 8, at: [0, h * (0.18 + i * 0.17), 0], turn: [0, i, 0], shade: 0.7, top: 1.15 });
      else if (kind === "cypress") this.lathe([[0, h * 0.1], [h * 0.09, h * 0.2], [h * 0.115, h * 0.42], [h * 0.07, h * 0.78], [0, h]], "plant", { n: 8, shade: 0.65, top: 1.1, rough: h * 0.008 });
      else this.bush(h * 0.34, { at: [0, h * 0.34, 0] });
    });
  }

  // 結束建模，回傳合併好的資料
  finish() {
    const d = this.data;
    return { position: new Float32Array(d.position), normal: new Float32Array(d.normal), map: new Float32Array(d.map), role: new Uint8Array(d.role), shade: new Float32Array(d.shade), surf: new Int8Array(d.surf), order: new Uint8Array(d.order) };
  }
}
