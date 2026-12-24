// 還沒有正式模型時的代替品：漂流瓶、舊工具箱。做好正式的就從這裡拿掉
import * as THREE from "three";
import { Build, PALETTE as P } from "../../drift/models/kit.js";
import { dry } from "../dry.js";

const still = (b) => ({ group: dry(b.group()), update() {} });

export function bottle() {
  const b = new Build();
  b.add(new THREE.CylinderGeometry(0.2, 0.22, 0.6, 8), 0x6fd3b4, { at: [0, 0, 0], glow: true });
  b.add(new THREE.CylinderGeometry(0.08, 0.1, 0.22, 7), P.woodLight, { at: [0, 0.4, 0] });
  return still(b);
}
export function toolbox() {
  const b = new Build();
  b.add(new THREE.BoxGeometry(0.85, 0.42, 0.45), 0xa8442f, { at: [0, 0, 0], top: 0xd4704e });
  b.add(new THREE.BoxGeometry(0.5, 0.06, 0.06), 0x8a93a8, { at: [0, 0.34, 0] });
  b.add(new THREE.OctahedronGeometry(0.1), 0xffd48a, { at: [0, 0.02, 0.26], glow: true });
  return still(b);
}
