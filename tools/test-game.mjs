// 測試 drift2/game/ 的遊戲規則：node --test tools/test-game.mjs
import assert from "node:assert/strict";
import { test } from "node:test";
import { GROW, ITEMS, RECIPES, SPECIAL, TRADES } from "../drift2/game/items.js";
import { CATCHES, FISH, FISHING, catchOf, createFishing, waitOf } from "../drift2/game/fish.js";
import { RULES, createGame, drifting, goalOf } from "../drift2/game/rules.js";
import { PLAN, ROUTE } from "../drift2/game/plan.js";
import { RAIN, weatherAt } from "../drift2/game/rain.js";
import { KUN, kunAt } from "../drift2/game/kun.js";
import { held, mirror, nearRoofs, wallAt } from "../drift2/game/house.js";
import { RECORDS } from "../drift2/game/story.js";
import { SKILLS, mostPoints } from "../drift2/game/skills.js";
import { STARTS, startAt } from "../drift2/game/starts.js";
import * as STYLE from "../drift/models/style.js";
import { PRESETS } from "../style/presets.js";
import { readFileSync } from "node:fs";

const startOf = (id) => createGame(startAt(id));
const types = (events) => events.map((e) => e.type);
const run = (game, seconds, breathing = true, dt = 1 / 30) => { const all = []; for (let t = 0; t < seconds; t += dt) all.push(...game.tick(dt, breathing)); return all; };

test("琥珀：醒來就有一顆，最多三顆，採完重新長", () => {
  const g = createGame();
  assert.equal(g.state.amber.ripe, RULES.amberStart);
  run(g, RULES.amberEvery - 1);
  assert.equal(g.state.amber.ripe, 1);
  run(g, 2);
  assert.equal(g.state.amber.ripe, 2);
  run(g, 1000);
  assert.equal(g.state.amber.ripe, RULES.amberMost);
  assert.equal(g.pick(), RULES.amberMost);
  assert.equal(g.count("amber"), RULES.amberMost);
  assert.equal(g.pick(), 0);
});
test("開場的一顆琥珀就換得到第一株樹苗，第二株恢復原價", () => {
  const g = createGame();
  g.pick();
  assert.equal(g.buy("0:1", "sapling"), true);
  g.state.bag.amber = 2;
  assert.equal(g.buy("0:8", "sapling"), false);
  g.state.bag.amber = 3;
  assert.equal(g.buy("0:8", "sapling"), true);
});
test("琥珀：一次過很久和一格一格過，結果一樣", () => {
  const a = createGame(), b = createGame();
  a.tick(130, true);
  run(b, 130);
  assert.equal(a.state.amber.ripe, b.state.amber.ripe);
  assert.ok(Math.abs(a.state.amber.wait - b.state.amber.wait) < 0.1);
});
test("餵冰：沒有冰不行，有冰會提早", () => {
  const g = createGame();
  assert.equal(g.feed(), false);
  g.state.bag.ice = 1;
  assert.equal(g.feed(), true);
  assert.equal(g.count("ice"), 0);
  run(g, RULES.amberEvery - RULES.iceBoost + 0.1);
  assert.equal(g.state.amber.ripe, 2);
});
test("氧氣：範圍內不消耗，離開才倒數，提醒和用完各一次，回來補滿", () => {
  const g = createGame();
  assert.deepEqual(types(run(g, 30)).filter((t) => t.startsWith("air")), []);
  assert.equal(g.state.air, RULES.air);
  assert.deepEqual(types(run(g, RULES.air + 20, false)).filter((t) => t.startsWith("air")), ["airLow", "airOut"]);
  assert.equal(g.state.air, 0);
  run(g, RULES.airRefill + 0.1);
  assert.equal(g.state.air, RULES.air);
});
test("碎片：同一塊每次都一樣，只能勾一次", () => {
  assert.deepEqual(drifting("12:3"), drifting("12:3"));
  const g = createGame(), got = g.hook("12:3");
  assert.deepEqual(g.state.bag, got.gives);
  assert.equal(g.hook("12:3"), null);
  g.forget(() => false);
  assert.deepEqual(g.state.taken, {});
});
test("碎片：石塊最多，每種都會出現", () => {
  const seen = {};
  for (let i = 0; i < 3000; i++) { const { kind, gives } = drifting(i), n = gives[kind]; seen[kind] = (seen[kind] ?? 0) + 1; assert.ok(n >= 1 && n <= 3); }
  assert.ok(seen.stone > seen.ice && seen.ice > seen.iron && seen.iron > 200, JSON.stringify(seen));
});
test("交易：琥珀不夠不能換，有數量上限，每座島固定三種裝飾", () => {
  const g = createGame();
  assert.equal(g.buy("0:1", "sapling"), false);
  g.state.bag.amber = 20;
  assert.equal(g.buy("0:1", "sapling"), true);
  assert.equal(g.buy("0:1", "sapling"), false);
  assert.equal(g.buy("0:8", "sapling"), true);
  assert.equal(g.count("amber"), 16); // 第一株 1 顆，第二株 3 顆
  const offers = g.offers("0:1").map((o) => o.item);
  assert.equal(offers.length, TRADES.basic.filter((o) => !o.after).length + TRADES.extras);
  assert.equal(new Set(offers).size, offers.length);
  assert.deepEqual(offers, createGame().offers("0:1").map((o) => o.item));
  assert.equal(g.buy("0:1", "沒有這種"), false);
});
test("建造：石塊拼石板、鋪一格、種樹，氧氣範圍變大", () => {
  const g = createGame();
  g.state.bag = { stone: 8, sapling: 2, lantern: 1 };
  assert.equal(g.plant("1,0"), false);
  g.flush();
  assert.ok(g.canPlace("plate") && g.lay("1,0")); // 直接用石塊
  assert.deepEqual(g.flush().filter((e) => e.type === "got"), []); // 沒有「拿到石板」
  assert.equal(g.lay("1,0"), false);
  assert.equal(g.count("stone"), 4);
  assert.ok(g.make("plate"));
  assert.equal(g.make("plate"), false);
  assert.equal(g.count("plate"), 1);
  const before = g.airRadius;
  assert.ok(g.plant("1,0"));
  assert.equal(g.airRadius, before + RULES.airPerSapling);
  assert.equal(g.plant("1,0"), false);
  assert.equal(g.decorate("1,0", "lantern"), false);
  assert.ok(g.lay("2,0") && g.decorate("2,0", "lantern"));
  assert.equal(g.plant("2,0"), false);
});
test("材料不夠就鋪不了，也不會扣東西", () => {
  const g = createGame();
  g.state.bag = { stone: 3 };
  assert.equal(g.canPlace("plate"), false);
  assert.equal(g.lay("1,0"), false);
  assert.deepEqual([g.count("stone"), g.state.plates.length], [3, 0]);
});
test("引導：照順序，做過就換下一個，全部做完就沒有", () => {
  const g = createGame(), seen = [];
  g.state.bag = { stone: 4, amber: 1 };
  for (const act of [() => g.pick(), () => g.hook("1"), () => g.lay("1,0"), () => g.buy("0:1", "sapling"), () => g.plant("1,0")]) { seen.push(goalOf(g.state)[0]); assert.ok(act()); }
  assert.deepEqual(seen, ["amber", "hook", "build", "trade", "plant"]);
  assert.equal(goalOf(g.state)[0], "drift", "都做過了，就漂向下一座島");
  assert.equal(goalOf(g.state, true, 0)[0], "read");
});
test("引導：靠岸時、手上沒有樹苗時，說法不同", () => {
  const g = createGame();
  Object.assign(g.state.done, { amber: 1, hook: 1, build: 1 });
  assert.notEqual(goalOf(g.state, true)[1], goalOf(g.state)[1]);
  g.state.done.trade = 1;
  const without = goalOf(g.state)[1];
  g.state.bag.sapling = 1;
  assert.notEqual(goalOf(g.state)[1], without);
});
test("資源箱：每座島開一次", () => {
  const g = createGame();
  assert.ok(g.open("0:1").stone >= 4);
  assert.equal(g.open("0:1"), null);
  assert.ok(g.open("0:8"));
});
test("存檔：讀回來一模一樣", () => {
  const g = createGame();
  g.state.bag = { stone: 9, amber: 9, sapling: 1 };
  g.make("plate"); g.make("plate"); g.lay("1,0"); g.plant("1,0"); g.lay("1,1"); g.buy("0:1", "seed"); g.open("0:1"); g.hook("4");
  run(g, 20, false);
  g.state.s = 321.5;
  assert.deepEqual(createGame(g.save()).state, g.state);
});
test("存檔：壞掉的不會讓遊戲打不開，也不會讀進奇怪的東西", () => {
  const start = createGame().state;
  for (const bad of ["", "{", "null", "[]", "3", '{"version":99}', '{"version":1,"bag":[1],"amber":7,"plates":{},"deco":[null,3],"bought":{"a":4},"air":"x","s":-5}'])
    assert.deepEqual(createGame(bad).state, start, bad);
  const g = createGame({ version: 1, bag: { stone: -3, ice: 1.5, 假的: 4, amber: 2, constructor: 9 }, amber: { ripe: 99, wait: 1e9 }, plates: ["1,0", "1,0", "x"], saplings: ["1,0", "9,9"], deco: [{ item: "stone", cell: "1,0" }, { item: "lantern", cell: "1,0" }], air: 1e9 });
  assert.deepEqual(g.state.bag, { amber: 2 });
  assert.equal(g.state.amber.ripe, RULES.amberMost);
  assert.deepEqual([g.state.plates, g.state.saplings, g.state.deco], [["1,0"], ["1,0"], []]);
  assert.equal(g.state.air, g.airMost);
});
test("第一次做到的事只提醒一次", () => {
  const g = createGame();
  g.hook("1"); g.hook("2");
  assert.equal(types(g.flush()).filter((t) => t === "first").length, 1);
});
test("每種交易和碎片都是存在的物品", () => {
  for (const { item } of [...TRADES.basic, ...TRADES.extra]) assert.ok(ITEMS[item], item);
});

/* ---------- 模擬玩家和調整頁 ---------- */
const { simulate, longestGap } = await import("../drift2/game/simulate.js");
const { KNOBS, apply, pack, unpack } = await import("../drift2/game/knobs.js");
const AIR = RULES.air;
const when = (r, kind) => r.events.find((e) => e.kind === kind)?.t ?? Infinity;
test("模擬：照原本的數值，十分鐘內採琥珀、撈取、擴建、交易、種樹都做得到", () => {
  const r = simulate(600);
  for (const kind of ["amber", "hook", "build", "dock", "trade", "plant"]) assert.ok(when(r, kind) < 600, kind);
  assert.ok(when(r, "trade") < 240 && when(r, "build") < when(r, "dock"));
});
test("模擬：同樣的數值每次結果一樣", () => assert.deepEqual(simulate(300).events, simulate(300).events));
test("調整：改了會影響結果，還原後和原本一樣", () => {
  const before = simulate(600);
  apply({ firstIsland: 900, firstPrice: 9 });
  const r = simulate(600);
  assert.ok(when(r, "dock") > when(before, "dock") + 60);
  assert.equal(when(r, "trade") > when(before, "trade"), true);
  apply();
  assert.deepEqual(simulate(600).events, before.events);
});
test("調整：每個數值在範圍內，超出的夾回來，看不懂的不理會", () => {
  for (const k of KNOBS) assert.ok(k.start >= k.min && k.start <= k.max, k.id);
  apply(unpack("air:99999,amberEvery:abc,nothing:3,price"));
  assert.deepEqual([RULES.air, RULES.amberEvery], [600, 80]);
  apply();
  assert.equal(RULES.air, AIR);
});
test("調整：寫進網址再讀回來一樣", () => assert.deepEqual(unpack(pack({ air: 120, amberEvery: 80, speed: 6.5 })), { air: "120", speed: "6.5" }));
test("最長的空檔", () => {
  const g = longestGap([{ t: 10, kind: "dock", text: "a" }, { t: 20, kind: "hook", text: "b" }, { t: 70, kind: "plant", text: "c" }], 100);
  assert.deepEqual([g.long, g.from.text, g.to.text], [60, "a", "c"]);
});
test("氧氣瓶：用鐵鎳合金換，帶在身上就撐得比較久，存檔後還在", () => {
  const g = createGame(), before = g.airMost;
  g.state.bag = { iron: 3 };
  assert.ok(g.buy("0:1", "tank"));
  assert.deepEqual([g.count("iron"), g.airMost - before], [0, RULES.airPerTank]);
  assert.equal(g.state.done.trade, undefined); // 還沒換樹苗，第一座島繼續等
  run(g, 60);
  assert.equal(createGame(g.save()).state.air, g.airMost);
});
test("遠處的資源箱有氧氣瓶，近的沒有", () => {
  const g = createGame();
  assert.equal(g.open("0:1").tank, undefined);
  assert.equal(g.open("0:8", true).tank, 1);
});
test("引導：石頭夠了就改說按建造", () => {
  const g = createGame();
  Object.assign(g.state.done, { amber: 1, hook: 1 });
  const before = goalOf(g.state)[1];
  g.state.bag.stone = 4;
  assert.notEqual(goalOf(g.state)[1], before);
});
test("石碑：第一次讀拿到符文、範圍變大，重讀沒有，第十座以後沒有紀錄", () => {
  const g = createGame(), before = g.airRadius;
  assert.equal(g.read(0).fresh, true);
  assert.equal(g.read(0).fresh, false);
  assert.equal(g.airRadius, before + RULES.airPerRune);
  assert.equal(g.read(-1), null);
  assert.equal(g.read(undefined), null);
  assert.deepEqual(createGame(g.save()).state.read, [0]);
  assert.deepEqual(createGame({ version: 1, read: [0, 0, 99, -1, "1", 2.5] }).state.read, [0]);
});
test("引導：前面都做完了，靠岸時提醒讀石碑", () => {
  const g = createGame();
  Object.assign(g.state.done, { amber: 1, hook: 1, build: 1, trade: 1, plant: 1 });
  assert.equal(goalOf(g.state, true, 1)[0], "read");
  assert.equal(goalOf(g.state, false, null)[0], "drift");
  assert.equal(goalOf(g.state, true, 12)[0], "read", "第十座以後的島補得回漏讀的");
  g.read(1);
  assert.equal(goalOf(g.state, true, 1), null);
});
test("特別的東西：每隔一段固定出現，兩種輪流，東西都存在", () => {
  const kinds = [];
  for (let n = 0; n < 100; n++) for (let i = 0; i < 3; i++) {
    const { kind, name, gives } = drifting(`${n}:${i}`);
    for (const item of Object.keys(gives)) assert.ok(ITEMS[item], item);
    if (name) kinds.push([n, kind]);
  }
  assert.deepEqual(kinds.slice(0, 3), [[14, "bottle"], [26, "toolbox"], [38, "bottle"]]);
  const g = createGame();
  g.hook("26:0");
  assert.equal(g.count("iron"), SPECIAL.kinds.toolbox.gives.iron);
  assert.equal(Object.keys(g.state.bag).filter((i) => ITEMS[i].deco).length, 1);
  assert.equal(g.tick(0.01, true).some((e) => e.type === "found" && e.name === "舊工具箱"), true);
});
test("燈柱：沒有現成的就用石塊和鐵鎳拼", () => {
  const g = createGame();
  g.state.bag = { stone: 8 };
  g.lay("1,0");
  assert.equal(g.canPlace("lamppost"), false); // 少了鐵鎳
  assert.equal(g.decorate("1,0", "lamppost"), false);
  g.state.bag.iron = 1;
  assert.equal(g.decorate("1,0", "lamppost"), true);
  assert.deepEqual(g.state.bag, {});
  assert.deepEqual(createGame(g.save()).state.deco, [{ item: "lamppost", cell: "1,0" }]);
});
test("圍欄：只裝在外圍，旁邊接上地基時拆下來還給玩家", () => {
  const g = createGame();
  g.state.bag = { stone: 100 };
  g.lay("1,0"); g.lay("1,1");
  assert.equal(g.fence("1,0/f"), false); // 隔壁就是地基
  assert.equal(g.fence("3,0/l"), false); // 那裡沒有地基
  assert.equal(g.fence("1,0/x"), false);
  assert.equal(g.fence("1,0/l"), true);
  assert.equal(g.fence("1,0/l"), false);
  assert.equal(g.fence("1,1/f"), true);
  assert.deepEqual(createGame(g.save()).state.fences, ["1,0/l", "1,1/f"]);
  g.lay("-1,0"); // 接在圍欄外面
  assert.deepEqual(g.state.fences, ["1,1/f"]);
  assert.equal(g.count("fence"), 1);
  const stone = g.count("stone");
  assert.equal(g.fence("-1,0/l"), true); // 先用還回來的那一段
  assert.equal(g.count("stone"), stone);
  assert.deepEqual(createGame({ version: 1, plates: ["1,0"], fences: ["1,0/l", "1,0/l", "5,5/l", "1,0/toString", 3, "壞的"] }).state.fences, ["1,0/l"]);
});

test("農地：種在空的地基上，澆水才會長，收成後再澆水會再長", () => {
  const g = createGame();
  g.state.bag = { plate: 2, seed: 2, ice: 1, sapling: 1 };
  assert.equal(g.sow("1,0"), false, "沒有地基不能種");
  g.lay("1,0");
  g.lay("-1,0");
  assert.equal(g.sow("1,0"), true);
  assert.equal(g.sow("1,0"), false, "一格一株");
  assert.equal(g.plant("1,0"), false, "種了作物就不能再種樹");
  run(g, RULES.cropTime + 5);
  assert.equal(g.harvest("1,0"), false, "沒澆水不會長");
  assert.equal(g.water("1,0"), true);
  assert.equal(g.count("ice"), 0);
  g.state.bag.ice = 1;
  assert.equal(g.water("1,0"), false, "長的時候不用再澆");
  assert.equal(types(run(g, RULES.cropTime - 1)).includes("grown"), false);
  assert.equal(types(run(g, 2)).filter((t) => t === "grown").length, 1);
  assert.equal(g.harvest("1,0"), true);
  assert.equal(g.count("fruit"), RULES.fruits);
  assert.equal(g.harvest("1,0"), false);
  assert.equal(g.water("1,0"), true, "同一株可以再長一次");
});
test("果實：只有在範圍外才會用掉，一次吃一個，不吃沒有壞處", () => {
  const g = createGame();
  assert.equal(g.eat(), false);
  g.state.bag.fruit = 2;
  assert.equal(g.eat(), true);
  assert.equal(g.eat(), false, "還有效的時候不能再吃");
  run(g, 200, true);
  assert.equal(g.state.meal, RULES.mealTime);
  assert.equal(types(run(g, RULES.mealTime + 1, false)).filter((t) => t === "mealOver").length, 1);
  assert.equal(g.state.meal, 0);
  assert.equal(g.count("fruit"), 1);
});
test("農地存得起來，壞掉的部分會修好", () => {
  const g = createGame();
  g.state.bag = { plate: 2, seed: 2, ice: 1 };
  g.lay("1,0");
  g.lay("-1,0");
  g.sow("1,0");
  g.sow("-1,0");
  g.water("1,0");
  run(g, 10);
  const again = createGame(g.save());
  assert.deepEqual(again.state.crops, g.state.crops);
  const odd = createGame({ version: 1, plates: ["1,0", "3,0"], saplings: ["1,0"], crops: [{ cell: "1,0", wait: 3 }, { cell: "9,9", wait: 3 }, null, { cell: "3,0", wait: "x" }], meal: 1e9 });
  assert.deepEqual(odd.state.crops, [{ cell: "3,0", wait: null }]);
  assert.equal(odd.state.meal, RULES.mealTime);
});
test("結束的演出：十個符文找齊才有，只有一次", () => {
  const g = createGame();
  for (let n = 0; n < RECORDS.length - 1; n++) g.read(n);
  assert.equal(g.finish(), false);
  g.read(RECORDS.length - 1);
  assert.equal(goalOf(g.state)[0], "finale");
  assert.equal(g.finish(), true);
  assert.equal(g.finish(), false);
  assert.notEqual(goalOf(g.state)?.[0], "finale");
  assert.equal(createGame(g.save()).ready, false, "重新整理後不會再播一次");
});
test("從這裡開始玩：每個開始點讀進來都一樣，沒有東西掉了", () => {
  for (const { id, set } of STARTS) {
    const text = startAt(id), g = createGame(text);
    assert.equal(g.save(), text, id);
    const raw = createGame();
    set(raw);
    assert.equal(raw.state.fences.length, g.state.fences.length, id);
  }
  assert.equal(startAt("沒有這個"), null);
  const last = createGame(startAt("last")), home = createGame(startAt("home"));
  assert.equal(last.state.read.length, RECORDS.length - 1);
  assert.deepEqual([home.state.saplings.length, home.state.crops.length, home.state.deco.length, home.state.fences.length], [2, 3, 4, 9]);
  assert.equal(home.count("plate") + home.count("sapling"), 0, "該放的都放下去了");
});
test("結束以後不再耗氧，果實的效果照樣會用掉", () => {
  const g = createGame({ version: 1, done: { finale: true }, bag: { fruit: 1 } });
  g.eat();
  const all = types(run(g, 300, false));
  assert.equal(g.state.air, RULES.air);
  assert.equal(all.some((t) => t.startsWith("air")), false);
  assert.equal(g.state.meal, 0);
});
test("多的果實可以換琥珀，收成過才會出現", () => {
  const g = createGame();
  assert.equal(g.offers("0:8").some((o) => o.pay === "fruit"), false);
  g.state.done.harvest = true;
  g.state.bag.fruit = 4;
  const offer = g.offers("0:8").find((o) => o.pay === "fruit");
  assert.equal(offer.ok, true);
  assert.equal(g.buy("0:8", "amber"), true);
  assert.deepEqual([g.count("fruit"), g.count("amber")], [4 - offer.price, 1]);
  assert.equal(g.buy("0:8", "amber"), false, "果實不夠");
});
test("漏讀的石碑，第十座以後的島補得回來，一座只補一段", () => {
  const g = createGame();
  for (let n = 0; n < RECORDS.length; n++) if (n !== 2 && n !== 5) g.read(n);
  assert.equal(g.ready, false);
  assert.equal(g.read(RECORDS.length).title, RECORDS[2].title);
  assert.equal(g.read(RECORDS.length).fresh, false, "同一座島再讀還是同一段");
  Object.assign(g.state.done, { amber: 1, hook: 1, build: 1, trade: 1, plant: 1 });
  assert.equal(goalOf(g.state, true, RECORDS.length), null, "這座島讀過了，不再指著石碑");
  const again = createGame(g.save());
  assert.equal(again.read(RECORDS.length).title, RECORDS[2].title, "重新整理後也記得");
  assert.equal(again.read(RECORDS.length + 3).title, RECORDS[5].title);
  assert.equal(again.ready, true);
  assert.equal(again.read(RECORDS.length + 4), null, "都讀過了就沒有紀錄");
});
test("引導：還沒勾過碎片就靠岸，先帶去煉金台和石碑，再回來勾", () => {
  const g = createGame();
  g.state.done.amber = true;
  assert.equal(goalOf(g.state)[0], "hook");
  assert.equal(goalOf(g.state, true, 0)[0], "trade");
  g.state.done.trade = true;
  assert.equal(goalOf(g.state, true, 0)[0], "read", "人還在島上，先讀石碑，不要叫玩家來回跑");
  g.read(0);
  assert.equal(goalOf(g.state, true, 0)[0], "hook");
});
test("光雨：每一輪下一次，停了才放晴，不會和島重疊", () => {
  assert.deepEqual(weatherAt(0), { rain: 0, clear: 0 });
  assert.equal(weatherAt(RAIN.full).rain, 1);
  assert.equal(weatherAt(RAIN.to).rain, 0);
  assert.equal(weatherAt(RAIN.to).clear, 1);
  assert.deepEqual(weatherAt(RAIN.full + 3 * ROUTE.loop), weatherAt(RAIN.full), "每一輪都一樣");
  for (let s = 0; s < ROUTE.loop; s++) for (const v of Object.values(weatherAt(s))) assert.ok(v >= 0 && v <= 1);
  for (const { kind, at, first } of PLAN) if (kind === "island") for (const s of [at, first ?? at]) assert.ok(s < RAIN.from - 60 || s > RAIN.end + 60);
});
test("光雨：作物自己澆到水，琥珀長快一倍，沒有壞處", () => {
  const g = createGame();
  g.state.crops.push({ cell: "-1,0", wait: null }, { cell: "1,0", wait: 0 }, { cell: "1,1", wait: 50 });
  g.state.bag.ice = 2;
  assert.deepEqual(types(g.tick(0.1, true, 0.2)), [], "剛開始飄的時候還不算");
  const wait = g.state.amber.wait;
  const events = g.tick(1, true, 1);
  assert.deepEqual(events, [{ type: "rained", n: 1 }]);
  assert.ok(Math.abs(wait - g.state.amber.wait - RULES.rainAmber) < 1e-6);
  assert.equal(g.state.crops[0].wait, RULES.cropTime - 1, "開始長");
  assert.equal(g.state.crops[1].wait, 0, "可以收成的不變");
  assert.ok(Math.abs(g.state.crops[2].wait - 48.9) < 1e-6, "長到一半的照常長");
  assert.equal(g.state.bag.ice, 2, "不用冰");
  assert.deepEqual(types(g.tick(1, true, 1)), [], "只說一次");
  assert.equal(g.state.air, g.airMost);
});

const { ANIMALS, animalOn, createWander } = await import("../drift2/game/animals.js");
test("動物：第一座島沒有，之後每座島一隻，抓過就不見", () => {
  const g = createGame();
  assert.equal(g.animalAt(0), null);
  assert.equal(g.animalAt(null), null);
  assert.deepEqual(new Set([1, 2, 3, 4].map(animalOn)), new Set(Object.keys(ANIMALS)));
  assert.equal(g.catch(1), null, "沒有琥珀抓不到");
  g.state.bag.amber = 3;
  assert.equal(g.catch(1).kind, animalOn(1));
  assert.equal(g.count("amber"), 2, "第一隻一顆");
  assert.equal(g.animalAt(1), null);
  assert.equal(g.catch(1), null, "同一隻不能再抓");
  assert.ok(g.catch(2));
  assert.equal(g.count("amber"), 0, "第二隻兩顆");
  for (let n = 3; n < 10; n++) { g.state.bag.amber = 9; g.catch(n); }
  assert.equal(g.catchPrice, RULES.catchMost, "最貴就這麼多");
});
test("動物：放出來養，滿了輪流換，存檔讀得回來", () => {
  const g = createGame(), deck = () => g.petsAt("deck").map((p) => p.order);
  assert.equal(g.release(), null);
  for (let n = 1; n <= RULES.petsOut + 2; n++) { g.state.bag.amber = 9; g.catch(n); }
  assert.equal(g.petsAt("bag").length, RULES.petsOut + 2);
  for (let n = 1; n <= RULES.petsOut; n++) assert.equal(g.release().next.order, n);
  assert.deepEqual(deck(), [1, 2, 3, 4, 5, 6]);
  const swap = g.release();
  assert.deepEqual([swap.next.order, swap.back.order], [7, 1], "最早的那隻回到琥珀裡");
  assert.equal(g.release().next.order, 8, "剛抓的優先");
  assert.deepEqual(deck(), [3, 4, 5, 6, 7, 8]);
  assert.equal(g.state.pets.length, RULES.petsOut + 2, "一隻都不會少");
  const { kind } = g.petsAt("deck")[0];
  assert.equal(g.keepPet(kind).order, 3);
  assert.equal(g.petsAt("deck").length, 5);
  assert.equal(g.release(kind).next.kind, kind, "可以指定哪一種");
  assert.equal(g.petsAt("deck").length, 6);
  assert.deepEqual(createGame(g.save()).state.pets, g.state.pets);
  const bad = createGame({ ...JSON.parse(g.save()), pets: [null, { order: 0, kind: "ray" }, { order: 2, kind: "龍" }, { order: 3, kind: "ray", at: "deck" }, { order: 3, kind: "ray" }, { order: 4, kind: "ray", at: "?" }] });
  assert.deepEqual(bad.state.pets, [{ order: 3, kind: "ray", at: "deck" }, { order: 4, kind: "ray", at: "kept" }]);
  const old = JSON.parse(g.save());
  delete old.pets;
  assert.deepEqual(createGame(old).state.pets, [], "以前的存檔沒有動物");
});
test("動物：走走停停，不會走進不能走的地方，旅人靠近就停下來看", () => {
  const random = (() => { let n = 7; return () => (n = (n * 16807) % 2147483647) / 2147483647; })();
  const ok = (x, z) => Math.abs(x) < 3 && Math.abs(z) < 4 && Math.hypot(x, z) > 1; // 甲板中間有一棵樹
  const one = createWander({ x: 2, z: 2, pace: 0.7, ok, random });
  let far = 0, walked = 0, rested = 0;
  for (let t = 0; t < 600; t += 1 / 30) {
    const { x, z } = one;
    one.update(1 / 30);
    assert.ok(ok(one.x, one.z), `走到 ${one.x},${one.z}`);
    far += Math.hypot(one.x - x, one.z - z);
    one.pace ? walked++ : rested++;
  }
  assert.ok(far > 40, `十分鐘只走了 ${far} 公尺`);
  assert.ok(walked > 1000 && rested > 1000, "有走也有停");
  for (let t = 0; t < 3; t += 1 / 30) one.update(1 / 30, { x: one.x + 1, z: one.z });
  assert.equal(one.pace, 0);
  assert.ok(Math.abs(Math.sin(one.yaw) - 1) < 0.01, "臉朝旅人");
});

test("鯤：每一輪游過一次，第一輪離得遠，不會撞到漂浮物和巨環", () => {
  const ring = PLAN.find((p) => p.kind === "ring").at, island = PLAN.find((p) => p.kind === "island");
  assert.equal(kunAt(KUN.from - 1), null);
  assert.equal(kunAt(KUN.to + 1), null);
  assert.ok(KUN.from > island.first + 60, "第一座島已經離開了");
  for (const round of [0, 1, 2]) {
    let last = null, high = -Infinity, least = Infinity;
    for (let at = KUN.from + 0.5; at < KUN.to; at += 0.5) {
      const now = kunAt(round * ROUTE.loop + at);
      assert.equal(now.near, round >= KUN.near);
      if (last) assert.ok(Math.hypot(now.right - last.right, now.up - last.up, now.ahead - last.ahead) < 6 && Math.abs(now.yaw - last.yaw) < 0.05, `路線不平順：${at}`);
      last = now;
      high = Math.max(high, now.up);
      for (let part = -KUN.length / 2; part <= KUN.length / 2; part += 10) { // 身體的每一段
        const x = now.right - Math.sin(now.yaw) * Math.cos(now.pitch) * part, y = now.up + Math.sin(now.pitch) * part, z = now.ahead + Math.cos(now.yaw) * Math.cos(now.pitch) * part;
        least = Math.min(least, Math.hypot(x, y, z));
        if (Math.abs(at + z - ring) > 30) continue;
        const out = Math.hypot(x, y - 24); // 巨環的中心在 24 公尺高，內側半徑約 109 公尺。身體連鰭半寬 36，轉彎時頭尾再多 13
        assert.ok(out + 36 + 13 * Math.abs(now.turn) < 109 || out > 150 + 20, `撞到巨環：${at}，離中心 ${out.toFixed(0)} 公尺`);
      }
    }
    if (round >= KUN.near) assert.ok(high > 10 && least > 25 + 22 && least < 70, `靠近的那次：最近 ${least.toFixed(0)} 公尺`); // 身體半高 22 公尺，表面離甲板還有 25
    else assert.ok(high > 5 && high < 20 && least > 120 && least < 170, `遠遠經過的那次：最近 ${least.toFixed(0)} 公尺`);
  }
});

const lot = (...cells) => { const g = createGame(); g.state.bag = { plate: cells.length }; for (const cell of cells) g.lay(cell); return g; };
test("枝條：採琥珀時一起拿到，樹越多拿到越多，有上限", () => {
  const g = lot("-1,0", "1,0");
  g.pick();
  assert.equal(g.count("twig"), 1);
  Object.assign(g.state.bag, { sapling: 1 });
  g.plant("1,0");
  g.state.amber.ripe = 2;
  g.pick();
  assert.equal(g.count("twig"), 5);
  g.state.saplings = Array(20).fill("9,9");
  g.state.amber.ripe = 1;
  g.pick();
  assert.equal(g.count("twig"), 5 + RULES.twigMost);
});
test("牆：任何一邊都能裝，兩格中間從哪一格看都是同一道", () => {
  const g = lot("-1,0", "1,0");
  assert.equal(mirror("-1,0/r"), "1,0/l");
  assert.equal(mirror(mirror("-1,0/f")), "-1,0/f");
  assert.equal(g.wall("-1,0/r", "wall"), false, "沒有材料");
  Object.assign(g.state.bag, { ...RECIPES.wall.needs, wall: 1 });
  assert.ok(g.wall("-1,0/r", "wall"));
  assert.deepEqual([g.count("wall"), g.count("stone")], [0, RECIPES.wall.needs.stone], "有現成的先用現成的");
  assert.equal(g.canWall("1,0/l"), false, "另一邊看也是同一道");
  assert.ok(g.wall("1,0/r", "wall"));
  assert.deepEqual([g.count("stone"), g.count("twig")], [0, 0]);
  assert.equal(g.canWall("3,0/l"), false, "沒有地基的格子不行");
  assert.equal(g.wall("1,0/f", "fence"), false);
});
test("牆換掉圍欄：圍欄還給玩家，有牆的地方不能再裝圍欄", () => {
  const g = lot("-1,0");
  Object.assign(g.state.bag, { fence: 1, door: 1 });
  g.fence("-1,0/f");
  assert.ok(g.wall("-1,0/f", "door"));
  assert.deepEqual([g.state.fences, g.count("fence"), g.canFence("-1,0/f")], [[], 1, false]);
});
test("屋頂：旁邊要有牆撐著，最多再接一格，樹苗上面不能蓋，屋頂下不能種樹", () => {
  const g = lot("-1,0", "1,0", "-1,1", "1,1", "-1,2", "-3,0");
  Object.assign(g.state.bag, { roof: 9, wall: 9, sapling: 2 });
  assert.equal(g.canRoof("-1,0"), false);
  g.wall("-1,0/b", "wall");
  assert.ok(g.roof("-1,0"));
  assert.equal(g.roof("-1,0"), false, "同一格只蓋一片");
  assert.ok(g.roof("-1,1"), "接著有牆的那一片");
  assert.equal(g.canRoof("-1,2"), false, "離牆太遠");
  assert.equal(g.plant("-1,0"), false);
  assert.ok(g.plant("1,0"));
  assert.equal(g.canRoof("1,0"), false);
  g.state.bag.lamppost = 2;
  assert.equal(g.decorate("-1,0", "lamppost"), false, "燈柱比屋頂高");
  g.wall("-3,0/l", "wall");
  assert.ok(g.decorate("-3,0", "lamppost"));
  assert.equal(g.canRoof("-3,0"), false);
  assert.equal(g.whyNoRoof(), "tall");
  assert.equal(lot("-1,0").whyNoRoof(), "wall");
  assert.deepEqual(nearRoofs(g.state.roofs, "-1,0"), { n: true, e: false, s: false, w: false, ne: false, se: false, sw: false, nw: false });
});
test("拆掉：整個收回來，沒有牆撐著的屋頂也一起收回來", () => {
  const g = lot("-1,0", "-1,1", "-1,2");
  Object.assign(g.state.bag, { roof: 2, wall: 1, window: 1, fence: 1, rug: 1, sapling: 1, seed: 1 });
  g.wall("-1,0/l", "window");
  g.roof("-1,0");
  g.roof("-1,1");
  assert.deepEqual(g.takeDown("wall", "-3,0/r"), { item: "window", fell: 2 }, "從另一邊看也拆得到");
  assert.deepEqual([g.count("window"), g.count("roof"), g.state.roofs, g.state.walls], [1, 2, [], []]);
  assert.equal(g.takeDown("wall", "-1,0/l"), null);
  g.fence("-1,0/l");
  assert.equal(g.takeDown("fence", "-1,0/l").item, "fence");
  g.decorate("-1,0", "rug");
  g.plant("-1,1");
  g.sow("-1,2");
  g.state.crops[0].wait = 0;
  assert.deepEqual(["-1,0", "-1,1", "-1,2"].map((c) => g.takeDown("thing", c).item), ["rug", "sapling", "seed"]);
  assert.deepEqual([g.count("rug"), g.count("sapling"), g.count("seed"), g.count("fruit")], [1, 1, 1, RULES.fruits], "長好的作物先收成");
  assert.equal(g.takeDown("thing", "-1,0"), null);
});
test("光雨：屋頂下的作物淋不到", () => {
  const g = lot("-1,0", "-1,1");
  Object.assign(g.state.bag, { seed: 2, wall: 1, roof: 1 });
  g.sow("-1,0");
  g.sow("-1,1");
  g.wall("-1,0/l", "wall");
  g.roof("-1,0");
  g.tick(0.1, true, 1);
  assert.deepEqual(g.state.crops.map((c) => c.wait === null), [true, false]);
});
test("屋子存得起來，壞掉的部分會修好", () => {
  const g = startOf("house"), again = createGame(g.save());
  assert.ok(g.state.walls.length > 6 && g.state.roofs.length > 3);
  assert.deepEqual(again.state, g.state);
  const bad = JSON.parse(g.save());
  bad.walls.push({ edge: mirror(bad.walls[0].edge), item: "wall" }, { edge: "99,9/l", item: "wall" }, { edge: "-1,0/x", item: "wall" }, { edge: "-1,0/l", item: "stone" }, null, 7);
  bad.roofs.push("99,9", "-1,0", 5);
  const fixed = createGame(JSON.stringify(bad));
  assert.equal(fixed.state.walls.length, g.state.walls.length);
  assert.deepEqual(held(fixed.state.walls, fixed.state.roofs), fixed.state.roofs);
  bad.walls = "壞了";
  assert.deepEqual([createGame(JSON.stringify(bad)).state.walls, createGame(JSON.stringify(bad)).state.roofs], [[], []]);
  assert.ok(wallAt(g.state.walls, g.state.walls[0].edge));
});
test("模擬：第一間小屋不用等太久", () => {
  const { events } = simulate(1800), done = events.find((e) => e.text === "第一間小屋蓋好了");
  assert.ok(done && done.t > 300 && done.t < 1200, `${done?.t}`);
});

test("釣竿：材料夠了才能做，只能做一支，沒有釣竿不能拋", () => {
  const g = createGame(), f = createFishing(g);
  assert.equal(f.cast(), false);
  assert.equal(g.canRod(), false);
  Object.assign(g.state.bag, RECIPES.rod.needs);
  assert.ok(g.canRod() && g.make("rod"));
  assert.equal(g.count("twig") + g.count("iron"), 0);
  Object.assign(g.state.bag, RECIPES.rod.needs);
  assert.equal(g.canRod(), false, "已經有一支了");
  assert.ok(f.cast());
  assert.equal(f.cast(), false, "拋出去了，不能再拋一次");
});
const rodded = () => { const g = createGame(); g.state.bag.rod = 1; return [g, createFishing(g)]; };
const until = (f, what, most = 60) => { for (let t = 0; t < most; t += 0.05) if (f.tick(0.05) === what) return t; assert.fail("沒等到 " + what); };
test("釣魚：5 到 15 秒咬餌，及時拉就釣到一樣，還沒咬餌就拉只是收竿", () => {
  const [g, f] = rodded();
  f.cast();
  until(f, "land", 2);
  const t = until(f, "bite", 16);
  assert.ok(t >= FISHING.wait[0] - 0.1 && t <= FISHING.wait[1] + 0.1);
  const before = Object.values(g.state.bag).reduce((a, b) => a + b);
  assert.ok(f.pull());
  assert.equal(f.state, "idle");
  assert.ok(Object.values(g.state.bag).reduce((a, b) => a + b) > before);
  assert.equal(g.state.fished, 1);
  f.cast();
  until(f, "land", 2);
  assert.equal(f.pull(), null);
  assert.equal(g.state.fished, 1);
});
test("釣魚：沒拉到不扣東西，不用重拋，下一次給久一點，釣到就恢復", () => {
  const [g, f] = rodded(), bag = JSON.stringify(g.state.bag);
  f.cast();
  for (let i = 0; i < 6; i++) {
    until(f, "bite");
    assert.equal(f.left, Math.min(FISHING.most, FISHING.bite + i * FISHING.more));
    until(f, "slip", 6);
  }
  assert.equal(JSON.stringify(g.state.bag), bag);
  until(f, "bite");
  assert.ok(f.pull());
  assert.equal(f.window, FISHING.bite);
});
test("釣魚：第二次一定是星魚，比例照設定，三種都有，比勾索慢", () => {
  assert.ok(FISH.includes(catchOf(FISHING.lucky)));
  const got = {}, many = 6000;
  let time = 0;
  for (let n = 10; n < 10 + many; n++) { const c = catchOf(n); got[c] = (got[c] ?? 0) + 1; time += waitOf(n) + FISHING.fly + 2; }
  const all = CATCHES.reduce((n, c) => n + c.weight, 0);
  for (const { what, weight } of CATCHES) {
    const n = what === "fish" ? FISH.reduce((a, k) => a + got[k], 0) : got[what];
    assert.ok(Math.abs(n / many - weight / all) < 0.02, what + " " + n / many);
  }
  for (const kind of FISH) assert.ok(got[kind] > many * 0.03 && ITEMS[kind].fish);
  assert.ok(many / time < 0.5 * 2.2 / 10, "每秒拿到的數量不到勾索的一半");
});
test("漂流瓶：釣到的和勾到的裡面一樣", () => {
  const g = createGame();
  let n = 2;
  while (catchOf(n) !== "bottle") n++;
  g.state.fished = n;
  assert.equal(g.landed(), "bottle");
  assert.equal(g.count("seed"), SPECIAL.kinds.bottle.gives.seed);
  assert.ok(g.flush().some((e) => e.type === "found" && e.fished));
});
test("玻璃缸：最多三隻，先放沒有的那一種，拆掉時全部還給玩家，存檔記得", () => {
  const g = lot("-1,0", "1,0");
  Object.assign(g.state.bag, RECIPES.bowl.needs);
  assert.equal(g.canStock("-1,0"), false);
  assert.ok(g.decorate("-1,0", "bowl"));
  assert.equal(g.stock("-1,0"), null, "沒有魚");
  Object.assign(g.state.bag, { fishA: 3, fishC: 1 });
  assert.equal(g.stock("-1,0"), "fishA");
  assert.equal(g.stock("-1,0"), "fishC");
  assert.equal(g.stock("-1,0"), "fishA");
  assert.equal(g.stock("-1,0"), null, "滿了");
  const again = createGame(g.save());
  assert.deepEqual(again.state.deco, [{ item: "bowl", cell: "-1,0", fish: ["fishA", "fishC", "fishA"] }]);
  assert.equal(again.takeDown("thing", "-1,0").item, "bowl");
  assert.deepEqual([again.count("fishA"), again.count("fishC"), again.count("bowl")], [3, 1, 1]);
  const bad = JSON.parse(g.save());
  bad.deco[0].fish = ["stone", "fishB", 3, "fishA", "fishA", "fishA"];
  assert.deepEqual(createGame(bad).state.deco[0].fish, ["fishB", "fishA", "fishA"]);
});
test("樹苗長大：玩家決定，要養分，範圍變大，枝條多一根，拆掉時養分也還", () => {
  const g = lot("-1,0", "1,0");
  assert.equal(g.whyNoGrow("-1,0"), "none");
  g.state.bag.sapling = 1;
  g.plant("-1,0");
  assert.equal(g.whyNoGrow("-1,0"), "food");
  assert.equal(g.grow("-1,0"), false);
  Object.assign(g.state.bag, GROW);
  const { airRadius } = g;
  assert.ok(g.grow("-1,0"));
  assert.equal(g.airRadius, airRadius + RULES.airPerGrown);
  assert.equal(g.whyNoGrow("-1,0"), "grown");
  g.state.amber.ripe = 1;
  g.pick();
  assert.equal(g.count("twig"), 3);
  assert.deepEqual(createGame(g.save()).state.grown, ["-1,0"]);
  assert.equal(g.takeDown("thing", "-1,0").item, "sapling");
  assert.deepEqual([g.count("fruit"), g.count("ice"), g.state.grown.length], [GROW.fruit, GROW.ice, 0]);
  assert.equal(g.airRadius, airRadius - RULES.airPerSapling);
});
test("樹苗長大：旁邊有屋頂長不開；長大以後，上下左右不能蓋屋頂，斜的可以", () => {
  const g = lot("-1,0", "1,0", "-1,1", "1,1");
  Object.assign(g.state.bag, { sapling: 1, wall: 9, roof: 9, fruit: 9, ice: 9 });
  g.plant("-1,0");
  g.wall("1,0/r", "wall");
  g.wall("1,1/r", "wall");
  assert.ok(g.roof("1,0"));
  assert.equal(g.whyNoGrow("-1,0"), "roof");
  g.takeDown("roof", "1,0");
  assert.ok(g.grow("-1,0"));
  assert.equal(g.canRoof("1,0"), false);
  assert.ok(g.canRoof("1,1"), "斜的可以");
  g.roof("1,1");
  assert.equal(g.whyNoRoof(), "tall");
  const bad = JSON.parse(g.save());
  bad.roofs.push("1,0");
  assert.deepEqual(createGame(bad).state.roofs, ["1,1"], "存檔裡不能有壓到大樹的屋頂");
});
test("藍圖：點數從石碑和第一次遇見的東西來，同一樣只算一次", () => {
  const g = createGame();
  assert.equal(g.points, 0);
  assert.equal(g.whyNoSkill("rope"), "points");
  g.read(0);
  g.read(0);
  assert.equal(g.points, 1);
  assert.equal(g.meet("kun"), true);
  assert.equal(g.meet("kun"), false);
  assert.equal(g.meet("不認得的東西"), false);
  assert.equal(g.points, 2);
  g.state.fished = FISHING.lucky; // 這一次一定釣到星魚
  g.landed();
  assert.equal(g.points, 3, "釣到新的星魚也算");
});
test("藍圖：一條線要從第一格學起，點數夠才學得了，可以全部退回重選", () => {
  const g = createGame();
  for (const n of [0, 1, 2]) g.read(n);
  assert.equal(g.whyNoSkill("winch"), "after");
  assert.ok(g.learn("rope"));
  assert.equal(g.learn("rope"), false);
  assert.equal(g.points, 2);
  assert.ok(g.learn("winch"));
  assert.equal(g.points, 0);
  assert.equal(g.whyNoSkill("sap"), "points");
  assert.ok(g.power("haul") > 0);
  assert.ok(g.unlearn());
  assert.equal(g.unlearn(), false, "沒學過就沒得退");
  assert.equal(g.points, 3);
  assert.equal(g.power("haul"), 0);
});
test("藍圖：學會樹那條線，琥珀長得快、多掛一顆、多撐幾秒；退回後不會多出來", () => {
  const g = createGame();
  for (let n = 0; n < 5; n++) g.read(n);
  const { airMost } = g;
  g.pick();
  g.tick(RULES.amberEvery / (1 + SKILLS.sap.sap), true);
  assert.equal(g.state.amber.ripe, 0, "還沒學，沒有變快");
  g.pick();
  g.state.amber.wait = RULES.amberEvery;
  assert.ok(g.learn("sap") && g.learn("bough") && g.learn("lung"));
  g.tick(RULES.amberEvery / (1 + SKILLS.sap.sap) + 0.01, true);
  assert.equal(g.state.amber.ripe, 1);
  g.tick(RULES.amberEvery * 9, true);
  assert.equal(g.state.amber.ripe, RULES.amberMost + 1);
  assert.equal(g.airMost, airMost + SKILLS.lung.lung);
  assert.equal(g.state.air, g.airMost);
  g.unlearn();
  assert.equal(g.state.air, airMost);
  assert.equal(g.state.amber.ripe, RULES.amberMost + 1, "已經長好的不收回");
});
test("藍圖：存起來再讀都還在；壞掉的、不認得的、點數不夠的不算；舊存檔把見過的補上", () => {
  const g = createGame();
  for (const n of [0, 1]) g.read(n);
  g.meet("rain");
  g.learn("rope");
  g.learn("winch");
  assert.deepEqual(createGame(g.save()).state.skills, ["rope", "winch"]);
  assert.equal(createGame(g.save()).points, 0);
  const bad = JSON.parse(g.save());
  bad.skills = ["pair", "constructor", "rope", "rope", "winch", "sap"];
  assert.deepEqual(createGame(bad).state.skills, ["rope", "winch"]);
  bad.met = ["rain", "rain", 3, "constructor"];
  assert.deepEqual(createGame(bad).state.met, ["rain"]);
  const old = JSON.parse(createGame().save());
  delete old.met;
  delete old.skills;
  old.pets = [{ order: 1, kind: "ray", at: "deck" }];
  old.bag = { fishB: 1 };
  assert.deepEqual(createGame(old).state.met, ["ray", "fishB"]);
  assert.equal(createGame(old).points, 2);
});
test("藍圖：六格全部學完，用得到的點數比找得到的少，漏掉幾樣也學得完", () => {
  const all = Object.values(SKILLS).reduce((n, s) => n + s.cost, 0);
  assert.ok(all <= RECORDS.length, `全部要 ${all} 點`);
  assert.ok(mostPoints >= all + 5);
  const learnt = simulate(3600).state.skills;
  assert.equal(learnt.length, Object.keys(SKILLS).length, "模擬的玩家一小時內學得完");
});

/* ---------- 風格（drift/models/style.js、drift2/style.json、style/presets.js） ---------- */

test("風格：沒調過的時候，數值就是遊戲原本的樣子", () => {
  STYLE.applyStyle();
  const kit = STYLE.kitUniforms.uTone.value, of = (slot) => [...kit.slice(slot * 12, slot * 12 + 12)];
  for (let slot = 0; slot < kit.length / 12; slot++) assert.deepEqual(of(slot).slice(0, 4), [0, 1, 1, 0], `第 ${slot} 種材質的顏色被動過`);
  for (const [slot, detail] of [[0, 0.32], [1, 0.45], [5, 0.14], [6, 0.14], [7, 0.14], [10, 0.32], [13, 0]]) assert.deepEqual(of(slot).slice(8), [Math.fround(detail), Math.fround(detail), 1, 0]);
  assert.deepEqual(Object.values(STYLE.finish).map((u) => u.value), [0.11, 0.42, 0.45, 0.004]);
});
test("風格：放進網址再拿出來一樣，壞的數值不會混進去", () => {
  for (const { name, values } of PRESETS) {
    const same = STYLE.clean(values);
    assert.deepEqual(STYLE.unpack(STYLE.pack(values)), same, name);
    for (const id of Object.keys(values)) assert.ok(STYLE.KNOBS.has(id), `${name} 的 ${id} 不存在`);
    assert.ok(encodeURIComponent(STYLE.pack(values)).length < 6000, `${name} 的網址太長`);
  }
  assert.deepEqual(STYLE.clean({ "wood.light": 1e9, "wood.hue": "abc", "wood.sat": null, "light.sunColor": "red", "nobody.hue": 3, "rope.hue": "-20" }), { "wood.light": 500, "rope.hue": -20 });
  assert.deepEqual(STYLE.unpack(null), {});
  assert.deepEqual(STYLE.unpack("wood,::,a:b:c"), {});
});
test("風格：每種材質的編號不重複，遊戲讀的檔案是好的", () => {
  assert.equal(new Set(STYLE.LOOKS.map((l) => `${l.set}${l.slot}`)).size, STYLE.LOOKS.length);
  const { values } = JSON.parse(readFileSync(new URL("../drift2/style.json", import.meta.url), "utf8"));
  assert.deepEqual(STYLE.clean(values), values);
});
test("風格：島可以有自己的材質，沒有就跟整個遊戲一樣", () => {
  const one = (set, slot) => [...set.kit.value.slice(slot * 12, slot * 12 + 12)], whole = { kit: STYLE.kitUniforms.uTone };
  STYLE.applyStyle({ "wood.light": 80, "light.sun": 150 });
  assert.deepEqual(one(STYLE.placeTones.heavy, 1), one(whole, 1));
  STYLE.applyStyle({ "wood.light": 80, "heavy/own": 1, "heavy/wood.light": 50 });
  assert.deepEqual([whole, STYLE.placeTones.heavy, STYLE.placeTones.light].map((t) => one(t, 1)[2]), [Math.fround(0.8), 0.5, Math.fround(0.8)]);
  assert.deepEqual(STYLE.clean({ "heavy/wood.light": 50 }), {}, "沒有 own 就不算數");
  assert.deepEqual(STYLE.clean({ "heavy/own": 1, "heavy/light.sun": 50, "heavy/tree.hue": 9, "nowhere/wood.light": 50, own: 1 }), { "heavy/own": 1 });
  STYLE.applyStyle();
});
test("風格：全部一起調會乘上每一種，樹可以保持原本的顏色", () => {
  const at = (slot, n) => STYLE.kitUniforms.uTone.value[slot * 12 + n], glow = STYLE.LOOKS.find((l) => l.id === "t15").slot;
  STYLE.applyStyle({ "all.light": 50, "wood.light": 80, "all.rough": 80, "wood.rough": 60, "tree.hue": 90 });
  assert.equal(at(1, 2), Math.fround(0.4));
  assert.equal(at(1, 11), 1, "加起來超過就停在最大");
  assert.equal(at(14, 2), 0.5);
  assert.equal(STYLE.townUniforms.uTone.value[glow * 12 + 2], 1, "發光的窗不跟著變");
  STYLE.applyStyle({ "all.light": 50, "tree.hue": 90, "tree.keep": 1 });
  assert.deepEqual([at(14, 0), at(14, 1), at(14, 2)], [0, 1, 1]);
  STYLE.applyStyle();
});
test("風格：連結壓縮過再打開一樣，舊的和壞掉的連結也不會出錯", async () => {
  const { values } = JSON.parse(readFileSync(new URL("../drift2/style.json", import.meta.url), "utf8")), link = await STYLE.toLink(values);
  assert.match(link, /^z\.[\w-]+$/);
  assert.ok(link.length < 3000, `連結有 ${link.length} 字`);
  assert.deepEqual(await STYLE.fromLink(link), values);
  assert.deepEqual(await STYLE.fromLink("wood.light:80"), { "wood.light": 80 });
  assert.deepEqual(await STYLE.fromLink(link.slice(0, 40)), {});
  assert.deepEqual(await STYLE.fromLink(null), {});
});
