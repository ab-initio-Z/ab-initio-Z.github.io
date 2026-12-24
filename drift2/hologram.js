// 符文投出的 3D 全息影像，和一段聲音
//   voice：一條一條起伏的聲波，上面是這片星海的立體地圖（樹的符文）
//   globe：一顆星球裂成碎片（島上的符文石碑）
//   planet：完整的星球，有陸地和海，慢慢裂開，然後停在那裡
//   shaft：一口往下的井，鑽頭一路下去，深度的數字一直跳，最後停住
//   core：一棵樹的結構圖，周圍十個空位。show 的最後一個參數是亮幾個
import * as THREE from "three";
import { TAU, randomFrom } from "../drift/models/kit.js";

const BARS = 84, LASTS = 16; // 幾條聲波、播幾秒
const NAMES = { rise: 1.1, fall: 0.9 };
export const KINDS = ["voice", "globe", "planet", "shaft", "core"];
const SLOTS = 10;                                // core 周圍幾個空位
const SHAFT = { top: 0.95, bottom: -1.05, deep: 6400, from: 1.2, stop: 11.5 }; // 井口和井底的高度、停在多深、第幾秒開始和停住
// 底下那層和聲：每種影像的 [頻率, 音量]
const CHORDS = {
  voice: [[110, 0.22], [164.8, 0.14], [220.6, 0.10], [329.6, 0.05]],
  globe: [[98, 0.22], [146.8, 0.14], [233.1, 0.09], [293.7, 0.05]],
  shaft: [[65.4, 0.26], [98, 0.14], [138.6, 0.09], [185, 0.04]],
  core: [[130.8, 0.2], [196, 0.13], [329.6, 0.08], [493.9, 0.04]],
};
CHORDS.planet = CHORDS.globe;

// 聲音的起伏：一個字一個字，中間有停頓。畫面和聲音用同一個
const syllables = (() => {
  const random = randomFrom(404), list = [];
  let at = 0.9;
  while (at < LASTS - 2) {
    const long = 0.16 + random() * 0.34;
    list.push({ at, long, loud: 0.45 + random() * 0.55, tone: random() });
    at += long + 0.04 + (random() < 0.24 ? 0.5 + random() * 0.5 : random() * 0.08);
  }
  return list;
})();
const voiceAt = (t) => {
  for (const s of syllables) if (t > s.at && t < s.at + s.long) return s.loud * Math.sin((t - s.at) / s.long * Math.PI) ** 0.7;
  return 0;
};

let audio = null;
function speak(kind) {
  try {
    audio ??= new (window.AudioContext ?? window.webkitAudioContext)();
    audio.resume();
    const now = audio.currentTime + 0.05, out = audio.createGain(), room = audio.createDelay(1), again = audio.createGain();
    out.gain.setValueAtTime(0, now);
    out.gain.linearRampToValueAtTime(0.16, now + 0.8);
    out.gain.setValueAtTime(0.16, now + LASTS - 2);
    out.gain.linearRampToValueAtTime(0, now + LASTS);
    room.delayTime.value = 0.31;
    again.gain.value = 0.42;
    out.connect(audio.destination);
    out.connect(room).connect(again).connect(room);
    again.connect(audio.destination);
    const nodes = [];
    // 底下一層安靜的和聲
    for (const [f, v] of CHORDS[kind]) {
      const o = audio.createOscillator(), g = audio.createGain();
      o.type = "sine"; o.frequency.value = f; g.gain.value = v;
      o.connect(g).connect(out); o.start(now); o.stop(now + LASTS);
      nodes.push(o);
    }
    // 聽不懂的低語：鋸齒波穿過兩個會動的共鳴
    const o = audio.createOscillator(), g = audio.createGain(), mouths = [500, 1500].map((f, i) => {
      const m = audio.createBiquadFilter();
      m.type = "bandpass"; m.frequency.value = f; m.Q.value = 7;
      o.connect(m).connect(g);
      return { m, i };
    });
    o.type = "sawtooth"; o.frequency.value = 130; g.gain.value = 0; g.connect(out);
    for (const s of syllables) {
      o.frequency.linearRampToValueAtTime(112 + s.tone * 46, now + s.at + s.long * 0.5);
      for (const { m, i } of mouths) m.frequency.linearRampToValueAtTime(i ? 900 + s.tone * 1300 : 320 + (1 - s.tone) * 460, now + s.at + s.long * 0.5);
      g.gain.setTargetAtTime(s.loud * 0.9, now + s.at, 0.05);
      g.gain.setTargetAtTime(0, now + s.at + s.long * 0.7, 0.06);
    }
    o.start(now); o.stop(now + LASTS);
    nodes.push(o);
    return () => {
      out.gain.cancelScheduledValues(audio.currentTime);
      out.gain.setTargetAtTime(0, audio.currentTime, 0.12);
      for (const n of nodes) n.stop(audio.currentTime + 0.8);
      setTimeout(() => { out.disconnect(); again.disconnect(); }, 2500);
    };
  } catch {
    return () => {}; // 沒有聲音也照樣有畫面
  }
}

const POINTS_VERTEX = /* glsl */ `
  attribute vec3 aTo;
  attribute vec2 aLook;
  uniform float uTime, uShow, uMorph, uScale;
  varying float vLight;
  void main() {
    vec3 p = mix(position, aTo, uMorph) * smoothstep(0.0, 1.0, uShow * 1.6 - aLook.y * 0.6);
    p += 0.006 * vec3(sin(uTime * 9.0 + aLook.y * 90.0), cos(uTime * 7.0 + aLook.y * 60.0), 0.0);
    vec4 at = modelMatrix * vec4(p, 1.0);
    // 掃描線和偶爾的閃爍，看起來才像投影
    vLight = uShow * (0.55 + 0.45 * sin(at.y * 46.0 - uTime * 5.0)) * (0.88 + 0.12 * sin(uTime * 23.0)) * aLook.x;
    vec4 seen = viewMatrix * at;
    gl_PointSize = clamp(uScale * 21.0 / -seen.z, 1.3 * uScale, 5.0 * uScale);
    gl_Position = projectionMatrix * seen;
  }
`;

export function createHologram(scaleOf) {
  const group = new THREE.Group(), uniforms = { uTime: { value: 0 }, uShow: { value: 0 }, uMorph: { value: 0 }, uScale: scaleOf, uColor: { value: new THREE.Color(0x7ff0ff) } };
  const additive = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
  const cloud = (points) => {
    const n = points.length, at = new Float32Array(n * 3), to = new Float32Array(n * 3), look = new Float32Array(n * 2);
    points.forEach(([a, b, light], i) => { at.set(a, i * 3); to.set(b ?? a, i * 3); look.set([light, (i * 0.618) % 1], i * 2); });
    const mesh = new THREE.Points(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(at, 3))
      .setAttribute("aTo", new THREE.BufferAttribute(to, 3)).setAttribute("aLook", new THREE.BufferAttribute(look, 2)),
    new THREE.ShaderMaterial({ uniforms, vertexShader: POINTS_VERTEX, ...additive,
      fragmentShader: "uniform vec3 uColor;\nvarying float vLight;\nvoid main() { gl_FragColor = vec4(uColor * vLight * smoothstep(1.0, 0.2, length(gl_PointCoord * 2.0 - 1.0)), 1.0); }" }));
    mesh.frustumCulled = false;
    mesh.renderOrder = 4;
    return mesh;
  };

  // 星球裂開：每個點屬於一塊碎片，整塊一起移動
  const random = randomFrom(9), seeds = Array.from({ length: 13 }, () => new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).normalize());
  const drifts = seeds.map((s) => s.clone().multiplyScalar(0.35 + random() * 0.75).add(new THREE.Vector3(0, (random() - 0.5) * 0.3, 0)));
  const globe = [], v = new THREE.Vector3();
  for (let i = 0; i < 5200; i++) {
    v.set(random() * 2 - 1, random() * 2 - 1, random() * 2 - 1);
    if (v.lengthSq() > 1 || v.lengthSq() < 0.01) { i--; continue; }
    const shell = random() < 0.72, r = shell ? 0.8 : 0.8 * Math.cbrt(random());
    v.normalize();
    let own = 0, best = -9, second = -9;
    seeds.forEach((s, k) => { const d = v.dot(s); if (d > best) [second, best, own] = [best, d, k]; else if (d > second) second = d; });
    const crack = best - second < 0.05;
    const at = v.clone().multiplyScalar(r), to = at.clone().add(drifts[own]);
    globe.push([at.toArray(), to.toArray(), crack ? 1.6 : shell ? 0.75 : 0.3]);
  }
  const broken = cloud(globe);
  group.add(broken);
  // 完整的星球：用同一組裂縫，陸地密、海很疏，海岸線最亮。裂開的幅度小，看得出原本是一顆
  const whole = [];
  for (let i = 0; i < 15000; i++) {
    v.randomDirection();
    const high = Math.sin(v.x * 2.6 + 1.3) * Math.cos(v.z * 2.3 - 0.4) + 0.5 * Math.sin(v.y * 4.1 + v.x * 3.1) + 0.22 * Math.cos(v.z * 8.1 + v.y * 6.7), coast = Math.abs(high - 0.2) < 0.045;
    let own = 0, best = -9, second = -9;
    seeds.forEach((s, k) => { const d = v.dot(s); if (d > best) [second, best, own] = [best, d, k]; else if (d > second) second = d; });
    const crack = best - second < 0.022;
    if (high < 0.2 && !coast && !crack && random() > 0.1) continue;
    const at = v.clone().multiplyScalar(0.85);
    whole.push([at.toArray(), at.addScaledVector(drifts[own], 0.6).toArray(), coast ? 2 : crack ? 0.9 : high > 0.2 ? 0.75 : 0.3]);
  }
  const planet = cloud(whole);
  group.add(planet);

  // 往下的井：外圍一圈圈的地層，中間一條纜線吊著鑽頭
  const shaft = new THREE.Group(), drill = [], cable = [], earth = [];
  const wallAt = (y) => 0.3 + 0.025 * Math.sin(y * 9) + 0.02 * Math.sin(y * 23 + 1);
  for (let i = 0; i < 1100; i++) { const a = random() * TAU, d = wallAt(1) + (1.15 - wallAt(1)) * Math.sqrt(random()); earth.push([[Math.cos(a) * d, SHAFT.top + 0.03 * Math.sin(a * 5 + d * 6), Math.sin(a) * d], null, 0.5]); } // 地面
  for (let k = 0; k <= 16; k++) { // 井壁，每一圈是一段深度，越下面越密
    const y = SHAFT.top + (SHAFT.bottom - SHAFT.top) * (k / 16) ** 0.85, n = k % 4 ? 90 : 190;
    for (let i = 0; i < n; i++) { const a = i / n * TAU, d = wallAt(y); earth.push([[Math.cos(a) * d, y, Math.sin(a) * d], null, k % 4 ? 0.45 : 1.25]); }
  }
  for (let i = 0; i < 1300; i++) { // 井壁外面的地層，切開一半看得到裡面
    const a = random() * Math.PI, layer = Math.floor(random() * 6), y = SHAFT.top - 0.12 - layer * 0.33 + 0.05 * Math.sin(a * 4 + layer), d = 0.36 + random() * (0.75 - layer * 0.09);
    earth.push([[Math.cos(a) * d, y, -Math.sin(a) * d], null, 0.32]);
  }
  for (let i = 0; i < 130; i++) cable.push([[0, i / 130, 0], null, 0.9]);
  for (let i = 0; i < 420; i++) { const h = random(), a = h * 13 + (i % 3) * TAU / 3, d = 0.17 * h ** 0.8; drill.push([[Math.cos(a) * d, h * 0.3, Math.sin(a) * d], null, 1.7]); }
  for (let i = 0; i < 160; i++) { const a = i / 160 * TAU; drill.push([[Math.cos(a) * 0.17, 0.3 + (i % 2) * 0.08, Math.sin(a) * 0.17], null, 1.4]); }
  const bit = cloud(drill), rope = cloud(cable);
  shaft.add(cloud(earth), bit, rope);
  group.add(shaft);
  // 深度的數字
  const board = Object.assign(document.createElement("canvas"), { width: 256, height: 80 }), pen = board.getContext("2d"), texture = new THREE.CanvasTexture(board);
  const depth = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, color: 0x7ff0ff, ...additive }));
  depth.scale.set(0.96, 0.3, 1);
  depth.position.set(0, SHAFT.top + 0.42, 0);
  depth.renderOrder = 5;
  shaft.add(depth);
  let written = null;
  function write(text) {
    if (text === written) return;
    written = text;
    pen.clearRect(0, 0, 256, 80);
    pen.font = "600 66px ui-monospace, Consolas, monospace";
    pen.textAlign = "center";
    pen.textBaseline = "middle";
    pen.fillStyle = "#fff";
    pen.fillText(text, 128, 43);
    texture.needsUpdate = true;
  }

  // 樹的結構圖：樹幹、樹枝、樹根，外面一圈空位。亮的是實心的，和樹連著線；沒亮的只有外框
  let core = null;
  const frame = [];
  {
    const grow = (from, way, long, wide, left) => {
      const to = from.clone().addScaledVector(way, long), n = Math.ceil(long * (left > 2 ? 420 : 90));
      for (let i = 0; i < n; i++) {
        const a = random() * TAU, q = from.clone().lerp(to, i / n);
        frame.push([[q.x + Math.cos(a) * wide, q.y, q.z + Math.sin(a) * wide], null, left > 2 ? 0.95 : 0.7]);
      }
      if (!left) return;
      const many = left > 2 ? 6 : 3, first = random() * TAU;
      for (let k = 0; k < many; k++) { // 往外張開，越末端越平
        const turn = left > 2 ? first + k / many * TAU : Math.atan2(way.z, way.x) + (k - 1) * 0.75 + (random() - 0.5) * 0.4, open = left > 2 ? 1 : 1.5;
        grow(to, new THREE.Vector3(Math.cos(turn) * open, Math.sign(way.y) * (0.35 + random() * 0.6), Math.sin(turn) * open).normalize(), (left > 2 ? 0.34 : 0.22) * (0.8 + random() * 0.4) * (way.y < 0 ? 0.8 : 1), wide * 0.45, left - 1);
      }
    };
    grow(new THREE.Vector3(0, -0.35, 0), new THREE.Vector3(0, 1, 0), 0.62, 0.06, 3);
    grow(new THREE.Vector3(0, -0.35, 0), new THREE.Vector3(0, -1, 0), 0.16, 0.05, 3);
    for (let i = 0; i < 200; i++) frame.push([new THREE.Vector3().randomDirection().multiplyScalar(0.1).add(new THREE.Vector3(0, -0.05, 0)).toArray(), null, 2]); // 中間的核心
    for (let i = 0; i < 300; i++) { const a = i / 300 * TAU; frame.push([[Math.cos(a), -0.05, Math.sin(a)], null, 0.35]); }
  }
  function drawCore(lit) {
    core?.geometry.dispose();
    core?.material.dispose();
    core?.removeFromParent();
    const points = [...frame], tips = [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]];
    for (let k = 0; k < SLOTS; k++) {
      const a = k / SLOTS * TAU, x = Math.cos(a), z = Math.sin(a), on = k < lit, put = (dx, dy, dz, light) => points.push([[x + dx, -0.05 + dy, z + dz], null, light]);
      for (let i = 0; i < 4; i++) for (const y of [0.19, -0.19]) for (let j = 0; j < 12; j++) { // 八面體的外框
        const [px, , pz] = tips[i], m = j / 12;
        put(px * 0.11 * m, y * (1 - m), pz * 0.11 * m, on ? 1.9 : 0.6);
      }
      if (!on) continue;
      for (let i = 0; i < 130; i++) { const y = (random() * 2 - 1) * 0.17, w = 0.09 * (1 - Math.abs(y) / 0.19), b = random() * TAU; put(Math.cos(b) * w, y, Math.sin(b) * w, 2); }
      for (let i = 0; i < 70; i++) { const m = 0.12 + 0.76 * i / 70; points.push([[x * m, -0.05 + 0.1 * Math.sin(m * Math.PI), z * m], null, 1.2]); }
    }
    group.add(core = cloud(points));
  }

  // 立體地圖：由 open 時傳進來的路線畫出來
  let map = null;
  function drawMap({ path, places }) {
    map?.geometry.dispose();
    map?.material.dispose();
    map?.removeFromParent();
    const points = [], put = (x, y, z, light, wide = 0) => points.push([[x + (random() - 0.5) * wide, y + (random() - 0.5) * wide, z + (random() - 0.5) * wide], null, light]);
    for (let i = 0; i < 900; i++) { const a = random() * TAU, r = 1.25 * Math.sqrt(random()); put(Math.cos(a) * r, 0, Math.sin(a) * r, 0.22); } // 行動平面
    for (let i = 0; i < 260; i++) { const a = i / 260 * TAU; put(Math.cos(a) * 1.25, 0, Math.sin(a) * 1.25, 0.9); }
    path.forEach(([x, z], i) => { if (i % 2 === 0) put(x, 0, z, 1.1); });
    for (let i = 0; i < 70; i++) put(path[0][0], 0.03, path[0][1], 1.6, 0.07); // 我們在這裡
    for (const { kind, x, z } of places) {
      if (kind === "island") for (let i = 0; i < 230; i++) { const a = random() * TAU, h = random(), r = 0.13 * Math.sqrt(random()) * (1 - h); put(x + 0.1 + Math.cos(a) * r, -h * 0.2 + 0.02, z + Math.sin(a) * r, 1.1); }
      if (kind === "ring") for (let i = 0; i < 260; i++) { const a = 0.7 + i / 260 * 5.4; put(x + Math.cos(a) * 0.23, 0.05 + Math.sin(a) * 0.23, z, 1.2, 0.025); }
      if (kind === "ruin") for (let i = 0; i < 230; i++) { const k = i % 3, h = [0.34, 0.24, 0.2][k] * random(); put(x - 0.2 + (k - 1) * 0.07, h, z, 1.1, 0.045 * (1 - h)); }
      if (kind === "river") for (let i = 0; i < 520; i++) put(x + (random() + random() - 1) * 0.3 + (i / 520 - 0.5) * 0.15, -0.16 - random() * 0.12, z + (i / 520 - 0.5) * 0.75, 0.8);
      if (kind === "manta" || kind === "jelly") for (let i = 0; i < 40; i++) put(x, kind === "manta" ? 0.13 : 0, z, 1.3, 0.22);
    }
    for (let i = 0; i < 420; i++) { const a = i / 420 * TAU, r = 0.15 + 0.13 * random(); put(Math.cos(a) * r, 0.95 + Math.cos(a) * r * 0.35, -0.75 + Math.sin(a) * r * 0.6, 1.3); } // 赤日
    group.add(map = cloud(points));
  }

  // 聲波
  const bars = new THREE.InstancedMesh(new THREE.BoxGeometry(0.026, 1, 0.012), new THREE.MeshBasicMaterial({ color: 0x7ff0ff, ...additive }), BARS), spot = new THREE.Object3D();
  bars.frustumCulled = false;
  bars.renderOrder = 4;
  group.add(bars);

  // 從符文射出來的光錐
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 0.12, 1, 40, 1, true).translate(0, 0.5, 0), new THREE.ShaderMaterial({
    uniforms, side: THREE.DoubleSide, ...additive,
    vertexShader: "varying vec2 vUv;\nvoid main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: "uniform vec3 uColor;\nuniform float uShow, uTime;\nvarying vec2 vUv;\nvoid main() { float ray = 0.6 + 0.4 * sin(vUv.x * 150.0 + uTime * 0.7) * sin(vUv.x * 61.0 - uTime); gl_FragColor = vec4(uColor * uShow * ray * 0.10 * pow(1.0 - vUv.y, 1.3), 1.0); }",
  }));
  beam.frustumCulled = false;
  beam.renderOrder = 4;
  group.add(beam);
  const light = new THREE.PointLight(0x6feaff, 0, 12, 1.8);
  group.add(light);
  group.visible = false;

  let hush = () => {}, started = 0, deep = SHAFT.deep;
  const side = new THREE.Vector3(), sway = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0); // 星圖繞著 side 朝旅人傾斜，才看得到整張
  const state = {
    group, kind: null, open: false,
    get shown() { return uniforms.uShow.value; },
    // parent：掛在漂浮物或島上；at：影像中心；root：光從哪裡射出來
    // data：voice 是路線，core 是亮幾個，shaft 可以給停在多深
    show(kind, parent, at, root, data) {
      hush();
      state.kind = kind;
      state.open = true;
      started = uniforms.uTime.value;
      parent.add(group);
      group.position.copy(at);
      group.rotation.set(0, 0, 0);
      if (kind === "voice") drawMap(data);
      if (kind === "core") drawCore(data ?? 0);
      deep = kind === "shaft" && data ? data : SHAFT.deep;
      broken.visible = kind === "globe";
      planet.visible = kind === "planet";
      shaft.visible = kind === "shaft";
      if (core) core.visible = kind === "core";
      if (map) map.visible = kind === "voice";
      side.subVectors(at, root).setY(0).normalize().cross(UP).negate();
      beam.position.copy(root).sub(at);
      const to = at.clone().sub(root);
      beam.scale.set(1, to.length(), 1);
      beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.normalize());
      hush = speak(kind);
    },
    close() {
      if (!state.open) return;
      state.open = false;
      hush();
      hush = () => {};
    },
    update(t, dt) {
      uniforms.uTime.value = t;
      const age = t - started;
      if (state.open && age > LASTS) state.close();
      const goal = state.open ? 1 : 0, now = uniforms.uShow.value;
      uniforms.uShow.value = THREE.MathUtils.clamp(now + Math.sign(goal - now) * dt / (goal ? NAMES.rise : NAMES.fall), 0, 1);
      group.visible = uniforms.uShow.value > 0.001;
      light.intensity = uniforms.uShow.value * 7;
      if (!group.visible) return;
      broken.rotation.y = planet.rotation.y = t * 0.22;
      uniforms.uMorph.value = state.kind === "globe" ? THREE.MathUtils.smootherstep(age, 4.5, 9) * (1 + 0.03 * Math.sin(t * 0.7)) : state.kind === "planet" ? THREE.MathUtils.smoothstep(age, 4, 12.5) : 0;
      if (core) core.rotation.y = t * 0.14;
      if (state.kind === "shaft") {
        const k = THREE.MathUtils.clamp((age - SHAFT.from) / (SHAFT.stop - SHAFT.from), 0, 1), y = THREE.MathUtils.lerp(SHAFT.top - 0.1, SHAFT.bottom, k), going = k > 0 && k < 1;
        bit.position.set(going ? Math.sin(t * 61) * 0.006 : 0, y, 0);
        bit.rotation.y = -Math.min(age, SHAFT.stop) * 5;
        rope.position.y = y + 0.36;
        rope.scale.y = Math.max(SHAFT.top + 0.2 - rope.position.y, 0.01);
        shaft.rotation.y = 0.35 * Math.sin(t * 0.13);
        // 一次跳一截；停住以後數字不動，只剩明暗
        write(String(Math.round(k < 1 ? Math.min(deep, Math.floor(k * 60 + (going ? Math.sin(t * 7) * 0.4 : 0)) / 60 * deep) : deep)).replace("-", "").padStart(4, "0"));
        depth.material.color.setRGB(0.5, 1.25, 1.4).multiplyScalar(uniforms.uShow.value * (k < 1 ? 0.95 : 0.65 + 0.35 * Math.cos((age - SHAFT.stop) * 3)));
      }
      if (map) map.quaternion.setFromAxisAngle(side, 0.6).multiply(sway.setFromAxisAngle(UP, Math.sin(t * 0.16) * 0.3));
      const show = uniforms.uShow.value, low = state.kind === "voice" ? -0.62 : -1.25;
      for (let i = 0; i < BARS; i++) { // 圍成一圈，聲音從中間往兩邊傳出去
        const a = i / BARS * TAU, far = Math.abs(i / BARS - 0.5) * 2;
        const loud = state.open ? voiceAt(age - far * 0.55) : 0, shape = 0.35 + 0.65 * Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.61 + age * 5));
        spot.position.set(Math.sin(a) * 1.32, low, Math.cos(a) * 1.32);
        spot.rotation.set(0, a, 0);
        spot.scale.set(1, (0.02 + loud * shape * 0.62) * show, 1);
        spot.updateMatrix();
        bars.setMatrixAt(i, spot.matrix);
      }
      bars.instanceMatrix.needsUpdate = true;
      bars.material.color.setRGB(0.5, 1.25, 1.4).multiplyScalar(show * 0.9);
    },
  };
  return state;
}
