// 金黃色的葉子：主樹和長大的樹苗共用。會發光、會搖，擋在鏡頭和旅人中間的會縮起來
import * as THREE from "three";
import { KIT_GLSL, STEPPED, kitUniforms } from "../drift/models/style.js";
import { KIND } from "../drift/models/surface.js";

const TAU = Math.PI * 2;
export const LEAF = new THREE.MeshStandardMaterial({ roughness: 0.7, side: THREE.DoubleSide });
LEAF.userData.look = "tree"; // 在風格編輯器裡是哪一種材質
export const wind = { value: 0 }, leafGlow = { value: 0.42 };
const eye = { value: new THREE.Vector3() }, man = { value: new THREE.Vector3() }, clear = { value: 0 };
LEAF.onBeforeCompile = (shader) => {
  Object.assign(shader.uniforms, { uTime: wind, uGlow: leafGlow, uEye: eye, uMan: man, uClear: clear }, kitUniforms);
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>\nuniform float uTime, uClear;\nuniform vec3 uEye, uMan;")
    .replace("#include <project_vertex>", `
      float turn = instanceMatrix[3].x * 2.1 + instanceMatrix[3].z * 1.7;
      transformed.x += (position.y + 0.3) * 0.22 * sin(uTime * 1.3 + turn);
      transformed.z += (position.y + 0.3) * 0.16 * sin(uTime * 0.9 + turn * 1.6);
      if (uClear > 0.0) {
        vec3 leafAt = (modelMatrix * vec4(instanceMatrix[3].xyz, 1.0)).xyz, sight = uMan - uEye;
        float along = clamp(dot(leafAt - uEye, sight) / max(dot(sight, sight), 0.001), 0.0, 1.0);
        transformed *= smoothstep(uClear * 0.6, uClear, distance(leafAt, uEye + sight * along));
      }
      #include <project_vertex>`);
  shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\nuniform float uGlow;\n${KIT_GLSL}`)
    .replace("#include <color_fragment>", `#include <color_fragment>\ndiffuseColor.rgb = toned(${KIND.tree}, diffuseColor.rgb);`)
    .replace("#include <metalnessmap_fragment>", `#include <metalnessmap_fragment>\npolished(${KIND.tree}, roughnessFactor, metalnessFactor);`)
    .replace("#include <aomap_fragment>", STEPPED)
    .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance += diffuseColor.rgb * diffuseColor.rgb * uGlow;");
};

// 鏡頭在 from、旅人的頭在 to（世界座標）。wide 是中間空出多寬，0 是不用讓開
export function seeThrough(from, to, wide) {
  eye.value.copy(from);
  man.value.copy(to);
  clear.value = wide;
}

const SHAPE = new THREE.OctahedronGeometry(1).scale(0.062, 0.135, 0.018);
const HIGH = new THREE.Color(0xffe6a8), LOW = new THREE.Color(0xff9a3d);
// tips 是枝頭 [位置, 葉子散開多寬]，each 是一個枝頭幾片。從高度 low 往上 high 公尺，顏色慢慢變亮
export function leavesOn(tips, each, random, low, high) {
  const leaves = new THREE.InstancedMesh(SHAPE, LEAF, tips.length * each), spot = new THREE.Object3D(), color = new THREE.Color();
  let n = 0;
  for (const [tip, wide] of tips) for (let i = 0; i < each; i++) {
    const a = random() * TAU, h = random() * 2 - 1, r = wide * Math.cbrt(random()), flat = Math.sqrt(1 - h * h);
    spot.position.set(tip.x + Math.sin(a) * flat * r, tip.y + h * r * 0.72, tip.z + Math.cos(a) * flat * r);
    spot.rotation.set(random() * 2.4 - 0.4, a, random() * 1.4 - 0.7);
    spot.scale.setScalar(0.7 + random() * 0.7);
    spot.updateMatrix();
    leaves.setMatrixAt(n, spot.matrix);
    leaves.setColorAt(n++, color.lerpColors(LOW, HIGH, THREE.MathUtils.clamp((spot.position.y - low) / high + (random() - 0.5) * 0.7, 0, 1)));
  }
  leaves.frustumCulled = false;
  return leaves;
}
