// 水面下的星河：開場時把漩渦星系和銀河帶各畫一次到貼圖，之後只要取樣，所以細節多又省
// 畫法在 galaxy-paint.js（Astra 照 Norlin 給的兩張參考圖寫的）
import * as THREE from "three";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";
import { COMMON_GLSL, SPIRAL_GLSL, BAND_GLSL } from "./galaxy-paint.js";

export const SPIRAL = { value: null }; // 正面朝上的漩渦星系
export const BAND = { value: null };   // 銀河帶，左右可以無縫接續

export function paintGalaxies(renderer, weak) {
  const paint = (code, call, w, h, wrapS) => {
    const target = new THREE.WebGLRenderTarget(w, h, {
      type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: true, wrapS,
      minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: weak ? 2 : 8,
    });
    const quad = new FullScreenQuad(new THREE.ShaderMaterial({
      vertexShader: "varying vec2 vUv;\nvoid main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
      fragmentShader: `varying vec2 vUv;\n${COMMON_GLSL}\n${code}\nvoid main() { gl_FragColor = vec4(max(${call}, vec3(0.0)), 1.0); }`,
      depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending,
    }));
    const before = renderer.getRenderTarget();
    renderer.setRenderTarget(target);
    quad.render(renderer);
    renderer.setRenderTarget(before);
    quad.material.dispose();
    quad.dispose();
    return target.texture;
  };
  const size = weak ? 1024 : 2048;
  SPIRAL.value = paint(SPIRAL_GLSL, "paintSpiral(vUv * 2.0 - 1.0)", size, size, THREE.ClampToEdgeWrapping);
  BAND.value = paint(BAND_GLSL, "paintBand(vec2(vUv.x, vUv.y * 2.0 - 1.0))", size * 2, size / 2, THREE.RepeatWrapping);
}
