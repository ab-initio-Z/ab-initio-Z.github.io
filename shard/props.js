// 擺在殘骸上的東西。種類和模型在 kinds.js，這裡負責擺放、點選、換色和匯出。
import * as THREE from "three";
import { Build, randomFrom } from "../drift/models/kit.js";
import { GROUPS, KINDS } from "./kinds.js";
import { LOOKS, dye, floats, place, seedOf } from "./placing.js";
import { MANA, SOLID, colors, solidAt } from "./terrain.js";

export { GROUPS, KINDS, LOOKS, floats, place };
export const MAX = 600;
export const LIFT = 25; // 漂浮的東西最高、最低離地表幾公尺
export let items = []; // { kind, x, z, turn, size, look, lift, auto }。x、z 是邊長的幾倍；lift 是公尺；auto 是自動擺的，換風格時會重擺
export const setItems = (list) => (items = list);
export const group = new THREE.Group();
const batches = {};

for (const [kind, info] of Object.entries(KINDS)) batches[kind] = Array.from({ length: LOOKS }, (_, look) => {
  const b = new Build();
  info.build(b, randomFrom(seedOf(kind, look)));
  return b.group().children.map((part) => {
    const glow = !part.castShadow;
    const mesh = new THREE.InstancedMesh(part.geometry, glow ? MANA : SOLID, MAX);
    mesh.castShadow = mesh.receiveShadow = !glow;
    mesh.frustumCulled = false;
    mesh.count = 0;
    mesh.userData = { items: [], glow, colors: part.geometry.attributes.color.array.slice() }; // 原本的記號，換色時從這裡算
    group.add(mesh);
    return mesh;
  });
});

let tinted = "";
export function tint() {
  const key = colors.rock + colors.ruin + colors.mana;
  if (key === tinted) return;
  tinted = key;
  for (const mesh of group.children) {
    const to = mesh.geometry.attributes.color;
    dye(mesh.userData.colors, to.array, colors);
    to.needsUpdate = true;
  }
}

// 腳下有岩石才站得住。漂浮的東西哪裡都可以
export const stands = (kind, x, z) => floats(kind) || solidAt(x, z);

export function sync() {
  for (const mesh of group.children) { mesh.count = 0; mesh.userData.items.length = 0; }
  for (const item of items) {
    const { matrix } = place(item);
    for (const mesh of batches[item.kind][item.look]) {
      mesh.setMatrixAt(mesh.count++, matrix);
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
  return found ? { item: found.object.userData.items[found.instanceId], distance: found.distance } : null;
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
      holder.add(new THREE.Mesh(mesh.userData.plain, mesh.userData.glow ? glow : solid));
    }
    return holder;
  });
}
