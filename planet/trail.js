// 步道：產生星球後，如果從岸邊走不到最高的地方，就沿著山坡開一條緩坡上去。
// 做法和 block/trail.js 一樣，只是在球面上找路。高低用「半徑的幾倍」表示，和 terrain.js 一樣；
// 其他長度用「格」：地面三角形的邊平均多長。
import * as THREE from "three";
import { TRIES, createHeap, smooth } from "../block/trail.js";

const CELL = 0.0376;                       // 一格是半徑的幾倍
const WALK = Math.cos(Math.PI / 4 - 0.01); // 走得上去的坡，和場景檢測的標準一樣是 45 度，留一點點餘地
const WIDE = 1.6;                          // 步道中線到路邊幾格
const TOP = 1.8;                           // 山頂留多大的平地，幾格
const TURN = 9;                            // 急轉彎等於多走幾格，路才不會原地繞來繞去
const EYE = 0.04;                          // 站在山頂時眼睛的高度

const { abs, max, min } = Math;
const apart = (a, b) => a.distanceTo(b) / CELL;

// 找路用的大格子：每隔一個頂點取一個，連到周圍的六個和夾在中間的六個，路才不會只有六種方向
let net = null, beside = null;
function prepare({ points, faces, neighbours, coarse }) {
  const near = new Map([...coarse].map((k) => [k, new Set()]));
  neighbours.forEach((list, k) => {
    if (coarse.has(k)) return;
    const [a, b] = list.filter((n) => coarse.has(n)); // 其他頂點都剛好在兩個大格子的正中間
    near.get(a).add(b);
    near.get(b).add(a);
  });
  net = { links: [], out: new Map() };
  for (const [k, ring] of near) {
    const count = new Map();
    for (const a of ring) for (const b of near.get(a)) if (b !== k && !ring.has(b)) count.set(b, (count.get(b) ?? 0) + 1);
    const reach = [...ring, ...[...count].filter(([, n]) => n === 2).map(([b]) => b)];
    net.out.set(k, reach.map((to) => net.links.push(link(points, k, to)) - 1));
  }
  const edges = new Map();
  beside = faces.map(() => []);
  faces.forEach(([a, b, c], f) => {
    for (const [p, q] of [[a, b], [b, c], [c, a]]) {
      const name = min(p, q) * points.length + max(p, q), other = edges.get(name);
      if (other === undefined) edges.set(name, f); else { beside[f].push(other); beside[other].push(f); }
    }
  });
}
const link = (points, from, to) => {
  const a = points[from], b = points[to];
  return { from, to, way: b.clone().sub(a).normalize(), long: apart(a, b), half: a.clone().add(b).normalize() };
};

// ball 是 { points, faces, neighbours, coarse, heights, sample }，會直接改 heights。sea 是海面高度，沒有海是 null。
// 有開步道時回傳 { line: 中線上的點, faces: 路面是哪些三角形 }，不用開是 null
export function carveTrail(ball, sea) {
  if (!net) prepare(ball);
  const { heights } = ball;
  if (!heights.some((h) => h < sea)) sea = null; // 海面太低，整顆都露在外面
  const map = { ...ball, sea, base: sea ?? 0, tip: heights.reduce((best, h, k) => (h > heights[best] ? k : best), 0) };
  map.peak = heights[map.tip];
  if (map.peak <= map.base || climbable(map)) return null;
  const starts = findStarts(map);
  map.seen = new Set(starts.filter((k) => seesFromTop(map, k)));
  const before = heights.slice(), soft = blur(blur(before, ball), ball);
  for (const group of TRIES) {
    // 挖得少的先試
    for (const route of group.map((how) => clearPlan(map, soft, starts, how)).filter(Boolean).sort((a, b) => a.cost - b.cost)) {
      const path = dig(map, before, route);
      if (climbable(map)) return { line: route.line, faces: path };
      heights.set(before);
    }
  }
  return null;
}

// ---------- 走不走得到 ----------

// 從最高處附近往下走，看到不到得了岸邊。沒有海的星球，走到低地就算
const [A, B, C, SUM, N] = Array.from({ length: 5 }, () => new THREE.Vector3());
function climbable({ points, faces, heights, sea, peak, base, tip }) {
  const flat = new Uint8Array(faces.length), high = new Float32Array(faces.length), queue = [], top = points[tip].clone().multiplyScalar(1 + peak);
  faces.forEach(([a, b, c], f) => {
    A.copy(points[a]).multiplyScalar(1 + heights[a]);
    B.copy(points[b]).multiplyScalar(1 + heights[b]);
    C.copy(points[c]).multiplyScalar(1 + heights[c]);
    SUM.copy(A).add(B).add(C).divideScalar(3);
    high[f] = SUM.length() - 1;
    if (sea !== null && high[f] <= sea) return;
    N.subVectors(B, A).cross(C.sub(A)).normalize();
    if (N.dot(SUM) < WALK * (1 + high[f])) return;
    flat[f] = 1;
    if (high[f] > peak - (peak - base) * 0.1 && SUM.distanceTo(top) < 0.12) { flat[f] = 2; queue.push(f); }
  });
  for (const f of queue) {
    if (sea === null ? high[f] < 0 : faces[f].some((k) => heights[k] < sea)) return true;
    for (const o of beside[f]) if (flat[o] === 1) { flat[o] = 2; queue.push(o); }
  }
  return false;
}

// 出發的地方：有海時是岸邊，沒有海時是低地
function findStarts({ heights, neighbours, sea }) {
  const list = [];
  heights.forEach((h, k) => { if (sea === null ? h < 0 : h >= sea && neighbours[k].some((n) => heights[n] < sea)) list.push(k); });
  return list;
}

// 站在山頂的平地上，看不看得到出發的地方。看得到的優先，回頭時才認得路
function seesFromTop({ points, heights, sample, tip, peak }, k) {
  if (points[tip].dot(points[k]) < 0.6) return false; // 在星球的另一邊
  const eye = points[tip].clone().multiplyScalar(1 + peak + EYE), goal = points[k].clone().multiplyScalar(1 + heights[k] + EYE / 2), long = apart(eye, goal);
  for (let d = TOP + 1; d < long - 1; d++) {
    const high = A.lerpVectors(eye, goal, d / long).length();
    if (sample(heights, A.divideScalar(high)) > high - 1) return false;
  }
  return true;
}

// ---------- 找路 ----------

const blur = (h, { neighbours }) => h.map((own, k) => neighbours[k].reduce((sum, n) => sum + h[n], own) / (neighbours[k].length + 1));

// 找一條不會自己打架的路：兩段路靠得太近、高低又差很多時，避開那裡重找
function clearPlan(map, soft, starts, how) {
  const avoid = [], first = plan(map, soft, starts, how, avoid);
  for (let route = first, n = 0; route && n < 4; n++) {
    const bad = clash(route);
    if (!bad) return route;
    avoid.push(bad);
    route = plan(map, soft, starts, how, avoid);
  }
  return first; // 都會打架就用最省力的，挖了再看走不走得通
}
function clash({ line, level }) {
  for (let a = 0; a < line.length; a += 4) for (let b = a + 4; b < line.length; b += 4) {
    const gap = apart(line[a], line[b]);
    if (gap < WIDE * 2 + 0.5 && abs(level[a] - level[b]) / CELL > 1 + gap) return line[b];
  }
  return null;
}

// 從山頂往外找最省力的路，太陡的地方要繞。回傳中線上的點和每一點的高度。
// spare 是估計轉彎後還剩幾成的路可以爬升，不夠就改小一點，從更遠的地方出發
function plan(map, soft, starts, how, avoid, spare = 0.85) {
  const { points, neighbours, coarse, heights, sample, sea, base, tip, peak, seen } = map, { care, ease } = how;
  const { links, out } = net, most = how.rise * (1 + base); // 海面越低，離球心越近，同樣的坡實際上越陡
  const effort = ({ from, to, long, half }) => { // 走這一段多費力
    if (sea !== null && (heights[to] < sea || sample(heights, half) < sea)) return Infinity;
    const steep = max(0, abs(soft[to] - soft[from]) / CELL / long / most - ease), busy = avoid.some((p) => apart(half, p) < 3) ? 6 : 1;
    return long * busy * (1 + care * steep * steep) + abs(sample(soft, half) - (soft[from] + soft[to]) / 2) / CELL * 2;
  };
  // 同一個點從不同方向走過來要分開算，才知道轉了多少，所以記的是「走了哪一段」
  const cost = new Float64Array(links.length).fill(Infinity), efforts = new Float64Array(links.length).fill(-1), from = new Int32Array(links.length).fill(-1), gone = new Float64Array(links.length), heap = createHeap(cost);
  const visit = (node, way, sofar, last) => {
    for (const k of out.get(node)) {
      const turn = way ? 1 - way.dot(links[k].way) : 0;
      if (turn > 1.75) continue; // 不能直接回頭
      if (efforts[k] < 0) efforts[k] = effort(links[k]);
      const next = sofar + efforts[k] + TURN * turn * turn / 2;
      if (next < cost[k]) { cost[k] = next; from[k] = last; gone[k] = (gone[last] ?? 0) + links[k].long; heap.push(k); }
    }
  };
  const around = (k) => (coarse.has(k) ? [k] : neighbours[k].filter((n) => coarse.has(n)));
  for (const k of around(tip)) visit(k, null, k === tip ? 0 : effort(link(points, tip, k)), -1);
  const done = new Map(); // 每個點最省力的走法
  for (let k = heap.pop(); k !== undefined; k = heap.pop()) {
    if (!done.has(links[k].to)) done.set(links[k].to, k);
    visit(links[k].to, links[k].way, cost[k], k);
  }
  let best = null;
  for (const foot of starts) for (const node of around(foot)) {
    const state = done.get(node);
    if (state === undefined || (gone[state] - TOP - 0.5) * most * CELL * spare < peak - heights[foot]) continue; // 太近，路不夠長，爬不了這麼高
    const all = (cost[state] + (node === foot ? 0 : effort(link(points, node, foot)))) * (seen.has(foot) ? 1 : 1.5) + (seen.has(foot) ? 0 : 20);
    if (all < (best?.all ?? Infinity)) best = { all, state, foot };
  }
  if (!best) return null;
  const stops = [best.foot];
  let k = best.state;
  for (; from[k] !== -1; k = from[k]) stops.push(links[k].to);
  stops.push(links[k].to, links[k].from, tip);
  let line = stops.filter((s, n) => s !== stops[n - 1]).map((s) => points[s]);
  for (let n = 0; n < 4; n++) line = round(line);

  // 路面高度：盡量貼著原本的地面，但坡度不超過 most，兩頭剛好接上。轉彎的地方比較平
  const high = line.map((p) => sample(soft, p)), end = line.length - 1, rise = [0], steps = [0];
  const heading = (n) => line[min(end, n + 1)].clone().sub(line[max(0, n - 1)]).normalize();
  for (let n = 1; n <= end; n++) {
    const d = apart(line[n], line[n - 1]), bend = heading(n).distanceTo(heading(n - 1)) / d; // 每格轉幾弧度
    const flat = apart(line[n], line[end]) < TOP + 0.5; // 走到山頂的平地就不用再爬
    steps.push(d);
    rise.push(rise[n - 1] + (flat ? 0 : d * most * CELL * (1 - 0.75 * smooth(bend / 0.6))));
  }
  const all = rise[end], foot = heights[best.foot];
  if (peak - foot > all) return spare > 0.5 ? plan(map, soft, starts, how, avoid, spare * 0.8) : null; // 彎太多，爬不上去
  const over = high.slice(), under = high.slice();
  for (let n = 1; n <= end; n++) { const d = rise[n] - rise[n - 1]; over[n] = max(over[n], over[n - 1] - d); under[n] = min(under[n], under[n - 1] + d); }
  for (let n = end - 1; n >= 0; n--) { const d = rise[n + 1] - rise[n]; over[n] = max(over[n], over[n + 1] - d); under[n] = min(under[n], under[n + 1] + d); }
  const level = high.map((_, n) => max(peak - (all - rise[n]), min(foot + rise[n], (over[n] + under[n]) / 2)));
  return { line, level, cost: steps.reduce((sum, d, n) => sum + d * (((level[n] - high[n]) / CELL) ** 2 + 0.5), 0) }; // 挖和填了多少，越深的越不划算
}
// 把轉角修圓，順便把點加密
const round = (line) => [line[0], ...line.slice(1).flatMap((p, n) => [0.25, 0.75].map((t) => line[n].clone().lerp(p, t).normalize())), line.at(-1)];

// ---------- 開路 ----------

function dig({ points, faces, heights, sea }, before, { line, level }) {
  const REACH = WIDE + 3, last = line.length - 1, near = new Float32Array(points.length);
  points.forEach((p, k) => {
    const far = line.map((q) => apart(p, q)), d = near[k] = min(...far);
    if (d >= REACH) return;
    let sum = 0, weight = 0;
    far.forEach((f, n) => { // 附近幾點的平均，離得最近的最算數，轉彎的地方才不會有斷差
      if (f >= REACH) return;
      const w = Math.exp((d * d - f * f) * 1.2);
      sum += w * level[n];
      weight += w;
    });
    const top = far[last] - TOP; // 山頂的平地
    const goal = top < 0 ? level[last] : sum / weight, bank = 1.2 + min(1.8, abs(goal - before[k]) / CELL * 0.3); // 挖得越深，兩旁的坡留得越寬
    const h = before[k] + (goal - before[k]) * (1 - smooth((min(d, top + WIDE) - WIDE) / bank));
    heights[k] = sea !== null && before[k] >= sea ? max(h, sea + 0.002) : h;
  });
  return faces.flatMap((f, n) => ((near[f[0]] + near[f[1]] + near[f[2]]) / 3 < WIDE - 0.4 && (sea === null || f.every((k) => heights[k] >= sea)) ? [n] : []));
}
