// 水面上的漂流物（目前只有一個木箱佔位，等 Cyu 照新風格重做）
import * as THREE from "three";
import { Build, PALETTE, TAU } from "./kit.js";

export function debris(random) {
  const b = new Build();
  b.add(new THREE.BoxGeometry(1.2, 1, 1.2), PALETTE.wood, { top: PALETTE.woodLight });
  const group = b.group();
  const phase = random() * TAU;
  return {
    group,
    blocks: [],
    update(t) {
      group.position.y = 0.1 + Math.sin(t * 0.9 + phase) * 0.12;
      group.rotation.set(Math.sin(t * 0.6 + phase) * 0.12, phase + t * 0.05, Math.cos(t * 0.7 + phase) * 0.12);
    },
  };
}
