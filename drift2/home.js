// 玩家的漂浮物：兩層木筏（沿用舊版的模型），前面接一塊平台，中間種著發亮的樹
// 座標是漂浮物自己的：前方是 -z，平台的高度是 DECK
import * as THREE from "three";
import { Build, PALETTE as P, TAU, randomFrom, roughen } from "../drift/models/kit.js";
import { rod, sheet } from "../drift/models/alive.js";
import { createRaft } from "../drift/models/raft.js";
import { dry } from "./dry.js";

export const DECK = 0.45;
export const TREE = new THREE.Vector3(0, DECK, -3.2);
export const EDGE_X = 3.95;               // 右邊的邊緣，靠岸時島嶼貼著這裡
export const START = new THREE.Vector3(2.0, DECK, -0.7);
const RAFT_Z = 4.6, HALF = 3.9, UPPER = 2.67; // 木筏往後放多少、平台的半寬、二樓的高度
const SOIL = 1.35;
const TREE_LIGHT = 13; // 樹有多亮

const front = (x) => TREE.z - Math.min(HALF, HALF * Math.SQRT2 - Math.abs(x)); // 平台前緣，兩個角是斜的

function platform(b, random) {
  // 木板順著前後排，中間留一圈給樹
  for (let x = -HALF + 0.2; x < HALF; x += 0.39) {
    const from = front(x) + (random() - 0.5) * 0.1, to = 0.58;
    const hole = Math.abs(x) < SOIL ? Math.sqrt(SOIL ** 2 - x ** 2) : 0;
    const tint = [P.woodLight, P.wood, P.bamboo, P.woodLight][Math.floor(random() * 4)];
    for (const [a, c] of hole ? [[from, TREE.z - hole], [TREE.z + hole, to]] : [[from, to]])
      if (c - a > 0.1) b.add(new THREE.BoxGeometry(), P.wood, { at: [x, DECK - 0.075, (a + c) / 2], scale: [0.375, 0.15, c - a], top: tint });
  }
  // 底下的浮木與橫樑
  for (const x of [-3.2, -1.7, 1.7, 3.2]) {
    const a = front(x) + 0.25;
    rod(b, [x, -0.13, a], [x, -0.13, 0.9], 0.29, P.woodDark, { sides: 9 });
    rod(b, [x, -0.13, a - 0.03], [x, -0.13, a + 0.02], 0.22, P.woodLight, { sides: 9 });
    rod(b, [x, -0.13, a + 0.3], [x, -0.13, a + 0.5], 0.31, P.rockDark, { sides: 9 });
  }
  for (const z of [-6.4, -4.9, -1.5, 0.1]) {
    const wide = Math.min(HALF, HALF * Math.SQRT2 - (TREE.z - z)) - 0.05;
    b.add(new THREE.BoxGeometry(), P.woodDark, { at: [0, 0.21, z], scale: [wide * 2, 0.18, 0.22], top: P.wood });
  }
  // 種樹的土：一圈石頭圍著，長著草和小花
  b.add(new THREE.CylinderGeometry(SOIL, SOIL * 0.96, 0.5, 18), P.woodDark, { at: [TREE.x, DECK - 0.06, TREE.z], top: 0x5a4434 });
  b.add(roughen(new THREE.SphereGeometry(SOIL * 0.98, 16, 5, 0, TAU, 0, Math.PI / 2).scale(1, 0.3, 1), 0.03, 3), P.leafDark, { at: [TREE.x, DECK + 0.14, TREE.z], top: P.grass });
  for (let i = 0; i < 15; i++) {
    const a = (i / 15) * TAU, r = 0.17 + random() * 0.09;
    b.add(roughen(new THREE.IcosahedronGeometry(r, 0), 0.05, i), 0x59657f, { at: [TREE.x + Math.sin(a) * SOIL, DECK + 0.08, TREE.z + Math.cos(a) * SOIL], turn: [random(), random() * 3, 0], top: 0x9aa6bd });
  }
  for (let i = 0; i < 46; i++) {
    const a = random() * TAU, r = 0.35 + random() * 0.85, y = DECK + 0.14 + 0.3 * Math.sqrt(1 - (r / SOIL) ** 2) * SOIL * 0.98;
    b.add(new THREE.ConeGeometry(0.035, 0.2 + random() * 0.16, 3), P.leafDark, { at: [TREE.x + Math.sin(a) * r, y, TREE.z + Math.cos(a) * r], turn: [(random() - 0.5) * 0.7, a, (random() - 0.5) * 0.7], top: P.leafLight });
    if (i % 5 === 0) b.add(new THREE.OctahedronGeometry(0.045), 0xffe3a6, { at: [TREE.x + Math.sin(a) * r, y + 0.17, TREE.z + Math.cos(a) * r], glow: true });
  }
}

// 平台底下托著土的岩塊：樹根穿出來，末端會發光
function rock(b, random) {
  const g = new THREE.IcosahedronGeometry(1, 3), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i), low = Math.max(-y, 0);
    p.setXYZ(i, p.getX(i) * 2.7 * (1 - low * 0.45), y > 0 ? y * 0.25 : y * 4.4, p.getZ(i) * 2.7 * (1 - low * 0.45));
  }
  b.add(roughen(g, 0.3, 5), 0x3d4766, { at: [TREE.x, -0.35, TREE.z], top: 0x75829f });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + random() * 0.5;
    let at = [TREE.x + Math.sin(a) * 1.7, -0.5, TREE.z + Math.cos(a) * 1.7];
    for (let j = 0; j < 5; j++) {
      const k = 1 - j * 0.13, to = [TREE.x + Math.sin(a + j * 0.16) * (2.5 * k + random() * 0.35), at[1] - 0.75 - random() * 0.5, TREE.z + Math.cos(a + j * 0.16) * (2.5 * k + random() * 0.35)];
      rod(b, at, to, 0.13 - j * 0.022, 0x7a5a40, { end: 0.11 - j * 0.022, sides: 5, top: 0xb08a5e });
      at = to;
    }
    b.add(new THREE.OctahedronGeometry(0.09), 0xffb347, { at, scale: [0.8, 1.7, 0.8], glow: true });
  }
}

function furniture(b, random) {
  const post = (x, z, h, r = 0.07) => {
    rod(b, [x, DECK, z], [x, DECK + h, z], r, P.woodDark, { top: P.woodLight, sides: 8 });
    rod(b, [x, DECK + h - 0.2, z], [x, DECK + h - 0.1, z], r * 1.15, P.rope, { sides: 8 });
  };
  const ropes = (x0, z0, x1, z1, n) => {
    for (let i = 0; i <= n; i++) {
      const x = x0 + (x1 - x0) * i / n, z = z0 + (z1 - z0) * i / n;
      post(x, z, 0.93);
      if (i) for (const h of [0.42, 0.78]) {
        const px = x0 + (x1 - x0) * (i - 1) / n, pz = z0 + (z1 - z0) * (i - 1) / n, m = [(x + px) / 2, DECK + h - 0.12, (z + pz) / 2];
        rod(b, [px, DECK + h, pz], m, 0.028, P.rope, { sides: 5 });
        rod(b, m, [x, DECK + h, z], 0.028, P.rope, { sides: 5 });
      }
    }
  };
  ropes(...RAILS[0], 4);
  ropes(...RAILS[1], 2);
  // 木筏前面的地毯、坐墊和小茶几：這裡是家
  const Z = 1.75;
  b.add(new THREE.CylinderGeometry(1.05, 1.05, 0.03, 26), 0x9c3f36, { at: [1.75, DECK + 0.018, Z] });
  b.add(new THREE.CylinderGeometry(0.86, 0.86, 0.035, 26), P.cloth, { at: [1.75, DECK + 0.02, Z] });
  b.add(new THREE.CylinderGeometry(0.72, 0.72, 0.04, 26), 0x35628f, { at: [1.75, DECK + 0.022, Z] });
  for (const [x, z, c] of [[2.95, 1.35, P.red], [2.85, 2.35, P.bamboo]]) b.add(new THREE.SphereGeometry(0.3, 10, 6).scale(1, 0.36, 1), c, { at: [x, DECK + 0.1, z], top: P.cloth });
  // 望遠鏡，朝著赤日
  for (let i = 0; i < 3; i++) { const a = i * TAU / 3 + 0.5; rod(b, [2.55, DECK + 1.05, -4.9], [2.55 + Math.sin(a) * 0.42, DECK, -4.9 + Math.cos(a) * 0.42], 0.03, P.woodDark, { top: P.woodLight }); }
  const down = [2.42, DECK + 0.92, -4.45], up = [2.76, DECK + 1.58, -5.6];
  rod(b, down, up, 0.075, 0x8a6528, { end: 0.11, sides: 9, top: 0xe0b95e });
  rod(b, [2.4, DECK + 0.87, -4.36], down, 0.045, P.rockDark, { sides: 8 });
  // 掛小燈的柱子
  for (const [x, z] of POLES) post(x, z, 2.75, 0.065);
  const wires = [[[POLES[0][0], DECK + 2.7, POLES[0][1]], [-0.5, 3.75, TREE.z - 0.3]], [[0.5, 3.75, TREE.z - 0.3], [POLES[1][0], DECK + 2.7, POLES[1][1]]],
    [[0.2, 3.9, TREE.z + 0.6], [-0.74, 4.25, RAFT_Z - 1.38]], [[POLES[1][0], DECK + 2.7, POLES[1][1]], [0.42, 5.1, RAFT_Z + 2.49]]];
  for (const [a, c] of wires) {
    const far = Math.hypot(c[0] - a[0], c[2] - a[2]), n = Math.round(far / 0.42), sag = far * 0.13;
    let last = a;
    for (let i = 1; i <= n; i++) {
      const k = i / n, at = [a[0] + (c[0] - a[0]) * k, a[1] + (c[1] - a[1]) * k - sag * 4 * k * (1 - k), a[2] + (c[2] - a[2]) * k];
      rod(b, last, at, 0.011, P.woodDark, { sides: 3 });
      if (i < n && i % 2) b.add(new THREE.IcosahedronGeometry(0.052, 0), 0xffce85, { at: [at[0], at[1] - 0.07, at[2]], glow: true });
      last = at;
    }
  }
}

const RAILS = [[-3.75, 0.2, -3.75, -4.7], [-3.6, -5.0, -1.75, -6.9]];
const POLES = [[-3.3, -5.35], [3.35, -4.6]];

/* ---------- 發亮的樹 ---------- */

const LEAF = new THREE.MeshStandardMaterial({ roughness: 0.7, side: THREE.DoubleSide });
const wind = { value: 0 }, leafGlow = { value: 0.42 };
LEAF.onBeforeCompile = (shader) => {
  Object.assign(shader.uniforms, { uTime: wind, uGlow: leafGlow });
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>\nuniform float uTime;")
    .replace("#include <project_vertex>", `
      float turn = instanceMatrix[3].x * 2.1 + instanceMatrix[3].z * 1.7;
      transformed.x += (position.y + 0.3) * 0.22 * sin(uTime * 1.3 + turn);
      transformed.z += (position.y + 0.3) * 0.16 * sin(uTime * 0.9 + turn * 1.6);
      #include <project_vertex>`);
  shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uGlow;").replace("#include <emissivemap_fragment>", "totalEmissiveRadiance += vColor * vColor * uGlow;");
};

function tree(b, random) {
  const tips = [], up = new THREE.Vector3(0, 1, 0), bark = { top: 0xc79a68 };
  const grow = (from, dir, length, r, depth) => {
    let at = from.clone();
    for (let i = 0; i < 3; i++) {
      const to = at.clone().addScaledVector(dir, length / 3), a = r * (1 - i * 0.12), c = r * (1 - (i + 1) * 0.12);
      rod(b, at.toArray(), to.toArray(), a, 0x7c5a40, { end: c, sides: depth > 1 ? 8 : 5, ...bark });
      if (depth > 1) b.add(new THREE.IcosahedronGeometry(c * 1.02, 0), 0x7c5a40, { at: to.toArray(), ...bark });
      at = to;
      dir = dir.clone().add(new THREE.Vector3((random() - 0.5) * 0.5, 0.10, (random() - 0.5) * 0.5)).normalize();
      if (depth < 2) tips.push([at, 0.62]);
    }
    if (!depth) return tips.push([at, 0.95]);
    const n = depth === 3 ? 4 : 3, first = random() * TAU;
    for (let i = 0; i < n; i++) {
      const a = first + (i + random() * 0.4) * TAU / n, side = new THREE.Vector3(Math.sin(a), 0, Math.cos(a)), open = 0.62 + random() * 0.35;
      grow(at, dir.clone().multiplyScalar(Math.cos(open)).addScaledVector(side, Math.sin(open)).addScaledVector(up, 0.1).normalize(), length * (0.66 + random() * 0.12), r * 0.6, depth - 1);
    }
  };
  grow(new THREE.Vector3(TREE.x, DECK + 0.35, TREE.z), new THREE.Vector3(0.1, 1, 0.06).normalize(), 1.85, 0.33, 3);
  for (let i = 0; i < 7; i++) { // 露出土面的根
    const a = (i / 7) * TAU + random() * 0.5, at = (r, y) => [TREE.x + Math.sin(a) * r, DECK + y, TREE.z + Math.cos(a) * r];
    rod(b, at(0.08, 0.95), at(0.45, 0.5), 0.13, 0x7c5a40, { end: 0.1, ...bark });
    rod(b, at(0.45, 0.5), at(0.95, 0.24), 0.1, 0x7c5a40, { end: 0.045, ...bark });
  }
  // 葉子：金黃色，會發光、會搖
  const shape = new THREE.OctahedronGeometry(1).scale(0.062, 0.135, 0.018);
  const each = 46, leaves = new THREE.InstancedMesh(shape, LEAF, tips.length * each), spot = new THREE.Object3D(), color = new THREE.Color(), high = new THREE.Color(0xffe6a8), low = new THREE.Color(0xff9a3d);
  let n = 0;
  for (const [tip, wide] of tips) for (let i = 0; i < each; i++) {
    const a = random() * TAU, h = random() * 2 - 1, r = wide * Math.cbrt(random()), flat = Math.sqrt(1 - h * h);
    spot.position.set(tip.x + Math.sin(a) * flat * r, tip.y + h * r * 0.72, tip.z + Math.cos(a) * flat * r);
    spot.rotation.set(random() * 2.4 - 0.4, a, random() * 1.4 - 0.7);
    spot.scale.setScalar(0.7 + random() * 0.7);
    spot.updateMatrix();
    leaves.setMatrixAt(n, spot.matrix);
    leaves.setColorAt(n++, color.lerpColors(low, high, THREE.MathUtils.clamp((spot.position.y - 3) / 3.2 + (random() - 0.5) * 0.7, 0, 1)));
  }
  leaves.frustumCulled = false;
  // 琥珀：樹上分泌出來的，掛在枝頭
  for (let i = 0; i < 16; i++) {
    const [tip] = tips[Math.floor(random() * tips.length)];
    b.add(new THREE.OctahedronGeometry(0.075), 0xff8a1f, { at: [tip.x, tip.y - 0.55 - random() * 0.3, tip.z], scale: [0.8, 1.5, 0.8], top: 0xffc35c, glow: true });
    rod(b, [tip.x, tip.y, tip.z], [tip.x, tip.y - 0.5, tip.z], 0.008, 0x8a6528, { sides: 3 });
  }
  return leaves;
}

// 圓圓的柔光點
function softDot() {
  const c = document.createElement("canvas"), x = c.getContext("2d");
  c.width = c.height = 32;
  const fade = x.createRadialGradient(16, 16, 0, 16, 16, 16);
  fade.addColorStop(0, "#fff");
  fade.addColorStop(0.35, "rgb(255 255 255 / 0.5)");
  fade.addColorStop(1, "rgb(255 255 255 / 0)");
  x.fillStyle = fade;
  x.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(c);
}

// 符文：靠近樹才會顯現
export function glyph(b, random, matrix, size, color, depth = 0.03) {
  const line = (x, y, w, h, tilt = 0) => b.add(new THREE.BoxGeometry(w * size, h * size, depth), color, { at: [x * size, y * size, 0], turn: [0, 0, tilt], matrix, glow: true });
  line(0, 0, 0.11, 1);
  for (let j = 0; j < 3; j++) {
    const s = random() < 0.5 ? -1 : 1;
    line(s * 0.2, 0.36 - j * 0.34, 0.42, 0.11, s * (random() < 0.5 ? 0.7 : -0.7));
  }
}
function treeRunes(random) {
  const b = new Build(), place = new THREE.Object3D();
  for (let i = 0; i < 9; i++) {
    const a = i * 0.95, r = 0.46 + (i % 3) * 0.02;
    place.position.set(TREE.x + 0.1 + Math.sin(a) * r, DECK + 0.95 + i * 0.16, TREE.z + 0.06 + Math.cos(a) * r);
    place.rotation.set(0, a, 0);
    place.updateMatrix();
    glyph(b, random, place.matrix.clone(), 0.3, 0x7ff4ff, 0.02);
  }
  const mesh = b.group().children[0];
  mesh.material = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  mesh.material.color.setScalar(0);
  return mesh;
}

/* ---------- 可以站的地方和擋路的東西 ---------- */

// 牆：線段加上厚度，y0 到 y1 之間會擋住人
const walls = [];
const wall = (x0, z0, x1, z1, y0, y1, r = 0.06) => walls.push({ x0, z0, x1, z1, y0, y1, r });
{
  const R = RAFT_Z, D = DECK, high = D + 0.95;
  for (const rail of RAILS) wall(...rail, D, high);
  wall(-3.36, R - 3.57, -3.36, R + 3.39, D, high);
  wall(3.36, R - 0.65, 3.36, R + 3.43, D, high);
  wall(-3.1, R + 3.8, 3.1, R + 3.8, D, high);
  for (const [a, c, e, f] of [[-3, -1.38, -2.05, -1.38], [-1.1, -1.38, -0.74, -1.38], [-3, 2.23, -0.74, 2.23], [-3, -1.38, -3, 2.23], [-0.74, -1.38, -0.74, 2.23]]) wall(a, R + c, e, R + f, D, UPPER - 0.2, 0.08); // 小屋的牆，前面留著門
  for (const x of [-0.42, 0.46]) wall(x, R - 3.25, x, R - 0.55, D, UPPER + 0.6, 0.02); // 樓梯兩側
  wall(-0.42, R - 0.6, 0.46, R - 0.6, D, UPPER - 0.4, 0.02);
  const U = UPPER, top = U + 0.95;
  for (const [a, c, e, f] of [[-3.16, -2.11, -0.58, -2.11], [-3.17, -1.94, -3.17, 2.38], [-3.12, 2.49, 0.42, 2.49], [0.43, -0.45, 0.43, 2.33], [-0.55, -1.99, -0.55, -0.67]]) wall(a, R + c, e, R + f, U, top);
  for (const x of [-3, -0.74]) for (const z of [-1.38, 2.23]) wall(x, R + z, x, R + z, U, U + 2, 0.13);
  wall(2.74, R + 1.5, 2.74, R + 2.9, D, D + 1, 0.42); // 桌子
  for (const [x, z, r] of [[-2.74, 2.99, 0.42], [-1.86, 3.1, 0.42], [-2.74, -2.77, 0.42], [-1.71, -3.15, 0.5], [-0.84, 3.09, 0.5], [-0.9, -1.8, 0.2]]) wall(x, R + z, x, R + z, D, D + 0.95, r);
  wall(TREE.x, TREE.z, TREE.x, TREE.z, D, D + 2, 0.42);
  wall(2.55, -4.9, 2.55, -4.9, D, D + 1.2, 0.3);
  for (const [x, z] of POLES) wall(x, z, x, z, D, D + 2.7, 0.08);
}

// 會擋住鏡頭的大東西：屋子、樹冠、桌子和盆栽
const BLOCKS = [new THREE.Box3(new THREE.Vector3(1.9, 0.3, 5.7), new THREE.Vector3(3.6, 2.5, 7.9)), new THREE.Box3(new THREE.Vector3(-3.4, 0.3, 2.3), new THREE.Vector3(0.75, 5.6, 7.4)), new THREE.Box3(new THREE.Vector3(-2.2, 3.3, -5.4), new THREE.Vector3(2.2, 5.8, -1.0))];
const TRUNK = new THREE.Box3(new THREE.Vector3(-0.4, 0.3, -3.6), new THREE.Vector3(0.4, 3.3, -2.8));
const CABIN = new THREE.Box3(new THREE.Vector3(-2.85, 0.6, RAFT_Z - 1.25), new THREE.Vector3(-0.88, 2.4, RAFT_Z + 2.1));
export const upstairs = ({ x, y, z }) => y > UPPER - 0.4 && x > -3.3 && x < 0.6 && Math.abs(z - RAFT_Z) < 2.7;
const ray = new THREE.Ray(), hitAt = new THREE.Vector3();
// 從 from 往 way 看（漂浮物的座標），最多能退到多遠
function room(from, way, far) {
  if (upstairs({ x: from.x, y: from.y - 1, z: from.z })) { // 在二樓：鏡頭留在屋簷下，不要穿過屋頂
    for (let d = 0.2; d < far; d += 0.1) {
      const x = Math.abs(from.x + way.x * d + 1.87), z = Math.abs(from.z + way.z * d - RAFT_Z - 0.36), y = from.y + way.y * d - (5.2 - 0.585 * x);
      if (x < 1.85 && z < 2.6 && y > -0.3 && y < 0.5) return d - 0.1;
    }
    return far;
  }
  if (CABIN.containsPoint(from)) { // 在小屋裡：鏡頭不要退到牆外
    for (const k of ["x", "y", "z"]) if (way[k]) far = Math.min(far, ((way[k] > 0 ? CABIN.max[k] : CABIN.min[k]) - from[k]) / way[k]);
    return far;
  }
  ray.set(from, way);
  for (const box of BLOCKS) if (!box.containsPoint(from) && ray.intersectBox(box, hitAt)) far = Math.min(far, hitAt.distanceTo(from) - 0.3);
  // 樹幹擋在人和鏡頭中間時靠近一點。人就站在樹旁時不管，不然鏡頭會貼到頭盔
  const trunk = ray.intersectBox(TRUNK, hitAt) ? hitAt.distanceTo(from) - 0.3 : 0;
  return trunk > 2.6 ? Math.min(far, trunk) : far;
}

const decks = []; // 玩家鋪出去的地基，由 garden.js 填
const hasUpper = (x, rz) => x > -3.25 && x < (rz > -0.6 ? 0.53 : -0.49) && rz > -2.2 && rz < 2.55;
// 腳下最高的地面；踩空是 null。feet 是腳的高度，只算腳下和膝蓋以內的
function groundAt(x, z, feet) {
  let best = null;
  const try_ = (y) => { if (y <= feet + 0.45 && (best === null || y > best)) best = y; };
  if (Math.abs(x) <= HALF && z >= front(x) && z <= 0.7) {
    const r = Math.hypot(x - TREE.x, z - TREE.z);
    try_(r < SOIL ? DECK + 0.14 + 0.3 * Math.sqrt(1 - (r / SOIL) ** 2) * SOIL * 0.98 : DECK);
  }
  const rz = z - RAFT_Z;
  if (Math.abs(x) <= 3.52 && Math.abs(rz) <= 4.05) {
    try_(DECK);
    if (x > -0.45 && x < 0.5 && rz > -3.6 && rz < -0.4) try_(DECK + THREE.MathUtils.clamp((rz + 3.6) / 2.9, 0, 1) * (UPPER - DECK));
    if (hasUpper(x, rz)) try_(UPPER);
  }
  for (const d of decks) if (x >= d.x0 && x <= d.x1 && z >= d.z0 && z <= d.z1) try_(DECK);
  return best;
}
// 頭頂上的地板底面；頭上沒有東西是無限高
const ceilingAt = (x, z, feet) => (feet < UPPER - 0.5 && hasUpper(x, z - RAFT_Z) ? UPPER - 0.2 : Infinity);

export function createHome() {
  const random = randomFrom(77), b = new Build(), group = new THREE.Group();
  const raft = dry(createRaft().group);
  raft.position.z = RAFT_Z;
  platform(b, random);
  rock(b, random);
  furniture(b, random);
  const leaves = tree(b, random), runes = treeRunes(random);
  group.add(raft, dry(b.group()), leaves, runes);

  const treeLight = new THREE.PointLight(0xffb060, TREE_LIGHT, 40, 1.5);
  treeLight.position.set(TREE.x + 0.9, 3.1, TREE.z + 1.1);
  const lantern = new THREE.PointLight(0xffc070, 13, 14, 1.8);
  const LAMP = new THREE.Vector3(-2.61, 1.93, RAFT_Z - 2.04); // 平常掛在小屋裡
  lantern.position.copy(LAMP);
  let lamp = 1; // 這盞燈多亮
  group.add(treeLight, lantern);

  // 從葉子間飄起來的光點
  const N = 110, seeds = Array.from({ length: N }, () => [random(), random(), random(), random()]), at = new Float32Array(N * 3), tones = new Float32Array(N * 3);
  const motes = new THREE.Points(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(at, 3)).setAttribute("color", new THREE.BufferAttribute(tones, 3)),
    new THREE.PointsMaterial({ size: 0.11, map: softDot(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  motes.frustumCulled = false;
  motes.renderOrder = 3;
  group.add(motes);

  let shown = 0;
  return {
    group, walls, decks, groundAt, ceilingAt, room, lights: [treeLight, lantern],
    inside: null, // 旅人在自己蓋的屋子裡時，是屋子的中間（house.js 設定）。小屋的燈會暗下來，換到那裡亮起來，所以不用多一盞燈
    // near：旅人離樹多近，1 是就在旁邊。dim：放出全息影像時是 1，樹光暗下來，影像才看得清楚
    update(t, dt, near, dim) {
      const there = this.inside ?? LAMP, moved = lantern.position.distanceToSquared(there) > 0.01;
      lamp = Math.min(1, Math.max(0, lamp + dt * (moved ? -4 : 2)));
      if (moved && !lamp) lantern.position.copy(there);
      wind.value = t;
      shown += (near - shown) * (1 - Math.exp(-dt * 3));
      runes.material.color.setScalar(shown * (1.5 + 0.4 * Math.sin(t * 2.2)));
      runes.visible = shown > 0.01;
      treeLight.intensity = TREE_LIGHT * (1 + 0.05 * Math.sin(t * 0.8)) * (1 - 0.8 * dim);
      leafGlow.value = 0.42 * (1 - 0.86 * dim);
      lantern.intensity = (moved === !this.inside ? 7 : 13) * lamp * (1 + 0.06 * Math.sin(t * 7.3) * Math.sin(t * 2.1));
      seeds.forEach(([a, r, k, w], i) => {
        const life = (k + t * (0.025 + 0.03 * w)) % 1, turn = a * TAU + life * 2.4;
        const wide = 0.6 + r * 2.3 + life * 1.6;
        at.set([TREE.x + Math.sin(turn) * wide, 1.6 + life * 7, TREE.z + Math.cos(turn) * wide], i * 3);
        const light = Math.sin(life * Math.PI) ** 1.5 * (0.6 + 0.9 * w);
        tones.set([light, light * 0.72, light * 0.34], i * 3);
      });
      motes.geometry.attributes.position.needsUpdate = motes.geometry.attributes.color.needsUpdate = true;
    },
  };
}
export { sheet };
