// 隕石帶：一長條彎彎的石頭，緩緩轉動地沉在水面下，從木筏上往下看得到
import * as THREE from "three";
import { TAU } from "./kit.js";
import { stonesV6 } from "./asteroid-v6.js";

const BRIGHT = new THREE.Color(14, 14.5, 16); // 石頭本身很深，整個場景又很暗，要調亮才看得出顏色

// 依原本場景裡的比例挑一種
function picker(list, random) {
  const total = list.reduce((sum, s) => sum + s.used, 0);
  return () => {
    let left = random() * total;
    return list.find((s) => (left -= s.used) < 0) ?? list[0];
  };
}

export function belt(random) {
  const all = stonesV6();
  const big = picker(all.filter((s) => !s.small), random), small = picker(all.filter((s) => s.small), random);
  const group = new THREE.Group();
  const R = 230 + random() * 120, sweep = 1.7 + random() * 0.5, turn = (random() - 0.5) * 1.2, depth = 26 + random() * 8;
  const spread = () => (random() + random() + random() - 1.5) / 1.5; // 中間密、兩邊疏
  const middle = new THREE.Vector3(Math.cos(turn + Math.PI / 2) * R, 0, Math.sin(turn + Math.PI / 2) * R);

  function place(size) {
    const k = random() - 0.5;
    const a = turn + Math.PI / 2 + k * sweep;
    const r = R + spread() * 48;
    const y = -depth + Math.sin(k * 5 + turn) * 8 + spread() * 18;
    return new THREE.Vector3(Math.cos(a) * r - middle.x, Math.min(y, -5 - size * 1.3), Math.sin(a) * r - middle.z);
  }

  const lists = new Map(); // 形狀 → 石頭
  const add = (shape, at, size) => {
    if (!lists.has(shape)) lists.set(shape, []);
    lists.get(shape).push({
      at, size,
      start: new THREE.Quaternion().setFromEuler(new THREE.Euler(random() * TAU, random() * TAU, random() * TAU)),
      axis: new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).normalize(),
      speed: (0.015 + random() * 0.05) / Math.sqrt(Math.max(size, 0.3)), phase: random() * TAU,
    });
  };
  for (let i = 0; i < 36; i++) {
    const size = 1.6 + 8.5 * random() ** 3.2;
    add(big(), place(size), size);
  }
  for (let i = 0; i < 240; i++) {
    const size = 0.18 + 1.3 * random() ** 3;
    add(small(), place(size), size);
  }

  const meshes = [...lists].map(([shape, stones]) => {
    const [mesh, ...glows] = shape.parts.map(({ geometry, material, glow }) => {
      const part = new THREE.InstancedMesh(geometry, material, stones.length);
      part.castShadow = part.receiveShadow = !glow && !shape.small;
      if (!glow) stones.forEach((_, i) => part.setColorAt(i, BRIGHT));
      group.add(part);
      return part;
    });
    for (const part of glows) part.instanceMatrix = mesh.instanceMatrix; // 裂縫和水晶跟著石頭動
    return { mesh, glows, stones };
  });

  const at = new THREE.Vector3(), scale = new THREE.Vector3();
  const spin = new THREE.Quaternion(), matrix = new THREE.Matrix4();
  function update(t) {
    for (const { mesh, stones } of meshes) {
      stones.forEach((s, i) => {
        spin.setFromAxisAngle(s.axis, t * s.speed).multiply(s.start);
        at.copy(s.at);
        at.y += Math.sin(t * 0.25 + s.phase) * 0.6;
        mesh.setMatrixAt(i, matrix.compose(at, spin, scale.setScalar(s.size)));
      });
      mesh.instanceMatrix.needsUpdate = true;
    }
  }
  update(0);
  for (const { mesh, glows } of meshes) {
    mesh.computeBoundingSphere();
    mesh.boundingSphere.radius += 2;
    for (const part of glows) part.boundingSphere = mesh.boundingSphere;
  }
  return { group, blocks: [], update };
}
