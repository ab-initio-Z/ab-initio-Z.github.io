// 遊戲介面：引導、背包、氧氣、現在能做的事、建造列、煉金台。規則在 game/rules.js，這裡只負責顯示
import { ITEMS, UNITS } from "./game/items.js";
import { RULES, goalOf } from "./game/rules.js";
import { LINES, SKILLS } from "./game/skills.js";
import { RECORDS } from "./game/story.js";
import { ANIMALS } from "./game/animals.js";

const $ = (id) => document.getElementById(id);
const make = (tag, props = {}, ...inside) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...inside);
  return node;
};
// 物品的小圖示：形狀和顏色都不同，不會只靠顏色分辨
const ICONS = {
  stone: ["M3 14 6 6l6-3 6 5-1 7-6 3z", "#a9b3c8"], iron: ["M4 5h12l-2 5 2 5H4l2-5z", "#d79a6a"], ice: ["M10 2l6 8-6 8-6-8z", "#a8e4ff"],
  amber: ["M10 2c4 5 6 7 6 10a6 6 0 0 1-12 0c0-3 2-5 6-10z", "#ffb347"], plate: ["M2 8l8-4 8 4-8 4zM2 11l8 4 8-4v2l-8 4-8-4z", "#a9b3c8"],
  tank: ["M8 6h4V3H8zM6 8a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v9H6z", "#8fdcff"],
  sapling: ["M9 18v-6C4 12 3 8 3 5c4 0 6 2 7 5 0-4 3-7 7-7 0 5-2 8-6 9v6z", "#ffd48a"], seed: ["M10 3c4 3 5 6 5 9a5 5 0 0 1-10 0c0-3 1-6 5-9z", "#c9e08f"],
  fruit: ["M10.4 6c.2-2 1.4-3.4 3.4-4l.6 1.2c-1.4.5-2.2 1.4-2.5 2.8 2.8-.3 5.1 1.7 5.1 5 0 4-3 7-5.2 7-.8 0-1.2-.4-1.8-.4s-1 .4-1.8.4C6 18 3 15 3 11c0-3.3 2.3-5.3 5.1-5 .8.1 1.5.4 2.3.4z", "#ffa06b"],
  lantern: ["M9 2h2v2h3l1 3H5l1-3h3zM6 8h8l-1 8H7zM7 17h6v1.4H7z", "#ffce85"],
  radio: ["M13 2l1 .5-2 4.5h5v10H3V7h7.8zM7 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 9v2h3V9z", "#c98f5a"],
  cherry: ["M6 14.5h8L13 18H7zM9.3 14.5V9h1.4v5.5zM10 1.8a3 3 0 1 1 0 6 3 3 0 1 1 0-6zM5.8 5.6a2.6 2.6 0 1 1 0 5.2 2.6 2.6 0 1 1 0-5.2zM14.2 5.6a2.6 2.6 0 1 1 0 5.2 2.6 2.6 0 1 1 0-5.2z", "#ff9ec2"],
  rug: ["M3 5h14v10H3zM10 7l-4 3 4 3 4-3zM1 5.5h1.3V7H1zM1 9.2h1.3v1.6H1zM1 13h1.3v1.5H1zM17.7 5.5H19V7h-1.3zM17.7 9.2H19v1.6h-1.3zM17.7 13H19v1.5h-1.3z", "#6fc3c9"],
  lamppost: ["M7 2h6l1 5H6zM9.2 7h1.6v9H9.2zM6.5 16h7v2h-7z", "#ffce85"],
  twig: ["M4 17.5L9 11 6 7.5l1.4-1.2L10 9.6l1.4-1.9L10.6 3l1.8-.3.6 3.4L16 2l1.5 1-3.4 5 3.4-.6.3 1.8-5 1L5.6 18.6z", "#c99a63"],
  wall: ["M2 3h16v3.4H2zM2 7.4h7v3.4H2zM10 7.4h8v3.4h-8zM2 11.8h16V14H2zM2 15h5v3H2zM8 15h5v3H8zM14 15h4v3h-4z", "#c98f5a"],
  window: ["M2 3h16v15H2zM5 6v4h4V6zM11 6v4h4V6zM5 11.5v3.5h4v-3.5zM11 11.5v3.5h4v-3.5z", "#a8e4ff"],
  door: ["M4 2h12v16H4zM12.6 9a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 1 0 0-2.4z", "#d79a6a"],
  roof: ["M10 2l9 9h-3v1H4v-1H1zM4 13h2v5H4zM14 13h2v5h-2z", "#8fd07a"],
  rod: ["M3 18L15.5 2l1.2.9L4.4 18.8zM16 3.2h1.2v8H16zM16.6 11a1.9 1.9 0 1 0 0 3.8 1.9 1.9 0 1 0 0-3.8zM6.6 12.4a1.7 1.7 0 1 1 0 3.4 1.7 1.7 0 1 1 0-3.4z", "#e0c46a"],
  bowl: ["M5 3h10v2l1.6 2.4a7 7 0 0 1 .4 6L15 17H5l-2-3.6a7 7 0 0 1 .4-6L5 5zM6 9v1.6h8V9z", "#a8e4ff"],
  fishA: ["M1.5 10C4 5 10 4.5 13.5 8.2L18.5 4.5 17.2 10l1.3 5.5-5-3.7C10 15.5 4 15 1.5 10zM5.6 8.2a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 1 0 0-2.4z", "#ffb26b"],
  fishB: ["M1.5 10C4 5 10 4.5 13.5 8.2L18.5 4.5 17.2 10l1.3 5.5-5-3.7C10 15.5 4 15 1.5 10zM5 8.6a1 1 0 1 0 0 2 1 1 0 1 0 0-2zM7.6 9.2h6v1.6h-6z", "#7fd0ff"],
  fishC: ["M1.5 10C4 5 10 4.5 13.5 8.2L18.5 4.5 17.2 10l1.3 5.5-5-3.7C10 15.5 4 15 1.5 10zM9.6 7.2a3 3 0 1 0 0 5.6 3.6 3.6 0 0 1 0-5.6z", "#cbb4ff"],
  undo: ["M8 3L2 8l6 5v-3.4c4-.3 6.5 1 8 4.4C16 9 13 6.2 8 6.2z", "#ff9d8a"],
  fence: ["M3 5l1.2-1.6L5.4 5v12H3zM8.8 5L10 3.4 11.2 5v12H8.8zM14.6 5l1.2-1.6L17 5v12h-2.4zM1 7.5h18v1.7H1zM1 12.5h18v1.7H1z", "#c98f5a"],
  specimen: ["M10 1.5l7 4v9l-7 4-7-4v-9z M10 7a3 3 0 1 0 0 6 3 3 0 1 0 0-6z", "#ffb347"],
  chime: ["M3 3h14v2H3zM5 6h1.8v7H5zM9.1 6h1.8v11H9.1zM13.2 6H15v5h-1.8z", "#e0c46a"],
};
const DECO_ICON = ["M10 2l2.4 5.4L18 8l-4 4 1 6-5-3-5 3 1-6-4-4 5.6-.6z", "#e6b8ff"];
export function icon(item) {
  const [d, color] = ICONS[item] ?? DECO_ICON, svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"), path = document.createElementNS(svg.namespaceURI, "path");
  svg.setAttribute("viewBox", "0 0 20 20");
  svg.setAttribute("aria-hidden", "true");
  path.setAttribute("fill-rule", "evenodd"); // 圖裡面的框是洞
  path.setAttribute("d", d);
  path.setAttribute("fill", color);
  svg.append(path);
  return svg;
}

// toNext()：離下一座島多遠 { meters, seconds }，靠岸時是 null
// how：操作方式 [[按什麼, 做什麼]]
// onLearn(id)、onUnlearn()：在藍圖上學一項、全部退回，回傳要說的話
export function createHud(game, { onBuild, onKind, onPick, onPet, onLearn, onUnlearn, toNext, how }) {
  const goal = $("goal"), bag = $("bag"), air = $("air"), acts = $("acts"), build = $("build"), trade = $("trade"), offers = $("offers"), wallet = $("wallet"), result = $("result"), book = $("book"), notebook = $("notebook");
  let shownGoal = "", shownBag = "", shownActs = "", shownBuild = "", list = [], island = null;

  // 裝飾合成一項，建造時才一樣一樣列出來。建造時背包先收起來，數量看建造列
  function drawBag() {
    const { bag: has } = game.state, items = Object.keys(ITEMS).filter((i) => has[i]), caught = game.petsAt("bag").length, now = items.map((i) => i + has[i]).join() + caught + !!shownBuild;
    if (now === shownBag) return;
    shownBag = now;
    const decos = items.filter((i) => ITEMS[i].deco), fish = items.filter((i) => ITEMS[i].fish), row = (item, name, n, title = name) => make("li", { title }, icon(item), make("span", { className: "name", textContent: name }), make("b", { textContent: n }));
    bag.replaceChildren(...items.filter((i) => !ITEMS[i].deco && !ITEMS[i].fish).map((i) => row(i, ITEMS[i].name, has[i])));
    if (decos.length) bag.append(row(decos.length > 1 ? "deco" : decos[0], "裝飾", decos.reduce((n, i) => n + has[i], 0), decos.map((i) => ITEMS[i].name).join("、")));
    if (fish.length) bag.append(row(fish[0], fish.length > 1 ? "星魚" : ITEMS[fish[0]].name, fish.reduce((n, i) => n + has[i], 0), fish.map((i) => `${ITEMS[i].name} ${has[i]}`).join("、")));
    if (caught) bag.append(row("specimen", "睡在琥珀裡的動物", caught));
    bag.hidden = !(items.length || caught) || !!shownBuild;
  }
  function drawGoal(docked, order) {
    const [what, text = ""] = goalOf(game.state, docked, order) ?? [], far = what === "drift" || what === "trade" ? toNext() : null;
    const now = far ? `${text}（${far.seconds < 50 ? "快到了" : `約 ${Math.max(1, Math.round(far.seconds / 60))} 分鐘`}）` : text;
    if (now === shownGoal) return;
    shownGoal = now;
    goal.hidden = !now;
    goal.lastElementChild.textContent = now;
  }

  /* ---------- 旅人筆記 ---------- */
  let shownRead = "";
  $("how").replaceChildren(...how.flatMap(([key, what]) => [make("dt", { textContent: key }), make("dd", { textContent: what })]));
  function drawBook() {
    const n = game.state.read.length, ready = Object.keys(SKILLS).some((id) => !game.whyNoSkill(id)), now = n + "|" + ready;
    if (now === shownRead) return;
    shownRead = now;
    book.firstElementChild.textContent = n ? `旅人筆記 ${n}/${RECORDS.length}` : "旅人筆記";
    book.classList.toggle("new", ready); // 有本事可以學，角落亮一點
    if (ready) book.setAttribute("aria-description", "藍圖上有可以學的本事"); else book.removeAttribute("aria-description");
  }
  function openBook() {
    document.exitPointerLock?.();
    const n = game.state.read.length, far = toNext();
    $("runes").replaceChildren(...RECORDS.map((_, i) => make("li", { className: i < n ? "on" : "" })));
    $("how").parentElement.open = !n; // 還沒有紀錄時，打開筆記多半是想看怎麼操作
    $("found").textContent = !n ? `還沒找到符文。每座島的石碑裡有一個，共 ${RECORDS.length} 個。` : `找到 ${n} 個符文，共 ${RECORDS.length} 個。樹的氧氣範圍是 ${game.airRadius} 公尺。`;
    $("ahead").textContent = far === null ? "現在就靠在島邊。" : `下一座島還有 ${Math.round(far.meters / 10) * 10} 公尺，大約要漂 ${far.seconds < 60 ? `${Math.max(10, Math.round(far.seconds / 10) * 10)} 秒` : `${Math.round(far.seconds / 60)} 分鐘`}。`;
    $("records").replaceChildren(...[...game.state.read].sort((a, b) => a - b).map((i) => make("li", {}, make("h3", { textContent: RECORDS[i].title }), make("p", { textContent: RECORDS[i].text }))));
    told.textContent = learnt.textContent = "";
    drawPlan();
    drawPets();
    notebook.showModal();
  }
  // 藍圖：兩條線，每條由上往下學。得到第一點才出現
  const plan = $("plan"), learnt = $("learnt"), lines = $("lines"), unlearn = $("unlearn");
  function drawPlan() {
    const { skills } = game.state, all = skills.length === Object.keys(SKILLS).length;
    plan.hidden = !game.points && !skills.length;
    unlearn.hidden = !skills.length;
    $("points").textContent = all ? "六項都學會了。" : `有 ${game.points} 點可以用。讀石碑、第一次遇見新的生物或天氣，各得到 1 點。`;
    lines.replaceChildren(...LINES.map(({ name, skills: row }) => make("section", {}, make("h4", { textContent: name }), make("ol", {}, ...row.map(({ id, name, note, cost }) => {
      const why = game.whyNoSkill(id), text = make("div", {}, make("b", { textContent: name }), make("small", { textContent: note }));
      const item = make("li", { className: why === "known" ? "on" : "" }, text);
      if (why === "known") item.append(make("span", { textContent: "學會了" }));
      else if (why === "after") item.append(make("span", { textContent: `${cost} 點，先學上一項` }));
      else {
        const button = make("button", { type: "button", className: "button", disabled: !!why, textContent: why ? `要 ${cost} 點` : `用 ${cost} 點學會` });
        button.setAttribute("aria-label", why ? `${name}要 ${cost} 點，還差 ${cost - game.points} 點` : `用 ${cost} 點學會${name}`);
        button.dataset.skill = id;
        item.append(button);
      }
      return item;
    })))));
  }
  lines.addEventListener("click", (e) => {
    const id = e.target.closest("button")?.dataset.skill;
    if (!id) return;
    learnt.textContent = onLearn(id);
    drawPlan();
    (lines.querySelector("button:not(:disabled)") ?? unlearn).focus(); // 按鈕不見後，焦點不要消失
  });
  unlearn.addEventListener("click", () => {
    learnt.textContent = onUnlearn();
    drawPlan();
    (lines.querySelector("button:not(:disabled)") ?? $("notebook-title")).focus();
  });
  // 遇見的動物：一種一列。抓過第一隻才出現
  const beasts = $("beasts"), kinds = beasts.querySelector("ul"), told = $("told");
  function drawPets() {
    beasts.hidden = !game.state.pets.length;
    kinds.replaceChildren(...Object.entries(ANIMALS).map(([kind, { name, note }]) => {
      const out = game.petsAt("deck", kind).length, all = game.state.pets.filter((p) => p.kind === kind).length;
      if (!all) return make("li", {}, make("b", { textContent: "？？？" }), make("p", { textContent: "還沒帶回家的動物。" }));
      const act = (text, label, open, disabled) => { const b = make("button", { type: "button", className: "button", textContent: text, disabled }); b.setAttribute("aria-label", label); b.dataset.kind = kind; b.dataset.out = open; return b; };
      return make("li", {}, make("b", { textContent: name }), make("small", { textContent: `甲板上 ${out} 隻，琥珀裡 ${all - out} 隻` }), make("p", { textContent: note }), make("div", {}, act("放一隻出來", `放一隻出來：${name}`, true, all === out), act("收一隻回琥珀", `收一隻回琥珀：${name}`, false, !out)));
    }));
  }
  kinds.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    const { kind, out } = b.dataset;
    told.textContent = onPet(kind, out === "true");
    drawPets();
    (kinds.querySelector(`[data-kind="${kind}"][data-out="${out}"]:not(:disabled)`) ?? kinds.querySelector(`[data-kind="${kind}"]:not(:disabled)`) ?? $("notebook-title")).focus(); // 按鈕停用後，焦點不要消失
  });
  book.addEventListener("click", () => { book.blur(); openBook(); });
  notebook.addEventListener("click", (e) => { if (e.target === notebook) notebook.close(); });

  /* ---------- 煉金台 ---------- */
  function drawTrade() {
    const rows = game.offers(island);
    wallet.replaceChildren(icon("amber"), `你有 ${Object.entries(UNITS).filter(([item]) => item !== "fruit" || game.count(item)).map(([item, unit]) => `${game.count(item)} ${unit}`).join("、")}`);
    offers.replaceChildren(...rows.map(({ item, price, pay, left, ok }) => {
      const unit = UNITS[pay];
      const why = !left ? "這座島換完了" : ok ? `還能換 ${left} 個` : `還差 ${price - game.count(pay)} ${unit}`;
      const button = make("button", { type: "button", className: "button", disabled: !ok, textContent: `${price} ${{ iron: "塊鐵鎳", fruit: "個果實" }[pay] ?? "顆"}換一${item === "amber" ? "顆" : "個"}` });
      button.setAttribute("aria-label", `用 ${price} ${unit}換一${item === "amber" ? "顆" : "個"}${ITEMS[item].name}`);
      button.dataset.item = item;
      return make("li", {}, icon(item), make("div", {}, make("b", { textContent: ITEMS[item].name }), make("small", { textContent: why })), button);
    }));
  }
  offers.addEventListener("click", (e) => {
    const item = e.target.closest("button")?.dataset.item;
    if (!item || !game.buy(island, item)) return;
    onPick("trade");
    result.textContent = `換到了${ITEMS[item].name}。`;
    drawTrade();
    (offers.querySelector(`[data-item="${item}"]:not(:disabled)`) ?? $("leave")).focus(); // 按鈕停用後，焦點不要消失
  });
  trade.addEventListener("click", (e) => { if (e.target === trade) trade.close(); }); // 點面板外面

  /* ---------- 建造 ---------- */
  build.addEventListener("click", (e) => {
    const { item, kind } = e.target.closest("button")?.dataset ?? {};
    if (item) onBuild(item);
    if (kind) onKind(kind);
  });
  let groups = []; // 面板上的幾組，用數字鍵切換

  return {
    get busy() { return trade.open || notebook.open; },
    trade(key) {
      island = key;
      result.textContent = "";
      drawTrade();
      trade.showModal();
    },
    // 現在能做的事：{ text, key, run }。同一種事永遠用同一個鍵，第一件最醒目，但隨時都能做的（calm）不用
    acts(now) {
      list = now;
      const text = list.map((a) => a.key + a.text + !!a.calm).join("|");
      if (text === shownActs) return;
      shownActs = text;
      acts.replaceChildren(...list.map((a, i) => {
        const button = make("button", { type: "button", className: i || a.calm ? "button" : "button main" }, make("span", { textContent: a.text }), make("span", { className: "key", textContent: a.key }));
        button.setAttribute("aria-keyshortcuts", a.key);
        button.addEventListener("click", () => { button.blur(); list.find((b) => b.key === a.key)?.run(); });
        return button;
      }));
    },
    press(code) {
      if (code === "KeyN") return openBook();
      if (groups.length && /^(Digit|Numpad)[1-9]$/.test(code)) return void (groups[code.at(-1) - 1] && onKind(groups[code.at(-1) - 1][0]));
      list.find((a) => "Key" + a.key === code)?.run(); },
    // now：{ kinds: [[代號, 名稱]], kind: 選了哪一組, items: 這一組的東西, held: 手上的, empty: 沒有東西時的說明 }。沒有就收起來
    build(now) {
      const text = now ? now.items.map((c) => `${c.item}${c.note}${c.ok}`).join() + now.held + now.kind : "";
      if (text === shownBuild) return;
      shownBuild = text;
      build.hidden = !now;
      groups = now?.kinds ?? [];
      const { item: on, kind: tab } = build.contains(document.activeElement) ? document.activeElement.dataset : {};
      const at = build.lastElementChild?.scrollLeft, same = build.dataset.kind === now?.kind;
      build.dataset.kind = now?.kind ?? "";
      build.replaceChildren();
      if (!now) return;
      const tabs = make("div", { className: "kinds" }, ...groups.map(([kind, name], i) => {
        const button = make("button", { type: "button", className: "button" }, make("span", { textContent: name }), make("span", { className: "key", textContent: i + 1 }));
        button.dataset.kind = kind;
        button.setAttribute("aria-pressed", kind === now.kind);
        button.setAttribute("aria-keyshortcuts", i + 1);
        return button;
      }));
      const items = now.items.map(({ item, name, note, ok }) => {
        const button = make("button", { type: "button", className: "button" }, icon(item), make("span", { textContent: name }), make("small", { textContent: note }));
        button.dataset.item = item;
        button.setAttribute("aria-pressed", item === now.held);
        button.classList.toggle("off", !ok);
        return button;
      });
      build.append(tabs, items.length ? make("div", { className: "items" }, ...items) : make("p", { textContent: now.empty }));
      if (same && at) build.lastElementChild.scrollLeft = at;
      build.querySelector(`.items [aria-pressed="true"]`)?.scrollIntoView({ block: "nearest", inline: "nearest" }); // 用鍵盤換的時候，手上的那一樣要看得到
      if (on || tab) build.querySelector(on ? `[data-item="${on}"]` : `[data-kind="${tab}"]`)?.focus();
    },
    // docked：正靠著島；order：是第幾座島
    update(outside, docked, order) {
      drawBag();
      drawBook();
      drawGoal(docked, order);
      const left = game.state.air / game.airMost, show = outside || left < 0.995;
      air.hidden = !show;
      if (!show) return;
      const seconds = Math.ceil(game.state.air);
      air.classList.toggle("low", outside && left < RULES.airLow);
      air.style.setProperty("--left", left);
      const text = outside ? `氧氣 ${seconds} 秒${game.state.meal > 0 ? "，腳步輕快" : ""}` : "氧氣補充中";
      if (air.firstElementChild.textContent !== text) air.firstElementChild.textContent = text;
    },
  };
}
