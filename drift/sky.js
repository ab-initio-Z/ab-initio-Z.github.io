// 天空、赤日黑洞、水面，以及水面下的銀河
import * as THREE from "three";
import { Reflector } from "three/addons/objects/Reflector.js";

export const FOG = new THREE.Color(0x0a2438);
export const SUN = new THREE.Vector3(0.25, 0.68, -0.8).normalize(); // 黑洞的方向，也是主光的方向
export const SUN_COLOR = new THREE.Color(0xffcfa0).multiplyScalar(3);

export const DIM = { value: 1 }; // 天光的亮度，進入極暗區域時接近 0。值由 zones.js 決定

// 即時畫面和光線追蹤共用
export const COMMON = /* glsl */ `
  uniform float uTime;
  uniform vec3 uFog;
  uniform float uDim;
  const vec3 SEA = vec3(0.003, 0.045, 0.100);   // 海水本身的深藍
  const vec3 DEEP = vec3(0.002, 0.016, 0.044); // 水中的遠方，kit.js 也有一份

  float hash(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * 0.1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x),
               mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  float fbm(vec2 p) {
    float v = 0.0, a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3;
      a *= 0.5;
    }
    return v;
  }
  // 水面的傾斜程度：幾道方向不同的波疊在一起
  vec2 ripple(vec2 p) {
    vec2 s = vec2(0.0);
    p += 2.2 * vec2(noise(p * 0.13 + uTime * 0.03), noise(p * 0.13 + 40.0)); // 打亂，才不會看出規則的格紋
    float k = 0.26, a = 0.4, tall = 1.0; // 寬而慢的波最高，細的波很淺，看起來才平靜
    for (int i = 0; i < 6; i++) {
      vec2 d = vec2(cos(a), sin(a));
      s += tall * d * cos(dot(d, p) * k + uTime * sqrt(k) * 0.75 + float(i) * 1.7);
      k *= 1.63;
      a += 2.4;
      tall *= 0.86;
    }
    return s * 0.024;
  }
  // 更細的小波紋，讓高光碎成一片閃光
  vec2 slopeOf(vec2 p) { // 雜訊的傾斜程度
    vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f), d = 6.0 * f * (1.0 - f);
    float a = hash(i), b = hash(i + vec2(1, 0)), c = hash(i + vec2(0, 1)), e = hash(i + vec2(1, 1));
    return d * vec2(mix(b - a, e - c, u.y), mix(c - a, e - b, u.x));
  }
  vec2 glint(vec2 p) {
    vec2 s = slopeOf(p * 1.1 + uTime * vec2(0.16, 0.09));
    s += slopeOf(mat2(0.8, 0.6, -0.6, 0.8) * p * 2.4 - uTime * vec2(0.13, 0.24)) * 0.7;
    s += slopeOf(mat2(0.3, 0.95, -0.95, 0.3) * p * 5.3 + uTime * vec2(0.30, -0.22)) * 0.35;
    return s * 0.085;
  }
  // 水面高光（GGX）：n 水面法線、v 往眼睛、l 往光源、a 粗糙度
  const vec3 GLOW = vec3(0.62, 0.36, 0.20); // 赤日的反光偏橘
  float waterSpecular(vec3 n, vec3 v, vec3 l, float a) {
    vec3 h = normalize(v + l);
    float nh = max(dot(n, h), 0.0), nl = max(dot(n, l), 0.0), nv = max(dot(n, v), 0.05);
    float d = nh * nh * (a * a - 1.0) + 1.0;
    float fresnel = 0.02 + 0.98 * pow(1.0 - max(dot(v, h), 0.0), 5.0);
    return a * a / (3.14159 * d * d) * fresnel * nl / (4.0 * max(nl * nv, 0.02));
  }
`;

// 天空與水下銀河。用之前要先定義 EYE（鏡頭位置）
export const SKY = /* glsl */ `
  uniform vec3 uSun;

  // 星星的顏色：藍白為主，混著紫色和紅色
  vec3 starTint(float c) {
    if (c < 0.42) return mix(vec3(0.60, 0.76, 1.0), vec3(0.95, 0.96, 1.0), c / 0.42);
    if (c < 0.74) return mix(vec3(0.46, 0.20, 1.0), vec3(0.85, 0.30, 1.0), (c - 0.42) / 0.32);
    return mix(vec3(1.0, 0.10, 0.16), vec3(1.0, 0.28, 0.42), (c - 0.74) / 0.26);
  }

  // 少數比較大的星，外圍有一圈光
  vec3 bigStars(vec3 rd) {
    vec3 p = rd * 17.0, id = floor(p);
    float h = hash(id.xy + id.z * 31.7 + 6.0);
    if (h > 0.10) return vec3(0.0);
    vec3 at = id + 0.35 + 0.3 * vec3(hash(id.yz + 1.1), hash(id.zx + 2.7), hash(id.xy + 9.3));
    float d = length(p - at);
    float breathe = 0.85 + 0.15 * sin(uTime * 0.35 + h * 400.0);
    vec3 tint = starTint(0.3 + 0.7 * hash(id.xz + 12.4)); // 大的星多半是紫色和紅色
    return breathe * (mix(tint, vec3(1.0), 0.45) * 2.6 * smoothstep(0.055, 0.015, d) + tint * 0.55 * exp(-d * 15.0) * smoothstep(0.34, 0.15, d));
  }

  // 天上的星：細小、銳利、會閃爍
  vec3 skyStars(vec3 rd, float scale, float amount) {
    vec3 p = rd * scale, id = floor(p);
    float h = hash(id.xy + id.z * 57.31);
    if (h > amount) return vec3(0.0);
    vec3 at = id + 0.25 + 0.5 * vec3(hash(id.yz + 3.1), hash(id.zx + 8.7), hash(id.xy + 5.3));
    float d = length(p - at);
    float bright = 0.22 + 2.6 * pow(hash(id.zy + 1.9), 7.0); // 大多很暗，少數很亮
    float twinkle = 0.86 + 0.14 * sin(uTime * (0.3 + 0.7 * h / amount) + h * 900.0);
    return starTint(hash(id.xz + 4.4)) * 1.5 * bright * twinkle * smoothstep(0.22, 0.0, d);
  }

  float farGalaxy(vec3 rd, vec3 at, vec2 size, float tilt) {
    if (dot(rd, at) < 0.9) return 0.0;
    vec3 side = normalize(cross(at, vec3(0, 1, 0)));
    vec2 q = vec2(dot(rd, side), dot(rd, cross(side, at)));
    q = mat2(cos(tilt), sin(tilt), -sin(tilt), cos(tilt)) * q / size;
    return 0.10 * exp(-dot(q, q)) + 0.7 * exp(-length(q) * 7.0);
  }

  vec3 sky(vec3 rd) {
    float up = max(rd.y, 0.0);
    float keep = min(1.0 / sqrt(uDim), 2.0); // 整體變暗時，赤日和星星暗得少一點
    vec3 col = mix(uFog / max(uDim, 0.01), mix(vec3(0.0015, 0.008, 0.024), vec3(0.0004, 0.0015, 0.008), smoothstep(0.1, 0.7, up)), pow(up, 0.5));
    vec2 cloud = rd.xz / (0.6 + up);
    float n = fbm(cloud * 2.0 + 4.0);
    // 一條橫過天空的星河：星星比較密，中間有暗色的塵埃
    float off = dot(rd, vec3(0.62, 0.33, 0.71)) + 0.10 * (n - 0.5);
    float lane = exp(-off * off * 16.0);
    float dust = smoothstep(0.38, 0.72, fbm(cloud * 3.4 + 40.0)) * exp(-off * off * 70.0);
    float veil = smoothstep(0.0, 0.4, up);
    col += vec3(0.005, 0.010, 0.022) * lane * (0.35 + n) * (1.0 - 0.8 * dust) * veil;
    // 很遠的兩個星系，和海平線上一點緩慢呼吸的光
    col += farGalaxy(rd, normalize(vec3(-0.78, 0.42, -0.46)), vec2(0.045, 0.014), 0.5) * vec3(0.42, 0.40, 0.85);
    col += farGalaxy(rd, normalize(vec3(0.70, 0.30, 0.65)), vec2(0.030, 0.012), -0.7) * vec3(0.75, 0.32, 0.45);
    vec3 beacon = normalize(vec3(-0.42, 0.012, -0.91));
    col += vec3(0.35, 0.45, 1.0) * exp(-length((rd - beacon) * vec3(1.0, 0.28, 1.0)) * 75.0) * (0.45 + 0.35 * sin(uTime * 0.22)) / sqrt(uDim);
    col += vec3(0.001, 0.004, 0.012) * smoothstep(0.35, 0.8, n) * veil; // 藍色星雲
    float m = fbm(cloud * 1.3 + 21.0);
    col += mix(vec3(0.004, 0.002, 0.013), vec3(0.006, 0.001, 0.005), smoothstep(0.4, 0.65, n)) * smoothstep(0.52, 0.8, m) * veil; // 淡淡的紫與紅

    // 黑洞平面上的座標，1 = 黑洞半徑
    vec3 side = normalize(cross(uSun, vec3(0, 1, 0)));
    vec3 top = cross(side, uSun);
    float facing = dot(rd, uSun);
    vec2 q = vec2(dot(rd, side), dot(rd, top)) / (0.13 * max(facing, 0.05));
    q = mat2(0.94, 0.34, -0.34, 0.94) * q; // 吸積盤稍微歪一點
    float r = facing > 0.0 ? length(q) : 99.0;

    vec3 stars = skyStars(rd, 60.0, mix(0.035, 0.11, lane)) + skyStars(rd, 130.0, mix(0.05, 0.22, lane) * (1.0 - 0.6 * dust)) * 0.8 + bigStars(rd);
    col += stars * keep * smoothstep(0.02, 0.25, up) * smoothstep(1.2, 2.2, r);

    if (r < 40.0) {
      col += vec3(1.0, 0.16, 0.05) * (0.34 * exp(-r * 0.95) + 0.004 * exp(-r * 0.3));
      col *= smoothstep(0.93, 1.03, r); // 事件視界：全黑
      col += vec3(1.0, 0.42, 0.16) * 2.2 * keep * exp(-pow((r - 1.07) * 14.0, 2.0)); // 光環
      col += vec3(1.0, 0.25, 0.08) * 0.9 * smoothstep(1.0, 1.15, r) * smoothstep(2.0, 1.1, r);

      vec2 disc = vec2(q.x, q.y / 0.2);
      float dr = length(disc);
      float spin = atan(disc.y, disc.x);
      float streak = 0.45 + 0.75 * noise(vec2(dr * 7.0, 3.0 + 2.0 * sin(spin + dr * 1.5 - uTime * 0.25)));
      float band = smoothstep(1.15, 1.6, dr) * smoothstep(3.9, 1.7, dr);
      float front = q.y < 0.0 ? 1.0 : smoothstep(0.95, 1.05, r); // 後半圈被黑洞擋住
      vec3 heat = mix(vec3(1.0, 0.62, 0.3), vec3(0.85, 0.07, 0.03), smoothstep(1.3, 3.5, dr));
      col += heat * band * streak * front * 2.0 * keep;
    }
    return col * uDim;
  }

  // 水中的星：比較大、帶顏色、緩慢呼吸，像沉在水裡的光
  vec3 waterStars(vec2 p, float amount) {
    vec2 id = floor(p), f = fract(p);
    float h = hash(id + 2.7);
    if (h > amount) return vec3(0.0);
    vec2 at = 0.3 + 0.4 * vec2(hash(id + 11.0), hash(id + 23.0));
    at += 0.08 * vec2(sin(uTime * 0.5 + h * 60.0), cos(uTime * 0.4 + h * 80.0));
    float d = length(f - at);
    float breathe = 0.6 + 0.4 * sin(uTime * 0.7 + h * 300.0);
    float c = hash(id + 41.0);
    vec3 tint = starTint(c);
    return tint * breathe * (smoothstep(0.09, 0.0, d) * 1.2 + 0.16 * exp(-d * 13.0));
  }

  // 水面下的星帶：一條很長、會彎曲的密集星星。at 是視線穿過水面的位置，p 是視線斜率
  float riverAt(vec2 w) {
    float u = w.x * 0.819 + w.y * 0.574 + 55.0, v = w.y * 0.819 - w.x * 0.574; // 斜著穿過漂流的方向
    u -= 60.0 * sin(v / 170.0) + 25.0 * sin(v / 61.0);
    float which = floor(u / 520.0 + 0.5); // 每 520 公尺有一條，各自有斷開的地方
    float d = abs(u - which * 520.0);
    float wide = 72.0 + 18.0 * sin(v / 47.0 + which);
    return exp(-d * d / (wide * wide)) * smoothstep(-0.35, 0.15, sin(v / 330.0 + which * 2.4 + 2.0));
  }
  vec3 riverStars(vec2 w, float cell, float amount) {
    vec2 q = w / cell, id = floor(q);
    float h = hash(id + cell * 7.0);
    if (h > amount) return vec3(0.0);
    vec2 at = 0.3 + 0.4 * vec2(hash(id + 13.0), hash(id + 29.0));
    float d = length(q - id - at), size = pow(hash(id + 53.0), 4.0);
    float breathe = 0.85 + 0.15 * sin(uTime * 0.4 + h * 700.0);
    return starTint(hash(id + 71.0)) * breathe * (0.5 + 2.2 * size) * (smoothstep(0.05 + 0.07 * size, 0.0, d) * 1.6 + 0.12 * exp(-d * 12.0) * smoothstep(0.3, 0.15, d));
  }
  vec3 river(vec2 at, vec2 p, float down) {
    vec2 w = at + p * (9.0 + down);
    float band = riverAt(w);
    if (band < 0.01) return vec3(0.0);
    float away = length(w - EYE.xz), fine = smoothstep(130.0, 35.0, away);
    float cloud = 0.62 * noise(w * 0.075 + 3.0) + 0.32 * noise(w * 0.17 + 9.0); // 只疊兩層，銀河很寬所以要省
    float wisps = 0.62 * noise(w * 0.24 - uTime * 0.01) + 0.32 * noise(w * 0.61 + 5.0);
    vec3 col = mix(vec3(0.05, 0.13, 0.42), vec3(0.24, 0.07, 0.42), smoothstep(0.35, 0.65, cloud)) * band * (0.25 + 1.5 * wisps * wisps) * 0.75;
    if (fine > 0.0) {
      col += fine * (riverStars(w, 1.5, band * 0.75)
        + riverStars(at + p * (13.0 + down), 0.95, band * 0.7) * 0.8
        + riverStars(at + p * (19.0 + down), 0.8, band * 0.6) * 0.55);
    }
    return col * mix(0.32, 0.72, uDim); // 在極暗區域裡也還看得見
  }

  vec3 galaxy(vec3 rd) {
    vec2 p = rd.xz / max(-rd.y, 0.05);
    float r = length(p) * 1.9; // 數字越大，銀河看起來越小
    float a = atan(p.y, p.x) + uTime * 0.006;
    vec2 turned = r * vec2(cos(a), sin(a));
    float dust = fbm(turned * 5.0);
    float arm = 0.5 + 0.5 * cos(2.0 * a + 4.2 * log(r + 0.08) + (dust - 0.5) * 1.6);
    float glow = exp(-r * 1.25) * (0.05 + 1.1 * pow(arm, 3.0)) * (0.1 + 1.5 * dust * dust);

    vec3 col = vec3(0.0015, 0.018, 0.046);
    vec3 tint = mix(vec3(1.0, 0.72, 0.5), vec3(0.28, 0.45, 1.0), smoothstep(0.05, 0.5, r));
    tint = mix(tint, vec3(0.75, 0.3, 0.85), smoothstep(0.5, 0.75, fbm(turned * 3.0 + 9.0)) * 0.6);
    col += tint * glow * 1.1;
    col += vec3(1.0, 0.8, 0.55) * (0.9 * exp(-r * r * 40.0) + 0.22 * exp(-r * 5.0));
    // 銀河裡的細碎星點
    vec2 g = turned * 70.0, cell = floor(g);
    vec2 at = 0.25 + 0.5 * vec2(hash(cell + 5.0), hash(cell + 17.0));
    float speck = step(hash(cell), 0.28) * smoothstep(0.17, 0.0, length(g - cell - at));
    col += vec3(0.8, 0.88, 1.0) * speck * (0.1 + 1.6 * glow);
    col += waterStars(p * 9.0 + EYE.xz * 0.010, 0.33);
    col += waterStars(p * 17.0 + EYE.xz * 0.004 + 31.0, 0.3) * 0.6;
    return col * uDim;
  }
`;

const DOME_FRAGMENT = /* glsl */ `
  #define EYE cameraPosition
  ${COMMON}
  ${SKY}
  uniform float uUnder; // 1 = 鏡頭在水裡
  varying vec3 vWorld;

  void main() {
    vec3 rd = normalize(vWorld - cameraPosition);
    vec3 col;
    if (uUnder > 0.5) {
      col = galaxy(vec3(rd.x, -abs(rd.y), rd.z)); // 斜著往上看，水面會把銀河反射回來
      if (rd.y < 0.0) col += river(EYE.xz, rd.xz / max(-rd.y, 0.05), max(EYE.y, -7.0));
      if (rd.y > 0.0) {
        // 往正上方看，視線會折射穿出水面，看見一圈天空
        float dist = -cameraPosition.y / max(rd.y, 0.001);
        vec2 s = ripple(cameraPosition.xz + rd.xz * dist) / (1.0 + dist * 0.03);
        vec3 n = normalize(vec3(s.x, -1.0, s.y));
        vec3 through = refract(rd, n, 1.33);
        float open = smoothstep(0.0, 0.35, through.y);
        col = mix(col * 0.7, sky(normalize(through + vec3(0.0, 0.0001, 0.0))), open);
      }
      col = mix(DEEP * uDim, col, smoothstep(0.05, 0.28, abs(rd.y))); // 水中的遠方是深藍
    } else if (rd.y < 0.0 && cameraPosition.y > 0.0) {
      // 視線穿過水面時會折射，波紋讓底下的銀河晃動
      float dist = cameraPosition.y / max(-rd.y, 0.001);
      vec2 s = ripple(cameraPosition.xz + rd.xz * dist) / (1.0 + dist * 0.03);
      vec3 through = refract(rd, normalize(vec3(-s.x, 1.0, -s.y)), 1.0 / 1.33);
      col = galaxy(through) + river(cameraPosition.xz + rd.xz * dist, through.xz / max(-through.y, 0.05), 0.0);
      col = mix(uFog, col, smoothstep(0.0, 0.04, -rd.y)); // 海平線不要有硬邊
    } else {
      col = sky(rd);
    }
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function createDome(time) {
  const material = new THREE.ShaderMaterial({
    uniforms: { uTime: time, uDim: DIM, uFog: { value: FOG }, uSun: { value: SUN }, uUnder: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        vWorld = world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
        gl_Position.z = gl_Position.w * 0.99999; // 永遠在最遠處
      }
    `,
    fragmentShader: DOME_FRAGMENT,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1000, 48, 32), material);
  dome.renderOrder = -1;
  dome.frustumCulled = false;
  return dome;
}

export function createWater(time) {
  const water = new Reflector(new THREE.PlaneGeometry(14000, 14000), {
    textureWidth: 512,
    textureHeight: 512,
    shader: {
      name: "StarSea",
      uniforms: {
        tDiffuse: { value: null },
        color: { value: null },
        textureMatrix: { value: null },
        uTime: { value: 0 },
        uDim: { value: 1 },
        uFog: { value: FOG },
        uBoat: { value: new THREE.Vector2() },
        uSun: { value: SUN },
        uSunColor: { value: SUN_COLOR },
      },
      vertexShader: /* glsl */ `
        uniform mat4 textureMatrix;
        varying vec4 vMirror;
        varying vec3 vWorld;
        void main() {
          vMirror = textureMatrix * vec4(position, 1.0);
          vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        ${COMMON}
        uniform sampler2D tDiffuse;
        uniform vec2 uBoat;
        uniform vec3 uSun;
        uniform vec3 uSunColor;
        varying vec4 vMirror;
        varying vec3 vWorld;
        void main() {
          vec3 toEye = cameraPosition - vWorld;
          float dist = length(toEye);
          vec2 s = ripple(vWorld.xz) / (1.0 + dist * 0.012);

          // 木筏漾開的漣漪
          vec2 fromBoat = vWorld.xz - uBoat;
          float br = length(fromBoat);
          float ring = sin(br * 2.1 - uTime * 1.3) * exp(-max(br - 4.0, 0.0) * 0.16) * smoothstep(3.0, 5.0, br);
          s += fromBoat / max(br, 0.01) * ring * 0.045;

          vec3 n = normalize(vec3(-s.x, 1.0, -s.y));
          float facing = max(dot(n, toEye / dist), 0.0);
          float mirror = mix(0.008, 0.5, pow(1.0 - facing, 6.0)); // 往下看幾乎全透明，平視時才像鏡子
          vec2 uv = vMirror.xy / vMirror.w + s * vec2(0.45, 0.9);
          vec3 col = texture2D(tDiffuse, uv).rgb;
          col = mix(SEA * uDim, col, 0.85 + 0.15 * mirror); // 水本身的顏色
          float crest = smoothstep(0.050, 0.075, length(s)) * exp(-dist * 0.03);
          col += vec3(0.50, 0.72, 1.0) * (crest * 0.07 + max(ring, 0.0) * 0.07) * uDim;

          float haze = 1.0 - exp(-pow(dist * 0.0008, 2.0));
          col = mix(col, uFog, haze * 0.75);
          // 赤日在水面的高光。遠處看不清小波紋，改用比較粗糙的反光代替
          float near = 1.0 - smoothstep(25.0, 160.0, dist);
          vec2 fineS = s + glint(vWorld.xz) * near;
          vec3 fineN = normalize(vec3(-fineS.x, 1.0, -fineS.y));
          float shine = waterSpecular(fineN, toEye / dist, uSun, mix(0.24, 0.10, near));
          vec3 light = uSunColor * GLOW * 0.4 * min(shine, 2.6) * uDim * (1.0 - haze * 0.8);

          float alpha = max(mirror, haze);
          float solid = max(alpha, min(dot(light, vec3(0.33)), 1.0));
          gl_FragColor = vec4((col * alpha + light) / solid, solid);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    },
  });
  water.material.uniforms.uTime = time;
  water.material.uniforms.uDim = DIM;
  water.material.uniforms.uFog.value = FOG; // Reflector 會複製一份，這裡換回共用的
  water.material.transparent = true;
  water.material.depthWrite = false;
  water.renderOrder = 2; // 水中的東西是 1，水面上的發光物是 3
  water.rotation.x = -Math.PI / 2;
  water.frustumCulled = false;
  return water;
}
