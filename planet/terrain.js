// 星球的地形：把球面切成很多小三角形，每個頂點記一個高低。
// 高低用「半徑的幾倍」表示，所以改變星球大小時，形狀不變。單位是公尺，球心在原點。
import * as THREE from "three";
import { randomFrom } from "../drift/models/kit.js";
import { carveTrail } from "./trail.js";

const N = 32;                 // 二十面體的每條邊切成幾段
const RATIO = (1 + Math.sqrt(5)) / 2;
export const LOW = -0.3;
export const HIGH = 0.5;
export const NO_SEA = -1;
export const GROUND = { auto: 0, plain: 1, shore: 2, rock: 3, peak: 4 };

export const shape = { radius: 20, sea: 0 }; // sea 也是半徑的幾倍，NO_SEA 表示沒有海
export const colors = { plain: "#7cc243", shore: "#e8c988", rock: "#b57a56", peak: "#eef4f8" };

const clamp = THREE.MathUtils.clamp;
const smooth = THREE.MathUtils.smoothstep;

// ---------- 切分球面 ----------

const corners = [[-1, RATIO, 0], [1, RATIO, 0], [-1, -RATIO, 0], [1, -RATIO, 0], [0, -1, RATIO], [0, 1, RATIO],
  [0, -1, -RATIO], [0, 1, -RATIO], [RATIO, 0, -1], [RATIO, 0, 1], [-RATIO, 0, -1], [-RATIO, 0, 1]].map((c) => new THREE.Vector3(...c).normalize());
const sides = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
  [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];

const points = [];            // 每個頂點的方向
const names = new Map();      // 相鄰的大三角形共用邊上的頂點
const slot = (i, j) => i * (2 * N + 3 - i) / 2 + j;
const faces = [];             // 每個小三角形的三個頂點編號
const patches = sides.map(([ia, ib, ic]) => {
  const a = corners[ia], ab = corners[ib].clone().sub(a), ac = corners[ic].clone().sub(a);
  const ids = new Uint16Array(slot(N, 0) + 1);
  for (let i = 0; i <= N; i++) for (let j = 0; i + j <= N; j++) {
    const p = a.clone().addScaledVector(ab, i / N).addScaledVector(ac, j / N).normalize();
    const name = `${Math.round(p.x * 1e4)},${Math.round(p.y * 1e4)},${Math.round(p.z * 1e4)}`;
    if (!names.has(name)) { names.set(name, points.length); points.push(p); }
    ids[slot(i, j)] = names.get(name);
  }
  const first = faces.length;
  for (let i = 0; i < N; i++) for (let j = 0; i + j < N; j++) {
    faces.push([ids[slot(i, j)], ids[slot(i + 1, j)], ids[slot(i, j + 1)]]);
    if (i + j < N - 1) faces.push([ids[slot(i + 1, j)], ids[slot(i + 1, j + 1)], ids[slot(i, j + 1)]]);
  }
  // 方向 → 這個大三角形裡的位置，用反矩陣一次算出來
  const inverse = new THREE.Matrix3().set(a.x, ab.x, ac.x, a.y, ab.y, ac.y, a.z, ab.z, ac.z).invert().elements;
  return { ids, inverse, first, middle: a.clone().add(corners[ib]).add(corners[ic]).normalize() };
});
names.clear();

const near = points.map(() => new Set());
for (const [a, b, c] of faces) { near[a].add(b).add(c); near[b].add(a).add(c); near[c].add(a).add(b); }
const neighbours = near.map((s) => [...s]);

const coarse = new Set(patches.flatMap(({ ids }) => {      // 每隔一個頂點取一個，找步道時用
  const list = [];
  for (let i = 0; i <= N; i += 2) for (let j = 0; i + j <= N; j += 2) list.push(ids[slot(i, j)]);
  return list;
}));

export const POINTS = points.length;
export const FACES = faces.length;
export const heights = new Float32Array(POINTS);
export const ground = new Uint8Array(FACES); // 每個面的地面，0 是自動

export const setHeights = (list) => { for (let k = 0; k < POINTS; k++) heights[k] = clamp(list[k], LOW, HIGH); };

// 某個方向的地面半徑，和畫出來的三角形完全一致。d 是長度 1 的方向
export const radiusAt = (d) => shape.radius * (1 + sample(heights, d));
function sample(heights, d) { // 用哪一份高低，單位是半徑的幾倍
  let patch = patches[0], best = -2;
  for (const p of patches) {
    const dot = p.middle.dot(d);
    if (dot > best) { best = dot; patch = p; }
  }
  const m = patch.inverse, { ids } = patch;
  const w = m[0] * d.x + m[3] * d.y + m[6] * d.z;
  const u = clamp((m[1] * d.x + m[4] * d.y + m[7] * d.z) / w, 0, 1) * N;
  const v = clamp((m[2] * d.x + m[5] * d.y + m[8] * d.z) / w, 0, 1) * N;
  const i = Math.min(Math.floor(u), N - 1), j = Math.min(Math.floor(v), N - 1 - i);
  const far = u - i + v - j > 1 && i + j < N - 1;
  const a = ids[far ? slot(i + 1, j + 1) : slot(i, j)], b = ids[slot(i + 1, j)], c = ids[slot(i, j + 1)];
  const pa = points[a], pb = points[b], pc = points[c], ha = 1 + heights[a], hb = 1 + heights[b], hc = 1 + heights[c];
  const ax = pa.x * ha, ay = pa.y * ha, az = pa.z * ha;
  const ux = pb.x * hb - ax, uy = pb.y * hb - ay, uz = pb.z * hb - az, vx = pc.x * hc - ax, vy = pc.y * hc - ay, vz = pc.z * hc - az;
  const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  return (nx * ax + ny * ay + nz * az) / (nx * d.x + ny * d.y + nz * d.z) - 1;
}

export const hasSea = () => shape.sea > NO_SEA;
export const seaRadius = () => (hasSea() ? shape.radius * (1 + shape.sea) : 0);
export const surfaceAt = (d) => Math.max(radiusAt(d), seaRadius());

// 視線碰到地面或海面的方向（長度 1），沒碰到是 null
const probe = new THREE.Vector3();
export function hit(ray, out = new THREE.Vector3()) {
  const above = (t) => {
    const r = ray.at(t, probe).length();
    out.copy(probe).divideScalar(r);
    return r - surfaceAt(out);
  };
  const middle = -ray.origin.dot(ray.direction), top = shape.radius * (1 + HIGH);
  const reach = top * top - (ray.origin.lengthSq() - middle * middle);
  if (reach <= 0) return null;
  const step = shape.radius / 60, end = middle + Math.sqrt(reach);
  for (let t = Math.max(0, middle - Math.sqrt(reach)); t < end; t += step) {
    if (above(t) > 0) continue;
    let lo = Math.max(0, t - step), hi = t;
    for (let n = 0; n < 10; n++) {
      const mid = (lo + hi) / 2;
      if (above(mid) > 0) lo = mid; else hi = mid;
    }
    above(hi);
    return out;
  }
  return null;
}

// ---------- 筆刷 ----------

// d 是中心方向，size 是半徑（公尺），amount 是這一下的力道
export function brush(mode, d, size, amount, level) {
  const wide = size / shape.radius, before = mode === "smooth" ? heights.slice() : heights;
  for (let k = 0; k < POINTS; k++) {
    const far = points[k].distanceTo(d) / wide;
    if (far >= 1) continue;
    const soft = (1 - far * far) ** 2;
    let h = heights[k];
    if (mode === "raise") h += amount * soft / shape.radius;
    else if (mode === "lower") h -= amount * soft / shape.radius;
    else {
      const goal = mode === "flat" ? level : neighbours[k].reduce((sum, n) => sum + before[n], 0) / neighbours[k].length;
      h += (goal - h) * Math.min(1, amount * soft);
    }
    heights[k] = clamp(h, LOW, HIGH);
  }
}

// 隕石坑：中間凹、邊緣一圈隆起。size 是坑的半徑
export function crater(d, size, depth) {
  const wide = size / shape.radius, deep = depth / shape.radius;
  for (let k = 0; k < POINTS; k++) {
    const far = points[k].distanceTo(d) / wide;
    if (far >= 1.6) continue;
    const bowl = far < 1 ? far ** 3 * 1.35 - 1 : 0.35 * (1 - smooth(far, 1, 1.6));
    heights[k] = clamp(heights[k] + bowl * deep, LOW, HIGH);
  }
}

const middleOf = faces.map(([a, b, c]) => points[a].clone().add(points[b]).add(points[c]).normalize());
export function paint(kind, d, size) {
  for (let f = 0; f < FACES; f++) if (middleOf[f].distanceTo(d) * shape.radius < size) ground[f] = kind;
}

// ---------- 隨機產生 ----------

function noiseFrom(random) {
  const table = Float32Array.from({ length: 4096 }, random);
  const at = (i, j, k) => table[((i & 15) << 8) | ((j & 15) << 4) | (k & 15)];
  return (x, y, z) => {
    const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z);
    const u = smooth(x - i, 0, 1), v = smooth(y - j, 0, 1), w = smooth(z - k, 0, 1);
    const row = (b, c) => at(i, b, c) * (1 - u) + at(i + 1, b, c) * u;
    return (row(j, k) * (1 - v) + row(j + 1, k) * v) * (1 - w) + (row(j, k + 1) * (1 - v) + row(j + 1, k + 1) * v) * w;
  };
}

let trail = []; // 步道中線上的點
export const onPath = (d) => trail.some((p) => p.distanceTo(d) < 0.07);

// rough：地形起伏，0 到 1；craters：隕石坑數量
export function generate(seed, rough, craters) {
  const random = randomFrom(seed), noise = noiseFrom(random);
  const tall = 0.05 + 0.3 * rough;
  for (let k = 0; k < POINTS; k++) {
    const { x, y, z } = points[k];
    const at = (f, o) => noise(x * f + o, y * f + o, z * f + o);
    const land = (0.65 * at(1.7, 20) + 0.35 * at(3.9, 40) - 0.5) * 3.2; // 大塊陸地，大約 -1 到 1
    let h = land * (hasSea() ? 0.16 : 0.05); // 沒有海的星球，低處淺一點
    if (land > 0) {
      const hill = smooth(land, 0.12, 1) * tall * (0.4 + 1.2 * at(3.1, 9));
      const step = 0.07, level = Math.floor(hill / step), part = hill / step - level;
      h = Math.min(land * 0.2, 0.035) + 0.3 * hill + 0.7 * (level + smooth(part, 0.5, 0.95)) * step; // 一階一階的平台
    }
    h += (at(11, 5) - 0.5) * 0.02;
    if (h > 0.4) h = 0.4 + 0.1 * Math.tanh((h - 0.4) / 0.1); // 快到上限時慢慢變緩，才不會削出好幾個一樣高的平頂
    heights[k] = clamp(h, LOW, HIGH);
  }
  for (let n = 0; n < craters; n++) {
    const size = shape.radius * (0.1 + 0.24 * random() ** 2);
    crater(new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).normalize(), size, size * 0.28);
  }
  ground.fill(0);
  // 走不到最高的地方就開一條步道，路面用低地的顏色。海面調高過也從原本的岸邊開始，之後調低才接得上
  const path = carveTrail({ points, faces, neighbours, coarse, heights, sample }, hasSea() ? Math.min(shape.sea, 0) : null);
  trail = path?.line ?? [];
  for (const f of path?.faces ?? []) ground[f] = GROUND.shore;
}

// ---------- 畫出來 ----------

// 塊面材質，加上貼著海面的一圈浪花
export const seaUniforms = { uSea: { value: 0 }, uFoam: { value: new THREE.Color(1, 1, 1) } };
export const SOLID = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
SOLID.onBeforeCompile = (shader) => {
  Object.assign(shader.uniforms, seaUniforms);
  shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vAt;")
    .replace("#include <project_vertex>", `#include <project_vertex>
      vec4 seaAt = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        seaAt = instanceMatrix * seaAt;
      #endif
      vAt = (modelMatrix * seaAt).xyz;`);
  shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vAt;\nuniform float uSea;\nuniform vec3 uFoam;")
    .replace("#include <opaque_fragment>", `#include <opaque_fragment>
      float above = length(vAt) - uSea;
      float foam = uSea > 0.0 ? smoothstep(0.2, 0.14, above) * smoothstep(-0.4, -0.05, above) : 0.0;
      gl_FragColor.rgb = mix(gl_FragColor.rgb, uFoam, foam * 0.85);`);
};

const position = new THREE.BufferAttribute(new Float32Array(FACES * 9), 3);
const normal = new THREE.BufferAttribute(new Float32Array(FACES * 9), 3);
const color = new THREE.BufferAttribute(new Float32Array(FACES * 9), 3);
export const geometry = new THREE.BufferGeometry();
geometry.setAttribute("position", position).setAttribute("normal", normal).setAttribute("color", color);
export const mesh = new THREE.Mesh(geometry, SOLID);
mesh.frustumCulled = false;
mesh.castShadow = mesh.receiveShadow = true;

const shades = Float32Array.from({ length: 1024 }, randomFrom(7)); // 每個面深淺略有不同

export function rebuild() {
  const p = position.array, n = normal.array, c = color.array, R = shape.radius;
  const sea = hasSea() ? shape.sea : 0;
  const tone = [null, ...["plain", "shore", "rock", "peak"].map((k) => new THREE.Color(colors[k]))];
  for (let f = 0, q = 0; f < FACES; f++) {
    const [a, b, d] = faces[f], m = middleOf[f], start = q;
    for (const k of [a, b, d]) {
      const r = R * (1 + heights[k]);
      p[q++] = points[k].x * r; p[q++] = points[k].y * r; p[q++] = points[k].z * r;
    }
    const s = start;
    const ux = p[s + 3] - p[s], uy = p[s + 4] - p[s + 1], uz = p[s + 5] - p[s + 2], vx = p[s + 6] - p[s], vy = p[s + 7] - p[s + 1], vz = p[s + 8] - p[s + 2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const long = Math.hypot(nx, ny, nz) || 1;
    nx /= long; ny /= long; nz /= long;
    const h = (heights[a] + heights[b] + heights[d]) / 3 - sea;
    const kind = ground[f] || (nx * m.x + ny * m.y + nz * m.z < 0.8 ? GROUND.rock : h < 0.028 ? GROUND.shore : h > 0.22 ? GROUND.peak : GROUND.plain);
    const light = 0.82 + 0.3 * shades[(f * 37 + (f >> 7) * 11) & 1023], t = tone[kind];
    for (let k = start; k < q; k += 3) {
      n[k] = nx; n[k + 1] = ny; n[k + 2] = nz;
      c[k] = t.r * light; c[k + 1] = t.g * light; c[k + 2] = t.b * light;
    }
  }
  position.needsUpdate = normal.needsUpdate = color.needsUpdate = true;
  seaUniforms.uSea.value = seaRadius();
}

export function measure() {
  const sea = hasSea() ? shape.sea : LOW - 1;
  let land = 0, top = -1;
  for (const h of heights) { if (h > sea) land++; top = Math.max(top, h); }
  return { land: land / POINTS, top: (top - (hasSea() ? shape.sea : 0)) * shape.radius };
}
