import * as THREE from "three";
import { Build, PALETTE as P, TAU, randomFrom } from "../../drift/models/kit.js";
import { AMBER, AMBER_LIGHT, BRASS, BRASS_LIGHT, metal, done } from "./common.js";

// 漂流瓶：透明的玻璃瓶，裡面一捲紙和一點琥珀光，瓶頸綁著布條。原點在瓶子中間，在太空裡慢慢翻
const GLASS = new THREE.MeshStandardMaterial({ color: 0x8fe6dc, roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.34, depthWrite: false, emissive: 0x2c8a86, emissiveIntensity: 0.55, side: THREE.DoubleSide });
GLASS.userData = { shared: true, dry: true };
const SHAPE = [[0, -0.42], [0.2, -0.42], [0.235, -0.37], [0.235, 0.06], [0.2, 0.17], [0.09, 0.27], [0.08, 0.41], [0.105, 0.42], [0.105, 0.47], [0.075, 0.47]];

export function bottle(random = randomFrom(1)) {
  const b = new Build(), lean = random() * 0.14;
  b.add(new THREE.CylinderGeometry(0.07, 0.085, 0.17, 8), P.woodDark, { at: [0, 0.49, 0], top: P.wood }); // 軟木塞
  // 一捲紙，用繩子綁著
  b.add(new THREE.CylinderGeometry(0.085, 0.085, 0.5, 10), 0xd9c08c, { at: [0.03, -0.1, 0], turn: [0, 0, lean], top: 0xfff0c8 });
  b.add(new THREE.CylinderGeometry(0.095, 0.095, 0.05, 10), 0xa8322a, { at: [0.03, -0.1, 0], turn: [0, 0, lean], top: 0xd8594a });
  b.add(new THREE.OctahedronGeometry(0.075), AMBER, { at: [-0.09, -0.31, 0.06], top: AMBER_LIGHT, glow: true }); // 瓶底的琥珀
  for (const [x, y, z] of [[0.13, 0.02, 0.1], [-0.12, 0.05, -0.08], [-0.13, -0.12, 0.1]]) b.add(new THREE.OctahedronGeometry(0.022), AMBER, { at: [x, y, z], top: AMBER_LIGHT, glow: true });
  // 瓶頸的銅環和兩條飄起來的布
  b.add(new THREE.CylinderGeometry(0.1, 0.1, 0.045, 12), BRASS, { at: [0, 0.32, 0], ...metal(BRASS_LIGHT) });
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) b.add(new THREE.BoxGeometry(0.14, 0.012, 0.075), 0xa8322a, { at: [s * (0.15 + i * 0.12), 0.31 - s * i * 0.03 - i * i * 0.012, 0.02 * i], turn: [0.2 * i, 0, -s * (0.1 + i * 0.16)], top: 0xe0705c });
  const group = new THREE.Group(), body = done(b), glass = new THREE.Mesh(new THREE.LatheGeometry(SHAPE.map(([x, y]) => new THREE.Vector2(x, y)), 14), GLASS), at = random() * TAU;
  glass.renderOrder = 2;
  body.add(glass);
  group.add(body);
  return { group, update(t) { body.rotation.set(0.5 + Math.sin(t * 0.4 + at) * 0.2, t * 0.3 + at, 0.35 + Math.sin(t * 0.31 + at) * 0.15); } };
}
