import * as THREE from "three";
import { Build, PALETTE as P, TAU, randomFrom, roughen } from "../../drift/models/kit.js";
import { rod } from "../../drift/models/alive.js";
import { RUNE, BRASS, BRASS_LIGHT, STONE, STONE_LIGHT, metal, done, box } from "./common.js";

const TUBES = 6;

// 風鈴：木架下掛六根長短不一的銅管，中間一顆發光的外星晶石
export function chime(random = randomFrom(1)) {
  const b = new Build(), top = new Build(), heart = new Build(), lean = random() * TAU;
  for (const s of [-1, 1]) {
    rod(b, [s * 0.44, 0, 0], [s * 0.36, 1.5, 0], 0.045, P.woodDark, { end: 0.036, top: P.wood });
    for (let i = 0; i < 3; i++) b.add(roughen(new THREE.IcosahedronGeometry(0.075, 0), 0.02, i + random() * 9), STONE, { at: [s * 0.44 + Math.sin(i * 2.1) * 0.08, 0.05, Math.cos(i * 2.1) * 0.08], top: STONE_LIGHT });
  }
  box(b, [0, 1.5, 0], [1.02, 0.07, 0.09], P.wood, { top: P.woodLight });
  for (const s of [-1, 1]) box(b, [s * 0.53, 1.525, 0], [0.1, 0.06, 0.08], P.wood, { turn: [0, 0, s * 0.35], top: P.woodLight });
  rod(top, [0, 0, 0], [0, -0.17, 0], 0.006, P.rope);
  top.add(new THREE.CylinderGeometry(0.17, 0.17, 0.028, 12), P.woodDark, { at: [0, -0.18, 0], top: P.wood });
  rod(heart, [0, 0, 0], [0, -0.3, 0], 0.004, P.rope);
  heart.add(new THREE.OctahedronGeometry(0.055), RUNE, { at: [0, -0.34, 0], scale: [0.8, 1.4, 0.8], glow: true });
  const group = done(b), hang = done(top), core = done(heart);
  hang.position.y = 1.46;
  core.position.y = -0.19;
  hang.add(core);
  group.add(hang);
  const tubes = Array.from({ length: TUBES }, (_, i) => {
    const t = new Build(), a = i * TAU / TUBES, long = 0.34 + i * 0.055;
    rod(t, [0, 0, 0], [0, -0.07, 0], 0.003, P.rope);
    rod(t, [0, -0.07, 0], [0, -0.07 - long, 0], 0.017, BRASS, { sides: 8, ...metal(BRASS_LIGHT) });
    const mesh = done(t);
    mesh.position.set(Math.sin(a) * 0.14, -0.19, Math.cos(a) * 0.14);
    hang.add(mesh);
    return { mesh, phase: a + lean };
  });
  return {
    group,
    update(t) {
      hang.rotation.set(Math.sin(t * 0.8 + lean) * 0.03, Math.sin(t * 0.23 + lean) * 0.5, Math.sin(t * 1.0 + lean) * 0.04);
      core.rotation.z = Math.sin(t * 1.4 + lean) * 0.12;
      for (const { mesh, phase } of tubes) mesh.rotation.set(Math.sin(t * 1.6 + phase) * 0.06, 0, Math.sin(t * 1.9 + phase * 2) * 0.06);
    },
  };
}
