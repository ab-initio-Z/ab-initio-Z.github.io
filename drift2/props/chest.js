import * as THREE from "three";
import { Build, PALETTE as P, randomFrom } from "../../drift/models/kit.js";
import { rod } from "../../drift/models/alive.js";
import { KIND } from "../../drift/models/surface.js";
import { AMBER, IRON, IRON_LIGHT, BRASS, BRASS_LIGHT, metal, done, box } from "./common.js";

const { clamp } = THREE.MathUtils;

// 生鏽資源箱：open(k) 掀開蓋子，k 從 0 到 1，裡面會透出光
export function chest(random = randomFrom(1)) {
  const W = 1.15, H = 0.5, D = 0.72, T = 0.05, body = new Build(), lid = new Build(), light = new Build();
  const rust = () => (random() < 0.5 ? P.rust : 0x8a4a30);
  // 箱身：四面鐵板、底板，中間空的
  box(body, [0, 0.09, 0], [W, T, D], rust(), metal(P.metal));
  for (const s of [-1, 1]) {
    box(body, [0, 0.09 + H / 2, s * (D - T) / 2], [W, H, T], rust(), metal(P.metal));
    box(body, [s * (W - T) / 2, 0.09 + H / 2, 0], [T, H, D - T * 2], rust(), metal(P.metal));
    for (const z of [-1, 1]) { // 角柱和腳
      box(body, [s * W / 2, 0.06 + H / 2, z * D / 2], [0.1, H + 0.1, 0.1], IRON, metal(IRON_LIGHT));
      box(body, [s * W / 2, 0.03, z * D / 2], [0.15, 0.06, 0.15], IRON, metal(IRON));
    }
    rod(body, [s * (W / 2 + 0.07), 0.36, -0.13], [s * (W / 2 + 0.07), 0.36, 0.13], 0.02, IRON, metal(IRON_LIGHT)); // 提把
    for (const z of [-0.13, 0.13]) rod(body, [s * W / 2, 0.36, z], [s * (W / 2 + 0.07), 0.36, z], 0.018, IRON, metal(IRON_LIGHT));
  }
  for (const x of [-0.3, 0.3]) box(body, [x, 0.09 + H / 2, -D / 2 - 0.01], [0.09, H, 0.03], IRON, metal(IRON_LIGHT));
  // 蓋子：轉軸在後面的上緣，所以座標從那裡算起
  const Z = -D / 2;
  box(lid, [0, 0.04, Z], [W + 0.06, 0.08, D + 0.06], P.rust, metal(P.metal));
  box(lid, [0, 0.11, Z], [W - 0.1, 0.07, D - 0.12], rust(), metal(P.metal));
  for (const x of [-0.3, 0.3]) box(lid, [x, 0.085, Z], [0.1, 0.15, D + 0.1], IRON, metal(IRON_LIGHT));
  box(lid, [0, -0.01, -D - 0.045], [0.18, 0.2, 0.05], BRASS, metal(BRASS_LIGHT)); // 鎖扣
  for (let i = 0; i < 14; i++) { // 鉚釘
    const s = i % 2 ? 1 : -1, x = -W / 2 + 0.1 + (i >> 1) * (W - 0.2) / 6;
    lid.add(new THREE.IcosahedronGeometry(0.02, 0), IRON_LIGHT, { at: [x, 0.085, Z + s * (D / 2)], kind: KIND.metal });
  }
  box(light, [0, 0.4, 0], [W - T * 2, 0.02, D - T * 2], AMBER, { top: AMBER, glow: true });

  const group = new THREE.Group(), shell = done(body), top = done(lid), inside = done(light);
  shell.rotation.y = Math.PI; // 上面是背面朝 +z 做的，轉過來讓正面朝 +z
  top.position.set(0, 0.09 + H, D / 2);
  inside.visible = false;
  shell.add(top, inside);
  group.add(shell);
  return {
    group,
    open(k) {
      top.rotation.x = clamp(k, 0, 1) * 1.85;
      inside.visible = k > 0.02;
    },
    update() {},
  };
}
