import * as THREE from "three";
import { Build, PALETTE as P, TAU } from "../../drift/models/kit.js";
import { done } from "./common.js";

// 換來的裝飾：提燈、收音機、櫻花盆栽、地毯、風鈴
export const DECO = {
  lantern(b) {
    b.add(new THREE.CylinderGeometry(0.04, 0.06, 1.5, 6), P.woodDark, { at: [0, 0.75, 0], top: P.woodLight });
    b.add(new THREE.BoxGeometry(0.5, 0.05, 0.05), P.woodDark, { at: [0.2, 1.48, 0] });
    b.add(new THREE.OctahedronGeometry(0.16), 0xffce85, { at: [0.4, 1.2, 0], scale: [0.8, 1.1, 0.8], glow: true });
  },
  radio(b) {
    b.add(new THREE.BoxGeometry(0.7, 0.5, 0.34), 0x8a4b2c, { at: [0, 0.6, 0], top: 0xb8743f });
    b.add(new THREE.CylinderGeometry(0.16, 0.16, 0.03, 12).rotateX(Math.PI / 2), P.cloth, { at: [-0.14, 0.6, 0.18] });
    b.add(new THREE.BoxGeometry(0.16, 0.06, 0.02), 0xffce85, { at: [0.2, 0.7, 0.18], glow: true });
    b.add(new THREE.BoxGeometry(0.8, 0.35, 0.5), P.wood, { at: [0, 0.175, 0], top: P.woodLight });
  },
  cherry(b) {
    b.add(new THREE.CylinderGeometry(0.34, 0.26, 0.32, 10), 0x35628f, { at: [0, 0.16, 0], top: 0x5b8cbd });
    b.add(new THREE.CylinderGeometry(0.03, 0.06, 0.8, 6), 0x5a3b2c, { at: [0, 0.7, 0], turn: [0, 0, 0.12] });
    for (let i = 0; i < 10; i++) b.add(new THREE.IcosahedronGeometry(0.17, 0), 0xe88fae, { at: [Math.sin(i * 2.4) * 0.3, 1.05 + (i % 4) * 0.12, Math.cos(i * 2.4) * 0.3], top: 0xffd9e4 });
  },
  rug(b) {
    for (const [r, c] of [[0.95, 0x9c3f36], [0.76, 0xe8dcc0], [0.6, 0x35628f], [0.24, 0xffd48a]]) b.add(new THREE.CylinderGeometry(r, r, 0.02, 24), c, { at: [0, 0.012 + (1 - r) * 0.02, 0] });
  },
  chime(b) {
    b.add(new THREE.CylinderGeometry(0.04, 0.05, 1.8, 6), P.woodDark, { at: [0, 0.9, 0], top: P.woodLight });
    b.add(new THREE.CylinderGeometry(0.24, 0.24, 0.04, 10), P.wood, { at: [0.26, 1.72, 0] });
    for (let i = 0; i < 5; i++) b.add(new THREE.CylinderGeometry(0.018, 0.018, 0.4 + i * 0.05, 5), 0xb9c4d8, { at: [0.26 + Math.sin(i / 5 * TAU) * 0.17, 1.46 - i * 0.025, Math.cos(i / 5 * TAU) * 0.17], top: 0xffffff });
  },
};
export function deco(item) {
  const b = new Build();
  DECO[item](b);
  return { group: done(b), update() {} };
}
