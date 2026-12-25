// 星球的外觀：海、大氣、雲、星環、衛星，以及幾種現成的風格。
import * as THREE from "three";
import { Build, TAU, randomFrom, roughen } from "../drift/models/kit.js";
import { cloud } from "./models.js";
import { colors, hasSea, seaRadius, seaUniforms, shape } from "./terrain.js";

// 每個設定的範圍。數字是 [最小, 最大]，真假和顏色各有自己的檢查
export const LIMITS = { air: [0, 100], seaAlpha: [0, 100], ringAlpha: [0, 100], clouds: [0, 40], moons: [0, 3], tilt: [0, 60] };
export const look = { seaColor: "#1f8fb0", seaAlpha: 68, seaGlow: false, airColor: "#6fb7ff", air: 55, clouds: 8, ring: false, ringColor: "#c9a77a", ringAlpha: 100, tilt: 20, moons: 1 };

// 風格：顏色、適合的東西（隨機產生時用）、隕石坑數量
export const STYLES = {
  green: { name: "綠意", colors: { plain: "#7cc243", shore: "#e8c988", rock: "#b57a56", peak: "#eef4f8" }, sea: 0,
    look: { seaColor: "#1f8fb0", seaGlow: false, airColor: "#6fb7ff" }, craters: 0,
    plants: { shore: ["palm"], plain: ["pine", "bush", "flowers", "bamboo", "flowers"], peak: ["pine", "rock"] } },
  desert: { name: "沙漠", colors: { plain: "#dc9a52", shore: "#f0cd8c", rock: "#a8552f", peak: "#c9704a" }, sea: null,
    look: { airColor: "#ffb27a" }, craters: 6,
    plants: { shore: ["cactus", "rock"], plain: ["cactus", "rock", "crag"], peak: ["crag"] } },
  ice: { name: "冰雪", colors: { plain: "#dcebf4", shore: "#a9d3e8", rock: "#6f8fae", peak: "#ffffff" }, sea: -0.03,
    look: { seaColor: "#2b6fa8", seaGlow: false, airColor: "#a8e4ff" }, craters: 2,
    plants: { shore: ["rock"], plain: ["pine", "pine", "crystal", "rock"], peak: ["crystal", "crag"] } },
  lava: { name: "熔岩", colors: { plain: "#4a3a3c", shore: "#7a3f2e", rock: "#2f2a30", peak: "#6b5a58" }, sea: -0.02,
    look: { seaColor: "#ff6a1f", seaGlow: true, airColor: "#ff7a4a" }, craters: 5,
    plants: { shore: ["rock"], plain: ["crag", "rock", "rock", "crystal"], peak: ["crag", "crystal"] } },
  alien: { name: "異星", colors: { plain: "#8a5cc4", shore: "#e58fb4", rock: "#3f5f86", peak: "#7fe6d8" }, sea: 0,
    look: { seaColor: "#1fb5a4", seaGlow: false, airColor: "#c08bff" }, craters: 2,
    plants: { shore: ["mushroom", "crystal"], plain: ["alientree", "mushroom", "crystal", "alientree"], peak: ["crystal"] } },
};

export const group = new THREE.Group();

// ---------- 海 ----------
const water = new THREE.MeshStandardMaterial({ transparent: true, opacity: 0.68, roughness: 0.3 }); // 寫入深度，大氣才不會透到海面上
const molten = new THREE.MeshBasicMaterial();
export const sea = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 40), water);
sea.renderOrder = 2;

// ---------- 大氣：依視線離球心多近決定亮度 ----------
const air = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 12), new THREE.ShaderMaterial({
  side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  uniforms: { uColor: { value: new THREE.Color() }, uIn: { value: 1 }, uOut: { value: 2 }, uPower: { value: 1 } },
  vertexShader: "varying vec3 vAt; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vAt = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
  fragmentShader: `varying vec3 vAt; uniform vec3 uColor; uniform float uIn, uOut, uPower;
    void main() {
      float near = length(cross(cameraPosition, normalize(vAt - cameraPosition)));
      float glow = clamp((uOut - near) / (uOut - uIn), 0.0, 1.0);
      gl_FragColor = vec4(uColor * glow * glow * glow * uPower, 1.0);
      #include <colorspace_fragment>
    }`,
}));
air.renderOrder = 3;

// ---------- 雲 ----------
const plain = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
const place = new THREE.Object3D();
const random = randomFrom(5);
const cloudParts = [0, 1, 2].map((n) => {
  const b = new Build();
  cloud(b, randomFrom(n + 1));
  const mesh = new THREE.InstancedMesh(b.group().children[0].geometry, plain, 14);
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  return mesh;
});
const cloudAt = Array.from({ length: LIMITS.clouds[1] }, () => {
  const y = random() * 1.7 - 0.85, a = random() * TAU, w = Math.sqrt(1 - y * y);
  return { d: new THREE.Vector3(w * Math.sin(a), y, w * Math.cos(a)), turn: random() * TAU, size: 0.7 + random() * 0.6, high: random() };
});
export const clouds = new THREE.Group();
clouds.name = "clouds";
clouds.add(...cloudParts);

// ---------- 星環：一片有條紋的圓盤，加上碎石 ----------
const disc = new THREE.Mesh(new THREE.RingGeometry(1.75, 2.5, 96, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
  side: THREE.DoubleSide, transparent: true, depthWrite: false, uniforms: { uColor: { value: new THREE.Color() }, uAlpha: { value: 1 } },
  vertexShader: "varying float vR; void main() { vR = length(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
  fragmentShader: `varying float vR; uniform vec3 uColor; uniform float uAlpha;
    void main() {
      float band = 0.5 + 0.25 * sin(vR * 61.0) + 0.25 * sin(vR * 23.0 + 1.0);
      float edge = smoothstep(1.75, 1.85, vR) * smoothstep(2.5, 2.35, vR);
      gl_FragColor = vec4(uColor * (0.55 + 0.5 * band), edge * (0.12 + 0.5 * band) * uAlpha);
      #include <colorspace_fragment>
    }`,
}));
disc.renderOrder = 4;
const stone = new Build().add(roughen(new THREE.IcosahedronGeometry(1, 0), 0.22, 3), 0xffffff).group().children[0].geometry;
const ringSkin = new THREE.MeshStandardMaterial({ roughness: 0.9 });
const stones = new THREE.InstancedMesh(stone, ringSkin, 420);
for (let i = 0; i < 420; i++) {
  const a = random() * TAU, r = 1.82 + random() * 0.6, s = 0.006 + 0.022 * random() ** 3;
  place.position.set(r * Math.sin(a), (random() - 0.5) * 0.03, r * Math.cos(a));
  place.rotation.set(random() * TAU, random() * TAU, 0);
  place.scale.set(s, s * 0.7, s * 1.2);
  place.updateMatrix();
  stones.setMatrixAt(i, place.matrix);
}
stones.frustumCulled = false;
export const ring = new THREE.Group();
ring.name = "ring";
ring.add(disc, stones);

// ---------- 衛星 ----------
export const moons = [[2.9, 0.17, 0.4, 0.25], [3.5, 0.11, 2.6, -0.35], [4.1, 0.22, 4.6, 0.1]].map(([far, size, start, high], n) => {
  const g = roughen(new THREE.IcosahedronGeometry(1, 3), 0.035, n + 2);
  const mesh = new THREE.Mesh(new Build().add(g, [0x9aa7b8, 0xc48b60, 0x8b83ad][n], { top: [0xd4dce6, 0xe8c988, 0xc3b9e0][n] }).group().children[0].geometry, plain);
  mesh.name = `moon_${n + 1}`;
  mesh.userData = { far, size, start, high };
  return mesh;
});

group.add(sea, air, clouds, ring, ...moons);

// 把 look 的設定套用到畫面
export function apply() {
  const R = shape.radius;
  sea.visible = hasSea();
  sea.scale.setScalar(Math.max(seaRadius(), 0.01));
  sea.material = look.seaGlow ? molten : water;
  water.color.set(look.seaColor);
  water.opacity = look.seaAlpha / 100;
  molten.color.set(look.seaColor).multiplyScalar(1.4);
  seaUniforms.uFoam.value.set(look.seaGlow ? "#ffd27a" : "#ffffff").multiplyScalar(look.seaGlow ? 1.5 : 0.9);

  const u = air.material.uniforms;
  air.visible = look.air > 0;
  air.scale.setScalar(R * 1.5);
  u.uIn.value = R * 0.98;
  u.uOut.value = R * 1.4;
  u.uColor.value.set(look.airColor);
  u.uPower.value = look.air / 90;

  for (const [n, mesh] of cloudParts.entries()) {
    mesh.count = 0;
    for (let i = n; i < look.clouds; i += 3) {
      const c = cloudAt[i];
      place.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), c.d);
      place.rotateY(c.turn);
      place.position.copy(c.d).multiplyScalar(R * (1.38 + 0.1 * c.high));
      place.scale.setScalar(c.size * R / 20);
      place.updateMatrix();
      mesh.setMatrixAt(mesh.count++, place.matrix);
    }
    mesh.visible = mesh.count > 0;
    mesh.instanceMatrix.needsUpdate = true;
  }

  ring.visible = look.ring;
  ring.scale.setScalar(R);
  ring.rotation.set(0, 0, THREE.MathUtils.degToRad(look.tilt));
  disc.material.uniforms.uColor.value.set(look.ringColor);
  disc.material.uniforms.uAlpha.value = look.ringAlpha / 100;
  ringSkin.color.set(look.ringColor);
  for (const [n, m] of moons.entries()) {
    m.visible = n < look.moons;
    m.scale.setScalar(R * m.userData.size);
  }
}

// 雲和衛星慢慢繞著星球轉
export function drift(t) {
  clouds.rotation.y = t * 0.012;
  for (const m of moons) {
    const { far, start, high } = m.userData, a = start + t * 0.05 / far;
    m.position.set(Math.sin(a) * far, high * far * 0.5, Math.cos(a) * far).multiplyScalar(shape.radius);
    m.rotation.y = a;
  }
}

export function useStyle(name) {
  const s = STYLES[name];
  Object.assign(colors, s.colors);
  Object.assign(look, s.look);
}

// 匯出用：把看得到的部分換成 Blender 讀得懂的材質
export function separate(solid) {
  const list = [], R = shape.radius;
  if (sea.visible) {
    const skin = look.seaGlow ? new THREE.MeshBasicMaterial({ name: "sea", color: look.seaColor })
      : new THREE.MeshStandardMaterial({ name: "sea", color: look.seaColor, transparent: true, opacity: look.seaAlpha / 100, roughness: 0.3 });
    const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 20), skin);
    mesh.name = "sea";
    mesh.scale.copy(sea.scale);
    list.push(mesh);
  }
  const clean = (g) => {
    const c = new THREE.BufferGeometry();
    for (const name of ["position", "normal", "color"]) c.setAttribute(name, g.attributes[name]);
    return c;
  };
  const unpack = (mesh, name, skin) => {
    const holder = new THREE.Group(), g = clean(mesh.geometry);
    holder.name = name;
    for (let i = 0; i < mesh.count; i++) {
      const one = new THREE.Mesh(g, skin);
      mesh.getMatrixAt(i, one.matrix);
      one.matrix.decompose(one.position, one.quaternion, one.scale);
      one.name = `${name}_${i + 1}`;
      holder.add(one);
    }
    return holder;
  };
  for (const [n, mesh] of cloudParts.entries()) if (mesh.visible) {
    const holder = unpack(mesh, `cloud_${"abc"[n]}`, solid);
    holder.rotation.copy(clouds.rotation);
    list.push(holder);
  }
  if (ring.visible) {
    const skin = new THREE.MeshStandardMaterial({ name: "ring", color: look.ringColor, roughness: 0.9 });
    const holder = unpack(stones, "ring_stone", skin);
    const flat = new THREE.Mesh(disc.geometry, new THREE.MeshStandardMaterial({ name: "ring_disc", color: look.ringColor, transparent: true, opacity: 0.45 * look.ringAlpha / 100, side: THREE.DoubleSide }));
    flat.name = "ring_disc";
    holder.add(flat);
    holder.name = "ring";
    holder.rotation.copy(ring.rotation);
    holder.scale.setScalar(R);
    list.push(holder);
  }
  for (const m of moons) if (m.visible) {
    const one = new THREE.Mesh(clean(m.geometry), solid);
    one.name = m.name;
    one.position.copy(m.position);
    one.rotation.copy(m.rotation);
    one.scale.copy(m.scale);
    list.push(one);
  }
  return list;
}
