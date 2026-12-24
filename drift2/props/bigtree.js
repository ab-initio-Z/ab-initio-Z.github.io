import * as THREE from "three";
import { Build, PALETTE as P, TAU, randomFrom, roughen } from "../../drift/models/kit.js";
import { rod } from "../../drift/models/alive.js";
import { leavesOn } from "../leaves.js";
import { BARK, BARK_LIGHT, STONE, STONE_LIGHT, done } from "./common.js";

const { clamp } = THREE.MathUtils;

// 長大的樹苗：和主樹同一種樹，小一號。樹冠比牆高，底下可以走，但旁邊那幾格不能再蓋屋頂
// grow(k) 從 0（樹苗那麼高）到 1（長好）
export function bigtree(random = randomFrom(5)) {
  const soil = new Build(), wood = new Build(), tips = [], up = new THREE.Vector3(0, 1, 0), bark = { top: BARK_LIGHT };
  soil.add(roughen(new THREE.SphereGeometry(0.62, 14, 4, 0, TAU, 0, Math.PI / 2).scale(1, 0.26, 1), 0.02, random() * 50), P.leafDark, { top: P.grass });
  for (let i = 0; i < 12; i++) {
    const a = i * TAU / 12, r = 0.075 + random() * 0.05;
    soil.add(roughen(new THREE.IcosahedronGeometry(r, 0), 0.02, i), STONE, { at: [Math.sin(a) * 0.63, 0.03, Math.cos(a) * 0.63], turn: [random(), random() * 3, 0], top: STONE_LIGHT });
  }
  const branch = (from, dir, length, r, depth) => {
    let at = from.clone();
    for (let i = 0; i < 3; i++) {
      const to = at.clone().addScaledVector(dir, length / 3), a = r * (1 - i * 0.12), c = r * (1 - (i + 1) * 0.12);
      rod(wood, at.toArray(), to.toArray(), a, BARK, { end: c, sides: depth > 1 ? 7 : 5, ...bark });
      at = to;
      dir = dir.clone().add(new THREE.Vector3((random() - 0.5) * 0.35, 0.08, (random() - 0.5) * 0.35)).normalize();
    }
    if (depth < 2) tips.push([at, depth ? 0.42 : 0.52]);
    if (!depth) return;
    const n = depth === 2 ? 4 : 3, first = random() * TAU;
    for (let i = 0; i < n; i++) {
      const a = first + (i + random() * 0.4) * TAU / n, side = new THREE.Vector3(Math.sin(a), 0, Math.cos(a)), open = 0.62 + random() * 0.3;
      branch(at, dir.clone().multiplyScalar(Math.cos(open)).addScaledVector(side, Math.sin(open)).addScaledVector(up, 0.12).normalize(), length * (0.4 + random() * 0.08), r * 0.6, depth - 1);
    }
  };
  branch(new THREE.Vector3(0, 0.08, 0), new THREE.Vector3((random() - 0.5) * 0.16, 1, (random() - 0.5) * 0.16).normalize(), 2.05, 0.15, 2);
  for (let i = 0; i < 5; i++) { // 露出土面的根
    const a = (i / 5) * TAU + random() * 0.5, at = (r, y) => [Math.sin(a) * r, y, Math.cos(a) * r];
    rod(wood, at(0.04, 0.42), at(0.2, 0.22), 0.06, BARK, { end: 0.045, ...bark });
    rod(wood, at(0.2, 0.22), at(0.44, 0.1), 0.045, BARK, { end: 0.02, ...bark });
  }
  const group = done(soil), plant = done(wood), leaves = leavesOn(tips, 30, random, 2.2, 1.8);
  plant.add(leaves);
  group.add(plant);
  return {
    group,
    grow(k) { plant.scale.setScalar(0.26 + 0.74 * clamp(k, 0, 1)); },
    update() {}, // 葉子的搖動在 leaves.js
  };
}
