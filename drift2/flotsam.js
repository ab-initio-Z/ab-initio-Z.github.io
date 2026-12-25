// 可以用勾索拉回來的碎片：石塊、鐵鎳合金、冰。每塊是什麼由 game/rules.js 的 drifting 決定
import * as THREE from "three";
import { TAU, randomFrom } from "../drift/models/kit.js";
import { stonesV6 } from "../drift/models/asteroid-v6.js";
import { dry } from "./dry.js";
import { ROUTE } from "./game/plan.js";
import { piecesIn } from "./game/turbulence.js";
import { drifting } from "./game/rules.js";
import { ice } from "./props/ice.js";
import { bottle } from "./props/bottle.js";
import { toolbox } from "./props/toolbox.js";

const SPECIAL = { bottle, toolbox }; // 偶爾漂來的特別東西

// 勾得到的東西都有一圈暖光，才不會和當背景的隕石混在一起
function halo() {
  const size = 64, canvas = Object.assign(document.createElement("canvas"), { width: size, height: size }), pen = canvas.getContext("2d"), fade = pen.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [at, light] of [[0, 0.36], [0.35, 0.17], [0.7, 0.04], [1, 0]]) fade.addColorStop(at, `rgb(255 255 255 / ${light})`);
  pen.fillStyle = fade;
  pen.fillRect(0, 0, size, size);
  return Object.assign(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(canvas), color: 0xffbe63, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }), { userData: { shared: true, dry: true } });
}
let HALO = null;

const NEAR = 9.5, WIDE = 8;      // 離航線多近、往外散多寬。左邊的地基最多鋪到 8 公尺

// taken(key)：已經勾走的。avoid：島和遺跡的位置
export function* flotsam({ seed: n, avoid, taken }) {
  const random = randomFrom(n * 53 + 11), group = new THREE.Group(), pieces = [], shapes = stonesV6().filter((s) => s.small);
  for (let i = 0; i < piecesIn(n); i++) {
    const key = `${n}:${i}`, { kind } = drifting(key), side = (n + i) % 2 ? 1 : -1;
    const at = new THREE.Vector3(side * (NEAR + random() * WIDE), 0.7 + random() * 2.6, (random() - 0.5) * ROUTE.flotsamEvery * 0.8);
    const start = random() * TAU, shape = shapes[Math.floor(random() * shapes.length)], size = 0.42 + random() * 0.18;
    if (taken(key) || avoid.some((a) => Math.hypot(at.x - a.x, at.z - a.z) < a.r + 2)) continue;
    const node = new THREE.Group(), special = SPECIAL[kind]?.(random);
    if (kind === "ice") node.add(ice(random).group);
    else if (special) node.add(special.group);
    else for (const { geometry, material, glow } of shape.parts) {
      if (glow) continue;
      const mesh = new THREE.Mesh(geometry, material);
      mesh.userData.keep = true; // 模型是共用的，漂過去時不要清掉
      mesh.scale.setScalar(size);
      mesh.castShadow = true;
      node.add(mesh);
    }
    if (!special) dry(node, kind === "stone" ? 0.55 : 0);
    if (kind === "iron") node.traverse((o) => { if (o.isMesh) o.material = METAL; });
    const light = new THREE.Sprite(HALO ??= halo());
    light.scale.setScalar(2.3);
    light.userData.keep = true;
    node.add(light);
    node.position.copy(at);
    group.add(node);
    pieces.push({ key, kind, node, at, start, special });
  }
  // stir：亂流有多強，0 到 1。碎片會繞著自己原本的位置打轉
  const update = (t, stir = 0) => {
    for (const { node, at, start, gone, special } of pieces) if (!gone) { // 被勾住的由 hook.js 移動
      node.position.set(at.x + Math.sin(t * 0.9 + start) * 1.6 * stir, at.y + Math.sin(t * 0.5 + start) * 0.18 + Math.sin(t * 1.3 + start * 2) * 0.7 * stir, at.z + Math.cos(t * 0.9 + start) * 1.6 * stir);
      if (special) special.update(t); // 自己會慢慢翻
      else node.rotation.set(t * 0.13 + start, t * 0.21 + start, 0);
    }
  };
  update(0);
  return { group, walls: [], pieces, update };
}
const METAL = new THREE.MeshStandardMaterial({ vertexColors: true, color: new THREE.Color(4.6, 3.5, 2.7), metalness: 0.65, roughness: 0.38, emissive: 0x2a1508 });
METAL.userData = { shared: true, dry: true };
