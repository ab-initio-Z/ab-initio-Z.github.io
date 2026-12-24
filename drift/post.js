// 即時光影：先把場景畫成一張有深度的高亮度圖，再加上接觸陰影、光暈和光束
import { HOLE, HOLE_GLSL } from "./blackhole.js";
import * as THREE from "three";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";
import { COMMON, FOG, SUN, DIM } from "./sky.js";

const VERTEX = "varying vec2 vUv;\nvoid main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";

// 從深度算出位置
const DEPTH = /* glsl */ `
  uniform sampler2D uDepth;
  uniform vec2 uLens;    // 視野的一半，寬與高
  uniform vec2 uNearFar;
  float awayAt(vec2 uv) {
    float d = textureLod(uDepth, uv, 0.0).r;
    return uNearFar.x * uNearFar.y / (uNearFar.y - d * (uNearFar.y - uNearFar.x));
  }
  vec3 placeAt(vec2 uv, float away) { return vec3((uv * 2.0 - 1.0) * uLens * away, -away); }
  float dither(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
`;

// 接觸陰影：看周圍有多少東西擋在表面前面。輸出 r 亮度、g 距離
const CONTACT = /* glsl */ `
  ${DEPTH}
  uniform vec2 uStep;
  varying vec2 vUv;
  const float FAR = 180.0;
  void main() {
    float away = awayAt(vUv);
    if (away > FAR) { gl_FragColor = vec4(1.0, FAR, 0.0, 1.0); return; }
    vec3 p = placeAt(vUv, away);
    // 法線：左右、上下各挑比較接近的那一邊，邊緣才不會算錯
    vec2 sx = vec2(uStep.x, 0.0), sy = vec2(0.0, uStep.y);
    vec3 l = p - placeAt(vUv - sx, awayAt(vUv - sx)), r = placeAt(vUv + sx, awayAt(vUv + sx)) - p;
    vec3 d = p - placeAt(vUv - sy, awayAt(vUv - sy)), u = placeAt(vUv + sy, awayAt(vUv + sy)) - p;
    vec3 n = normalize(cross(abs(l.z) < abs(r.z) ? l : r, abs(d.z) < abs(u.z) ? d : u));

    float radius = 0.75 + away * 0.022; // 遠方的大東西用比較大的範圍
    vec2 reach = min(radius / (away * uLens * 2.0), vec2(0.14));
    float angle = 6.2832 * dither(gl_FragCoord.xy), sum = 0.0;
    for (int i = 0; i < 16; i++) {
      float k = (float(i) + 0.5) / 16.0, a = angle + float(i) * 2.39996;
      vec2 uv = vUv + vec2(cos(a), sin(a)) * reach * k;
      vec3 v = placeAt(uv, awayAt(uv)) - p;
      float vv = dot(v, v) / (radius * radius);
      float rise = dot(v, n) / radius - 0.025 - away * 0.0004;
      sum += max(rise, 0.0) / (vv + 0.02) * max(1.0 - vv, 0.0) * k;
    }
    float open = max(1.0 - sum * 0.42, 0.0);
    gl_FragColor = vec4(mix(open, 1.0, smoothstep(90.0, FAR, away)), away, 0.0, 1.0);
  }
`;

// 抹掉雜點，但不要越過物體邊緣
const SMOOTH = /* glsl */ `
  uniform sampler2D uImage;
  uniform vec2 uStep;
  varying vec2 vUv;
  void main() {
    vec2 here = textureLod(uImage, vUv, 0.0).rg;
    float sum = here.r, total = 1.0;
    for (int i = -4; i <= 4; i++) {
      if (i == 0) continue;
      vec2 there = textureLod(uImage, vUv + uStep * float(i), 0.0).rg;
      float w = exp(-float(i * i) * 0.09) * max(0.0, 1.0 - abs(there.g - here.g) / (0.05 + here.g * 0.02));
      sum += there.r * w;
      total += w;
    }
    gl_FragColor = vec4(sum / total, here.g, 0.0, 1.0);
  }
`;

// 光暈：縮小好幾次再疊回來。第一次只留下很亮的地方
const SHRINK = /* glsl */ `
  uniform sampler2D uImage;
  uniform vec2 uStep;
  uniform float uFirst;
  varying vec2 vUv;
  vec4 take(vec2 o) {
    vec3 c = max(textureLod(uImage, vUv + o * uStep, 0.0).rgb, 0.0);
    float top = max(c.r, max(c.g, c.b));
    if (uFirst < 0.5) return vec4(c, 1.0);
    c = min(c, vec3(8.0)) * smoothstep(0.95, 2.0, top);
    return vec4(c, 1.0) / (1.0 + top); // 單一亮點不要一直閃
  }
  void main() {
    vec4 c = take(vec2(-1.0)) + take(vec2(1.0, -1.0)) + take(vec2(-1.0, 1.0)) + take(vec2(1.0)) + take(vec2(0.0));
    gl_FragColor = vec4(c.rgb / c.a, 1.0);
  }
`;
const GROW = /* glsl */ `
  uniform sampler2D uImage;
  uniform vec2 uStep;
  varying vec2 vUv;
  vec3 take(float x, float y) { return textureLod(uImage, vUv + vec2(x, y) * uStep, 0.0).rgb; }
  void main() {
    vec3 c = take(0.0, 0.0) * 4.0 + (take(1.0, 0.0) + take(-1.0, 0.0) + take(0.0, 1.0) + take(0.0, -1.0)) * 2.0
      + take(1.0, 1.0) + take(-1.0, 1.0) + take(1.0, -1.0) + take(-1.0, -1.0);
    gl_FragColor = vec4(c / 16.0 * 0.7, 1.0); // 越大圈越淡，天空才不會整片被染色
  }
`;

// 光束：水上是赤日往外散的光，水下是穿過波浪照進來的一道道光
const BEAMS = /* glsl */ `
  ${COMMON}
  ${DEPTH}
  uniform sampler2D uBright;
  uniform vec3 uSun;
  uniform vec3 uSunAt; // 赤日在畫面上的位置，z 是強度
  uniform mat4 uCamera;
  varying vec2 vUv;
  void main() {
    vec3 col = vec3(0.0);
    float jitter = dither(gl_FragCoord.xy);
    vec3 eye = uCamera[3].xyz;
    if (eye.y < 0.0) {
      vec3 ray = placeAt(vUv, 1.0);
      float stretch = length(ray);
      vec3 rd = normalize(mat3(uCamera) * ray);
      float end = min(awayAt(vUv) * stretch, 60.0);
      if (rd.y > 0.001) end = min(end, -eye.y / rd.y);
      float sum = 0.0;
      for (int i = 0; i < 14; i++) {
        float d = end * (float(i) + jitter) / 14.0;
        vec3 p = eye + rd * d;
        vec2 s = p.xz - uSun.xz / uSun.y * p.y; // 沿著陽光往回走到水面
        float wave = noise(s * 0.42 + uTime * vec2(0.16, 0.05)) * noise(s * 0.67 - uTime * vec2(0.07, 0.13) + 9.0);
        sum += smoothstep(0.26, 0.62, wave) * exp(p.y * 0.045 - d * 0.035);
      }
      col = vec3(0.26, 0.50, 1.0) * sum * end / 14.0 * 0.028 * uDim;
    } else if (uSunAt.z > 0.0) {
      vec2 to = uSunAt.xy - vUv;
      float wide = uLens.x / uLens.y;
      for (int i = 0; i < 24; i++) {
        float k = (float(i) + jitter) / 24.0;
        vec2 uv = vUv + to * k * 0.95;
        float off = length((uv - uSunAt.xy) * vec2(wide, 1.0));
        col += textureLod(uBright, uv, 0.0).rgb * smoothstep(0.42, 0.1, off) * k;
      }
      col *= vec3(0.62, 0.74, 1.0) * uSunAt.z * 0.004;
    }
    gl_FragColor = vec4(col, 1.0);
  }
`;

const FINISH = /* glsl */ `
  ${DEPTH}
  uniform sampler2D uImage;
  uniform sampler2D uContact;
  uniform sampler2D uBloom;
  uniform sampler2D uBeams;
  uniform vec2 uContactSize;
  uniform vec2 uBeamStep;
  uniform vec3 uSun;
  ${HOLE_GLSL}
  uniform float uFull; // 1 = 有接觸陰影和光束
  uniform mat4 uCamera;
  varying vec2 vUv;

  // 接觸陰影是半解析度，放大時只取同一個物體上的點
  float contact(float away) {
    vec2 at = vUv * uContactSize - 0.5, base = floor(at), f = at - base;
    float sum = 0.0, total = 0.0;
    for (int i = 0; i < 4; i++) {
      vec2 o = vec2(i & 1, i >> 1);
      vec2 c = textureLod(uContact, (base + o + 0.5) / uContactSize, 0.0).rg;
      vec2 b = mix(1.0 - f, f, o);
      float w = b.x * b.y / (0.02 + abs(c.g - away) / away * 8.0) + 1e-5;
      sum += c.r * w;
      total += w;
    }
    return sum / total;
  }

  // 凸出來的稜線：平面上深度的倒數是線性的，中間比兩邊近就是稜線
  float ridge(float away, vec2 way) {
    float l = awayAt(vUv - way), r = awayAt(vUv + way);
    float across = length(way * uLens * 2.0); // 視角大小，乘上距離就是實際寬度
    if (max(abs(l - away), abs(r - away)) > away * across * 5.0) return 0.0; // 輪廓外緣不算
    return max((2.0 / away - 1.0 / l - 1.0 / r) * away / across, 0.0);
  }

  void main() {
    vec3 col = textureLod(uImage, vUv, 0.0).rgb, glow = textureLod(uBloom, vUv, 0.0).rgb * 0.11;
    if (uFull > 0.5) {
      float away = awayAt(vUv);
      if (away < 180.0) {
        float open = contact(away);
        float height = (uCamera * vec4(placeAt(vUv, away), 1.0)).y;
        if (uCamera[3].y > 0.0) open = mix(1.0, open, smoothstep(-0.6, 0.1, height)); // 隔著水面就不加深
        open = mix(open, 1.0, smoothstep(0.9, 2.2, max(col.r, max(col.g, col.b)))); // 發光的地方不會變暗
        if (away < 70.0) { // 倒角光：稜線亮一點，像磨過邊
          vec2 texel = 1.0 / vec2(textureSize(uDepth, 0));
          vec2 way = texel * clamp(0.022 / (away * uLens.y * 2.0 * texel.y), 1.0, 3.0);
          float line = max(ridge(away, vec2(way.x, 0.0)), ridge(away, vec2(0.0, way.y)));
          line = smoothstep(0.45, 1.1, line) * smoothstep(70.0, 25.0, away) * smoothstep(0.0, 0.2, height);
          col *= 1.0 + 0.45 * line;
        }
        vec3 tint = min(col, 1.0); // 有顏色的東西，陰影也會帶一點自己的顏色
        col *= mix(vec3(open), vec3(1.0), (1.0 - open) * tint * 0.45);
      }
      glow += (textureLod(uBeams, vUv + uBeamStep * vec2(0.5, 1.0), 0.0).rgb + textureLod(uBeams, vUv + uBeamStep * vec2(-1.0, 0.5), 0.0).rgb
        + textureLod(uBeams, vUv + uBeamStep * vec2(-0.5, -1.0), 0.0).rgb + textureLod(uBeams, vUv + uBeamStep * vec2(1.0, -0.5), 0.0).rgb) * 0.25;
    }
    // 黑洞中央保持全黑，光暈不要染進去
    vec3 rd = normalize(mat3(uCamera) * placeAt(vUv, 1.0));
    if (uCamera[3].y > 0.0) glow *= 1.0 - smoothstep(0.92, 1.0, holeAt(rd, uSun).a);
    col += glow;
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    gl_FragColor.rgb += (dither(gl_FragCoord.xy) - 0.5) / 255.0; // 漸層不要有色帶
  }
`;

const LEVELS = 6; // 光暈縮小幾次

export function createPost(renderer, time) {
  const picture = (options) => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false, ...options });
  const scene = picture({ depthBuffer: true, samples: 4, depthTexture: new THREE.DepthTexture(1, 1) });
  const nearest = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter };
  const contact = [picture(nearest), picture(nearest)];
  const bloom = Array.from({ length: LEVELS }, () => picture());
  const beams = picture();

  const lens = {
    uDepth: { value: scene.depthTexture }, uLens: { value: new THREE.Vector2() },
    uNearFar: { value: new THREE.Vector2() }, uCamera: { value: new THREE.Matrix4() },
  };
  const pass = (fragmentShader, uniforms, options) => new FullScreenQuad(new THREE.ShaderMaterial({
    vertexShader: VERTEX, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...options,
  }));
  const image = () => ({ uImage: { value: null }, uStep: { value: new THREE.Vector2() } });
  const contactPass = pass(CONTACT, { ...lens, uStep: { value: new THREE.Vector2() } });
  const smoothPass = pass(SMOOTH, image());
  const shrinkPass = pass(SHRINK, { ...image(), uFirst: { value: 0 } });
  const growPass = pass(GROW, image(), { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
  const beamPass = pass(BEAMS, {
    ...lens, uTime: time, uDim: DIM, uFog: { value: FOG }, uSun: { value: SUN }, uSunAt: { value: new THREE.Vector3() }, uBright: { value: bloom[1].texture },
  });
  const finishPass = pass(FINISH, {
    ...lens, uImage: { value: null }, uContact: { value: contact[0].texture }, uBloom: { value: bloom[0].texture }, uBeams: { value: beams.texture },
    uContactSize: { value: new THREE.Vector2() }, uBeamStep: { value: new THREE.Vector2() }, uSun: { value: SUN }, uHole: HOLE, uFull: { value: 1 },
  }, { toneMapped: true });

  const draw = (quad, target) => {
    renderer.setRenderTarget(target);
    quad.render(renderer);
  };
  const step = (quad, from, x = 1, y = 1) => {
    quad.material.uniforms.uImage.value = from.texture ?? from;
    quad.material.uniforms.uStep.value.set(x, y);
  };

  function glow(texture, width, height) {
    let from = { texture, width, height };
    bloom.forEach((to, i) => {
      shrinkPass.material.uniforms.uFirst.value = i === 0 ? 1 : 0;
      step(shrinkPass, from, 1 / from.width, 1 / from.height);
      draw(shrinkPass, to);
      from = to;
    });
  }
  function spread() {
    for (let i = LEVELS - 1; i > 0; i--) {
      step(growPass, bloom[i], 1 / bloom[i].width, 1 / bloom[i].height);
      draw(growPass, bloom[i - 1]);
    }
  }

  // 不讓每一次繪製都先清空畫面（光暈要疊上去）
  function withoutClear(work) {
    const auto = renderer.autoClear;
    renderer.autoClear = false;
    work();
    renderer.setRenderTarget(null);
    renderer.autoClear = auto;
  }

  function follow(camera) {
    const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    lens.uLens.value.set(tan * camera.aspect, tan);
    lens.uNearFar.value.set(camera.near, camera.far);
    lens.uCamera.value.copy(camera.matrixWorld);
  }

  const sunAt = new THREE.Vector3();
  const facing = new THREE.Vector3();
  return {
    target: scene,

    setSize(w, h) {
      const small = (n) => [Math.max(1, Math.ceil(w / n)), Math.max(1, Math.ceil(h / n))];
      scene.setSize(w, h);
      contact.forEach((t) => t.setSize(...small(2)));
      bloom.forEach((t, i) => t.setSize(...small(2 ** (i + 1))));
      beams.setSize(...small(4));
      const u = finishPass.material.uniforms;
      u.uContactSize.value.set(contact[0].width, contact[0].height);
      u.uBeamStep.value.set(1 / beams.width, 1 / beams.height);
    },

    render(world, camera, full) {
      renderer.setRenderTarget(scene);
      renderer.render(world, camera);
      follow(camera);
      withoutClear(() => {
        glow(scene.texture, scene.width, scene.height);
        if (full) {
          contactPass.material.uniforms.uStep.value.set(1 / contact[0].width, 1 / contact[0].height);
          draw(contactPass, contact[0]);
          step(smoothPass, contact[0], 1 / contact[0].width, 0);
          draw(smoothPass, contact[1]);
          step(smoothPass, contact[1], 0, 1 / contact[0].height);
          draw(smoothPass, contact[0]);

          // 赤日在鏡頭前面、離畫面不太遠時才有光束
          const ahead = camera.getWorldDirection(facing).dot(SUN);
          sunAt.copy(camera.position).addScaledVector(SUN, 100).project(camera);
          const off = Math.max(Math.abs(sunAt.x), Math.abs(sunAt.y));
          const power = ahead > 0.1 ? 1 - THREE.MathUtils.smoothstep(off, 0.9, 1.4) : 0;
          beamPass.material.uniforms.uSunAt.value.set(sunAt.x * 0.5 + 0.5, sunAt.y * 0.5 + 0.5, power);
          draw(beamPass, beams);
        }
        spread();
        finishPass.material.uniforms.uFull.value = full ? 1 : 0;
        finishPass.material.uniforms.uImage.value = scene.texture;
        draw(finishPass, null);
      });
    },

    // 拍照模式算好的圖：只加光暈，其他的光已經算在裡面
    show(target, camera) {
      follow(camera);
      withoutClear(() => {
        glow(target.texture, target.width, target.height);
        spread();
        finishPass.material.uniforms.uFull.value = 0;
        finishPass.material.uniforms.uImage.value = target.texture;
        draw(finishPass, null);
      });
    },
  };
}
