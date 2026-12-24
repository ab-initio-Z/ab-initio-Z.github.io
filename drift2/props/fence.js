import * as THREE from "three";
import { Build, TAU, randomFrom, roughen } from "../../drift/models/kit.js";
import { rod } from "../../drift/models/alive.js";
import { BRASS, BRASS_LIGHT, IRON, IRON_LIGHT, STONE, STONE_LIGHT, metal, done } from "./common.js";

// 圍欄：石柱和兩道鐵鍊，圍在一格地基的邊上，中間可以走。平常只圍 -z 那一邊，要換邊就轉 group
// sides：也可以一次圍好幾邊，front 是 -z、back 是 +z、left 是 -x、right 是 +x
// 回傳的 walls 是擋人的線段 { x0, z0, x1, z1, r }，座標以這一格的中心為準
const EDGE = 0.92; // 離格子中心多遠。格子寬 2 公尺，相鄰兩格的柱子會靠在一起，看起來是連著的
const SIDES = { front: [[-1, -1], [1, -1]], back: [[-1, 1], [1, 1]], left: [[-1, -1], [-1, 1]], right: [[1, -1], [1, 1]] };

export function fence(random = randomFrom(1), sides = ["front"]) {
  const b = new Build(), iron = metal(IRON_LIGHT), posts = new Set(), walls = [];
  for (const side of sides) {
    const ends = SIDES[side].map(([x, z]) => [x * EDGE, z * EDGE]), [[x0, z0], [x1, z1]] = ends;
    for (const end of ends) posts.add(end.join());
    walls.push({ x0, z0, x1, z1, r: 0.12 });
    for (const [high, sag] of [[0.72, 0.13], [0.42, 0.1]]) { // 鐵鍊：一節橫一節直，中間垂下來
      const LINKS = 11, at = (k) => [x0 + (x1 - x0) * k, high - sag * 4 * k * (1 - k), z0 + (z1 - z0) * k];
      for (let i = 0; i < LINKS; i++) {
        const from = new THREE.Vector3(...at(i / LINKS)), to = new THREE.Vector3(...at((i + 1) / LINKS)), way = to.clone().sub(from);
        const link = new THREE.TorusGeometry(0.05, 0.014, 3, 6).scale(1.9, 1, 1).rotateX(i % 2 ? Math.PI / 2 : 0);
        link.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), way.clone().normalize()));
        b.add(link, IRON, { at: from.lerp(to, 0.5).toArray(), ...iron });
      }
    }
  }
  for (const post of posts) {
    const [x, z] = post.split(",").map(Number), turn = (random() - 0.5) * 0.35;
    b.add(roughen(new THREE.BoxGeometry(0.25, 0.14, 0.25, 2, 1, 2), 0.012, random() * 9), STONE, { at: [x, 0.07, z], turn: [0, turn, 0], top: STONE_LIGHT });
    b.add(roughen(new THREE.CylinderGeometry(0.075, 0.1, 0.72, 6, 2), 0.01, random() * 9), STONE, { at: [x, 0.48, z], turn: [0, turn, 0], top: STONE_LIGHT });
    for (const y of [0.42, 0.72]) b.add(new THREE.CylinderGeometry(0.1, 0.1, 0.05, 8), BRASS, { at: [x, y, z], ...metal(BRASS_LIGHT) });
    b.add(new THREE.OctahedronGeometry(0.095), STONE, { at: [x, 0.9, z], turn: [0, random() * TAU, 0], top: STONE_LIGHT });
  }
  return { group: done(b), walls, update() {} };
}
