import * as THREE from "three";
import { Build, PALETTE as P, TAU, randomFrom, roughen } from "../../drift/models/kit.js";
import { rod } from "../../drift/models/alive.js";
import { KIND } from "../../drift/models/surface.js";
import { AMBER_LIGHT, BRASS, BRASS_LIGHT, STONE, STONE_LIGHT, done, metal } from "./common.js";

const { clamp, smoothstep } = THREE.MathUtils;
const HALF = 0.78, SOIL = 0.24; // 木框半邊多寬、土多高。一格地基是 2 公尺，四周留得下人走
const DRY = new THREE.Color(0x8a6a50), WET = new THREE.Color(0x4a3225); // 乾的土、澆過水的土
const GREEN = new THREE.Color(0x3f6a35), RIPE = new THREE.Color(0xff9a35).multiplyScalar(1.7), PALE = new THREE.Color(0x6f8f45), SKIN = new THREE.Color(0xf07a24);

// 燈籠果：木框裡四株，成熟時果子像小燈籠一樣亮起來
// wet(on)：澆過水，土變深色
// grow(k)：0 剛種下，只有小芽；中間長葉子；0.7 起結出青色的果子；1 可以收成，變橘色並發光
export function crop(random = randomFrom(1)) {
  const bed = new Build();
  for (const s of [-1, 1]) {
    for (const [y, dark] of [[0.075, true], [0.2, false]]) {
      bed.add(roughen(new THREE.BoxGeometry(HALF * 2 + 0.12, 0.115, 0.07), 0.006, random() * 50), dark ? P.woodDark : P.wood, { at: [0, y, s * HALF], top: P.woodLight, kind: KIND.wood });
      bed.add(roughen(new THREE.BoxGeometry(0.07, 0.115, HALF * 2 - 0.02), 0.006, random() * 50), dark ? P.woodDark : P.wood, { at: [s * HALF, y, 0], top: P.woodLight, kind: KIND.wood });
    }
    for (const q of [-1, 1]) {
      rod(bed, [s * HALF, 0, q * HALF], [s * HALF, 0.34, q * HALF], 0.055, P.woodDark, { end: 0.05, sides: 6, top: P.woodLight });
      bed.add(new THREE.CylinderGeometry(0.062, 0.062, 0.03, 6), BRASS, { at: [s * HALF, 0.29, q * HALF], ...metal(BRASS_LIGHT) });
    }
  }
  const plot = roughen(new THREE.BoxGeometry(HALF * 2 - 0.04, 0.12, HALF * 2 - 0.04, 9, 1, 9), 0.022, random() * 50).toNonIndexed();
  plot.computeVertexNormals();
  const soil = new THREE.Mesh(plot, new THREE.MeshStandardMaterial({ roughness: 0.95 }));
  soil.position.y = SOIL - 0.06;
  soil.receiveShadow = true;
  for (let i = 0; i < 7; i++) bed.add(roughen(new THREE.IcosahedronGeometry(0.03 + random() * 0.025, 0), 0.01, i), STONE, { at: [(random() - 0.5) * 1.3, SOIL + 0.01, (random() - 0.5) * 1.3], top: STONE_LIGHT });
  const group = done(bed).add(soil), plants = [], fruits = [];

  for (let n = 0; n < 4; n++) {
    const b = new Build(), at = new THREE.Vector3((n % 2 - 0.5) * 0.76 + (random() - 0.5) * 0.08, SOIL - 0.01, (Math.floor(n / 2) - 0.5) * 0.76 + (random() - 0.5) * 0.08);
    const high = 0.62 + random() * 0.14, first = random() * TAU;
    rod(b, [0, 0, 0], [0.02, high, 0.01], 0.022, 0x4d6b34, { end: 0.012, sides: 5, top: 0x86a84e });
    for (let i = 0; i < 3; i++) { // 彎下來的枝，果子掛在尾端
      const a = first + (i + random() * 0.35) * TAU / 3, y = high * (0.62 + i * 0.16), out = 0.19 + random() * 0.05, x = Math.sin(a), z = Math.cos(a), end = [x * out, y + 0.03, z * out];
      rod(b, [0.01, y - 0.06, 0], [x * out * 0.55, y + 0.07, z * out * 0.55], 0.012, 0x4d6b34, { end: 0.009, sides: 4, top: 0x86a84e });
      rod(b, [x * out * 0.55, y + 0.07, z * out * 0.55], end, 0.009, 0x4d6b34, { end: 0.006, sides: 4, top: 0x86a84e });
      fruits.push({ plant: n, at: new THREE.Vector3(...end), size: 0.88 + random() * 0.26, turn: random() * TAU, lean: random() * TAU });
    }
    for (let i = 0; i < 11; i++) { // 葉子：菱形，中間折一下
      const a = i * 2.4 + first, k = i / 10, long = 0.2 * (1 - k * 0.5), y = high * (0.12 + k * 0.86);
      for (const s of [-1, 1]) {
        const leaf = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0, s * long * 0.36, 0.035, long * 0.5, 0, 0, long, 0, 0, 0, 0, 0, long, s * long * 0.36, 0.035, long * 0.5], 3));
        b.add(leaf, 0x3f7336, { at: [0, y, 0], turn: [-0.42 + k * 0.5, a, 0], top: 0x9fc65a, kind: KIND.leaf });
      }
    }
    const plant = done(b);
    plant.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    plant.position.copy(at);
    plant.userData.lean = random() * TAU;
    group.add(plant);
    plants.push(plant);
  }

  // 果子：裡面一顆芯，外面六片半開的殼，成熟時光從縫裡透出來
  const petal = [];
  for (let i = 0; i < 6; i++) {
    const at = (h, a) => { const r = 0.078 * Math.sin(Math.PI * (0.1 + 0.86 * h)) ** 0.7; return [Math.sin(a) * r, 0.015 - h * 0.19, Math.cos(a) * r]; }, wide = TAU / 6 * 0.36;
    for (let j = 0; j < 4; j++) {
      const a = i * TAU / 6, h = j / 4, q = (j + 1) / 4, w0 = wide * (1 - h * 0.55), w1 = wide * (1 - q * 0.55);
      petal.push(...at(h, a - w0), ...at(q, a - w1), ...at(h, a + w0), ...at(h, a + w0), ...at(q, a - w1), ...at(q, a + w1));
    }
  }
  const shape = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(petal, 3));
  shape.computeVertexNormals();
  const husk = new THREE.InstancedMesh(shape, new THREE.MeshStandardMaterial({ roughness: 0.75, side: THREE.DoubleSide }), fruits.length);
  const core = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.056, 0).scale(1, 1.25, 1).translate(0, -0.082, 0), new THREE.MeshBasicMaterial(), fruits.length);
  husk.frustumCulled = core.frustumCulled = false;
  husk.castShadow = true;
  // 成熟時飄起來的光點，遠遠就看得到
  const M = 9, motes = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.018), new THREE.MeshBasicMaterial({ color: new THREE.Color(AMBER_LIGHT).multiplyScalar(1.6) }), M);
  motes.frustumCulled = false;
  const drift = Array.from({ length: M }, () => [random(), random() * TAU, 0.2 + random() * 0.5]);
  group.add(husk, core, motes);

  const spot = new THREE.Object3D(), color = new THREE.Color();
  let size = 0, ripe = 0, ready = false, last = null, watered = true, damp = 1;
  function grow(k) {
    k = clamp(k, 0, 1);
    size = smoothstep(k, 0.66, 0.96);
    ready = k >= 0.999;
    for (const plant of plants) plant.scale.setScalar(0.16 + 0.84 * smoothstep(k, 0, 0.8));
  }
  grow(1);
  return {
    group, grow,
    wet(on) { watered = !!on; },
    update(t) {
      const dt = last === null ? 10 : Math.min(Math.max(t - last, 0), 0.1); // 第一次直接到位，讀存檔時不會慢慢變色
      last = t;
      damp += ((watered ? 1 : 0) - damp) * (1 - Math.exp(-dt * 1.2));
      soil.material.color.lerpColors(DRY, WET, damp);
      ripe += ((ready ? 1 : 0) - ripe) * (1 - Math.exp(-dt * 1.6));
      for (const plant of plants) plant.rotation.set(Math.sin(t * 0.8 + plant.userData.lean) * 0.03, 0, Math.sin(t * 1.1 + plant.userData.lean) * 0.03);
      const beat = 1 + 0.12 * Math.sin(t * 1.7);
      fruits.forEach((f, i) => {
        const plant = plants[f.plant];
        plant.updateMatrix();
        spot.position.copy(f.at).applyMatrix4(plant.matrix);
        spot.rotation.set(Math.sin(t * 1.3 + f.lean) * 0.12, f.turn, Math.sin(t * 1.0 + f.lean) * 0.12);
        spot.scale.setScalar(Math.max(size * f.size, 0.0001));
        spot.updateMatrix();
        husk.setMatrixAt(i, spot.matrix);
        core.setMatrixAt(i, spot.matrix);
        husk.setColorAt(i, color.lerpColors(PALE, SKIN, ripe));
        core.setColorAt(i, color.lerpColors(GREEN, RIPE, ripe).multiplyScalar(1 + (beat - 1) * ripe));
      });
      for (const mesh of [husk, core]) mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
      husk.visible = core.visible = size > 0.01;
      motes.visible = ripe > 0.02;
      if (!motes.visible) return;
      drift.forEach(([from, a, r], i) => {
        const life = (from + t * 0.09) % 1;
        spot.position.set(Math.sin(a + life * 1.5) * r, 0.5 + life * 1.1, Math.cos(a + life * 1.5) * r);
        spot.rotation.set(0, t + a, 0);
        spot.scale.setScalar(Math.max(Math.sin(life * Math.PI) * ripe, 0.0001));
        spot.updateMatrix();
        motes.setMatrixAt(i, spot.matrix);
      });
      motes.instanceMatrix.needsUpdate = true;
    },
  };
}
