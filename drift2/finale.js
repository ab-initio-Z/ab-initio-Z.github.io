// 找齊十個符文之後的演出：符文繞著樹越轉越快，一顆顆升到樹頂，連成一圈光環，再把光往外推開
//   const finale = createFinale();       原點是主樹的根部（home.js 的 TREE），把 group 放在那裡
//   finale.play();                       從頭播一次，LONG 秒
//   finale.set(true);                    直接變成播完的樣子（讀存檔、跳過）；set(false) 收掉
//   finale.update(dt, t);                每一格呼叫。t 和 garden.update 的 t 相同，符文才會從原本的位置出發
//   finale.on                            正在播或已經播完。這時 garden.js 樹幹旁的十個符文要藏起來，由這裡接手
//   finale.playing、finale.opened        還在播；光已經推開（這時黑霧可以退了：mist.away = finale.opened）
import * as THREE from "three";
import { Build, TAU, randomFrom } from "../drift/models/kit.js";
import { glyph } from "./home.js";

export const LONG = 12; // 整段幾秒
const COUNT = 10, RISE = 1.6, STEP = 0.34, FLY = 2.7; // 第一顆幾秒後開始升、每顆隔多久、飛多久
const CLOSE = RISE + STEP * (COUNT - 1) + FLY;        // 全部就位，光環開始連起來
const OPEN = CLOSE + 1.4, WAVE = 3.4;                 // 光推開的時間、擴散多久
const START = { r: 1.7, y: 2.35, spin: 0.16 };        // 和 garden.js 樹幹旁的符文相同
const HALO = { r: 2.9, y: 6.0, tilt: 0.24, spin: 0.11 }, FAR = 95; // 樹冠最高 5.3 公尺、最寬 3.3 公尺；光最遠推到哪裡

const { clamp, lerp, smoothstep } = THREE.MathUtils;
const RUNE = new THREE.Color(0x7ff0ff), GOLD = new THREE.Color(0xffc56a);
const light = (extra) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false, ...extra });

export function createFinale() {
  const group = new THREE.Group(), halo = new THREE.Group(), random = randomFrom(10);
  group.visible = false;

  // 十顆符文石，飛的時候是小菱形，就位後中間浮出刻紋
  const stones = Array.from({ length: COUNT }, (_, i) => {
    const node = new THREE.Group(), gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.15).scale(0.6, 1.3, 0.6), new THREE.MeshBasicMaterial());
    const b = new Build();
    glyph(b, random, new THREE.Matrix4(), 0.62, 0x7ff4ff, 0.03);
    const sign = b.group().children[0];
    sign.material = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    node.add(gem, sign);
    group.add(node);
    return { node, gem, sign, at: new THREE.Vector3() };
  });

  // 每顆後面拖一條光
  const TAIL = 22, tails = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.05), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), COUNT * TAIL);
  tails.frustumCulled = false;
  group.add(tails);

  // 光環：兩圈細環，從十顆符文的位置同時往兩邊連起來
  const ring = (r, thick, power) => {
    const mesh = new THREE.Mesh(new THREE.TorusGeometry(r, thick, 6, 160).rotateX(Math.PI / 2), light({
      uniforms: { uFull: { value: 0 }, uGlow: { value: power }, uTime: { value: 0 }, uColor: { value: GOLD } },
      vertexShader: "varying vec3 vAt; void main() { vAt = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `varying vec3 vAt; uniform float uFull, uGlow, uTime; uniform vec3 uColor;
        void main() {
          float a = atan(vAt.z, vAt.x) / ${TAU.toFixed(6)} * ${COUNT}.0, near = abs(fract(a + 0.5) - 0.5) * 2.0; // 0 在符文上，1 在兩顆中間
          float full = smoothstep(near - 0.02, near + 0.02, uFull * 1.05);
          float run = 0.82 + 0.18 * sin(a * 1.2566 - uTime * 1.4);
          gl_FragColor = vec4(uColor * uGlow * run, full);
        }`,
    }));
    halo.add(mesh);
    return mesh.material.uniforms;
  };
  const rings = [ring(HALO.r, 0.022, 1.7), ring(HALO.r * 0.86, 0.009, 1.0)];
  // 環內外一圈很淡的光暈，遠看像樹戴著一圈光
  const veil = new THREE.Mesh(new THREE.RingGeometry(HALO.r * 0.55, HALO.r * 1.5, 96, 1).rotateX(-Math.PI / 2), light({
    uniforms: { uFull: { value: 0 } },
    vertexShader: "varying float vR; void main() { vR = length(position.xz); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `varying float vR; uniform float uFull; void main() { float d = abs(vR / ${HALO.r.toFixed(3)} - 1.0); float k = pow(max(1.0 - d / 0.45, 0.0), 3.0); gl_FragColor = vec4(vec3(1.0, 0.68, 0.3) * k * 0.3 * uFull, 1.0); }`,
  }));
  halo.add(veil);
  halo.position.y = HALO.y;
  halo.rotation.z = HALO.tilt;
  group.add(halo);

  // 推開的光：貼著行動平面的一圈波，加上一層往外脹的薄殼
  const wave = new THREE.Mesh(new THREE.RingGeometry(0.02, 1, 128, 1).rotateX(-Math.PI / 2), light({
    uniforms: { uK: { value: 0 } },
    vertexShader: "varying float vR; void main() { vR = length(position.xz); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: "varying float vR; uniform float uK; void main() { float edge = smoothstep(0.55, 0.97, vR) * (1.0 - smoothstep(0.97, 1.0, vR)); gl_FragColor = vec4(vec3(1.0, 0.7, 0.32) * edge * uK * 0.42, 1.0); }",
  }));
  const shell = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 48), light({
    side: THREE.BackSide,
    uniforms: { uK: { value: 0 } },
    vertexShader: "varying vec3 vN, vEye; void main() { vec4 p = modelMatrix * vec4(position, 1.0); vN = normalize(mat3(modelMatrix) * position); vEye = normalize(cameraPosition - p.xyz); gl_Position = projectionMatrix * viewMatrix * p; }",
    fragmentShader: "varying vec3 vN, vEye; uniform float uK; void main() { float rim = pow(1.0 - abs(dot(normalize(vN), normalize(vEye))), 3.0); gl_FragColor = vec4(vec3(1.0, 0.66, 0.3) * rim * uK * 0.55, 1.0); }",
  }));
  wave.position.y = -0.3;
  shell.position.y = 2.6;
  wave.frustumCulled = shell.frustumCulled = false;
  group.add(wave, shell);

  let state = "off", clock = 0, base = 0, last = 0;
  const up = new THREE.Vector3(), spot = new THREE.Object3D(), tint = new THREE.Color(), tilted = new THREE.Euler(0, 0, HALO.tilt);
  const seat = (i, t, out) => { const a = t * HALO.spin + i / COUNT * TAU; return out.set(Math.cos(a) * HALO.r, 0, Math.sin(a) * HALO.r).applyEuler(tilted).setY(out.y + HALO.y); };

  // 第 i 顆在演出第 c 秒的位置：先繞著樹幹加速，再往外繞過樹冠升上去，最後落在環上的位子
  function track(i, c, t, out) {
    const leave = RISE + i * STEP, k = clamp((c - leave) / FLY, 0, 1), e = k * k * (3 - 2 * k), slot = i / COUNT * TAU;
    if (k >= 1) return seat(i, t, out);
    const fast = 0.55 * Math.min(c, leave) ** 2 * 0.5; // 還沒升起時越轉越快
    const from = base + slot + START.spin * c + fast, end = t * HALO.spin + slot;
    const turns = Math.ceil((from - end) / TAU) * TAU + TAU, a = lerp(from, end + turns, e);
    const wide = lerp(START.r, HALO.r, e) + Math.sin(k * Math.PI) * 2.1; // 樹冠寬 3.3 公尺，要從外面繞
    out.set(Math.cos(a) * wide, lerp(START.y + Math.sin(t * 0.8 + i * 1.7) * 0.09 * (1 - e), HALO.y, e ** 1.35), Math.sin(a) * wide);
    seat(i, t, up);
    return out.lerp(up, smoothstep(k, 0.8, 1));
  }

  return {
    group,
    get on() { return state !== "off"; },
    get playing() { return state === "playing"; },
    get opened() { return state === "done" || (state === "playing" && clock >= OPEN); },
    play() { state = "playing"; clock = 0; base = last * START.spin; group.visible = true; },
    set(on) { state = on ? "done" : "off"; clock = on ? LONG : 0; group.visible = !!on; },
    update(dt, t) {
      last = t;
      if (state === "off") return;
      if (state === "playing" && (clock += dt) >= LONG) { clock = LONG; state = "done"; }
      const c = clock, joined = smoothstep(c, CLOSE - 0.2, OPEN), flash = c < OPEN ? 0 : Math.exp(-(c - OPEN) * 1.5) * (state === "done" ? 0 : 1);
      halo.rotation.y = 0;
      for (const [n, u] of rings.entries()) {
        u.uFull.value = n ? smoothstep(c, CLOSE + 0.5, OPEN + 0.6) : joined;
        u.uGlow.value = (n ? 1 : 1.7) * (1 + flash * 1.6);
        u.uTime.value = t;
      }
      halo.children[0].rotation.y = halo.children[1].rotation.y = -t * HALO.spin; // 接起來的地方跟著符文走
      veil.material.uniforms.uFull.value = joined * (1 + flash * 2) * (0.92 + 0.08 * Math.sin(t * 0.7));

      stones.forEach((s, i) => {
        track(i, c, t, s.at);
        const seated = smoothstep(c, RISE + i * STEP + FLY - 0.4, RISE + i * STEP + FLY + 0.5);
        s.node.position.copy(s.at);
        s.node.rotation.y = -Math.atan2(s.at.z, s.at.x) + Math.PI / 2;
        s.gem.scale.setScalar((1 + 0.25 * seated) * (1 + 0.5 * flash));
        s.gem.material.color.copy(RUNE).lerp(GOLD, joined * 0.35).multiplyScalar(1.15 + flash * 1.2);
        s.sign.material.color.setScalar(seated * (0.5 + 0.1 * Math.sin(t * 1.3 + i)) * (1 + flash));
        s.sign.visible = seated > 0.01;
        s.sign.position.y = 0.55 * seated;
        for (let j = 0; j < TAIL; j++) {
          const back = c - (j + 1) * 0.035, flying = back > RISE + i * STEP * 0.6 - 0.8 && back < RISE + i * STEP + FLY && state === "playing", fade = 1 - j / TAIL;
          if (flying) track(i, Math.max(back, 0), t - (j + 1) * 0.035, spot.position);
          spot.scale.setScalar(flying ? fade : 0.0001);
          spot.updateMatrix();
          tails.setMatrixAt(i * TAIL + j, spot.matrix);
          tails.setColorAt(i * TAIL + j, tint.copy(RUNE).multiplyScalar(fade * 0.8));
        }
      });
      tails.visible = state === "playing" && c < CLOSE + 1;
      tails.instanceMatrix.needsUpdate = tails.instanceColor.needsUpdate = true;

      const w = clamp((c - OPEN) / WAVE, 0, 1), far = 1 + (1 - (1 - w) ** 2.2) * FAR;
      wave.visible = shell.visible = state === "playing" && w > 0 && w < 1;
      wave.scale.setScalar(far);
      shell.scale.setScalar(far * 0.8);
      wave.material.uniforms.uK.value = shell.material.uniforms.uK.value = smoothstep(w, 0, 0.05) * (1 - w) ** 1.3;
    },
  };
}
