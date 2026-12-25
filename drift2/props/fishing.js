// 釣魚用的東西：釣竿、浮標、線、三種星魚、玻璃缸。漂流瓶在 bottle.js
//   fishingRod()          回傳 { group, tip, bend(k), turning, update(t) }。原點在握把，竿子朝 -z
//     tip 是竿尖在 group 裡的位置，會跟著 bend 移動；bend：0 是直的，1 是拉到最彎；turning 是捲線器的轉速，寫法和勾索槍一樣
//   bobber()              回傳 { group, sink(k), update(t) }。原點是浮標平常漂的高度。sink：0 平常，1 整個被拉下去
//   fishLine()            回傳 { group, set(from, to, sag) }。from、to 是 group 上一層的座標；sag 是中間垂下幾公尺
//   starfish(kind, random) 回傳 { group, update(t) }。魚頭朝 -z，長約 0.4 公尺，在原地游。kind 是 0 到 2，名字在 FISH
//   fishbowl(random)      回傳 { group, show(kinds), update(t) }。kinds 是缸裡的魚，例如 [0, 2]，最多三隻。原點在底部
import * as THREE from "three";
import { Build, PALETTE as P, TAU, randomFrom, roughen } from "../../drift/models/kit.js";
import { rod } from "../../drift/models/alive.js";
import { KIND } from "../../drift/models/surface.js";
import { dry } from "../dry.js";
import { AMBER, AMBER_LIGHT, BRASS, BRASS_LIGHT, IRON, IRON_LIGHT, RUNE, STONE, STONE_LIGHT, box, done, metal } from "./common.js";

const { clamp, smoothstep } = THREE.MathUtils;
export const FISH = [{ name: "燈芯魚" }, { name: "彗尾魚" }, { name: "月牙魚" }];

/* ---------- 釣竿 ---------- */

const LONG = 2.3, STIFF = 0.35; // 竿子多長；靠近手的這一段不會彎

export function fishingRod() {
  const b = new Build(), reel = new Build();
  const thick = (z) => 0.019 - 0.013 * z / LONG;
  for (let i = 0; i < 12; i++) { // 竹節，一節一節才彎得起來
    const z0 = i * LONG / 12, z1 = (i + 1) * LONG / 12;
    rod(b, [0, 0, -z0], [0, 0, -z1], thick(z0), P.bamboo, { end: thick(z1), top: 0xf0d58a, kind: KIND.bamboo });
    if (i % 2) rod(b, [0, 0, -z1 + 0.012], [0, 0, -z1 - 0.012], thick(z1) + 0.004, P.woodDark, { top: P.wood });
  }
  rod(b, [0, 0, 0.3], [0, 0, -0.16], 0.024, P.woodDark, { sides: 8, top: P.wood });               // 握把
  for (const z of [0.3, 0.02, -0.16]) rod(b, [0, 0, z + 0.014], [0, 0, z - 0.014], 0.029, BRASS, { sides: 8, ...metal(BRASS_LIGHT) });
  for (let i = 0; i < 5; i++) rod(b, [0, 0, 0.24 - i * 0.034], [0, 0, 0.216 - i * 0.034], 0.028, 0xa8322a, { sides: 8, top: 0xd8594a }); // 纏布
  for (const k of [0.35, 0.6, 0.82, 1]) b.add(new THREE.TorusGeometry(0.02 - k * 0.006, 0.0035, 4, 8), BRASS, { at: [0, thick(k * LONG) + 0.015, -k * LONG], ...metal(BRASS_LIGHT) }); // 過線的環
  b.add(new THREE.OctahedronGeometry(0.02), RUNE, { at: [0, 0, -LONG - 0.02], scale: [0.8, 0.8, 1.6], glow: true }); // 竿尖一點光
  b.add(new THREE.OctahedronGeometry(0.022), AMBER, { at: [0, 0, 0.33], top: AMBER_LIGHT, glow: true });
  rod(b, [0, 0, -0.09], [0, -0.07, -0.09], 0.011, IRON, metal(IRON_LIGHT)); // 捲線器的腳
  for (const s of [-1, 1]) reel.add(new THREE.CylinderGeometry(0.05, 0.05, 0.008, 12).rotateZ(Math.PI / 2), BRASS, { at: [s * 0.026, 0, 0], ...metal(BRASS_LIGHT) });
  reel.add(new THREE.CylinderGeometry(0.036, 0.036, 0.046, 10).rotateZ(Math.PI / 2), 0xbfeef2, { top: 0xffffff });
  rod(reel, [0.03, 0, 0], [0.05, 0, 0], 0.007, IRON, metal(IRON_LIGHT));
  rod(reel, [0.05, 0, 0], [0.05, 0.05, 0], 0.006, IRON, metal(IRON_LIGHT));
  rod(reel, [0.05, 0.05, 0], [0.085, 0.05, 0], 0.011, P.woodDark, { top: P.wood });

  const group = done(b), drum = done(reel), tip = new THREE.Vector3(0, 0, -LONG);
  drum.position.set(0, -0.1, -0.09);
  // 彎竿子：離手越遠轉得越多。先算好每一段中心線的位置，再把頂點搬過去
  const meshes = group.children.map((mesh) => ({ at: mesh.geometry.attributes.position, from: mesh.geometry.attributes.position.array.slice() }));
  for (const mesh of group.children) mesh.frustumCulled = false;
  group.add(drum);
  const STEPS = 24, line = Array.from({ length: STEPS + 1 }, () => [0, 0, 0]); // [y, z, 角度]
  let bent = 0, last = null;
  function bend(k) {
    if (Math.abs(k - bent) < 0.002) return;
    bent = k;
    const free = LONG - STIFF, step = free / STEPS;
    let y = 0, z = -STIFF;
    for (let i = 0; i <= STEPS; i++) {
      const angle = k * 1.25 * (i / STEPS) ** 1.6;
      line[i] = [y, z, angle];
      y -= Math.sin(angle) * step;
      z -= Math.cos(angle) * step;
    }
    for (const { at, from } of meshes) {
      for (let i = 0; i < at.count; i++) {
        const y0 = from[i * 3 + 1], far = -from[i * 3 + 2] - STIFF;
        if (far <= 0) continue;
        const f = Math.min(far / step, STEPS), n = Math.min(Math.floor(f), STEPS - 1), [ly, lz, angle] = line[n], over = far - n * step, c = Math.cos(angle), s = Math.sin(angle);
        at.setY(i, ly - s * over + c * y0);
        at.setZ(i, lz - c * over - s * y0);
      }
      at.needsUpdate = true;
    }
    tip.set(0, line[STEPS][0], line[STEPS][1]);
  }
  return {
    group, tip, bend, turning: 0,
    update(t) {
      const dt = last === null ? 0 : clamp(t - last, 0, 0.1);
      last = t;
      drum.rotation.x += this.turning * dt;
    },
  };
}

/* ---------- 浮標和線 ---------- */

const CALM = new THREE.Color(AMBER_LIGHT), ALERT = new THREE.Color(RUNE);

export function bobber() {
  const b = new Build(), group = new THREE.Group();
  b.add(new THREE.SphereGeometry(0.075, 10, 5, 0, TAU, 0, Math.PI / 2), 0xa8322a, { top: 0xe8674f });       // 上半紅、下半白
  b.add(new THREE.SphereGeometry(0.075, 10, 5, 0, TAU, Math.PI / 2, Math.PI / 2), 0xb9b2a0, { top: P.cloth });
  b.add(new THREE.CylinderGeometry(0.079, 0.079, 0.016, 12), BRASS, metal(BRASS_LIGHT));
  rod(b, [0, 0.07, 0], [0, 0.2, 0], 0.008, P.woodDark, { top: P.wood });
  rod(b, [0, -0.07, 0], [0, -0.13, 0], 0.012, IRON, { end: 0.004, ...metal(IRON_LIGHT) });
  const body = done(b);
  const lamp = new THREE.Mesh(new THREE.OctahedronGeometry(0.036), new THREE.MeshBasicMaterial({ color: CALM }));
  lamp.position.y = 0.23;
  body.add(lamp);
  body.scale.setScalar(1.35); // 比真的大一點，站遠了才看得到
  // 太空沒有水面，用一圈圈的光代替漣漪
  const rings = [0, 1].map(() => {
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: CALM, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    group.add(ring);
    return ring;
  });
  group.add(body);
  let down = 0;
  return {
    group,
    sink(k) { down = k; },
    update(t) {
      const pull = smoothstep(down, 0, 1);
      body.position.y = Math.sin(t * 1.7) * 0.025 * (1 - pull) - pull * (0.34 + Math.sin(t * 23) * 0.03);
      body.rotation.set(Math.sin(t * 1.1) * 0.12 + Math.sin(t * 19) * 0.12 * pull, t * 0.3, Math.cos(t * 1.4) * 0.12);
      lamp.material.color.lerpColors(CALM, ALERT, pull);
      lamp.scale.setScalar(1 + pull * (0.9 + Math.sin(t * 14) * 0.3));
      rings.forEach((ring, i) => {
        const k = (t * (0.35 + 0.9 * Math.round(pull)) + i / 2) % 1;
        ring.scale.setScalar(0.1 + k * (0.38 + pull * 0.75));
        ring.material.opacity = (1 - k) ** 1.5 * (0.35 + pull * 0.65);
        ring.material.color.copy(lamp.material.color);
      });
    },
  };
}

const LINKS = 14, THIN = 0.005;

export function fishLine() {
  const group = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 4, 1, true), new THREE.MeshBasicMaterial({ color: 0xbfeef2, transparent: true, opacity: 0.75 }), LINKS);
  group.frustumCulled = false;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), way = new THREE.Vector3(), link = new THREE.Object3D(), UP = new THREE.Vector3(0, 1, 0);
  return {
    group,
    set(from, to, sag = 0) {
      const point = (k, out) => { out.lerpVectors(from, to, k).y -= sag * 4 * k * (1 - k); };
      for (let i = 0; i < LINKS; i++) {
        point(i / LINKS, a);
        point((i + 1) / LINKS, b);
        const long = Math.max(way.subVectors(b, a).length(), 1e-5);
        link.position.addVectors(a, b).multiplyScalar(0.5);
        link.quaternion.setFromUnitVectors(UP, way.divideScalar(long));
        link.scale.set(THIN, long, THIN);
        link.updateMatrix();
        group.setMatrixAt(i, link.matrix);
      }
      group.instanceMatrix.needsUpdate = true;
    },
  };
}

/* ---------- 星魚 ---------- */

// 魚身：沿著 z 的外形 [[z, 高的一半], ...]，從頭到尾；flat 是左右多扁
function hull(shape, flat, sides = 8) {
  return new THREE.LatheGeometry(shape.map(([z, r]) => new THREE.Vector2(Math.max(r, 0.0005), z)), sides).rotateX(Math.PI / 2).scale(flat, 1, 1);
}
// 鰭：[z, y] 圍成的一片，中間厚、邊緣薄，兩面都看得到
function fin(points, thick = 0.008) {
  const middle = points.reduce((m, [z, y]) => [m[0] + z / points.length, m[1] + y / points.length], [0, 0]), out = [];
  points.forEach(([z, y], i) => {
    const [z1, y1] = points[(i + 1) % points.length];
    for (const s of [-1, 1]) { // 兩面的順序相反，正面才朝外
      const edge = [[0, y, z], [0, y1, z1]];
      if (s < 0) edge.reverse();
      out.push(...edge[0], ...edge[1], s * thick, middle[1], middle[0]);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(out, 3));
  g.computeVertexNormals();
  return g;
}
class Flesh extends Build { add(geometry, color, options) { return super.add(geometry, color, { kind: KIND.plain, ...options }); } } // 不要木頭或布的紋路

const MAKE = [
  // 燈芯魚：圓圓的，頭上垂著一盞小燈
  (b, tail) => {
    b.add(hull([[-0.13, 0], [-0.115, 0.045], [-0.06, 0.092], [0.01, 0.1], [0.08, 0.066], [0.13, 0.024]], 0.72), 0xffc98a, { top: 0xc2521d });
    b.add(fin([[-0.05, 0.085], [0.0, 0.15], [0.06, 0.135], [0.07, 0.06]]), 0xe07a2e, { top: 0xffd08a });
    b.add(fin([[0.02, -0.08], [0.07, -0.125], [0.09, -0.05]]), 0xffd08a, { top: 0xe07a2e });
    for (const s of [-1, 1]) b.add(fin([[-0.02, 0], [0.05, -0.03], [0.075, 0.015], [0.03, 0.04]]), 0xe07a2e, { at: [s * 0.068, -0.02, -0.01], turn: [0, s * 0.6, 0], top: 0xffd08a });
    rod(b, [0, 0.08, -0.08], [0, 0.16, -0.12], 0.005, 0x8a3a18);
    rod(b, [0, 0.16, -0.12], [0, 0.15, -0.19], 0.004, 0x8a3a18);
    b.add(new THREE.OctahedronGeometry(0.024), AMBER, { at: [0, 0.125, -0.195], scale: [1, 1.3, 1], top: AMBER_LIGHT, glow: true });
    for (const [z, y] of [[-0.01, -0.035], [0.035, -0.02], [0.075, -0.008]]) for (const s of [-1, 1]) b.add(new THREE.OctahedronGeometry(0.009), AMBER_LIGHT, { at: [s * (0.066 - Math.max(z, 0) * 0.42), y, z], glow: true });
    tail.add(fin([[-0.01, 0.018], [0.09, 0.085], [0.075, 0], [0.09, -0.085], [-0.01, -0.018]]), 0xe07a2e, { top: 0xffd08a });
    return { eye: [0.062, 0.025, -0.075], size: 0.02, tail: 0.125, beat: 5, sway: 0.5 };
  },
  // 彗尾魚：細長，身上一排光點，後面拖著長長的尾巴
  (b, tail) => {
    b.add(hull([[-0.17, 0], [-0.14, 0.025], [-0.07, 0.048], [0.02, 0.046], [0.1, 0.026], [0.15, 0.012]], 0.7), 0xc4f2ff, { top: 0x2456a8 });
    b.add(fin([[-0.03, 0.044], [0.05, 0.1], [0.06, 0.036]]), 0x3f86d8, { top: 0xa8ecff });
    b.add(fin([[0.03, -0.04], [0.1, -0.075], [0.09, -0.022]]), 0xa8ecff, { top: 0x3f86d8 });
    for (const s of [-1, 1]) b.add(fin([[-0.03, 0], [0.07, -0.03], [0.05, 0.015]]), 0x3f86d8, { at: [s * 0.03, -0.012, -0.03], turn: [0, s * 0.7, 0], top: 0xa8ecff });
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) b.add(new THREE.OctahedronGeometry(0.0075), RUNE, { at: [s * (0.036 - Math.abs(i - 1.6) * 0.0045), 0.004, -0.085 + i * 0.048], glow: true });
    for (const s of [-1, 1]) tail.add(fin([[-0.01, 0], [0.09, s * 0.055], [0.3, s * 0.1], [0.12, s * 0.018]]), 0x3f86d8, { top: 0xa8ecff });
    tail.add(fin([[0, 0.006], [0.2, 0.012], [0.24, 0], [0.2, -0.012], [0, -0.006]]), RUNE, { glow: true });
    return { eye: [0.027, 0.012, -0.12], size: 0.013, tail: 0.145, beat: 7, sway: 0.34 };
  },
  // 月牙魚：扁扁的，上下兩片長鰭往後彎，合起來像月亮
  (b, tail) => {
    b.add(hull([[-0.11, 0], [-0.09, 0.04], [-0.03, 0.1], [0.03, 0.1], [0.08, 0.045], [0.11, 0.018]], 0.36, 10), 0xf2eaff, { top: 0x7a5cc0 });
    for (const s of [-1, 1]) {
      b.add(fin([[-0.035, s * 0.09], [0.03, s * 0.185], [0.055, s * 0.09]]), 0xa98be6, { top: 0xf2eaff });
      b.add(fin([[0.0, s * 0.14], [0.03, s * 0.185], [0.17, s * 0.235], [0.06, s * 0.15]], 0.006), 0xa98be6, { top: 0xf2eaff });
      const moon = new THREE.TorusGeometry(0.052, 0.0055, 4, 10, Math.PI * 1.1).rotateZ(-Math.PI * 0.55).rotateY(-Math.PI / 2); // 身上一彎亮亮的月牙，缺口朝前
      b.add(moon, 0xfff1c2, { at: [s * 0.036, 0, 0.0], glow: true });
      b.add(fin([[-0.02, 0], [0.05, -0.025], [0.06, 0.02]]), 0xa98be6, { at: [s * 0.034, -0.03, -0.03], turn: [0, s * 0.7, 0], top: 0xf2eaff });
    }
    tail.add(fin([[-0.01, 0.014], [0.08, 0.06], [0.06, 0], [0.08, -0.06], [-0.01, -0.014]]), 0xa98be6, { top: 0xf2eaff });
    return { eye: [0.021, 0.022, -0.07], size: 0.015, tail: 0.105, beat: 3.6, sway: 0.42 };
  },
];

export function starfish(kind = 0, random = randomFrom(1)) {
  const b = new Flesh(), t0 = new Flesh(), group = new THREE.Group(), swim = new THREE.Group(), at = random() * TAU;
  const { eye: [x, y, z], size, tail: back, beat, sway } = MAKE[kind](b, t0);
  for (const s of [-1, 1]) {
    b.add(new THREE.IcosahedronGeometry(size, 1), 0x10131f, { at: [s * x, y, z], smooth: true });
    b.add(new THREE.IcosahedronGeometry(size * 0.34, 0), 0xffffff, { at: [s * (x + size * 0.75), y + size * 0.4, z - size * 0.45], glow: true });
  }
  const body = dry(b.group(), 0.32), tail = dry(t0.group(), 0.32); // 自己帶一點光，暗的地方也看得到
  tail.position.z = back;
  swim.add(body, tail);
  group.add(swim);
  group.scale.setScalar(0.94 + random() * 0.12);
  return {
    group,
    update(t) {
      const wave = t * beat + at;
      tail.rotation.y = Math.sin(wave) * sway;
      swim.rotation.set(Math.sin(t * 0.7 + at) * 0.06, Math.sin(wave + 1.4) * sway * 0.2, Math.sin(t * 0.9 + at) * 0.05);
      swim.position.y = Math.sin(t * 1.1 + at) * 0.012;
    },
  };
}

/* ---------- 玻璃缸 ---------- */

const GLASS = new THREE.MeshStandardMaterial({ color: 0xbfeef2, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.2, depthWrite: false, emissive: 0x2c8a86, emissiveIntensity: 0.35, side: THREE.DoubleSide });
const GLOWATER = new THREE.MeshBasicMaterial({ color: 0x6fe0ee, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide });
for (const m of [GLASS, GLOWATER]) m.userData = { shared: true, dry: true };
const BOWL = 0.92, WIDE = 0.46, FULL = 0.2; // 缸的中心多高、半徑多大、水面比中心高多少
const SHAPE = [[0.2, -0.41], [0.33, -0.32], [0.43, -0.16], [0.46, 0], [0.43, 0.16], [0.33, 0.31], [0.31, 0.35], [0.345, 0.39]];

export function fishbowl(random = randomFrom(1)) {
  const b = new Build(), group = new THREE.Group();
  // 底座：石頭腳、木檯面、銅環
  for (let i = 0; i < 4; i++) {
    const a = (i + 0.5) * TAU / 4;
    rod(b, [Math.sin(a) * 0.33, 0, Math.cos(a) * 0.33], [Math.sin(a) * 0.24, 0.4, Math.cos(a) * 0.24], 0.042, P.woodDark, { end: 0.034, top: P.wood });
    b.add(roughen(new THREE.IcosahedronGeometry(0.075, 0), 0.015, random() * 9), STONE, { at: [Math.sin(a) * 0.33, 0.035, Math.cos(a) * 0.33], scale: [1, 0.7, 1], top: STONE_LIGHT });
  }
  b.add(new THREE.CylinderGeometry(0.37, 0.35, 0.06, 10), P.woodDark, { at: [0, 0.42, 0], top: P.woodLight });
  b.add(new THREE.CylinderGeometry(0.25, 0.29, 0.06, 14), BRASS, { at: [0, 0.48, 0], ...metal(BRASS_LIGHT) });
  b.add(new THREE.TorusGeometry(0.345, 0.014, 5, 24).rotateX(Math.PI / 2), BRASS, { at: [0, BOWL + 0.39, 0], ...metal(BRASS_LIGHT) });
  // 缸底：碎石、發光的晶體、一叢草
  b.add(roughen(new THREE.CylinderGeometry(0.33, 0.2, 0.09, 12, 1), 0.012, random() * 9), 0x3f4a66, { at: [0, BOWL - 0.345, 0], top: 0x8390ad });
  for (let i = 0; i < 9; i++) { const a = random() * TAU, r = random() * 0.25; b.add(new THREE.IcosahedronGeometry(0.022 + random() * 0.022, 0), STONE, { at: [Math.sin(a) * r, BOWL - 0.295, Math.cos(a) * r], turn: [random() * 3, random() * 3, 0], top: STONE_LIGHT }); }
  for (const [px, pz, high] of [[0.13, -0.08, 0.075], [0.19, -0.02, 0.05]]) b.add(new THREE.OctahedronGeometry(high * 0.5), AMBER, { at: [px, BOWL - 0.3 + high * 0.6, pz], scale: [1, 2, 1], turn: [0.1, random(), -0.15], top: AMBER_LIGHT, glow: true });
  for (let i = 0; i < 5; i++) { const a = random() * TAU, lean = 0.04 + random() * 0.05, high = 0.16 + random() * 0.14; rod(b, [-0.14, BOWL - 0.31, 0.03], [-0.14 + Math.sin(a) * lean, BOWL - 0.31 + high, 0.03 + Math.cos(a) * lean], 0.013, P.leafDark, { end: 0.002, sides: 4, top: P.leafLight }); }
  const glass = new THREE.Mesh(new THREE.LatheGeometry(SHAPE.map(([r, y]) => new THREE.Vector2(r, y)), 22), GLASS), water = new THREE.Mesh(new THREE.CircleGeometry(Math.sqrt(WIDE ** 2 - FULL ** 2) - 0.02, 22).rotateX(-Math.PI / 2), GLOWATER);
  glass.position.y = BOWL;
  water.position.y = BOWL + FULL;
  water.renderOrder = 1;
  glass.renderOrder = 2;
  group.add(done(b), glass, water);

  let fish = [];
  return {
    group,
    show(kinds) {
      for (const { made } of fish) {
        group.remove(made.group);
        made.group.traverse((o) => o.geometry?.dispose()); // 材質是大家共用的
      }
      fish = kinds.slice(0, 3).map((kind, i) => {
        const made = starfish(kind, random);
        made.group.scale.multiplyScalar(0.62);
        group.add(made.group);
        return { made, start: i * TAU / 3 + random(), turn: i % 2 ? -1 : 1, pace: 0.42 + random() * 0.2, high: BOWL + [0, 0.1, -0.12][i], far: [0.24, 0.19, 0.21][i] };
      });
    },
    update(t) {
      water.position.y = BOWL + FULL + Math.sin(t * 1.3) * 0.004;
      for (const { made, start, turn, pace, high, far } of fish) {
        const a = start + turn * t * pace, r = far + Math.sin(t * 0.6 + start) * 0.025;
        made.group.position.set(Math.sin(a) * r, high + Math.sin(t * 0.5 + start) * 0.03, Math.cos(a) * r);
        made.group.rotation.y = a + (turn > 0 ? -Math.PI / 2 : Math.PI / 2); // 頭朝前進的方向
        made.update(t);
      }
    },
  };
}
