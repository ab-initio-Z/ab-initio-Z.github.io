// 漂流的路線：漂浮物會自己沿著行動平面（y = 0）往 -z 漂。s 是漂了多遠（公尺），也就是 -z
// 沿路會遇到什麼、多遠遇到，都在 game/plan.js
import * as THREE from "three";
import { PLAN, ROUTE } from "./game/plan.js";

const DARK_CORE = 110, DARK_EDGE = 230; // 極暗區域：從中間往外多遠全暗、多遠恢復

const pathX = (s) => 60 * Math.sin(s / 330) + 8 * Math.sin(s / 140);

// 在 s 的位置和方向
export function poseAt(s, out = { position: new THREE.Vector3(), yaw: 0 }) {
  out.position.set(pathX(s), 0, -s);
  out.yaw = Math.atan2(pathX(s - 0.5) - pathX(s + 0.5), 1);
  return out;
}

// s 附近會遇到的東西。key 每個都不同，seed 決定長相
export function stationsNear(s, behind, ahead) {
  const list = [];
  for (let loop = Math.max(0, Math.floor((s - behind) / ROUTE.loop)); loop * ROUTE.loop < s + ahead; loop++) {
    PLAN.forEach(({ kind, at, first }, n) => {
      const here = loop * ROUTE.loop + (!loop && first ? first : at);
      if (here > s - behind && here < s + ahead) list.push({ key: `${loop}:${n}`, kind, s: here, seed: loop * 101 + n * 7 + 3, order: loop * PLAN.slice(0).filter((p) => p.kind === kind).length + PLAN.slice(0, n).filter((p) => p.kind === kind).length });
    });
  }
  return list;
}
export const nextOf = (kind, s) => stationsNear(s, -40, ROUTE.loop * 2).find((p) => p.kind === kind);

// 0 平常，1 最暗
export function darknessAt(s) {
  const { at } = PLAN.find((p) => p.kind === "dark");
  const away = Math.abs(s - at - Math.max(0, Math.round((s - at) / ROUTE.loop)) * ROUTE.loop);
  return 1 - THREE.MathUtils.smoothstep(away, DARK_CORE, DARK_EDGE);
}
