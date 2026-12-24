// 島的地形：一張方格高度圖。水面是 y = 0，單位是公尺。
import * as THREE from "three";
import { PALETTE as P, SOLID, randomFrom } from "../drift/models/kit.js";
import { KIND } from "../drift/models/surface.js";

export const CELLS = 80;           // 每邊幾格，一格 1 公尺
export const SIDE = CELLS + 1;     // 每邊幾個頂點
export const HALF = CELLS / 2;
export const FLOOR = -6;           // 海底，這個高度的地方不畫
export const TOP = 30;
export const GROUND = { auto: 0, grass: 1, sand: 2, rock: 3 };

export const heights = new Float32Array(SIDE * SIDE).fill(FLOOR);
export const ground = new Uint8Array(CELLS * CELLS); // 每格的地面，0 是依高度和坡度自動決定

const clamp = THREE.MathUtils.clamp;
const smooth = THREE.MathUtils.smoothstep;

// 靠近邊界的地方不能太高，島才不會被切成直的
function limit(i, j, h) {
  const edge = Math.min(i, j, CELLS - i, CELLS - j);
  return clamp(h, FLOOR, Math.min(TOP, FLOOR + edge * 1.5));
}

export function setHeights(list) {
  for (let j = 0, k = 0; j < SIDE; j++) for (let i = 0; i < SIDE; i++, k++) heights[k] = limit(i, j, list[k]);
}

export const inside = (x, z) => Math.abs(x) < HALF && Math.abs(z) < HALF;

// 某一點的地面高度，和畫出來的三角形完全一致
export function heightAt(x, z) {
  if (!inside(x, z)) return FLOOR;
  const i = Math.floor(x + HALF), j = Math.floor(z + HALF);
  const u = x + HALF - i, v = z + HALF - j, k = j * SIDE + i;
  const a = heights[k], b = heights[k + 1], c = heights[k + SIDE], d = heights[k + SIDE + 1];
  if ((i + j) % 2) return u + v < 1 ? a + u * (b - a) + v * (c - a) : d + (1 - u) * (c - d) + (1 - v) * (b - d);
  return u > v ? a + u * (b - a) + v * (d - b) : a + v * (c - a) + u * (d - c);
}

// 視線碰到地面或水面的位置
export function hit(ray, out = new THREE.Vector3()) {
  const above = (t) => {
    ray.at(t, out);
    return out.y - Math.max(heightAt(out.x, out.z), 0);
  };
  for (let t = 0.4; t < 400; t += 0.4) {
    if (above(t) > 0) continue;
    let lo = t - 0.4, hi = t;
    for (let n = 0; n < 12; n++) {
      const mid = (lo + hi) / 2;
      if (above(mid) > 0) lo = mid; else hi = mid;
    }
    above(hi);
    return inside(out.x, out.z) ? out : null;
  }
  return null;
}

// 筆刷：mode 是 raise、lower、smooth、flat；amount 是這一下的力道
export function brush(mode, x, z, radius, amount, level) {
  const i0 = Math.max(0, Math.ceil(x + HALF - radius)), i1 = Math.min(CELLS, Math.floor(x + HALF + radius));
  const j0 = Math.max(0, Math.ceil(z + HALF - radius)), j1 = Math.min(CELLS, Math.floor(z + HALF + radius));
  const before = mode === "smooth" ? heights.slice() : heights;
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const far = Math.hypot(i - HALF - x, j - HALF - z) / radius;
    if (far >= 1) continue;
    const soft = (1 - far * far) ** 2, k = j * SIDE + i;
    let h = heights[k];
    if (mode === "raise") h += amount * soft;
    else if (mode === "lower") h -= amount * soft;
    else {
      let goal = level;
      if (mode === "smooth") {
        const l = Math.max(i - 1, 0), r = Math.min(i + 1, CELLS), t = Math.max(j - 1, 0), b = Math.min(j + 1, CELLS);
        goal = (before[j * SIDE + l] + before[j * SIDE + r] + before[t * SIDE + i] + before[b * SIDE + i]) / 4;
      }
      h += (goal - h) * Math.min(1, amount * soft);
    }
    heights[k] = limit(i, j, h);
  }
}

export function paint(kind, x, z, radius) {
  for (let j = 0; j < CELLS; j++) for (let i = 0; i < CELLS; i++) {
    if (Math.hypot(i + 0.5 - HALF - x, j + 0.5 - HALF - z) < radius) ground[j * CELLS + i] = kind;
  }
}

// ---------- 隨機產生 ----------

function noiseFrom(random) {
  const table = Float32Array.from({ length: 4096 }, random);
  const at = (i, j) => table[(i & 63) * 64 + (j & 63)];
  return (x, y) => {
    const i = Math.floor(x), j = Math.floor(y);
    const u = smooth(x - i, 0, 1), v = smooth(y - j, 0, 1);
    return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v;
  };
}

// size：島的直徑；tall：最高大約多高
export function generate(seed, size, tall) {
  const noise = noiseFrom(randomFrom(seed));
  const list = new Float32Array(SIDE * SIDE);
  for (let j = 0, k = 0; j < SIDE; j++) for (let i = 0; i < SIDE; i++, k++) {
    const x = i - HALF, z = j - HALF;
    const shape = 0.65 * noise(x / 13 + 20, z / 13 + 20) + 0.35 * noise(x / 6 + 40, z / 6 + 40);
    const land = 1 - Math.hypot(x, z) / (size / 2) * (0.65 + 0.8 * shape); // 0 是岸邊，1 是正中央
    let h = land * 26;
    if (land > 0) {
      const hill = smooth(land, 0.14, 0.95) * tall * (0.45 + 0.95 * noise(x / 9 + 9, z / 9 + 9));
      const step = 2.4, level = Math.floor(hill / step), part = hill / step - level;
      const terrace = (level + smooth(part, 0.55, 0.95)) * step; // 一階一階的平台，中間是岩壁
      h = 1.1 * Math.min(land / 0.14, 1) + 0.25 * hill + 0.75 * terrace;
    }
    list[k] = h + (noise(x / 2 + 3, z / 2 + 3) - 0.5) * 0.35;
  }
  setHeights(list);
  ground.fill(0);
}

// ---------- 畫出來 ----------

const count = CELLS * CELLS * 6;
const position = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
const normal = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
const color = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
const grain = new THREE.BufferAttribute(new Float32Array(count * 4), 4);
const geometry = new THREE.BufferGeometry();
geometry.setAttribute("position", position);
geometry.setAttribute("normal", normal);
geometry.setAttribute("color", color);
geometry.setAttribute("aGrain", grain);
geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 80);
export const mesh = new THREE.Mesh(geometry, SOLID);
mesh.name = "terrain";
mesh.castShadow = mesh.receiveShadow = true;

const tone = Object.fromEntries(["grass", "leaf", "leafLight", "sand", "woodLight", "rock", "rockDark"].map((n) => [n, new THREE.Color(P[n])]));
const shade = new THREE.Color();
const shades = Float32Array.from({ length: 1024 }, randomFrom(7)); // 每個面深淺略有不同
let used = 0;

// 重新計算整張地形。只用到前面 used 個頂點，海底不畫
export function rebuild() {
  const p = position.array, n = normal.array, c = color.array, g = grain.array;
  let at = 0;
  for (let j = 0; j < CELLS; j++) for (let i = 0; i < CELLS; i++) {
    const corners = (i + j) % 2
      ? [[i, j], [i, j + 1], [i + 1, j], [i + 1, j], [i, j + 1], [i + 1, j + 1]]
      : [[i, j], [i, j + 1], [i + 1, j + 1], [i, j], [i + 1, j + 1], [i + 1, j]];
    for (let f = 0; f < 6; f += 3) {
      const [a, b, d] = [corners[f], corners[f + 1], corners[f + 2]];
      const ha = heights[a[1] * SIDE + a[0]], hb = heights[b[1] * SIDE + b[0]], hd = heights[d[1] * SIDE + d[0]];
      if (Math.max(ha, hb, hd) < FLOOR + 0.05) continue;
      const ux = b[0] - a[0], uy = hb - ha, uz = b[1] - a[1], vx = d[0] - a[0], vy = hd - ha, vz = d[1] - a[1];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const long = Math.hypot(nx, ny, nz);
      nx /= long; ny /= long; nz /= long;
      const mid = (ha + hb + hd) / 3;
      const kind = ground[j * CELLS + i] || (ny < 0.7 ? GROUND.rock : mid < 1.25 ? GROUND.sand : GROUND.grass);
      const vary = shades[(i * 37 + j * 101 + f) & 1023];
      if (kind === GROUND.grass) shade.lerpColors(tone.leaf, tone.leafLight, 0.15 + 0.35 * vary + clamp(mid / 24, 0, 0.5));
      else if (kind === GROUND.sand) shade.lerpColors(tone.sand, tone.woodLight, 0.3 * vary + clamp(-mid / 6, 0, 0.6));
      else shade.lerpColors(tone.rockDark, tone.rock, 0.2 + 0.8 * vary);
      const surface = kind === GROUND.grass ? KIND.ground : kind === GROUND.sand ? KIND.sand : KIND.rock;
      for (const [[ci, cj], h] of [[a, ha], [b, hb], [d, hd]]) {
        const q = at * 3, w = at * 4;
        p[q] = g[w] = ci - HALF; p[q + 1] = g[w + 1] = h; p[q + 2] = g[w + 2] = cj - HALF;
        g[w + 3] = surface;
        n[q] = nx; n[q + 1] = ny; n[q + 2] = nz;
        c[q] = shade.r; c[q + 1] = shade.g; c[q + 2] = shade.b;
        at++;
      }
    }
  }
  used = at;
  geometry.setDrawRange(0, used);
  for (const a of [position, normal, color, grain]) a.needsUpdate = true;
}

// 匯出用：只留有畫到的部分
export function solidGeometry() {
  const g = new THREE.BufferGeometry();
  for (const [name, a] of [["position", position], ["normal", normal], ["color", color]]) {
    g.setAttribute(name, new THREE.BufferAttribute(a.array.slice(0, used * 3), 3));
  }
  return g;
}

export function measure() {
  let x0 = HALF, x1 = -HALF, z0 = HALF, z1 = -HALF, top = 0;
  for (let j = 0, k = 0; j < SIDE; j++) for (let i = 0; i < SIDE; i++, k++) {
    if (heights[k] <= 0) continue;
    x0 = Math.min(x0, i - HALF); x1 = Math.max(x1, i - HALF);
    z0 = Math.min(z0, j - HALF); z1 = Math.max(z1, j - HALF);
    top = Math.max(top, heights[k]);
  }
  return { wide: Math.max(0, x1 - x0), deep: Math.max(0, z1 - z0), top };
}
