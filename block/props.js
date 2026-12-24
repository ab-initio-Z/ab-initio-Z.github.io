// 擺在地塊上的東西。種類和模型在 planet/kinds.js，這裡負責擺放、點選和匯出。
import * as THREE from "three";
import { Build, PALETTE, randomFrom } from "../drift/models/kit.js";
import { KINDS } from "../planet/kinds.js";
import { PLANT, SOLID, colors, heightAt, shape } from "./terrain.js";

export { KINDS };
export const MAX = 600;
export const LOOKS = 3;
export let items = []; // { kind, x, z, turn, size, look, auto }。x、z 是邊長的幾倍；auto 是自動擺的，換風格時會重擺
export const setItems = (list) => (items = list);
export const group = new THREE.Group();
const batches = {};

for (const [n, [kind, info]] of Object.entries(KINDS).entries()) batches[kind] = Array.from({ length: LOOKS }, (_, look) => {
  const b = new Build();
  info.build(b, randomFrom(n * 100 + look + 1));
  return b.group().children.map((part) => {
    const mesh = new THREE.InstancedMesh(part.geometry, part.castShadow ? SOLID : part.material, MAX);
    mesh.castShadow = part.castShadow;
    mesh.receiveShadow = part.receiveShadow;
    mesh.frustumCulled = false;
    mesh.count = 0;
    mesh.userData.items = [];
    mesh.userData.kind = kind;
    if (part.castShadow) mesh.userData.colors = part.geometry.attributes.color.array.slice(); // 原本的顏色，調色時從這裡算
    group.add(mesh);
    return mesh;
  });
});

// 綠葉換成植物的顏色，石頭換成岩壁的顏色，深淺保留
const STONES = ["rock", "crag", "crystal"];
const light = (r, g, b) => 0.21 * r + 0.72 * g + 0.07 * b;
let tinted = "";
export function tint() {
  const key = colors.leaf + colors.rock;
  if (key === tinted) return;
  tinted = key;
  const paint = (to, from) => {
    const a = new THREE.Color(to), b = new THREE.Color(from), bright = light(b.r, b.g, b.b);
    const much = Math.min(1, Math.hypot(a.r - b.r, a.g - b.g, a.b - b.b) * 10); // 和原本一樣時完全不變
    return (list, k) => {
      const [r, g, blue] = [list[k], list[k + 1], list[k + 2]], by = THREE.MathUtils.clamp(light(r, g, blue) / bright, 0.3, 1.7);
      return [r + (a.r * by - r) * much, g + (a.g * by - g) * much, blue + (a.b * by - blue) * much];
    };
  };
  const leaf = paint(colors.leaf, PLANT), rock = paint(colors.rock, PALETTE.rock);
  for (const mesh of group.children) {
    const from = mesh.userData.colors, to = mesh.geometry.attributes.color, stone = STONES.includes(mesh.userData.kind);
    if (!from) continue;
    for (let k = 0; k < from.length; k += 3) {
      if (stone) to.array.set(rock(from, k), k);
      else if (from[k + 1] > from[k] * 1.15 && from[k + 1] > from[k + 2] * 1.3) to.array.set(leaf(from, k), k);
    }
    to.needsUpdate = true;
  }
}

const placer = new THREE.Object3D();
export function place(item, target = placer) {
  const { level } = KINDS[item.kind], S = shape.side;
  const y = level !== undefined && shape.water ? shape.sea * S + level : heightAt(item.x, item.z) * S - 0.05;
  target.position.set(item.x * S, y, item.z * S);
  target.rotation.set(0, item.turn, 0);
  target.scale.setScalar(item.size);
  target.updateMatrix();
  return target;
}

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
