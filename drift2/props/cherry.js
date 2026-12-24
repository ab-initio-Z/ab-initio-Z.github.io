import * as THREE from "three";
import { Build, PALETTE as P, TAU, randomFrom, roughen } from "../../drift/models/kit.js";
import { rod } from "../../drift/models/alive.js";
import { KIND } from "../../drift/models/surface.js";
import { BRASS, BRASS_LIGHT, metal, done, box } from "./common.js";

const PETALS = 10;

// 櫻花盆栽：扭曲的老枝和一團一團的花，偶爾掉幾片花瓣
export function cherry(random = randomFrom(1)) {
  const pot = new Build(), tree = new Build(), petal = new Build();
  pot.add(new THREE.CylinderGeometry(0.34, 0.26, 0.22, 8), P.blue, { at: [0, 0.15, 0], turn: [0, TAU / 16, 0], top: 0x6fb0dc });
  pot.add(new THREE.TorusGeometry(0.33, 0.022, 6, 8).rotateX(Math.PI / 2), BRASS, { at: [0, 0.26, 0], turn: [0, TAU / 16, 0], ...metal(BRASS_LIGHT) });
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(pot, [x * 0.16, 0.025, z * 0.16], [0.08, 0.05, 0.08], P.woodDark);
  pot.add(roughen(new THREE.SphereGeometry(0.3, 10, 3, 0, TAU, 0, Math.PI / 2).scale(1, 0.22, 1), 0.015, random() * 50), P.leafDark, { at: [0, 0.25, 0], top: P.leaf });
  const line = [[0.03, 0.26, 0], [-0.09, 0.48, 0.03], [0.05, 0.7, 0], [-0.02, 0.92, -0.04]];
  for (let i = 0; i < 3; i++) rod(tree, line[i], line[i + 1], 0.06 - i * 0.014, 0x4a332c, { end: 0.046 - i * 0.014, top: 0x7a5648 });
  const clouds = [[-0.02, 0.98, -0.04, 0.2]];
  for (const [from, to, r] of [[1, [-0.36, 0.66, 0.08], 0.16], [2, [0.34, 0.84, 0.06], 0.18], [2, [0.08, 0.8, -0.28], 0.14]]) {
    rod(tree, line[from], to, 0.03, 0x4a332c, { end: 0.014, top: 0x7a5648 });
    clouds.push([...to, r]);
  }
  for (const [x, y, z, r] of clouds) for (let i = 0; i < 40 * r / 0.18; i++) {
    const a = random() * TAU, h = random() * 2 - 1, far = r * Math.cbrt(random()), flat = Math.sqrt(1 - h * h);
    tree.add(new THREE.OctahedronGeometry(1).scale(0.045, 0.045, 0.014), i % 3 ? 0xe07a9c : 0xc9547f, {
      at: [x + Math.sin(a) * flat * far * 1.25, y + h * far * 0.6, z + Math.cos(a) * flat * far * 1.25], turn: [random() * 3, random() * 3, random() * 3], scale: 0.7 + random() * 0.6, top: 0xffc4d6, kind: KIND.leaf,
    });
  }
  petal.add(new THREE.OctahedronGeometry(1).scale(0.02, 0.004, 0.026), 0xf09ab8, { top: 0xffc4d6, kind: KIND.leaf });
  const group = done(pot), crown = done(tree), one = done(petal), lean = random() * TAU;
  const falling = Array.from({ length: PETALS }, () => ({ mesh: one.clone(), a: random() * TAU, far: 0.1 + random() * 0.35, wait: random() * 14 }));
  group.add(crown, ...falling.map((f) => f.mesh));
  return {
    group,
    update(t) {
      crown.rotation.z = Math.sin(t * 0.7 + lean) * 0.012;
      for (const { mesh, a, far, wait } of falling) {
        const fall = ((t + wait) % 14) / 6, k = Math.min(fall, 1); // 落 6 秒，再等 8 秒
        mesh.visible = fall < 1;
        mesh.position.set(Math.sin(a + k * 1.5) * (far + k * 0.2), 0.8 - k * 0.78, Math.cos(a + k * 1.5) * (far + k * 0.2));
        mesh.rotation.set(t * 1.7 + a, t * 1.1, Math.sin(t * 2 + a));
      }
    },
  };
}
