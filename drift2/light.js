// 遊戲的光。赤日是主光，四周的星光是底光，再從鏡頭這邊補一點，背光的面才看得出顏色
// main.js、島嶼預覽和風格編輯器共用這一份。亮度和顏色可以用風格編輯器調，平常的顏色在 drift/models/style.js 的 LIGHTS
import * as THREE from "three";
import { applyStyle, clean, fromLink, lightOf, onStyle, setSteps } from "../drift/models/style.js";

const SUN_POWER = 2.5, STAR_POWER = 0.75, FILL_POWER = 0.42, EXPOSURE = 1.12;
const LEAST = [0.12, 0.10, 0.06]; // 極暗區域裡，三種光剩下幾成

export function createLight(renderer, scene) {
  const sun = new THREE.DirectionalLight(), stars = new THREE.HemisphereLight(), fill = new THREE.DirectionalLight();
  fill.position.set(-0.5, 0.35, 0.8);
  sun.castShadow = true;
  sun.shadow.normalBias = 0.05;
  let k = 0; // 0 平常，1 最暗
  function set() {
    [[sun, SUN_POWER, "sun"], [stars, STAR_POWER, "stars"], [fill, FILL_POWER, "fill"]].forEach(([light, power, name], i) => {
      light.intensity = power * lightOf(name) / 100 * (1 + (LEAST[i] - 1) * k);
      light.color.set(lightOf(`${name}Color`));
    });
    stars.groundColor.set(lightOf("groundColor"));
    scene.environmentIntensity = lightOf("env") / 100 * (1 - 0.85 * k);
    renderer.toneMappingExposure = EXPOSURE * lightOf("exposure") / 100;
    setSteps(sun.intensity);
  }
  onStyle(set);
  return { sun, stars, fill, dim(to) { if (to !== k) { k = to; set(); } } };
}

// 套用風格：網址帶著 ?style= 就用它（從風格編輯器過來試玩），不然用 style.json。讀不到就維持平常的樣子
// 等它好了再畫第一格，畫面才不會閃一下舊的樣子。網路太慢就先開始，晚一點到還是會套用
export function loadStyle() {
  const trial = new URLSearchParams(location.search).get("style"), done = (trial === null ? gameStyle() : fromLink(trial)).then(applyStyle);
  return Promise.race([done, new Promise((go) => setTimeout(go, 4000))]);
}
// 遊戲現在用的風格
export async function gameStyle() {
  try {
    const answer = await fetch(new URL("style.json", import.meta.url), { cache: "no-cache" }); // 換了風格馬上看得到
    if (!answer.ok) throw Error(`讀不到風格：${answer.status}`);
    return clean((await answer.json()).values);
  } catch (e) { console.warn(e); return {}; }
}
