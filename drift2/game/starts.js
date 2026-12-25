// 從這裡開始玩：幾個現成的進度，不用每次從頭玩。調整頁（tune/）會列出來，遊戲網址用 ?from= 指定
// 要多加一個，在 STARTS 加一筆
import { PLAN, ROUTE } from "./plan.js";
import { KUN } from "./kun.js";
import { RAIN } from "./rain.js";
import { STIR } from "./turbulence.js";
import { GOALS, SIDES, createGame, nextTo } from "./rules.js";
import { RECORDS } from "./story.js";

// 第 order 座島在哪裡（從 0 開始）
export function islandAt(order) {
  const isles = PLAN.filter((p) => p.kind === "island"), loop = Math.floor(order / isles.length), { at, first } = isles[order % isles.length];
  return loop * ROUTE.loop + (!loop && first ? first : at);
}
const before = (order) => islandAt(order) - 70; // 還有十幾秒才靠岸
const did = (g, ...things) => { for (const what of things) g.state.done[what] = true; };
const all = (g) => did(g, ...GOALS.map(([what]) => what), "trade:sapling", "read");
const lay = (g, cells) => { g.state.bag.plate = cells.length; for (const cell of cells) g.lay(cell); };

function cozy(g) { // 蓋好的家：每一種東西都有
  lay(g, ["-1,0", "1,0", "-3,0", "-1,1", "1,1", "-3,1", "-1,2", "1,2", "-3,2"]);
  Object.assign(g.state.bag, { sapling: 2, seed: 3, lamppost: 2, rug: 1, radio: 1, fence: 9 });
  g.plant("-1,1");
  g.plant("1,1");
  for (const cell of ["-3,0", "-3,1", "-1,2"]) g.sow(cell);
  g.state.crops[0].wait = 0;  // 一株可以收成、一株長到一半、一株還沒澆水
  g.state.crops[1].wait = 60;
  g.decorate("-3,2", "lamppost");
  g.decorate("1,2", "lamppost");
  g.decorate("-1,0", "rug");
  g.decorate("1,0", "radio");
  for (const cell of g.state.plates) for (const side of Object.keys(SIDES)) if (!(side === "b" && cell.endsWith(",0")) && !g.state.plates.includes(nextTo(cell, side))) g.fence(`${cell}/${side}`);
}

function villa(g) { // 蓋了一間六格大的屋子：一扇門、四扇窗、中間一道隔牆
  lay(g, ["-1,0", "1,0", "-3,0", "-1,1", "-3,1", "-1,2", "-3,2", "1,1", "1,2", "-1,3", "-3,3"]);
  Object.assign(g.state.bag, { door: 2, window: 4, wall: 5, roof: 6, sapling: 2, lamppost: 1, rug: 1, radio: 1, cherry: 1, lantern: 1 });
  for (const [edge, item] of [["-1,1/b", "door"], ["-3,1/b", "window"], ["-3,1/l", "window"], ["-3,2/l", "wall"], ["-3,3/l", "wall"], ["-3,3/f", "window"], ["-1,3/f", "wall"], ["-1,3/r", "wall"], ["-1,2/r", "window"], ["-1,1/r", "wall"], ["-3,2/f", "door"]]) g.wall(edge, item);
  for (const cell of ["-3,1", "-1,1", "-3,2", "-1,2", "-3,3", "-1,3"]) g.roof(cell);
  g.plant("1,2");
  g.decorate("1,0", "lamppost");
  g.decorate("-3,1", "radio");
  g.decorate("-1,2", "rug");
  g.decorate("-3,3", "cherry");
}

export const STARTS = [
  { id: "wake", name: "剛醒來", note: "和第一次玩一樣", set() {} },
  { id: "first", name: "第一座島靠岸前", note: "鋪好一格地基，手上有一顆琥珀", set(g) {
    lay(g, ["-1,0"]);
    Object.assign(g.state.bag, { stone: 5, ice: 1, amber: 1 });
    did(g, "amber", "hook", "build");
    g.state.amber.ripe = 0;
    g.state.s = before(0);
  } },
  { id: "second", name: "第二座島靠岸前", note: "種了一棵樹，讀過第一塊石碑。第一次看到聚落", set(g) {
    lay(g, ["-1,0", "1,0"]);
    Object.assign(g.state.bag, { sapling: 1 });
    g.plant("1,0");
    Object.assign(g.state.bag, { stone: 24, iron: 4, ice: 3, amber: 5, seed: 3 });
    all(g);
    g.read(0);
    g.state.s = before(1);
  } },
  { id: "home", name: "家已經蓋好", note: "兩棵樹、三塊農地、燈柱、圍欄和裝飾", set(g) {
    cozy(g);
    Object.assign(g.state.bag, { stone: 30, iron: 6, ice: 5, amber: 8, seed: 2, fruit: 2 });
    all(g);
    for (const n of [0, 1]) g.read(n);
    g.state.s = islandAt(1) + 260;
  } },
  { id: "rain", name: "光雨開始前", note: "約 15 秒後下雨。三塊農地都還沒澆水", set(g) {
    cozy(g);
    for (const crop of g.state.crops) crop.wait = null;
    Object.assign(g.state.bag, { stone: 30, iron: 6, ice: 5, amber: 8, seed: 2, fruit: 2 });
    all(g);
    for (const n of [0, 1]) g.read(n);
    g.state.amber.ripe = 0;
    g.state.s = RAIN.from - 68;
  } },
  { id: "kun", name: "鯤游近之前", note: "第二輪，約 15 秒後從底下游上來。第一輪只會從左邊遠處經過", set(g) {
    cozy(g);
    all(g);
    for (const n of [0, 1, 2]) g.read(n);
    Object.assign(g.state.bag, { stone: 30, iron: 6, ice: 5, amber: 8, seed: 2, fruit: 2 });
    g.state.s = ROUTE.loop * KUN.near + KUN.from - 68;
  } },
  { id: "stir", name: "空間亂流開始前", note: "約 10 秒後看得到，再 15 秒進到亂流裡", set(g) {
    cozy(g);
    all(g);
    for (const n of [0, 1, 2]) g.read(n);
    Object.assign(g.state.bag, { stone: 30, iron: 6, ice: 5, amber: 8, seed: 2, fruit: 2 });
    g.state.s = STIR.loops * ROUTE.loop + STIR.warn - 45;
  } },
  { id: "pets", name: "養了動物的家", note: "甲板上兩隻動物，背包裡還有一隻。下一座島也有一隻可以帶回家", set(g) {
    cozy(g);
    all(g);
    for (const n of [0, 1, 2, 3]) g.read(n);
    for (const n of [1, 2, 3]) { g.state.bag.amber = 9; g.catch(n); }
    g.release();
    g.release();
    Object.assign(g.state.bag, { stone: 30, iron: 6, ice: 5, amber: 8, seed: 2, fruit: 2 });
    g.state.s = before(4);
  } },
  { id: "house", name: "自己蓋的屋子", note: "六格大，有門、窗和屋頂。材料還有很多，可以改格局", set(g) {
    villa(g);
    all(g);
    for (const n of [0, 1, 2]) g.read(n);
    Object.assign(g.state.bag, { stone: 60, iron: 12, ice: 9, amber: 8, twig: 60, seed: 2 });
    g.state.s = islandAt(1) + 260;
  } },
  { id: "fish", name: "有釣竿和玻璃缸的家", note: "一棵長大的樹，另一棵的養分也夠了。站在邊緣面向外面就能拋竿", set(g) {
    cozy(g);
    Object.assign(g.state.bag, { rod: 1, bowl: 1, fishA: 1, fishB: 1, plate: 1 });
    for (const fish of ["fishA", "fishB"]) g.meet(fish);
    g.lay("-3,3");
    g.decorate("-3,3", "bowl");
    g.stock("-3,3");
    g.stock("-3,3");
    all(g);
    for (const n of [0, 1, 2]) g.read(n);
    Object.assign(g.state.bag, { fruit: 3, ice: 2 });
    g.grow("-1,1");
    Object.assign(g.state.bag, { stone: 30, iron: 6, ice: 5, amber: 8, seed: 2, fruit: 3, twig: 12 });
    g.state.s = islandAt(1) + 260;
  } },
  { id: "last", name: "只差一個符文", note: "第十座島靠岸前，讀完石碑就能看到結束的演出", set(g) {
    cozy(g);
    Object.assign(g.state.bag, { stone: 30, iron: 6, ice: 5, amber: 8, tank: 2, fruit: 2 });
    all(g);
    for (let n = 0; n < RECORDS.length - 1; n++) g.read(n);
    g.state.s = before(RECORDS.length - 1);
  } },
];

// 回傳存檔的文字；沒有這個開始點就是 null
export function startAt(id) {
  const start = STARTS.find((one) => one.id === id);
  if (!start) return null;
  const g = createGame();
  start.set(g);
  g.state.air = g.airMost;
  return g.save();
}
