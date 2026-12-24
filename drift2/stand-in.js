// 代替品：等 2 號的 props/crop.js 和 finale.js 做好就換掉，這個檔案會刪除。接口和正式的一樣
import * as THREE from "three";
import { Build, PALETTE as P, roughen } from "../drift/models/kit.js";
import { DECK, TREE } from "./home.js";
import { AMBER, AMBER_LIGHT, done } from "./props/common.js";

// 作物：grow(k)，k 從 0（剛種下）到 1（可以收成，果實會亮）
export function crop() {
  const soil = new Build(), leaves = new Build(), fruits = new Build();
  soil.add(roughen(new THREE.BoxGeometry(1.4, 0.16, 1.4, 4, 1, 4), 0.03, 3), 0x5a4434, { at: [0, 0.08, 0], top: 0x7a5c44 });
  for (const [x, z] of [[-0.35, -0.35], [0.35, -0.35], [-0.35, 0.35], [0.35, 0.35]]) {
    for (let i = 0; i < 5; i++) leaves.add(new THREE.ConeGeometry(0.05, 0.6, 4).translate(0, 0.3, 0), P.leafDark, { at: [x, 0.12, z], turn: [0.45, i * 1.257, 0], top: P.leafLight });
    fruits.add(new THREE.IcosahedronGeometry(0.1, 0), AMBER, { at: [x, 0.62, z], top: AMBER_LIGHT, glow: true });
  }
  const group = done(soil), leaf = done(leaves), fruit = done(fruits);
  group.add(leaf, fruit);
  return { group, update() {}, grow(k) {
    leaf.scale.setScalar(0.25 + 0.75 * k);
    fruit.scale.setScalar(Math.max(0.001, (k - 0.85) / 0.15));
  } };
}

// 樹頂的光環：play() 從頭播一次，set(true) 直接是播完的樣子
export function createFinale() {
  const group = new THREE.Group(), stones = [], stone = new THREE.OctahedronGeometry(0.3).scale(0.6, 1.3, 0.6), light = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x7ff0ff).multiplyScalar(1.6) });
  for (let i = 0; i < 10; i++) group.add(stones[i] = new THREE.Mesh(stone, light));
  group.visible = false;
  let k = 0;
  return {
    group,
    play() { k = 0; group.visible = true; },
    set(on) { k = on ? 1 : 0; group.visible = on; },
    update(dt, t) {
      if (!group.visible) return;
      k = Math.min(1, k + dt / 6);
      const up = THREE.MathUtils.smoothstep(k, 0, 1), wide = 1.7 + 2.1 * up;
      stones.forEach((s, i) => { const a = t * 0.16 + i / 10 * Math.PI * 2; s.position.set(TREE.x + Math.cos(a) * wide, DECK + 2.35 + 5.6 * up, TREE.z + Math.sin(a) * wide); s.rotation.y = -a; });
    },
  };
}
