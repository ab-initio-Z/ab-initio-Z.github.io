// 空間亂流：前面的空間折起來，碎片變多、會轉彎，跳起來飄得高。只算數字，不碰畫面
// 不扣氧氣、不弄壞東西，也不會把人推下去。落在哪一段路改 STIR，單位是公尺（1 秒漂 4.5 公尺）
import { ROUTE } from "./plan.js";

export const STIR = {
  loops: 1,   // 從第幾輪開始（0 是第一輪）。每輪一次，也就是每兩座島一次
  warn: 332,  // 遠處開始看得到，大約提早 15 秒
  from: 400,  // 到了
  full: 425,  // 最亂
  ease: 490,  // 開始平靜
  to: 515,    // 結束，之後才輪到鯤
  extra: 3,   // 亂流裡每一群碎片多幾塊
  light: 0.5, // 最亂時，重力少幾成。0.5 會跳到約 3.9 公尺高，平常是 1.9
  aim: 0.16,  // 最亂時，瞄準放寬多少（弧度）。碎片會轉彎，比較難瞄準
};

const ramp = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const inLoop = (s) => ({ loop: Math.floor(s / ROUTE.loop), x: ((s % ROUTE.loop) + ROUTE.loop) % ROUTE.loop });

// 漂到 s 時的亂流。power：有多亂；coming：遠處的提示有多明顯，到了就換成 power。都是 0 到 1。ahead：還有幾公尺到，不在提示那一段就是 null
export function stirAt(s) {
  const { loop, x } = inLoop(s);
  if (loop < STIR.loops || x <= STIR.warn || x >= STIR.to) return { power: 0, coming: 0, ahead: null };
  const power = ramp(x, STIR.from, STIR.full) * (1 - ramp(x, STIR.ease, STIR.to));
  return { power, coming: ramp(x, STIR.warn, STIR.from) * (1 - ramp(x, STIR.from, STIR.full)), ahead: x < STIR.from ? STIR.from - x : null };
}
// 第 n 群碎片有幾塊。旅人在亂流裡碰得到的那幾群比較多
export function piecesIn(n) {
  const { loop, x } = inLoop(n * ROUTE.flotsamEvery);
  return ROUTE.flotsamEach + (loop >= STIR.loops && x >= STIR.from && x <= STIR.to ? STIR.extra : 0);
}
