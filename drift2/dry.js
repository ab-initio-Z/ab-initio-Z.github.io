// 再版的太空是真空。舊版（drift/）的模型帶有水線白浪和水下變色，這裡做一份去掉水的材質換上去，舊檔完全不改
import * as THREE from "three";
import { GLOW, SOLID } from "../drift/models/kit.js";
import { kitUniforms, placeTones, townUniforms } from "../drift/models/style.js";

const CUTS = [
  ["surfaceWet(vSea.y, diffuseColor.rgb, kindRough);", ""],
  ["float deep = smoothstep(-6.0, -120.0, vSea.y);", "float deep = 0.0;"],
  [/foam \* 0\.\d+/, "0.0"],
];

const made = new Map();
function dryOf(wet, glow = 0) { // glow：自己發光的程度，用在發光的生物
  const name = `${wet.uuid} ${glow}`;
  if (made.has(name)) return made.get(name);
  const dry = wet.clone(); // clone 不會帶走 onBeforeCompile
  dry.onBeforeCompile = (shader) => {
    wet.onBeforeCompile(shader);
    for (const [from, to] of CUTS) {
      const after = shader.fragmentShader.replace(from, to);
      if (after === shader.fragmentShader) console.warn("kit.js 的水線程式改過了，dry.js 要跟著改：", String(from));
      shader.fragmentShader = after;
    }
    if (glow) shader.fragmentShader = shader.fragmentShader.replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>\n  totalEmissiveRadiance += toned(kind, vColor) * ${glow.toFixed(2)};`);
  };
  dry.customProgramCacheKey = () => `dry-${glow}-${wet.customProgramCacheKey()}`;
  dry.userData = { shared: true, dry: true, toned: true };
  made.set(name, dry);
  return dry;
}

export const DRY = dryOf(SOLID);

// 讓一組東西用某個地方自己的風格（drift/models/style.js 的 PLACES）；place 是空的就換回整個遊戲的
// 畫面程式是同一份，只有調整值換成那個地方的，所以不用重新編譯
const dressed = new Map();
export function dress(group, place = null) {
  group.traverse((o) => {
    const plain = o.material?.userData?.plain ?? o.material;
    if (!plain?.userData?.toned) return;
    o.material = place ? dressOf(plain, place) : plain;
  });
  return group;
}
function dressOf(plain, place) {
  const name = `${place} ${plain.uuid}`;
  if (dressed.has(name)) return dressed.get(name);
  const own = plain.clone();
  own.onBeforeCompile = (shader, renderer) => {
    plain.onBeforeCompile(shader, renderer);
    const { uTone } = shader.uniforms;
    shader.uniforms.uTone = uTone === kitUniforms.uTone ? placeTones[place].kit : uTone === townUniforms.uTone ? placeTones[place].town : uTone;
  };
  own.customProgramCacheKey = () => plain.customProgramCacheKey();
  own.userData = { ...plain.userData, plain, place };
  dressed.set(name, own);
  return own;
}

// 把一組模型裡的材質換掉，回傳同一組
export function dry(group, glow) {
  group.traverse((o) => {
    if (o.material?.isMeshStandardMaterial && o.material.userData.shared && !o.material.userData.dry) o.material = dryOf(o.material, glow);
    o.layers.set(0); // 舊版有些東西放在別層，用來略過水面倒影
  });
  return group;
}
export { GLOW };
