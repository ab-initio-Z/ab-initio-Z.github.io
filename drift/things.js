// 星海裡會遇到的東西：小行星球、遺跡、發光生物，還有旅人的小船
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const TAU = Math.PI * 2;

// 沉在水裡的部分會漸漸融入深藍，水線附近有一點光
function submerged(material) {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying float vSeaY;")
      .replace("#include <project_vertex>",
        "#include <project_vertex>\nvSeaY = (modelMatrix * vec4(transformed, 1.0)).y;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vSeaY;")
      .replace("#include <opaque_fragment>", `#include <opaque_fragment>
        gl_FragColor.rgb = mix(vec3(0.012, 0.03, 0.09), gl_FragColor.rgb, smoothstep(-26.0, 0.0, vSeaY));
        gl_FragColor.rgb += vec3(0.10, 0.35, 0.5) * exp(-abs(vSeaY) * 2.5);`);
  };
  return material;
}

const solid = (color, extra = {}) =>
  submerged(new THREE.MeshStandardMaterial({ color, roughness: 0.9, flatShading: true, ...extra }));
const glow = (color) => new THREE.MeshBasicMaterial({ color });
const mesh = (geometry, material, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  return m;
};

/* ---------- 小行星球 ---------- */

const PLANET_COLORS = [0x7f9a6a, 0xb98a5e, 0x8a78b8, 0x5f93a8, 0xc07a86];

function tree() {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.12, 0.25, 1.8, 6), solid(0x5b4334), 0, 0.9));
  g.add(mesh(new THREE.IcosahedronGeometry(1, 1), solid(0x5fa37a), 0, 2.3));
  g.add(mesh(new THREE.IcosahedronGeometry(0.65, 1), solid(0x76b98a), 0.6, 1.8, 0.2));
  return g;
}
function lamp() {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.07, 0.12, 2.6, 6), solid(0x3a3f55), 0, 1.3));
  g.add(mesh(new THREE.OctahedronGeometry(0.42), glow(0xffd48a), 0, 2.9));
  return g;
}
function house() {
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(1.5, 1.2, 1.3), solid(0xd8cdb8), 0, 0.6));
  const roof = mesh(new THREE.ConeGeometry(1.25, 0.9, 4), solid(0xa5503f), 0, 1.65);
  roof.rotation.y = Math.PI / 4;
  g.add(roof, mesh(new THREE.BoxGeometry(0.4, 0.4, 0.05), glow(0xffc870), 0, 0.65, 0.66));
  return g;
}
function flower() {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.2, 5), solid(0x4f8a5a), 0, 0.6));
  g.add(mesh(new THREE.IcosahedronGeometry(0.34, 0), solid(0xe0405a, { emissive: 0x8a1428 }), 0, 1.35));
  return g;
}
function volcano() {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.4, 1.2, 1.3, 8), solid(0x5a4a4a), 0, 0.6));
  g.add(mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.1, 8), glow(0xff6a2a), 0, 1.24));
  return g;
}

function planet(random) {
  const radius = 5 + random() * 7;
  const group = new THREE.Group();
  const ball = new THREE.Group();
  const geometry = new THREE.IcosahedronGeometry(radius, 5);
  const at = geometry.attributes.position;
  const v = new THREE.Vector3();
  const seed = random() * 50;
  for (let i = 0; i < at.count; i++) {
    v.fromBufferAttribute(at, i);
    const n = v.clone().multiplyScalar(3 / radius);
    const bump = Math.sin(n.x * 1.3 + seed) + Math.sin(n.y * 1.7 + seed * 2) + Math.sin(n.z * 1.5 - seed);
    v.multiplyScalar(1 + bump * 0.02);
    at.setXYZ(i, v.x, v.y, v.z);
  }
  geometry.computeVertexNormals();
  ball.add(mesh(geometry, solid(PLANET_COLORS[Math.floor(random() * PLANET_COLORS.length)])));

  const up = new THREE.Vector3(0, 1, 0);
  const makers = [tree, lamp, house, flower, volcano, tree, flower];
  const count = 4 + Math.floor(random() * 4);
  for (let i = 0; i < count; i++) {
    const thing = makers[(i + Math.floor(seed)) % makers.length]();
    const angle = (i / count) * TAU + random();
    const height = 0.15 + random() * 0.8; // 只放在露出水面的上半球
    const flat = Math.sqrt(1 - height * height);
    const normal = new THREE.Vector3(Math.cos(angle) * flat, height, Math.sin(angle) * flat);
    thing.position.copy(normal).multiplyScalar(radius * 0.985);
    thing.quaternion.setFromUnitVectors(up, normal);
    thing.scale.setScalar(0.8 + random() * 0.6);
    ball.add(thing);
  }
  group.add(ball);

  if (random() < 0.35) {
    const ring = mesh(new THREE.RingGeometry(radius * 1.5, radius * 1.95, 64),
      new THREE.MeshBasicMaterial({ color: 0xcdb8ff, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false }));
    ring.rotation.set(-Math.PI / 2 + 0.35, 0.2, 0);
    ring.renderOrder = 3;
    group.add(ring);
  }

  const rest = radius * 0.45;
  return {
    group,
    blocks: [{ x: 0, z: 0, r: radius + 2 }],
    update(t) {
      ball.rotation.y = t * 0.04 + seed;
      group.position.y = rest + Math.sin(t * 0.4 + seed) * 0.35;
    },
  };
}

/* ---------- 巨大的外星遺跡 ---------- */

const STONE = 0x565c78;
const GLYPH = 0x5fe0ff;

// 四角柱，稍微往上收，表面有一道發光的刻痕
function pillar(width, height, random) {
  const g = new THREE.Group();
  const depth = 50; // 水面下的長度
  const body = new THREE.CylinderGeometry(width * 0.42, width * 0.75, height + depth, 4, 6);
  g.add(mesh(body, solid(STONE), 0, (height - depth) / 2));
  const mark = new THREE.BoxGeometry(width * 0.05, height * 0.55, width * 0.9);
  const line = mesh(mark, glow(GLYPH), 0, height * 0.5);
  line.rotation.y = Math.PI / 4;
  g.add(line);
  g.rotation.set((random() - 0.5) * 0.16, random() * TAU, (random() - 0.5) * 0.16);
  return g;
}

function brokenRing(random) {
  const group = new THREE.Group();
  const R = 60 + random() * 30;
  const arc = 4.6 + random() * 0.8;
  const ring = new THREE.Group();
  ring.add(mesh(new THREE.TorusGeometry(R, R * 0.12, 4, 40, arc), solid(STONE)));
  ring.add(mesh(new THREE.TorusGeometry(R * 0.875, R * 0.008, 6, 90, arc), glow(GLYPH)));
  ring.rotation.z = -0.9 + random() * 0.5; // 缺口的位置
  ring.position.y = R * 0.45;
  group.add(ring);
  const shards = [];
  for (let i = 0; i < 7; i++) {
    const s = mesh(new THREE.OctahedronGeometry(2 + random() * 4), solid(STONE),
      (random() - 0.5) * R, R * (0.5 + random() * 0.9), (random() - 0.5) * 24);
    shards.push(s);
    group.add(s);
  }
  const foot = R * 0.89;
  return {
    group,
    blocks: [{ x: foot, z: 0, r: R * 0.17 }, { x: -foot, z: 0, r: R * 0.17 }],
    update(t) {
      shards.forEach((s, i) => (s.rotation.y = t * 0.1 + i));
    },
  };
}

function obelisks(random) {
  const group = new THREE.Group();
  const blocks = [];
  const count = 4 + Math.floor(random() * 3);
  for (let i = 0; i < count; i++) {
    const width = 9 + random() * 9;
    const p = pillar(width, 45 + random() * 95, random);
    const angle = (i / count) * TAU;
    const away = 26 + random() * 24;
    p.position.set(Math.cos(angle) * away, 0, Math.sin(angle) * away);
    group.add(p);
    blocks.push({ x: p.position.x, z: p.position.z, r: width * 0.8 + 1 });
  }
  return { group, blocks, update() {} };
}

function gate(random) {
  const group = new THREE.Group();
  const height = 80 + random() * 40;
  const left = pillar(16, height, random);
  const right = pillar(16, height * 0.72, random);
  left.position.x = -34;
  right.position.x = 34;
  const lintel = mesh(new THREE.BoxGeometry(52, 9, 13), solid(STONE), -14, height + 3);
  lintel.rotation.z = -0.1;
  const core = mesh(new THREE.OctahedronGeometry(6), glow(0x9fefff), 0, height * 0.5);
  group.add(left, right, lintel, core);
  return {
    group,
    blocks: [{ x: -34, z: 0, r: 13 }, { x: 34, z: 0, r: 13 }],
    update(t) {
      core.rotation.y = t * 0.3;
      core.position.y = height * 0.5 + Math.sin(t * 0.5) * 3;
    },
  };
}

function ruin(random) {
  const kinds = [brokenRing, obelisks, gate];
  return kinds[Math.floor(random() * kinds.length)](random);
}

/* ---------- 發光生物群 ---------- */

const CREATURE_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  varying vec3 vNormalView;
  varying vec3 vView;
  varying float vFade;
  void main() {
    float rim = 1.0 - abs(dot(normalize(vNormalView), normalize(vView)));
    float far = exp(-pow(length(vView) * 0.004, 2.0));
    gl_FragColor = vec4(uColor * (0.10 + 0.85 * pow(rim, 1.8)) * vFade * far, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

function creatureMaterial(time, color, move) {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: time, uColor: { value: new THREE.Color(color) } },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vNormalView;
      varying vec3 vView;
      varying float vFade;
      void main() {
        vec3 p = position;
        float phase = instanceMatrix[3].x * 1.7 + instanceMatrix[3].z * 2.3;
        vFade = 1.0;
        ${move}
        vec4 view = modelViewMatrix * instanceMatrix * vec4(p, 1.0);
        vNormalView = normalMatrix * mat3(instanceMatrix) * normal;
        vView = -view.xyz;
        gl_Position = projectionMatrix * view;
      }
    `,
    fragmentShader: CREATURE_FRAGMENT,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
}

const jellyShape = () => mergeGeometries([
  new THREE.SphereGeometry(1, 18, 9, 0, TAU, 0, Math.PI * 0.55),
  new THREE.CylinderGeometry(0.62, 0.12, 3.2, 9, 8, true).translate(0, -1.6, 0),
]);
const JELLY_MOVE = /* glsl */ `
  float beat = sin(uTime * 1.5 + phase);
  p.xz *= 1.0 + 0.14 * beat;
  float tail = max(-p.y, 0.0);
  p.x += sin(uTime * 1.2 + phase + p.y * 1.8) * 0.22 * tail;
  p.z += cos(uTime * 1.0 + phase + p.y * 1.5) * 0.22 * tail;
  p.y += 0.5 * sin(uTime * 0.6 + phase);
  vFade = exp(-tail * 0.9) * (0.75 + 0.25 * beat);
`;
const rayShape = () => new THREE.PlaneGeometry(2, 1.1, 12, 3).rotateX(-Math.PI / 2);
const RAY_MOVE = /* glsl */ `
  float wing = abs(p.x);
  p.z = p.z * (1.0 - wing * 0.85) + wing * 0.35;
  p.y += sin(uTime * 2.6 - wing * 1.6 + phase) * wing * 0.45 + sin(uTime * 0.7 + phase) * 0.8;
`;

let dotTexture;
function softDot() {
  if (dotTexture) return dotTexture;
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const x = c.getContext("2d");
  const fade = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  fade.addColorStop(0, "rgba(255,255,255,1)");
  fade.addColorStop(0.3, "rgba(255,255,255,0.35)");
  fade.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = fade;
  x.fillRect(0, 0, 64, 64);
  return (dotTexture = new THREE.CanvasTexture(c));
}

function school(random, time) {
  const group = new THREE.Group();
  const flying = random() < 0.4;
  const color = [0x3fd8ff, 0x9a7bff, 0x5fffc0, 0xff8ad0][Math.floor(random() * 4)];
  const count = flying ? 16 : 26;
  const animals = new THREE.InstancedMesh(
    flying ? rayShape() : jellyShape(),
    creatureMaterial(time, color, flying ? RAY_MOVE : JELLY_MOVE), count);
  const spot = new THREE.Object3D();
  for (let i = 0; i < count; i++) {
    const angle = random() * TAU;
    const away = flying ? 7 + random() * 12 : Math.sqrt(random()) * 20;
    spot.position.set(Math.cos(angle) * away, flying ? 2.5 + random() * 6 : -1.6 - random() * 6, Math.sin(angle) * away);
    spot.rotation.set(0, flying ? -angle : random() * TAU, 0); // 飛的繞著中心盤旋
    spot.scale.setScalar(flying ? 0.7 + random() * 0.7 : 0.5 + random() * 1.1);
    spot.updateMatrix();
    animals.setMatrixAt(i, spot.matrix);
  }
  animals.frustumCulled = false;
  animals.renderOrder = flying ? 3 : 1;
  group.add(animals);

  const motes = new Float32Array(180 * 3);
  for (let i = 0; i < motes.length; i += 3) {
    const angle = random() * TAU;
    const away = Math.sqrt(random()) * 26;
    motes[i] = Math.cos(angle) * away;
    motes[i + 1] = flying ? 0.3 + random() * 9 : -0.3 - random() * 6;
    motes[i + 2] = Math.sin(angle) * away;
  }
  const cloud = new THREE.Points(
    new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(motes, 3)),
    new THREE.PointsMaterial({ color, size: 0.45, map: softDot(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  cloud.renderOrder = flying ? 3 : 1;
  group.add(cloud);

  return {
    group,
    blocks: [],
    update(t) {
      group.rotation.y = flying ? t * 0.16 : t * 0.015;
    },
  };
}

export const MAKERS = { planet, ruin, school };

/* ---------- 旅人與小船 ---------- */

export function createBoat() {
  const boat = new THREE.Group();
  // 船身是一塊太空船的圓形殘骸
  boat.add(mesh(new THREE.CylinderGeometry(1.7, 1.25, 0.45, 14), solid(0x4d546c, { metalness: 0.2, roughness: 0.7 }), 0, 0.05));
  const rim = mesh(new THREE.TorusGeometry(1.68, 0.1, 6, 28), solid(0xc9a46a, { metalness: 0.4, roughness: 0.5 }), 0, 0.28);
  rim.rotation.x = Math.PI / 2;
  boat.add(rim);

  const suit = solid(0xe9ebf2, { flatShading: false });
  const traveler = new THREE.Group();
  traveler.add(mesh(new THREE.CapsuleGeometry(0.33, 0.45, 4, 12), suit, 0, 0.78));
  traveler.add(mesh(new THREE.SphereGeometry(0.34, 20, 14), suit, 0, 1.52));
  const visor = mesh(new THREE.SphereGeometry(0.27, 20, 14), solid(0x18233f, { flatShading: false, roughness: 0.15, metalness: 0.6 }), 0, 1.54, -0.13);
  const pack = mesh(new THREE.BoxGeometry(0.46, 0.55, 0.24), solid(0x9aa2b8), 0, 0.92, 0.36);
  const scarf = mesh(new THREE.TorusGeometry(0.27, 0.09, 6, 16), solid(0xe0563f), 0, 1.2);
  scarf.rotation.x = Math.PI / 2;
  traveler.add(visor, pack, scarf);
  for (const side of [-1, 1]) {
    const leg = mesh(new THREE.CapsuleGeometry(0.13, 0.5, 3, 8), suit, side * 0.19, 0.42, -0.4);
    leg.rotation.x = Math.PI / 2;
    traveler.add(leg);
  }
  boat.add(traveler);

  boat.add(mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.3, 6), solid(0x5b4334), 0.95, 0.9, -0.75));
  boat.add(mesh(new THREE.OctahedronGeometry(0.17), glow(0xffd48a), 0.95, 1.65, -0.75));
  const light = new THREE.PointLight(0xffc070, 14, 16);
  light.position.set(0.95, 1.9, -0.75);
  boat.add(light);
  return boat;
}
