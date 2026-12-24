import * as THREE from "three";
import { Build, PALETTE as P, TAU, randomFrom, roughen } from "../../drift/models/kit.js";
import { rod } from "../../drift/models/alive.js";
import { AMBER, AMBER_LIGHT, BRASS, BRASS_LIGHT, STONE, STONE_LIGHT, metal, done } from "./common.js";

// 掛燈：石座上的彎木桿，掛一盞琥珀燈，輕輕搖。燈在 +x 那一側
export function lantern(random = randomFrom(1)) {
  const pole = new Build(), lamp = new Build();
  for (let i = 0; i < 6; i++) {
    const a = i * TAU / 6;
    pole.add(roughen(new THREE.IcosahedronGeometry(0.09 + random() * 0.03, 0), 0.02, i + random() * 9), STONE, { at: [Math.sin(a) * 0.12, 0.06, Math.cos(a) * 0.12], turn: [random(), random() * 3, 0], top: STONE_LIGHT });
  }
  const line = [[0, 0, 0], [-0.03, 0.8, 0], [0, 1.5, 0], [0.16, 1.9, 0], [0.42, 1.98, 0]];
  for (let i = 0; i < 4; i++) rod(pole, line[i], line[i + 1], 0.05 - i * 0.007, P.woodDark, { end: 0.043 - i * 0.007, top: P.wood });
  for (const y of [0.78, 1.48]) pole.add(new THREE.CylinderGeometry(0.056, 0.056, 0.07, 8), P.rope, { at: [y < 1 ? -0.03 : 0, y, 0] });
  // 燈：原點在掛勾，往下垂
  rod(lamp, [0, 0, 0], [0, -0.16, 0], 0.008, BRASS, metal(BRASS_LIGHT));
  lamp.add(new THREE.ConeGeometry(0.17, 0.11, 6), BRASS, { at: [0, -0.2, 0], ...metal(BRASS_LIGHT) });
  lamp.add(new THREE.CylinderGeometry(0.125, 0.105, 0.03, 6), BRASS, { at: [0, -0.52, 0], ...metal(BRASS_LIGHT) });
  for (let i = 0; i < 6; i++) { const a = (i + 0.5) * TAU / 6; rod(lamp, [Math.sin(a) * 0.12, -0.25, Math.cos(a) * 0.12], [Math.sin(a) * 0.11, -0.51, Math.cos(a) * 0.11], 0.009, BRASS, metal(BRASS_LIGHT)); }
  lamp.add(new THREE.OctahedronGeometry(0.075), AMBER, { at: [0, -0.38, 0], scale: [1, 1.5, 1], top: AMBER_LIGHT, glow: true });
  const group = done(pole), hang = done(lamp), lean = random() * TAU;
  hang.position.set(0.4, 1.96, 0);
  group.add(hang);
  return { group, update(t) { hang.rotation.set(Math.sin(t * 0.9 + lean) * 0.05, 0, Math.sin(t * 1.2 + lean) * 0.07); } };
}
