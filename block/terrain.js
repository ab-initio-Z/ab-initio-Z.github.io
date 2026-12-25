// 一塊方形的地形：上面是方格高度圖，四邊是看得到地層的切面，低處可以有水。
// 高低和位置都用「邊長的幾倍」表示，所以改變邊長時形狀不變。中心在原點，y = 0 是平地的高度。
import * as THREE from "three";
import { PALETTE, TAU, randomFrom } from "../drift/models/kit.js";
import { carveTrail } from "./trail.js";

export const CELLS = 80;          // 每邊幾格
export const SIDE = CELLS + 1;    // 每邊幾個頂點
export const LOW = -0.2;
export const HIGH = 0.6;
export const GROUND = { auto: 0, plain: 1, shore: 2, rock: 3, peak: 4, path: 5 }; // path 是步道，用低地的顏色

export const shape = { side: 60, thick: 0.16, water: true, sea: 0 }; // side 是公尺；thick 是底座厚度
export const PLANT = "#" + new THREE.Color(PALETTE.leaf).getHexString(); // 植物原本的綠色
export const colors = { plain: "#7cc243", shore: "#e8c988", rock: "#b57a56", peak: "#eef4f8", side: "#8a5a3c", leaf: PLANT };
export const heights = new Float32Array(SIDE * SIDE);
export const ground = new Uint8Array(CELLS * CELLS); // 每格的地面，0 是依高度和坡度自動決定

const { clamp } = THREE.MathUtils;
const smooth = THREE.MathUtils.smoothstep;
const mix = THREE.MathUtils.lerp;

export const setHeights = (list) => { for (let k = 0; k < heights.length; k++) heights[k] = clamp(list[k], LOW, HIGH); };
export const inside = (x, z) => Math.abs(x) <= 0.5 && Math.abs(z) <= 0.5;

// 某一點的地面高度，和畫出來的三角形完全一致
export function heightAt(x, z) {
  const gx = clamp((x + 0.5) * CELLS, 0, CELLS), gz = clamp((z + 0.5) * CELLS, 0, CELLS);
  const i = Math.min(Math.floor(gx), CELLS - 1), j = Math.min(Math.floor(gz), CELLS - 1), u = gx - i, v = gz - j, k = j * SIDE + i;
  const a = heights[k], b = heights[k + 1], c = heights[k + SIDE], d = heights[k + SIDE + 1];
  if ((i + j) % 2) return u + v < 1 ? a + u * (b - a) + v * (c - a) : d + (1 - u) * (c - d) + (1 - v) * (b - d);
  return u > v ? a + u * (b - a) + v * (d - b) : a + v * (c - a) + u * (d - c);
}
// 高度屬於哪一區。沒有水時，凹下去的地方才算低地
export function zoneOf(h) {
  if (h < (shape.water ? shape.sea + 0.014 : -0.025)) return "shore";
  return h - (shape.water ? shape.sea : 0) > 0.22 ? "peak" : "plain";
}
export const onPath = (x, z) => ground[Math.min(CELLS - 1, Math.floor((z + 0.5) * CELLS)) * CELLS + Math.min(CELLS - 1, Math.floor((x + 0.5) * CELLS))] === GROUND.path;
export const surfaceAt = (x, z) => (shape.water ? Math.max(heightAt(x, z), shape.sea) : heightAt(x, z));

// 視線碰到地面或水面的位置，沒碰到是 null。ray 用公尺，結果用邊長的幾倍
export function hit(ray, out = new THREE.Vector3()) {
  const above = (t) => { ray.at(t, out).divideScalar(shape.side); return out.y - (inside(out.x, out.z) ? surfaceAt(out.x, out.z) : -9); };
  const step = shape.side / 200, far = ray.origin.length() + shape.side;
  for (let t = Math.max(0, ray.origin.length() - shape.side); t < far; t += step) {
    if (above(t) > 0) continue;
    let lo = Math.max(0, t - step), hi = t;
    for (let n = 0; n < 10; n++) {
      const mid = (lo + hi) / 2;
      if (above(mid) > 0) lo = mid; else hi = mid;
    }
    above(hi);
    return out.y > surfaceAt(out.x, out.z) - 0.02 ? out : null; // 碰到的是側面就不算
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

// ---------- 產生地形 ----------

function noiseFrom(random) {
  const table = Float32Array.from({ length: 4096 }, random), at = (i, j) => table[(i & 63) * 64 + (j & 63)];
  return (x, y) => {
    const i = Math.floor(x), j = Math.floor(y), u = smooth(x - i, 0, 1), v = smooth(y - j, 0, 1);
    return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v;
  };
}
const steps = (h, amount) => { // 一階一階的平台，和星球設計的隨機地形同一種樣子
  const step = 0.04, level = Math.floor(h / step), part = h / step - level;
  return mix(h, (level + smooth(part, 0.5, 0.95)) * step, amount);
};

// 每種地形：名稱、有沒有水、要不要加地標（mark）、每個位置多高。p 是沿著隨機方向的位置，q 和它垂直，r 是離中心多遠，tall 是起伏
export const LANDS = {
  plain: { name: "平原", water: false, at: ({ u, v, tall, fbm }) => 0.01 + (fbm(u * 5, v * 5) - 0.5) * 0.08 * tall },
  hills: { name: "丘陵", water: false, at: ({ u, v, tall, fbm }) => 0.01 + steps(smooth(fbm(u * 5, v * 5), 0.28, 0.85) * 0.13 * tall, 0.12) },
  mountain: { name: "山脈", water: false, at: ({ u, v, p, tall, fbm, ridge }) => {
    const spine = Math.max(0, 1 - Math.abs(p + (fbm(u * 3 + 5, v * 3) - 0.5) * 0.5) * 2.7);
    return 0.01 + 0.02 * fbm(u * 8, v * 8) + steps(spine ** 1.2 * (0.12 + 0.3 * ridge(u * 6, v * 6)) * tall, 0.55);
  } },
  canyon: { name: "峽谷", water: true, mark: true, at: ({ u, v, p, q, tall, turn, fbm }) => {
    const far = Math.abs(p - 0.12 * Math.sin(q * 7 + turn) - (fbm(u * 5, v * 5) - 0.5) * 0.12);
    return -0.035 + 0.045 * smooth(far, 0.02, 0.06) + steps(smooth(far, 0.05, 0.24) * 0.17 * tall * (0.75 + 0.5 * fbm(u * 4 + 3, v * 4)), 0.8);
  } },
  coast: { name: "海岸", water: true, mark: true, at: ({ u, v, p, tall, fbm }) => shore(p + 0.05 + (fbm(u * 4, v * 4) - 0.5) * 0.45, u, v, tall, fbm) },
  island: { name: "島嶼", water: true, at: ({ u, v, r, tall, fbm }) => shore(0.36 - r * (0.65 + 0.75 * fbm(u * 5, v * 5)), u, v, tall * 1.3, fbm) },
  volcano: { name: "火山", water: false, at: ({ u, v, r, tall, fbm }) => {
    const far = r * (0.85 + 0.3 * fbm(u * 6, v * 6)), cone = Math.max(0, 1 - far / 0.44) ** 1.6 * 0.42 * tall, rim = Math.max(0, 1 - 0.085 / 0.44) ** 1.6 * 0.42 * tall;
    return 0.01 + 0.03 * (fbm(u * 8, v * 8) - 0.4) + (far < 0.085 ? rim * (0.55 + 0.45 * (far / 0.085) ** 2) : cone);
  } },
  lake: { name: "湖泊", water: true, mark: true, at: ({ u, v, r, tall, fbm }) => shore(r * (0.75 + 0.6 * fbm(u * 5, v * 5)) - 0.23, u, v, tall, fbm) },
};
// t 是離岸多遠：負的在水裡，正的在陸地
function shore(t, u, v, tall, fbm) {
  if (t < 0) return Math.max(-0.11, t * 0.7) - 0.004;
  return 0.008 + Math.min(t * 0.12, 0.012) + steps(smooth(t, 0.04, 0.38) * 0.24 * tall * (0.35 + fbm(u * 6 + 8, v * 6)), 0.65);
}

// 地標：在高處再長出一座山峰，從遠處才認得出方向。其他地方太高時先壓低，高低才拉得開
const STAND = 3.4;  // 地標比大部分的高地高幾倍
const FOOT = 0.3;   // 山腳多寬，邊長的幾倍
function growMark(random, fbm, rough) {
  const high = Float32Array.from(heights).sort()[Math.floor(heights.length * 0.95)];
  if (high <= 0) return;
  const top = Math.min(high * STAND, 0.3 + 0.2 * rough), press = top / STAND / high;
  let peak = null;
  for (let n = 0; n < 60; n++) { // 離邊緣遠一點，找最高的地方
    const i = Math.round((0.2 + 0.6 * random()) * CELLS), j = Math.round((0.2 + 0.6 * random()) * CELLS), h = heights[j * SIDE + i];
    if (!peak || h > peak.h) peak = { i, j, h };
  }
  const grow = top - peak.h * press;
  for (let j = 0, k = 0; j < SIDE; j++) for (let i = 0; i < SIDE; i++, k++) {
    const u = i / CELLS, v = j / CELLS, far = Math.hypot(i - peak.i, j - peak.j) / CELLS / FOOT * (0.75 + 0.5 * fbm(u * 9 + 3, v * 9));
    heights[k] = Math.min(HIGH, (heights[k] > 0 ? heights[k] * press : heights[k]) + steps(grow * Math.max(0, 1 - far) ** 1.1, 0.5));
  }
}

// rough：起伏，0 到 1。trail：走不到最高處時要不要開步道，比較花時間，拖曳滑桿時先不開
export function generate(kind, seed, rough, trail = true) {
  const random = randomFrom(seed), noise = noiseFrom(random), turn = random() * TAU, off = random() * 40;
  const n = (x, y) => noise(x + 20 + off, y + 20);
  const tools = { tall: 0.25 + 1.5 * rough, turn, fbm: (x, y) => 0.55 * n(x, y) + 0.3 * n(x * 2.1 + 9, y * 2.1) + 0.15 * n(x * 4.3, y * 4.3 + 9), ridge: (x, y) => 1 - Math.abs(2 * n(x, y) - 1) };
  for (let j = 0, k = 0; j < SIDE; j++) for (let i = 0; i < SIDE; i++, k++) {
    const u = i / CELLS - 0.5, v = j / CELLS - 0.5;
    const at = { u, v, p: u * Math.cos(turn) + v * Math.sin(turn), q: v * Math.cos(turn) - u * Math.sin(turn), r: Math.hypot(u, v), ...tools };
    heights[k] = clamp(LANDS[kind].at(at) + (n(u * 40, v * 40) - 0.5) * 0.005, LOW, HIGH);
  }
  if (LANDS[kind].mark) growMark(random, tools.fbm, rough);
  ground.fill(0);
  if (!trail) return;
  const sea = Math.min(shape.sea, 0); // 水面調高時也從原本的岸邊開始，步道經過每一個高度，淹到哪裡都接得上
  carveTrail(heights, SIDE, shape.water && heights.some((h) => h < sea) ? sea : null)?.forEach((on, k) => { if (on) ground[k] = GROUND.path; });
}

// ---------- 材質 ----------

// 塊面材質，加上貼著水面的一圈浪花
export const foam = { uSea: { value: -99 }, uFoam: { value: new THREE.Color(1, 1, 1) } };
export const SOLID = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
SOLID.onBeforeCompile = (shader) => {
  Object.assign(shader.uniforms, foam);
  shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying float vHigh;")
    .replace("#include <project_vertex>", `#include <project_vertex>
      vec4 seaAt = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        seaAt = instanceMatrix * seaAt;
      #endif
      vHigh = (modelMatrix * seaAt).y;`);
  shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vHigh;\nuniform float uSea;\nuniform vec3 uFoam;")
    .replace("#include <opaque_fragment>", `#include <opaque_fragment>
      float above = vHigh - uSea;
      gl_FragColor.rgb = mix(gl_FragColor.rgb, uFoam, (1.0 - smoothstep(0.14, 0.2, above)) * smoothstep(-0.4, -0.05, above) * 0.85);`);
};
const WALL = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
export const WATER = new THREE.MeshStandardMaterial({ transparent: true, opacity: 0.68, roughness: 0.3 });
export const MOLTEN = new THREE.MeshBasicMaterial();

// ---------- 畫出來 ----------

const LAYERS = 7; // 切面分幾層
function dynamic(triangles, names, material, name) {
  const g = new THREE.BufferGeometry();
  for (const n of names) g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(triangles * 9), 3));
  const m = new THREE.Mesh(g, material);
  m.name = name;
  m.frustumCulled = false;
  return m;
}
const ALL = ["position", "normal", "color"];
export const mesh = dynamic(CELLS * CELLS * 2, ALL, SOLID, "terrain");
export const walls = dynamic(CELLS * 4 * LAYERS * 2 + 2, ALL, WALL, "sides");
export const sea = dynamic(CELLS * CELLS * 2 + CELLS * 4 * 2, ["position", "normal"], WATER, "water");
for (const m of [mesh, walls]) m.castShadow = m.receiveShadow = true;
sea.renderOrder = 2;

const shades = Float32Array.from({ length: 1024 }, randomFrom(7)); // 每個面深淺略有不同
const wobble = noiseFrom(randomFrom(11));
export const bottom = () => Math.min(-shape.thick, heights.reduce((a, b) => Math.min(a, b), 9) - 0.02);

export function rebuild() {
  const p = mesh.geometry.attributes.position.array, n = mesh.geometry.attributes.normal.array, c = mesh.geometry.attributes.color.array;
  const S = shape.side, tone = Object.fromEntries(Object.entries(colors).map(([k, hex]) => [k, new THREE.Color(hex)])), kinds = [null, tone.plain, tone.shore, tone.rock, tone.peak, tone.shore];
  let q = 0;
  for (let j = 0; j < CELLS; j++) for (let i = 0; i < CELLS; i++) {
    const k = j * SIDE + i, a = [i, j, heights[k]], b = [i + 1, j, heights[k + 1]], e = [i, j + 1, heights[k + SIDE]], d = [i + 1, j + 1, heights[k + SIDE + 1]];
    const tris = (i + j) % 2 ? [a, e, b, b, e, d] : [a, e, d, a, d, b];
    for (let f = 0; f < 6; f += 3) {
      const A = tris[f], B = tris[f + 1], C = tris[f + 2];
      const ux = (B[0] - A[0]) / CELLS, uy = B[2] - A[2], uz = (B[1] - A[1]) / CELLS, vx = (C[0] - A[0]) / CELLS, vy = C[2] - A[2], vz = (C[1] - A[1]) / CELLS;
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const long = Math.hypot(nx, ny, nz);
      nx /= long; ny /= long; nz /= long;
      const h = (A[2] + B[2] + C[2]) / 3;
      const kind = ground[j * CELLS + i] || (ny < 0.72 ? GROUND.rock : GROUND[zoneOf(h)]);
      const light = 0.82 + 0.3 * shades[(i * 37 + j * 101 + f) & 1023], t = kinds[kind];
      for (const [ci, cj, ch] of [A, B, C]) {
        p[q] = (ci / CELLS - 0.5) * S; p[q + 1] = ch * S; p[q + 2] = (cj / CELLS - 0.5) * S;
        n[q] = nx; n[q + 1] = ny; n[q + 2] = nz;
        c[q] = t.r * light; c[q + 1] = t.g * light; c[q + 2] = t.b * light;
        q += 3;
      }
    }
  }
  for (const name of ALL) mesh.geometry.attributes[name].needsUpdate = true;
  buildWalls(tone.side, c);
  buildSea();
  foam.uSea.value = shape.water ? shape.sea * S : -99;
}

// 四個邊：從外面看，e 由左到右。回傳這個頂點是第幾行、第幾列
const EDGES = [
  { out: [0, 0, 1], at: (e) => [e, CELLS] }, { out: [1, 0, 0], at: (e) => [CELLS, CELLS - e] },
  { out: [0, 0, -1], at: (e) => [CELLS - e, 0] }, { out: [-1, 0, 0], at: (e) => [0, e] },
];
function writer(m) {
  const { position, normal, color } = m.geometry.attributes, S = shape.side;
  let q = 0;
  return {
    face(list, out, tint, light = 1) { // list 是凸多邊形，逆時針
      for (let i = 2; i < list.length; i++) for (const v of [list[0], list[i - 1], list[i]]) {
        position.array[q] = v[0] * S; position.array[q + 1] = v[1] * S; position.array[q + 2] = v[2] * S;
        normal.array.set(out, q);
        if (color) color.array.set([tint.r * light, tint.g * light, tint.b * light], q);
        q += 3;
      }
    },
    done() { m.geometry.setDrawRange(0, q / 3); for (const a of Object.values(m.geometry.attributes)) a.needsUpdate = true; },
  };
}
const spot = ([i, j], y) => [i / CELLS - 0.5, y, j / CELLS - 0.5];

function buildWalls(tint, top) {
  const w = writer(walls), low = bottom(), skin = new THREE.Color();
  // 最上面薄薄一層是地面的顏色，接著是土，再往下是一層一層的岩石
  const levels = (s, e, h) => {
    const y = [h, h - 0.007, h - 0.03 - 0.012 * wobble(s * 9 + e / 5, 3)];
    for (let m = 1; m < LAYERS - 2; m++) y.push(mix(0.01, low, m / (LAYERS - 2)) + 0.014 * (wobble(s * 9 + e / 7, m * 5) - 0.5));
    y.push(low);
    for (let m = 1; m < y.length; m++) y[m] = Math.max(low, Math.min(y[m], y[m - 1]));
    return y;
  };
  EDGES.forEach(({ out, at }, s) => {
    let a = at(0), ya = levels(s, 0, heights[a[1] * SIDE + a[0]]);
    for (let e = 0; e < CELLS; e++) {
      const b = at(e + 1), yb = levels(s, e + 1, heights[b[1] * SIDE + b[0]]);
      const cell = Math.min(a[1], b[1], CELLS - 1) * CELLS + Math.min(a[0], b[0], CELLS - 1);
      skin.fromArray(top, cell * 18);
      for (let m = 0; m < LAYERS; m++) {
        if (ya[m] - ya[m + 1] < 1e-5 && yb[m] - yb[m + 1] < 1e-5) continue;
        const light = m ? [0, 1.12, 0.92, 0.7, 0.86, 0.6, 0.74][m] * (0.96 + 0.08 * shades[(e * 13 + m * 71 + s * 301) & 1023]) : 0.9;
        w.face([spot(a, ya[m]), spot(a, ya[m + 1]), spot(b, yb[m + 1]), spot(b, yb[m])], out, m ? tint : skin, light);
      }
      a = b; ya = yb;
    }
  });
  w.face([[-0.5, low, 0.5], [-0.5, low, -0.5], [0.5, low, -0.5], [0.5, low, 0.5]], [0, -1, 0], tint, 0.5);
  w.done();
}

function buildSea() {
  sea.visible = shape.water;
  if (!shape.water) return;
  const w = writer(sea), y = shape.sea;
  for (let j = 0; j < CELLS; j++) for (let i = 0; i < CELLS; i++) {
    const k = j * SIDE + i;
    if (Math.min(heights[k], heights[k + 1], heights[k + SIDE], heights[k + SIDE + 1]) < y) w.face([spot([i, j], y), spot([i, j + 1], y), spot([i + 1, j + 1], y), spot([i + 1, j], y)], [0, 1, 0]);
  }
  for (const { out, at } of EDGES) for (let e = 0; e < CELLS; e++) { // 切面上的水
    const a = at(e), b = at(e + 1), ha = heights[a[1] * SIDE + a[0]], hb = heights[b[1] * SIDE + b[0]];
    if (ha >= y && hb >= y) continue;
    const t = (y - ha) / (hb - ha), cross = [mix(a[0], b[0], t), mix(a[1], b[1], t)];
    if (ha < y && hb < y) w.face([spot(a, y), spot(a, ha), spot(b, hb), spot(b, y)], out);
    else if (ha < y) w.face([spot(a, y), spot(a, ha), spot(cross, y)], out);
    else w.face([spot(cross, y), spot(b, hb), spot(b, y)], out);
  }
  w.done();
}

// 匯出用：只留有畫到的部分
export function solid(m) {
  const g = new THREE.BufferGeometry(), count = Math.min(m.geometry.drawRange.count, m.geometry.attributes.position.count);
  for (const [name, a] of Object.entries(m.geometry.attributes)) g.setAttribute(name, new THREE.BufferAttribute(a.array.slice(0, count * 3), 3));
  return g;
}

export const highest = () => heights.reduce((a, b) => Math.max(a, b), -9) - (shape.water ? shape.sea : 0);
