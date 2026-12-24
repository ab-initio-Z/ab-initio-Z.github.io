import * as THREE from "three";
import { Build, PALETTE as P, TAU } from "../../drift/models/kit.js";
import { rod } from "../../drift/models/alive.js";
import { AMBER, AMBER_LIGHT, IRON, IRON_LIGHT, BRASS, BRASS_LIGHT, metal, done, box } from "./common.js";

const { clamp } = THREE.MathUtils;

// 勾子：一根短桿加三根往後彎的爪，尖端朝 -z。hook.js 也會用到
export function claw() {
  const b = new Build();
  rod(b, [0, 0, 0.1], [0, 0, -0.1], 0.016, IRON, metal(IRON_LIGHT));
  b.add(new THREE.ConeGeometry(0.028, 0.08, 6).rotateX(-Math.PI / 2), IRON, { at: [0, 0, -0.13], ...metal(IRON_LIGHT) });
  for (let i = 0; i < 3; i++) {
    const a = i * TAU / 3, at = (r, z) => [Math.sin(a) * r, Math.cos(a) * r, z];
    rod(b, at(0.01, -0.09), at(0.075, -0.075), 0.012, IRON, metal(IRON_LIGHT));
    rod(b, at(0.075, -0.075), at(0.095, -0.005), 0.012, IRON, { end: 0.003, ...metal(IRON_LIGHT) });
  }
  return done(b);
}

// 勾索槍：原點在握把，槍口朝 -z。hook 是會飛出去的勾子，muzzle 是勾子收好時的位置
export function hookgun() {
  const b = new Build(), reel = new Build();
  rod(b, [0, 0.07, 0.16], [0, 0.07, -0.34], 0.042, IRON, { sides: 10, ...metal(IRON_LIGHT) }); // 槍管
  rod(b, [0, 0.07, -0.3], [0, 0.07, -0.37], 0.055, BRASS, { sides: 10, ...metal(BRASS_LIGHT) });
  rod(b, [0, 0.07, 0.12], [0, 0.07, 0.17], 0.055, BRASS, { sides: 10, ...metal(BRASS_LIGHT) });
  box(b, [0, 0.03, -0.1], [0.06, 0.05, 0.3], P.woodDark, { top: P.wood });
  box(b, [0, -0.06, 0.06], [0.05, 0.18, 0.075], P.woodDark, { turn: [-0.3, 0, 0], top: P.woodLight }); // 握把
  rod(b, [0, -0.005, -0.02], [0, -0.055, -0.035], 0.007, BRASS, metal(BRASS_LIGHT)); // 扳機
  for (const s of [-1, 1]) b.add(new THREE.CylinderGeometry(0.075, 0.075, 0.012, 16).rotateZ(Math.PI / 2), BRASS, { at: [s * 0.045, 0.15, 0.03], ...metal(BRASS_LIGHT) });
  b.add(new THREE.OctahedronGeometry(0.022), AMBER, { at: [0, 0.135, -0.16], scale: [0.8, 1, 2], top: AMBER_LIGHT, glow: true });
  reel.add(new THREE.CylinderGeometry(0.058, 0.058, 0.078, 14).rotateZ(Math.PI / 2), P.rope, {}); // 繩捲
  for (let i = 0; i < 3; i++) reel.add(new THREE.BoxGeometry(0.105, 0.012, 0.11), IRON, { turn: [i * Math.PI / 3, 0, 0], ...metal(IRON_LIGHT) });
  const group = done(b), hook = claw(), drum = done(reel), muzzle = new THREE.Vector3(0, 0.07, -0.42);
  drum.position.set(0, 0.15, 0.03);
  hook.position.copy(muzzle);
  group.add(drum, hook);
  let last = null;
  return {
    group, hook, muzzle,
    turning: 0, // 繩捲的轉速：放繩為正、收繩為負
    update(t) {
      const dt = last === null ? 0 : clamp(t - last, 0, 0.1);
      last = t;
      drum.rotation.x += this.turning * dt;
    },
  };
}
