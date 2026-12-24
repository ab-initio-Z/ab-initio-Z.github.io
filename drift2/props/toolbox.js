import * as THREE from "three";
import { Build, PALETTE as P, TAU, randomFrom } from "../../drift/models/kit.js";
import { rod } from "../../drift/models/alive.js";
import { BRASS, BRASS_LIGHT, IRON, IRON_LIGHT, RUNE, box, metal, done } from "./common.js";

// 舊工具箱：掉漆的紅鐵箱，蓋子沒關好，縫裡透出冷光，提把上掛著扳手。原點在箱子中間
const RED = 0x8f3226, RED_LIGHT = 0xd2664a;

export function toolbox(random = randomFrom(1)) {
  const b = new Build(), iron = metal(IRON_LIGHT), paint = metal(RED_LIGHT);
  box(b, [0, -0.12, 0], [0.82, 0.32, 0.42], RED, paint);
  box(b, [0, -0.27, 0], [0.86, 0.05, 0.46], IRON, iron);
  for (const x of [-1, 1]) for (const z of [-1, 1]) box(b, [x * 0.4, -0.12, z * 0.2], [0.07, 0.35, 0.07], IRON, iron); // 四角包鐵
  // 蓋子往後掀開一點，中間亮著
  box(b, [0, 0.06, 0.01], [0.74, 0.05, 0.36], RUNE, { glow: true });
  const TILT = -0.22, lid = (x, y, z, scale, color, options) => { const c = Math.cos(TILT), s = Math.sin(TILT), dz = z + 0.21; b.add(new THREE.BoxGeometry(), color, { at: [x, 0.07 + y * c - dz * s, -0.21 + y * s + dz * c], turn: [TILT, 0, 0], scale, ...options }); };
  lid(0, 0.05, 0, [0.84, 0.1, 0.44], RED, paint);
  lid(0, 0.13, 0, [0.66, 0.07, 0.28], RED, paint);
  for (const x of [-0.29, 0.29]) lid(x, 0.06, 0, [0.06, 0.13, 0.46], IRON, iron);
  // 提把
  for (const x of [-0.22, 0.22]) rod(b, [x, 0.24, -0.02], [x * 0.86, 0.41, -0.05], 0.02, BRASS, metal(BRASS_LIGHT));
  rod(b, [-0.21, 0.41, -0.05], [0.21, 0.41, -0.05], 0.032, P.woodDark, { top: P.wood });
  // 扣環、掉漆的地方
  for (const x of [-0.18, 0.18]) box(b, [x, -0.01, 0.225], [0.09, 0.12, 0.03], BRASS, metal(BRASS_LIGHT));
  for (let i = 0; i < 7; i++) box(b, [(random() - 0.5) * 0.66, -0.12 + (random() - 0.5) * 0.2, 0.211], [0.04 + random() * 0.09, 0.02 + random() * 0.05, 0.006], IRON, iron);
  // 用繩子綁在側面的扳手，尾端飄起來
  rod(b, [0.44, 0.06, 0], [0.6, 0.16, 0.05], 0.01, P.rope);
  rod(b, [0.6, 0.16, 0.05], [0.78, 0.42, 0.08], 0.026, IRON, iron);
  for (const s of [-1, 1]) b.add(new THREE.BoxGeometry(0.035, 0.13, 0.04), IRON, { at: [0.815 + s * 0.045, 0.49 - s * 0.03, 0.085], turn: [0, 0, -0.6], ...iron });
  const group = new THREE.Group(), body = done(b), at = random() * TAU;
  group.add(body);
  return { group, update(t) { body.rotation.set(0.25 + Math.sin(t * 0.37 + at) * 0.18, t * 0.24 + at, Math.sin(t * 0.29 + at) * 0.2); } };
}
