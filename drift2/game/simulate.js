// 用真正的規則，快速算出一位玩家會在幾分幾秒做到什麼。給調整頁（tune/）和測試用，不碰畫面
import { ITEMS, RECIPES, SPECIAL, UNITS } from "./items.js";
import { PLAN, ROUTE, SLOW_FROM, STAY } from "./plan.js";
import { KUN } from "./kun.js";
import { RAIN, weatherAt } from "./rain.js";
import { STIR, piecesIn } from "./turbulence.js";
import { RULES, createGame } from "./rules.js";
import { SKILLS } from "./skills.js";

// 模擬的玩家會蓋的小屋：兩格大，一扇門、一扇窗、四面牆、兩片屋頂
const HUT = [["wall", "1,1/b", "door"], ["wall", "1,1/l", "window"], ["wall", "1,1/r", "wall"], ["wall", "1,2/l", "wall"], ["wall", "1,2/r", "wall"], ["wall", "1,2/f", "wall"], ["roof", "1,1"], ["roof", "1,2"]];

// 假設的玩家：這幾個是猜的，不是遊戲裡的數值
export const HABITS = { hookEvery: 10, visit: 60 }; // 幾秒勾到一塊、在一座島上待多久
const SIGHTS = { manta: "發光生物飛過", river: "星帶", ring: "巨環", dark: "極暗區域", jelly: "水母群", ruin: "哥德城", kun: "鯤游過", stir: "空間亂流" };
const WEATHER = { rain: "下起光雨", clear: "雨停，放晴" };
export const REPEAT = ["hook", "feed", "amber", "water", "harvest", "eat"];
const STEP = 0.1, EVERY = 5; // 每步幾秒、每幾秒記一次數量

export function simulate(seconds, habits = HABITS) {
  const game = createGame(), { state } = game, events = [], samples = [];
  const tell = (t, kind, text) => events.push({ t, kind, text });
  const stops = [];
  for (let loop = 0; loop * ROUTE.loop < seconds * ROUTE.speed + ROUTE.loop; loop++) PLAN.forEach(({ kind, at, first }, n) => stops.push({ kind, s: loop * ROUTE.loop + (!loop && first ? first : at), key: `${loop}:${n}` }));
  for (let s = RAIN.from; s < seconds * ROUTE.speed + ROUTE.loop; s += ROUTE.loop) stops.push({ kind: "rain", s }, { kind: "clear", s: s + RAIN.to - RAIN.from });
  for (let s = KUN.from; s < seconds * ROUTE.speed + ROUTE.loop; s += ROUTE.loop) stops.push({ kind: "kun", s });
  for (let s = STIR.loops * ROUTE.loop + STIR.from; s < seconds * ROUTE.speed + ROUTE.loop; s += ROUTE.loop) stops.push({ kind: "stir", s });
  stops.sort((a, b) => a.s - b.s);
  let next = 0, isles = 0, docked = null, since = 0, free = 8, hooked = 0, lastHook = 0, group = 0, nth = 0; // free：手上的事做到什麼時候
  const act = (t, kind, takes, text) => { free = t + takes; tell(t, kind, text); };

  for (let i = 0; i * STEP <= seconds; i++) {
    const t = i * STEP;
    game.tick(STEP, true, weatherAt(state.s).rain);
    game.flush();
    if (i % Math.round(EVERY / STEP) === 0) samples.push({ t, amber: game.count("amber"), stone: game.count("stone"), ice: game.count("ice"), radius: game.airRadius });

    // 漂流：看到島就慢下來靠岸，其他的直接漂過去
    if (!docked) {
      const isle = stops.slice(next).find((p) => p.kind === "island"), gap = isle ? isle.s - state.s : Infinity;
      state.s += STEP * (gap < SLOW_FROM ? Math.max(0.16, Math.sqrt(Math.max(gap, 0) / SLOW_FROM) * ROUTE.speed) : ROUTE.speed);
      while (stops[next] && stops[next].s <= state.s + 0.05) {
        const stop = stops[next++];
        game.meet(stop.kind); // 看到鯤和光雨，各得一點
        if (WEATHER[stop.kind]) { tell(t, stop.kind, WEATHER[stop.kind]); continue; }
        if (stop.kind !== "island") { tell(t, "sight", SIGHTS[stop.kind]); continue; }
        docked = stop.key;
        isles++;
        since = t;
        free = Math.max(free, t + 12); // 走上島、找到箱子
        tell(t, "dock", "靠岸");
        break;
      }
    }
    if (t < free) continue;
    const skill = ["rope", "sap", "bough", "lung", "winch", "pair"].find((id) => !game.whyNoSkill(id)); // 學得了就學，先便宜的
    if (skill) { game.learn(skill); act(t, "learn", 4, `學會「${SKILLS[skill].name}」`); continue; }

    if (docked) { // 在島上：開箱、讀石碑、換東西，待夠了就回去
      if (game.open(docked, isles > 1)) { act(t, "chest", 8, "打開資源箱"); continue; }
      if (game.read(isles - 1)?.fresh) { act(t, "read", 12, `讀石碑，找到第 ${state.read.length} 個符文`); continue; }
      if (game.eat()) { act(t, "eat", 1, "吃果實，走路變快"); continue; }
      const offers = t - since < habits.visit ? game.offers(docked).filter((o) => o.ok) : [], pick = offers.find((o) => o.item === "sapling") ?? offers.find((o) => o.item === "tank") ?? offers.find((o) => o.pay === "fruit") ?? (game.count("amber") > 0 && state.saplings.length ? offers.find((o) => ITEMS[o.item].deco) : null);
      if (pick) { game.buy(docked, pick.item); act(t, "trade", 4, `用 ${pick.price} ${UNITS[pick.pay]}換${ITEMS[pick.item].name}`); continue; }
      if (t - since < habits.visit) continue;
      if (t - since < habits.visit + STAY && game.count("sapling")) { // 回到漂浮物上種樹，等它自己漂走
        if (settle(t)) continue;
      }
      tell(t, "leave", "離開島");
      docked = null;
      continue;
    }
    if (settle(t)) continue;
    const plot = state.crops.find((c) => c.wait === 0) ?? state.crops.find((c) => c.wait === null && game.count("ice"));
    if (plot) { act(t, plot.wait === 0 ? "harvest" : "water", 3, plot.wait === 0 ? `收成 ${RULES.fruits} 個果實` : "用一塊冰澆水"); game.harvest(plot.cell) || game.water(plot.cell); continue; }
    if (game.canFeed()) { game.feed(); act(t, "feed", 2, "餵樹一塊冰"); continue; }
    // 勾索：一次一塊，只勾得到已經漂到身邊的
    const here = Math.floor(state.s / ROUTE.flotsamEvery);
    if (here !== group) { group = here; nth = 0; } // 錯過的就漂走了
    if (t - lastHook < habits.hookEvery || nth >= piecesIn(group)) continue;
    const { kind } = game.hook(`${group}:${nth++}`);
    hooked++;
    lastHook = t;
    act(t, SPECIAL.kinds[kind] ? "find" : "hook", 2, `勾到${(SPECIAL.kinds[kind] ?? ITEMS[kind]).name}`);
  }

  function settle(t) { // 在漂浮物上能做的事
    if (state.amber.ripe) { game.pick(); act(t, "amber", 3, "採下琥珀"); return true; }
    const used = [...state.saplings, ...[...state.deco, ...state.crops].map((d) => d.cell)], spare = state.plates.find((c) => !used.includes(c));
    if (spare && game.count("sapling")) { game.plant(spare); act(t, "plant", 3, `種下樹苗，氧氣範圍變成 ${game.airRadius} 公尺`); return true; }
    if (spare && state.saplings.length && game.count("seed")) { game.sow(spare); act(t, "sow", 3, "種下種子"); return true; }
    if (!spare && game.canPlace("plate")) { game.lay(`1,${state.plates.length}`); act(t, "build", 3, `用 ${RECIPES.plate.needs.stone} 塊石頭鋪地基`); return true; }
    const part = HUT[state.walls.length + state.roofs.length];
    if (part && state.plates.includes("1,2") && game[part[0]](...part.slice(1))) { act(t, "build", 3, state.roofs.length === 2 ? "第一間小屋蓋好了" : `小屋：裝上${ITEMS[part[2] ?? "roof"].name}`); return true; }
    const young = state.roofs.length === 2 && state.saplings.find((c) => !game.whyNoGrow(c));
    if (young && game.grow(young)) { act(t, "grow", 3, `讓樹苗長成大樹，氧氣範圍變成 ${game.airRadius} 公尺`); return true; }
    return false;
  }
  return { events, samples, hooked, state };
}

// 一串結果裡，最久沒有新事情發生的一段。勾碎片、餵樹、採琥珀是重複的事，不算
export function longestGap(events, seconds) {
  const main = events.filter((e) => !REPEAT.includes(e.kind)), times = [{ t: 0, text: "開始" }, ...main, { t: seconds, text: "結束" }];
  let best = { long: 0 };
  for (let i = 1; i < times.length; i++) {
    const long = times[i].t - times[i - 1].t;
    if (long > best.long) best = { long, from: times[i - 1], to: times[i] };
  }
  return best;
}
