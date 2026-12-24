// 遊戲規則：背包、樹和琥珀、氧氣、交易、合成、存檔。不碰畫面，用 node 就能測（tools/test-game.mjs）
// 所有時間的單位是秒，長度是公尺
import { ANIMALS, animalOn } from "./animals.js";
import { dice } from "./dice.js";
import { catchOf } from "./fish.js";
import { ACROSS, SIDES, held, mirror, nextTo, wallAt } from "./house.js";
import { DRIFTING, GROW, ITEMS, RECIPES, SPECIAL, TRADES } from "./items.js";
import { MEET, earned, mend, power, spent, whyNot } from "./skills.js";
import { RECORDS } from "./story.js";

export const RULES = {
  amberEvery: 80,   // 樹多久結一顆琥珀
  amberMost: 3,     // 樹上最多同時掛幾顆，滿了就先不長
  amberStart: 1,    // 醒來時樹上已經有幾顆
  twigMost: 8,      // 採一顆琥珀，最多一起拿到幾根枝條。主樹一根，每多一棵樹多一根，長大的再多一根
  iceBoost: 40,     // 餵一塊冰，少等幾秒
  airRadius: 15,    // 主樹的氧氣範圍
  airPerSapling: 5, // 每多一棵樹，範圍大多少
  airPerGrown: 3,   // 一棵樹苗長大，範圍再大多少
  airPerRune: 2,    // 每找到一個符文，範圍大多少
  air: 25,          // 離開範圍可以撐多久。拿遠處的箱子，來回大約有 11 到 16 秒在範圍外（島嶼預覽頁量得到）
  airPerSaplingTime: 5, // 每多一棵樹，多撐多久。樹主要是加大範圍，想撐久一點靠氧氣瓶
  airPerTank: 15,   // 身上每多一個氧氣瓶，多撐多久
  airRefill: 6,     // 回到範圍裡，多久補滿
  airLow: 0.4,      // 剩下幾成時提醒
  cropTime: 180,    // 作物澆過水後，多久可以收成
  fruits: 1,        // 一次收成幾個果實
  mealTime: 60,     // 吃一個果實，走路變快多久。在氧氣範圍裡不會用掉
  mealPace: 1.25,   // 吃了以後，走路是平常的幾倍快
  catchFirst: 1,    // 抓第一隻動物要幾顆琥珀，之後每多一隻貴一顆
  catchMost: 5,     // 最貴幾顆
  bowlMost: 3,      // 一個玻璃缸最多養幾隻星魚
  petsOut: 6,       // 甲板上最多同時幾隻，其他的留在琥珀裡
  rainAmber: 2,     // 下光雨時，琥珀長得是平常的幾倍快
  rainWets: 0.5,    // 光雨下到幾成時，作物會自己澆到水
};
export { SIDES, dice, nextTo };

const VERSION = 1;

const fresh = () => ({
  version: VERSION,
  s: 0,                  // 漂了多遠
  bag: {},               // 物品 → 數量
  amber: { ripe: RULES.amberStart, wait: RULES.amberEvery },
  air: RULES.air,
  saplings: [],          // 種在哪一格
  grown: [],             // 哪幾格的樹苗長大了
  plates: [],            // 鋪在哪一格
  deco: [],              // { item, cell }。玻璃缸多一個 fish：裡面養了哪幾隻
  fences: [],            // 裝在哪一格的哪一邊
  walls: [],             // { edge, item }：裝在哪一邊、是牆還是窗還是門
  roofs: [],             // 蓋在哪一格
  crops: [],             // { cell, wait }：wait 是還要幾秒才能收成，null 是還沒澆水
  meal: 0,               // 走路變快還剩幾秒
  opened: {},            // 開過的資源箱，用島的 key 記
  bought: {},            // 島的 key → 物品 → 換了幾個
  taken: {},             // 勾走的碎片
  read: [],              // 讀過第幾段紀錄（從 0 開始），一段一個符文
  late: {},              // 第十座以後的島：第幾座 → 補上漏讀的第幾段
  pets: [],              // 抓到的動物 { order, kind, at }：第幾座島抓的、哪一種、在哪裡（bag 剛抓到、deck 甲板上、kept 收在琥珀裡）
  fished: 0,             // 釣到過幾次
  met: [],               // 遇見過哪幾種新東西，名稱見 skills.js 的 MEET
  skills: [],            // 學會了藍圖上的哪幾項，照學的順序
  done: {},              // 第一次做到的事
});

// 第 order 座島的石碑是第幾段紀錄。前十座照順序；之後的島補上漏讀的，都讀過了就是 -1
const recordAt = (state, order) => (!Number.isInteger(order) || order < 0 ? -1 : order < RECORDS.length ? order : state.late[order] ?? RECORDS.findIndex((_, i) => !state.read.includes(i)));

const longest = (state) => RULES.air + state.saplings.length * RULES.airPerSaplingTime + (state.bag.tank ?? 0) * RULES.airPerTank + power(state, "lung");

export function createGame(saved) {
  const state = load(saved);
  let events = [];
  const tell = (type, more = {}) => events.push({ type, ...more });
  const first = (what) => { if (!state.done[what]) { state.done[what] = true; tell("first", { what }); } };
  const count = (item) => state.bag[item] ?? 0;
  function give(item, n = 1) {
    if (!ITEMS[item] || !(n > 0)) return;
    state.bag[item] = count(item) + n;
    tell("got", { item, n });
  }
  const has = (needs) => Object.entries(needs).every(([item, n]) => count(item) >= n);
  function take(needs) {
    if (!has(needs)) return false;
    for (const [item, n] of Object.entries(needs)) if (!(state.bag[item] -= n)) delete state.bag[item];
    return true;
  }

  const game = {
    state, count, has,
    // 學會的本事改變的數字
    get amberMost() { return RULES.amberMost + power(state, "bough"); },
    power: (field) => power(state, field),
    // 藍圖：點數從石碑和第一次遇見的東西來
    get points() { return earned(state) - spent(state); },
    meet(what) { // 第一次遇見才回傳 true
      if (!MEET.includes(what) || state.met.includes(what)) return false;
      state.met.push(what);
      tell("met", { what });
      return true;
    },
    whyNoSkill: (id) => whyNot(state, id),
    learn(id) {
      if (whyNot(state, id)) return false;
      state.skills.push(id);
      first("learn");
      return true;
    },
    unlearn() { // 全部退回點數，重新選
      if (!state.skills.length) return false;
      state.skills = [];
      state.air = Math.min(state.air, longest(state));
      return true;
    },
    get airMost() { return longest(state); },
    get airRadius() { return RULES.airRadius + state.saplings.length * RULES.airPerSapling + state.grown.length * RULES.airPerGrown + state.read.length * RULES.airPerRune; },

    // 每一格呼叫一次。breathing：在不在氧氣範圍裡；rain：光雨多大，0 到 1。回傳這段時間發生的事
    tick(dt, breathing, rain = 0) {
      const { amber } = state;
      if (rain >= RULES.rainWets) {
        const dry = state.crops.filter((crop) => crop.wait === null && !state.roofs.includes(crop.cell)); // 屋頂下淋不到雨
        for (const crop of dry) crop.wait = RULES.cropTime;
        if (dry.length) tell("rained", { n: dry.length });
      }
      for (let left = dt * (1 + (RULES.rainAmber - 1) * rain) * (1 + power(state, "sap")); amber.ripe < game.amberMost && left > 0;) {
        const step = Math.min(left, amber.wait);
        amber.wait -= step;
        left -= step;
        if (amber.wait <= 1e-9) {
          amber.ripe++;
          amber.wait = RULES.amberEvery;
          tell("ripe", { ripe: amber.ripe });
        }
      }
      for (const crop of state.crops) if (crop.wait > 0 && !(crop.wait = Math.max(0, crop.wait - dt))) tell("grown", { cell: crop.cell });
      if (!breathing && state.meal > 0 && !(state.meal = Math.max(0, state.meal - dt))) tell("mealOver");
      const was = state.air, most = game.airMost;
      if (state.done.finale) breathing = true; // 結束以後黑霧退開了，走到哪裡都不耗氧
      state.air = breathing ? Math.min(most, was + most * dt / RULES.airRefill) : Math.max(0, was - dt);
      if (!breathing && was > most * RULES.airLow && state.air <= most * RULES.airLow) tell("airLow", { left: state.air });
      if (!breathing && was > 0 && state.air === 0) tell("airOut");
      return game.flush();
    },
    flush() { const out = events; events = []; return out; },

    // 樹
    pick() {
      const n = state.amber.ripe;
      if (!n) return 0;
      state.amber.ripe = 0;
      give("amber", n);
      give("twig", n * Math.min(1 + state.saplings.length + state.grown.length, RULES.twigMost));
      first("amber");
      return n;
    },
    canFeed: () => state.amber.ripe < game.amberMost && count("ice") > 0,
    feed() { // 餵冰
      if (!game.canFeed() || !take({ ice: 1 })) return false;
      state.amber.wait = Math.max(0.01, state.amber.wait - RULES.iceBoost);
      first("feed");
      return true;
    },

    // 漂流的碎片：key 是第幾塊，內容由 key 決定
    hook(key) {
      if (state.taken[key]) return null;
      const { kind, gives, name } = drifting(key);
      state.taken[key] = 1;
      if (name) tell("found", { kind, name });
      for (const [item, n] of Object.entries(gives)) give(item, n);
      first("hook");
      return { kind, gives };
    },
    // 很久以前漂過去的碎片不用再記
    forget(keep) { for (const key of Object.keys(state.taken)) if (!keep(key)) delete state.taken[key]; },

    // 島上
    open(island, far = false) { // far：放在遠處的箱子，裡面有氧氣瓶
      if (state.opened[island]) return null;
      state.opened[island] = 1;
      const random = dice("chest" + island), gifts = { stone: 4 + Math.floor(random() * 4), seed: 1 };
      gifts[random() < 0.5 ? "iron" : "ice"] = 2;
      if (far) gifts.tank = 1;
      for (const [item, n] of Object.entries(gifts)) give(item, n);
      first("chest");
      return gifts;
    },
    offers(island) {
      const random = dice("trade" + island), pool = [...TRADES.extra], extra = [];
      while (extra.length < TRADES.extras && pool.length) extra.push(pool.splice(Math.floor(random() * pool.length), 1)[0]);
      return [...TRADES.basic.filter((o) => !o.after || state.done[o.after]), ...extra].map((o) => {
        const left = o.limit - (state.bought[island]?.[o.item] ?? 0);
        const price = o.first && !state.done["trade:" + o.item] ? o.first : o.price;
        const pay = o.pay ?? "amber";
        return { item: o.item, price, pay, limit: o.limit, left, ok: left > 0 && count(pay) >= price };
      });
    },
    buy(island, item) {
      const offer = game.offers(island).find((o) => o.item === item);
      if (!offer?.ok || !take({ [offer.pay]: offer.price })) return false;
      (state.bought[island] ??= {})[item] = (state.bought[island][item] ?? 0) + 1;
      give(item);
      state.done["trade:" + item] = true;
      if (item === "sapling") first("trade"); // 引導和第一座島都在等這一件
      return true;
    },

    // 讀石碑：order 是第幾座島。第一次讀才拿到符文；漏掉的石碑，第十座以後的島補得回來
    read(order) {
      const n = recordAt(state, order), record = RECORDS[n];
      if (!record) return null;
      const fresh = !state.read.includes(n);
      if (fresh) {
        state.read.push(n);
        if (n !== order) state.late[order] = n;
        first("read");
      }
      return { ...record, fresh };
    },

    // 符文都找齊了，還沒看過結束的演出
    get ready() { return state.read.length >= RECORDS.length && !state.done.finale; },
    finish() {
      if (!game.ready) return false;
      first("finale");
      return true;
    },

    make(item) {
      const recipe = RECIPES[item];
      if (!recipe || !take(recipe.needs)) return false;
      give(item, recipe.makes);
      first("make");
      return true;
    },

    // 釣竿：做一支就一直能用。拋竿、等、咬餌在 fish.js
    canRod: () => !count("rod") && has(RECIPES.rod.needs),
    landed() { // 釣上來了。回傳釣到什麼
      const what = catchOf(state.fished++);
      if (SPECIAL.kinds[what]) {
        const { name, gives } = SPECIAL.kinds[what];
        tell("found", { kind: what, name, fished: true });
        for (const [item, n] of Object.entries(gives)) give(item, n);
      } else give(what);
      game.meet(what);
      first("fish");
      return what;
    },

    save: () => JSON.stringify(state),
  };
  // 鋪地基和種樹：哪些格子能用由畫面那邊決定，這裡只管材料和重複
  const at = (list, cell) => list.includes(cell);
  const bare = (cell) => at(state.plates, cell) && !at(state.saplings, cell) && ![...state.deco, ...state.crops].some((d) => d.cell === cell); // 有地基，上面沒有東西
  // 有現成的就用現成的，沒有就照配方直接拼一個
  game.canPlace = (item) => count(item) > 0 || (!!RECIPES[item] && has(RECIPES[item].needs));
  const spend = (item) => take(count(item) ? { [item]: 1 } : RECIPES[item]?.needs ?? { [item]: 1 });
  game.lay = (cell) => {
    if (at(state.plates, cell) || !spend("plate")) return false;
    state.plates.push(cell);
    for (const side of Object.keys(SIDES)) { // 新地基接在圍欄外面：拆下來還給玩家，路才不會被擋住
      const old = state.fences.indexOf(`${nextTo(cell, side)}/${ACROSS[side]}`);
      if (old < 0) continue;
      state.fences.splice(old, 1);
      give("fence");
    }
    first("build");
    return true;
  };
  game.plant = (cell) => {
    if (!bare(cell) || at(state.roofs, cell) || !take({ sapling: 1 })) return false; // 屋頂下長不高
    state.saplings.push(cell);
    first("plant");
    return true;
  };
  game.decorate = (cell, item) => {
    if (!ITEMS[item]?.deco || !bare(cell) || (ITEMS[item].tall && at(state.roofs, cell)) || !spend(item)) return false;
    state.deco.push(item === "bowl" ? { item, cell, fish: [] } : { item, cell });
    return true;
  };
  // 玻璃缸：把背包裡的星魚放進去，先放缸裡還沒有的那一種
  const bowl = (cell) => state.deco.find((d) => d.cell === cell && d.item === "bowl");
  const nextFish = (cell) => { const mine = Object.keys(ITEMS).filter((i) => ITEMS[i].fish && count(i)); return mine.find((i) => !bowl(cell).fish.includes(i)) ?? mine[0]; };
  game.canStock = (cell) => !!bowl(cell) && bowl(cell).fish.length < RULES.bowlMost && !!nextFish(cell);
  game.stock = (cell) => {
    if (!game.canStock(cell)) return null;
    const fish = nextFish(cell);
    take({ [fish]: 1 });
    bowl(cell).fish.push(fish);
    first("stock");
    return fish;
  };
  // 樹苗長大：玩家決定。上下左右有屋頂就長不開；長大以後，那幾格也不能再蓋屋頂
  const around = (cell) => Object.keys(SIDES).map((side) => nextTo(cell, side));
  const shaded = (cell) => around(cell).some((c) => at(state.grown, c));
  // 不能長大的原因：none 這裡沒有樹苗、grown 已經長大了、roof 旁邊有屋頂、food 養分不夠。可以長大就是 null
  game.whyNoGrow = (cell) => (!at(state.saplings, cell) ? "none" : at(state.grown, cell) ? "grown" : around(cell).some((c) => at(state.roofs, c)) ? "roof" : has(GROW) ? null : "food");
  game.grow = (cell) => {
    if (game.whyNoGrow(cell) || !take(GROW)) return false;
    state.grown.push(cell);
    first("grow");
    return true;
  };
  // 農地：種下、用冰澆水、收成。收成後留在原地，再澆水就會再長
  const crop = (cell) => state.crops.find((c) => c.cell === cell);
  game.sow = (cell) => {
    if (!bare(cell) || !take({ seed: 1 })) return false;
    state.crops.push({ cell, wait: null });
    first("sow");
    return true;
  };
  game.water = (cell) => {
    const c = crop(cell);
    if (c?.wait !== null || !take({ ice: 1 })) return false;
    c.wait = RULES.cropTime;
    return true;
  };
  game.harvest = (cell) => {
    const c = crop(cell);
    if (c?.wait !== 0) return false;
    c.wait = null;
    give("fruit", RULES.fruits);
    first("harvest");
    return true;
  };
  // 動物：抓到就變成琥珀標本，回家放出來養。不會餓，也不會不見
  game.animalAt = (order) => (state.pets.some((p) => p.order === order) ? null : animalOn(order)); // 這座島上還沒抓的
  Object.defineProperty(game, "catchPrice", { get: () => Math.min(RULES.catchMost, RULES.catchFirst + state.pets.length) });
  game.canCatch = (order) => !!game.animalAt(order) && count("amber") >= game.catchPrice;
  game.catch = (order) => {
    if (!game.canCatch(order) || !take({ amber: game.catchPrice })) return null;
    const pet = { order, kind: animalOn(order), at: "bag" };
    state.pets.push(pet);
    game.meet(pet.kind);
    first("catch");
    return pet;
  };
  game.petsAt = (at, kind = null) => state.pets.filter((p) => p.at === at && (!kind || p.kind === kind));
  // 放一隻到甲板上：剛抓的優先。甲板滿了，最早放出來的那隻先回到琥珀裡
  game.release = (kind = null) => {
    const next = game.petsAt("bag", kind)[0] ?? game.petsAt("kept", kind)[0], deck = game.petsAt("deck");
    if (!next) return null;
    const back = deck.length >= RULES.petsOut ? deck[0] : null;
    if (back) back.at = "kept";
    next.at = "deck";
    state.pets.push(...state.pets.splice(state.pets.indexOf(next), 1)); // 排到最後，之後才會輪流
    first("release");
    return { next, back };
  };
  // 收一隻回琥珀裡，留在家裡，隨時可以再放出來
  game.keepPet = (kind) => {
    const pet = game.petsAt("deck", kind)[0];
    if (pet) pet.at = "kept";
    return pet ?? null;
  };
  // 吃果實：走路變快一陣子。不吃也沒有壞處
  game.canEat = () => state.meal <= 0 && count("fruit") > 0;
  game.eat = () => {
    if (!game.canEat() || !take({ fruit: 1 })) return false;
    state.meal = RULES.mealTime;
    return true;
  };
  // 圍欄只裝在外圍的邊
  game.canFence = (edge) => { const [cell, side] = edge.split("/"); return !!SIDES[side] && at(state.plates, cell) && !at(state.plates, nextTo(cell, side)) && !at(state.fences, edge) && !wallAt(state.walls, edge); };
  game.fence = (edge) => {
    if (!game.canFence(edge) || !spend("fence")) return false;
    state.fences.push(edge);
    return true;
  };

  // 牆、窗、門：裝在任何一邊，兩格中間也可以。原本有圍欄就拆下來還給玩家
  game.canWall = (edge) => { const [cell, side] = edge.split("/"); return !!SIDES[side] && at(state.plates, cell) && !wallAt(state.walls, edge); };
  game.wall = (edge, item) => {
    if (!ITEMS[item]?.wall || !game.canWall(edge) || !spend(item)) return false;
    state.walls.push({ edge, item });
    for (const one of [edge, mirror(edge)]) if (at(state.fences, one)) { state.fences.splice(state.fences.indexOf(one), 1); give("fence"); }
    first("wall");
    return true;
  };
  // 屋頂：旁邊要有牆撐著，樹苗和燈柱上面、長大的樹旁邊不能蓋
  game.canRoof = (cell) => at(state.plates, cell) && !shaded(cell) && !at(state.roofs, cell) && !at(state.saplings, cell) && !state.deco.some((d) => d.cell === cell && ITEMS[d.item].tall) && held(state.walls, [...state.roofs, cell]).includes(cell);
  // 現在哪裡都不能蓋屋頂的原因：full 都蓋滿了、wall 旁邊沒有牆、tall 有牆的地方種了樹、立了燈柱，或旁邊是大樹
  game.whyNoRoof = () => {
    const left = state.plates.filter((cell) => !at(state.roofs, cell));
    return !left.length ? "full" : left.some((cell) => held(state.walls, [...state.roofs, cell]).includes(cell)) ? "tall" : "wall";
  };
  game.roof = (cell) => {
    if (!game.canRoof(cell) || !spend("roof")) return false;
    state.roofs.push(cell);
    first("roof");
    return true;
  };
  // 拆掉：整個收回背包，馬上可以再裝。what 是 wall、fence、roof、thing（格子上的裝飾、作物、樹苗），where 是哪一邊或哪一格
  // 回傳 { item, fell }：拆下什麼、跟著收回幾片沒有牆撐著的屋頂。那裡沒有東西就是 null
  game.takeDown = (what, where) => {
    const drop = (list, test) => { const n = list.findIndex(test); return n < 0 ? null : list.splice(n, 1)[0]; };
    let item = null;
    if (what === "wall") item = drop(state.walls, (w) => w === wallAt(state.walls, where))?.item;
    else if (what === "fence") item = drop(state.fences, (edge) => edge === where) && "fence";
    else if (what === "roof") item = drop(state.roofs, (cell) => cell === where) && "roof";
    else if (what === "thing") {
      if (crop(where)?.wait === 0) game.harvest(where); // 長好的先收成
      for (const fish of bowl(where)?.fish ?? []) give(fish);
      if (drop(state.grown, (cell) => cell === where)) for (const [food, n] of Object.entries(GROW)) give(food, n); // 變回樹苗，養分也還給玩家
      item = drop(state.deco, (d) => d.cell === where)?.item ?? (drop(state.crops, (c) => c.cell === where) && "seed") ?? (drop(state.saplings, (cell) => cell === where) && "sapling");
    }
    if (!item) return null;
    give(item);
    const still = held(state.walls, state.roofs), fell = state.roofs.length - still.length;
    state.roofs = still;
    give("roof", fell);
    return { item, fell };
  };
  return game;
}

// 前十分鐘的引導：現在最該做的一件事。都做過了就是 null
export const GOALS = [
  ["amber", "走到樹旁，採下枝頭的琥珀"],
  ["hook",  "看著漂過來的碎片，用勾索拉回來"],
  ["build", "收集 4 塊石頭，在船頭鋪一格地基"],
  ["trade", "等小島靠近，用琥珀在煉金台換樹苗"],
  ["plant", "把樹苗種在地基上"],
];
// docked：正靠著島。order：是第幾座島。都做過了，漂流時就是「漂向下一座島」；看過結束以後是 null
export function goalOf(state, docked = false, order = null) {
  // 靠岸時先帶玩家上島：島邊勾不到碎片，還沒勾過也先去換樹苗
  const goal = GOALS.find(([what]) => !state.done[what] && !(docked && !state.done.trade && (what === "hook" || what === "build"))) ?? null, record = docked ? recordAt(state, order) : -1, unread = record >= 0 && !state.read.includes(record);
  if (unread && state.done.trade) return ["read", "找到島上的石碑，觸碰符文"];
  if (state.read.length >= RECORDS.length && !state.done.finale) return ["finale", "符文都找齊了，回到樹旁觸碰符文"];
  if (goal?.[0] === "build" && (state.bag.stone ?? 0) >= RECIPES.plate.needs.stone) return ["build", "按「建造」，在船頭鋪一格地基"];
  if (goal?.[0] === "plant" && state.bag.sapling) return ["plant", "回到船頭按「建造」，把樹苗種在地基上"];
  if (goal?.[0] === "trade" && docked) return ["trade", "走上島，用琥珀在煉金台換樹苗"];
  if (goal?.[0] === "plant" && !state.bag.sapling) return ["plant", "在煉金台換一株樹苗，種在地基上"];
  if (!goal && !docked && !state.done.finale) return ["drift", "漂向下一座島，找下一塊石碑"];
  return goal;
}

// 第 key 塊碎片是什麼：{ kind, gives }。特別的東西多一個 name
export function drifting(key) {
  const [group, piece] = String(key).split(":").map(Number), turn = (group - SPECIAL.from) / SPECIAL.every;
  if (piece === 0 && turn >= 0 && Number.isInteger(turn)) {
    const kinds = Object.keys(SPECIAL.kinds), kind = kinds[turn % kinds.length], { name, gives: { deco, ...gives } } = SPECIAL.kinds[kind];
    if (deco) { const { item } = TRADES.extra[Math.floor(dice("special" + key)() * TRADES.extra.length)]; gives[item] = deco; }
    return { kind, name, gives };
  }
  const random = dice("drift" + key), total = DRIFTING.reduce((n, d) => n + d.weight, 0);
  let at = random() * total;
  const { kind, gives: [least, most] } = DRIFTING.find((d) => (at -= d.weight) < 0) ?? DRIFTING[0];
  return { kind, gives: { [kind]: least + Math.floor(random() * (most - least + 1)) } };
}

// 讀存檔：壞掉或看不懂的部分用新的補，不讓遊戲打不開
function load(saved) {
  const state = fresh();
  let old;
  try { old = typeof saved === "string" ? JSON.parse(saved) : saved; } catch { return state; }
  if (!old || typeof old !== "object" || old.version !== VERSION) return state;
  const number = (v, least = 0) => typeof v === "number" && Number.isFinite(v) && v >= least;
  const plain = (v) => v && typeof v === "object" && !Array.isArray(v);
  if (number(old.s)) state.s = old.s;
  if (plain(old.bag)) for (const [item, n] of Object.entries(old.bag)) if (Object.hasOwn(ITEMS, item) && Number.isInteger(n) && n > 0) state.bag[item] = n;
  if (Array.isArray(old.read)) state.read = [...new Set(old.read.filter((n) => Number.isInteger(n) && n >= 0 && n < RECORDS.length))];
  // 還沒有藍圖時的存檔：養過的動物、手上和缸裡的星魚，都算遇見過
  const known = [...(Array.isArray(old.met) ? old.met : []), ...(Array.isArray(old.pets) ? old.pets : []).map((p) => p?.kind), ...Object.keys(state.bag), ...(Array.isArray(old.deco) ? old.deco : []).flatMap((d) => (Array.isArray(d?.fish) ? d.fish : []))];
  state.met = MEET.filter((what) => known.includes(what));
  mend(state, old.skills);
  if (plain(old.amber)) {
    if (Number.isInteger(old.amber.ripe) && old.amber.ripe >= 0) state.amber.ripe = Math.min(old.amber.ripe, RULES.amberMost + power(state, "bough"));
    if (number(old.amber.wait)) state.amber.wait = Math.min(old.amber.wait, RULES.amberEvery);
  }
  const cells = (list) => (Array.isArray(list) ? [...new Set(list.filter((c) => typeof c === "string" && /^-?\d+,-?\d+$/.test(c)))] : []);
  state.plates = cells(old.plates);
  state.saplings = cells(old.saplings).filter((c) => state.plates.includes(c));
  const used = new Set(state.saplings);
  for (const d of Array.isArray(old.deco) ? old.deco : []) if (d && ITEMS[d.item]?.deco && state.plates.includes(d.cell) && !used.has(d.cell)) {
    used.add(d.cell);
    state.deco.push({ item: d.item, cell: d.cell });
    if (d.item === "bowl") state.deco.at(-1).fish = (Array.isArray(d.fish) ? d.fish : []).filter((f) => Object.hasOwn(ITEMS, f) && ITEMS[f].fish).slice(0, RULES.bowlMost);
  }
  for (const c of Array.isArray(old.crops) ? old.crops : []) if (c && state.plates.includes(c.cell) && !used.has(c.cell)) {
    used.add(c.cell);
    state.crops.push({ cell: c.cell, wait: number(c.wait) ? Math.min(c.wait, RULES.cropTime) : null });
  }
  state.grown = cells(old.grown).filter((c) => state.saplings.includes(c));
  if (Number.isInteger(old.fished) && old.fished > 0) state.fished = old.fished;
  if (number(old.meal)) state.meal = Math.min(old.meal, RULES.mealTime);
  if (Array.isArray(old.fences)) state.fences = [...new Set(old.fences.filter((e) => typeof e === "string"))].filter((e) => { const [cell, side] = e.split("/"); return Object.hasOwn(SIDES, side) && state.plates.includes(cell) && !state.plates.includes(nextTo(cell, side)); });
  for (const w of Array.isArray(old.walls) ? old.walls : []) if (w && typeof w.edge === "string" && Object.hasOwn(ITEMS, w.item) && ITEMS[w.item].wall) {
    const [cell, side] = w.edge.split("/");
    if (Object.hasOwn(SIDES, side) && state.plates.includes(cell) && !wallAt(state.walls, w.edge)) state.walls.push({ edge: w.edge, item: w.item });
  }
  state.fences = state.fences.filter((edge) => !wallAt(state.walls, edge));
  state.roofs = held(state.walls, cells(old.roofs).filter((c) => state.plates.includes(c) && !Object.keys(SIDES).some((side) => state.grown.includes(nextTo(c, side))) && !state.saplings.includes(c) && !state.deco.some((d) => d.cell === c && ITEMS[d.item].tall)));
  for (const key of ["opened", "taken", "done"]) if (plain(old[key])) for (const k of Object.keys(old[key])) if (old[key][k]) state[key][k] = key === "done" ? true : 1;
  if (plain(old.bought)) for (const [island, items] of Object.entries(old.bought)) if (plain(items)) for (const [item, n] of Object.entries(items)) if (Object.hasOwn(ITEMS, item) && Number.isInteger(n) && n > 0) (state.bought[island] ??= {})[item] = n;
  if (plain(old.late)) for (const [order, n] of Object.entries(old.late)) if (/^\d+$/.test(order) && order >= RECORDS.length && state.read.includes(n)) state.late[order] = n;
  for (const p of Array.isArray(old.pets) ? old.pets : []) if (p && Number.isInteger(p.order) && p.order > 0 && Object.hasOwn(ANIMALS, p.kind) && !state.pets.some((o) => o.order === p.order)) {
    state.pets.push({ order: p.order, kind: p.kind, at: p.at === "bag" ? "bag" : p.at === "deck" && state.pets.filter((o) => o.at === "deck").length < RULES.petsOut ? "deck" : "kept" });
  }
  if (number(old.air)) state.air = Math.min(old.air, longest(state));
  return state;
}
