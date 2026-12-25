// 步道：產生地形後，如果從低處走不到最高的地方，就沿著山坡開一條緩坡上去。
// 只動步道和兩旁幾格，其他的懸崖和輪廓都不變。高低用「邊長的幾倍」表示，和 terrain.js 一樣。

const WALK = Math.cos(Math.PI / 4);  // 走得上去的坡，和場景檢測的標準一樣是 45 度
const WIDE = 1.5;                    // 步道中線到路邊幾格
const TOP = 1.8;                     // 山頂留多大的平地，幾格
const LOWEST = 0.2;                  // 從多低的地方出發：最高處的幾成以下
const BANK = 0.022;                  // 有水時，岸邊最多比水面高多少（邊長的幾倍）。再高就是懸崖，上不了岸
const PACE = 3;                      // 找路時一步幾格。兩段路之間才會有距離
const TURN = 9;                      // 急轉彎等於多走幾格，路才不會原地繞來繞去

const { abs, ceil, floor, hypot, max, min } = Math;
export const smooth = (t) => { t = min(1, max(0, t)); return t * t * (3 - 2 * t); };

// 找路的方式，一組一組試，走得通就不再往下。rise 是步道的坡度；care 是多在意坡度，越大繞得越遠、挖得越少；
// ease 是坡度到 rise 的幾成就開始繞，越小路越長，又高又陡的山才爬得上去
const slope = (degrees) => Math.tan(degrees * Math.PI / 180);
export const TRIES = [
  [{ rise: slope(30), care: 30, ease: 0.8 }, { rise: slope(30), care: 150, ease: 0.8 }, { rise: slope(33), care: 40, ease: 0.6 }, { rise: slope(33), care: 150, ease: 0.45 }],
  [{ rise: slope(36), care: 40, ease: 0.6 }, { rise: slope(36), care: 150, ease: 0.45 }, { rise: slope(36), care: 400, ease: 0.3 }],
];

// 走一步可以往哪裡：八個方向，加上馬步，路才不會只有直的和斜的
const MOVES = [];
for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) if (max(abs(i), abs(j)) === 1 || abs(i * j) === 2) MOVES.push([i, j, hypot(i, j)]);
// 前一步往 a、下一步往 b，轉了多少：0 是直走，2 是回頭
const turnOf = ([a, b, m], [c, d, n]) => 1 - (a * c + b * d) / (m * n);
const TURNS = MOVES.map((a) => MOVES.map((b) => (turnOf(a, b) > 1.75 ? Infinity : TURN * turnOf(a, b) ** 2 / 2)));

// heights 每邊 side 個頂點，會直接改。sea 是水面高度，沒有水、或整塊都高過水面是 null。
// 有開步道時，回傳路面是哪些格子（每邊 side - 1 格），不用開是 null
export function carveTrail(heights, side, sea) {
  const map = { heights, side, cells: side - 1, sea, base: sea ?? 0 };
  map.tip = heights.reduce((best, h, k) => (h > heights[best] ? k : best), 0);
  map.peak = heights[map.tip];
  const foot = sea ?? heights.reduce((low, h, k) => (isStart(k, heights, side, null) ? min(low, h) : low), Infinity); // 最低的出發點
  map.low = foot + min((map.peak - foot) * LOWEST, sea === null ? Infinity : BANK);
  if (map.peak <= map.base || climbable(map)) return null;
  const starts = findStarts(map);
  if (!starts.length) return null;
  map.seen = new Set(starts.filter((k) => seesFromTop(map, k)));
  const before = heights.slice(), soft = blur(blur(before, side), side);
  for (const group of TRIES) {
    // 挖得少的先試
    for (const route of group.map((how) => clearPlan(map, soft, starts, how)).filter(Boolean).sort((a, b) => a.cost - b.cost)) {
      const path = dig(map, before, route);
      if (climbable(map)) return path;
      heights.set(before);
    }
  }
  return null;
}

// ---------- 走不走得到 ----------

// 一格的兩個三角形，和 terrain.js 畫出來的一樣
const corners = (k, side, odd) => (odd ? [[k, k + side, k + 1], [k + 1, k + side, k + side + 1]] : [[k, k + side, k + side + 1], [k, k + side + 1, k + 1]]);

// 從最高處附近往下走，看到不到得了低處的岸邊或邊緣
function climbable({ heights, side, cells, sea, peak, base, tip, low }) {
  const flat = new Map(), edges = new Map();
  for (let j = 0; j < cells; j++) for (let i = 0; i < cells; i++) corners(j * side + i, side, (i + j) % 2).forEach(([a, b, c], n) => {
    const x = (k) => k % side, z = (k) => floor(k / side), y = (k) => heights[k] * cells;
    const ux = x(b) - x(a), uy = y(b) - y(a), uz = z(b) - z(a), vx = x(c) - x(a), vy = y(c) - y(a), vz = z(c) - z(a);
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, high = (heights[a] + heights[b] + heights[c]) / 3;
    if (ny < WALK * hypot(nx, ny, nz) || (sea !== null && high <= sea)) return;
    const tile = { high, at: j * side + i, next: [], seen: false };
    flat.set((j * cells + i) * 2 + n, tile);
    for (const [p, q] of [[a, b], [b, c], [c, a]]) {
      const edge = min(p, q) * side * side + max(p, q), other = edges.get(edge);
      if (other) { other.next.push(tile); tile.next.push(other); } else edges.set(edge, tile);
    }
  });
  const queue = [];
  for (const t of flat.values()) if (t.high > peak - (peak - base) * 0.1 && far(t.at, tip, side) < cells * 0.08) { t.seen = true; queue.push(t); }
  for (const t of queue) {
    if (t.high < low && isStart(t.at, heights, side, sea)) return true;
    for (const o of t.next) if (!o.seen) { o.seen = true; queue.push(o); }
  }
  return false;
}
const far = (a, b, side) => hypot(a % side - b % side, floor(a / side) - floor(b / side));

// 出發的地方：有水時是水邊，沒有水時是地塊的邊緣
function isStart(k, heights, side, sea) {
  const i = k % side, j = floor(k / side), cells = side - 1;
  if (sea === null) return i < 2 || j < 2 || i > cells - 2 || j > cells - 2;
  for (let b = max(0, j - 1); b <= min(cells, j + 1); b++) for (let a = max(0, i - 1); a <= min(cells, i + 1); a++) if (heights[b * side + a] < sea) return true;
  return false;
}
function findStarts({ heights, side, sea, low }) {
  const list = [];
  heights.forEach((h, k) => { if (h < low && (sea === null || h >= sea) && isStart(k, heights, side, sea)) list.push(k); });
  return list;
}

// 站在山頂的平地上，看不看得到出發的地方。看得到的優先，回頭時才認得路
const EYE = 0.025;
function seesFromTop({ heights, side, tip, peak }, k) {
  const x = tip % side, z = floor(tip / side), dx = k % side - x, dz = floor(k / side) - z, long = hypot(dx, dz), eye = peak + EYE, goal = heights[k] + EYE / 2;
  for (let d = TOP + 1; d < long - 1; d++) if (sample(heights, side, x + dx * d / long, z + dz * d / long) > eye + (goal - eye) * (d - TOP) / (long - TOP)) return false;
  return true;
}

// ---------- 找路 ----------

function blur(h, side) {
  return h.map((_, k) => {
    const i = k % side, j = floor(k / side);
    let sum = 0, count = 0;
    for (let b = max(0, j - 1); b <= min(side - 1, j + 1); b++) for (let a = max(0, i - 1); a <= min(side - 1, i + 1); a++) { sum += h[b * side + a]; count++; }
    return sum / count;
  });
}

// 找一條不會自己打架的路：兩段路靠得太近、高低又差很多時，避開那裡重找
function clearPlan(map, soft, starts, how) {
  const avoid = [], first = plan(map, soft, starts, how, avoid);
  for (let route = first, n = 0; route && n < 4; n++) {
    const bad = clash(route, map.cells);
    if (!bad) return route;
    avoid.push(bad);
    route = plan(map, soft, starts, how, avoid);
  }
  return first; // 都會打架就用最省力的，挖了再看走不走得通
}
function clash({ points, level }, cells) {
  for (let a = 0; a < points.length; a += 4) for (let b = a + 4; b < points.length; b += 4) {
    const apart = hypot(points[a][0] - points[b][0], points[a][1] - points[b][1]);
    if (apart < WIDE * 2 + 0.5 && abs(level[a] - level[b]) * cells > 1 + apart) return points[b];
  }
  return null;
}

// 從山頂往外找最省力的路，太陡的地方要繞。回傳中線上的點和每一點的高度
function plan({ heights, side, cells, sea, tip, peak, seen }, soft, starts, { rise: most, care, ease }, avoid) {
  // 每 PACE 格一個點，山頂剛好是其中一個。同一個點從不同方向走過來要分開算，才知道轉了多少
  const ways = MOVES.length, left = tip % side % PACE, back = floor(tip / side) % PACE, wide = floor((cells - left) / PACE) + 1, deep = floor((cells - back) / PACE) + 1;
  const spot = (n) => [left + n % wide * PACE, back + floor(n / wide) * PACE];
  const effort = (x, z, a, b) => { // 走這一段多費力
    const h = sample(soft, side, x, z), to = sample(soft, side, a, b), half = sample(soft, side, (x + a) / 2, (z + b) / 2), long = hypot(a - x, b - z);
    if (sea !== null && (sample(heights, side, a, b) < sea || sample(heights, side, (x + a) / 2, (z + b) / 2) < sea)) return Infinity;
    const steep = max(0, abs(to - h) * cells / long / most - ease), edge = min(a, b, cells - a, cells - b) < 4 ? 2 : 1; // 不要一直貼著地塊的邊緣走
    const busy = avoid.some(([p, q]) => hypot((x + a) / 2 - p, (z + b) / 2 - q) < PACE) ? 6 : 1;
    return long * edge * busy * (1 + care * steep * steep) + abs(half - (h + to) / 2) * cells * 2;
  };
  const cost = new Float64Array(wide * deep * ways).fill(Infinity), from = new Int32Array(cost.length).fill(-1), heap = createHeap(cost);
  const efforts = new Map(); // 每一段只算一次
  const visit = (node, came, sofar, state) => {
    const [x, z] = spot(node), i = node % wide, j = floor(node / wide);
    MOVES.forEach(([di, dj], way) => {
      const a = i + di, b = j + dj;
      if (a < 0 || b < 0 || a >= wide || b >= deep) return;
      const to = b * wide + a, id = node * ways + way;
      if (!efforts.has(id)) efforts.set(id, effort(x, z, ...spot(to)));
      const next = sofar + efforts.get(id) + (came < 0 ? 0 : TURNS[came][way]), k = to * ways + way;
      if (next < cost[k]) { cost[k] = next; from[k] = state; heap.push(k); }
    });
  };
  visit(floor(floor(tip / side) / PACE) * wide + floor(tip % side / PACE), -1, 0, -1);
  const done = new Map(); // 每個點最省力的走法
  for (let k = heap.pop(); k !== undefined; k = heap.pop()) {
    const node = floor(k / ways);
    if (!done.has(node)) done.set(node, k);
    visit(node, k % ways, cost[k], k);
  }
  let best = null;
  for (const k of starts) {
    const x = k % side, z = floor(k / side), i = floor((x - left) / PACE), j = floor((z - back) / PACE);
    for (const [a, b] of [[i, j], [i + 1, j], [i, j + 1], [i + 1, j + 1]]) {
      const state = a >= 0 && b >= 0 && a < wide && b < deep ? done.get(b * wide + a) : undefined;
      if (state === undefined) continue;
      const [sx, sz] = spot(b * wide + a), all = (cost[state] + (sx === x && sz === z ? 0 : effort(sx, sz, x, z))) * (seen.has(k) ? 1 : 1.5) + (seen.has(k) ? 0 : 20);
      if (all < (best?.all ?? Infinity)) best = { all, state, foot: k };
    }
  }
  if (!best) return null;
  let points = [[best.foot % side, floor(best.foot / side)]];
  for (let k = best.state; k !== -1; k = from[k]) points.push(spot(floor(k / ways)));
  points.push([tip % side, floor(tip / side)]);
  points = points.filter(([x, z], n) => !n || x !== points[n - 1][0] || z !== points[n - 1][1]);
  for (let n = 0; n < 4; n++) points = round(points);

  // 路面高度：盡量貼著原本的地面，但坡度不超過 RISE，兩頭剛好接上。轉彎的地方比較平
  const high = points.map(([x, z]) => sample(soft, side, x, z)), [tx, tz] = points.at(-1), rise = [0];
  const heading = (n) => { const [a, b] = points[max(0, n - 1)], [c, d] = points[min(points.length - 1, n + 1)]; return Math.atan2(d - b, c - a); };
  let long = 0;
  for (let n = 1; n < points.length; n++) {
    const d = hypot(points[n][0] - points[n - 1][0], points[n][1] - points[n - 1][1]), bend = abs(Math.sin((heading(n) - heading(n - 1)) / 2)) * 2 / d; // 每格轉幾弧度
    const flat = hypot(points[n][0] - tx, points[n][1] - tz) < TOP + 0.5; // 走到山頂的平地就不用再爬
    long += d;
    rise.push(rise[n - 1] + (flat ? 0 : d * most / cells * (1 - 0.75 * smooth(bend / 0.6))));
  }
  const all = rise.at(-1), foot = heights[best.foot];
  if (peak - foot > all) return null; // 太短，爬不了這麼高
  const over = high.slice(), under = high.slice();
  for (let n = 1; n < high.length; n++) { const d = rise[n] - rise[n - 1]; over[n] = max(over[n], over[n - 1] - d); under[n] = min(under[n], under[n - 1] + d); }
  for (let n = high.length - 2; n >= 0; n--) { const d = rise[n + 1] - rise[n]; over[n] = max(over[n], over[n + 1] - d); under[n] = min(under[n], under[n + 1] + d); }
  const level = high.map((_, n) => max(peak - (all - rise[n]), min(foot + rise[n], (over[n] + under[n]) / 2)));
  const moved = level.reduce((sum, h, n) => sum + (n ? hypot(points[n][0] - points[n - 1][0], points[n][1] - points[n - 1][1]) * ((h - high[n]) * cells) ** 2 : 0), 0); // 挖和填了多少，越深的越不划算
  return { points, level, cost: moved + long * 0.5 };
}
const sample = (h, side, x, z) => {
  const i = min(floor(x), side - 2), j = min(floor(z), side - 2), u = x - i, v = z - j, k = j * side + i;
  return (h[k] * (1 - u) + h[k + 1] * u) * (1 - v) + (h[k + side] * (1 - u) + h[k + side + 1] * u) * v;
};
// 把轉角修圓，順便把點加密
const round = (points) => [points[0], ...points.slice(1).flatMap(([x, z], n) => {
  const [a, b] = points[n];
  return [[a * 0.75 + x * 0.25, b * 0.75 + z * 0.25], [a * 0.25 + x * 0.75, b * 0.25 + z * 0.75]];
}), points.at(-1)];

export function createHeap(cost) {
  const list = [], key = [];
  return {
    push(k) {
      let n = list.length;
      const c = cost[k];
      for (; n; ) { const up = (n - 1) >> 1; if (key[up] <= c) break; list[n] = list[up]; key[n] = key[up]; n = up; }
      list[n] = k; key[n] = c;
    },
    pop() {
      while (list.length) {
        const k = list[0], c = key[0], last = list.pop(), lastKey = key.pop();
        if (list.length) {
          let n = 0;
          for (;;) {
            let down = n * 2 + 1;
            if (down >= list.length) break;
            if (down + 1 < list.length && key[down + 1] < key[down]) down++;
            if (key[down] >= lastKey) break;
            list[n] = list[down]; key[n] = key[down]; n = down;
          }
          list[n] = last; key[n] = lastKey;
        }
        if (c === cost[k]) return k; // 舊的、已經被更好的路取代的就跳過
      }
    },
  };
}

// ---------- 開路 ----------

function dig({ heights, side, cells, sea }, before, { points, level }) {
  const REACH = WIDE + 3, near = new Float32Array(side * side).fill(REACH), sum = new Float32Array(side * side), weight = new Float32Array(side * side);
  const each = (use) => points.forEach(([x, z], n) => {
    for (let j = max(0, ceil(z - REACH)); j <= min(cells, z + REACH); j++) for (let i = max(0, ceil(x - REACH)); i <= min(cells, x + REACH); i++) use(j * side + i, hypot(i - x, j - z), n);
  });
  const last = points.length - 1, [tx, tz] = points[last];
  each((k, d) => { near[k] = min(near[k], d); });
  each((k, d, n) => { // 附近幾點的平均，離得最近的最算數，轉彎的地方才不會有斷差
    const w = Math.exp((near[k] * near[k] - d * d) * 1.2);
    sum[k] += w * level[n]; weight[k] += w;
  });
  const path = new Uint8Array(cells * cells);
  for (let k = 0; k < heights.length; k++) {
    if (!weight[k]) continue;
    const top = hypot(k % side - tx, floor(k / side) - tz) - TOP; // 山頂的平地
    const d = min(near[k], top + WIDE), goal = top < 0 ? level[last] : sum[k] / weight[k];
    const bank = 1.2 + min(1.8, abs(goal - before[k]) * cells * 0.3); // 挖得越深，兩旁的坡留得越寬
    const h = before[k] + (goal - before[k]) * (1 - smooth((d - WIDE) / bank));
    heights[k] = sea !== null && before[k] >= sea ? max(h, sea + 0.002) : h;
  }
  for (let j = 0; j < cells; j++) for (let i = 0; i < cells; i++) {
    const k = j * side + i, d = (near[k] + near[k + 1] + near[k + side] + near[k + side + 1]) / 4;
    if (d < WIDE - 0.4 && (sea === null || heights[k] >= sea)) path[j * cells + i] = 1;
  }
  return path;
}
