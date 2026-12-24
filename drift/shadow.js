// 柔和影子（PCSS）：影子離遮住它的東西越遠，邊緣越模糊。
// 改寫 three.js 的 PCFSoftShadowMap，要在任何材質編譯之前載入。
// light.shadow.radius 的意思變成：深度差 1 時，影子邊緣有多寬（以陰影貼圖的寬度為 1）
import * as THREE from "three";

const SOFT = /* glsl */ `
  // 接收影子的面本身是斜的，取旁邊的點時要跟著斜，才不會自己遮到自己
  float det = shadowDx.x * shadowDy.y - shadowDx.y * shadowDy.x;
  vec2 slope = abs(det) < 1e-14 ? vec2(0.0)
    : vec2(shadowDy.y * shadowDx.z - shadowDx.y * shadowDy.z, shadowDx.x * shadowDy.z - shadowDy.x * shadowDx.z) / det;
  slope *= min(1.0, 2.5 / max(length(slope), 1e-5));
  float texel = 1.0 / shadowMapSize.x;
  float angle = 6.2832 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));

  float blockers = 0.0, depthSum = 0.0;
  for (int i = 0; i < 10; i++) {
    float a = angle + float(i) * 2.39996;
    vec2 o = vec2(cos(a), sin(a)) * sqrt((float(i) + 0.5) / 10.0) * 0.007;
    float d = unpackRGBAToDepth(texture2D(shadowMap, shadowCoord.xy + o));
    if (d < shadowCoord.z + dot(slope, o) - 0.0003) { blockers += 1.0; depthSum += d; }
  }
  if (blockers > 0.5) {
    float wide = clamp((shadowCoord.z - depthSum / blockers) * shadowRadius, 1.6 * texel, 0.007);
    shadow = 0.0;
    for (int i = 0; i < 18; i++) {
      float a = angle + float(i) * 2.39996;
      vec2 o = vec2(cos(a), sin(a)) * sqrt((float(i) + 0.5) / 18.0) * wide;
      shadow += texture2DCompare(shadowMap, shadowCoord.xy + o, shadowCoord.z + dot(slope, o));
    }
    shadow /= 18.0;
  }
`;

const chunk = THREE.ShaderChunk.shadowmap_pars_fragment;
const from = chunk.indexOf("#elif defined( SHADOWMAP_TYPE_PCF_SOFT )");
const until = chunk.indexOf("#elif defined( SHADOWMAP_TYPE_VSM )", from);
const divide = "shadowCoord.xyz /= shadowCoord.w;";
if (from > 0 && until > 0 && chunk.includes(divide)) { // three.js 改版而對不上時，就用原本的影子
  THREE.ShaderChunk.shadowmap_pars_fragment = (chunk.slice(0, from)
    + "#elif defined( SHADOWMAP_TYPE_PCF_SOFT )\n" + SOFT + chunk.slice(until))
    .replace(divide, divide + "\nvec3 shadowDx = dFdx(shadowCoord.xyz), shadowDy = dFdy(shadowCoord.xyz);");
}
