// 鯤：從漂浮物旁邊游過的巨大的魚，背上長著樹。只有模型和動作，什麼時候來、怎麼走在 game/kun.js
//   const kun = createKun();   { group, length, update(dt, t, { pace, turn, glow }) }
//   原點在身體中間，頭朝 +z，全長 180 公尺；連鰭左右各 36 公尺以內，上下各約 22 公尺以內，剛好穿得過巨環
//   pace：每秒游幾公尺，越快擺得越快；turn：往哪邊轉，-1 到 1，正的是牠的左邊（+x）；glow：0 是完全看不見，慢慢變大就慢慢顯現，1 最亮
// 擺動都在顯示卡上算，每一格只改幾個數字
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { TAU, randomFrom, roughen } from "../drift/models/kit.js";

const LENGTH = 180, HEAD = 90, TAIL = -64; // 身體從 HEAD 到 TAIL，後面是尾鰭
const BACK = 0x1d2f5c, SIDE = 0x33609a, BELLY = 0xb9cfe0, DEEP = 0x101a38, FIN = 0x4b86b8, LIGHT = 0x7fe6ff, WARM = 0xffc46b;
const { clamp, lerp, smoothstep } = THREE.MathUtils;

/* ---------- 擺動 ---------- */

// 身體上下起伏，越靠近尾巴越大；胸鰭像翅膀慢慢拍；轉彎時整隻彎成弧形。法線一起算，光影才會對
const SWIM = /* glsl */ `
  uniform float uBeat, uTurn, uSway;
  attribute float aFlap; // 離鰭的根部幾公尺，左右用正負分開
  vec4 swim(vec3 p) { // 回傳 往 x 移、往 y 移、x 對 z 的斜率、y 對 z 的斜率
    float q = clamp((90.0 - p.z) / 180.0, 0.0, 1.0), size = 1.1 + 11.0 * q * q, wave = uBeat - q * 4.2;
    float bend = uTurn * 0.0016;
    return vec4(bend * p.z * p.z, uSway * size * sin(wave), 2.0 * bend * p.z, uSway * (size * cos(wave) * 4.2 - 22.0 * q * sin(wave)) / 180.0);
  }
  vec2 flap(float d) { // 鰭往上抬多少、斜率
    float k = abs(d) / 27.0, lift = uSway * (9.0 * sin(uBeat * 0.5 - k * 1.3) + 1.5);
    return vec2(lift * k * k, sign(d) * lift * 2.0 * k / 27.0);
  }
`;
const NORMAL = "vec4 way = swim(position); vec2 wing = flap(aFlap);\n  objectNormal = normalize(vec3(objectNormal.x - wing.y * objectNormal.y, objectNormal.y, objectNormal.z - way.z * objectNormal.x - way.w * objectNormal.y));";
const MOVE = "transformed.xy += way.xy; transformed.y += wing.x;";

function materials() {
  const uniforms = { uBeat: { value: 0 }, uTurn: { value: 0 }, uSway: { value: 1 }, uGlow: { value: 1 }, uTime: { value: 0 } };
  const skin = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0, transparent: true }), light = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const shape = new THREE.MeshBasicMaterial({ transparent: true, colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 4 }); // 半透明時先畫一次深度，才不會看到身體裡面
  skin.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = SWIM + shader.vertexShader.replace("#include <beginnormal_vertex>", `#include <beginnormal_vertex>\n  ${NORMAL}`).replace("#include <begin_vertex>", `#include <begin_vertex>\n  ${MOVE}`);
    // 邊緣一圈淡淡的藍光，在黑色的太空裡才看得出輪廓
    shader.fragmentShader = "uniform float uGlow;\n" + shader.fragmentShader.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n  totalEmissiveRadiance += vColor * 0.10 + vec3(0.10, 0.30, 0.52) * pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 2.6) * (0.35 + 0.65 * uGlow);");
  };
  light.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = "uniform float uGlow, uTime;\n" + SWIM + shader.vertexShader
      .replace("#include <begin_vertex>", `#include <begin_vertex>\n  vec4 way = swim(position); vec2 wing = flap(aFlap); ${MOVE}`)
      .replace("#include <color_vertex>", "#include <color_vertex>\n  vColor *= uGlow * (0.75 + 1.15 * pow(0.5 + 0.5 * sin(uTime * 0.9 + position.z * 0.055), 2.0));"); // 亮光從頭往尾巴流過去
  };
  shape.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = SWIM + shader.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>\n  vec4 way = swim(position); vec2 wing = flap(aFlap); ${MOVE}`);
  };
  return { skin, light, shape, uniforms };
}

/* ---------- 形狀 ---------- */

// 從頭（0）到尾（1）：半寬、背有多高、肚子有多深
const SHAPE = [[0, 1.2, 0.8, 0.8], [0.012, 6.5, 4.2, 4], [0.04, 11, 7, 7.2], [0.09, 14.6, 9.4, 10.4], [0.17, 17, 11.4, 12.8], [0.28, 17.8, 12.4, 13.6], [0.42, 16.4, 11.6, 11.8], [0.58, 12.4, 9.4, 8.2], [0.74, 7.6, 6.4, 5], [0.88, 3.9, 4, 3], [1, 2, 2.6, 1.8]];
function shapeAt(s) {
  let i = 1;
  while (i < SHAPE.length - 1 && SHAPE[i][0] < s) i++;
  const [a, b] = [SHAPE[i - 1], SHAPE[i]], k = clamp((s - a[0]) / (b[0] - a[0]), 0, 1), before = SHAPE[i - 2] ?? a, after = SHAPE[i + 1] ?? b;
  return [1, 2, 3].map((n) => { // 平滑的曲線，間隔不一樣所以要照距離算
    const long = b[0] - a[0], m0 = i > 1 ? (b[n] - before[n]) / (b[0] - before[0]) * long : (b[n] - a[n]) * 2, m1 = (after[n] - a[n]) / (after[0] - a[0]) * long;
    return (2 * k ** 3 - 3 * k * k + 1) * a[n] + (k ** 3 - 2 * k * k + k) * m0 + (3 * k * k - 2 * k ** 3) * b[n] + (k ** 3 - k * k) * m1;
  });
}
const zAt = (s) => lerp(HEAD, TAIL, s);
// 身體表面上的一點。angle：0 是 +x 那一側，往上是正；out：離表面多遠
function skinAt(s, angle, out = 0) {
  const [w, top, bottom] = shapeAt(s), up = Math.sin(angle);
  return [Math.cos(angle) * (w + out), up * ((up > 0 ? top : bottom) + out) + (up > 0 ? 1.3 * up ** 14 * Math.sin(Math.PI * s) : 0), zAt(s)];
}

const color = new THREE.Color(), other = new THREE.Color();
// 一張網格：at(u, v) 回傳位置，paint(u, v) 回傳顏色，flap(u, v) 回傳離鰭根多遠
function grid(nu, nv, at, paint, flap = () => 0) {
  const position = [], colors = [], flaps = [], index = [];
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
    position.push(...at(i / nu, j / nv));
    color.set(0xffffff);
    paint(i / nu, j / nv, j);
    colors.push(color.r, color.g, color.b);
    flaps.push(flap(i / nu, j / nv));
    if (i < nu && j < nv) { const a = i * (nv + 1) + j, b = a + nv + 1; index.push(a, b, a + 1, b, b + 1, a + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  g.setAttribute("aFlap", new THREE.Float32BufferAttribute(flaps, 1));
  g.setIndex(index);
  g.computeVertexNormals();
  return g.toNonIndexed();
}
// 現成的形狀塗一種顏色（頂端可以不一樣），放到 matrix 的位置
function piece(geometry, base, { matrix, top = base, flap = 0, flat = true } = {}) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  if (flat) g.computeVertexNormals();
  g.computeBoundingBox();
  const { position } = g.attributes, { min, max } = g.boundingBox, colors = [];
  for (let i = 0; i < position.count; i++) colors.push(...color.set(base).lerp(other.set(top), (position.getY(i) - min.y) / (max.y - min.y || 1)).toArray());
  for (const name of Object.keys(g.attributes)) if (name !== "position" && name !== "normal") g.deleteAttribute(name);
  g.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  g.setAttribute("aFlap", new THREE.Float32BufferAttribute(new Array(position.count).fill(flap), 1));
  if (matrix) g.applyMatrix4(matrix);
  return g;
}
const mix = (a, b, k) => color.set(a).lerp(other.set(b), clamp(k, 0, 1));
const blend = (b, k) => color.lerp(other.set(b), clamp(k, 0, 1));

function body(random) {
  const AROUND = 40, spots = Array.from({ length: 60 }, () => [random(), random() * Math.PI, 0.012 + random() * 0.03]);
  // u 從頭到尾，v 繞一圈。頭的地方切得比較細
  const s = (u) => u ** 1.25, angle = (v) => v * TAU - Math.PI / 2;
  const groove = (u, v) => { // 喉嚨到肚子的一條條皺褶
    const up = Math.sin(angle(v));
    return smoothstep(-up, 0.34, 0.6) * smoothstep(s(u), 0.02, 0.07) * (1 - smoothstep(s(u), 0.36, 0.5));
  };
  const odd = (v) => Math.round(v * AROUND) % 2;
  return grid(54, AROUND, (u, v) => skinAt(s(u), angle(v), -0.55 * odd(v) * groove(u, v)), (u, v) => {
    const a = angle(v), up = Math.sin(a) + 0.10 * Math.sin(s(u) * 21) * Math.cos(a) ** 2;
    mix(BELLY, SIDE, smoothstep(up, -0.5, -0.02));
    blend(BACK, smoothstep(up, 0.02, 0.62));
    blend(DEEP, 0.55 * odd(v) * groove(u, v));
    for (const [at, turn, size] of spots) { // 背上淡淡的斑點
      const far = Math.hypot(s(u) - at, (Math.abs(a - turn)) * 0.09);
      if (far < size) blend(SIDE, 0.75 * (1 - far / size));
    }
  });
}

// 一片鰭，上下兩面。at(u, v, face) 的 u 從根到尖，v 從前緣到後緣
function fin(nu, nv, at, flap, dark = SIDE) {
  return [1, -1].map((face) => grid(nu, nv, (u, v) => at(face > 0 ? u : 1 - u, v, face), (u, v) => {
    const k = face > 0 ? u : 1 - u;
    mix(dark, FIN, k * 0.7 + v * 0.3);
    if (Math.round(v * nv) % 2) blend(DEEP, 0.28);
    if (v > 0.8) blend(LIGHT, 0.35 * k); // 後緣透著光
    if (face < 0) blend(BELLY, 0.3);
  }, (u) => flap(face > 0 ? u : 1 - u)));
}
const thick = (u, v, size) => size * (1 - u) ** 0.6 * Math.sin(Math.PI * Math.min(v * 1.25, 1)) ** 0.7;
const feather = (u, n) => Math.abs(Math.sin(u * Math.PI * n)); // 後緣像一根根羽毛

function fins() {
  const list = [], root = zAt(0.27);
  for (const side of [1, -1]) {
    const turned = (parts) => (side > 0 ? parts : parts.map(flip)); // 左邊是右邊的鏡像
    const pectoral = (u, v, face) => { // 往後掃，像收起一半的翅膀
      const wide = 23 * (1 - u) ** 0.55 * (0.62 + 0.38 * Math.sin(Math.PI * Math.min(u + 0.25, 1))) + 1.2;
      return [8 + 27 * u, -4.5 + 3.5 * Math.sin(u * 2.6) + face * thick(u, v, 1.9), root + 8 - 44 * u ** 1.5 - v * (wide + v * 4.5 * feather(u, 7) * (1 - u * 0.5))];
    };
    list.push(...turned(fin(28, 8, pectoral, (u) => 27 * u)));
    const small = (u, v, face) => [4 + 20 * u, -6.5 - 3 * u + face * thick(u, v, 0.7), zAt(0.66) - 13 * u ** 1.4 - v * (9 * (1 - u) ** 0.6 + 0.6)];
    list.push(...turned(fin(8, 4, small, (u) => 16 * u)));
    const fluke = (u, v, face) => [0.4 + 32 * u, 0.2 + 2.2 * u * u + face * thick(u, v, 1.5), -54 - 33.5 * u ** 1.35 - v * (15 * (1 - u) ** 0.5 * (0.55 + 0.45 * Math.min(1, u * 3)) + 0.8 + v * 3.2 * feather(u, 5) * (1 - u))];
    list.push(...turned(fin(18, 6, fluke, () => 0)));
  }
  // 背鰭：一片比一片小，往後倒
  for (let i = 0; i < 6; i++) {
    const s = 0.56 + i * 0.066, [, y, z] = skinAt(s, Math.PI / 2), tall = 8.5 - i * 1.1;
    list.push(...fin(5, 3, (u, v, face) => [-face * thick(u, v, 0.55), y - 1 + tall * u, z + 3.4 - 6.5 * u ** 1.3 - v * (6.4 - i * 0.5) * (1 - u) ** 0.7], () => 0, BACK));
  }
  return list;
}
function flip(g) { // 左右翻過去，順便把三角形的方向轉回來
  const { position, normal, color: paint, aFlap } = g.attributes;
  for (let i = 0; i < position.count; i++) { position.setX(i, -position.getX(i)); normal.setX(i, -normal.getX(i)); aFlap.setX(i, -aFlap.getX(i)); }
  for (const a of [position, normal, paint, aFlap]) for (let i = 0; i < a.count; i += 3) for (let k = 0; k < a.itemSize; k++) {
    const x = a.array[(i + 1) * a.itemSize + k];
    a.array[(i + 1) * a.itemSize + k] = a.array[(i + 2) * a.itemSize + k];
    a.array[(i + 2) * a.itemSize + k] = x;
  }
  return g;
}

// 沿著一串點的細管子，越後面越細
const SIDES = 5;
function strand(points, r, paint, end = 0.15) {
  const path = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), n = points.length * 3, g = new THREE.TubeGeometry(path, n, 1, SIDES), { position } = g.attributes, middle = new THREE.Vector3();
  for (let i = 0; i <= n; i++) {
    path.getPointAt(i / n, middle);
    for (let j = 0; j <= SIDES; j++) {
      const at = i * (SIDES + 1) + j, size = r * lerp(1, end, i / n);
      position.setXYZ(at, middle.x + (position.getX(at) - middle.x) * size, middle.y + (position.getY(at) - middle.y) * size, middle.z + (position.getZ(at) - middle.z) * size);
    }
  }
  return piece(g, paint, { flat: false });
}

const placer = new THREE.Object3D();
const place = (at, turn = [0, 0, 0], scale = 1) => {
  placer.position.set(...at);
  placer.rotation.set(...turn);
  if (Array.isArray(scale)) placer.scale.set(...scale); else placer.scale.setScalar(scale);
  placer.updateMatrix();
  return placer.matrix.clone();
};

function face(solid, glow) {
  for (const side of [1, -1]) {
    const on = (s, a, out) => { const [x, y, z] = skinAt(s, a, out); return [x * side, y, z]; };
    solid.push(strand([[0.004, -0.05], [0.02, -0.12], [0.06, -0.2], [0.11, -0.27], [0.16, -0.26], [0.195, -0.14]].map(([s, a]) => on(s, a, 0.02)), 0.42, DEEP, 0.5)); // 嘴
    const eye = on(0.2, 0.06, 0.1);
    solid.push(piece(new THREE.IcosahedronGeometry(2.1, 2), SIDE, { matrix: place(on(0.2, 0.06, -0.5), [0, 0, 0], [0.7, 0.95, 1.25]), top: BACK, flat: false }));
    solid.push(piece(new THREE.IcosahedronGeometry(1.35, 2), 0x070b18, { matrix: place([eye[0] + side * 0.35, eye[1], eye[2]], [0, 0, 0], [0.7, 1, 1]), flat: false }));
    glow.push(piece(new THREE.IcosahedronGeometry(0.3, 1), 0xffffff, { matrix: place([eye[0] + side * 1.22, eye[1] + 0.45, eye[2] + 0.4]) }));
    solid.push(strand([on(0.045, -0.02, -1), [side * 15, -2, 81], [side * 23, -5, 70], [side * 25, -3, 54], [side * 27, -6, 38], [side * 31, -5, 24]], 0.75, FIN)); // 長鬚
    glow.push(piece(new THREE.OctahedronGeometry(0.9), LIGHT, { matrix: place([side * 31, -5, 23.6], [0, 0, 0], [0.8, 0.8, 1.6]) }));
  }
}

function lights(random) {
  const list = [], dot = (at, size, paint = LIGHT, flap = 0) => list.push(piece(new THREE.OctahedronGeometry(size), paint, { matrix: place(at, [random(), random(), 0]), flap }));
  for (const side of [1, -1]) {
    for (let i = 0; i < 30; i++) { // 身體側面一排
      const s = 0.235 + i * 0.0255, [x, y, z] = skinAt(s, 0.12 + 0.13 * Math.sin(i * 0.55), 0.1);
      dot([side * x, y, z], 0.7 - i * 0.012);
    }
    for (let i = 4; i < 12; i++) { // 胸鰭前緣一排
      const u = i / 12;
      dot([side * (8 + 27 * u), -3.8 + 3.5 * Math.sin(u * 2.6), zAt(0.27) + 7 - 44 * u ** 1.5], 0.6 - u * 0.3, LIGHT, side * 27 * u);
    }
  }
  for (let i = 0; i < 46; i++) { // 背上零星的，像星座
    const s = 0.05 + random() * 0.85, [x, y, z] = skinAt(s, 0.45 + random() * 2.25, 0.05);
    dot([x, y, z], 0.2 + random() * 0.32, random() < 0.25 ? WARM : LIGHT);
  }
  return list;
}

// 背上的一小片林子：石頭、樹、幾盞暖色的光。樹約 5 公尺高，比出牠有多大
function grove(random, solid, glow) {
  const ground = (x, z) => { const s = (HEAD - z) / (HEAD - TAIL), [w] = shapeAt(s); return skinAt(s, Math.acos(clamp(x / w, -1, 1)))[1]; };
  for (let i = 0; i < 26; i++) {
    const a = random() * TAU, r = Math.sqrt(random()), x = Math.cos(a) * r * 8.5, z = 34 + Math.sin(a) * r * 25, size = 1 + 2.6 * random() ** 2;
    solid.push(piece(roughen(new THREE.IcosahedronGeometry(1, 0), 0.16, i), 0x27344f, { matrix: place([x, ground(x, z) - size * 0.1, z], [0, random() * 6, 0], [size * 1.3, size * 0.7, size * 1.2]), top: random() < 0.6 ? 0x3f7a6a : 0x64789a }));
  }
  for (let i = 0; i < 30; i++) {
    const a = random() * TAU, r = Math.sqrt(random()), x = Math.cos(a) * r * 7.5, z = 34 + Math.sin(a) * r * 23, y = ground(x, z) - 0.3, tall = 3.4 + random() * 3.4, leaf = random() < 0.22 ? [0xb86a2c, 0xffc56a] : [0x1f5f5c, 0x58b39a];
    solid.push(piece(new THREE.CylinderGeometry(0.13, 0.24, tall * 0.5, 5, 1, true), 0x3a2c33, { matrix: place([x, y + tall * 0.25, z]) }));
    for (const [h, w] of [[0.5, 0.36], [0.78, 0.25]]) solid.push(piece(new THREE.ConeGeometry(tall * w, tall * 0.5, 6), leaf[0], { matrix: place([x, y + tall * h, z], [0, random() * 6, 0]), top: leaf[1] }));
    if (i % 5 === 0) glow.push(piece(new THREE.OctahedronGeometry(0.28), WARM, { matrix: place([x + 0.9, y + 1.6, z + 0.6]) }));
  }
}

export function createKun() {
  const random = randomFrom(88), { skin, light, shape, uniforms } = materials(), solid = [body(random), ...fins()], glow = lights(random), group = new THREE.Group();
  face(solid, glow);
  grove(random, solid, glow);
  for (const [parts, material, order] of [[solid, skin, -0.5], [glow, light, 0]]) { // 在星星後面畫，在其他透明的東西前面畫
    const mesh = new THREE.Mesh(mergeGeometries(parts), material);
    mesh.renderOrder = order;
    mesh.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 125); // 擺動和轉彎以後也包得住
    parts.forEach((g) => g.dispose());
    group.add(mesh);
  }
  const depth = new THREE.Mesh(group.children[0].geometry, shape);
  depth.renderOrder = -0.6;
  group.add(depth);
  let near = 0;
  return {
    group, length: LENGTH,
    update(dt, t, { pace = 8, turn = 0, glow: bright = 1 } = {}) {
      uniforms.uBeat.value = (uniforms.uBeat.value + dt * Math.min(0.32 + pace * 0.045, 1.5)) % (TAU * 2); // 胸鰭慢一半，所以兩圈才歸零
      near += (Math.min(1, 0.45 + pace * 0.06) - near) * (1 - Math.exp(-dt * 0.8));
      uniforms.uSway.value = near;
      uniforms.uTurn.value = clamp(turn, -1, 1);
      uniforms.uGlow.value = bright;
      group.visible = bright > 0.004;
      skin.opacity = smoothstep(bright, 0, 0.6);
      depth.visible = skin.opacity < 1;
      uniforms.uTime.value = t;
    },
  };
}
