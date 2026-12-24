// 星際旅人：補丁太空衣、紅圍巾、背著行囊，手上拿一支鑲著外星晶石的船槳。高 1.8，腳底在 y = 0，面向 -z
import * as THREE from "three";
import { Build, PALETTE as P } from "./kit.js";
import { rod, sheet } from "./alive.js";

export function createTraveler() {
  let b = new Build();
  const box = (at, scale, color, options) => b.add(new THREE.BoxGeometry(), color, { at, scale, ...options });
  const ball = (at, r, color, options) => b.add(new THREE.IcosahedronGeometry(r, 1), color, { at, ...options });
  const suit = { top: P.cloth, sides: 8 };
  const legs = []; // 兩隻腳分開做，走路時才能擺動

  // 腳與腿：左腳略往前
  for (const [s, step] of [[-1, -0.07], [1, 0.05]]) {
    const x = s * 0.125;
    b = new Build();
    box([x, 0.035, step - 0.035], [0.17, 0.07, 0.31], P.rockDark);
    box([x, 0.125, step - 0.02], [0.155, 0.13, 0.26], P.woodDark, { top: P.wood });
    rod(b, [x, 0.16, step], [x * 0.95, 0.45, step * 0.6 - 0.015], 0.087, P.rope, { ...suit, end: 0.093 });
    b.add(new THREE.CylinderGeometry(0.1, 0.1, 0.06, 8), P.red, { at: [x, 0.2, step] });
    ball([x, 0.46, step * 0.6 - 0.045], 0.075, P.wood, { top: P.woodLight }); // 護膝
    rod(b, [x * 0.95, 0.45, step * 0.6 - 0.01], [x * 0.8, 0.77, 0], 0.095, P.rope, { ...suit, end: 0.115 });
    legs.push(hinge(b.group(), HIP));
  }

  // 身體
  b = new Build();
  b.add(new THREE.CylinderGeometry(0.2, 0.225, 0.2, 8), P.rope, { at: [0, 0.8, 0], scale: [1, 1, 0.8], top: P.cloth });
  b.add(new THREE.CylinderGeometry(0.25, 0.2, 0.4, 8), P.rope, { at: [0, 1.07, 0], scale: [1, 1, 0.76], top: P.cloth });
  b.add(new THREE.CylinderGeometry(0.225, 0.225, 0.075, 8), P.woodDark, { at: [0, 0.89, 0], scale: [1, 1, 0.82], top: P.wood }); // 皮帶
  box([0, 0.89, -0.185], [0.09, 0.085, 0.03], P.bamboo);
  box([-0.17, 0.81, -0.13], [0.12, 0.13, 0.08], P.wood, { turn: [0, 0.6, 0], top: P.woodLight }); // 腰包
  box([0, 1.09, -0.185], [0.2, 0.15, 0.055], P.metal); // 胸前的生命維持裝置
  box([-0.045, 1.11, -0.216], [0.07, 0.055, 0.02], P.alien, { glow: true });
  box([0.05, 1.12, -0.216], [0.035, 0.03, 0.02], P.lantern, { glow: true });
  box([0.05, 1.07, -0.216], [0.035, 0.03, 0.02], P.red, { glow: true });
  box([0.12, 0.985, -0.165], [0.085, 0.085, 0.02], P.blue, { turn: [0, -0.35, 0.2] }); // 補丁
  for (const s of [-1, 1]) box([s * 0.145, 1.13, -0.145], [0.05, 0.34, 0.04], P.wood, { turn: [-0.08, s * -0.5, 0] }); // 背帶

  // 右手握槳，左手叉腰
  const arm = (shoulder, elbow, hand) => {
    ball(shoulder, 0.098, P.cloth);
    rod(b, shoulder, elbow, 0.08, P.rope, { ...suit, end: 0.072 });
    ball(elbow, 0.076, P.rope, { top: P.cloth });
    rod(b, elbow, hand, 0.07, P.rope, { ...suit, end: 0.066 });
    const wrist = elbow.map((n, i) => n + (hand[i] - n) * 0.82);
    rod(b, wrist, hand, 0.078, P.red, { sides: 8 });
    ball(hand, 0.064, P.woodDark, { top: P.wood });
  };
  arm([0.27, 1.2, 0], [0.37, 0.96, -0.05], [0.39, 1.04, -0.27]);
  arm([-0.27, 1.2, 0], [-0.44, 0.99, 0.05], [-0.25, 0.86, -0.08]);

  // 船槳：槳葉朝上，中間鑲著晶石
  const px = 0.4, pz = -0.29;
  rod(b, [px, 0, pz], [px, 1.32, pz], 0.027, P.woodDark, { top: P.woodLight });
  for (const y of [0.94, 1.14, 1.29]) b.add(new THREE.CylinderGeometry(0.037, 0.037, 0.055, 6), P.rope, { at: [px, y, pz] });
  const blade = [[-0.035, 1.28], [0.035, 1.28], [0.115, 1.42], [0.115, 1.68], [0.06, 1.8], [-0.06, 1.8], [-0.115, 1.68], [-0.115, 1.42]];
  const shape = new THREE.Shape(blade.map(([x, y]) => new THREE.Vector2(x, y)));
  b.add(new THREE.ExtrudeGeometry(shape, { depth: 0.035, bevelEnabled: false }).translate(0, 0, -0.0175), P.wood, { at: [px, 0, pz], top: P.woodLight });
  box([px, 1.735, pz], [0.2, 0.035, 0.045], P.red);
  b.add(new THREE.OctahedronGeometry(0.062), P.alien, { at: [px, 1.55, pz], scale: [0.85, 1.6, 0.75], top: P.cloth, glow: true });

  // 圍巾：繞一圈，尾巴往後飄
  b.add(new THREE.TorusGeometry(0.155, 0.062, 6, 10), P.red, { at: [0, 1.3, 0], turn: [Math.PI / 2 - 0.1, 0, 0] });
  for (const [x, length, lift] of [[0.1, 0.62, 0.1], [0.17, 0.46, 0.02]]) {
    b.add(sheet(2, 6, (u, v) => [
      (u - 0.5) * 0.13 + v * 0.16, Math.sin(v * 5) * 0.045 - v * 0.2 + lift * v, v * length + Math.abs(u - 0.5) * 0.03 * v]),
    P.red, { at: [x, 1.29, 0.12], top: P.coralPink });
  }

  // 頭盔：前面是深色面罩，頂到 1.8
  b.add(new THREE.CylinderGeometry(0.16, 0.18, 0.07, 10), P.metal, { at: [0, 1.355, 0] });
  b.add(new THREE.SphereGeometry(0.222, 14, 10), P.rope, { at: [0, 1.56, 0], top: 0xffffff, smooth: true });
  b.add(new THREE.SphereGeometry(0.196, 12, 9), P.woodDark, { at: [0, 1.56, -0.052], top: P.blue, smooth: true });
  b.add(new THREE.TorusGeometry(0.18, 0.024, 5, 18), P.bamboo, { at: [0, 1.56, -0.128] });
  box([-0.075, 1.64, -0.222], [0.075, 0.022, 0.012], P.cloth, { turn: [-0.35, 0.35, 0.35], glow: true }); // 面罩反光
  for (const s of [-1, 1]) {
    b.add(new THREE.CylinderGeometry(0.06, 0.07, 0.05, 8), P.metal, { at: [s * 0.225, 1.56, 0.01], turn: [0, 0, Math.PI / 2] });
    spark(b, [s * 0.255, 1.56, 0.01]);
  }
  rod(b, [-0.235, 1.58, 0.05], [-0.26, 1.745, 0.075], 0.011, P.metal, { sides: 4 }); // 天線
  ball([-0.262, 1.755, 0.077], 0.026, P.red, { glow: true });

  // 行囊：木框背包、捲起的毯子、小燈
  box([0, 1.07, 0.29], [0.36, 0.42, 0.2], P.wood, { top: P.woodLight });
  box([0, 1.25, 0.29], [0.39, 0.09, 0.235], P.woodDark, { top: P.wood });
  for (const s of [-1, 1]) {
    box([s * 0.1, 1.09, 0.397], [0.035, 0.4, 0.02], P.rope);
    box([s * 0.215, 0.99, 0.29], [0.07, 0.19, 0.14], P.leafDark, { top: P.leaf });
  }
  box([0, 1.03, 0.4], [0.13, 0.13, 0.035], P.woodLight);
  const roll = { turn: [0, 0, Math.PI / 2] };
  b.add(new THREE.CylinderGeometry(0.083, 0.083, 0.5, 8), P.blue, { at: [0, 0.8, 0.29], ...roll });
  for (const s of [-1, 1]) b.add(new THREE.CylinderGeometry(0.09, 0.09, 0.04, 8), P.rope, { at: [s * 0.14, 0.8, 0.29], ...roll });
  b.add(new THREE.CylinderGeometry(0.045, 0.04, 0.09, 6), P.lantern, { at: [-0.29, 0.92, 0.38], top: P.cloth, glow: true });
  b.add(new THREE.ConeGeometry(0.06, 0.05, 6), P.rust, { at: [-0.29, 0.99, 0.38] });

  const body = b.group();
  body.add(...legs);
  const lean = hinge(body, 0.95); // 游泳時以腰為中心往前趴
  const group = new THREE.Group();
  group.add(lean);
  return {
    group,
    // stride：腳步的進度；pace：0 站著、1 正在移動；swimming：在水裡
    update(t, { stride = 0, pace = 0, swimming = false, dt = 0 } = {}) {
      const still = 1 - pace;
      body.rotation.set(Math.sin(t * 0.55) * 0.012 * still, Math.sin(t * 0.21) * 0.06 * still, -Math.sin(t * 0.7) * 0.02 * still); // 站著時隨著浪輕輕調整重心
      lean.rotation.x += ((swimming ? -0.15 - 1.05 * pace : -0.05 * pace) - lean.rotation.x) * (1 - Math.exp(-dt * 5));
      const swing = Math.sin(stride) * (swimming ? 0.12 + 0.28 * pace : 0.55 * pace);
      legs[0].rotation.x = swing;
      legs[1].rotation.x = -swing;
      lean.position.y = 0.95 + (swimming ? 0 : Math.abs(Math.cos(stride)) * 0.03 * pace);
    },
  };
}

const HIP = 0.77;
// 讓 part 可以繞著高度 y 的地方轉動
function hinge(part, y) {
  part.position.y = -y;
  const pivot = new THREE.Group();
  pivot.position.y = y;
  return pivot.add(part);
}

function spark(b, at) {
  b.add(new THREE.OctahedronGeometry(0.03), P.alien, { at, glow: true });
}
