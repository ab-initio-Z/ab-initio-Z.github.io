// 星球爆炸後的一塊殘骸：上面是可以捏的地表，邊緣和裂縫是斷面，底下是懸空的岩底，岩石裡有發光的魔脈。
// 高低和位置都用「邊長的幾倍」表示，所以改變邊長時形狀不變。中心在原點，y = 0 是大約的地表高度。
import * as THREE from "three";
import { TAU, randomFrom } from "../drift/models/kit.js";

export const CELLS = 80;          // 每邊幾格
export const SIDE = CELLS + 1;    // 每邊幾個頂點
export const LOW = -0.25;
export const HIGH = 0.6;
export const EDGE = 0.2;          // rock 的最大值
const THIN = 0.02;                // 最薄的地方
export const GROUND = { auto: 0, plain: 1, dust: 2, rock: 3, peak: 4, scorch: 5, mana: 6 };

export const shape = { side: 60, thick: 0.26, veins: 45 }; // side 是公尺；thick 是岩底多深；veins 是魔脈多寡
export const colors = { plain: "#8a93ad", dust: "#c9a27c", rock: "#5d6a8a", peak: "#d5dbea", scorch: "#3a3442", side: "#54577a", ruin: "#cdbfa6", mana: "#4fe3ff" };
export const heights = new Float32Array(SIDE * SIDE); // 地表高度
export const base = new Float32Array(SIDE * SIDE);    // 所屬碎塊整塊高多少，岩底跟著它
export const rock = new Float32Array(SIDE * SIDE);    // 離邊緣多遠：正的有岩石，負的是虛空
export const ground = new Uint8Array(CELLS * CELLS);  // 每格的地面，0 是自動決定
const floor = new Float32Array(SIDE * SIDE);          // 岩底高度，由上面幾個算出來
const inner = new Float32Array(SIDE * SIDE);          // 往內離斷面多遠

const { clamp } = THREE.MathUtils;
const smooth = THREE.MathUtils.smoothstep;
const mix = THREE.MathUtils.lerp;

export const inside = (x, z) => Math.abs(x) <= 0.5 && Math.abs(z) <= 0.5;

// 某一點的值，和畫出來的三角形完全一致
function sample(list, x, z) {
  const gx = clamp((x + 0.5) * CELLS, 0, CELLS), gz = clamp((z + 0.5) * CELLS, 0, CELLS);
  const i = Math.min(Math.floor(gx), CELLS - 1), j = Math.min(Math.floor(gz), CELLS - 1), u = gx - i, v = gz - j, k = j * SIDE + i;
  const a = list[k], b = list[k + 1], c = list[k + SIDE], d = list[k + SIDE + 1];
  if ((i + j) % 2) return u + v < 1 ? a + u * (b - a) + v * (c - a) : d + (1 - u) * (c - d) + (1 - v) * (b - d);
  return u > v ? a + u * (b - a) + v * (d - b) : a + v * (c - a) + u * (d - c);
}
export const heightAt = (x, z) => sample(heights, x, z);
export const solidAt = (x, z) => inside(x, z) && sample(rock, x, z) > 0;
export const surfaceAt = (x, z) => (solidAt(x, z) ? heightAt(x, z) : sample(base, x, z)); // 虛空用附近碎塊的高度
export const zoneAt = (x, z) => zoneOf(heightAt(x, z) - sample(base, x, z));
function zoneOf(h) {
  if (h < 0.002) return "dust";
  return h > 0.13 ? "peak" : "plain";
}

// 視線碰到地表的位置。先碰到斷面、岩底，或什麼都沒碰到，是 null。ray 用公尺，結果用邊長的幾倍
export function hit(ray, out = new THREE.Vector3()) {
  const buried = (t) => {
    ray.at(t, out).divideScalar(shape.side);
    return solidAt(out.x, out.z) && out.y <= heightAt(out.x, out.z) && out.y >= sample(floor, out.x, out.z);
  };
  const step = shape.side / 200, far = ray.origin.length() + shape.side;
  for (let t = Math.max(0, ray.origin.length() - shape.side); t < far; t += step) {
    if (!buried(t)) continue;
    let lo = Math.max(0, t - step), hi = t;
    for (let n = 0; n < 10; n++) {
      const mid = (lo + hi) / 2;
      if (buried(mid)) hi = mid; else lo = mid;
    }
    buried(hi);
    return ray.direction.y < 0 && out.y > heightAt(out.x, out.z) - 0.02 ? out : null;
  }
  return null;
}

// ---------- 筆刷 ----------

// size 是半徑，amount 是這一下的力道，都用邊長的幾倍
function around(x, z, size, use) {
  const at = (v) => (v + 0.5) * CELLS, r = size * CELLS;
  for (let j = Math.max(0, Math.ceil(at(z) - r)); j <= Math.min(CELLS, at(z) + r); j++)
    for (let i = Math.max(0, Math.ceil(at(x) - r)); i <= Math.min(CELLS, at(x) + r); i++) {
      const far = Math.hypot(i - at(x), j - at(z)) / r;
      if (far < 1) use(j * SIDE + i, far, i, j);
    }
}
export function brush(mode, x, z, size, amount, level) {
  const before = mode === "smooth" ? heights.slice() : heights;
  around(x, z, size, (k, far, i, j) => {
    const soft = (1 - far * far) ** 2;
    let h = heights[k];
    if (mode === "raise") h += amount * soft;
    else if (mode === "lower") h -= amount * soft;
    else {
      const l = Math.max(i - 1, 0), r = Math.min(i + 1, CELLS), t = Math.max(j - 1, 0), b = Math.min(j + 1, CELLS);
      const goal = mode === "flat" ? level : (before[j * SIDE + l] + before[j * SIDE + r] + before[t * SIDE + i] + before[b * SIDE + i]) / 4;
      h += (goal - h) * Math.min(1, amount * soft);
    }
    heights[k] = clamp(h, LOW, HIGH);
  });
}
// 隕石坑：中間凹、邊緣一圈隆起。size 是坑的半徑
export function crater(x, z, size, deep) {
  around(x, z, size * 1.6, (k, part) => {
    const far = part * 1.6, bowl = far < 1 ? far ** 3 * 1.35 - 1 : 0.35 * (1 - smooth(far, 1, 1.6));
    heights[k] = clamp(heights[k] + bowl * deep, LOW, HIGH);
  });
}
export function paint(kind, x, z, size) {
  for (let j = 0; j < CELLS; j++) for (let i = 0; i < CELLS; i++)
    if (Math.hypot((i + 0.5) / CELLS - 0.5 - x, (j + 0.5) / CELLS - 0.5 - z) < size) ground[j * CELLS + i] = kind;
}

// 最外圈一定是虛空，斷面才會封起來
export function trim() {
  for (let n = 0; n < SIDE; n++) for (const k of [n, CELLS * SIDE + n, n * SIDE, n * SIDE + CELLS]) rock[k] = Math.min(rock[k], -0.004);
}
// 敲掉一塊岩石，邊緣帶一點不規則。小於一格的筆刷也要敲得到東西
const cut = (x, z, size, i, j) => Math.max(size, 0.8 / CELLS) * (0.88 + 0.24 * shades[(i * 37 + j * 101) & 1023]) - Math.hypot(i / CELLS - 0.5 - x, j / CELLS - 0.5 - z);
export function breakOff(x, z, size) {
  for (let j = 0, k = 0; j < SIDE; j++) for (let i = 0; i < SIDE; i++, k++) rock[k] = clamp(Math.min(rock[k], -cut(x, z, size, i, j)), -EDGE, EDGE);
}
// 補上岩石。新的部分接在 level 這個高度
export function mend(x, z, size, level) {
  for (let j = 0, k = 0; j < SIDE; j++) for (let i = 0; i < SIDE; i++, k++) {
    const add = cut(x, z, size, i, j);
    if (add > -1.5 / CELLS && rock[k] <= 0) { heights[k] = clamp(level + (shades[(i * 13 + j * 57) & 1023] - 0.5) * 0.006, LOW, HIGH); base[k] = level - 0.02; }
    rock[k] = clamp(Math.max(rock[k], add), -EDGE, EDGE);
  }
  trim();
}

// ---------- 產生地形 ----------

function noiseFrom(random) {
  const table = Float32Array.from({ length: 4096 }, random), at = (i, j) => table[(i & 63) * 64 + (j & 63)];
  return (x, y) => {
    const i = Math.floor(x), j = Math.floor(y), u = smooth(x - i, 0, 1), v = smooth(y - j, 0, 1);
    return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v;
  };
}
const steps = (h, amount) => {
  const step = 0.04, level = Math.floor(h / step), part = h / step - level;
  return mix(h, (level + smooth(part, 0.5, 0.95)) * step, amount);
};
const bumps = ({ u, v, tall, fbm }) => 0.012 + steps(smooth(fbm(u * 5, v * 5), 0.35, 0.85) * 0.12 * tall, 0.4);

// 每種殘骸：名稱、預設裂成幾塊、外形（離邊緣多遠，正的有岩石）、地表高度。
// p 是沿著隨機方向的位置，q 和它垂直，r 是離中心多遠，angle 是方向，tall 是起伏
export const LANDS = {
  split: { name: "崩裂", pieces: 7, edge: ({ r, wave }) => 0.44 - r + wave(0.12), at: bumps },
  whole: { name: "孤岩", pieces: 1, edge: ({ r, wave }) => 0.41 - r + wave(0.16), at: bumps },
  ring: { name: "空心環", pieces: 5, edge: ({ r, wave }) => 0.14 - Math.abs(r - 0.3) + wave(0.07), at: bumps },
  shell: { name: "殘殼", pieces: 4, edge: ({ p, q, r, wave }) => Math.min(0.45 - r, Math.hypot(p - 0.24, q) - 0.27) + wave(0.08),
    at: (o) => bumps(o) + 0.2 * o.tall * smooth(-o.p, -0.05, 0.42) ** 1.5 },
  chain: { name: "碎石鏈", pieces: 9, edge: ({ p, q, wave }) => Math.min(0.15 - Math.abs(q - 0.1 * Math.sin(p * 7)), 0.46 - Math.abs(p)) + wave(0.1), at: bumps },
  impact: { name: "撞擊坑", pieces: 6, edge: ({ r, wave }) => 0.45 - r + wave(0.08), at: (o) => {
    const far = o.r * (0.9 + 0.2 * o.fbm(o.u * 6, o.v * 6)) / 0.24, bowl = far < 1 ? far ** 2.4 * 1.5 - 1 : 0.5 * (1 - smooth(far, 1, 1.7));
    return 0.02 + bowl * 0.13 * o.tall + 0.03 * o.fbm(o.u * 9, o.v * 9);
  } },
  fangs: { name: "尖牙", pieces: 4, edge: ({ r, wave }) => 0.42 - r + wave(0.14),
    at: ({ u, v, tall, fbm, ridge }) => 0.012 + 0.03 * fbm(u * 8, v * 8) + smooth(ridge(u * 7, v * 7) * fbm(u * 4 + 7, v * 4), 0.35, 0.8) * 0.4 * tall },
  terrace: { name: "台地", pieces: 5, edge: ({ u, v, wave }) => 0.43 - Math.max(Math.abs(u), Math.abs(v), (Math.abs(u) + Math.abs(v)) * 0.72) + wave(0.05),
    at: ({ u, v, r, tall, fbm }) => 0.012 + Math.floor(clamp((0.42 - r + (fbm(u * 5, v * 5) - 0.5) * 0.2) / 0.1, 0, 4)) * 0.035 * tall },
};

// 設定都是 0 到 1：rough 起伏、gap 裂縫寬、drift 碎塊高低錯開多少。pieces 是幾塊
export function generate(kind, seed, { rough, pieces, gap, drift }) {
  const random = randomFrom(seed), noise = noiseFrom(random), turn = random() * TAU, off = random() * 40;
  const n = (x, y) => noise(x + 20 + off, y + 20), land = LANDS[kind];
  const fbm = (x, y) => 0.55 * n(x, y) + 0.3 * n(x * 2.1 + 9, y * 2.1) + 0.15 * n(x * 4.3, y * 4.3 + 9);
  const spot = (u, v) => ({ u, v, p: u * Math.cos(turn) + v * Math.sin(turn), q: v * Math.cos(turn) - u * Math.sin(turn), r: Math.hypot(u, v),
    tall: 0.25 + 1.5 * rough, fbm, ridge: (x, y) => 1 - Math.abs(2 * n(x, y) - 1), wave: (much) => (fbm(u * 6 + 3, v * 6) - 0.5) * 2 * much });
  // 碎塊中心要落在岩石上，彼此離遠一點
  const sites = [];
  for (let k = 0; k < pieces; k++) {
    let best = null, score = -9;
    for (let t = 0; t < 40; t++) {
      const x = random() - 0.5, z = random() - 0.5, away = Math.min(0.5, ...sites.map((s) => Math.hypot(s.x - x, s.z - z)));
      const much = Math.min(land.edge(spot(x, z)), 0.03) * 20 + away * (0.6 + 0.4 * random());
      if (much > score) { score = much; best = { x, z }; }
    }
    const lift = pieces > 1 ? drift : 0;
    sites.push({ ...best, high: (random() - 0.5) * 0.26 * lift, tx: (random() - 0.5) * 0.5 * lift, tz: (random() - 0.5) * 0.5 * lift });
  }
  for (let j = 0, k = 0; j < SIDE; j++) for (let i = 0; i < SIDE; i++, k++) {
    const u = i / CELLS - 0.5, v = j / CELLS - 0.5, at = spot(u, v);
    // 裂縫是歪的折線，越靠外面裂得越開
    const x = u + (fbm(u * 9, v * 9 + 4) - 0.5) * 0.12, z = v + (fbm(u * 9 + 6, v * 9) - 0.5) * 0.12;
    let own = sites[0], near = 9, crack = EDGE;
    for (const s of sites) { const d = Math.hypot(s.x - x, s.z - z); if (d < near) { near = d; own = s; } }
    for (const s of sites) if (s !== own) crack = Math.min(crack, (Math.hypot(s.x - x, s.z - z) ** 2 - near ** 2) / (2 * Math.hypot(s.x - own.x, s.z - own.z)));
    if (sites.length > 1) crack -= (0.006 + 0.05 * gap) * (0.4 + 1.6 * at.r);
    rock[k] = clamp(Math.min(land.edge(at), crack), -EDGE, EDGE);
    base[k] = clamp(own.high + own.tx * (u - own.x) + own.tz * (v - own.z), -0.18, 0.18);
    heights[k] = clamp(base[k] + land.at(at) + (n(u * 40, v * 40) - 0.5) * 0.006, LOW, HIGH);
  }
  trim();
  // 只留最大的幾塊，邊緣多出來的小碎屑不要，塊數才會和設定一致
  for (const part of parts().sort((a, b) => b.length - a.length).slice(pieces)) for (const k of part) rock[k] = -0.004;
  ground.fill(0);
}

// 一整塊平的圓形岩台
export function clear() {
  for (let j = 0, k = 0; j < SIDE; j++) for (let i = 0; i < SIDE; i++, k++) {
    rock[k] = clamp(0.42 - Math.hypot(i / CELLS - 0.5, j / CELLS - 0.5) + (shades[(i * 37 + j * 101) & 1023] - 0.5) * 0.012, -EDGE, EDGE);
    heights[k] = 0.02;
    base[k] = 0;
  }
  trim();
  ground.fill(0);
}

// ---------- 材質 ----------

export const SOLID = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 });
export const MANA = new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color().setScalar(1.1) }); // 會發光的部分，亮度由 main.js 控制

// ---------- 畫出來 ----------

const ROOM = 90000; // 最多幾個三角形，一般用不到一半
function dynamic(room, material, name) {
  const g = new THREE.BufferGeometry();
  for (const n of ["position", "normal", "color"]) g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(room * 9), 3));
  const m = new THREE.Mesh(g, material);
  m.name = name;
  m.frustumCulled = false;
  return m;
}
export const mesh = dynamic(ROOM, SOLID, "shard");
export const veins = dynamic(ROOM / 3, MANA, "veins");
mesh.castShadow = mesh.receiveShadow = true;

const shades = Float32Array.from({ length: 1024 }, randomFrom(7)); // 每個面深淺略有不同
const wobble = noiseFrom(randomFrom(11));

function writer(m) {
  const { position, normal, color } = m.geometry.attributes, p = position.array, n = normal.array, c = color.array, S = shape.side;
  let q = 0;
  return {
    // 三個點都是 [x, y, z]，逆時針。法線由三個點算出來
    tri(A, B, C, tint, light) {
      if (q >= p.length) return;
      const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const long = Math.hypot(nx, ny, nz);
      if (long < 1e-10) return;
      nx /= long; ny /= long; nz /= long;
      for (const v of [A, B, C]) {
        p[q] = v[0] * S; p[q + 1] = v[1] * S; p[q + 2] = v[2] * S;
        n[q] = nx; n[q + 1] = ny; n[q + 2] = nz;
        c[q] = tint.r * light; c[q + 1] = tint.g * light; c[q + 2] = tint.b * light;
        q += 3;
      }
    },
    done() {
      m.geometry.setDrawRange(0, q / 3);
      for (const a of [position, normal, color]) { a.clearUpdateRanges(); a.addUpdateRange(0, q); a.needsUpdate = true; }
    },
  };
}

// 岩底：越靠碎塊中間越深，所以每一塊都是倒過來的尖岩
function hang() {
  const step = 1 / CELLS, slant = step * Math.SQRT2;
  for (let k = 0; k < inner.length; k++) inner[k] = rock[k] <= 0 ? 0 : 9;
  const pull = (k, from, far) => { if (inner[from] + far < inner[k]) inner[k] = inner[from] + far; };
  for (let j = 1; j < CELLS; j++) for (let i = 1; i < CELLS; i++) {
    const k = j * SIDE + i;
    pull(k, k - 1, step); pull(k, k - SIDE, step); pull(k, k - SIDE - 1, slant); pull(k, k - SIDE + 1, slant);
  }
  for (let j = CELLS - 1; j; j--) for (let i = CELLS - 1; i; i--) {
    const k = j * SIDE + i;
    pull(k, k + 1, step); pull(k, k + SIDE, step); pull(k, k + SIDE + 1, slant); pull(k, k + SIDE - 1, slant);
  }
  for (let j = 0, k = 0; j < SIDE; j++) for (let i = 0; i < SIDE; i++, k++) {
    const u = i / CELLS, v = j / CELLS, rough = 0.45 + 0.75 * wobble(u * 9, v * 9) + 0.4 * wobble(u * 24 + 5, v * 24);
    const deep = shape.thick * Math.min(inner[k] / 0.24, 1) ** 0.8 * rough;
    floor[k] = Math.min(heights[k] - THIN, base[k] - 0.022 - 0.02 * wobble(u * 14, v * 14 + 9) - deep);
  }
}

export function rebuild() {
  hang();
  const tone = Object.fromEntries(Object.entries(colors).map(([k, hex]) => [k, new THREE.Color(hex)]));
  const kinds = [null, tone.plain, tone.dust, tone.rock, tone.peak, tone.scorch, tone.mana];
  const body = writer(mesh), glow = writer(veins), much = shape.veins / 100;
  // 魔脈沿著雜訊等於 0 的線走，wide 是線的一半寬。slice 只留下 side * 雜訊 < limit 的部分
  const wide = 0.055 * much;
  const vein = (v) => (much ? wobble(v[0] * 8 + 40, v[1] * 8 + v[3] * 6 + 20) - 0.5 + 0.3 * (wobble(v[0] * 21 + 30, v[1] * 21 + 30) - 0.5) : 1);
  const slice = (list, side, limit) => {
    const out = [];
    for (let m = 0; m < list.length; m++) {
      const a = list[m], b = list[(m + 1) % list.length], da = limit - side * a[3], db = limit - side * b[3];
      if (da >= 0) out.push(a);
      if (da > 0 && db < 0 || da < 0 && db > 0) { const t = da / (da - db); out.push(a.map((n, k) => mix(n, b[k], t))); }
    }
    return out;
  };
  const fan = (to, list, tint, light) => { for (let m = 2; m < list.length; m++) to.tri(list[0], list[m - 1], list[m], tint, light); };
  // 一個頂點：x、z、地表高度、岩底高度、離邊緣多遠
  const corner = (i, j) => { const k = j * SIDE + i; return [i / CELLS - 0.5, j / CELLS - 0.5, heights[k], floor[k], rock[k]]; };
  const cross = (a, b) => { const t = a[4] / (a[4] - b[4]); return a.map((n, m) => mix(n, b[m], t)); };
  const up = (v) => [v[0], v[2], v[1]], down = (v) => [v[0], v[3], v[1]];
  for (let j = 0; j < CELLS; j++) for (let i = 0; i < CELLS; i++) {
    const k = j * SIDE + i;
    if (rock[k] <= 0 && rock[k + 1] <= 0 && rock[k + SIDE] <= 0 && rock[k + SIDE + 1] <= 0) continue;
    const a = corner(i, j), b = corner(i + 1, j), e = corner(i, j + 1), d = corner(i + 1, j + 1);
    for (const [f, three] of ((i + j) % 2 ? [[a, e, b], [b, e, d]] : [[a, e, d], [a, d, b]]).entries()) {
      // 只留有岩石的部分。open 是斷面的那一邊
      const list = [], open = [];
      for (let m = 0; m < 3; m++) {
        const A = three[m], B = three[(m + 1) % 3];
        if (A[4] > 0) list.push(A);
        if (A[4] > 0 !== B[4] > 0) {
          const c = A[4] > 0 ? cross(A, B) : cross(B, A);
          list.push(c);
          open[A[4] > 0 ? 0 : 1] = c;
        }
      }
      if (list.length < 3) continue;
      const [A, B, C] = three, shade = shades[(i * 37 + j * 101 + f * 3) & 1023], light = 0.82 + 0.3 * shade;
      const ux = B[0] - A[0], uy = B[2] - A[2], uz = B[1] - A[1], vx = C[0] - A[0], vy = C[2] - A[2], vz = C[1] - A[1];
      const flat = (uz * vx - ux * vz) / Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
      const kind = ground[j * CELLS + i] || (inner[k] < 0.03 * wobble(i / 5, j / 5 + 30) ? GROUND.scorch // 斷口附近燒焦了
        : flat < 0.72 ? GROUND.rock : GROUND[zoneOf((A[2] + B[2] + C[2]) / 3 - base[k])]);
      const skin = kind === GROUND.mana ? glow : body;
      for (let m = 2; m < list.length; m++) skin.tri(up(list[0]), up(list[m - 1]), up(list[m]), kinds[kind], light);
      // 岩底：一層一層的岩石，細細的魔脈從裡面透出來
      const y = (A[3] + B[3] + C[3]) / 3, x = i / CELLS, z = j / CELLS, bent = y + 0.05 * wobble(x * 7, z * 7);
      const band = [1.05, 0.8, 0.95, 0.68][((Math.floor(bent / 0.035) % 4) + 4) % 4] * light;
      const under = list.map((v) => [...down(v), vein(v)]).reverse();
      fan(body, slice(under, 1, -wide), tone.side, band);
      fan(body, slice(under, -1, -wide), tone.side, band);
      fan(glow, slice(slice(under, 1, wide), -1, wide), tone.mana, light);
      // 斷面
      const [P, Q] = open;
      if (!P || !Q) continue;
      const seam = wobble(P[0] * 8 + 20, P[1] * 8 + 20) < much;
      const cuts = [0, 0.16, 0.5, 0.68, 1], tints = [kinds[kind], tone.side, seam ? tone.mana : tone.side, tone.side];
      for (let m = 0; m < 4; m++) {
        const at = (v, part) => [v[0], mix(v[2], v[3], part), v[1]];
        const to = tints[m] === tone.mana ? glow : body, dim = m ? [0, 1.05, seam ? 1 : 0.85, 0.75][m] * light : 0.9;
        const p0 = at(P, cuts[m]), p1 = at(P, cuts[m + 1]), q0 = at(Q, cuts[m]), q1 = at(Q, cuts[m + 1]);
        to.tri(p0, p1, q1, tints[m], dim);
        to.tri(p0, q1, q0, tints[m], dim);
      }
    }
  }
  body.done();
  glow.done();
}

// 有岩石的地方，最低和最高的高度
export function range() {
  let low = 9, high = -9;
  for (let k = 0; k < rock.length; k++) if (rock[k] > 0) { low = Math.min(low, floor[k]); high = Math.max(high, heights[k]); }
  return low < high ? [low, high] : [-0.1, 0.1];
}

// 分成幾塊：相連的岩石算同一塊。每一塊是它的頂點編號
export function parts() {
  const seen = new Uint8Array(rock.length), all = [];
  for (let k = 0; k < rock.length; k++) {
    if (seen[k] || rock[k] <= 0) continue;
    const part = [k];
    seen[k] = 1;
    for (const at of part) // 一邊看一邊加長，看完就是整塊
      for (const to of [at - 1, at + 1, at - SIDE, at + SIDE]) if (rock[to] > 0 && !seen[to]) { seen[to] = 1; part.push(to); }
    all.push(part);
  }
  return all;
}

// 匯出用：只留有畫到的部分
export function solid(m) {
  const g = new THREE.BufferGeometry(), { count: used } = m.geometry.drawRange;
  for (const [name, a] of Object.entries(m.geometry.attributes)) g.setAttribute(name, new THREE.BufferAttribute(a.array.slice(0, used * 3), 3));
  return g;
}
