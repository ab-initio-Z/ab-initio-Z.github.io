// 釣竿：坐在甲板邊等。只有規則，不碰畫面，用 node 就能測
import { dice } from "./dice.js";

export const FISHING = {
  fly: 0.7,        // 浮標飛出去幾秒
  wait: [5, 15],   // 幾秒後咬餌（最少、最多）
  bite: 2,         // 咬餌後，幾秒內要拉
  more: 1,         // 沒拉到的話，下一次多給幾秒
  most: 5,         // 最多給幾秒
  lucky: 1,        // 第幾次釣到的一定是星魚（從 0 開始）
};
// 三種星魚（名字在 items.js），順序和 props/fishing.js 的 starfish(kind) 一樣
export const FISH = ["fishA", "fishB", "fishC"];
// 會釣到什麼：weight 是相對的多寡。fish 是任何一種星魚，bottle 是漂流瓶
export const CATCHES = [
  { what: "twig", weight: 45 },
  { what: "ice", weight: 25 },
  { what: "stone", weight: 10 },
  { what: "fish", weight: 16 },
  { what: "bottle", weight: 4 },
];

// 第 n 次會釣到什麼
export function catchOf(n) {
  const random = dice("catch" + n), kind = FISH[Math.floor(random() * FISH.length)];
  if (n === FISHING.lucky) return kind;
  let at = random() * CATCHES.reduce((sum, c) => sum + c.weight, 0);
  const { what } = CATCHES.find((c) => (at -= c.weight) < 0) ?? CATCHES[0];
  return what === "fish" ? kind : what;
}
// 第 n 次要等幾秒
export const waitOf = (n) => FISHING.wait[0] + dice("wait" + n)() * (FISHING.wait[1] - FISHING.wait[0]);

// 一支正在用的釣竿。state：idle 收著、fly 浮標飛出去、wait 等、bite 咬餌了
export function createFishing(game) {
  let state = "idle", left = 0, slips = 0, tries = 0;
  const wait = () => { state = "wait"; left = waitOf(game.state.fished + tries * 1000); };
  const fishing = {
    get state() { return state; },
    get left() { return left; },
    get window() { return Math.min(FISHING.most, FISHING.bite + slips * FISHING.more); },
    cast() {
      if (state !== "idle" || !game.count("rod")) return false;
      state = "fly";
      left = FISHING.fly;
      return true;
    },
    // 每一格呼叫一次，回傳剛發生的事：land 浮標落下、bite 咬餌、slip 跑掉了；沒事是 null
    tick(dt) {
      if (state === "idle" || (left -= dt) > 0) return null;
      if (state === "fly") { wait(); return "land"; }
      if (state === "wait") { state = "bite"; left = fishing.window; return "bite"; }
      slips++;
      tries++;
      wait(); // 浮標還在外面，不用重拋
      return "slip";
    },
    // 按下按鈕：咬餌時釣上來，其他時候只是收竿。回傳釣到什麼，沒有就是 null
    pull() {
      const bit = state === "bite";
      state = "idle";
      if (!bit) return null;
      slips = tries = 0;
      return game.landed();
    },
    stop() { state = "idle"; },
  };
  return fishing;
}
