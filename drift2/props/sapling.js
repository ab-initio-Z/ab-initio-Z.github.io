import * as THREE from "three";
import { Build, PALETTE as P, TAU, randomFrom, roughen } from "../../drift/models/kit.js";
import { rod } from "../../drift/models/alive.js";
import { KIND } from "../../drift/models/surface.js";
import { STONE, STONE_LIGHT, BARK, BARK_LIGHT, done } from "./common.js";

const { clamp } = THREE.MathUtils;

// 樹苗：和主樹同樣的金黃色葉子。grow(k) 決定長多大，k 從 0（剛種下）到 1（長好）
export function sapling(random = randomFrom(1)) {
  const soil = new Build(), wood = new Build(), leaves = new Build(), tips = [];
  soil.add(roughen(new THREE.SphereGeometry(0.34, 12, 4, 0, TAU, 0, Math.PI / 2).scale(1, 0.32, 1), 0.02, random() * 50), 0x5a4434, { top: P.leafDark });
  for (let i = 0; i < 9; i++) {
    const a = i * TAU / 9, r = 0.055 + random() * 0.03;
    soil.add(roughen(new THREE.IcosahedronGeometry(r, 0), 0.015, i), STONE, { at: [Math.sin(a) * 0.35, 0.03, Math.cos(a) * 0.35], turn: [random(), random() * 3, 0], top: STONE_LIGHT });
  }
  const branch = (from, dir, length, r, depth) => {
    const to = from.clone().addScaledVector(dir, length);
    rod(wood, from.toArray(), to.toArray(), r, BARK, { end: r * 0.65, top: BARK_LIGHT });
    tips.push([to, depth ? 0.11 : 0.17]);
    if (!depth) return;
    const first = random() * TAU;
    for (let i = 0; i < 3; i++) {
      const a = first + i * TAU / 3, open = 0.5 + random() * 0.35;
      branch(to, dir.clone().multiplyScalar(Math.cos(open)).add(new THREE.Vector3(Math.sin(a) * Math.sin(open), 0.12, Math.cos(a) * Math.sin(open))).normalize(), length * 0.62, r * 0.6, depth - 1);
    }
  };
  branch(new THREE.Vector3(0, 0.06, 0), new THREE.Vector3(0.06, 1, 0.04).normalize(), 0.52, 0.045, 2);
  for (const [tip, wide] of tips) for (let i = 0; i < 9; i++) {
    const a = random() * TAU, h = random() * 2 - 1, r = wide * Math.cbrt(random()), flat = Math.sqrt(1 - h * h);
    leaves.add(new THREE.OctahedronGeometry(1).scale(0.032, 0.07, 0.01), 0xd8661c, {
      at: [tip.x + Math.sin(a) * flat * r, tip.y + h * r * 0.8, tip.z + Math.cos(a) * flat * r], turn: [random() * 2.4 - 0.4, a, random() * 1.4 - 0.7],
      scale: 0.8 + random() * 0.6, top: 0xffb04a, glow: i % 6 === 0, kind: KIND.leaf,
    });
  }
  const group = done(soil), plant = done(wood).add(done(leaves)), lean = random() * TAU;
  group.add(plant);
  return {
    group,
    grow(k) { plant.scale.setScalar(0.3 + 0.7 * clamp(k, 0, 1)); },
    update(t) {
      plant.rotation.set(Math.sin(t * 0.9 + lean) * 0.025, 0, Math.sin(t * 1.3 + lean) * 0.035);
    },
  };
}
