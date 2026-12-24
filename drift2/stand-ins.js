// 道具的代替品：正式的模型做好之前先用這些，介面和正式的相同。底部在 y = 0，正面朝 +z
import * as THREE from "three";
import { Build, PALETTE as P, TAU, roughen } from "../drift/models/kit.js";
import { dry } from "./dry.js";

const still = (b) => ({ group: dry(b.group()), update() {} });

// 生鏽的資源箱。open(k)：蓋子打開多少，0 到 1
export function chest() {
  const body = new Build(), lid = new Build(), rust = 0x8a4b2c, metal = 0x5f6675;
  body.add(new THREE.BoxGeometry(1.1, 0.55, 0.7), rust, { at: [0, 0.275, 0], top: 0xa8623a });
  for (const x of [-0.42, 0.42]) body.add(new THREE.BoxGeometry(0.1, 0.6, 0.76), metal, { at: [x, 0.28, 0], top: 0x8791a6 });
  lid.add(new THREE.BoxGeometry(1.14, 0.2, 0.74), rust, { at: [0, 0.1, 0.37], top: 0xc07a48 });
  lid.add(new THREE.BoxGeometry(0.16, 0.16, 0.08), 0xffc35c, { at: [0, 0.02, 0.76], glow: true });
  const group = dry(body.group()), hinge = dry(lid.group());
  hinge.position.set(0, 0.55, -0.37);
  group.add(hinge);
  return { group, update() {}, open(k) { hinge.rotation.x = -1.9 * k; } };
}

// 初級煉金台
export function forge() {
  const b = new Build();
  b.add(roughen(new THREE.CylinderGeometry(0.75, 0.95, 0.35, 8), 0.04, 2), P.rockDark, { at: [0, 0.17, 0], top: 0x8791a6 });
  b.add(new THREE.CylinderGeometry(0.4, 0.55, 0.6, 8), 0x7a4a2a, { at: [0, 0.62, 0], top: 0xc58a4a });
  b.add(new THREE.CylinderGeometry(0.82, 0.6, 0.18, 8), P.rockDark, { at: [0, 1, 0], top: 0xa9b3c8 });
  b.add(new THREE.TorusGeometry(0.62, 0.035, 5, 24).rotateX(Math.PI / 2), 0xffb347, { at: [0, 1.1, 0], glow: true });
  const group = dry(b.group()), core = new Build();
  core.add(new THREE.OctahedronGeometry(0.2), 0xff9a2f, { scale: [0.8, 1.4, 0.8], top: 0xffd48a, glow: true });
  const gem = core.group();
  group.add(gem);
  return { group, update(t) { gem.position.y = 1.65 + Math.sin(t * 1.4) * 0.06; gem.rotation.y = t * 0.7; } };
}

// 樹苗。grow(k)：長大多少，0 到 1
export function sapling() {
  const b = new Build();
  b.add(new THREE.CylinderGeometry(0.42, 0.48, 0.26, 10), P.woodDark, { at: [0, 0.13, 0], top: 0x5a4434 });
  const pot = dry(b.group()), t = new Build();
  t.add(new THREE.CylinderGeometry(0.03, 0.07, 1.3, 6), 0x7c5a40, { at: [0, 0.65, 0], top: 0xc79a68 });
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4, y = 0.75 + i * 0.09;
    t.add(new THREE.OctahedronGeometry(0.2), 0xff9a3d, { at: [Math.sin(a) * 0.26, y, Math.cos(a) * 0.26], scale: [0.8, 1.2, 0.8], top: 0xffe6a8, glow: i % 3 === 0 });
  }
  const tree = dry(t.group());
  tree.position.y = 0.2;
  pot.add(tree);
  return { group: pot, update(time) { tree.rotation.z = Math.sin(time * 1.1) * 0.03; }, grow(k) { tree.scale.setScalar(0.25 + 0.75 * k); } };
}

export function ice() {
  const b = new Build();
  for (let i = 0; i < 4; i++) b.add(roughen(new THREE.IcosahedronGeometry(0.34 - i * 0.05, 0), 0.05, i), 0x7fc4e8, { at: [Math.sin(i * 1.9) * 0.24 * !!i, 0.3 + i * 0.08, Math.cos(i * 1.9) * 0.24 * !!i], turn: [i, i * 2, 0], top: 0xeafaff, glow: i === 1 });
  return still(b);
}

export function amber() {
  const b = new Build();
  b.add(new THREE.OctahedronGeometry(0.15), 0xff8a1f, { at: [0, 0.2, 0], scale: [0.85, 1.4, 0.85], top: 0xffd27a, glow: true });
  return still(b);
}

// 換來的裝飾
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
  return still(b);
}

/* ---------- 勾索：飛出去、勾住、拉回來 ---------- */

export function createHook(scene) {
  const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1, 5).rotateX(Math.PI / 2).translate(0, 0, 0.5), new THREE.MeshBasicMaterial({ color: 0xffd9a0 }));
  const tip = new THREE.Mesh(new THREE.OctahedronGeometry(0.1), new THREE.MeshBasicMaterial({ color: 0xffb347 }));
  rope.visible = tip.visible = false;
  rope.frustumCulled = false;
  scene.add(rope, tip);
  const start = new THREE.Vector3(), goal = new THREE.Vector3();
  let shot = null;
  return {
    get busy() { return !!shot; },
    fire({ from, target, done }) {
      if (shot) return;
      shot = { from, target, done, out: 0, at: from().clone(), caught: false };
      rope.visible = tip.visible = true;
    },
    update(dt) {
      if (!shot) return;
      start.copy(shot.from());
      if (!shot.caught) {
        shot.target.getWorldPosition(goal);
        const far = goal.distanceTo(shot.at), go = 55 * dt;
        shot.caught = far <= go;
        shot.at.lerp(goal, shot.caught ? 1 : go / far);
        if (shot.caught) scene.attach(shot.target);
      } else {
        const far = start.distanceTo(shot.at), go = (9 + shot.out * 26) * dt;
        shot.out += dt;
        if (far <= go + 0.4) {
          const { done, target } = shot;
          target.removeFromParent();
          rope.visible = tip.visible = false;
          shot = null;
          return done();
        }
        shot.at.lerp(start, go / far);
        shot.target.position.copy(shot.at);
      }
      tip.position.copy(shot.at);
      rope.position.copy(start);
      rope.lookAt(shot.at);
      rope.scale.z = Math.max(start.distanceTo(shot.at), 0.01);
    },
  };
}
