// 寫實材質：木紋、竹節、岩石、沙、草、金屬等的顏色變化、粗糙度與凹凸（bump mapping）
// 全部用雜訊算出來，不需要貼圖檔。即時畫面和光線追蹤共用同一份 GLSL。
import * as THREE from "three";
import { KIT_GLSL, kitUniforms } from "./style.js";

// 一小塊會無縫重複的隨機數。放在貼圖裡，比在 GLSL 裡現算快，編譯也快得多
const SIZE = 64;
const values = new Uint8Array(SIZE ** 3);
let state = 20261224;
for (let i = 0; i < values.length; i++) {
  state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
  values[i] = state >>> 24;
}
const noise = new THREE.Data3DTexture(values, SIZE, SIZE, SIZE);
noise.format = THREE.RedFormat;
noise.wrapS = noise.wrapT = noise.wrapR = THREE.RepeatWrapping;
noise.minFilter = noise.magFilter = THREE.LinearFilter;
noise.unpackAlignment = 1;
noise.needsUpdate = true;
export const surfaceUniforms = { uNoise: { value: noise }, ...kitUniforms };

export const KIND = { plain: 0, wood: 1, bamboo: 2, rope: 3, leaf: 4, ground: 5, sand: 6, rock: 7, coral: 8, cloth: 9, metal: 10, painted: 11, ruin: 12, land: 13, tree: 14 }; // 編號和 style.js 的 LOOKS 相同

/*
  g：零件自己的座標（公尺）。木頭、竹子、繩子的 y 是長邊方向，紋路順著它走。
  w：一個像素在表面上約多大。比像素還細的紋路會淡掉，遠看才不會閃爍。
*/
export const SURFACE_GLSL = /* glsl */ `
  uniform highp sampler3D uNoise;
  ${KIT_GLSL}
  float sNoise(vec3 p) {
    vec3 i = floor(p), f = p - i;
    f = f * f * (3.0 - 2.0 * f);
    return textureLod(uNoise, (i + f + 0.5) / 64.0, 0.0).r;
  }
  float sFade(float freq, float w) { return 1.0 - smoothstep(0.25, 0.7, w * freq); }
  // 某個頻率的起伏，平均是 0
  float sWave(vec3 p, float freq, float w) { return (sNoise(p) - 0.5) * sFade(freq, w); }

  // 紋路的濃淡。風格是乾淨的低多邊形，所以很淡；岩石和土地幾乎是素面。數字在 style.js
  float surfaceDetail(int kind) { return uTone[kind * 3 + 2].x; }

  // 表面高低，單位公尺
  float surfaceHeight(int kind, vec3 g, float w) {
    if (kind == 11 || kind == 12) return 0.0;
    float h = 0.0, fine = uTone[kind * 3 + 2].z, age = uTone[kind * 3 + 1].w; // fine：紋路多細。age：風化
    g *= fine;
    w *= fine;
    if (kind == 1) { // 木頭：順著長邊的纖維，加上幾道裂縫
      float bend = sNoise(vec3(g.x * 2.0, g.y * 0.9, g.z * 2.0)) * 2.2;
      h = 0.026 * sWave(vec3(g.x * 10.0 + bend, g.y * 0.8, g.z * 10.0 + bend), 10.0, w);
      h += 0.009 * sWave(vec3(g.x * 34.0 + bend, g.y * 2.2, g.z * 34.0), 34.0, w);
      float crack = sNoise(vec3(g.x * 14.0 + bend, g.y * 0.55, g.z * 14.0) + 7.0);
      h -= 0.014 * smoothstep(0.74, 0.88, crack) * sFade(16.0, w) * age;
    }
    else if (kind == 2) { // 竹子：每隔一段有一圈凸起的節
      float node = abs(fract(g.y / 0.46 + 0.31) - 0.5) * 0.46;
      h = 0.016 * smoothstep(0.045, 0.0, node) * sFade(10.0, w) + 0.004 * sWave(vec3(g.x * 60.0, g.y * 3.0, g.z * 60.0), 60.0, w);
    }
    else if (kind == 3) h = 0.008 * sin(g.y * 46.0 + atan(g.x, g.z) * 2.0) * sFade(14.0, w); // 繩子的絞紋
    else if (kind == 4) h = 0.02 * sWave(g * 9.0, 9.0, w) + 0.006 * sWave(g * 31.0, 31.0, w);
    else if (kind == 5) h = 0.12 * sWave(g * 2.6, 2.6, w) + 0.06 * sWave(g * 9.0, 9.0, w) + 0.02 * sWave(g * 31.0, 31.0, w);
    else if (kind == 6) h = 0.07 * sWave(vec3(g.x, g.y * 4.0, g.z) * 1.7, 5.0, w) + 0.014 * sWave(g * 21.0, 21.0, w);
    else if (kind == 7 || kind == 13) { // 岩石：大小不同的起伏，加上裂隙
      h = 0.22 * sWave(g * 1.4, 1.4, w) + 0.09 * sWave(g * 4.3 + 5.0, 4.3, w) + 0.03 * sWave(g * 14.0, 14.0, w);
      float crack = abs(sNoise(g * 1.9 + 11.0) - 0.5);
      h -= 0.05 * smoothstep(0.045, 0.0, crack) * sFade(6.0, w) * age;
    }
    else if (kind == 8) h = 0.03 * sWave(g * 13.0, 13.0, w) + 0.012 * sWave(g * 37.0, 37.0, w);
    else if (kind == 9) h = 0.03 * sWave(g * 3.2, 3.2, w) + 0.0012 * (sin(g.x * 170.0) + sin(g.y * 170.0) + sin(g.z * 170.0)) * sFade(40.0, w);
    else if (kind == 10) h = 0.012 * sWave(g * 7.0, 7.0, w) + 0.003 * sWave(g * 41.0, 41.0, w);
    return h * uTone[kind * 3 + 2].y / fine;
  }

  // 顏色變化、粗糙度與金屬感
  void surfaceLook(int kind, vec3 g, float w, inout vec3 color, out float rough, out float metal) {
    rough = 0.7;
    metal = 0.0;
    if (kind == 11 || kind == 12) { // 顏色已經畫在模型上，不用再算紋路
      rough = 0.85;
      return;
    }
    float fine = uTone[kind * 3 + 2].z, age = uTone[kind * 3 + 1].w;
    g *= fine;
    w *= fine;
    float big = sNoise(g * 1.1 + 3.0);
    if (kind == 1) {
      float bend = sNoise(vec3(g.x * 2.0, g.y * 0.9, g.z * 2.0)) * 2.2;
      float grain = 0.5 + sWave(vec3(g.x * 10.0 + bend, g.y * 0.8, g.z * 10.0 + bend), 10.0, w);
      float thin = 0.5 + sWave(vec3(g.x * 34.0 + bend, g.y * 2.2, g.z * 34.0), 34.0, w);
      float crack = smoothstep(0.74, 0.88, sNoise(vec3(g.x * 14.0 + bend, g.y * 0.55, g.z * 14.0) + 7.0)) * sFade(16.0, w);
      color *= mix(vec3(0.50, 0.44, 0.40), vec3(1.12, 1.10, 1.06), clamp(grain * 0.7 + thin * 0.35, 0.0, 1.0));
      color = mix(color, vec3(dot(color, vec3(0.33))) * vec3(1.02, 1.0, 0.95), min((0.12 + 0.3 * big) * age, 1.0)); // 日曬褪色
      color *= max(1.0 - 0.6 * crack * age, 0.0);
      rough = 0.62 + 0.25 * grain;
    } else if (kind == 2) {
      float node = abs(fract(g.y / 0.46 + 0.31) - 0.5) * 0.46;
      color *= max(mix(1.0, 0.55, smoothstep(0.04, 0.01, node) * sFade(10.0, w) * age), 0.0) * (0.82 + 0.36 * sNoise(vec3(g.x * 24.0, g.y * 1.2, g.z * 24.0)));
      rough = 0.42;
    } else if (kind == 3) {
      color *= 0.72 + 0.28 * sin(g.y * 46.0 + atan(g.x, g.z) * 2.0) * sFade(14.0, w);
      rough = 0.95;
    } else if (kind == 4) {
      color *= 0.72 + 0.5 * sNoise(g * 7.0);
      rough = 0.5;
    } else if (kind == 5) {
      float dry = smoothstep(0.45, 0.8, sNoise(g * 0.55) * 0.6 + sNoise(g * 2.3) * 0.4);
      color = mix(color, color * vec3(1.15, 0.85, 0.6), min(dry * age, 1.0)) * (0.6 + 0.35 * sNoise(g * 5.0) + 0.35 * (0.5 + sWave(g * 23.0, 23.0, w)));
      rough = 0.95;
    } else if (kind == 6) {
      color *= 0.78 + 0.2 * big + 0.22 * (0.5 + sWave(g * 27.0, 27.0, w));
      rough = 0.92;
    } else if (kind == 7 || kind == 13) {
      float crack = smoothstep(0.045, 0.0, abs(sNoise(g * 1.9 + 11.0) - 0.5)) * sFade(6.0, w);
      color *= (0.62 + 0.4 * sNoise(g * 2.1) + 0.3 * (0.5 + sWave(g * 11.0, 11.0, w))) * max(1.0 - 0.45 * crack * age, 0.0);
      if (kind == 7) color = mix(color, vec3(0.16, 0.19, 0.08), 0.5 * smoothstep(0.62, 0.85, sNoise(g * 0.9 + 21.0)) * age); // 青苔
      rough = 0.86;
    } else if (kind == 8) {
      color *= 0.7 + 0.55 * sNoise(g * 11.0);
      rough = 0.6;
    } else if (kind == 9) {
      color *= 0.8 + 0.3 * sNoise(g * 2.7);
      rough = 0.92;
    } else if (kind == 10) {
      float rust = smoothstep(0.5, 0.72, sNoise(g * 4.7 + 2.0) * 0.7 + sNoise(g * 17.0) * 0.3);
      rust = min(rust * age, 1.0);
      color = mix(color, vec3(0.26, 0.10, 0.045), rust * 0.8);
      metal = 0.85 * (1.0 - rust);
      rough = mix(0.36, 0.9, rust);
    }
  }

  // 靠近水線的地方是濕的：比較深、比較亮滑
  void surfaceWet(float y, inout vec3 color, inout float rough) {
    float wet = smoothstep(0.55, 0.05, y);
    color *= mix(1.0, 0.62, wet);
    rough = mix(rough, 0.28, wet * 0.8);
  }
`;

// 凹凸（bump mapping）：比較旁邊像素的高度，把法線推斜。接在 three.js 的 normal_fragment_maps 後面
export const bump = (kind, at, width) => `#include <normal_fragment_maps>
        if (uTone[(${kind}) * 3 + 2].y > 0.0) {
          float h = surfaceHeight(${kind}, ${at}, ${width});
          float hx = dFdx(h), hy = dFdy(h);
          vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition);
          vec3 r1 = cross(py, normal), r2 = cross(normal, px);
          float det = dot(px, r1) * faceDirection;
          normal = normalize(abs(det) * normal - sign(det) * (hx * r1 + hy * r2));
        }`;
