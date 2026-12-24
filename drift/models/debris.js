// 漂在水面的一小群東西：木板、木箱、木桶、棕櫚葉、外星零件，各自隨波浮動
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { Build, PALETTE as P, TAU, roughen } from "./kit.js";
import { aliveMaterial, bake, rod, sheet } from "./alive.js";

// aFloat：這個頂點屬於哪一件東西（中心 x、z，搖晃的時間差，搖晃幅度）
const { material, shadow } = aliveMaterial("debris", /* glsl */ `
  attribute vec4 aFloat;
  void move(inout vec3 p, inout vec3 n) {
    float a = sin(uSeaTime * 0.9 + aFloat.z) * 0.12 * aFloat.w;
    float b = cos(uSeaTime * 0.7 + aFloat.z * 1.7) * 0.12 * aFloat.w;
    float c = sin(uSeaTime * 0.17 + aFloat.z * 2.3) * 0.35;
    mat3 roll = mat3(1.0, 0.0, 0.0, 0.0, cos(a), sin(a), 0.0, -sin(a), cos(a))
      * mat3(cos(b), sin(b), 0.0, -sin(b), cos(b), 0.0, 0.0, 0.0, 1.0)
      * mat3(cos(c), 0.0, -sin(c), 0.0, 1.0, 0.0, sin(c), 0.0, cos(c));
    vec3 center = vec3(aFloat.x, 0.0, aFloat.y);
    p = roll * (p - center) + center;
    p.y += sin(uSeaTime * 1.1 + aFloat.x * 0.5 + aFloat.y * 0.7) * 0.09;
    n = roll * n;
  }
`, { foam: [0.7, -0.06] });

const box = (b, at, scale, color, options) => b.add(new THREE.BoxGeometry(), color, { at, scale, ...options });

const ITEMS = {
  planks: { size: 1.5, make(b, random) {
    const n = 2 + Math.floor(random() * 2);
    for (let i = 0; i < n; i++) {
      const length = 2.1 + random() * 0.8;
      const z = (i - (n - 1) / 2) * 0.46;
      const x = (random() - 0.5) * 0.4;
      const g = roughen(new THREE.BoxGeometry(length, 0.15, 0.4, 3, 1, 1), 0.035, random() * 50);
      b.add(g, P.wood, { at: [x, 0.1, z], turn: [0, (random() - 0.5) * 0.1, 0], top: i % 2 ? P.woodLight : P.bamboo });
      for (const s of [-1, 1]) b.add(new THREE.CylinderGeometry(0.035, 0.035, 0.04, 5), P.rockDark, { at: [x + s * length * 0.4, 0.2, z] });
    }
    for (const s of [-0.55, 0.6]) box(b, [s, 0.21, 0], [0.13, 0.07, n * 0.46 + 0.05], P.rope);
  } },
  crate: { size: 1, make(b) {
    box(b, [0, 0.1, 0], [1, 0.95, 1], P.woodDark, { top: P.wood });
    for (const s of [-1, 1]) {
      for (const t of [-1, 1]) {
        box(b, [s * 0.46, 0.1, t * 0.46], [0.17, 1.08, 0.17], P.wood, { top: P.woodLight });
        box(b, [0, 0.1 + s * 0.46, t * 0.48], [0.8, 0.16, 0.13], P.woodLight);
        box(b, [t * 0.48, 0.1 + s * 0.46, 0], [0.13, 0.16, 0.8], P.woodLight);
      }
      box(b, [0, 0.1, s * 0.51], [1.02, 0.13, 0.06], P.bamboo, { turn: [0, 0, 0.75] });
      box(b, [s * 0.51, 0.1, 0], [0.06, 0.13, 1.02], P.bamboo, { turn: [0.75, 0, 0] });
    }
    for (const z of [-0.24, 0, 0.24]) box(b, [0, 0.58, z], [0.8, 0.06, 0.21], P.wood, { top: P.woodLight });
  } },
  barrel: { size: 1, make(b) {
    const lay = new THREE.Matrix4().makeRotationZ(Math.PI / 2).setPosition(0, 0.06, 0); // 橫躺
    const profile = [[0.36, -0.7], [0.46, -0.32], [0.49, 0], [0.46, 0.32], [0.36, 0.7]];
    for (let i = 0; i < 4; i++) {
      const [r0, y0] = profile[i], [r1, y1] = profile[i + 1];
      b.add(new THREE.CylinderGeometry(r1, r0, y1 - y0, 10), P.wood, { at: [0, (y0 + y1) / 2, 0], top: i % 2 ? P.woodLight : P.wood, matrix: lay });
    }
    for (const [y, r] of [[-0.52, 0.44], [-0.17, 0.5], [0.17, 0.5], [0.52, 0.44]]) {
      b.add(new THREE.CylinderGeometry(r, r, 0.09, 10), P.rust, { at: [0, y, 0], top: P.metal, matrix: lay });
    }
    b.add(new THREE.CylinderGeometry(0.08, 0.08, 0.1, 6), P.rope, { at: [0, 0.55, 0] });
  } },
  frond: { size: 1.7, make(b, random) {
    const bend = 0.3 + random() * 0.4;
    const spine = (v) => [bend * (v * v - 0.35), 0.1 + 0.2 * Math.sin(v * Math.PI), (v - 0.5) * 3];
    for (let i = 0; i < 4; i++) rod(b, spine(i / 4), spine((i + 1) / 4), 0.06 - i * 0.012, P.woodLight, { sides: 5, end: 0.05 - i * 0.012 });
    for (let i = 1; i <= 8; i++) {
      const v = i / 8.4;
      const length = 0.35 + 0.7 * Math.sin(Math.PI * (v * 0.8 + 0.12));
      for (const s of [-1, 1]) {
        const leaf = sheet(2, 2, (u, w) => [s * w * length, 0.05 - 0.13 * w * w - Math.abs(u - 0.5) * 0.08, (u - 0.5) * 0.26 * (1 - w * 0.95) + w * length * 0.5]);
        b.add(leaf, P.leafDark, { at: spine(v), top: i % 2 ? P.leaf : P.leafLight });
      }
    }
  } },
  machine: { size: 1.1, make(b, random) { // 外星零件：半沉的金屬環，核心還亮著
    const tilt = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(1.05, 0, 0.3)).setPosition(0, 0.3, 0);
    const n = 9;
    for (let i = 0; i < n - 2; i++) { // 少兩節，看得出是斷的
      const a = (i / n) * TAU;
      box(b, [Math.cos(a) * 0.7, Math.sin(a) * 0.7, 0], [0.32, 0.46, 0.34 + (i % 2) * 0.08], P.metal, { turn: [0, 0, a], top: i % 3 ? P.metal : P.rust, matrix: tilt });
      box(b, [Math.cos(a) * 0.52, Math.sin(a) * 0.52, 0], [0.05, 0.3, 0.12], P.alien, { turn: [0, 0, a], glow: true, matrix: tilt });
    }
    b.add(new THREE.OctahedronGeometry(0.26), P.alien, { at: [0, 0, 0], scale: [1, 1.4, 1], top: P.cloth, glow: true, matrix: tilt });
    for (const a of [0.7, 2.8, 3.5]) rod(b, [Math.cos(a) * 0.6, Math.sin(a) * 0.6, 0], [Math.cos(a) * 0.16, Math.sin(a) * 0.16, 0], 0.05, P.rust, { sides: 5, matrix: tilt });
  } },
  bundle: { size: 0.9, make(b, random) { // 用繩子綁起來的布包
    const color = [P.red, P.blue, P.cloth][Math.floor(random() * 3)];
    b.add(roughen(new THREE.IcosahedronGeometry(1, 1), 0.07, random() * 50), color, { at: [0, 0.12, 0], scale: [0.72, 0.46, 0.52], top: color === P.cloth ? P.rope : P.cloth });
    for (const s of [-0.26, 0.26]) b.add(new THREE.TorusGeometry(0.47, 0.045, 4, 10), P.rope, { at: [s, 0.12, 0], turn: [0, Math.PI / 2, 0], scale: [1.05, 1, 1] });
  } },
};

export function debris(random) {
  const names = ["planks", "crate", "barrel", "frond", "machine", "planks", "frond", "bundle"];
  const count = 6 + Math.floor(random() * 3);
  const parts = [];
  const spots = [];
  for (let i = 0; i < count; i++) {
    const { size, make } = ITEMS[names[i]];
    let spot = null;
    for (let tries = 0; tries < 60 && !spot; tries++) {
      const a = random() * TAU, away = Math.sqrt(random()) * (5 - size);
      const x = Math.cos(a) * away, z = Math.sin(a) * away;
      if (spots.every((s) => Math.hypot(s.x - x, s.z - z) > s.size + size)) spot = { x, z, size };
    }
    if (!spot) continue; // 擠不下就少一件，不要疊在一起
    spots.push(spot);
    const b = new Build();
    make(b, random);
    const g = bake(b);
    g.rotateY(random() * TAU).translate(spot.x, 0, spot.z);
    const n = g.attributes.position.count;
    const float = new Float32Array(n * 4);
    const phase = random() * TAU;
    const amount = size > 1.4 ? 0.45 : 1; // 長的東西搖得比較小
    for (let j = 0; j < n; j++) float.set([spot.x, spot.z, phase, amount], j * 4);
    g.setAttribute("aFloat", new THREE.BufferAttribute(float, 4));
    parts.push(g);
  }
  const mesh = new THREE.Mesh(mergeGeometries(parts), material);
  parts.forEach((g) => g.dispose());
  mesh.customDepthMaterial = shadow;
  mesh.castShadow = mesh.receiveShadow = true;
  const group = new THREE.Group();
  group.add(mesh);
  return { group, blocks: [], update() {} };
}
