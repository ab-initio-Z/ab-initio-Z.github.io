// 黑霧：一直跟在後面的敵人。三種樣子：
//   在氧氣範圍裡：遠遠跟在船尾後面，像一道低低的黑牆，裡面有被吞掉的殘骸
//   離開範圍：伸出幾條霧，從遠離漂浮物的那一側靠近，danger 越大越近，所以往家的方向走就能擺脫
//   結束以後：away = true，整道牆往後退、沉下去、散掉，也不再伸過來。一開始就是 true 的話，從頭到尾都看不到
//   種下樹苗：push()，光把整道牆推開一段；radius 變大以後，牆平常也會退得更遠
// createMist() 回傳 { group, update(dt, { home, yaw, radius, player, danger, floor }), push() }，home 和 player 是世界座標
// floor(x, z)：站在島上時給地面高度，霧才會從地面上方伸過來，不會埋在地底
import * as THREE from "three";
import { TAU, randomFrom } from "../drift/models/kit.js";

const NEAR = 95, PER_RADIUS = 3;      // 牆離漂浮物多遠：95 公尺，加上氧氣範圍的幾倍
const WIDE = 2.5, LOW = -70, HIGH = 34; // 牆的弧度、底和頂（行動平面是 0，霧大多在 8 公尺以下，偶爾有一縷竄高）
const LAYERS = [[0, 1], [13, 0.8], [27, 0.62]]; // 每一層往後多遠、多濃
const ARMS = 6, PUFFS = 44;           // 伸出來的霧有幾條、每條幾團
const REACH_FAR = 34, REACH_ISLE = 15, REACH_NEAR = 2.2; // danger 剛開始和到 1 時，霧的尖端離人多遠；島上有地形擋著，要近一點才看得到
const PUSH_TIME = 7, PUSH_FAR = 60;
const AWAY_TIME = 9, AWAY_FAR = 240; // 永遠退開要幾秒、退多遠

const time = { value: 0 }, glow = { value: 0 }, left = { value: 1 }; // left：還剩多濃
const NOISE = /* glsl */ `
  float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float noise(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
      mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  }
  float cloud(vec3 p) { return noise(p) * 0.55 + noise(p * 2.1 + 7.0) * 0.29 + noise(p * 4.3 + 13.0) * 0.16; }
`;
const COLORS = /* glsl */ `
  const vec3 DEEP = vec3(0.006, 0.003, 0.010); // 比太空還黑，所以會把後面的星星吃掉
  const vec3 RIM = vec3(0.085, 0.012, 0.028);  // 邊緣暗紅，一看就知道不是好東西
  const vec3 LIGHT = vec3(1.5, 0.72, 0.22);    // 被樹光推開時的顏色
`;

const see = { transparent: true, depthWrite: false, fog: false, toneMapped: true };

function wall([back, thick], n) {
  const g = new THREE.CylinderGeometry(1, 1, HIGH - LOW, 56, 14, true, -WIDE / 2, WIDE).translate(0, (HIGH + LOW) / 2, 0); // 弧的中間朝 +z，也就是船尾
  const material = new THREE.ShaderMaterial({
    ...see, side: THREE.DoubleSide,
    uniforms: { uTime: time, uGlow: glow, uFar: { value: 1 }, uBack: { value: back }, uThick: { value: thick }, uSeed: { value: n * 31.7 }, uLeft: left },
    vertexShader: /* glsl */ `
      uniform float uFar, uBack;
      varying vec3 vAt;
      varying float vSide;
      void main() {
        vec3 p = position;
        p.xz *= uFar + uBack;
        vAt = p;
        vSide = abs(uv.x * 2.0 - 1.0);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      ${NOISE}${COLORS}
      uniform float uTime, uGlow, uThick, uSeed, uLeft;
      varying vec3 vAt;
      varying float vSide;
      void main() {
        vec3 p = vAt * vec3(0.026, 0.036, 0.026) + uSeed;
        // 用一層雜訊推歪另一層，邊緣才會像煙一樣捲，看不出是一面牆
        vec3 bend = vec3(noise(p * 1.3 + vec3(0.0, -uTime * 0.03, 0.0)), noise(p * 1.3 + 19.0), noise(p * 1.3 + 41.0 + uTime * 0.02)) - 0.5;
        float roll = cloud(p * 1.6 + bend * 1.8 + vec3(0.0, -uTime * 0.03, 0.0));
        float up = 4.0 - vAt.y + (noise(p * 0.8 + bend) - 0.5) * 34.0;
        float edge = up * 0.045 + (roll - 0.5) * 2.6;
        float full = smoothstep(-0.25, 1.15, edge);
        float fade = (1.0 - smoothstep(0.45, 1.0, vSide + (roll - 0.5) * 0.3)) * smoothstep(${LOW.toFixed(1)}, ${(LOW * 0.3).toFixed(1)}, vAt.y + (roll - 0.5) * 30.0) * (1.0 - smoothstep(${(HIGH * 0.6).toFixed(1)}, ${HIGH.toFixed(1)}, vAt.y));
        float rim = full * (1.0 - full) * 4.0;
        float vein = smoothstep(0.58, 0.8, roll) * 0.6; // 霧裡面隱隱的紅光
        vec3 c = DEEP + RIM * (rim * 0.7 + vein) + LIGHT * uGlow * (rim * 0.5 + 0.04);
        gl_FragColor = vec4(c, full * fade * uThick * uLeft);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(g, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 10 - n * 2; // 遠的先畫
  return mesh;
}

// 被吞掉的殘骸：斷柱、拱門、船骨，只看得到輪廓
function wrecks(random) {
  const list = [], place = new THREE.Object3D();
  const piece = (at, turn, size) => {
    place.position.set(...at);
    place.rotation.set(...turn);
    place.scale.set(...size);
    place.updateMatrix();
    list.push(place.matrix.clone());
  };
  const spots = [];
  for (let i = 0; i < 9; i++) {
    const angle = (i / 8 - 0.5) * WIDE * 0.72 + (random() - 0.5) * 0.1, from = list.length, tilt = (random() - 0.5) * 0.9, s = 0.8 + random() * 0.9;
    if (i % 3 === 0) for (const x of [-7, -2.4, 2.4, 7]) piece([x * s, (random() * 5 - 2) * s, 0], [0, 0, (random() - 0.5) * 0.3], [1.5 * s, (13 + random() * 9) * s, 1.5 * s]); // 柱廊
    else if (i % 3 === 1) for (let j = 0; j < 9; j++) { // 斷掉的環
      const a = j * 0.52 + 0.3;
      piece([Math.cos(a) * 11 * s, Math.sin(a) * 11 * s, 0], [0, 0, a], [2.2 * s, 5.4 * s, 2 * s]);
    } else { // 船骨
      piece([0, -3 * s, 0], [0, 0, Math.PI / 2], [1.4 * s, 25 * s, 1.4 * s]);
      for (let j = -3; j <= 3; j++) piece([j * 3.4 * s, 1.5 * s, 0], [0, 0, j * 0.05], [0.7 * s, (9 - Math.abs(j) * 1.4) * s, 0.7 * s]);
    }
    spots.push({ angle, from, to: list.length, y: -14 + random() * 10, tilt, phase: random() * TAU });
  }
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial({ color: 0x1b0a14, fog: false }), list.length);
  mesh.frustumCulled = false;
  const whole = new THREE.Matrix4(), one = new THREE.Matrix4();
  mesh.userData.place = (far, t) => {
    for (const { angle, from, to, y, tilt, phase } of spots) {
      place.position.set(Math.sin(angle) * far, y + Math.sin(t * 0.17 + phase) * 1.6, Math.cos(angle) * far);
      place.rotation.set(0, angle, tilt + Math.sin(t * 0.09 + phase) * 0.08);
      place.scale.setScalar(1);
      place.updateMatrix();
      whole.copy(place.matrix);
      for (let i = from; i < to; i++) mesh.setMatrixAt(i, one.multiplyMatrices(whole, list[i]));
    }
    mesh.instanceMatrix.needsUpdate = true;
  };
  return mesh;
}

// 伸出來的霧：很多團永遠面向鏡頭的黑霧，沿著彎曲的線排開，越靠近尖端越細
function arms(random) {
  const g = new THREE.InstancedBufferGeometry(), quad = new THREE.PlaneGeometry(1, 1);
  g.index = quad.index;
  g.setAttribute("position", quad.attributes.position);
  const spots = new Float32Array(ARMS * PUFFS * 2 * 4), looks = new Float32Array(ARMS * PUFFS * 2 * 2);
  for (let i = 0; i < ARMS * PUFFS * 2; i++) looks.set([random() * 40, 0], i * 2);
  const spot = new THREE.InstancedBufferAttribute(spots, 4).setUsage(THREE.DynamicDrawUsage), look = new THREE.InstancedBufferAttribute(looks, 2).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute("aSpot", spot); // 位置和大小
  g.setAttribute("aLook", look); // 亂數和濃度
  g.instanceCount = ARMS * PUFFS * 2; // 前一半是暗紅的光，後一半是蓋在上面的黑煙
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    ...see, uniforms: { uTime: time },
    vertexShader: /* glsl */ `
      attribute vec4 aSpot;
      attribute vec2 aLook;
      varying vec2 vUv, vLook;
      varying float vDark;
      void main() {
        vUv = position.xy * 2.0;
        vLook = aLook;
        vDark = step(${(ARMS * PUFFS - 0.5).toFixed(1)}, float(gl_InstanceID));
        vec4 p = modelViewMatrix * vec4(aSpot.xyz, 1.0);
        p.xy += position.xy * aSpot.w;
        vLook.y *= smoothstep(0.6, 3.0, -p.z); // 貼到鏡頭前面時淡掉，不要整個畫面變黑
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: /* glsl */ `
      ${NOISE}${COLORS}
      uniform float uTime;
      varying vec2 vUv, vLook;
      varying float vDark;
      void main() {
        float r = length(vUv), roll = cloud(vec3(vUv * 1.3 + vLook.x, uTime * 0.25 + vLook.x));
        float full = smoothstep(1.0, 0.0, r + (roll - 0.5) * 1.3) * (1.0 - smoothstep(0.75, 1.0, r));
        gl_FragColor = vec4(mix(RIM * 1.1, DEEP, vDark), full * vLook.y * mix(0.3, 0.75, vDark));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 12;
  mesh.visible = false;
  const each = Array.from({ length: ARMS }, (_, i) => ({ side: (i / (ARMS - 1) - 0.5) * 1.7, phase: random() * TAU, high: (random() - 0.35) * 5, slow: 0.62 + random() * 0.38, size: 0.55 + random() * 0.75 }));
  return { mesh, spots, looks, spot, look, each };
}

const { clamp, lerp, smoothstep } = THREE.MathUtils;
const out = new THREE.Vector3(), side = new THREE.Vector3(), tip = new THREE.Vector3(), root = new THREE.Vector3(), bend = new THREE.Vector3(), p = new THREE.Vector3();

export function createMist() {
  const random = randomFrom(77), group = new THREE.Group(), follow = new THREE.Group();
  const walls = LAYERS.map(wall), wreck = wrecks(random), arm = arms(random);
  follow.add(wreck, ...walls);
  group.add(follow, arm.mesh); // group 留在原點，裡面直接用世界座標
  let gone = null; // 退開多少，0 到 1
  let far = null, heading = 0, pushed = Infinity, reach = 0, isle = 0; // isle：站在島上多久了，0 到 1，起跳和落地時霧才不會瞬間換位置

  function drawArms(home, player, t, floor) {
    arm.mesh.visible = reach > 0.004;
    if (!arm.mesh.visible) return;
    out.set(player.x - home.x, 0, player.z - home.z);
    if (out.lengthSq() < 0.01) out.set(Math.sin(heading), 0, Math.cos(heading));
    out.normalize();
    side.set(out.z, 0, -out.x);
    arm.each.forEach(({ side: s, phase, high, slow, size }, i) => {
      // 尖端停在人的外側，根部在更遠、更低的地方
      const gap = lerp(lerp(REACH_FAR, REACH_ISLE, isle), REACH_NEAR, reach * slow) + Math.sin(t * 0.7 + phase) * 0.5, turn = s * lerp(0.75, 1.25, reach);
      tip.copy(player).addScaledVector(out, Math.cos(turn) * gap).addScaledVector(side, Math.sin(turn) * gap);
      tip.y += 1.1 + high * 0.25 * (1 - reach) + Math.sin(t * 0.9 + phase) * 0.35;
      root.copy(player).addScaledVector(out, 84).addScaledVector(side, s * 40 + Math.sin(phase * 5) * 16);
      root.y += lerp(-30, 15, isle) + high * 3;
      bend.lerpVectors(root, tip, 0.6).addScaledVector(side, Math.sin(t * 0.33 + phase) * 13);
      bend.y += high * 3;
      for (let j = 0; j < PUFFS; j++) {
        const k = j / (PUFFS - 1), n = i * PUFFS + j, q = 1 - k;
        p.set(0, 0, 0).addScaledVector(root, q * q).addScaledVector(bend, 2 * q * k).addScaledVector(tip, k * k);
        const swing = Math.sin(k * 7 - t * 0.9 + phase) * 3.2 * q * (0.3 + k); // 像蛇一樣扭動
        p.addScaledVector(side, swing);
        p.y += Math.cos(k * 5 - t * 0.7 + phase) * 2 * q * (0.3 + k);
        const wide = size * lerp(lerp(0.7, 2, isle), 9, q ** 1.3) * (0.75 + 0.5 * Math.abs(Math.sin(j * 2.4 + phase))), thick = smoothstep(reach, 0, 0.12) * smoothstep(k, 0, 0.45), dark = n + ARMS * PUFFS;
        const ground = floor?.(p.x, p.z);
        if (typeof ground === "number") p.y += Math.max(0, ground + 0.3 + wide * 0.35 - p.y) * isle;
        arm.spots.set([p.x, p.y, p.z, wide * 1.55], n * 4);
        arm.spots.set([p.x, p.y, p.z, wide], dark * 4);
        arm.looks[n * 2 + 1] = arm.looks[dark * 2 + 1] = thick;
      }
    });
    arm.spot.needsUpdate = arm.look.needsUpdate = true;
  }

  return {
    group, away: false,
    push() { pushed = 0; },
    update(dt, { home, yaw = 0, radius = 15, player = home, danger = 0, floor = null }) {
      gone = gone === null ? Number(this.away) : clamp(gone + (this.away ? dt : -dt) / AWAY_TIME, 0, 1);
      group.visible = gone < 1;
      if (!group.visible) { reach = 0; return; }
      const t = (time.value += dt), ease = 1 - Math.exp(-dt * 0.5);
      pushed += dt;
      const shove = pushed < PUSH_TIME ? smoothstep(pushed, 0, 1.6) * (1 - smoothstep(pushed, 2.4, PUSH_TIME)) : 0;
      glow.value = pushed < PUSH_TIME ? smoothstep(pushed, 0, 0.7) * (1 - smoothstep(pushed, 1.2, 4.5)) : 0;
      const want = NEAR + radius * PER_RADIUS;
      far = far === null ? want : far + (want - far) * ease;
      heading += Math.atan2(Math.sin(yaw - heading), Math.cos(yaw - heading)) * ease; // 慢慢跟上，轉彎時才像在追
      follow.position.set(home.x, 0, home.z);
      follow.rotation.y = heading;
      const leave = smoothstep(gone, 0, 1), now = far + shove * PUSH_FAR + leave * AWAY_FAR;
      left.value = 1 - smoothstep(gone, 0.35, 1);
      for (const w of walls) w.material.uniforms.uFar.value = now;
      wreck.userData.place(now + 9, t); // 在第一層和第二層中間
      wreck.position.y = -170 * gone ** 2; // 殘骸沉下去
      const wish = this.away ? 0 : clamp(danger, 0, 1);
      reach += (wish - reach) * (1 - Math.exp(-dt * (wish > reach ? 1.6 : 3.5))); // 回到範圍裡，霧退得比來的快
      isle += (!!floor - isle) * (1 - Math.exp(-dt * 1.5));
      drawArms(home, player, t, floor);
    },
  };
}
