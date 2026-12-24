import * as THREE from "three";
import { Build, TAU, randomFrom } from "../../drift/models/kit.js";
import { AMBER, AMBER_LIGHT, done } from "./common.js";

// 琥珀：一大塊結晶帶幾顆小的，慢慢轉
export function amber(random = randomFrom(1)) {
  const b = new Build();
  b.add(new THREE.OctahedronGeometry(0.13), AMBER, { at: [0, 0.2, 0], scale: [0.85, 1.5, 0.85], top: AMBER_LIGHT, glow: true });
  for (let i = 0; i < 4; i++) {
    const a = (i + random() * 0.5) * TAU / 4, tilt = 0.45 + random() * 0.3;
    b.add(new THREE.OctahedronGeometry(0.06 + random() * 0.025), AMBER, {
      at: [Math.sin(a) * 0.1, 0.1 + random() * 0.05, Math.cos(a) * 0.1], turn: [Math.cos(a) * tilt, 0, -Math.sin(a) * tilt],
      scale: [0.8, 1.6, 0.8], top: AMBER_LIGHT, glow: true,
    });
  }
  const group = done(b);
  return { group, update(t) { group.rotation.y = t * 0.5; } };
}
