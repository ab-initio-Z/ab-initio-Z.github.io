// 自己蓋家用的牆、窗、門和屋頂。一格地基寬 2 公尺，原點在這一格的中心、地基表面
//   wall(kind, random)   kind：wall 牆、window 有窗的牆、door 門。平常在 -z 那一邊，要換邊就轉 group
//     回傳 { group, walls, light(k), open(k), update(t) }
//     walls 是擋人的線段 { x0, z0, x1, z1, r }；light 是窗戶和門燈多亮，0 到 1；open 是門開多少，0 到 1，只有門有
//   roof(near, random)   near：八個方向的鄰居有沒有屋頂 { n, e, s, w, ne, se, sw, nw }，n 是 -z、e 是 +x
//     回傳 { group }。形狀照鄰居自動變：一格是尖頂，連著的會接成屋脊，中間高起來。鄰居變了就重做一塊
//   fadeRoofs(roofs, k)  k：1 是實心，0 是完全透明。人在屋裡時用，所有屋頂一起變
import * as THREE from "three";
import { Build, PALETTE as P, randomFrom, roughen } from "../../drift/models/kit.js";
import { KIND } from "../../drift/models/surface.js";
import { DRY } from "../dry.js";
import { BRASS, BRASS_LIGHT, STONE, STONE_LIGHT, box, done, metal } from "./common.js";

export const WALL_HIGH = 2.4, ROOF_HIGH = 0.9; // 牆多高；屋頂再高多少
const AT = -0.93, THICK = 0.1, STONES = 0.86;  // 牆在格子的哪裡（drift2/house.js 會再往外移 0.07，剛好在兩格正中間）、木板多厚、石頭砌多高
const WARM = new THREE.Color(0xff9f3d), wood = { top: P.woodLight, kind: KIND.wood }, { clamp, lerp } = THREE.MathUtils;
const GAP = { window: { x: 0.46, y0: STONES + 0.03, y1: 1.78 }, door: { x: 0.54, y0: 0, y1: 2.06 } }; // 中間要留的洞：半寬、從哪裡到哪裡

function pane() { // 會亮的玻璃：每片牆一份材質，才能各自開關
  return new THREE.MeshBasicMaterial({ color: WARM, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false });
}

export function wall(kind = "wall", random = randomFrom(1)) {
  const b = new Build(), gap = GAP[kind], group = new THREE.Group(), glass = gap && pane();
  const plank = (x0, x1, y0, y1) => box(b, [(x0 + x1) / 2, (y0 + y1) / 2, AT + (random() - 0.5) * 0.025], [x1 - x0, y1 - y0 - 0.012, THICK], random() < 0.5 ? P.wood : 0x8f6a48, wood);
  // 下半部是石頭，兩排錯開，和地基同一種
  const inner = kind === "door" ? 0.58 : 0;
  for (let row = 0; row < 2; row++) for (const side of inner ? [-1, 1] : [0]) {
    const cuts = side ? [inner, 0.93] : row ? [-0.93, -0.3, 0.26, 0.93] : [-0.93, -0.56, 0.02, 0.5, 0.93], high = STONES / 2;
    for (let i = 1; i < cuts.length; i++) {
      const x0 = side ? side * cuts[i - 1] : cuts[i - 1], x1 = side ? side * cuts[i] : cuts[i];
      b.add(roughen(new THREE.BoxGeometry(Math.abs(x1 - x0) - 0.015, high - 0.012, 0.2 - row * 0.02, 2, 1, 1), 0.012, random() * 9), STONE, { at: [(x0 + x1) / 2, high * (row + 0.5), AT], top: STONE_LIGHT });
    }
  }
  // 橫的木板，遇到窗和門就讓開
  const ROWS = 5, tall = (WALL_HIGH - 0.12 - STONES) / ROWS;
  for (let i = 0; i < ROWS; i++) {
    const y0 = STONES + i * tall, y1 = y0 + tall;
    if (gap && y1 > gap.y0 + 0.02 && y0 < gap.y1 - 0.02) for (const side of [-1, 1]) plank(Math.min(side * gap.x, side), Math.max(side * gap.x, side), y0, y1);
    else plank(-1, 1, y0, y1);
  }
  if (gap) plank(-gap.x, gap.x, gap.y1, STONES + tall * Math.ceil((gap.y1 - 0.02 - STONES) / tall)); // 窗和門的上面補滿
  // 木板中間夾一片薄板，縫裡才不會透光
  const back = (x0, x1, y0, y1) => box(b, [(x0 + x1) / 2, (y0 + y1) / 2, AT], [x1 - x0, y1 - y0, 0.03], P.woodDark, wood), top = WALL_HIGH - 0.1;
  if (!gap) back(-0.95, 0.95, 0, top);
  else {
    for (const side of [-1, 1]) back(Math.min(side * gap.x, side * 0.95), Math.max(side * gap.x, side * 0.95), 0, top);
    back(-gap.x, gap.x, gap.y1, top);
    if (gap.y0) back(-gap.x, gap.x, 0, gap.y0);
  }
  // 兩端的方柱和上面的橫梁。隔壁的牆會有一根柱子疊在同一個位置，所以每根粗細差一點點，表面才不會閃
  for (const side of [-1, 1]) { const w = 0.19 + random() * 0.018; box(b, [side, WALL_HIGH / 2, AT], [w, WALL_HIGH, w], P.woodDark, wood); }
  box(b, [0, WALL_HIGH - 0.06, AT], [2, 0.13, 0.165 + random() * 0.01], P.woodDark, wood);
  if (gap) { // 洞的框
    const { x, y0, y1 } = gap;
    for (const side of [-1, 1]) box(b, [side * x, (y0 + y1) / 2, AT], [0.09, y1 - y0 + 0.08, 0.17], P.woodDark, wood);
    box(b, [0, y1, AT], [x * 2 + 0.16, 0.09, 0.18], P.woodDark, wood);
  }
  let leaf = null;
  if (kind === "window") {
    const { x, y0, y1 } = gap, middle = (y0 + y1) / 2;
    box(b, [0, y0, AT], [x * 2 + 0.24, 0.07, 0.34], P.woodDark, wood); // 窗台
    box(b, [0, middle, AT], [0.045, y1 - y0, 0.07], P.woodDark, wood);
    box(b, [0, middle, AT], [x * 2, 0.045, 0.07], P.woodDark, wood);
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(x * 2, y1 - y0), glass);
    sheet.position.set(0, middle, AT);
    group.add(sheet);
    for (let i = 0; i < 5; i++) b.add(new THREE.OctahedronGeometry(0.06 + random() * 0.04), P.leafDark, { at: [-0.32 + i * 0.16, y0 + 0.09 + random() * 0.03, AT - 0.13], scale: [1, 1.3, 1], turn: [random(), random() * 3, 0], top: P.leafLight }); // 窗外的小草
  }
  if (kind === "door") {
    const d = new Build(), wide = gap.x * 2 - 0.1, high = gap.y1 - 0.07;
    for (let i = 0; i < 4; i++) box(d, [wide * (i + 0.5) / 4, high / 2 + 0.01, (random() - 0.5) * 0.01], [wide / 4 - 0.012, high, 0.055], i % 2 ? 0x7d5236 : 0x8c5e3d, wood); // 直的門板，從轉軸往 +x
    for (const y of [0.4, 1.55]) box(d, [wide / 2, y, 0], [wide - 0.06, 0.09, 0.085], BRASS, metal(BRASS_LIGHT));
    for (const z of [-0.07, 0.07]) d.add(new THREE.OctahedronGeometry(0.05), BRASS, { at: [wide - 0.13, 1, z], ...metal(BRASS_LIGHT) });
    leaf = new THREE.Group();
    leaf.position.set(-wide / 2, 0, AT);
    leaf.add(done(d));
    group.add(leaf);
    // 門上的小燈，裡外都看得到
    const lamp = new THREE.Mesh(new THREE.OctahedronGeometry(0.075).scale(1, 1.4, 2.1), glass);
    lamp.position.set(0, 2.2, AT);
    group.add(lamp);
  }
  group.add(done(b));
  const walls = kind === "door" ? [{ x0: -1, z0: AT, x1: -0.62, z1: AT, r: 0.1 }, { x0: 0.62, z0: AT, x1: 1, z1: AT, r: 0.1 }] : [{ x0: -1, z0: AT, x1: 1, z1: AT, r: 0.1 }];
  const made = {
    group, walls,
    light(k) {
      if (!glass) return;
      glass.color.copy(WARM).multiplyScalar(0.35 + 1.5 * k);
      glass.opacity = 0.22 + 0.6 * k;
    },
    open: leaf && ((k) => (leaf.rotation.y = 1.75 * k)), // 往屋裡開
    update() {},
  };
  made.light(1);
  return made;
}

/* ---------- 屋頂 ---------- */

// 屋頂在格子裡每一點有多高，0 到 1。中心一定是高的，旁邊有鄰居的那一邊才會高
function rise(near, x, z) {
  const ew = x > 0 ? near.e : near.w, ns = z > 0 ? near.s : near.n, both = x > 0 ? (z > 0 ? near.se : near.ne) : z > 0 ? near.sw : near.nw;
  const a = Math.min(Math.abs(x), 1), c = Math.min(Math.abs(z), 1), side = ew ? 1 : 0, front = ns ? 1 : 0, corner = ew && ns && both ? 1 : 0;
  const out = Math.max(Math.abs(x) - 1, 0) + Math.max(Math.abs(z) - 1, 0); // 屋簷伸出去，再往下一點
  return (1 - a) * (1 - c) + a * (1 - c) * side + (1 - a) * c * front + a * c * corner - out * 0.55;
}

const OVER = 0.24; // 屋簷伸出去多遠
export function roof(near = {}, random = randomFrom(1)) {
  const b = new Build(), y = (x, z) => WALL_HIGH + 0.05 + ROOF_HIGH * rise(near, x, z);
  const x0 = near.w ? -1 : -1 - OVER, x1 = near.e ? 1 : 1 + OVER, z0 = near.n ? -1 : -1 - OVER, z1 = near.s ? 1 : 1 + OVER;
  // 底板：上下兩面，從屋裡抬頭看到的是木頭
  const N = 6, at = (i, j, down) => { const x = lerp(x0, x1, i / N), z = lerp(z0, z1, j / N); return [x, y(x, z) - down, z]; };
  for (const [down, flip, color] of [[0, false, P.leafDark], [0.07, true, P.wood]]) {
    const list = [];
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      const [a, c, d, e] = [at(i, j, down), at(i + 1, j, down), at(i, j + 1, down), at(i + 1, j + 1, down)];
      for (const three of [[a, d, c], [c, d, e]]) list.push(...(flip ? three.reverse() : three).flat());
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(list, 3));
    g.computeVertexNormals();
    b.add(g, color, flip ? wood : { top: P.leaf });
  }
  // 屋簷的木條，只有靠外面的那幾邊
  const eave = (ax, az, cx, cz) => { for (const [k0, k1] of [[0, 0.5], [0.5, 1]]) {
    const from = new THREE.Vector3(lerp(ax, cx, k0), 0, lerp(az, cz, k0)), to = new THREE.Vector3(lerp(ax, cx, k1), 0, lerp(az, cz, k1));
    from.y = y(from.x, from.z) - 0.05;
    to.y = y(to.x, to.z) - 0.05;
    const way = to.clone().sub(from), long = way.length(), turn = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), way.normalize()));
    box(b, from.lerp(to, 0.5).toArray(), [long + 0.05, 0.1, 0.08], P.woodDark, { turn: [turn.x, turn.y, turn.z], ...wood });
  } };
  if (!near.n) eave(x0, z0, x1, z0);
  if (!near.s) eave(x0, z1, x1, z1);
  if (!near.w) eave(x0, z0, x0, z1);
  if (!near.e) eave(x1, z0, x1, z1);
  // 一叢一叢的葉子，和原本小屋的屋頂同一種
  const M = 6;
  for (let i = 0; i < M; i++) for (let j = 0; j < M; j++) {
    const x = lerp(x0, x1, (i + 0.5 + (j % 2 - 0.5) * 0.4 + (random() - 0.5) * 0.5) / M), z = lerp(z0, z1, (j + 0.5 + (random() - 0.5) * 0.5) / M), size = 0.24 + random() * 0.1;
    const [color, top] = random() < 0.15 ? [P.leaf, P.leafLight] : random() < 0.5 ? [P.leafDark, P.grass] : [P.leafDark, P.leaf];
    b.add(new THREE.OctahedronGeometry(size), color, { at: [x, y(x, z) + 0.02, z], scale: [1.05, 0.62, 1.05], turn: [(random() - 0.5) * 0.4, random() * 3, (random() - 0.5) * 0.4], top });
  }
  const group = done(b);
  return { group, update() {} };
}

let thin = null; // 半透明的時候用這一份，平常不用
export function fadeRoofs(roofs, k) {
  if (!thin) {
    thin = DRY.clone(); // clone 不會帶走 onBeforeCompile
    Object.assign(thin, { transparent: true, onBeforeCompile: DRY.onBeforeCompile, customProgramCacheKey: () => `thin-${DRY.customProgramCacheKey()}`, userData: { shared: true, dry: true } });
  }
  thin.opacity = clamp(k, 0, 1);
  thin.depthWrite = k > 0.5;
  for (const { group } of roofs) group.traverse((o) => {
    if (!o.isMesh) return;
    o.material = k > 0.995 ? DRY : thin;
    o.visible = k > 0.01;
  });
}
