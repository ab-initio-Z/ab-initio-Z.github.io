// 光雨：什麼時候下、下多大。只算數字，不碰畫面。落在哪一段路改 RAIN，單位是公尺（1 秒漂 4.5 公尺）
import { ROUTE } from "./plan.js";

export const RAIN = {
  from: 1450,  // 開始下。極暗區域正要變亮，哥德城還在前方
  full: 1500,  // 下到最大
  ease: 1620,  // 開始變小
  to: 1660,    // 停了，這時放晴最亮
  clear: 1750, // 放晴撐到這裡（約 20 秒）
  end: 1800,   // 恢復平常
};

const ramp = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// 漂到 s 時的天氣。rain：雨有多大；clear：雨後放晴有多亮。都是 0 到 1
export function weatherAt(s) {
  const x = ((s % ROUTE.loop) + ROUTE.loop) % ROUTE.loop;
  return {
    rain: ramp(x, RAIN.from, RAIN.full) * (1 - ramp(x, RAIN.ease, RAIN.to)),
    clear: ramp(x, RAIN.ease, RAIN.to) * (1 - ramp(x, RAIN.clear, RAIN.end)),
  };
}
