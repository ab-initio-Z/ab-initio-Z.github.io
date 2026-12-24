// 隕石帶：一長條彎彎的石頭，緩緩轉動地飄在海面上空，有幾顆落在水裡
import * as THREE from "three";
import { Build, TAU, randomFrom, roughen } from "./kit.js";
import { KIND } from "./surface.js";
import { asteroid } from "./asteroid.js";

const TONES = ["orange", "sand", "rust", "orange", "sand", "blue"];
const SMALL = [[0xd98a4e, 0xe9a569], [0xb85c38, 0xcf7850], [0xd6a45c, 0xe8c07e], [0x7fa9c0, 0xa3c8da]];

// 形狀只做一次，每條隕石帶共用
let shapes = null;
function prepare() {
  const big = [];
  for (let i = 0; i < 9; i++) big.push(asteroid(randomFrom(i * 17 + 3), { tone: TONES[i % 6], crystals: i === 1 || i === 6 }).group.children[0]);
  const small = SMALL.map(([color, top], i) => new Build()
    .add(roughen(new THREE.DodecahedronGeometry(1, 0), 0.16, i + 1), color, { top, kind: KIND.plain, scale: [1, 0.72, 0.84] }).group().children[0]);
  return { big, small };
}

export function belt(random) {
  shapes ??= prepare();
  const group = new THREE.Group();
  const blocks = [];
  const R = 230 + random() * 120, sweep = 1.7 + random() * 0.5, turn = (random() - 0.5) * 1.2, height = 46 + random() * 16;
  const spread = () => (random() + random() + random() - 1.5) / 1.5; // 中間密、兩邊疏
  const middle = new THREE.Vector3(Math.cos(turn + Math.PI / 2) * R, 0, Math.sin(turn + Math.PI / 2) * R);

  function place(size) {
    const k = random() - 0.5;
    const a = turn + Math.PI / 2 + k * sweep;
    const r = R + spread() * 48;
    const y = height + Math.sin(k * 5 + turn) * 18 + spread() * 24;
    return new THREE.Vector3(Math.cos(a) * r - middle.x, Math.max(y, 20 + size * 1.5), Math.sin(a) * r - middle.z);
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
  const pick = (from) => from[Math.floor(random() * from.length)];
  for (let i = 0; i < 84; i++) {
    const size = 1.6 + 8.5 * random() ** 3.2;
    add(pick(shapes.big), place(size), size);
  }
  for (let i = 0; i < 950; i++) {
    const size = 0.18 + 1.3 * random() ** 3;
    add(random() < 0.13 ? shapes.small[3] : shapes.small[Math.floor(random() * 3)], place(size), size);
  }
  for (let i = 0; i < 4; i++) { // 落在水裡的
    const size = 2.5 + random() * 3.5;
    const at = place(size).setY(size * 0.12);
    add(pick(shapes.big), at, size);
    blocks.push({ x: at.x, z: at.z, r: size * 0.95 });
  }

  const meshes = [...lists].map(([shape, stones]) => {
    const mesh = new THREE.InstancedMesh(shape.geometry, shape.material, stones.length);
    mesh.castShadow = mesh.receiveShadow = shapes.big.includes(shape);
    group.add(mesh);
    return { mesh, stones };
  });

  const at = new THREE.Vector3(), scale = new THREE.Vector3();
  const spin = new THREE.Quaternion(), matrix = new THREE.Matrix4();
  function update(t) {
    for (const { mesh, stones } of meshes) {
      stones.forEach((s, i) => {
        spin.setFromAxisAngle(s.axis, t * s.speed).multiply(s.start);
        at.copy(s.at);
        at.y += Math.sin(t * 0.25 + s.phase) * (s.at.y < 10 ? 0.12 : 0.6);
        mesh.setMatrixAt(i, matrix.compose(at, spin, scale.setScalar(s.size)));
      });
      mesh.instanceMatrix.needsUpdate = true;
    }
  }
  update(0);
  for (const { mesh } of meshes) {
    mesh.computeBoundingSphere();
    mesh.boundingSphere.radius += 2;
  }
  return { group, blocks, update };
}
