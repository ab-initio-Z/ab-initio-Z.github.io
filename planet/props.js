// 擺在星球上的東西。每種有幾個樣子，同樣子的一起畫（InstancedMesh）。種類在 kinds.js。
import * as THREE from "three";
import { Build, randomFrom } from "../drift/models/kit.js";
import { KINDS } from "./kinds.js";
import { SOLID, hasSea, radiusAt, seaRadius } from "./terrain.js";

export const MAX = 600; // 整顆星球最多幾個
const LOOKS = 3;

export { KINDS };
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
