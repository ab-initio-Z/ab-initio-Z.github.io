// 可以擺在星球上的東西。每種有幾個樣子，同樣子的一起畫（InstancedMesh）。
// 新增一種：在這裡或 models.js 加一筆，build 裡用 Build 把零件組起來，底部在 y = 0。
import * as THREE from "three";
import { Build, PALETTE as P, TAU, randomFrom, roughen } from "../drift/models/kit.js";
import { MODELS } from "./models.js";
import { SOLID, hasSea, radiusAt, seaRadius } from "./terrain.js";

export const MAX = 600; // 整顆星球最多幾個
const LOOKS = 3;

function frond(length, lift) {
  const points = [], faces = [];
  for (let j = 0; j <= 5; j++) {
    const u = j / 5, w = [0.04, 0.29, 0.37, 0.32, 0.19, 0.01][j];
    for (let i = -1; i <= 1; i++) points.push(i * w, lift * u - 2.5 * u * u - Math.abs(i) * w * 0.48, u * length);
    if (j) for (let k = j * 3 - 3; k < j * 3 - 1; k++) faces.push(k, k + 3, k + 1, k + 1, k + 3, k + 4);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  g.setIndex([...faces, ...faces.slice().reverse()]);
  return g;
}

const stone = (b, random, at, scale, top = P.rock) =>
  b.add(roughen(new THREE.IcosahedronGeometry(1, 1), 0.09, random() * 100), P.rockDark, { at, scale, top, turn: [0, random() * TAU, 0] });
const pole = (b, x, y0, y1, z, r = 0.1) =>
  b.add(new THREE.CylinderGeometry(r * 0.85, r, y1 - y0, 7), P.woodDark, { at: [x, (y0 + y1) / 2, z], top: P.wood });

// radius：大約佔多大；dry：只能放在陸地上；level：固定在海面上這麼高，不跟著地面
export const KINDS = {
  palm: { name: "椰子樹", radius: 1.5, dry: true, build(b, random) {
    const h = 3.6 + random() * 2, bend = 0.4 + random() * 0.8;
    for (let j = 0; j < 7; j++) {
      const x = bend * (j / 7) ** 2, dx = bend * (2 * j + 1) / 49, w = 0.28 - j * 0.018;
      b.add(new THREE.CylinderGeometry(w - 0.04, w, Math.hypot(h / 7, dx) + 0.09, 7), P.woodDark,
        { at: [x + dx / 2, (j + 0.5) * h / 7, 0], turn: [0, 0, -Math.atan2(dx, h / 7)], top: P.woodLight });
    }
    for (let j = 0; j < 10; j++) b.add(frond(2 + random() * 0.8, j % 2 ? 1.6 : 2.9), P.leafDark,
      { at: [bend, h, 0], turn: [0, j * TAU / 10, 0], top: j % 2 ? P.leaf : P.leafLight });
    for (let j = 0; j < 3; j++) b.add(new THREE.DodecahedronGeometry(0.22), P.woodDark,
      { at: [bend + 0.21 * Math.sin(j * TAU / 3), h - 0.16, 0.21 * Math.cos(j * TAU / 3)], top: P.bamboo });
  } },
  bamboo: { name: "竹叢", radius: 1.1, dry: true, build(b, random) {
    for (let j = 0; j < 6; j++) {
      const h = 2.6 + random() * 3, a = j * TAU / 6, far = 0.2 + random() * 0.45, lean = random() * 0.14;
      const matrix = new THREE.Matrix4().makeRotationY(a)
        .multiply(new THREE.Matrix4().makeTranslation(0, -0.1, far)).multiply(new THREE.Matrix4().makeRotationX(lean));
      b.add(new THREE.CylinderGeometry(0.05, 0.09, h, 6), P.leafDark, { matrix, at: [0, h / 2, 0], top: P.leafLight });
      for (let k = 1; k <= 4; k++) {
        const y = h * k / 4;
        b.add(new THREE.CylinderGeometry(0.09, 0.1, 0.07, 6), P.bamboo, { matrix, at: [0, y - 0.05, 0], top: P.leaf });
        if (k > 1) for (const s of [-1, 1]) b.add(new THREE.OctahedronGeometry(), P.leafDark,
          { matrix, at: [s * 0.3, y + 0.12, 0], turn: [0, k, -s * 1.06], scale: [0.11, 0.46, 0.1], top: P.leafLight });
      }
    }
  } },
  bush: { name: "灌木", radius: 0.8, dry: true, build(b, random) {
    for (let j = 0; j < 4; j++) b.add(roughen(new THREE.IcosahedronGeometry(1, 1), 0.08, random() * 100), P.leafDark, {
      at: [0.42 * Math.sin(j * 1.7), 0.3, 0.42 * Math.cos(j * 1.7)], scale: [0.55, 0.45 + random() * 0.4, 0.55], top: j % 2 ? P.leafLight : P.leaf });
  } },
  flowers: { name: "花草", radius: 0.5, dry: true, build(b, random) {
    const petal = [P.coralPink, P.coralYellow, P.coralPurple][Math.floor(random() * 3)];
    for (let j = 0; j < 9; j++) {
      const a = j * TAU / 9;
      b.add(new THREE.OctahedronGeometry().scale(0.09, 0.3 + random() * 0.25, 0.05).rotateX(0.55), P.leafDark,
        { at: [0.2 * Math.sin(a), 0.2, 0.2 * Math.cos(a)], turn: [0, a, 0], top: j % 2 ? P.leafLight : P.grass });
    }
    for (let j = 0; j < 3; j++) {
      const x = 0.24 * Math.sin(j * 2.1), z = 0.24 * Math.cos(j * 2.1), y = 0.5 + random() * 0.25;
      b.add(new THREE.CylinderGeometry(0.025, 0.03, y, 5), P.leaf, { at: [x, y / 2, z] });
      b.add(new THREE.OctahedronGeometry(0.15), petal, { at: [x, y, z], scale: [1, 0.55, 1], top: P.cloth });
    }
  } },
  rock: { name: "岩石", radius: 1, build(b, random) {
    stone(b, random, [0, 0.35, 0], [0.95, 0.75, 0.8]);
    stone(b, random, [0.75, 0.12, 0.35], [0.45, 0.38, 0.5], P.sand);
  } },
  crag: { name: "高岩柱", radius: 1.9, build(b, random) {
    const h = 3 + random() * 1.8;
    stone(b, random, [0, h * 0.55, 0], [1.25, h, 1.1]);
    stone(b, random, [1.05, h * 0.25, 0.4], [0.85, h * 0.55, 0.8], P.sand);
    stone(b, random, [-0.9, h * 0.15, -0.6], [0.75, h * 0.4, 0.8]);
  } },
  crystal: { name: "發光水晶", radius: 0.8, build(b, random) {
    stone(b, random, [0, 0, 0], [0.8, 0.3, 0.75]);
    for (let j = 0; j < 5; j++) {
      const a = j * TAU / 5 + random(), h = j ? 0.5 + random() * 0.6 : 1.3 + random() * 0.4, out = j ? 0.36 : 0;
      b.add(new THREE.OctahedronGeometry(1), P.coralCyan, { at: [out * Math.sin(a), h * 0.65, out * Math.cos(a)],
        turn: [out * Math.cos(a), 0, -out * Math.sin(a)], scale: [0.17, h, 0.17], top: P.alien, glow: true });
    }
  } },
  lantern: { name: "掛燈", radius: 0.6, dry: true, build(b) {
    pole(b, 0, -0.5, 3, 0, 0.13);
    b.add(new THREE.BoxGeometry(1.1, 0.12, 0.13), P.wood, { at: [0.4, 2.8, 0] });
    b.add(new THREE.CylinderGeometry(0.03, 0.03, 0.3, 5), P.rope, { at: [0.78, 2.6, 0] });
    b.add(new THREE.ConeGeometry(0.4, 0.3, 6), P.red, { at: [0.78, 2.4, 0] });
    b.add(new THREE.CylinderGeometry(0.23, 0.2, 0.46, 6), P.lantern, { at: [0.78, 2.03, 0], glow: true });
    b.add(new THREE.CylinderGeometry(0.25, 0.14, 0.15, 6), P.woodDark, { at: [0.78, 1.73, 0] });
  } },
  hut: { name: "小屋", radius: 2.8, dry: true, build(b, random) {
    for (const x of [-1.6, 1.6]) for (const z of [-1.4, 1.4]) pole(b, x, -2, 3, z, 0.14);
    for (let j = 0; j < 9; j++) b.add(new THREE.BoxGeometry(0.42, 0.12, 3.5), j % 2 ? P.wood : P.woodLight, { at: [-1.8 + j * 0.45, 0.6, 0] });
    for (let j = 0; j < 8; j++) b.add(new THREE.BoxGeometry(0.4, 2.2, 0.09), j % 3 ? P.wood : P.woodDark, { at: [-1.45 + j * 0.415, 1.75, -1.42] });
    for (const x of [-1.6, 1.6]) for (let j = 0; j < 6; j++)
      b.add(new THREE.BoxGeometry(0.09, 2.2, 0.42), j % 2 ? P.wood : P.woodLight, { at: [x, 1.75, -1.15 + j * 0.44] });
    for (const s of [-1, 1]) for (let j = 0; j < 4; j++) b.add(new THREE.BoxGeometry(4.3, 0.14, 0.75), j % 2 ? P.leafDark : P.leaf,
      { at: [0, 4.05 - j * 0.4, s * (0.28 + j * 0.52)], turn: [s * 0.65, 0, 0], top: P.leafLight });
    b.add(new THREE.CylinderGeometry(0.1, 0.1, 4.5, 6), P.bamboo, { at: [0, 4.3, 0], turn: [0, 0, Math.PI / 2] });
    b.add(new THREE.BoxGeometry(1.1, 1.2, 0.05), [P.red, P.blue, P.cloth][Math.floor(random() * 3)], { at: [-0.95, 2.2, 1.45] });
    for (let j = 0; j < 2; j++) b.add(new THREE.BoxGeometry(1.2, 0.1, 0.35), P.wood, { at: [0.7, 0.38 - j * 0.25, 1.95 + j * 0.35] });
    b.add(new THREE.CylinderGeometry(0.16, 0.14, 0.32, 6), P.lantern, { at: [0.7, 2.55, 1.2], glow: true });
  } },
  dock: { name: "碼頭", radius: 2.4, level: 0.55, build(b) {
    for (let j = 0; j < 14; j++) b.add(new THREE.BoxGeometry(1.8, 0.12, 0.42), j % 3 ? P.wood : P.woodLight, { at: [0, 0.1, -3.2 + j * 0.49], turn: [0, Math.sin(j * 7) * 0.03, 0] });
    for (const x of [-0.95, 0.95]) for (const z of [-3, 0, 3]) pole(b, x, -5, 0.8, z, 0.13);
    for (const x of [-0.75, 0.75]) b.add(new THREE.BoxGeometry(0.14, 0.16, 6.8), P.woodDark, { at: [x, -0.04, 0] });
  } },
  ...MODELS,
};

export let items = []; // { kind, x, y, z, turn, size, look }，x y z 是從球心出去的方向，長度 1
export const setItems = (list) => (items = list);
export const group = new THREE.Group();
const batches = {}; // kind → 每個樣子的 InstancedMesh 陣列

for (const [n, [kind, info]] of Object.entries(KINDS).entries()) {
  batches[kind] = Array.from({ length: LOOKS }, (_, look) => {
    const b = new Build();
    info.build(b, randomFrom(n * 100 + look + 1));
    return b.group().children.map((part) => {
      const mesh = new THREE.InstancedMesh(part.geometry, part.castShadow ? SOLID : part.material, MAX);
      mesh.castShadow = part.castShadow;
      mesh.receiveShadow = part.receiveShadow;
      mesh.frustumCulled = false;
      mesh.count = 0;
      mesh.userData.items = [];
      group.add(mesh);
      return mesh;
    });
  });
}
export const looks = LOOKS;

const placer = new THREE.Object3D();
const UP = new THREE.Vector3(0, 1, 0);
const out = new THREE.Vector3();
const spin = new THREE.Quaternion();
// 站在球面上：頭朝外，再繞著自己轉 turn
export function place(item, target = placer) {
  out.set(item.x, item.y, item.z);
  const { level } = KINDS[item.kind];
  const r = level !== undefined && hasSea() ? seaRadius() + level : radiusAt(out) - 0.05;
  target.quaternion.setFromUnitVectors(UP, out).multiply(spin.setFromAxisAngle(UP, item.turn));
  target.position.copy(out).multiplyScalar(r);
  target.scale.setScalar(item.size);
  target.updateMatrix();
  return target;
}

// 把 items 的位置寫進畫面
export function sync() {
  for (const mesh of group.children) { mesh.count = 0; mesh.userData.items.length = 0; }
  for (const item of items) {
    place(item);
    for (const mesh of batches[item.kind][item.look]) {
      mesh.setMatrixAt(mesh.count++, placer.matrix);
      mesh.userData.items.push(item);
    }
  }
  for (const mesh of group.children) {
    mesh.visible = mesh.count > 0;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.boundingSphere = null; // 點選時重新計算
  }
}

export function pick(raycaster) {
  const found = raycaster.intersectObjects(group.children.filter((m) => m.visible), false)[0];
  return found ? found.object.userData.items[found.instanceId] : null;
}

// 匯出用：每個東西各是一個獨立物件，在 Blender 裡可以單獨移動
export function separate(solid, glow) {
  return items.map((item, n) => {
    const holder = place(item, new THREE.Group());
    holder.name = `${item.kind}_${n + 1}`;
    for (const mesh of batches[item.kind][item.look]) {
      mesh.userData.plain ??= (() => {
        const g = new THREE.BufferGeometry();
        for (const name of ["position", "normal", "color"]) g.setAttribute(name, mesh.geometry.attributes[name]);
        return g;
      })();
      holder.add(new THREE.Mesh(mesh.userData.plain, mesh.castShadow ? solid : glow));
    }
    return holder;
  });
}
