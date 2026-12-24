import * as THREE from "three";
import { Build, TAU, randomFrom, roughen } from "../../drift/models/kit.js";
import { rod } from "../../drift/models/alive.js";
import { AMBER, AMBER_LIGHT, IRON, IRON_LIGHT, STONE, STONE_LIGHT, box, metal, done } from "./common.js";

// 照在地上的光暈：中間暖、邊緣暗，剛好一格地基大。不是真的光源，放再多盞也不會變慢
const POOL = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
POOL.userData = { shared: true, dry: true };
function pool() {
  const rings = [0, 0.3, 0.6, 0.98], bright = [0.5, 0.36, 0.14, 0], at = [], colors = [], N = 24;
  for (let k = 0; k < 3; k++) for (let i = 0; i < N; i++) {
    const p = (ring, j) => { const a = j / N * TAU; at.push(Math.cos(a) * rings[ring], 0, Math.sin(a) * rings[ring]); colors.push(bright[ring], bright[ring] * 0.52, bright[ring] * 0.16); };
    p(k, i); p(k + 1, i + 1); p(k + 1, i);
    if (k) { p(k, i); p(k, i + 1); p(k + 1, i + 1); }
  }
  return new THREE.Mesh(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(at, 3)).setAttribute("color", new THREE.Float32BufferAttribute(colors, 3)), POOL);
}

// 燈柱：疊起來的石墩，鐵柱頂上一盞琥珀燈，比掛燈高，遠遠看得到。四面都一樣，不用管方向
export function lamppost(random = randomFrom(1)) {
  const b = new Build(), flame = new Build(), iron = metal(IRON_LIGHT);
  [[0.52, 0.2, 0.1], [0.4, 0.2, 0.29], [0.29, 0.22, 0.49]].forEach(([wide, high, y], i) => {
    b.add(roughen(new THREE.BoxGeometry(wide, high, wide, 2, 1, 2), 0.018, i + random() * 9), STONE, { at: [0, y, 0], turn: [0, (random() - 0.5) * 0.3, 0], top: STONE_LIGHT });
  });
  rod(b, [0, 0.55, 0], [0, 2.25, 0], 0.05, IRON, { end: 0.038, ...iron });
  for (const y of [0.64, 1.35, 2.2]) b.add(new THREE.CylinderGeometry(0.075, 0.075, 0.07, 8), IRON, { at: [0, y, 0], ...iron });
  for (let i = 0; i < 4; i++) { // 四根撐著燈的彎臂和籠子
    const a = (i + 0.5) * TAU / 4, x = Math.sin(a), z = Math.cos(a);
    rod(b, [x * 0.03, 2.02, z * 0.03], [x * 0.17, 2.3, z * 0.17], 0.016, IRON, iron);
    rod(b, [x * 0.17, 2.3, z * 0.17], [x * 0.15, 2.74, z * 0.15], 0.014, IRON, iron);
  }
  b.add(new THREE.CylinderGeometry(0.2, 0.16, 0.04, 8), IRON, { at: [0, 2.3, 0], ...iron });
  b.add(new THREE.ConeGeometry(0.27, 0.2, 8), IRON, { at: [0, 2.83, 0], ...iron });
  box(b, [0, 2.97, 0], [0.05, 0.1, 0.05], IRON, iron);
  flame.add(new THREE.OctahedronGeometry(0.1), AMBER, { scale: [1, 1.65, 1], top: AMBER_LIGHT, glow: true });
  const group = done(b), light = done(flame), lean = random() * TAU;
  light.position.y = 2.52;
  const glow = pool();
  glow.position.y = 0.045; // 比地毯和石縫高一點
  glow.renderOrder = 1;
  group.add(light, glow);
  return { group, update(t) { light.position.y = 2.52 + Math.sin(t * 0.8 + lean) * 0.015; light.rotation.y = t * 0.3 + lean; } };
}
