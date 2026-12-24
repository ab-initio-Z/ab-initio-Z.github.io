import * as THREE from "three";
import { Build, TAU, randomFrom, roughen } from "../../drift/models/kit.js";
import { rod } from "../../drift/models/alive.js";
import { KIND } from "../../drift/models/surface.js";
import { AMBER, AMBER_LIGHT, RUNE, BRASS, BRASS_LIGHT, STONE, STONE_LIGHT, metal, done } from "./common.js";

const { clamp } = THREE.MathUtils;

// 初級煉金台：石台、銅環，中間飄著一顆結晶。work(k) 讓它轉得更快、浮得更高，k 從 0 到 1（交易時用）
export function alchemy(random = randomFrom(1)) {
  const b = new Build(), ring = new Build(), core = new Build();
  const block = (r0, r1, h, y, seed) => b.add(roughen(new THREE.CylinderGeometry(r0, r1, h, 8), 0.02, seed), STONE, { at: [0, y, 0], turn: [0, TAU / 16, 0], top: STONE_LIGHT, kind: KIND.rock });
  block(0.86, 0.95, 0.16, 0.08, 1);
  block(0.42, 0.55, 0.62, 0.45, 2);
  block(0.74, 0.5, 0.2, 0.84, 3);
  b.add(new THREE.CylinderGeometry(0.62, 0.62, 0.03, 24), BRASS, { at: [0, 0.95, 0], ...metal(BRASS_LIGHT) });
  b.add(new THREE.CylinderGeometry(0.3, 0.3, 0.04, 20), 0x1b2236, { at: [0, 0.96, 0] }); // 放琥珀的淺盤
  b.add(new THREE.TorusGeometry(0.31, 0.022, 6, 28).rotateX(Math.PI / 2), BRASS, { at: [0, 0.98, 0], ...metal(BRASS_LIGHT) });
  for (let i = 0; i < 8; i++) { // 檯面和柱子上的符文
    const a = i * TAU / 8, place = new THREE.Matrix4().makeRotationY(a);
    b.add(new THREE.BoxGeometry(0.035, 0.012, 0.15), RUNE, { at: [0, 0.968, 0.46], turn: [0, (random() - 0.5) * 0.9, 0], matrix: place, glow: true });
    if (i % 2) continue;
    for (const [y, w, tilt] of [[0.58, 0.16, 0.6], [0.46, 0.2, -0.6], [0.34, 0.12, 0.6]]) b.add(new THREE.BoxGeometry(w, 0.026, 0.02), RUNE, { at: [0, y, 0.49 + (0.58 - y) * 0.2], turn: [0, 0, random() < 0.5 ? tilt : -tilt], matrix: place, glow: true });
  }
  for (let i = 0; i < 3; i++) { // 三根彎爪，托著上面的環
    const a = i * TAU / 3 + TAU / 12, at = (r, y) => [Math.sin(a) * r, y, Math.cos(a) * r];
    rod(b, at(0.6, 0.9), at(0.72, 1.2), 0.04, BRASS, { end: 0.032, ...metal(BRASS_LIGHT) });
    rod(b, at(0.72, 1.2), at(0.58, 1.5), 0.032, BRASS, { end: 0.018, ...metal(BRASS_LIGHT) });
    b.add(new THREE.OctahedronGeometry(0.045), AMBER, { at: at(0.57, 1.55), scale: [0.8, 1.5, 0.8], top: AMBER_LIGHT, glow: true });
  }
  ring.add(new THREE.TorusGeometry(0.4, 0.022, 6, 36), BRASS, metal(BRASS_LIGHT));
  for (let i = 0; i < 6; i++) ring.add(new THREE.BoxGeometry(0.03, 0.09, 0.05), RUNE, { at: [Math.sin(i * TAU / 6) * 0.4, Math.cos(i * TAU / 6) * 0.4, 0], turn: [0, 0, -i * TAU / 6], glow: true });
  core.add(new THREE.OctahedronGeometry(0.13), 0x35b8d8, { scale: [0.8, 1.5, 0.8], top: 0xc8fbff, glow: true });

  const group = done(b), halo = done(ring), gem = done(core);
  group.add(halo, gem);
  let last = null, heat = 0, spin = 0;
  return {
    group,
    work(k) { heat = clamp(k, 0, 1); },
    tray: new THREE.Vector3(0, 0.98, 0), // 放東西的位置
    update(t) {
      const dt = last === null ? 0 : clamp(t - last, 0, 0.1);
      last = t;
      spin += dt * (0.5 + heat * 5);
      halo.rotation.set(Math.PI / 2 + Math.sin(t * 0.6) * 0.25, 0, spin);
      gem.rotation.y = -spin * 1.4;
      halo.position.y = gem.position.y = 1.4 + Math.sin(t * 1.1) * 0.03 + heat * 0.12;
      gem.scale.setScalar(1 + heat * 0.35);
    },
  };
}
