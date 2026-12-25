// 發光的生物群（沿用舊版的光魟和水母，改成在太空裡飛），以及散在四周的碎石
import * as THREE from "three";
import { TAU, randomFrom } from "../drift/models/kit.js";
import { school } from "../drift/models/creatures.js";
import { stonesV6 } from "../drift/models/asteroid-v6.js";
import { dry } from "./dry.js";

// school 用第一個隨機數決定種類：這裡固定成想要的那一種
const only = (first, random) => { let used = false; return () => (used ? random() : ((used = true), first)); };

function herd(list) {
  const group = new THREE.Group();
  for (const { made, at, scale } of list) {
    dry(made.group, 0.25);
    made.group.position.set(...at);
    made.group.scale.setScalar(scale);
    group.add(made.group);
  }
  return { group, walls: [], update: (t) => list.forEach(({ made }) => made.update(t)) };
}

// 光魟：在頭頂上盤旋
export function* manta({ seed }) {
  const random = randomFrom(seed), list = [];
  for (const [at, scale] of [[[-6, 7, 0], 1.5], [[24, 13, -34], 2.1], [[-38, 3, -26], 1.7], [[10, 26, -70], 2.8]]) {
    list.push({ made: school(only(0.4, random), null), at, scale });
    yield;
  }
  return herd(list);
}

// 水母：從行動平面下面一路浮到上面，漂浮物從中間穿過
export function* jelly({ seed }) {
  const random = randomFrom(seed), list = [];
  for (const [at, scale] of [[[-34, 9, -8], 1.5], [[33, 2, -30], 1.7], [[-46, -8, -62], 2.4], [[4, -9, 6], 1.2], [[40, 18, 34], 1.9], [[8, 34, -48], 2.2]]) {
    list.push({ made: school(only(0.9, random), null), at, scale });
    yield;
  }
  return herd(list);
}

/* ---------- 碎石：每 300 公尺一批，離漂浮物有一段距離 ---------- */

export const BRIGHT = new THREE.Color(5.2, 5.4, 6);
export const STONES_EVERY = 300;
export function* stones({ seed, avoid }) { // avoid：不要放石頭的地方，圓形
  const all = stonesV6(), random = randomFrom(seed * 31 + 5), lists = new Map(), group = new THREE.Group();
  for (let i = 0; i < 130; i++) {
    const big = i < 34, choices = all.filter((s) => !s.small === big), shape = choices[Math.floor(random() * choices.length)];
    const size = big ? 1.6 + 15 * random() ** 3.5 : 0.25 + 1.3 * random() ** 2, side = random() < 0.5 ? -1 : 1;
    const away = 26 + size * 3 + 190 * random() ** 1.5;
    const at = new THREE.Vector3(side * away, (random() - 0.55) * (50 + away * 0.8), (random() - 0.5) * STONES_EVERY);
    if (avoid.some((a) => Math.hypot(at.x - a.x, at.z - a.z) < a.r + size)) continue;
    if (!lists.has(shape)) lists.set(shape, []);
    lists.get(shape).push({
      at, size, start: new THREE.Quaternion().setFromEuler(new THREE.Euler(random() * TAU, random() * TAU, random() * TAU)),
      axis: new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).normalize(), speed: (0.02 + random() * 0.06) / Math.sqrt(Math.max(size, 0.3)),
    });
  }
  yield;
  const spin = new THREE.Quaternion(), matrix = new THREE.Matrix4(), scale = new THREE.Vector3();
  const meshes = [...lists].map(([shape, list]) => {
    const parts = shape.parts.map(({ geometry, material, glow }) => {
      const mesh = new THREE.InstancedMesh(geometry, material, list.length);
      if (!glow) list.forEach((_, i) => mesh.setColorAt(i, BRIGHT));
      mesh.userData.keep = true;
      group.add(mesh);
      return mesh;
    });
    for (const part of parts.slice(1)) part.instanceMatrix = parts[0].instanceMatrix; // 裂縫和水晶跟著石頭動
    return { parts, list };
  });
  const update = (t) => {
    for (const { parts, list } of meshes) {
      list.forEach((s, i) => parts[0].setMatrixAt(i, matrix.compose(s.at, spin.setFromAxisAngle(s.axis, t * s.speed).multiply(s.start), scale.setScalar(s.size))));
      parts[0].instanceMatrix.needsUpdate = true;
    }
  };
  update(0);
  for (const { parts } of meshes) {
    parts[0].computeBoundingSphere();
    for (const part of parts) part.boundingSphere = parts[0].boundingSphere;
  }
  return { group: dry(group), walls: [], update };
}
