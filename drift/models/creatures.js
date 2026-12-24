// 發光生物群：水下的水母、貼著水面飛的光魟、背鰭露出水面繞圈的星鯊
import * as THREE from "three";
import { Build, PALETTE as P, TAU } from "./kit.js";
import { aliveMaterial, bake, rod, sheet } from "./alive.js";

const PHASE = "float phase = instanceMatrix[3].x * 1.7 + instanceMatrix[3].z * 2.3;";
const spark = (b, at, size, color = P.alien, flat = 1) =>
  b.add(new THREE.OctahedronGeometry(size), color, { at, scale: [1, flat, 1], glow: true });

/* ---------- 水母：傘朝上，觸手往下 ---------- */

function jellyShape() {
  const b = new Build();
  const bell = [[0.02, 0.2], [0.55, 0.05], [0.98, -0.28], [1.02, -0.1], [0.92, 0.32], [0.62, 0.7], [0.25, 0.9], [0, 0.94]];
  b.add(new THREE.LatheGeometry(bell.map(([x, y]) => new THREE.Vector2(x, y)), 10), 0xbfcfe0, { top: 0xffffff });
  for (let i = 0; i < 10; i++) { // 傘緣一圈光點
    const a = (i / 10) * TAU;
    spark(b, [Math.sin(a) * 1.01, -0.24, Math.cos(a) * 1.01], 0.12, 0xffffff);
    if (i % 2) spark(b, [Math.sin(a) * 0.8, 0.52, Math.cos(a) * 0.8], 0.11, 0xffffff);
  }
  for (let i = 0; i < 5; i++) { // 細長的觸手，一節一節
    const a = (i / 5) * TAU;
    const x = Math.sin(a) * 0.8, z = Math.cos(a) * 0.8;
    for (let j = 0; j < 5; j++) {
      rod(b, [x, -0.2 - j * 0.6, z], [x, -0.82 - j * 0.6, z], 0.075 - j * 0.011, 0xdfe6f0, { end: 0.06 - j * 0.01, sides: 4, glow: j > 2 });
    }
  }
  for (let i = 0; i < 3; i++) { // 中間的寬口腕
    const a = (i / 3) * TAU + 0.5;
    b.add(sheet(2, 5, (u, v) => [
      Math.sin(a) * 0.25 + (u - 0.5) * 0.5 * (1 - v * 0.8) * Math.cos(a), 0.05 - v * 2.1 + Math.abs(u - 0.5) * 0.25,
      Math.cos(a) * 0.25 - (u - 0.5) * 0.5 * (1 - v * 0.8) * Math.sin(a)]), 0x9fb0c8, { top: 0xffffff });
  }
  return bake(b, 0.85);
}
const jelly = aliveMaterial("jelly", /* glsl */ `
  void move(inout vec3 p, inout vec3 n) {
    ${PHASE}
    float beat = sin(uSeaTime * 1.5 + phase);
    float tail = max(-p.y - 0.1, 0.0);
    p.xz *= 1.0 + 0.13 * beat * smoothstep(0.9, -0.2, p.y) / (1.0 + tail);
    p.y += 0.07 * beat * smoothstep(0.0, 0.9, p.y);
    p.x += sin(uSeaTime * 1.2 + phase + p.y * 1.6) * 0.15 * tail;
    p.z += cos(uSeaTime * 1.0 + phase + p.y * 1.3) * 0.15 * tail;
    p.y += 0.45 * sin(uSeaTime * 0.6 + phase);
  }
`, { rim: 0.9, roughness: 0.5 });

/* ---------- 光魟：面向 -z，翅膀左右各 1 ---------- */

function rayShape() {
  const b = new Build();
  // 翼展 u 從 -1 到 1，v 從前緣到後緣；face 是上下兩面
  const wing = (face) => sheet(12, 4, (u, v) => {
    const x = (face > 0 ? u : 1 - u) * 2 - 1;
    const w = Math.abs(x);
    const front = -0.62 + 0.62 * w ** 1.25;
    const back = 0.5 - 0.22 * Math.sin(w * Math.PI) + 0.06 * w;
    const thick = 0.17 * (1 - w) ** 0.8 + 0.012;
    return [x, face * thick * Math.sin(Math.PI * v) * (face > 0 ? 1.15 : 0.7), front + (back - front) * v];
  }, false);
  b.add(wing(1), 0x8f9fc0, { top: 0xffffff });
  b.add(wing(-1), P.cloth);
  for (const s of [-1, 1]) {
    b.add(new THREE.ConeGeometry(0.07, 0.3, 4), 0xdfe6f0, { at: [s * 0.17, -0.02, -0.7], turn: [-Math.PI / 2, 0, -s * 0.2] }); // 頭鰭
    spark(b, [s * 0.22, 0.1, -0.44], 0.045, P.lantern);
    for (let i = 0; i < 4; i++) { // 翅膀上的光點排成弧線
      const w = 0.24 + i * 0.18;
      spark(b, [s * w, 0.2 * (1 - w) ** 0.8 + 0.015, 0.02 + i * 0.055], 0.075 - i * 0.01, 0xffffff, 0.4);
    }
  }
  for (let i = 0; i < 4; i++) rod(b, [0, 0.02, 0.45 + i * 0.32], [0, 0.02, 0.8 + i * 0.32], 0.05 - i * 0.01, 0xdfe6f0, { end: 0.04 - i * 0.01, sides: 4 });
  spark(b, [0, 0.02, 1.78], 0.08, 0xffffff);
  return bake(b, 0.9);
}
const manta = aliveMaterial("manta", /* glsl */ `
  void move(inout vec3 p, inout vec3 n) {
    ${PHASE}
    float wing = abs(p.x);
    float flap = uSeaTime * 2.2 - wing * 1.4 + phase;
    float lift = sin(flap) * 0.42;
    n = normalize(vec3(n.x - n.y * lift * sign(p.x) * smoothstep(0.0, 0.2, wing), n.y, n.z));
    p.y += lift * wing * wing + sin(uSeaTime * 0.7 + phase) * 0.6;
    p.x += sin(uSeaTime * 1.6 + phase - p.z * 2.0) * 0.12 * max(p.z - 0.5, 0.0);
  }
`, { rim: 0.35 });

/* ---------- 星鯊：長約 9，面向 -z，背鰭最高約 3 ---------- */

// z、半寬、半高、中心高度
const HULL = [[-4.3, 0.06, 0.05, 0.08], [-3.9, 0.5, 0.36, 0.06], [-3, 0.9, 0.76, 0.02], [-1.7, 1.12, 1.06, 0], [-0.2, 1.06, 1.05, 0],
  [1.3, 0.74, 0.78, 0.05], [2.7, 0.38, 0.44, 0.12], [3.8, 0.17, 0.24, 0.18], [4.4, 0.1, 0.16, 0.2]];
function hull(z) {
  let i = 0;
  while (i < HULL.length - 2 && HULL[i + 1][0] < z) i++;
  const t = (z - HULL[i][0]) / (HULL[i + 1][0] - HULL[i][0]);
  return HULL[i].map((n, k) => n + (HULL[i + 1][k] - n) * t);
}
// 從側面輪廓做出中間厚、邊緣薄的鰭，outline 是 [z, y]，輪廓依序繞一圈
function fin(outline, thick) {
  const cz = outline.reduce((s, p) => s + p[0], 0) / outline.length;
  const cy = outline.reduce((s, p) => s + p[1], 0) / outline.length;
  const points = [];
  outline.forEach(([z, y], i) => {
    const [z2, y2] = outline[(i + 1) % outline.length];
    points.push(0, y, z, 0, y2, z2, thick, cy, cz, 0, y2, z2, 0, y, z, -thick, cy, cz);
  });
  return new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
}
function sharkShape() {
  const b = new Build();
  const half = (from, to) => sheet(6, HULL.length - 1, (u, v) => {
    const [z, w, h, y] = HULL[Math.round(v * (HULL.length - 1))];
    const a = from + (to - from) * u;
    return [Math.cos(a) * w, y + Math.sin(a) * h, z];
  }, false);
  // 背是深藍，肚子是淡色，交界略低於中線
  b.add(half(Math.PI + 0.3, -0.3), 0x2d5f94, { top: P.blue });
  b.add(half(-0.3, -Math.PI + 0.3), P.cloth, { top: 0xffffff });
  const dark = 0x2d5f94;
  b.add(fin([[1.05, 0.7], [-1.15, 0.85], [-0.5, 1.9], [0.75, 3.05], [0.62, 1.9]], 0.17), P.blue, { top: P.alien });
  b.add(fin([[3.2, 0.35], [2.6, 0.4], [3.2, 0.95]], 0.07), dark, { top: P.blue });
  b.add(fin([[3.9, 0.2], [4.35, 0.42], [5.7, 2.3], [5.05, 0.5], [5.35, -1.05], [4.3, 0]], 0.12), dark, { top: P.alien });
  for (const s of [-1, 1]) {
    b.add(fin([[-1.7, 0], [0.15, 0], [1.1, 2.35], [0.35, 2.1]], 0.1), P.blue, { at: [s * 0.85, -0.4, 0], turn: [0, 0, -s * 1.95], top: dark });
    b.add(fin([[1.5, 0], [2.2, 0], [2.6, 0.8]], 0.06), dark, { at: [s * 0.35, -0.3, 0], turn: [0, 0, -s * 2.2] });
    b.add(new THREE.OctahedronGeometry(0.17), P.lantern, { at: [s * 0.79, 0.24, -3.05], scale: [0.6, 0.8, 1.2], glow: true });
    for (let i = 0; i < 4; i++) { // 鰓
      const z = -1.95 + i * 0.26;
      const [, w] = hull(z);
      b.add(new THREE.BoxGeometry(0.07, 0.72 - i * 0.05, 0.08), P.alien, { at: [s * w * 0.985, 0, z], turn: [0.2, 0, 0], glow: true });
    }
    // 身側的星座：光點之間用細線相連
    const stars = [[-0.7, 0.55], [0.1, 0.95], [0.7, 0.45], [1.5, 0.8], [2.4, 0.5], [3.4, 0.6]].map(([z, a]) => {
      const [, w, h, y] = hull(z);
      return [s * Math.cos(a) * w * 1.02, y + Math.sin(a) * h * 1.02, z];
    });
    stars.forEach((at, i) => {
      spark(b, at, i % 2 ? 0.1 : 0.15);
      if (i) rod(b, stars[i - 1], at, 0.028, P.alien, { sides: 3, glow: true });
    });
    rod(b, [0, -0.32, -3.98], [s * 0.6, -0.42, -3.1], 0.045, P.rockDark, { sides: 4 }); // 嘴
  }
  return bake(b, 0.95);
}
const shark = aliveMaterial("shark", /* glsl */ `
  void move(inout vec3 p, inout vec3 n) {
    ${PHASE}
    float reach = smoothstep(-3.0, 5.0, p.z);
    float wave = uSeaTime * 1.9 - p.z * 0.5 + phase;
    p.x += sin(wave) * reach * 0.85 + sin(uSeaTime * 1.9 + phase) * 0.12;
    n = normalize(vec3(n.x, n.y, n.z + n.x * cos(wave) * reach * 0.42));
    p.y += sin(uSeaTime * 0.45 + phase) * 0.22;
  }
`, { rim: 0.12, roughness: 0.6, foam: [0.6, 0] });

/* ---------- 成群 ---------- */

const SHAPES = {
  jelly: { make: jellyShape, material: jelly.material, tints: [P.coralCyan, P.coralPurple, P.coralPink, P.alien] },
  manta: { make: rayShape, material: manta.material, tints: [P.coralCyan, P.coralPurple, P.coralPink, P.blue] },
  shark: { make: sharkShape, material: shark.material, tints: [0xffffff] },
};
const shapes = {}; // 每種只做一次

let dotTexture;
function softDot() {
  if (dotTexture) return dotTexture;
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const x = c.getContext("2d");
  const fade = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  fade.addColorStop(0, "rgba(255,255,255,1)");
  fade.addColorStop(0.3, "rgba(255,255,255,0.35)");
  fade.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = fade;
  x.fillRect(0, 0, 64, 64);
  return (dotTexture = new THREE.CanvasTexture(c));
}

export function school(random) {
  const group = new THREE.Group();
  const roll = random();
  const kind = roll < 0.22 ? "shark" : roll < 0.55 ? "manta" : "jelly";
  const { make, material, tints } = SHAPES[kind];
  const main = tints[Math.floor(random() * tints.length)];
  const other = tints[Math.floor(random() * tints.length)];
  const count = { shark: 3, manta: 14, jelly: 22 }[kind];
  const animals = new THREE.InstancedMesh((shapes[kind] ??= make()), material, count);
  const spot = new THREE.Object3D();
  const color = new THREE.Color();
  for (let i = 0; i < count; i++) {
    let angle = random() * TAU;
    let away, y, size, turn;
    if (kind === "shark") { // 一大兩小，隔開繞圈
      angle = (i / count) * TAU + random() * 0.6;
      size = i ? 0.6 + random() * 0.2 : 1.15;
      away = i ? 11 + random() * 3 : 18;
      y = -1.75 * size; // 背鰭露出水面，身體在水下
      turn = -angle;
    } else if (kind === "manta") {
      away = 7 + random() * 12;
      y = 2.5 + random() * 6;
      size = 1 + random() * 0.9;
      turn = -angle; // 繞著中心盤旋
    } else {
      away = Math.sqrt(random()) * 20;
      size = 0.55 + random() * 1.1;
      y = -1.4 - size - random() * 5.5;
      turn = random() * TAU;
    }
    spot.position.set(Math.cos(angle) * away, y, Math.sin(angle) * away);
    spot.rotation.set(0, turn, 0);
    spot.scale.setScalar(size);
    spot.updateMatrix();
    animals.setMatrixAt(i, spot.matrix);
    animals.setColorAt(i, color.set(random() < 0.7 ? main : other));
  }
  animals.computeBoundingSphere();
  animals.boundingSphere.radius += 3; // 留給擺動的空間
  group.add(animals);

  const above = kind === "manta";
  const motes = new Float32Array(150 * 3);
  for (let i = 0; i < motes.length; i += 3) {
    const angle = random() * TAU;
    const away = Math.sqrt(random()) * 26;
    motes[i] = Math.cos(angle) * away;
    motes[i + 1] = above ? 0.3 + random() * 9 : -0.3 - random() * 6;
    motes[i + 2] = Math.sin(angle) * away;
  }
  const cloud = new THREE.Points(
    new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(motes, 3)),
    new THREE.PointsMaterial({ color: kind === "shark" ? P.alien : main, size: 0.45, map: softDot(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  cloud.renderOrder = above ? 3 : 1;
  group.add(cloud);

  const speed = { shark: 0.19, manta: 0.16, jelly: 0.015 }[kind];
  return { group, blocks: [], update: (t) => (group.rotation.y = t * speed) };
}
