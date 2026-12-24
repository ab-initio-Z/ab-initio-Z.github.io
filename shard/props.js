// 擺在殘骸上的東西。種類和模型在 kinds.js，這裡負責擺放、點選、換色和匯出。
import * as THREE from "three";
import { Build, randomFrom } from "../drift/models/kit.js";
import { GROUPS, KINDS } from "./kinds.js";
import { MANA, SOLID, colors, heightAt, shape, solidAt, surfaceAt } from "./terrain.js";

export { GROUPS, KINDS };
export const MAX = 600;
export const LOOKS = 3;
export const LIFT = 25; // 漂浮的東西最高、最低離地表幾公尺
export let items = []; // { kind, x, z, turn, size, look, lift, auto }。x、z 是邊長的幾倍；lift 是公尺；auto 是自動擺的，換風格時會重擺
export const setItems = (list) => (items = list);
export const floats = (kind) => KINDS[kind].lift !== undefined;
export const group = new THREE.Group();
const batches = {};

for (const [n, [kind, info]] of Object.entries(KINDS).entries()) batches[kind] = Array.from({ length: LOOKS }, (_, look) => {
  const b = new Build();
  info.build(b, randomFrom(n * 100 + look + 1));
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

// 把 kinds.js 的記號（只有一個通道有值）換成目前風格的顏色。1.8 和 kinds.js 的 channel 相同
let tinted = "";
export function tint() {
  const key = colors.rock + colors.ruin + colors.mana;
  if (key === tinted) return;
  tinted = key;
  const tones = [colors.rock, colors.ruin, colors.mana].map((hex) => new THREE.Color(hex));
  for (const mesh of group.children) {
    const from = mesh.userData.colors, to = mesh.geometry.attributes.color;
    for (let k = 0; k < from.length; k += 3) {
      const which = [0, 1, 2].filter((n) => from[k + n] > 1e-4);
      if (which.length !== 1) continue;
      const tone = tones[which[0]], light = from[k + which[0]] * 1.8;
      to.array[k] = tone.r * light; to.array[k + 1] = tone.g * light; to.array[k + 2] = tone.b * light;
    }
    to.needsUpdate = true;
  }
}

const placer = new THREE.Object3D(), UP = new THREE.Vector3(0, 1, 0), slope = new THREE.Vector3(), spin = new THREE.Quaternion();
export function place(item, target = placer) {
  const S = shape.side, { x, z, kind, size } = item;
  target.position.set(x * S, floats(kind) ? surfaceAt(x, z) * S + item.lift : heightAt(x, z) * S - 0.05, z * S);
  slope.copy(UP);
  if (KINDS[kind].flat) { // 平的東西順著地面傾斜，才不會一半埋在土裡
    const far = KINDS[kind].radius * size * 0.7 / S;
    slope.set(heightAt(x - far, z) - heightAt(x + far, z), far * 2, heightAt(x, z - far) - heightAt(x, z + far)).normalize();
  }
  target.quaternion.setFromUnitVectors(UP, slope).multiply(spin.setFromAxisAngle(UP, item.turn));
  target.scale.setScalar(size);
  target.updateMatrix();
  return target;
}

// 腳下有岩石才站得住。漂浮的東西哪裡都可以
export const stands = (kind, x, z) => floats(kind) || solidAt(x, z);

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
