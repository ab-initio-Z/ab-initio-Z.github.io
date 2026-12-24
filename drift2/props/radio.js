import * as THREE from "three";
import { Build, PALETTE as P, TAU, randomFrom } from "../../drift/models/kit.js";
import { rod } from "../../drift/models/alive.js";
import { AMBER, AMBER_LIGHT, BRASS, BRASS_LIGHT, IRON, IRON_LIGHT, metal, done, box } from "./common.js";

// 收音機：放在小木凳上的老收音機，刻度窗亮著，指針慢慢找訊號
export function radio(random = randomFrom(1)) {
  const b = new Build(), needle = new Build(), Y = 0.42;
  box(b, [0, Y - 0.03, 0], [0.62, 0.06, 0.4], P.wood, { top: P.woodLight }); // 凳子
  for (const x of [-1, 1]) for (const z of [-1, 1]) rod(b, [x * 0.27, 0, z * 0.16], [x * 0.23, Y - 0.05, z * 0.13], 0.025, P.woodDark, { top: P.wood });
  box(b, [0, Y + 0.17, 0], [0.5, 0.34, 0.24], P.woodDark, { top: P.wood });
  box(b, [0, Y + 0.355, 0], [0.45, 0.03, 0.19], P.woodDark, { top: P.woodLight }); // 頂上收一圈，不要方方正正
  b.add(new THREE.CylinderGeometry(0.115, 0.115, 0.02, 16).rotateX(Math.PI / 2), P.cloth, { at: [-0.1, Y + 0.17, 0.125] }); // 喇叭布
  b.add(new THREE.TorusGeometry(0.118, 0.012, 6, 20), BRASS, { at: [-0.1, Y + 0.17, 0.13], ...metal(BRASS_LIGHT) });
  for (const x of [-0.06, 0, 0.06]) box(b, [-0.1 + x, Y + 0.17, 0.138], [0.012, Math.sqrt(0.0132 - x * x) * 2, 0.012], P.woodDark);
  box(b, [0.14, Y + 0.23, 0.122], [0.17, 0.09, 0.01], AMBER, { top: AMBER_LIGHT, glow: true }); // 刻度窗
  for (const x of [0.09, 0.19]) b.add(new THREE.CylinderGeometry(0.03, 0.034, 0.035, 10).rotateX(Math.PI / 2), BRASS, { at: [x, Y + 0.1, 0.135], ...metal(BRASS_LIGHT) });
  rod(b, [0.2, Y + 0.36, -0.06], [0.36, Y + 0.8, -0.1], 0.007, IRON, { end: 0.004, ...metal(IRON_LIGHT) }); // 天線
  b.add(new THREE.IcosahedronGeometry(0.016, 0), P.red, { at: [0.36, Y + 0.8, -0.1] });
  box(needle, [0, 0, 0], [0.007, 0.08, 0.008], P.red);
  const group = done(b), hand = done(needle), lean = random() * TAU;
  hand.position.set(0.14, Y + 0.23, 0.131);
  group.add(hand);
  return { group, update(t) { hand.position.x = 0.14 + (Math.sin(t * 0.31 + lean) + Math.sin(t * 0.83 + lean * 2) * 0.35) * 0.05; } };
}
