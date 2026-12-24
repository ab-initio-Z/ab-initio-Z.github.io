import * as THREE from "three";
import { Build, TAU, randomFrom, roughen } from "../../drift/models/kit.js";
import { done } from "./common.js";

// 冰：幾塊有稜角的冰，中間透出冷光
export function ice(random = randomFrom(1)) {
  const b = new Build();
  for (let i = 0; i < 5; i++) {
    const a = i * TAU / 5 + random(), far = i ? 0.16 + random() * 0.08 : 0, r = i ? 0.13 + random() * 0.07 : 0.24;
    b.add(roughen(new THREE.IcosahedronGeometry(r, 0), r * 0.16, i + random() * 50), 0x6fb4d8, {
      at: [Math.sin(a) * far, 0.24 + (random() - 0.5) * (i ? 0.2 : 0), Math.cos(a) * far], turn: [random() * 3, random() * 3, 0], top: 0xe9fbff,
    });
  }
  for (let i = 0; i < 3; i++) {
    const a = i * TAU / 3 + random();
    b.add(new THREE.OctahedronGeometry(0.05), 0x4fa8d8, { at: [Math.sin(a) * 0.2, 0.3 + random() * 0.12, Math.cos(a) * 0.2], scale: [0.6, 1.8, 0.6], turn: [random(), 0, random()], top: 0xbfefff, glow: true });
  }
  const group = done(b), tilt = random() * TAU;
  return { group, update(t) { group.rotation.set(Math.sin(t * 0.3 + tilt) * 0.12, t * 0.22 + tilt, 0); } };
}
