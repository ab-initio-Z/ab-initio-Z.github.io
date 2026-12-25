// 素材共用的材質：磚縫、石塊、木紋、瓦片等紋路全部用算的，不需要貼圖。也負責把色盤塗到模型上。
import * as THREE from "three";
import { STEPPED, TOWN_GLSL, lightOf, onStyle, townUniforms } from "../drift/models/style.js";
import { DEFAULTS, ROLES, ROLE_SURF, SURFS } from "./kit.js";

export const glowPower = { value: 1.6 };
onStyle(() => (glowPower.value = 1.6 * lightOf("glow") / 100));

const PATTERN = /* glsl */ `
  ${TOWN_GLSL}
  varying vec4 vMap;
  flat varying int vSurf;
  uniform float uGlow;
  float hash(vec2 p) { p = fract(p * vec2(0.1031, 0.11369)); p += dot(p, p.yx + 19.19); return fract((p.x + p.y) * p.x * 7.31); }
  float grainy(vec2 p) {
    vec2 i = floor(p), f = p - i;
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  // 比像素還細的紋路淡掉，遠看才不會閃
  float keep(vec2 at, float size) { return 1.0 - smoothstep(0.16, 0.5, max(length(dFdx(at)), length(dFdy(at))) / size); }
  // 交錯排列的磚石。回傳 x：離縫多遠（公尺），y：這一塊自己的隨機數，z：在這一塊裡的高度 0 到 1
  vec3 courses(vec2 p, vec2 size, float vary) {
    float row = floor(p.y / size.y), wide = size.x * (1.0 + vary * (hash(vec2(row, 3.7)) - 0.5));
    float x = p.x / wide + 0.5 * mod(row, 2.0) + vary * hash(vec2(row, 9.1));
    vec2 inside = vec2(fract(x) * wide, fract(p.y / size.y) * size.y);
    return vec3(min(min(inside.x, wide - inside.x), min(inside.y, size.y - inside.y)), hash(vec2(floor(x), row) + 0.5), inside.y / size.y);
  }
  // 不規則石塊
  vec2 cells(vec2 p) {
    vec2 i = floor(p), f = p - i;
    float near = 9.0, second = 9.0, id = 0.0;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec2 g = vec2(x, y), o = vec2(hash(i + g), hash(i + g + 31.7)) * 0.7 + 0.15;
      float d = length(g + o - f);
      if (d < near) { second = near; near = d; id = hash(i + g + 7.3); } else second = min(second, d);
    }
    return vec2(second - near, id);
  }
  void look(int s, vec4 m, inout vec3 color, out float rough, out float metal, out float light) {
    rough = 0.82; metal = 0.0; light = 0.0;
    vec2 p = m.xy, g = m.zw;
    float big = grainy(p * 0.55 + 4.0) - 0.5;
    if (s == 1) { // 方石砌
      vec3 c = courses(p, vec2(1.05, 0.5), 0.5); float k = keep(p, 0.5);
      color *= 1.0 + (0.16 * (c.y - 0.5) + 0.05 * big) * k;
      color *= mix(1.0, 0.72, k * (1.0 - smoothstep(0.012, 0.03, c.x)));
    } else if (s == 2 || s == 16) { // 磚；16 是釉磚
      vec3 c = courses(p, vec2(0.36, 0.14), 0.0); float k = keep(p, 0.14);
      color *= 1.0 + (0.3 * (c.y - 0.5)) * k + 0.1 * big;
      float seam = k * (1.0 - smoothstep(0.006, 0.016, c.x));
      color = mix(color, s == 2 ? color * 0.55 + vec3(0.13, 0.12, 0.11) : color * 0.5, seam * 0.75);
      rough = s == 16 ? 0.22 + 0.5 * seam : 0.88;
    } else if (s == 3) { // 不規則石塊緊密咬合
      vec2 c = cells(p * vec2(1.5, 1.9)); float k = keep(p, 0.5);
      color *= 1.0 + 0.22 * (c.y - 0.5) * k + 0.05 * big;
      color *= mix(1.0, 0.62, k * (1.0 - smoothstep(0.02, 0.07, c.x)));
    } else if (s == 4 || s == 5) { // 木頭；5 是一片片木板
      vec2 q = s == 5 ? vec2(p.y, p.x) : g; float k = keep(q, 0.12);
      float bend = grainy(q * vec2(1.6, 0.5)) * 1.6;
      color *= 1.0 + 0.3 * (grainy(vec2(q.x * 16.0 + bend, q.y * 0.9)) - 0.5) * k + 0.12 * (grainy(vec2(q.x * 3.0, q.y * 0.35)) - 0.5);
      if (s == 5) {
        float row = floor(p.y / 0.26), y = fract(p.y / 0.26) * 0.26, w = keep(p, 0.26);
        color *= 1.0 + 0.2 * (hash(vec2(row, 2.0)) - 0.5) * w;
        color *= mix(1.0, 0.5, w * (1.0 - smoothstep(0.01, 0.026, min(y, 0.26 - y))));
      }
      rough = 0.78;
    } else if (s == 6) { // 灰泥
      color *= 1.0 + 0.1 * big + 0.07 * (grainy(p * 3.1) - 0.5) * keep(p, 0.3);
      rough = 0.93;
    } else if (s == 7) { // 筒瓦：一排排、每片中間凸起
      vec3 c = courses(p, vec2(0.3, 0.36), 0.0); float k = keep(p, 0.3);
      float x = fract(p.x / 0.3 + 0.5 * mod(floor(p.y / 0.36), 2.0));
      color *= 1.0 + (0.22 * (c.y - 0.5) + 0.28 * (sin(x * 3.1416) - 0.62) - 0.34 * smoothstep(0.75, 1.0, c.z)) * k + 0.06 * big;
      rough = 0.8;
    } else if (s == 8) { // 石板瓦
      vec3 c = courses(p, vec2(0.34, 0.26), 0.0); float k = keep(p, 0.26);
      color *= 1.0 + (0.26 * (c.y - 0.5) - 0.3 * smoothstep(0.78, 1.0, c.z)) * k;
      color *= mix(1.0, 0.72, k * (1.0 - smoothstep(0.006, 0.018, c.x)));
      rough = 0.6;
    } else if (s == 9) { // 茅草
      float k = keep(p, 0.08);
      color *= 1.0 + 0.5 * (grainy(vec2(p.x * 24.0, p.y * 1.7)) - 0.5) * k + 0.12 * big;
      color *= 1.0 - 0.3 * smoothstep(0.8, 1.0, fract(p.y / 0.62 + 0.12 * grainy(vec2(p.x * 3.0, 1.0)))) * keep(p, 0.5);
      rough = 0.96;
    } else if (s == 10) { // 金屬
      float wear = grainy(p * 2.3) * 0.6 + grainy(p * 7.0) * 0.4;
      color *= 0.9 + 0.22 * wear;
      metal = 0.85; rough = 0.3 + 0.22 * wear;
    } else if (s == 11) { // 長銅綠的青銅
      float green = smoothstep(0.42, 0.66, grainy(p * 1.7 + 8.0) * 0.6 + grainy(p * 6.0) * 0.4);
      green = min(green * uTone[s * 3 + 1].w, 1.0);
      color = mix(color, vec3(0.16, 0.36, 0.29), green * 0.75);
      metal = 0.8 * (1.0 - green); rough = mix(0.36, 0.85, green);
    } else if (s == 12) { // 布
      color *= 1.0 + 0.12 * big + 0.06 * (sin(p.x * 120.0) + sin(p.y * 120.0)) * keep(p, 0.05);
      rough = 0.95;
    } else if (s == 13) { // 葉
      color *= 0.86 + 0.3 * grainy(p * 5.0);
      rough = 0.75;
    } else if (s == 14) { rough = 0.12; light = 0.16; } // 玻璃、水：自己帶一點光，暗處才看得出顏色
    else if (s == 15) { rough = 0.5; light = uGlow; } // 發光
    else if (s == 17) { // 天然岩石
      color *= 1.0 + 0.24 * (grainy(p * 1.3) - 0.5) + 0.14 * (grainy(p * 5.0) - 0.5) * keep(p, 0.2);
      rough = 0.92;
    } else if (s == 18) { // 冰
      float vein = 1.0 - smoothstep(0.0, 0.05, abs(grainy(p * 1.1) - 0.5));
      color = mix(color * (0.94 + 0.12 * big), vec3(1.0), vein * 0.35);
      rough = 0.14; light = 0.1;
    } else color *= 1.0 + 0.07 * big;
  }
`;

export const MATERIAL = new THREE.MeshStandardMaterial({ vertexColors: true });
MATERIAL.onBeforeCompile = (shader) => {
  shader.uniforms.uGlow = glowPower;
  Object.assign(shader.uniforms, townUniforms);
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>\nattribute vec4 aMap;\nattribute float aSurf;\nattribute float aOrder;\nvarying vec4 vMap;\nflat varying int vSurf;")
    .replace("#include <begin_vertex>", "#include <begin_vertex>\nvMap = aMap;\nvSurf = int(aSurf + 0.5);")
    // 兩個面剛好疊在同一平面會閃。後加的零件沿視線往鏡頭挪一點點：畫面位置不變，只有前後順序固定下來
    .replace("#include <project_vertex>", "#include <project_vertex>\ngl_Position = projectionMatrix * vec4(mvPosition.xyz * (1.0 - 0.000024 * (aOrder + 0.5 * float(gl_InstanceID % 2))), 1.0);");
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", "#include <common>\n" + PATTERN)
    .replace("#include <color_fragment>", "#include <color_fragment>\nfloat lookRough, lookMetal, lookLight;\nvec3 cleanColor = diffuseColor.rgb;\nlook(vSurf, vMap * uTone[vSurf * 3 + 2].z, diffuseColor.rgb, lookRough, lookMetal, lookLight);\ndiffuseColor.rgb = toned(vSurf, mix(cleanColor, diffuseColor.rgb, uTone[vSurf * 3 + 2].x));\npolished(vSurf, lookRough, lookMetal);")
    .replace("#include <aomap_fragment>", STEPPED)
    .replace("#include <roughnessmap_fragment>", "float roughnessFactor = lookRough;")
    .replace("#include <metalnessmap_fragment>", "float metalnessFactor = lookMetal;")
    .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance += diffuseColor.rgb * lookLight;");
};

const tone = new THREE.Color();
/*
  把色盤塗到 Kit.finish() 的資料上，回傳可以畫的 geometry。
  colors：{ main: "#...", ... }，surfs：{ main: "brick", ... }（沒寫的用預設）
  lit：這些角色改成發光，用在「紋飾發光」
*/
export function paint(data, colors, surfs = {}, lit = null) {
  const n = data.role.length, color = new Float32Array(n * 3), surf = new Uint8Array(n);
  const tones = ROLES.map((r) => tone.set((lit?.includes(r) ? colors.glow : colors[r]) ?? DEFAULTS[r]).toArray());
  const looks = ROLES.map((r) => SURFS.indexOf(lit?.includes(r) ? "glow" : surfs[r] ?? ROLE_SURF[r]));
  for (let i = 0; i < n; i++) {
    const r = data.role[i], c = tones[r], k = data.shade[i];
    color[i * 3] = c[0] * k; color[i * 3 + 1] = c[1] * k; color[i * 3 + 2] = c[2] * k;
    surf[i] = lit?.includes(ROLES[r]) || data.surf[i] < 0 ? looks[r] : data.surf[i];
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(data.position, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(data.normal, 3));
  g.setAttribute("aMap", new THREE.BufferAttribute(data.map, 4));
  g.setAttribute("color", new THREE.BufferAttribute(color, 3));
  g.setAttribute("aSurf", new THREE.BufferAttribute(surf, 1));
  g.setAttribute("aOrder", new THREE.BufferAttribute(data.order, 1));
  return g;
}
