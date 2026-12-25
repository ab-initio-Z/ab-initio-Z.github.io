// 真空裡的星海：四面八方都是星星，抬頭是赤日黑洞。還有行動平面、塵埃，和平面下的星帶
import * as THREE from "three";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";
import { HOLE, HOLE_GLSL } from "../drift/blackhole.js";
import { BAND_GLSL, COMMON_GLSL } from "../drift/galaxy-paint.js";
import { TAU, randomFrom } from "../drift/models/kit.js";

export const SUN = new THREE.Vector3(0.2, 0.62, -0.78).normalize(); // 黑洞的方向，也是主光的方向
export const SPACE = new THREE.Color(0x02050c); // 遠方的東西淡進這個顏色，才不會突然冒出來
export const DARK = { value: 0 };               // 1 = 極暗區域
export const RAIN = { value: 0 }, CLEAR = { value: 0 }; // 光雨有多大、雨後放晴有多亮，由 weather.js 填
const time = { value: 0 };
export const setTime = (t) => (time.value = t);

const LANE = new THREE.Vector3(0.46, -0.56, -0.54).normalize(); // 橫過天空那條星河，和這個方向垂直
const lane = (v) => Math.exp(-(v.dot(LANE) ** 2) * 16);

/* ---------- 星雲：開場時畫一次，記在六面的貼圖裡 ---------- */

const NEBULA = /* glsl */ `
  varying vec3 vDir;
  float hash(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
  float noise(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
               mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  }
  float fbm(vec3 p) {
    float v = 0.0, a = 0.5;
    for (int i = 0; i < 7; i++) { v += a * noise(p); p = p * 2.03 + vec3(17.1, 9.2, 5.7); a *= 0.5; }
    return v;
  }
  void main() {
    vec3 d = normalize(vDir);
    vec3 bend = vec3(fbm(d * 2.2 + 3.0), fbm(d * 2.2 + 13.0), fbm(d * 2.2 + 23.0)) - 0.5;
    float off = dot(d, vec3(${LANE.toArray().map((n) => n.toFixed(5)).join(", ")})) + 0.22 * bend.x;
    float wide = exp(-off * off * 11.0), core = exp(-off * off * 60.0);
    float cloud = fbm(d * 3.4 + bend * 1.8), fine = fbm(d * 10.0 + bend * 3.0);
    vec3 col = mix(vec3(0.0010, 0.0022, 0.0068), vec3(0.0016, 0.0058, 0.0170), fbm(d * 1.3 + 9.0));
    col += vec3(0.010, 0.026, 0.070) * wide * smoothstep(0.32, 0.78, cloud) * (0.5 + fine);
    col += vec3(0.105, 0.110, 0.140) * core * smoothstep(0.36, 0.80, cloud * 0.6 + fine * 0.45);
    float dust = smoothstep(0.44, 0.66, fbm(d * 5.5 + bend * 3.2 + 20.0)) * exp(-off * off * 34.0);
    col *= 1.0 - 0.90 * dust;
    col += vec3(0.034, 0.012, 0.062) * pow(smoothstep(0.50, 0.80, fbm(d * 1.8 + bend * 1.4 + 40.0)), 1.6) * (0.4 + fine); // 淡淡的紫
    col += vec3(0.052, 0.010, 0.018) * pow(smoothstep(0.54, 0.82, fbm(d * 2.3 + bend * 1.6 + 70.0)), 1.8) * (0.4 + fine); // 和一點紅
    gl_FragColor = vec4(col, 1.0);
  }
`;

const BACK = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = position;
    gl_Position = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.0);
    gl_Position.z = gl_Position.w * 0.99999; // 永遠在最遠處
  }
`;

// 銀河帶的圖樣沿用舊版的畫法，畫一次成貼圖
function paintBand(renderer, rough) {
  const target = new THREE.WebGLRenderTarget(rough ? 2048 : 4096, rough ? 256 : 512, {
    type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: true, wrapS: THREE.RepeatWrapping,
    minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: rough ? 2 : 8,
  });
  const quad = new FullScreenQuad(new THREE.ShaderMaterial({
    vertexShader: "varying vec2 vUv;\nvoid main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: `varying vec2 vUv;\n${COMMON_GLSL}\n${BAND_GLSL}\nvoid main() { gl_FragColor = vec4(max(paintBand(vec2(vUv.x, vUv.y * 2.0 - 1.0)), vec3(0.0)), 1.0); }`,
    depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending,
  }));
  renderer.setRenderTarget(target);
  quad.render(renderer);
  renderer.setRenderTarget(null);
  quad.material.dispose();
  quad.dispose();
  return target.texture;
}

// 星星的顏色：藍白為主，混著紫色和紅色
function starTint(random, out) {
  const c = random();
  if (c < 0.62) return out.setRGB(0.62 + 0.38 * random(), 0.78 + 0.18 * random(), 1);
  if (c < 0.76) return out.setRGB(1, 0.86, 0.68);
  if (c < 0.90) return out.setRGB(0.62, 0.40, 1);
  return out.setRGB(1, 0.32, 0.38);
}

export const scaleOf = { value: 1 }; // 畫面高 760 時是 1，高解析度時星星才不會變小
export const setSkyScale = (pixels) => (scaleOf.value = pixels / 760);

// rough：畫粗一點，準備得比較快。給不需要細節的預覽頁用
export function createSky(renderer, rough = false) {
  const sphere = new THREE.SphereGeometry(1, 48, 32);
  const cube = new THREE.WebGLCubeRenderTarget(rough ? 512 : 1024, { type: THREE.HalfFloatType });
  const paint = new THREE.Mesh(sphere, new THREE.ShaderMaterial({ vertexShader: BACK, fragmentShader: NEBULA, side: THREE.BackSide, depthWrite: false, toneMapped: false }));
  paint.frustumCulled = false;
  new THREE.CubeCamera(0.1, 10, cube).update(renderer, new THREE.Scene().add(paint));
  paint.material.dispose();

  const dome = new THREE.Mesh(sphere, new THREE.ShaderMaterial({
    uniforms: { uSky: { value: cube.texture }, uHole: HOLE, uSun: { value: SUN }, uDark: DARK, uRain: RAIN, uClear: CLEAR },
    vertexShader: BACK,
    fragmentShader: /* glsl */ `
      uniform samplerCube uSky;
      uniform vec3 uSun;
      uniform float uDark, uRain, uClear;
      varying vec3 vDir;
      ${HOLE_GLSL}
      // 很遠的星系，小小一抹光
      float far(vec3 d, vec3 at, vec2 size, float tilt) {
        if (dot(d, at) < 0.9) return 0.0;
        vec3 side = normalize(cross(at, vec3(0, 1, 0)));
        vec2 q = vec2(dot(d, side), dot(d, cross(side, at)));
        q = mat2(cos(tilt), sin(tilt), -sin(tilt), cos(tilt)) * q / size;
        return 0.12 * exp(-dot(q, q)) + 0.8 * exp(-length(q) * 7.0);
      }
      void main() {
        vec3 d = normalize(vDir);
        vec3 col = textureCube(uSky, d).rgb;
        col += far(d, normalize(vec3(-0.80, 0.30, -0.42)), vec2(0.050, 0.016), 0.5) * vec3(0.42, 0.46, 0.85);
        col += far(d, normalize(vec3(0.75, -0.22, 0.60)), vec2(0.036, 0.013), -0.7) * vec3(0.75, 0.40, 0.45);
        col += far(d, normalize(vec3(-0.35, -0.55, -0.70)), vec2(0.060, 0.030), 1.1) * vec3(0.50, 0.55, 0.80);
        // 光雨：整片天空泛青綠，幾道垂下來的光幕慢慢變淡。放晴：星雲更亮，地平線一圈暖金
        if (uRain + uClear > 0.0) {
          float turn = atan(d.x, d.z), low = exp(-abs(d.y - 0.10) * 2.6);
          float veil = 0.55 + 0.25 * sin(turn * 3.0 + 1.3) + 0.20 * sin(turn * 7.0 + d.y * 2.0);
          col += uRain * vec3(0.006, 0.036, 0.036) * (0.35 + low * veil);
          float edge = exp(-abs(d.y - 0.02) * 7.0); // 貼著地平線的金光，往上轉成淡玫瑰色，再上去就是乾淨的星空
          col = col * (1.0 + 1.3 * uClear) + uClear * (vec3(0.30, 0.135, 0.030) * edge * (0.8 + 0.3 * veil) + vec3(0.040, 0.012, 0.026) * low);
        }
        col *= 1.0 - 0.94 * uDark;
        vec4 hole = holeAt(d, uSun);
        col = col * (1.0 - hole.a) + hole.rgb * mix(0.95, 0.42, uDark); // 極暗區域裡，抬頭還看得到赤日
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    side: THREE.BackSide, depthWrite: false,
  }));

  const random = randomFrom(20261225), v = new THREE.Vector3(), tint = new THREE.Color();
  const many = rough ? 9000 : 17000, at = [], colors = [], looks = [];
  while (at.length < many * 3) {
    v.set(random() * 2 - 1, random() * 2 - 1, random() * 2 - 1);
    if (v.lengthSq() > 1 || v.lengthSq() < 0.01) continue;
    v.normalize();
    if (random() > 0.26 + 0.74 * lane(v)) continue; // 星河附近比較密
    at.push(...v.toArray());
    const bright = random() ** 100; // 大多很暗，少數很亮
    starTint(random, tint).multiplyScalar(0.10 + 0.75 * random() ** 3 + 2.4 * bright);
    colors.push(tint.r, tint.g, tint.b);
    looks.push(1.3 + random() * 0.8 + bright * 9, random() * 100);
  }
  const stars = new THREE.Points(new THREE.BufferGeometry()
    .setAttribute("position", new THREE.Float32BufferAttribute(at, 3))
    .setAttribute("color", new THREE.Float32BufferAttribute(colors, 3))
    .setAttribute("aLook", new THREE.Float32BufferAttribute(looks, 2)), new THREE.ShaderMaterial({
    uniforms: { uHole: HOLE, uSun: { value: SUN }, uDark: DARK, uRain: RAIN, uClear: CLEAR, uTime: time, uScale: scaleOf },
    vertexShader: /* glsl */ `
      attribute vec3 color;
      attribute vec2 aLook;
      uniform vec3 uSun;
      uniform float uDark, uRain, uClear, uTime, uScale;
      varying vec3 vColor;
      varying float vBig;
      ${HOLE_GLSL}
      void main() {
        float twinkle = 0.86 + 0.14 * sin(uTime * (0.4 + fract(aLook.y) * 1.1) + aLook.y * 9.0);
        vColor = color * twinkle * (1.0 - holeAt(position, uSun).a) * (1.0 - 0.97 * uDark) * (1.0 - 0.3 * uRain) * (1.0 + 0.9 * uClear);
        vBig = smoothstep(4.0, 9.0, aLook.x);
        gl_PointSize = aLook.x * uScale * (1.0 + vBig * 1.6);
        gl_Position = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.0);
        gl_Position.z = gl_Position.w * 0.9999;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      varying float vBig;
      void main() {
        float d = length(gl_PointCoord * 2.0 - 1.0);
        float small = smoothstep(1.0, 0.1, d);
        float big = smoothstep(0.30, 0.08, d) * 1.5 + 0.28 * exp(-d * 5.0) * smoothstep(1.0, 0.6, d);
        gl_FragColor = vec4(mix(vColor, vec3(dot(vColor, vec3(0.4))), vBig * smoothstep(0.28, 0.05, d) * 0.6) * mix(small, big, vBig), 1.0);
      }
    `,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));

  const group = new THREE.Group().add(dome, stars);
  dome.renderOrder = -2;
  stars.renderOrder = -1;
  dome.frustumCulled = stars.frustumCulled = false;
  return { group, band: paintBand(renderer, rough) };
}

/* ---------- 行動平面與塵埃 ---------- */

// 看不見的平面：平常只有從漂浮物往外擴散的淡淡光紋。人往下掉時會變亮，抬頭看得出平面在哪裡
export function createPlane() {
  const uniforms = { uTime: time, uAway: { value: 0 }, uPierce: { value: new THREE.Vector4(0, 0, 0, 0) }, uHome: { value: new THREE.Vector2() } };
  const plane = new THREE.Mesh(new THREE.CircleGeometry(130, 72).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      varying vec3 vAt;
      void main() {
        vec4 at = modelMatrix * vec4(position, 1.0);
        vAt = at.xyz;
        gl_Position = projectionMatrix * viewMatrix * at;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime, uAway;
      uniform vec4 uPierce; // 人穿過平面的位置（xz）、過了幾秒、有沒有
      uniform vec2 uHome;
      varying vec3 vAt;
      float line(float v) { float w = fwidth(v); return smoothstep(w * 1.6, 0.0, abs(fract(v - 0.5) - 0.5)) * (1.0 - smoothstep(0.15, 0.6, w)); }
      void main() {
        vec2 from = vAt.xz - uHome;
        float r = length(from);
        float wave = pow(0.5 + 0.5 * sin(r * 0.62 - uTime * 0.9), 40.0) * exp(-r * 0.055);
        // 三個方向的線交成三角格，只有往下掉時才看得到
        float grid = max(line(vAt.x / 7.0), max(line((vAt.x * 0.5 + vAt.z * 0.866) / 7.0), line((vAt.x * -0.5 + vAt.z * 0.866) / 7.0)));
        float light = wave * mix(0.045, 0.30, uAway) + grid * uAway * 0.32 * exp(-r * 0.026) + uAway * 0.030 * exp(-r * 0.02);
        float d = length(vAt.xz - uPierce.xy), age = uPierce.z;
        light += uPierce.w * exp(-age * 0.9) * smoothstep(1.4, 0.0, abs(d - age * 7.0)) * 0.9;
        float face = abs(normalize(cameraPosition - vAt).y);
        light *= smoothstep(0.02, 0.22, face) * smoothstep(130.0, 70.0, r);
        gl_FragColor = vec4(vec3(0.34, 0.66, 1.0) * light, 1.0);
      }
    `,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  }));
  plane.frustumCulled = false;
  plane.renderOrder = 2;
  return { mesh: plane, uniforms };
}

// 太空裡的細塵。有了它才感覺得到在動，其中一部分停在行動平面上
export function createDust() {
  const random = randomFrom(5), N = 2600, at = new Float32Array(N * 3), look = new Float32Array(N * 2);
  for (let i = 0; i < N; i++) {
    at.set([random(), random(), random()], i * 3);
    look.set([random() < 0.34 ? 1 : 0, random()], i * 2);
  }
  const dust = new THREE.Points(new THREE.BufferGeometry()
    .setAttribute("position", new THREE.BufferAttribute(at, 3)).setAttribute("aLook", new THREE.BufferAttribute(look, 2)), new THREE.ShaderMaterial({
    uniforms: { uTime: time, uScale: scaleOf, uDark: DARK },
    vertexShader: /* glsl */ `
      attribute vec2 aLook;
      uniform float uTime, uScale, uDark;
      varying vec3 vColor;
      const vec3 ROOM = vec3(150.0, 90.0, 150.0);
      void main() {
        // 永遠圍著鏡頭：離開一邊的，從另一邊回來
        vec3 p = position * ROOM + vec3(sin(uTime * 0.13 + aLook.y * 40.0), sin(uTime * 0.17 + aLook.y * 70.0), 0.0) * 0.8;
        p = mod(p - cameraPosition, ROOM) - ROOM * 0.5 + cameraPosition;
        if (aLook.x > 0.5) p.y = 0.12 * sin(uTime * 0.4 + aLook.y * 90.0); // 停在行動平面上
        vec4 seen = viewMatrix * vec4(p, 1.0);
        float d = length(seen.xyz);
        float fade = smoothstep(75.0, 30.0, d) * smoothstep(1.0, 5.0, d);
        vColor = mix(vec3(0.50, 0.66, 1.0), vec3(1.0, 0.84, 0.62), step(0.8, aLook.y)) * fade * (0.20 + 0.5 * aLook.y * aLook.y) * (1.0 - 0.5 * uDark);
        gl_PointSize = clamp(uScale * (30.0 + 40.0 * aLook.y) / max(d, 0.5), 1.4 * uScale, 7.0 * uScale);
        gl_Position = projectionMatrix * seen;
      }
    `,
    fragmentShader: `varying vec3 vColor;\nvoid main() { gl_FragColor = vec4(vColor * smoothstep(1.0, 0.0, length(gl_PointCoord * 2.0 - 1.0)), 1.0); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  dust.frustumCulled = false;
  dust.renderOrder = 3;
  return dust;
}

/* ---------- 星帶：行動平面下面，一長條密集的星星 ---------- */

const LONG = 1100, WIDE = 210;
const bend = (u) => 34 * Math.sin(u * 5.2) + 12 * Math.sin(u * 13); // u 從 -0.5 到 0.5

export function createRiver(band, seed) {
  const random = randomFrom(seed), group = new THREE.Group();
  // 雲氣：三層疊在不同深度，漂過去時會錯開，看起來才有厚度
  for (const [y, wide, light, shift] of [[-46, 1, 0.75, 0], [-64, 1.25, 0.55, 0.31], [-92, 1.6, 0.42, 0.63]]) {
    const g = new THREE.PlaneGeometry(1, 1, 8, 90), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getY(i), v = p.getX(i);
      p.setXYZ(i, v * WIDE * wide + bend(u), y + 9 * Math.sin(u * 9 + shift * 9) - 26 * v * v, -u * LONG);
    }
    const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { uBand: { value: band }, uLight: { value: light }, uShift: { value: shift + random() } },
      vertexShader: "varying vec2 vUv;\nvarying float vFar;\nvoid main() { vUv = uv; vec4 p = modelViewMatrix * vec4(position, 1.0); vFar = length(p.xyz); gl_Position = projectionMatrix * p; }",
      fragmentShader: /* glsl */ `
        uniform sampler2D uBand;
        uniform float uLight, uShift;
        varying vec2 vUv;
        varying float vFar;
        void main() {
          vec3 col = texture2D(uBand, vec2(vUv.y * 1.35 + uShift, vUv.x)).rgb;
          float ends = smoothstep(0.0, 0.22, vUv.y) * smoothstep(1.0, 0.78, vUv.y), sides = smoothstep(0.0, 0.2, vUv.x) * smoothstep(1.0, 0.8, vUv.x);
          gl_FragColor = vec4(col * uLight * ends * sides * smoothstep(900.0, 260.0, vFar), 1.0);
        }
      `,
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    }));
    mesh.renderOrder = 0;
    group.add(mesh);
  }
  // 星星：中間最密，少數浮到平面附近，伸手就碰得到的感覺
  const N = 24000, at = new Float32Array(N * 3), colors = new Float32Array(N * 3), looks = new Float32Array(N * 2), tint = new THREE.Color();
  const bell = () => (random() + random() + random() - 1.5) / 1.5;
  for (let i = 0; i < N; i++) {
    const u = random() - 0.5, v = bell(), up = random() < 0.05;
    at.set([bend(u) + v * WIDE * 0.62, up ? -6 - random() * 24 : -52 + bell() * 40, -u * LONG], i * 3);
    const bright = random() ** 7, ends = Math.min(1, (0.5 - Math.abs(u)) * 6);
    starTint(random, tint).multiplyScalar((0.35 + 0.5 * random() + 2.2 * bright) * ends).toArray(colors, i * 3);
    looks.set([0.16 + 0.22 * random() + 0.75 * bright, random() * 100], i * 2);
  }
  const stars = new THREE.Points(new THREE.BufferGeometry()
    .setAttribute("position", new THREE.BufferAttribute(at, 3)).setAttribute("color", new THREE.BufferAttribute(colors, 3)).setAttribute("aLook", new THREE.BufferAttribute(looks, 2)),
  new THREE.ShaderMaterial({
    uniforms: { uTime: time, uScale: scaleOf },
    vertexShader: /* glsl */ `
      attribute vec3 color;
      attribute vec2 aLook;
      uniform float uTime, uScale;
      varying vec3 vColor;
      void main() {
        vec4 p = modelViewMatrix * vec4(position + vec3(0.0, sin(uTime * 0.3 + aLook.y) * 0.6, 0.0), 1.0);
        float d = length(p.xyz), size = uScale * 760.0 * aLook.x / d;
        // 遠到比一個點還小時，用變暗代替變小，才不會閃
        vColor = color * (0.82 + 0.18 * sin(uTime * 0.6 + aLook.y * 7.0)) * min(size / (1.7 * uScale), 1.0) * smoothstep(760.0, 300.0, d);
        gl_PointSize = clamp(size, 1.7 * uScale, 22.0 * uScale);
        gl_Position = projectionMatrix * p;
      }
    `,
    fragmentShader: `varying vec3 vColor;\nvoid main() { float d = length(gl_PointCoord * 2.0 - 1.0); gl_FragColor = vec4(vColor * (smoothstep(0.55, 0.1, d) + 0.35 * smoothstep(1.0, 0.0, d)), 1.0); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  stars.renderOrder = 1;
  group.add(stars);
  group.rotation.y = 0.2; // 斜斜地從底下穿過
  return { group, update() {} };
}
export { TAU };
