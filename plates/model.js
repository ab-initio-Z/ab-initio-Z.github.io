// 板塊的資料與計算：怎麼分、往哪裡漂、碰在一起會長出什麼地形。這個檔不碰畫面。
// 球面沿用星球設計的頂點（planet/terrain.js），算好的高低可以直接交給它。
import * as THREE from "three";
import { randomFrom } from "../drift/models/kit.js";
import { LOW, POINTS, faceAt, faces, neighbours, noiseFrom, points } from "../planet/terrain.js";
import { oklchToRgb, toHex } from "../planet/color.js";

export const MAX = 12;           // 最多幾塊板塊
export const FASTEST = 10;       // 速度上限，公分／年
export const LONGEST = 100;      // 最多往後推幾百萬年
const TURN = 10 / 6371;          // 以地球大小換算：每年 1 公分，一百萬年轉多少弧度

const { clamp } = THREE.MathUtils;
const smooth = THREE.MathUtils.smoothstep;
const V = () => new THREE.Vector3();

// base 是使用者設計的樣子；now 是漂流 time 之後的樣子，time 是 0 時兩者相同
const layer = () => ({ plate: new Uint8Array(POINTS), crust: new Uint8Array(POINTS), raised: new Float32Array(POINTS) });
export const base = layer();     // plate 屬於哪一塊；crust 1 是大陸、0 是海洋；raised 是以前撞出來的隆起
export const now = { ...layer(), from: new Uint16Array(POINTS) }; // from：這裡的地殼原本在哪個頂點
export const plates = [];        // { name, color, spin }，spin 是轉軸方向乘上速度
export const setup = { tall: 100, rough: 50, seed: 1 };
export let time = 0;

export const COLORS = Array.from({ length: MAX }, (_, n) => toHex(oklchToRgb([n % 2 ? 0.68 : 0.8, 0.12, (25 + n * 137.5) % 360])));

// ---------- 找位置 ----------

export function nearest(d) {
  const { a, b, c } = faceAt(d), x = points[a].dot(d), y = points[b].dot(d), z = points[c].dot(d);
  return x >= y && x >= z ? a : y >= z ? b : c;
}

// 每一塊的中心：平均位置附近、確實屬於它的頂點。彎月形的板塊，平均位置可能落在別人身上
export function centers(from = now) {
  const sum = plates.map(V), best = plates.map(() => -2), at = plates.map(() => -1), size = plates.map(() => 0), land = plates.map(() => 0);
  for (let k = 0; k < POINTS; k++) { const p = from.plate[k]; sum[p].add(points[k]); size[p]++; land[p] += from.crust[k]; }
  sum.forEach((s) => s.normalize());
  for (let k = 0; k < POINTS; k++) {
    const p = from.plate[k], dot = points[k].dot(sum[p]);
    if (dot > best[p]) { best[p] = dot; at[p] = k; }
  }
  return plates.map((_, n) => ({ at: at[n] < 0 ? null : points[at[n]], size: size[n] / POINTS, land: size[n] ? land[n] / size[n] : 0 }));
}

// ---------- 漂移方向 ----------

// 在 d 這個位置，朝北和朝東是哪個方向
export function compass(d) {
  const east = V().set(0, 1, 0).cross(d);
  if (east.lengthSq() < 1e-6) east.set(1, 0, 0);
  east.normalize();
  return { east, north: V().crossVectors(d, east) };
}
export function motionAt(n, d) { return V().crossVectors(plates[n].spin, d); }
export function heading(n, d) { // 角度：0 是北，90 是東
  const v = motionAt(n, d), { east, north } = compass(d), speed = v.length();
  return { speed, angle: speed < 1e-6 ? 0 : (THREE.MathUtils.radToDeg(Math.atan2(v.dot(east), v.dot(north))) + 360) % 360 };
}
export function setHeading(n, d, angle, speed) {
  const { east, north } = compass(d), a = THREE.MathUtils.degToRad(angle);
  push(n, d, east.multiplyScalar(Math.sin(a)).addScaledVector(north, Math.cos(a)), speed);
}
// 讓第 n 塊在 d 這個位置朝 way 移動
export function push(n, d, way, speed) {
  plates[n].spin.crossVectors(d, way);
  if (plates[n].spin.lengthSq() > 1e-12) plates[n].spin.setLength(clamp(speed, 0, FASTEST));
}

// ---------- 隨機產生 ----------

let field = null; // 地形的細節紋路，種子不變就不用重算
function details() {
  if (field?.seed === setup.seed) return field;
  const noise = noiseFrom(randomFrom(setup.seed + 77));
  const make = (f, o) => Float32Array.from(points, ({ x, y, z }) => noise(x * f + o, y * f + o, z * f + o));
  const fine = make(9.5, 5), wide = make(3.4, 31), ridge = make(6.1, 11);
  for (let k = 0; k < POINTS; k++) ridge[k] = 1 - Math.abs(ridge[k] * 2 - 1); // 尖尖的稜線
  return (field = { seed: setup.seed, fine, wide, ridge });
}

// 從幾個起點往外長，cost 決定每一步多難走。回傳每個頂點歸誰
function grow(owner, starts, cost) {
  const best = new Float64Array(POINTS).fill(Infinity), heap = [];
  const add = (c, k, o) => { // 二元堆積：每次取出最近的
    if (c >= best[k]) return;
    best[k] = c;
    let i = heap.push([c, k, o]) - 1;
    for (let up; i && heap[up = (i - 1) >> 1][0] > c; i = up) [heap[i], heap[up]] = [heap[up], heap[i]];
  };
  for (const [k, o] of starts) add(0, k, o);
  while (heap.length) {
    const [c, k, o] = heap[0], last = heap.pop();
    if (heap.length) {
      heap[0] = last;
      for (let i = 0; ;) {
        let s = 2 * i + 1;
        if (s >= heap.length) break;
        if (s + 1 < heap.length && heap[s + 1][0] < heap[s][0]) s++;
        if (heap[s][0] >= heap[i][0]) break;
        [heap[i], heap[s]] = [heap[s], heap[i]];
        i = s;
      }
    }
    if (c > best[k]) continue;
    owner[k] = o;
    for (const m of neighbours[k]) add(c + cost(k, m, o), m, o);
  }
  return best;
}

export function randomize(seed, count, landPart) {
  const random = randomFrom(seed), noise = noiseFrom(random);
  setup.seed = seed;
  plates.length = 0;
  const seeds = [], step = Float32Array.from(points, ({ x, y, z }) => 0.25 + 2.2 * noise(x * 3.2 + 7, y * 3.2 + 7, z * 3.2 + 7) ** 2);
  for (let gap = 1.1; seeds.length < count; gap *= 0.985) { // 起點彼此隔開，放不下就慢慢縮小間隔
    const k = Math.floor(random() * POINTS);
    if (seeds.every((s) => points[s].distanceTo(points[k]) > gap)) seeds.push(k);
  }
  const ease = seeds.map(() => 0.75 + random() * 0.7); // 有的板塊長得快，大小才會不一樣
  grow(base.plate, seeds.map((k, n) => [k, n]), (k, m, o) => (step[k] + step[m]) * ease[o]);
  for (let n = 0; n < count; n++) plates.push({ name: `板塊 ${n + 1}`, color: COLORS[n], spin: V() });

  // 大陸：離邊界遠的地方比較容易是陸地，剛好湊到想要的比例
  const edge = [];
  for (let k = 0; k < POINTS; k++) if (neighbours[k].some((m) => base.plate[m] !== base.plate[k])) edge.push([k, 0]);
  const inside = grow(new Uint8Array(POINTS), edge, (k, m) => points[k].distanceTo(points[m]));
  const liking = seeds.map(() => (random() - 0.5) * 0.9);
  const score = Float32Array.from(points, ({ x, y, z }, k) => liking[base.plate[k]] + 0.7 * Math.min(inside[k], 0.45)
    + 1.5 * noise(x * 2.1 + 3, y * 2.1 + 3, z * 2.1 + 3) + 0.5 * noise(x * 5.3 + 50, y * 5.3 + 50, z * 5.3 + 50));
  const line = Float32Array.from(score).sort()[clamp(Math.round(POINTS * (1 - landPart)), 0, POINTS - 1)];
  for (let k = 0; k < POINTS; k++) base.crust[k] = landPart > 0 && score[k] >= line ? 1 : 0;
  base.raised.fill(0);

  const middle = centers(base);
  for (let n = 0; n < count; n++) setHeading(n, middle[n].at, Math.round(random() * 71) * 5, Math.round(4 + random() * 10) / 2);
  time = 0;
}

// ---------- 改板塊 ----------

const near = (d, wide, use) => { // 筆刷範圍裡的頂點
  const least = Math.cos(wide);
  for (let k = 0; k < POINTS; k++) if (points[k].dot(d) >= least) use(k);
};
// 以 d 為中心塗；wide 是弧度。回傳有沒有改到
export function paintPlate(n, d, wide) {
  let hit = false;
  near(d, wide, (k) => { if (base.plate[k] !== n) { base.plate[k] = n; hit = true; } });
  return hit;
}
export function paintCrust(land, d, wide) {
  let hit = false;
  near(d, wide, (k) => { if (base.crust[k] !== land) { base.crust[k] = land; base.raised[k] = 0; hit = true; } });
  return hit;
}
export function fillCrust(n, land) {
  for (let k = 0; k < POINTS; k++) if (base.plate[k] === n) { base.crust[k] = land; if (!land) base.raised[k] = 0; }
}

function addPlate(from) {
  const used = new Set(plates.map((p) => p.color)), names = new Set(plates.map((p) => p.name));
  let n = 1;
  while (names.has(`板塊 ${n}`)) n++;
  plates.push({ name: `板塊 ${n}`, color: COLORS.find((c) => !used.has(c)) ?? COLORS[plates.length % MAX], spin: plates[from].spin.clone().negate() });
  return plates.length - 1;
}

// 沿著一條線切開。line 是線上的方向；切不到底就回傳 null
export function cut(line) {
  const wall = new Set(), votes = plates.map(() => 0);
  const mark = (d) => { const k = nearest(d); if (!wall.has(k)) { wall.add(k); votes[base.plate[k]]++; } };
  const d = V();
  line.forEach((p, i) => {
    if (!i) return mark(p);
    const steps = Math.ceil(line[i - 1].angleTo(p) / 0.008);
    for (let s = 1; s <= steps; s++) mark(d.copy(line[i - 1]).lerp(p, s / steps).normalize());
  });
  const n = votes.indexOf(Math.max(...votes));
  const part = new Int16Array(POINTS).fill(-1), sizes = [], inside = (k) => base.plate[k] === n && !wall.has(k);
  // 原本就分散在好幾處的板塊，只看線旁邊的那一片有沒有被分開
  const touched = new Set();
  for (const k of wall) for (const m of neighbours[k]) if (inside(m)) touched.add(m);
  for (const first of touched) {
    if (part[first] >= 0) continue;
    const id = sizes.length, todo = [first];
    part[first] = id;
    for (const k of todo) for (const m of neighbours[k]) if (inside(m) && part[m] < 0) { part[m] = id; todo.push(m); }
    sizes.push(todo.length);
  }
  const order = sizes.map((s, id) => [s, id]).sort((a, b) => b[0] - a[0]);
  if (order.length < 2 || order[1][0] < 12) return null;
  const fresh = addPlate(n), side = order[1][1];
  for (let k = 0; k < POINTS; k++) if (part[k] === side) base.plate[k] = fresh;
  return { from: n, fresh };
}

// 不用畫線的切法：從最長的方向攔腰切開
export function halve(n) {
  const mine = [];
  for (let k = 0; k < POINTS; k++) if (base.plate[k] === n) mine.push(k);
  if (mine.length < 40) return null;
  const far = (from) => mine.reduce((best, k) => (points[k].distanceToSquared(from) > points[best].distanceToSquared(from) ? k : best), mine[0]);
  const a = far(points[mine[0]]), b = far(points[a]), { wide } = details();
  const fresh = addPlate(n), lean = Float32Array.from(mine, (k) => points[k].dot(points[a]) - points[k].dot(points[b]) + (wide[k] - 0.5) * 0.5);
  const half = Float32Array.from(lean).sort()[mine.length >> 1];
  mine.forEach((k, i) => { if (lean[i] < half) base.plate[k] = fresh; });
  return { from: n, fresh };
}

// 併入邊界最長的鄰居，回傳鄰居現在的編號
export function merge(n) {
  const shared = plates.map(() => 0);
  for (let k = 0; k < POINTS; k++) if (base.plate[k] === n) for (const m of neighbours[k]) if (base.plate[m] !== n) shared[base.plate[m]]++;
  const into = shared.indexOf(Math.max(...shared));
  for (let k = 0; k < POINTS; k++) if (base.plate[k] === n) base.plate[k] = into;
  const kept = plates[into];
  tidy();
  return plates.indexOf(kept);
}

// 拿掉已經沒有範圍的板塊，回傳它們的名字
export function tidy() {
  const size = plates.map(() => 0);
  for (const p of base.plate) size[p]++;
  const to = [], gone = [];
  let next = 0;
  plates.forEach((p, n) => { to[n] = size[n] ? next++ : 0; if (!size[n]) gone.push(p.name); });
  if (!gone.length) return gone;
  for (let k = 0; k < POINTS; k++) base.plate[k] = to[base.plate[k]];
  plates.splice(0, plates.length, ...plates.filter((_, n) => size[n]));
  return gone;
}

// ---------- 時間往後推 ----------

// 每次都從 base 重新算，所以來回拖時間不會越來越糊
export function moveTo(t) {
  time = t;
  if (!t) {
    now.plate.set(base.plate); now.crust.set(base.crust); now.raised.set(base.raised);
    for (let k = 0; k < POINTS; k++) now.from[k] = k;
    return;
  }
  // 每塊轉回 t 之前的位置，再查那裡原本是不是它。離板塊太遠的直接跳過
  const list = plates.map((p, n) => {
    const speed = p.spin.length(), turn = new THREE.Quaternion();
    if (speed) turn.setFromAxisAngle(p.spin.clone().divideScalar(speed), -speed * TURN * t);
    return { n, speed, back: new THREE.Matrix3().setFromMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(turn)).elements, middle: V(), reach: 1 };
  });
  for (let k = 0; k < POINTS; k++) list[base.plate[k]].middle.add(points[k]);
  for (const p of list) p.middle.normalize();
  for (let k = 0; k < POINTS; k++) { const p = list[base.plate[k]]; p.reach = Math.min(p.reach, points[k].dot(p.middle)); }
  list.sort((a, b) => a.speed - b.speed || a.n - b.n); // 慢的壓在上面

  const q = V(), empty = [], piled = [];
  for (let k = 0; k < POINTS; k++) {
    const { x, y, z } = points[k];
    let plate = -1, crust = 0, raised = 0, from = k;
    for (const p of list) {
      const m = p.back;
      q.set(m[0] * x + m[3] * y + m[6] * z, m[1] * x + m[4] * y + m[7] * z, m[2] * x + m[5] * y + m[8] * z);
      if (q.dot(p.middle) < p.reach - 0.04) continue;
      const s = nearest(q);
      if (base.plate[s] !== p.n) continue;
      if (base.crust[s] && crust) raised = Math.min(1, raised + base.raised[s] + 0.55); // 大陸疊在大陸上，擠成高地
      else if (plate < 0 || (base.crust[s] && !crust)) { plate = p.n; crust = base.crust[s]; raised = base.raised[s]; from = s; }
    }
    now.plate[k] = Math.max(plate, 0);
    now.crust[k] = crust; now.raised[k] = raised; now.from[k] = from;
    if (plate < 0) empty.push(k);
    if (raised) piled.push(k);
  }
  // 裂開的地方：兩邊同時往中間長出新的海洋地殼
  const open = new Uint8Array(POINTS);
  for (const k of empty) open[k] = 1;
  for (let ring = empty; ring.length;) {
    const next = [], fill = [];
    for (const k of ring) {
      const m = neighbours[k].find((o) => !open[o]);
      if (m === undefined) next.push(k); else fill.push([k, now.plate[m]]);
    }
    if (!fill.length) break;
    for (const [k, p] of fill) { now.plate[k] = p; open[k] = 0; }
    ring = next;
  }
  if (piled.length) {
    const before = now.raised.slice();
    for (const k of piled) now.raised[k] = (before[k] * 2 + neighbours[k].reduce((s, m) => s + before[m], 0)) / (neighbours[k].length + 2);
  }
}

// 把漂流後的樣子當成新的起點
export function settle() {
  base.plate.set(now.plate); base.crust.set(now.crust); base.raised.set(now.raised);
  return tidy();
}

// ---------- 邊界 ----------

export const EDGES = { close: "擠壓", open: "張裂", slide: "錯動", still: "靜止" };
export let edges = []; // { p, q, mid, a, b, way, close, slide, kind, over }。way 從 a 指向 b；over 是壓在上面的那一塊，-1 表示互撞

export function findEdges() {
  const groups = new Map(), { plate, crust } = now;
  const half = (i, j) => V().addVectors(points[i], points[j]).normalize();
  const add = (p, q, i, j) => { // i、j 是線兩邊的頂點
    if (plate[i] > plate[j]) [i, j] = [j, i];
    const mid = V().addVectors(p, q).normalize(), raw = V().crossVectors(mid, V().subVectors(q, p));
    if (raw.dot(V().subVectors(points[j], points[i])) < 0) raw.negate();
    const key = plate[i] * 16 + plate[j], e = { p, q, mid, a: plate[i], b: plate[j], raw, way: V(), landA: crust[i], landB: crust[j] };
    if (groups.has(key)) groups.get(key).push(e); else groups.set(key, [e]);
  };
  for (const [i, j, k] of faces) {
    const a = plate[i], b = plate[j], c = plate[k];
    if (a === b && b === c) continue;
    if (a !== b && b !== c && a !== c) {
      const m = V().add(points[i]).add(points[j]).add(points[k]).normalize();
      add(m, half(i, j), i, j); add(m, half(j, k), j, k); add(m, half(k, i), k, i);
    } else if (a === b) add(half(i, k), half(j, k), i, k);
    else if (b === c) add(half(j, i), half(k, i), j, i);
    else add(half(i, j), half(k, j), i, j);
  }
  edges = [];
  const rel = V(), other = V();
  for (const list of groups.values()) {
    const flat = new Float64Array(list.length * 8); // 用純數字陣列算，比一個個物件快很多
    list.forEach((e, i) => flat.set([e.mid.x, e.mid.y, e.mid.z, e.raw.x, e.raw.y, e.raw.z, e.landA, e.landB], i * 8));
    for (const e of list) {
      // 三角格子的邊是鋸齒狀，和附近的邊平均之後才是真正的走向
      const { x, y, z } = e.mid;
      let w = 0, la = 0, lb = 0, wx = 0, wy = 0, wz = 0;
      for (let i = 0; i < flat.length; i += 8) {
        const dx = flat[i] - x, dy = flat[i + 1] - y, dz = flat[i + 2] - z, far = dx * dx + dy * dy + dz * dz;
        if (far > 0.04) continue;
        const near = 1 - far / 0.04;
        wx += flat[i + 3] * near; wy += flat[i + 4] * near; wz += flat[i + 5] * near;
        w += near; la += flat[i + 6] * near; lb += flat[i + 7] * near;
      }
      e.way.set(wx, wy, wz);
      e.way.addScaledVector(e.mid, -e.way.dot(e.mid)).normalize();
      e.landA = la / w; e.landB = lb / w;
      rel.crossVectors(plates[e.a].spin, e.mid).sub(other.crossVectors(plates[e.b].spin, e.mid));
      e.close = rel.dot(e.way);
      const all = rel.length();
      e.slide = Math.sqrt(Math.max(0, all * all - e.close * e.close));
      e.kind = all < 0.3 ? "still" : e.close > all * 0.4 ? "close" : e.close < -all * 0.4 ? "open" : "slide";
      const lead = e.landA - e.landB, sa = plates[e.a].spin.length(), sb = plates[e.b].spin.length();
      e.over = Math.abs(lead) > 0.3 ? (lead > 0 ? e.a : e.b) : e.landA + e.landB > 1 ? -1 : sa <= sb ? e.a : e.b;
      edges.push(e);
    }
  }
}

// 第 n 塊和每個鄰居的關係，依邊界長短排。同一個鄰居可能一邊擠壓、另一邊張裂，超過三分之一的都列出來
export function relations(n) {
  const all = new Map();
  for (const e of edges) {
    if (e.a !== n && e.b !== n) continue;
    const other = e.a === n ? e.b : e.a, r = all.get(other) ?? { count: 0, kinds: {} };
    const k = (r.kinds[e.kind] ??= { count: 0, both: 0, one: 0, none: 0 }), land = (e.landA > 0.5) + (e.landB > 0.5);
    r.count++; k.count++; k[["none", "one", "both"][land]]++;
    all.set(other, r);
  }
  const most = (k) => ["both", "one", "none"].reduce((a, b) => (k[b] > k[a] ? b : a));
  const RESULTS = {
    close: { both: "高大的山脈", one: "海溝和沿岸山脈", none: "海溝和島弧" }, open: { both: "裂谷", one: "裂谷和海底山脊", none: "海底山脊" },
    slide: { both: "破碎的斷層", one: "破碎的斷層", none: "破碎的斷層" }, still: { both: "沒有變化", one: "沒有變化", none: "沒有變化" },
  };
  return [...all].sort((a, b) => b[1].count - a[1].count).flatMap(([other, { count, kinds }]) => Object.entries(kinds)
    .sort((a, b) => b[1].count - a[1].count).filter(([, k], i) => !i || k.count > count / 3)
    .map(([kind, k]) => ({ other, kind, result: RESULTS[kind][most(k)] })));
}

// ---------- 地形 ----------

const bump = (x, middle, wide) => Math.exp(-(((x - middle) / wide) ** 2));
const steps = (h) => { // 一階一階的平台，和星球設計的隨機地形同一種樣子
  const step = 0.07, level = Math.floor(h / step), part = h / step - level;
  return 0.35 * h + 0.65 * (level + smooth(part, 0.45, 0.95)) * step;
};

// 算出每個頂點的高低（半徑的幾倍，海面是 0）
export function terrain(out) {
  const { plate, crust, raised, from } = now, { fine, wide, ridge } = details();
  const tall = setup.tall / 100, rough = setup.rough / 100;
  let soft = Float32Array.from(crust);
  for (let n = 0; n < 4; n++) {
    const before = soft.slice();
    for (let k = 0; k < POINTS; k++) {
      let sum = before[k] * 2;
      for (const m of neighbours[k]) sum += before[m];
      soft[k] = sum / (neighbours[k].length + 2);
    }
  }
  // 每塊自己的邊界：位置、擠壓、錯動、兩邊是不是陸地、誰在上面。
  // 空間切成邊長 1/3 的格子，每個頂點只看旁邊的格子，不用每次找遍全部的邊
  const side = (v) => Math.floor((v + 1) * 3) + 1, spot = (p, i, j, l) => ((p * 9 + i) * 9 + j) * 9 + l, grid = new Array(plates.length * 729);
  const drop = (p, m, ...rest) => (grid[spot(p, side(m.x), side(m.y), side(m.z))] ??= []).push(m.x, m.y, m.z, ...rest);
  for (const { mid, close, slide, landA, landB, over, a, b } of edges) {
    drop(a, mid, close, slide, landA, landB, over === a ? 1 : 0);
    drop(b, mid, close, slide, landB, landA, over === b ? 1 : 0);
  }

  for (let k = 0; k < POINTS; k++) {
    const { x, y, z } = points[k], me = plate[k], s = from[k], f = fine[s] - 0.5, r = ridge[s];
    const inner = 0.5 * crust[k] + 0.5 * soft[k]; // 大陸一定在 0.5 以上，海岸線才會和畫的一樣
    let h = crust[k] ? 0.012 + 0.04 * (2 * inner - 1) + rough * (0.05 * smooth(wide[s], 0.35, 0.8) * (2 * inner - 1) + 0.03 * Math.max(f, -0.2))
      : -0.02 - 0.12 * (1 - 2 * inner) ** 0.8 + rough * 0.05 * f;

    // 附近的邊界，越近影響越大
    let sum = 0, close = 0, slide = 0, landMe = 0, landOther = 0, over = 0, least = 9;
    const gx = side(x), gy = side(y), gz = side(z);
    for (let cell = 0; cell < 27; cell++) {
      const list = grid[spot(me, gx + (cell % 3) - 1, gy + (Math.floor(cell / 3) % 3) - 1, gz + Math.floor(cell / 9) - 1)];
      if (list) for (let i = 0; i < list.length; i += 8) {
        const dx = list[i] - x, dy = list[i + 1] - y, dz = list[i + 2] - z, far = dx * dx + dy * dy + dz * dz;
        if (far > 0.11) continue;
        const near = far + 0.002, w = 1 / (near * near);
        if (far < least) least = far;
        sum += w; close += w * list[i + 3]; slide += w * list[i + 4];
        landMe += w * list[i + 5]; landOther += w * list[i + 6]; over += w * list[i + 7];
      }
    }
    let hill = raised[k] * 0.22 * tall * (0.5 + 0.7 * r);
    if (sum) {
      const d = Math.max(0, Math.sqrt(least) - 0.012), push = clamp(close / sum / 9, -1, 1);
      const a = smooth(landMe / sum, 0.25, 0.75), b = smooth(landOther / sum, 0.25, 0.75), up = over / sum;
      if (push > 0) {
        const force = Math.sqrt(push); // 慢慢推也看得出山
        hill += tall * force * (0.27 * a * b * bump(d, 0.02, 0.15) * (0.4 + 0.8 * r) // 大陸撞大陸
          + 0.2 * a * (1 - b) * bump(d, 0.09, 0.075) * (0.45 + 0.75 * r)); // 海洋鑽到大陸下面，岸邊長出山脈
        h += tall * force * 0.32 * (1 - a) * (1 - b) * up * bump(d, 0.09, 0.05) * smooth(r, 0.35, 0.8); // 島弧
        h -= force * 0.14 * (1 - a) * Math.max(b, 1 - up) * bump(d, 0, 0.055); // 海溝
      } else {
        const force = Math.sqrt(-push);
        h += force * (a * (0.05 * bump(d, 0.12, 0.05) - 0.15 * bump(d, 0, 0.05)) // 裂谷，兩側微微抬高
          + (1 - a) * (0.075 * bump(d, 0, 0.07) - 0.03 * bump(d, 0, 0.018))); // 海底山脊
      }
      h += clamp(slide / sum / 9, 0, 1) * 0.12 * f * bump(d, 0, 0.07); // 錯動的地方比較破碎
    }
    if (crust[k]) h += steps(hill * (0.45 + 0.55 * smooth(inner, 0.5, 0.8)));
    else h += hill * 0.3;
    out[k] = Math.max(h, LOW);
  }
}

// ---------- 檔案 ----------

export const pack = () => ({
  plate: Array.from(base.plate, (n) => n.toString(36)).join(""), crust: Array.from(base.crust).join(""),
  raised: Array.from(base.raised, (n) => Math.round(n * 35).toString(36)).join(""),
  plates: plates.map(({ name, color, spin }) => ({ name, color, spin: spin.toArray().map((n) => Math.round(n * 1e4) / 1e4) })),
  setup: { ...setup },
});

// 全部檢查過才套用，壞掉的檔案不會動到目前的設計
export function unpack(data) {
  const between = (n, lo, hi) => Number.isFinite(n) && n >= lo && n <= hi, text = (t, ok) => typeof t === "string" && t.length === POINTS && ok.test(t);
  const good = data && Array.isArray(data.plates) && between(data.plates.length, 1, MAX)
    && data.plates.every((p) => p && typeof p.name === "string" && /^#[0-9a-f]{6}$/i.test(p.color) && Array.isArray(p.spin) && p.spin.length === 3
      && p.spin.every(Number.isFinite) && Math.hypot(...p.spin) <= FASTEST + 0.01)
    && text(data.plate, /^[0-9a-b]*$/) && [...data.plate].every((c) => parseInt(c, 36) < data.plates.length)
    && text(data.crust, /^[01]*$/) && text(data.raised, /^[0-9a-z]*$/)
    && data.setup && between(data.setup.tall, 0, 200) && between(data.setup.rough, 0, 100) && Number.isInteger(data.setup.seed);
  if (!good) throw new Error("格式不對");
  for (let k = 0; k < POINTS; k++) {
    base.plate[k] = parseInt(data.plate[k], 36);
    base.crust[k] = Number(data.crust[k]);
    base.raised[k] = parseInt(data.raised[k], 36) / 35;
  }
  plates.splice(0, plates.length, ...data.plates.map((p) => ({ name: p.name.slice(0, 20), color: p.color.toUpperCase(), spin: V().fromArray(p.spin) })));
  for (const k of ["tall", "rough", "seed"]) setup[k] = data.setup[k];
  time = 0;
  tidy();
}
