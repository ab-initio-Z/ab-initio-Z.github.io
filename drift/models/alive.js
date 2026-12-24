// 會動的模型共用：沿用 kit.js 的水線與水下變色，動作在 GPU 算，不必每格更新頂點
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { Build, PALETTE } from "./kit.js";

const sample = new Build().add(new THREE.BoxGeometry(), PALETTE.wood).group().children[0];
const seaHook = sample.material.onBeforeCompile;
sample.geometry.dispose();

// 把 Build 的零件合成一個 geometry。aGlow 是發光程度，發光零件就不用另外畫一次
export function bake(build, glow = 1) {
  const parts = [];
  for (const [list, value] of [[build.solid, 0], [build.glow, glow]]) {
    for (const g of list) {
      g.setAttribute("aGlow", new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(value), 1));
      parts.push(g);
    }
  }
  const merged = mergeGeometries(parts);
  parts.forEach((g) => g.dispose());
  return merged;
}

/*
  move：GLSL，內容要定義 void move(inout vec3 p, inout vec3 n)，可以用 uSeaTime
  rim：邊緣的亮度，給半透明感的生物用
  foam：水線白浪的濃淡與高度，扁的東西要調低，不然會整個變白
*/
export function aliveMaterial(key, move, { rim = 0, roughness = 0.85, foam = [0.9, 0.16] } = {}) {
  const animate = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>
        uniform float uSeaTime;
        attribute float aGlow;
        varying float vGlow;
        ${move}`)
      .replace("#include <beginnormal_vertex>", `#include <beginnormal_vertex>
        vec3 aliveAt = position;
        move(aliveAt, objectNormal);`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        vec3 aliveNormal = vec3(0.0, 1.0, 0.0);
        move(transformed, aliveNormal);
        vGlow = aGlow;`);
  };
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness });
  material.onBeforeCompile = (shader) => {
    seaHook(shader);
    animate(shader);
    shader.fragmentShader = shader.fragmentShader
      .replace("foam * 0.9", `foam * ${foam[0].toFixed(2)}`)
      .replace("float edge = 0.16", `float edge = ${foam[1].toFixed(2)}`)
      .replace("#include <common>", "#include <common>\nvarying float vGlow;")
      .replace("#include <opaque_fragment>", `#include <opaque_fragment>
        float rimLight = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 2.0) * ${rim.toFixed(2)};
        gl_FragColor.rgb = mix(gl_FragColor.rgb, vColor.rgb * 1.5, vGlow) + vColor.rgb * rimLight;`);
  };
  material.customProgramCacheKey = () => `alive-${key}`;
  material.userData.shared = true; // 所有同類共用，移除物件時不要釋放

  // 影子也要跟著動
  const shadow = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  shadow.onBeforeCompile = (shader) => {
    const sea = { uniforms: shader.uniforms, vertexShader: "", fragmentShader: "" };
    seaHook(sea); // 只取時間
    animate(shader);
  };
  shadow.customProgramCacheKey = () => `alive-shadow-${key}`;
  return { material, shadow };
}

// 兩點之間的圓桿
export function rod(build, from, to, radius, color, { end = radius, sides = 6, ...options } = {}) {
  const a = new THREE.Vector3(...from);
  const v = new THREE.Vector3(...to).sub(a);
  const g = new THREE.CylinderGeometry(end, radius, v.length(), sides);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.clone().normalize()));
  return build.add(g, color, { at: a.addScaledVector(v, 0.5).toArray(), ...options });
}

// 由 (u, v) 網格做出薄片；both 為 true 時正反兩面都看得見
export function sheet(nu, nv, at, both = true) {
  const points = [];
  const faces = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) points.push(...at(i / nu, j / nv));
  for (let j = 0; j < nv; j++) {
    for (let i = 0; i < nu; i++) {
      const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1;
      faces.push(a, c, b, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  g.setIndex(both ? [...faces, ...faces.slice().reverse()] : faces);
  g.computeVertexNormals();
  return g;
}
