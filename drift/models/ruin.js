// 插在水裡的層疊廢墟城：高低平台、斷橋、鷹架、破布、藤蔓，混著發光的外星刻紋
import * as THREE from "three";
import { Build, PALETTE as P, TAU, roughen } from "./kit.js";
import { rod, sheet } from "./alive.js";

const FLOOR = -16; // 水面下的長度，再深就看不清楚了

function kit(random) {
  const b = new Build();
  const blocks = [];
  const range = (lo, hi) => lo + (hi - lo) * random();
  const pick = (list) => list[Math.floor(random() * list.length)];
  const place = (x, y, z, turn = 0, tilt = 0) =>
    new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(tilt, turn, tilt * 0.6)).setPosition(x, y, z);
  const box = (at, scale, color, options = {}) => b.add(new THREE.BoxGeometry(), color, { at, scale, ...options });

  function block(x, z, r, matrix) {
    const p = new THREE.Vector3(x, 0, z).applyMatrix4(matrix);
    blocks.push({ x: p.x, z: p.z, r });
  }

  // 外星刻紋，貼在朝 +z 的牆面上：缺口圓環、中心的菱形、繞行的小點，下面一列長短不一的字
  function glyph(x, y, z, size, matrix) {
    const glow = { matrix, glow: true };
    const start = random() * TAU;
    b.add(new THREE.TorusGeometry(size, size * 0.09, 4, 12, 4.4), P.coralCyan, { at: [x, y, z], turn: [0, 0, start], ...glow });
    b.add(new THREE.TorusGeometry(size * 0.62, size * 0.06, 4, 8, 3), P.coralCyan, { at: [x, y, z], turn: [0, 0, start + 2.6], ...glow });
    b.add(new THREE.OctahedronGeometry(size * 0.3), P.alien, { at: [x, y, z], scale: [1, 1.5, 0.4], ...glow });
    for (const a of [4.9, 5.35, 5.8]) {
      const r = size * 0.13;
      b.add(new THREE.OctahedronGeometry(r), P.alien, { at: [x + Math.cos(start + a) * size, y + Math.sin(start + a) * size, z], ...glow });
    }
    for (let i = -2; i <= 2; i++) {
      const h = size * range(0.3, 0.85);
      box([x + i * size * 0.4, y - size * 1.4 - h / 2, z], [size * 0.13, h, 0.2], P.coralCyan, glow);
      if (i % 2) box([x + i * size * 0.4, y - size * 1.4 - h, z], [size * 0.34, size * 0.12, 0.2], P.coralCyan, glow);
    }
  }

  function vine(x, y, z, length, matrix) {
    rod(b, [x, y, z], [x, y - length, z], 0.09, P.leafDark, { sides: 3, matrix });
    const n = Math.ceil(length / 1.1);
    for (let i = 0; i < n; i++) {
      const s = 0.55 + 0.5 * (1 - i / n);
      b.add(new THREE.OctahedronGeometry(), P.leafDark, {
        at: [x + (i % 2 ? 0.4 : -0.4) * s, y - (i + 0.3) * (length / n), z + 0.1], turn: [0.3, 0, i % 2 ? 0.7 : -0.7],
        scale: [0.5 * s, 0.95 * s, 0.28], top: pick([P.leaf, P.leafLight, P.grass]), matrix });
    }
  }

  function bush(x, y, z, size, matrix) {
    for (let i = 0; i < 3; i++) {
      const s = size * range(0.55, 1);
      b.add(new THREE.IcosahedronGeometry(), P.leafDark, {
        at: [x + Math.sin(i * 2.1) * size * 0.6, y + s * 0.35, z + Math.cos(i * 2.1) * size * 0.6],
        turn: [0, random() * TAU, 0], scale: [s, s * 0.8, s], top: pick([P.leaf, P.grass, P.leafLight]), matrix });
    }
  }

  function tree(x, y, z, height, matrix) {
    const bend = range(-0.2, 0.2) * height;
    rod(b, [x, y, z], [x + bend, y + height, z], height * 0.07, P.woodDark, { end: height * 0.045, matrix });
    for (let i = 0; i < 8; i++) {
      const length = height * range(0.5, 0.68);
      const leaf = sheet(2, 4, (u, v) => {
        const w = height * 0.11 * Math.sin(Math.PI * Math.min(v * 0.85 + 0.15, 1));
        return [(u - 0.5) * 2 * w, height * (0.3 * v - 0.55 * v * v) - Math.abs(u - 0.5) * w, v * length];
      });
      b.add(leaf, P.leafDark, { at: [x + bend, y + height, z], turn: [0, (i / 8) * TAU, 0], top: i % 2 ? P.leaf : P.leafLight, matrix });
    }
  }

  // 掛在橫桿下、下襬破掉的布
  function cloth(x, y, z, width, height, color, matrix) {
    const phase = random() * TAU;
    b.add(sheet(6, 5, (u, v) => [
      (u - 0.5) * width * (1 - 0.12 * v),
      -v * height * (1 - 0.3 * Math.abs(Math.sin(u * 9 + phase)) * v),
      Math.sin(u * 7 + phase + v) * 0.35 * (0.3 + v),
    ]), color, { at: [x, y, z], top: color === P.cloth ? P.rope : color, matrix });
    rod(b, [x - width * 0.58, y, z], [x + width * 0.58, y, z], 0.16, P.woodDark, { matrix });
    box([x, y - height * 0.22, z + 0.42], [width * 0.86, height * 0.07, 0.1], color === P.cloth ? P.red : P.cloth, { matrix });
  }

  function lantern(x, y, z, matrix) {
    b.add(new THREE.CylinderGeometry(0.42, 0.36, 0.95, 6), P.lantern, { at: [x, y, z], top: P.cloth, glow: true, matrix });
    b.add(new THREE.ConeGeometry(0.62, 0.5, 6), P.rust, { at: [x, y + 0.7, z], matrix });
  }

  // 竹子鷹架：靠在 z = 0 的牆前，往 +z 伸出
  function scaffold(x, z, width, height, matrix) {
    const deep = 3.4;
    const floors = Math.max(1, Math.round(height / 5.5));
    const step = height / floors;
    for (const s of [-1, 1]) block(x + s * width * 0.25, z + 1.6, width * 0.25 + 1.6, matrix);
    for (const s of [-1, 1]) {
      for (const d of [0.3, deep]) {
        rod(b, [x + (s * width) / 2, -6, z + d], [x + (s * width) / 2 * 0.94, height + range(0.8, 2.6), z + d], 0.24, P.woodDark,
          { end: 0.17, top: P.bamboo, matrix });
      }
    }
    for (let i = 1; i <= floors; i++) {
      const y = i * step;
      for (const d of [0.3, deep]) rod(b, [x - width * 0.62, y - 0.3, z + d], [x + width * 0.62, y - 0.3, z + d], 0.16, P.bamboo, { matrix });
      const planks = 4;
      for (let k = 0; k < planks; k++) {
        if (random() < 0.12) continue; // 少一塊木板
        box([x + range(-0.4, 0.4), y, z + 0.6 + k * 0.85], [width * range(1, 1.2), 0.24, 0.76], pick([P.wood, P.woodLight]),
          { turn: [0, range(-0.03, 0.03), 0], matrix });
      }
      const s = i % 2 ? 1 : -1;
      rod(b, [x - (s * width) / 2, y - step, z + deep], [x + (s * width) / 2, y - 0.3, z + deep], 0.13, P.bamboo, { matrix });
      rod(b, [x - width / 2, y + 1.5, z + deep], [x + width / 2, y + 1.3, z + deep], 0.08, P.rope, { sides: 4, matrix });
    }
    // 梯子
    const lx = x + width * 0.3;
    for (const s of [-0.5, 0.5]) rod(b, [lx + s, -1, z + deep + 0.5], [lx + s, step + 1, z + deep + 0.1], 0.1, P.wood, { sides: 4, matrix });
    for (let y = 0.4; y < step; y += 0.95) box([lx, y, z + deep + 0.4], [1.1, 0.14, 0.16], P.woodLight, { matrix });
  }

  // 平台上的小屋，門朝 +z
  function hut(x, y, z, size, matrix) {
    const h = size * 0.75;
    box([x, y + h / 2, z], [size, h, size * 0.8], P.wood, { top: P.woodLight, matrix });
    for (const s of [-1, 1]) {
      box([x + s * size * 0.5, y + h / 2, z + size * 0.4], [size * 0.09, h, size * 0.09], P.woodDark, { matrix });
      for (let i = 0; i < 3; i++) {
        const d = (i + 0.5) / 3;
        box([x + s * size * 0.68 * d, y + h + size * 0.45 * (1 - d) + 0.1 * (3 - i), z], [size * 0.3, 0.22, size * 1.12],
          i % 2 ? P.leaf : P.leafDark, { turn: [0, 0, -s * 0.6], top: i % 2 ? P.leafLight : P.leaf, matrix });
      }
    }
    box([x - size * 0.15, y + h * 0.36, z + size * 0.41], [size * 0.28, h * 0.72, 0.12], P.woodDark, { matrix });
    box([x + size * 0.27, y + h * 0.55, z + size * 0.41], [size * 0.2, h * 0.28, 0.12], P.lantern, { glow: true, matrix });
  }

  // 一層層往上收的石塔。回傳每層平台的高度與大小
  function tower(x, z, width, depth, height, { turn = random() * TAU, green = 1, matrix = place(x, 0, z, turn, range(-0.025, 0.025)) } = {}) {
    const levels = Math.max(1, Math.round(height / 13));
    const tiers = [];
    let w = width, d = depth, y = FLOOR, cx = 0, cz = 0;
    const steps = Array.from({ length: levels }, () => range(0.6, 1.4)); // 每層高度不同
    const total = steps.reduce((sum, n) => sum + n, 0);
    let climbed = 0;
    for (let i = 0; i < levels; i++) {
      climbed += steps[i] / total;
      const top = height * climbed;
      const h = top - y;
      const body = roughen(new THREE.BoxGeometry(1, 1, 1, 2, 2, 2), 0.018, random() * 90);
      b.add(body, P.rockDark, { at: [cx, y + h / 2, cz], scale: [w, h, d], top: i % 2 ? P.sand : P.rock, matrix });
      box([cx, top - 0.5, cz], [w * 1.09, 1.1, d * 1.09], P.rock, { top: P.sand, matrix }); // 平台邊
      box([cx, top - 1.5, cz], [w * 1.04, 0.6, d * 1.04], P.rockDark, { matrix });
      const low = Math.max(y, 0);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) { // 牆角的石柱
        box([cx + (sx * w) / 2, (y + top) / 2 - 0.5, cz + (sz * d) / 2], [w * 0.13, h, w * 0.13], P.rockDark, { top: P.rock, matrix });
      }
      // 四面牆：窗洞、突出的磚、刻紋、藤蔓。先轉到那一面再放
      for (let side = 0; side < 4; side++) {
        const [span, out] = side % 2 ? [d, w / 2] : [w, d / 2];
        const face = matrix.clone().multiply(place(cx, 0, cz, (side * Math.PI) / 2));
        const tall = top - low;
        const carved = side === i % 4 && tall > 7;
        if (carved) {
          glyph(0, low + tall * 0.66, out + 0.12, Math.min(span * 0.17, tall * 0.16), face);
        } else {
          const windows = Math.max(1, Math.floor(span / 6));
          for (let k = 0; k < windows; k++) {
            if (random() < 0.3) continue;
            const u = ((k + 0.5) / windows - 0.5) * span * 0.8;
            const v = low + tall * 0.52;
            const s = Math.min(span / windows, 7) * 0.24;
            box([u, v, out + 0.05], [s * 1.7, s * 2.9, 0.3], P.sand, { matrix: face });
            const lit = random() < 0.22;
            box([u, v - s * 0.1, out + 0.12], [s * 1.1, s * 2.3, 0.3], lit ? P.lantern : P.woodDark, { glow: lit, matrix: face });
          }
        }
        for (let k = 0; k < 4; k++) { // 避開刻紋和窗洞
          const u = carved ? range(0.32, 0.44) * (k % 2 ? 1 : -1) : range(-0.42, 0.42);
          box([u * span, low + (k < 2 ? range(0.05, 0.2) : range(0.76, 0.84)) * tall, out + 0.05], [range(1.2, 2.6), range(0.6, 1.1), 0.5],
            pick([P.rock, P.sand, P.rockDark]), { matrix: face });
        }
        if (random() < 0.55 * green) {
          const u = range(-0.4, 0.4) * span;
          for (let k = 0; k < 3; k++) vine(u + k * 1.1, top, out + w * 0.05 + 0.15, range(0.3, 0.8) * Math.min(tall, 10), face);
        }
        if (random() < 0.4 * green) bush(range(-0.35, 0.35) * span, top, out - 0.6, range(1, 1.9), face);
      }
      tiers.push({ x: cx, y: top, z: cz, w, d });
      y = top - 0.5;
      const shrink = range(0.62, 0.86);
      // 往一邊靠，另一邊就留出可以站人的平台
      cx += range(0.25, 0.5) * (random() < 0.5 ? -1 : 1) * w * (1 - shrink);
      cz += range(0.25, 0.5) * (random() < 0.5 ? -1 : 1) * d * (1 - shrink);
      w *= shrink;
      d *= shrink;
    }
    // 方形的塔用中間一個、四角各一個圓貼合，只用一個大圓會有隱形的牆
    block(0, 0, Math.min(width, depth) * 0.565 + 0.8, matrix);
    const corner = Math.max(width, depth) * 0.233 + 0.7;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) block(sx * width * 0.4, sz * depth * 0.4, corner, matrix);
    return { matrix, tiers, top: tiers[tiers.length - 1] };
  }

  // 塔頂：缺角的矮牆，上面放樹、小屋、旗子或水晶
  function crown({ matrix, top: { x, y, z, w, d } }, kind) {
    for (let side = 0; side < 4; side++) {
      const [span, out] = side % 2 ? [d, w / 2] : [w, d / 2];
      const face = matrix.clone().multiply(place(x, 0, z, (side * Math.PI) / 2));
      const n = Math.max(3, Math.round(span / 2.4));
      for (let k = 0; k < n; k++) {
        if (random() < 0.35) continue;
        const h = range(0.8, 2.6);
        box([((k + 0.5) / n - 0.5) * span, y + h / 2, out - 0.3], [(span / n) * 0.86, h, 1], P.rock, { top: P.sand, matrix: face });
      }
    }
    if (kind === "tree") {
      tree(x, y, z, range(7, 11), matrix);
      bush(x + w * 0.25, y, z - d * 0.2, 1.7, matrix);
    } else if (kind === "hut") {
      hut(x, y, z, Math.min(w, d) * 0.72, matrix);
    } else if (kind === "flag") {
      rod(b, [x, y, z], [x, y + 13, z], 0.3, P.woodDark, { end: 0.16, top: P.woodLight, matrix });
      cloth(x + 2.9, y + 12.4, z, 5, 7.5, pick([P.red, P.blue]), matrix);
    } else { // 浮在石座上的外星水晶
      box([x, y + 1, z], [w * 0.4, 2, d * 0.4], P.rockDark, { top: P.metal, matrix });
      b.add(new THREE.OctahedronGeometry(1), P.alien, { at: [x, y + 7.5, z], scale: [1.7, 4, 1.7], top: P.cloth, glow: true, matrix });
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * TAU + 0.4;
        box([x + Math.sin(a) * 3.2, y + 5, z + Math.cos(a) * 3.2], [0.8, 8, 0.8], P.metal, { turn: [Math.cos(a) * 0.24, 0, -Math.sin(a) * 0.24], matrix });
      }
    }
  }

  // 兩座塔之間的吊橋；broken 時中段斷掉，兩頭垂下來
  function ropeBridge(a, c, broken) {
    const from = new THREE.Vector3(...a), to = new THREE.Vector3(...c);
    const flat = Math.hypot(to.x - from.x, to.z - from.z);
    const turn = Math.atan2(-(to.z - from.z), to.x - from.x);
    const nx = Math.sin(turn), nz = Math.cos(turn);
    const at = (u) => {
      const p = from.clone().lerp(to, u);
      p.y -= broken ? 0 : Math.sin(u * Math.PI) * flat * 0.1;
      if (broken) {
        const k = u < 0.5 ? u : 1 - u; // 離最近的塔多遠
        const end = u < 0.5 ? from : to;
        p.set(...end.clone().lerp(u < 0.5 ? to : from, k * 0.75).toArray());
        p.y = end.y - (k * flat) ** 2 * 0.045;
      }
      return p;
    };
    const n = Math.round(flat / 1.25);
    let last = null;
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      const p = at(u);
      if (broken && Math.abs(u - 0.5) < 0.17) { last = null; continue; }
      if (random() > 0.08) {
        const q = at(Math.min(u + 0.01, 1)), o = at(Math.max(u - 0.01, 0));
        box([p.x, p.y, p.z], [0.95, 0.22, 3], pick([P.wood, P.woodLight, P.wood]),
          { turn: [0, turn, Math.atan2(q.y - o.y, Math.hypot(q.x - o.x, q.z - o.z))] });
      }
      if (i % 3 === 0) {
        for (const s of [-1.4, 1.4]) {
          const side = [p.x + nx * s, p.y, p.z + nz * s];
          rod(b, side, [side[0], side[1] + 1.7, side[2]], 0.1, P.woodDark, { sides: 4 });
          if (last) rod(b, [last.x + nx * s, last.y + 1.6, last.z + nz * s], [side[0], side[1] + 1.6, side[2]], 0.09, P.rope, { sides: 3 });
        }
        last = p;
      }
    }
  }

  // 塔腳邊半沉的石塊
  function rubble(x, z, away, count) {
    for (let i = 0; i < count; i++) {
      const a = random() * TAU, s = range(1.4, 3);
      const g = roughen(new THREE.BoxGeometry(), 0.12, random() * 90);
      const px = x + Math.sin(a) * away, pz = z + Math.cos(a) * away;
      b.add(g, P.rockDark, { at: [px, range(-0.6, 0.5), pz], turn: [random(), random() * 3, random()], scale: [s * 1.4, s, s], top: P.sand });
      blocks.push({ x: px, z: pz, r: s * 1.3 });
    }
  }

  return { b, blocks, range, pick, place, box, glyph, vine, bush, tree, cloth, lantern, scaffold, hut, tower, crown, ropeBridge, rubble };
}

const world = (t, tier, [x, z] = [0, 0]) => new THREE.Vector3(tier.x + x, tier.y, tier.z + z).applyMatrix4(t.matrix).toArray();

// 一座高塔，周圍一圈矮塔用吊橋連起來
function city(k, random) {
  const { range, place } = k;
  const main = k.tower(0, 0, range(24, 29), range(23, 27), range(58, 88));
  k.crown(main, "crystal");
  const wide = main.tiers[0].w;
  for (let i = 0; i < 3; i++) { // 緊貼主塔的附屬建築，打破一層層的規則輪廓
    const a = (i / 3) * TAU + range(-0.4, 0.4);
    const wing = k.tower(Math.cos(a) * wide * 0.56, Math.sin(a) * wide * 0.56, range(9, 13), range(9, 13), range(11, 44), { turn: range(-0.3, 0.3) });
    k.crown(wing, i === 1 ? "tree" : "hut");
  }
  k.scaffold(-wide * 0.1, main.tiers[0].d / 2, wide * 0.45, main.tiers[0].y, main.matrix);
  if (main.tiers[2]) {
    const t = main.tiers[2];
    k.cloth(t.x, t.y - 1.2, t.z + t.d * 0.56, t.w * 0.62, 10, P.red, main.matrix);
  }
  const count = 5 + Math.floor(random() * 2);
  const crowns = ["hut", "tree", "flag", "tree", "hut", "crystal"];
  const kinds = [];
  for (let i = 0; i < count; i++) {
    const a = ((i + range(-0.13, 0.13)) / count) * TAU;
    const away = range(33, 47);
    const x = Math.cos(a) * away, z = Math.sin(a) * away;
    const height = i % 2 ? range(9, 16) : range(24, 42);
    const t = k.tower(x, z, range(11, 16), range(11, 15), height, { turn: Math.PI / 2 - a + range(-0.3, 0.3) });
    k.crown(t, crowns[i]);
    kinds.push(t);
    // 找主塔上高度最接近的平台接過去
    const tier = main.tiers.reduce((m, n) => (Math.abs(n.y - height) < Math.abs(m.y - height) ? n : m));
    const [mx, , mz] = world(main, tier);
    const toward = Math.atan2(z - mz, x - mx);
    const edge = Math.min(tier.w, tier.d) * 0.52;
    const near = Math.min(t.top.w, t.top.d) * 0.52;
    k.ropeBridge([mx + Math.cos(toward) * edge, tier.y, mz + Math.sin(toward) * edge],
      [x - Math.cos(toward) * near, t.top.y, z - Math.sin(toward) * near], i % 3 === 1);
    if (i % 2 === 0) k.lantern(t.top.w * 0.4, t.top.y + 1.2, t.top.d * 0.4, t.matrix);
  }
  const s = kinds[2];
  k.scaffold(0, s.tiers[0].d / 2, s.tiers[0].w * 0.6, s.tiers[0].y * 0.9, s.matrix);
  k.rubble(0, 0, wide * 0.78, 6);
}

// 斷掉的高架橋：木筏可以從橋拱下穿過去
function viaduct(k, random) {
  const { b, box, range, place } = k;
  const spans = 4;
  const span = range(29, 33);
  const deck = range(27, 33);
  const missing = 1 + Math.floor(random() * 2);
  const start = (-spans * span) / 2;
  const half = 4; // 橋墩寬度的一半。橋拱要留給木筏（直徑約 11）通過
  for (let i = 0; i <= spans; i++) {
    const x = start + i * span;
    const end = i === 0 || i === spans;
    if (end) {
      const t = k.tower(x, 0, range(17, 20), range(17, 20), i ? range(38, 48) : range(62, 78), { turn: 0 });
      k.crown(t, i ? "hut" : "crystal");
      k.scaffold(0, t.tiers[0].d / 2, t.tiers[0].w * 0.5, t.tiers[0].y, t.matrix);
      const top = t.tiers[t.tiers.length - 2];
      k.cloth(top.x, top.y - 1.4, top.z + top.d * 0.56, top.w * 0.5, 9, i ? P.blue : P.red, t.matrix);
      continue;
    }
    const m = place(x, 0, 0);
    b.add(roughen(new THREE.BoxGeometry(1, 1, 1, 2, 5, 2), 0.02, i), P.rockDark,
      { at: [0, (deck + FLOOR) / 2, 0], scale: [half * 2, deck - FLOOR, 11], top: P.rock, matrix: m });
    for (const s of [-1, 1]) {
      b.add(new THREE.CylinderGeometry(half * 0.55, half * 0.8, deck - FLOOR - 8.5, 6), P.rockDark,
        { at: [0, (deck - 8.5 + FLOOR) / 2, s * 5.5], top: P.sand, matrix: m });
      const face = m.clone().multiply(place(0, 0, 0, s > 0 ? 0 : Math.PI));
      k.glyph(0, deck - 3.6, 5.8, 1.3, face);
      for (let j = 0; j < 3; j++) k.vine(range(-3.6, 3.6), deck - 0.2, 7.5, range(5, 13), face);
    }
    k.blocks.push({ x, z: 0, r: 5.8 }, { x, z: 5, r: 5 }, { x, z: -5, r: 5 });
  }
  const R = span / 2 - half + 0.4;
  for (let i = 0; i < spans; i++) {
    const cx = start + (i + 0.5) * span;
    const broken = i === missing;
    for (const s of [-1, 1]) {
      // 半個橋拱；斷掉的那一跨只剩兩側短短一截
      const reach = broken ? range(0.35, 0.5) : 1;
      const shape = new THREE.Shape();
      const stop = Math.PI - (Math.PI / 2) * reach;
      const spring = deck - R - 2.5;
      shape.moveTo(-span / 2, spring - 1);
      shape.lineTo(-R, spring - 1);
      for (let j = 0; j <= 7; j++) {
        const a = Math.PI + ((stop - Math.PI) * j) / 7;
        shape.lineTo(Math.cos(a) * R, spring + Math.sin(a) * R);
      }
      const tip = Math.cos(stop) * R;
      if (broken) { shape.lineTo(tip + 1.6, deck - 3); shape.lineTo(tip - 0.6, deck - 1.4); }
      shape.lineTo(tip + (broken ? 1 : 0), deck);
      shape.lineTo(-span / 2, deck);
      const g = new THREE.ExtrudeGeometry(shape, { depth: 11, bevelEnabled: false }).translate(0, 0, -5.5);
      const m = place(cx, 0, 0, s > 0 ? Math.PI : 0);
      b.add(g, P.rockDark, { top: P.sand, matrix: m });
      const stones = broken ? 4 : 7;
      for (let j = 0; j < stones; j++) { // 拱石
        const a = Math.PI + ((stop - Math.PI) * (j + 0.5)) / stones;
        box([Math.cos(a) * (R + 0.7), spring + Math.sin(a) * (R + 0.7), 0], [1.7, 1.9, 11.9], j % 2 ? P.sand : P.rock, { turn: [0, 0, a], matrix: m });
      }
      const length = span / 2 + tip;
      box([-span / 2 + length / 2, deck + 0.4, 0], [length, 0.8, 13], P.rock, { top: P.sand, matrix: m });
      for (const side of [-1, 1]) for (let j = 0; j < 5; j++) { // 橋欄
        const x = -span / 2 + ((j + 0.5) / 5) * length;
        if (random() < 0.25) continue;
        box([x, deck + 1.7, side * 5.9], [(length / 5) * 0.8, range(1.2, 2.6), 0.9], P.rock, { top: P.sand, matrix: m });
      }
      if (random() < 0.7) k.bush(-span / 2 + range(0.2, 0.7) * length, deck + 0.8, range(-4, 4), range(1.3, 2.2), m);
      if (random() < 0.6) k.vine(-span / 2 + length * 0.8, deck, 6.7, range(4, 9), m);
    }
    if (broken) {
      k.ropeBridge([cx - span * 0.3, deck + 0.6, 0], [cx + span * 0.3, deck + 0.6, 0], false); // 後來的人搭的
      k.rubble(cx, 0, 4.5, 3);
    } else if (i % 2) {
      k.tree(cx, deck + 0.8, 1.5, range(8, 11));
    } else {
      k.hut(cx, deck + 0.8, 0, 7);
      k.lantern(cx + 5, deck + 3, 5.4);
    }
  }
}

// 半沉的外星巨環，兩側的石塔是後來依著它蓋的
function ring(k, random) {
  const { b, range, place, box } = k;
  const R = range(35, 43);
  const cy = R * 0.5;
  const from = -0.9, to = Math.PI + 0.9; // 兩端都插進水裡
  const gap = range(0.75, 1.15); // 缺口的位置
  const wide = range(0.35, 0.5);
  const n = 40;
  for (let i = 0; i < n; i++) {
    const a = from + ((to - from) * (i + 0.5)) / n;
    const away = Math.abs(a - gap);
    if (away < wide / 2) continue;
    const slip = away < wide ? range(-1.4, 1.4) : (i % 2) * 0.7; // 缺口旁的石塊鬆動了
    const step = (R * (to - from)) / n;
    const m = place(Math.cos(a) * (R + slip), cy + Math.sin(a) * (R + slip), 0).multiply(new THREE.Matrix4().makeRotationZ(a));
    box([0, 0, 0], [8, step * 1.13, 9 + (i % 3) * 0.7], i % 2 ? P.rockDark : P.metal, { top: i % 2 ? P.rock : P.metal, matrix: m });
    box([4.1, 0, 0], [1.1, step * 0.9, 6], P.rock, { top: P.sand, matrix: m });
    box([-4.05, 0, 0], [0.3, step * 1.02, 1], P.alien, { glow: true, matrix: m }); // 內圈的光
    if (i % 3 === 0) {
      for (const s of [-1, 1]) {
        box([0, 0, s * 5.2], [4.4, 0.45, 0.4], P.alien, { glow: true, matrix: m });
        box([1.4, step * 0.22, s * 5.2], [0.45, step * 0.5, 0.4], P.alien, { glow: true, matrix: m });
        b.add(new THREE.OctahedronGeometry(0.75), P.alien, { at: [-1.4, step * 0.26, s * 5.2], scale: [1, 1, 0.4], glow: true, matrix: m });
      }
    }
    if (a > 0.3 && a < 2.9 && random() < 0.34) {
      for (const s of [-1, 1]) k.vine(Math.cos(a) * (R - 2), cy + Math.sin(a) * (R - 3), s * 5.6, range(4, 12));
    }
    if (a > 1.2 && a < 2.4 && random() < 0.4) {
      k.bush(Math.cos(a) * (R + 4.4), cy + Math.sin(a) * (R + 4.4), range(-2, 2), range(1.4, 2.4));
    }
  }
  for (let i = 0; i < 5; i++) { // 缺口裡懸著的碎塊
    const a = gap + (i / 4 - 0.5) * wide * 0.8;
    const away = R + range(-3, 6);
    b.add(new THREE.OctahedronGeometry(range(1, 2.1)), P.rockDark, { at: [Math.cos(a) * away, cy + Math.sin(a) * away, range(-3, 3)], turn: [i, i * 2, 0], top: P.metal });
  }
  const foot = Math.sqrt(R * R - cy * cy);
  const towers = [];
  for (const s of [-1, 1]) {
    const big = k.tower(s * (foot + 3), 0, range(20, 23), range(20, 23), range(13, 18), { turn: 0 });
    k.scaffold(0, big.tiers[0].d / 2, big.tiers[0].w * 0.5, big.tiers[0].y, big.matrix);
    const small = k.tower(s * (foot + range(17, 22)), range(9, 14) * -s, 13, 12, range(9, 15), { turn: s * 0.3 });
    const out = k.tower(s * (foot + range(2, 8)), 27 * s, 12, 12, range(26, 36), { turn: range(-0.4, 0.4) });
    k.crown(small, s > 0 ? "hut" : "tree");
    k.crown(out, s > 0 ? "flag" : "hut");
    k.cloth(out.top.x, out.top.y - 1.5, out.top.z + out.top.d * 0.57, out.top.w * 0.7, 8, s > 0 ? P.blue : P.red, out.matrix);
    k.lantern(big.tiers[0].w * 0.46, big.tiers[0].y + 1.2, big.tiers[0].d * 0.46, big.matrix);
    towers.push(big);
    const tier = big.tiers[big.tiers.length - 1];
    k.ropeBridge([s * (foot + 3), tier.y, (s * tier.d) / 2], [out.matrix.elements[12], out.top.y, 27 * s - (s * out.top.d) / 2], s > 0);
  }
  k.cloth(-R * 0.42, cy + Math.sqrt(R * R - (R * 0.42) ** 2) - 3.8, 0, 8, 17, P.cloth);
  k.cloth(R * 0.04, cy + R - 4.2, 0, 6, 12, P.red);
  k.rubble(0, 0, R * 0.42, 5);
}

export function ruin(random) {
  const k = kit(random);
  const kinds = [ring, city, viaduct];
  kinds[Math.floor(random() * kinds.length)](k, random);
  return { group: k.b.group(), blocks: k.blocks, update() {} };
}
