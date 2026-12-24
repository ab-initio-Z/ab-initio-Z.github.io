// 極暗區域：漂進去時天光、霧和海水漸漸暗下來，只剩掛燈和會發光的東西
// （另一種區域是水面下的長條星帶，在 sky.js 的 riverAt）
import * as THREE from "three";
import { DIM, FOG } from "./sky.js";
import { setSeaDim } from "./models/kit.js";

const EVERY = 1500; // 每隔幾公尺有一段
const FIRST = 760;  // 第一段在前方多遠
const CORE = 110;   // 從中心往外多遠都是最暗的
const EDGE = 270;   // 到這裡完全恢復
const USUAL = 0.25; // 平常的天光亮度，1 是最亮。想要整體亮一點或暗一點就改這個
const DARKEST = 0.03; // 極暗區域的天光亮度

const smooth = THREE.MathUtils.smoothstep;

// 0 平常，1 最暗。邊界彎彎的，不會是一條直線
export function darknessAt(x, z) {
  const along = (z + FIRST + x * 0.4 + 60 * Math.sin(x / 140)) / EVERY;
  return 1 - smooth(Math.abs(along - Math.round(along)) * EVERY, CORE, EDGE);
}

// lights：[燈, 最暗時剩下幾成]
export function createZones(scene, lights) {
  const fog = FOG.clone();
  const usual = lights.map(([light]) => light.intensity);
  const surroundings = scene.environmentIntensity;
  return (at) => {
    const dark = darknessAt(at.x, at.z);
    const dim = USUAL * Math.pow(DARKEST / USUAL, dark); // 眼睛對亮度的感覺是等比的，這樣變暗才均勻
    DIM.value = dim;
    setSeaDim(dim);
    FOG.copy(fog).multiplyScalar(dim);
    scene.fog.color.copy(FOG);
    scene.environmentIntensity = surroundings * Math.max(dim, DARKEST);
    lights.forEach(([light, least], i) => (light.intensity = usual[i] * (least > 1 ? 1 + (least - 1) * (0.25 + 0.75 * dark) : Math.max(dim, least))));
  };
}
