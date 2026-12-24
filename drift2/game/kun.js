// 鯤：比漂浮物大很多的生物，每一輪從底下游過一次。只算時間和路線，不碰畫面
// 位置都是和漂浮物的相對距離（公尺）。改路線後執行 node --test tools/test-game.mjs，會檢查有沒有撞到漂浮物或巨環
import { ROUTE } from "./plan.js";

export const KUN = {
  from: 590,   // 漂到這裡時出現。底下是星河，巨環還在前面
  to: 780,     // 游遠了
  length: 180, // 身體有多長
  near: 1,     // 第幾輪開始靠近（0 是第一輪）。之前只從遠處經過
};
// 每一行：[走到幾成, 右, 上, 前]
const NEAR = [ // 從右後方的深處來，經過正下方，在左邊升起來，再從巨環中間穿過去
  [0, 95, -150, -250], [0.2, 52, -96, -160], [0.38, 6, -60, -62], [0.54, -46, -32, 24],
  [0.68, -59, 4, 92], [0.8, -42, 20, 158], [0.9, -33, 25, 228], [1, -26, 32, 330],
];
const FAR = [ // 在左邊約 150 公尺外，比甲板高一點。低於甲板 20 公尺，就會被甲板和欄杆擋住大半
  [0, -210, -60, -260], [0.3, -160, -10, -120], [0.5, -146, 6, -14], [0.7, -166, 9, 84], [0.86, -210, -2, 176], [1, -270, -40, 270],
];
const EASE = 0.12; // 前後各用幾成的路程慢慢出現、消失

// 經過每個點的平滑曲線。回傳三個方向的位置和快慢（走完全程算 1）
function along(way, k) {
  let i = 0;
  while (i < way.length - 2 && k > way[i + 1][0]) i++;
  const a = way[i], b = way[i + 1], span = b[0] - a[0], u = (k - a[0]) / span;
  const slope = (n, c) => { const p = way[Math.max(0, n - 1)], q = way[Math.min(way.length - 1, n + 1)]; return (q[c] - p[c]) / (q[0] - p[0]); };
  return [1, 2, 3].map((c) => {
    const m = slope(i, c) * span, n = slope(i + 1, c) * span, d = b[c] - a[c];
    return { at: a[c] + u * (m + u * (3 * d - 2 * m - n + u * (m + n - 2 * d))), go: (m + u * (2 * (3 * d - 2 * m - n) + 3 * u * (m + n - 2 * d))) / span };
  });
}
const ramp = (x) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };
const SECONDS = (KUN.to - KUN.from) / ROUTE.speed;
function facing(way, k) { // 頭朝著實際前進的方向，要加上漂浮物自己的速度
  const [x, y, z] = along(way, Math.min(1, Math.max(0, k))), right = x.go / SECONDS, up = y.go / SECONDS, ahead = z.go / SECONDS + ROUTE.speed;
  return { yaw: Math.atan2(-right, ahead), pitch: Math.atan2(up, Math.hypot(right, ahead)), pace: Math.hypot(right, up, ahead) };
}

// 漂到 s 時牠在哪裡，不在附近就是 null
//   right、up、ahead：身體中間在漂浮物的右邊、上面、前面幾公尺
//   yaw、pitch：頭朝哪裡。yaw 0 是和漂浮物同方向，往左轉是正的；pitch 往上是正的
//   turn：身體往左彎多少（-1 到 1）；pace：每秒游幾公尺；glow：出現了多少（0 到 1）；near：這一次會不會靠近
export function kunAt(s) {
  const round = Math.floor(s / ROUTE.loop), k = (s - round * ROUTE.loop - KUN.from) / (KUN.to - KUN.from);
  if (round < 0 || k <= 0 || k >= 1) return null;
  const near = round >= KUN.near, way = near ? NEAR : FAR, [x, y, z] = along(way, k);
  return {
    k, near, right: x.at, up: y.at, ahead: z.at, ...facing(way, k),
    turn: Math.min(1, Math.max(-1, (facing(way, k + 0.05).yaw - facing(way, k - 0.05).yaw) * 2.5)),
    glow: ramp(k / EASE) * ramp((1 - k) / EASE),
  };
}
