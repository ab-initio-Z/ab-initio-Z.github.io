// 可以帶回家的小動物。原點在腳底，臉朝 +z。哪座島有哪一種、怎麼抓、在哪裡走，不在這裡
//   ray       小光魟：離地半公尺飄著，和天上那群同一個樣子。停下時原地浮著
//   stonecub  石背獸：四隻腳，背著石頭和水晶，和碎片島嶼同一種顏色。停下一會兒會坐下
// animal(kind, seed) 回傳 { group, height, update(dt, t, { pace, happy, look }) }
//   pace：每秒走幾公尺，只管動作，位置由外面移動；happy：0 到 1；look：看著哪裡（世界座標），沒有就是 null
// specimen(kind, seed) 回傳 { group, height, melt(k), update(t) }：包在琥珀裡的樣子。k 從 0 到 1 是琥珀化開，倒著給就是抓到時包起來
//   同一個 seed 的顏色和 animal 一樣，k = 1 時換成 animal
import * as THREE from "three";
import { Build, PALETTE as P, TAU, randomFrom, roughen } from "../drift/models/kit.js";
import { dry } from "./dry.js";
import { rod, sheet } from "../drift/models/alive.js";
import { KIND } from "../drift/models/surface.js";
import { AMBER, AMBER_LIGHT, RUNE, STONE, STONE_LIGHT, done } from "./props/common.js";

export const ANIMALS = { ray: { name: "小光魟" }, stonecub: { name: "石背獸" } };

const { clamp, lerp } = THREE.MathUtils;
const plain = { kind: KIND.plain };
const toward = (dt, speed) => 1 - Math.exp(-dt * speed);
const pick = (list, random) => list[Math.floor(random() * list.length)];
const gem = (b, at, size, color, scale = 1, turn = [0, 0, 0]) => b.add(new THREE.OctahedronGeometry(size), color, { at, scale, turn, top: color, glow: true });
const ball = (b, at, r, color, top, scale = 1, detail = 1) => b.add(new THREE.IcosahedronGeometry(r, detail), color, { at, scale, top, smooth: detail > 1, ...plain });

// 一隻眼睛：大大的黑眼珠，帶兩點亮光
function eye(b, x, y, z, r) {
  const s = Math.sign(x);
  ball(b, [x, y, z], r, 0x10131f, 0x2a3350, [0.75, 1.1, 0.75], 2);
  b.add(new THREE.IcosahedronGeometry(r * 0.34, 0), 0xffffff, { at: [x + s * r * 0.12, y + r * 0.5, z + r * 0.62], glow: true });
  b.add(new THREE.IcosahedronGeometry(r * 0.18, 0), 0xbfe9ff, { at: [x + s * r * 0.42, y - r * 0.3, z + r * 0.6], glow: true });
}
// 眨眼：大約每四秒一次。回傳眼睛要多開
const blink = (t, at) => { const x = (t + at) % 4.1; return x < 0.14 ? 0.12 + 0.88 * Math.abs(x / 0.07 - 1) : 1; };

/* ---------- 小光魟 ---------- */

const WING = 0.62, FLOAT = 0.55;
function ray(random) {
  const tint = pick([P.coralCyan, P.coralPurple, P.coralPink, P.blue], random), light = new THREE.Color(tint).lerp(new THREE.Color(0xffffff), 0.22).getHex();
  const b = new Build(), eyes = new Build();
  // u 從左翼尖到右翼尖，v 從前緣到後緣；face 是上下兩面
  const wing = (face) => sheet(14, 5, (u, v) => {
    const x = (face > 0 ? 1 - u : u) * 2 - 1, w = Math.abs(x), front = 0.30 - 0.30 * w ** 1.6, back = -0.30 + 0.16 * Math.sin(w * Math.PI) + 0.10 * w;
    return [x * WING, face * (0.13 * (1 - w) ** 0.7 + 0.006) * Math.sin(Math.PI * v) ** 0.8 * (face > 0 ? 1 : 0.6), front + (back - front) * v];
  }, false);
  b.add(wing(1), tint, { top: light, ...plain });
  b.add(wing(-1), 0xf6ecd8, { top: 0xffffff, ...plain });
  for (const s of [-1, 1]) {
    b.add(new THREE.ConeGeometry(0.035, 0.13, 5), tint, { at: [s * 0.10, 0.0, 0.33], turn: [Math.PI / 2, 0, -s * 0.25], top: light, ...plain }); // 頭鰭
    for (let i = 0; i < 4; i++) gem(b, [s * (0.16 + i * 0.11), 0.105 - i * 0.026, -0.03 - i * 0.012], 0.026 - i * 0.003, light, [1, 0.45, 1]); // 翅膀上一排光點
    eye(eyes, s * 0.125, 0.105, 0.17, 0.052);
  }
  for (let i = 0; i < 5; i++) rod(b, [0, 0.01, -0.27 - i * 0.12], [0, 0.01, -0.40 - i * 0.12], 0.026 - i * 0.004, tint, { end: 0.022 - i * 0.004, sides: 5, top: light, ...plain });
  gem(b, [0, 0.01, -0.90], 0.042, light);

  const group = new THREE.Group(), body = new THREE.Group(), skin = dry(b.group(), 0.12), face = done(eyes), at = random() * TAU;
  body.add(skin, face);
  group.add(body);
  const parts = skin.children.map((mesh) => {
    const place = mesh.geometry.attributes.position;
    place.setUsage(THREE.DynamicDrawUsage);
    mesh.geometry.computeBoundingSphere();
    mesh.geometry.boundingSphere.radius += 0.35; // 翅膀會動，範圍留大一點
    return { mesh, place, rest: place.array.slice() };
  });
  let beat = at, size = 0.13, turn = 0;
  const pose = (fold) => {
    for (const { mesh, place, rest } of parts) {
      const a = place.array;
      for (let i = 0; i < a.length; i += 3) {
        const x = rest[i], z = rest[i + 2], w = Math.abs(x) / WING, tail = Math.max(-z - 0.28, 0), up = fold * 2.3 * w; // fold：翅膀往上捲起來，尾巴縮短
        const reach = fold ? Math.sin(up) / 2.3 / fold * WING : Math.abs(x);
        a[i] = Math.sign(x) * reach + Math.sin(beat * 0.7 + z * 5) * 0.22 * tail * (1 - fold);
        a[i + 1] = rest[i + 1] + (size * Math.sin(beat - w * 1.3) + 0.05) * w * w * (1 - fold) + (fold ? (1 - Math.cos(up)) / 2.3 / fold * WING : 0) + tail * 0.12;
        a[i + 2] = z + tail * 0.55 * fold;
      }
      place.needsUpdate = true;
      if (mesh.material.isMeshStandardMaterial) mesh.geometry.computeVertexNormals();
    }
  };
  return {
    group, body, height: 0.8, pose,
    update(dt, t, { pace = 0, happy = 0, look = null } = {}) {
      beat += dt * (2.1 + 3.2 * Math.min(pace, 1.2) + 6 * happy);
      size += (0.13 + 0.05 * Math.min(pace, 1) + 0.05 * happy - size) * toward(dt, 4);
      turn += (facing(group, look, 0.9) - turn) * toward(dt, 3);
      body.position.y = FLOAT + 0.05 * Math.sin(t * 1.1 + at) + 0.10 * happy * (0.6 + 0.4 * Math.sin(t * 6));
      body.rotation.set(-0.12 * happy + 0.10 * Math.min(pace, 1), turn, (0.05 + 0.16 * happy) * Math.sin(t * (0.9 + 0.2 * happy) + at));
      face.scale.y = blink(t, at);
      face.position.y = 0.105 * (1 - face.scale.y);
      pose(0);
    },
  };
}

/* ---------- 石背獸 ---------- */

const LEG = 0.21;
function stonecub(random) {
  const [low, high] = pick([[0x4e5a86, 0xaab9e6], [0x5b4f86, 0xc0aeea], [0x3f6f86, 0x9fdbe0]], random), cream = 0xefe6d6;
  const crystal = pick([0x12b4cc, 0x7a3cf0], random), pale = new THREE.Color(crystal).lerp(new THREE.Color(RUNE), 0.35).getHex(), b = new Build(), h = new Build(), e = new Build(), k = new Build();
  // 身體：前面高一點，肚子淺色。座標以身體中心為原點
  ball(b, [0, 0, -0.02], 0.215, low, high, [1, 0.92, 1.36], 2);
  ball(b, [0, -0.045, 0.02], 0.19, cream, cream, [0.92, 0.86, 1.36], 2);
  // 背上的石板，一塊疊一塊，中間長出水晶
  for (const [x, y, z, r, flat] of [[0, 0.175, 0.10, 0.12, 0.55], [0.07, 0.185, -0.07, 0.135, 0.6], [-0.09, 0.17, -0.10, 0.115, 0.6], [0.0, 0.15, -0.23, 0.11, 0.55], [0.13, 0.11, 0.06, 0.08, 0.6], [-0.13, 0.11, 0.05, 0.085, 0.6]])
    b.add(roughen(new THREE.IcosahedronGeometry(r, 0), r * 0.16, Math.floor(random() * 90)), STONE, { at: [x, y, z], scale: [1, flat, 1.05], turn: [z * 0.8, random() * 3, -x * 2.4], top: STONE_LIGHT, kind: KIND.rock });
  for (let i = 0; i < 5; i++) ball(b, [(random() - 0.5) * 0.2, 0.235 + random() * 0.02, (random() - 0.6) * 0.32], 0.03, P.leafDark, P.leafLight, [1.3, 0.5, 1.3], 0); // 一點苔
  for (const [x, y, z, r, tall, lean] of [[0.0, 0.29, -0.04, 0.052, 2.3, 0.05], [0.075, 0.26, -0.11, 0.038, 2.0, -0.42], [-0.07, 0.265, -0.02, 0.036, 2.1, 0.45], [-0.03, 0.235, -0.19, 0.032, 1.9, 0.12], [0.045, 0.25, 0.06, 0.028, 1.9, -0.2]])
    k.add(new THREE.OctahedronGeometry(r), crystal, { at: [x, y, z], scale: [1, tall, 1], turn: [z * -1.6, 0.6, lean], top: pale, glow: true });
  // 頭：原點在脖子。臉圓、鼻子短，耳朵往兩旁垂
  ball(h, [0, 0.06, 0.10], 0.165, low, high, [1.06, 0.98, 0.98], 2);
  ball(h, [0, 0.005, 0.205], 0.088, cream, 0xffffff, [1.15, 0.8, 0.9], 2);
  ball(h, [0, 0.04, 0.285], 0.024, 0x2a2438, 0x4a4060, [1.3, 0.9, 0.8], 1);
  for (const s of [-1, 1]) {
    h.add(new THREE.OctahedronGeometry(0.085, 1), low, { at: [s * 0.175, 0.13, 0.05], scale: [0.42, 1.35, 0.8], turn: [0.1, 0, s * -0.95], top: high, ...plain });
    h.add(new THREE.OctahedronGeometry(0.055, 1), P.coralPink, { at: [s * 0.183, 0.128, 0.078], scale: [0.35, 1.3, 0.7], turn: [0.1, 0, s * -0.95], ...plain });
    ball(h, [s * 0.115, 0.01, 0.20], 0.028, P.coralPink, P.coralPink, [1, 0.6, 0.5], 1); // 腮紅
    eye(e, s * 0.082, 0.078, 0.215, 0.044);
  }
  h.add(roughen(new THREE.IcosahedronGeometry(0.065, 0), 0.01, 7), STONE, { at: [0, 0.205, 0.08], scale: [1.1, 0.5, 1], top: STONE_LIGHT, kind: KIND.rock });

  const group = new THREE.Group(), body = done(b), crystals = done(k), head = done(h), eyes = done(e), at = random() * TAU;
  body.add(crystals, head);
  head.add(eyes);
  head.position.set(0, 0.10, 0.25);
  const tailShape = new Build();
  for (let i = 0; i < 3; i++) ball(tailShape, [0, 0.02 + i * 0.035, -0.04 - i * 0.055], 0.048 - i * 0.008, low, high, 1, 1);
  gem(tailShape, [0, 0.135, -0.20], 0.036, crystal, [1, 1.5, 1]);
  const tail = done(tailShape);
  tail.position.set(0, 0.03, -0.28);
  body.add(tail);
  const legs = [[0.115, 0.17], [-0.115, 0.17], [0.125, -0.19], [-0.125, -0.19]].map(([x, z], i) => {
    const l = new Build(), leg = new THREE.Group();
    l.add(new THREE.CylinderGeometry(0.068, 0.056, LEG, 8), low, { at: [0, -LEG / 2 + 0.01, 0], top: high, ...plain });
    ball(l, [0, -LEG + 0.032, 0.018], 0.064, 0x3b4060, low, [1, 0.5, 1.2], 1); // 腳掌
    leg.add(done(l));
    group.add(leg);
    return { leg, hip: new THREE.Vector3(x, -0.09, z), rear: i > 1, step: i === 0 || i === 3 ? 0 : Math.PI };
  });
  group.add(body);
  let stride = 0, go = 0, sit = 0, still = 0, turn = 0, nod = 0;
  const hip = new THREE.Vector3(), HIGH = LEG + 0.09;
  function pose(t, happy) {
    const hop = happy * Math.abs(Math.sin(t * 5.2)) * 0.09, wave = Math.sin(stride);
    body.position.set(0, HIGH + hop - 0.055 * sit + 0.012 * go * Math.abs(wave) + 0.004 * Math.sin(t * 1.7 + at), -0.02 * sit);
    body.rotation.set(-0.40 * sit, 0, 0.03 * go * wave);
    head.rotation.set(0.30 * sit + nod - 0.12 * happy, turn, 0.10 * Math.sin(t * 0.7 + at) * (1 - go) + 0.12 * happy * Math.sin(t * 5.2));
    tail.rotation.set(0.1 * Math.sin(t * 1.3), (0.18 + 0.5 * happy) * Math.sin(t * (2.2 + 9 * happy) + at), 0);
    eyes.scale.y = blink(t, at) * (1 - 0.25 * happy);
    eyes.position.y = 0.078 * (1 - eyes.scale.y);
    crystals.scale.setScalar(1 + 0.03 * Math.sin(t * 1.6 + at) + 0.10 * happy);
    body.updateMatrix();
    for (const { leg, hip: rest, rear, step } of legs) { // 腿從身體長出來，再伸到地面
      const swing = 0.55 * go * Math.sin(stride + step), lift = 0.05 * go * Math.max(0, Math.cos(stride + step));
      leg.position.copy(hip.copy(rest).applyMatrix4(body.matrix));
      leg.rotation.set(-swing - (rear ? 0.75 * sit : 0), 0, 0);
      leg.scale.y = clamp((leg.position.y - hop - lift) / (LEG * Math.cos(leg.rotation.x)), 0.25, 1.5);
    }
  }
  return {
    group, body, height: 0.62, pose() { pose(0, 0); },
    update(dt, t, { pace = 0, happy = 0, look = null } = {}) {
      stride += dt * pace * 13; // 腿長 0.2，擺 0.55 弧度，每一步大約 0.24 公尺
      go += (Math.min(pace / 0.35, 1) - go) * toward(dt, 8);
      still = pace > 0.02 || happy > 0.3 ? 0 : still + dt;
      sit += ((still > 1.6 ? 1 : 0) - sit) * toward(dt, 4);
      turn += (facing(group, look, 1.1) - turn) * toward(dt, 4);
      nod += ((look ? -0.22 : 0) - nod) * toward(dt, 4); // 旅人比較高，抬頭看
      pose(t, happy);
    },
  };
}

// 從牠的位置看過去要轉幾度。在背後太遠的地方就不勉強
const spot = new THREE.Vector3();
function facing(group, look, most) {
  if (!look) return 0;
  group.worldToLocal(spot.copy(look));
  const a = Math.atan2(spot.x, spot.z);
  return Math.abs(a) > 2.5 ? 0 : clamp(a, -most, most);
}

/* ---------- 開心時冒出來的小光點 ---------- */

const SPARKS = 7, SPARK = new THREE.MeshBasicMaterial({ color: 0xff9a30, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
SPARK.userData.shared = true;
function sparks(height) {
  const mesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.028), SPARK, SPARKS), m = new THREE.Matrix4(), size = new THREE.Vector3(), at = new THREE.Vector3(), still = new THREE.Quaternion();
  mesh.frustumCulled = mesh.visible = false;
  mesh.renderOrder = 3;
  return {
    mesh,
    update(t, happy) {
      mesh.visible = happy > 0.02;
      if (!mesh.visible) return;
      for (let i = 0; i < SPARKS; i++) {
        const life = (t * 0.7 + i / SPARKS) % 1, a = i * 2.4 + t * 0.8;
        at.set(Math.sin(a) * (0.22 + 0.16 * life), height * (0.55 + 0.9 * life), Math.cos(a) * (0.22 + 0.16 * life));
        mesh.setMatrixAt(i, m.compose(at, still, size.set(1, 1.7, 1).multiplyScalar(happy * Math.sin(life * Math.PI))));
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

const MAKE = { ray, stonecub };
export function animal(kind, seed = 1) {
  const made = MAKE[kind](randomFrom(seed)), glow = sparks(made.height), { group, height } = made;
  group.add(glow.mesh);
  made.update(0, 0);
  return { group, height, update(dt, t, mood = {}) { made.update(dt, t, mood); glow.update(t, mood.happy ?? 0); } };
}

/* ---------- 琥珀標本 ---------- */

export function specimen(kind, seed = 1) {
  const random = randomFrom(seed), made = MAKE[kind](random), group = new THREE.Group(), flies = kind === "ray";
  group.add(made.group);
  // 琥珀：一整塊透明的結晶，外面黏著幾顆小的。每一塊自己的材質，化開時才能各自變淡
  const material = new THREE.MeshStandardMaterial({ color: AMBER, emissive: AMBER, emissiveIntensity: 0.32, roughness: 0.18, metalness: 0, transparent: true, opacity: 0.5, depthWrite: false, flatShading: true, side: THREE.DoubleSide });
  const high = flies ? 1.0 : 0.94, shape = roughen(new THREE.IcosahedronGeometry(1, 1), 0.07, 3).translate(0, 0.86, 0).scale(flies ? 0.50 : 0.40, high / 1.86, flies ? 0.66 : 0.58);
  const p = shape.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, Math.max(p.getY(i), 0)); // 底部切平，才站得住
  shape.computeVertexNormals();
  const shell = new THREE.Mesh(shape, material), chips = new Build(), pool = new THREE.Mesh(new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: AMBER, vertexColors: true, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  const edge = pool.geometry.attributes.position.count; // 中間濃，邊緣淡到看不見
  pool.geometry.setAttribute("color", new THREE.Float32BufferAttribute(Array.from({ length: edge * 4 }, (_, i) => (i % 4 < 3 || i === 3 ? 1 : 0)), 4));
  for (let i = 0; i < 6; i++) {
    const a = (i + random() * 0.6) * TAU / 6, r = flies ? 0.42 : 0.36;
    chips.add(new THREE.OctahedronGeometry(0.05 + random() * 0.035), AMBER, { at: [Math.sin(a) * r, 0.05, Math.cos(a) * r * 1.2], turn: [Math.cos(a) * 0.5, 0, -Math.sin(a) * 0.5], scale: [0.8, 1.7, 0.8], top: AMBER_LIGHT, glow: true });
  }
  const crystals = done(chips);
  shell.renderOrder = pool.renderOrder = 2;
  pool.position.y = 0.012;
  group.add(shell, crystals, pool);
  const self = {
    group, height: high,
    melt(k) {
      k = clamp(k, 0, 1);
      const soft = k * k * (3 - 2 * k), rest = 1 - soft;
      shell.scale.set(1 + 0.28 * soft, Math.max(rest, 0.001), 1 + 0.28 * soft); // 往下化，往旁邊攤
      material.opacity = 0.5 * Math.min(1, rest * 2.2);
      material.emissiveIntensity = 0.32 + 0.9 * Math.sin(k * Math.PI);
      shell.visible = k < 0.995;
      crystals.scale.setScalar(Math.max(1 - k * 1.6, 0.001));
      crystals.visible = k < 0.62;
      pool.visible = k > 0.02 && k < 0.995;
      pool.scale.setScalar((flies ? 0.5 : 0.42) * (1.1 + 0.9 * soft));
      pool.material.opacity = 0.9 * Math.sin(k * Math.PI);
      if (flies) { // 包起來時翅膀收攏，化開才張開
        made.body.position.y = lerp(0.32, FLOAT, soft);
        made.body.rotation.x = lerp(-0.2, 0, soft);
        made.pose(rest);
      }
    },
    update() {}, // 在琥珀裡不會動
  };
  made.update(0, 0);
  self.melt(0);
  return self;
}
