// 場景檢測：按頁面上的「場景檢測」或 C 鍵叫出來，檢查有沒有達到場景設計的要求。
// 要求和標準在 rules.js，畫面的量法在 picture.js，3D 場景的量法在 scene.js。
// 頁面放一顆 <button data-check="種類" hidden>。種類：scene 是 3D 場景，flat 是平面的畫布，list 是草稿列表。
import { AUTO, HAND, PLAY } from "./rules.js";
import { inspectFlat } from "./picture.js";

const opener = document.querySelector("[data-check]");
const kind = opener.dataset.check;
const PREFIX = "scene-check:";
const keyOf = (path) => PREFIX + path.replace(/index\.html$/, "");
const ALL = HAND.flatMap((g) => g.list);
const STATES = [["yes", "達到"], ["no", "沒達到"], ["skip", "不適用"]];

const CSS = `
:host { all: initial; }
* { box-sizing: border-box; }
[hidden] { display: none !important; }
aside { position: fixed; inset: 0 0 0 auto; z-index: 100; width: min(25rem, 100vw); overflow-y: auto; padding: 0 16px 24px;
  background: #0c1022; color: #eef2ff; border-left: 1px solid #7f8dbd; font: 1rem/1.6 system-ui, "Microsoft JhengHei", sans-serif; }
aside:focus { outline: none; }
header { position: sticky; top: 0; z-index: 1; display: flex; justify-content: space-between; align-items: center; gap: 8px; margin: 0 -16px; padding: 12px 16px; background: #0c1022; border-bottom: 1px solid #7f8dbd; }
h2, h3, p, ul, figure { margin: 0; }
h2 { font-size: 1.5rem; line-height: 1.3; }
h3 { margin-top: 32px; font-size: 1.125rem; line-height: 1.4; }
ul { padding: 0; list-style: none; }
.soft { color: #b9c3e6; }
#sum { margin-top: 16px; font-weight: 700; }
button { min-height: 44px; padding: 4px 16px; border: 1px solid #7f8dbd; border-radius: 8px; background: #1b2240; color: inherit; font: inherit; cursor: pointer; }
button:hover:not(:disabled) { border-color: #eef2ff; }
button:disabled { opacity: 0.5; cursor: default; }
button.main { background: #ffd48a; border-color: #ffd48a; color: #14182c; }
:is(button, summary, textarea, a):focus-visible, input:focus-visible + span { outline: 3px solid #fff; outline-offset: 2px; }
.row { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 16px; }
#views { display: flex; flex-wrap: wrap; gap: 12px 8px; margin-top: 16px; }
figure { width: 112px; }
canvas { display: block; max-width: 100%; border: 1px solid #7f8dbd; }
figcaption { font-size: 0.875rem; line-height: 1.4; margin-top: 4px; }
.auto li { display: grid; grid-template-columns: 5.2em minmax(0, 1fr); margin-top: 16px; }
.auto li > * { grid-column: 2; }
.auto .state { grid-column: 1; grid-row: 1; font-weight: 700; }
.yes .state { color: #8fe0c4; }
.no .state { color: #ffb3a7; }
.how { padding-left: 12px; border-left: 3px solid #ffb3a7; margin-top: 4px; }
details { border-bottom: 1px solid #4a5688; }
summary { min-height: 44px; padding: 8px 0; cursor: pointer; font-weight: 700; }
summary span { float: right; font-weight: 400; color: #b9c3e6; font-variant-numeric: tabular-nums; }
fieldset { margin: 0 0 24px; padding: 0; border: 0; min-width: 0; }
legend { padding: 0; }
.pick { display: grid; grid-template-columns: repeat(3, 1fr); margin-top: 8px; }
.pick label { position: relative; margin-left: -1px; }
.pick input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: pointer; }
.pick span { display: block; min-height: 44px; padding: 8px 4px; border: 1px solid #7f8dbd; background: #1b2240; text-align: center; }
.pick input:checked + span { position: relative; border-color: #ffd48a; box-shadow: inset 0 0 0 2px #ffd48a; font-weight: 700; }
.note { display: block; margin-bottom: 16px; }
textarea { display: block; width: 100%; min-height: 64px; margin-top: 4px; padding: 8px; border: 1px solid #7f8dbd; border-radius: 8px; background: #1b2240; color: inherit; font: inherit; resize: vertical; }
#close { flex: none; white-space: nowrap; }
#clear { margin-top: 24px; width: 100%; }
#pages li { padding: 12px 0; border-bottom: 1px solid #4a5688; }
a { color: #ffd48a; }
@media (max-width: 720px) { aside { inset: auto 0 0; width: auto; height: 60vh; height: 60dvh; border-left: 0; border-top: 1px solid #7f8dbd; } header { padding-block: 8px; } }
`;

// 組出一個元素。文字一律當文字放，不會被當成網頁內容
function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

// ---------- 紀錄：每一頁各記一份 ----------

const fresh = () => ({ at: null, auto: [], hand: {}, notes: {} });
function read(key) {
  try { return { ...fresh(), ...JSON.parse(localStorage.getItem(key)) }; } catch { return fresh(); }
}
const pageKey = () => keyOf(location.pathname) + (globalThis.checkScene?.part ? `#${globalThis.checkScene.part}` : ""); // part：同一頁有好幾樣東西時分開記
const partOf = (key) => key.split("#")[1] ?? "";
let key = "", record = fresh(), last = null;
function save() {
  try { localStorage.setItem(key, JSON.stringify(record)); }
  catch { ui.sum.textContent = "這個瀏覽器不能儲存紀錄，請用「複製結果」留下來。"; }
}

function count({ auto, hand }) {
  const states = [...auto.map((r) => (r.ok === null ? "skip" : r.ok ? "yes" : "no")), ...ALL.map((i) => hand[i.id])];
  const of = (state) => states.filter((s) => s === state).length;
  return `達到 ${of("yes")}・沒達到 ${of("no")}・還沒看 ${of(undefined)}`;
}

// ---------- 面板 ----------

const ui = {};
let host = null;
function build() {
  host = el("div");
  const root = host.attachShadow({ mode: "open" });
  const add = (id, tag, props, ...children) => (ui[id] = el(tag, { id, ...props }, ...children));
  const head = el("header", {}, el("h2", { id: "title", textContent: "場景檢測" }), add("close", "button", { type: "button", textContent: "關閉", onclick: () => close() }));
  const body = kind === "list" ? [add("pages", "ul")] : [
    add("sum", "p"),
    el("div", { className: "row" }, add("again", "button", { type: "button", className: "main", textContent: "重新檢測", onclick: measure }), add("copy", "button", { type: "button", textContent: "複製結果", onclick: copy })),
    add("views", "div"),
    el("h3", { textContent: "程式量的" }), add("auto", "ul", { className: "auto" }), add("missing", "p", { className: "soft" }),
    el("h3", { textContent: "要你看的" }), add("hand", "div"),
    el("h3", { textContent: "試玩紀錄" }), el("p", { className: "soft", textContent: "找沒看過地圖的人玩，關掉箭頭和文字，過程中不要指路。" }), add("play", "div"),
    add("clear", "button", { type: "button", onclick: clear }),
  ];
  add("panel", "aside", { tabIndex: -1 }, head, ...body);
  ui.panel.setAttribute("role", "dialog");
  ui.panel.setAttribute("aria-labelledby", "title");
  ui.sum?.setAttribute("role", "status");
  // 在面板裡打字或按鍵時，不要動到後面的場景
  ui.panel.addEventListener("keydown", (e) => {
    e.stopPropagation();
    if (e.key === "Escape" || isShortcut(e)) close();
  });
  root.append(el("style", { textContent: CSS }), ui.panel);
  document.body.append(host);
}

let back = null; // 關閉後焦點回到哪裡。只有用鍵盤走到按鈕才需要；用滑鼠或 C 鍵時不留在按鈕上，Space 才不會又打開面板
function open(e) {
  if (!host) build();
  document.exitPointerLock?.(); // 滑鼠被場景鎖住時（星海漂流），先放開才點得到面板
  back = e?.detail ? null : document.activeElement;
  host.hidden = ui.panel.hidden = false;
  opener.setAttribute("aria-expanded", "true");
  ui.panel.focus();
  if (kind === "list") showPages();
  else measure();
}
function close() {
  ui.panel.hidden = true;
  opener.setAttribute("aria-expanded", "false");
  if (back && back !== document.body) back.focus();
  else host.shadowRoot.activeElement?.blur();
}
const isOpen = () => Boolean(host) && !ui.panel.hidden;

function showAuto(why = "") {
  ui.auto.replaceChildren(...record.auto.map(({ id, ok, text }) => {
    const [name, state] = ok === null ? ["", "— 量不到"] : ok ? ["yes", "✓ 達到"] : ["no", "✗ 沒達到"];
    return el("li", { className: name }, el("span", { className: "state", textContent: state }), el("span", { textContent: AUTO[id].ask }), el("p", { className: "soft", textContent: text }),
      ...(ok === false ? [el("p", { className: "how", textContent: AUTO[id].how })] : []));
  }));
  const missing = Object.keys(AUTO).filter((id) => !record.auto.some((r) => r.id === id));
  ui.missing.hidden = !why || !missing.length;
  ui.missing.style.marginTop = "16px";
  ui.missing.textContent = `這一頁不量：${missing.map((id) => `「${AUTO[id].ask}」`).join("")}。${why}。`;
  showSum();
}

function showSum() {
  const at = record.at && new Date(record.at).toLocaleTimeString("zh-TW", { hour: "2-digit", minute: "2-digit", hour12: false });
  ui.sum.textContent = count(record) + (at ? `（${at} 檢測）` : "");
  for (const group of ui.hand.children) group.show?.();
  ui.clear.textContent = last ? "拿回剛才清除的紀錄" : "清除這一頁的紀錄";
}

function showHand() {
  ui.hand.replaceChildren(...HAND.map(({ title, list }) => {
    const done = el("span"), box = el("details", {}, el("summary", {}, title, done));
    box.show = () => (done.textContent = `${list.filter((i) => record.hand[i.id]).length} / ${list.length}`);
    for (const { id, ask, how } of list) {
      box.append(el("fieldset", {}, el("legend", { textContent: ask }), el("p", { className: "soft", textContent: how }), el("div", { className: "pick" }, ...STATES.map(([value, text]) =>
        el("label", {}, el("input", { type: "radio", name: id, value, checked: record.hand[id] === value, onchange: () => { record.hand[id] = value; changed(); } }), el("span", { textContent: text }))))));
    }
    return box;
  }));
  ui.play.replaceChildren(...PLAY.map(({ id, ask }) => el("label", { className: "note" }, ask,
    el("textarea", { value: record.notes[id] ?? "", oninput: (e) => { record.notes[id] = e.target.value; changed(); } }))));
  ui.play.style.marginTop = "16px";
}
function changed() {
  last = null;
  save();
  showSum();
}

// ---------- 檢測 ----------

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
let busy = false;
async function measure() {
  if (busy) return;
  if (kind === "scene" && !globalThis.checkScene) {
    ui.sum.textContent = "場景還在載入，好了就會開始檢測。";
    return;
  }
  busy = ui.again.disabled = true;
  ui.sum.textContent = "檢測中…";
  try {
    const inspect = kind === "scene" ? (await import("./scene.js")).inspect : () => inspectFlat(document.querySelector("canvas"));
    await sleep(30); // 讓「檢測中」先顯示出來。從這裡到存檔一口氣做完，中途換了模型也不會記錯地方
    if (key !== pageKey()) {
      key = pageKey();
      record = read(key);
      last = null;
    }
    showHand();
    const found = inspect(globalThis.checkScene);
    ui.views.replaceChildren(...(found.views ?? []).map(({ name, canvas }) => {
      canvas.setAttribute("role", "img");
      canvas.setAttribute("aria-label", `${name}的灰階小圖`);
      return el("figure", {}, canvas, el("figcaption", { textContent: name }));
    }));
    if (found.error) {
      record.auto = [];
      record.at = null;
      showAuto();
      ui.sum.textContent = found.error;
    } else {
      Object.assign(record, { auto: found.results, at: Date.now() });
      showAuto(found.why);
    }
    save();
  } catch (e) {
    console.error(e);
    ui.sum.textContent = "檢測失敗，請重新整理網頁再試一次。";
  } finally {
    busy = ui.again.disabled = false;
  }
}

function clear() {
  [record, last] = last ? [last, null] : [{ ...fresh(), auto: record.auto, at: record.at }, record];
  save();
  showHand();
  showSum();
}

// 可以直接貼到開發日誌的文字
function report() {
  const lines = [`### 場景檢測：${document.title}${partOf(key) && `（${partOf(key)}）`}`, "", record.at ? `${new Date(record.at).toLocaleString("zh-TW", { hour12: false })}　${count(record)}` : count(record), "", "程式量的：", ""];
  for (const { id, ok, text } of record.auto) lines.push(`- ${ok === null ? "量不到" : ok ? "達到" : "沒達到"}｜${AUTO[id].ask}：${text}`);
  const seen = ALL.filter((i) => record.hand[i.id]), left = ALL.length - seen.length;
  lines.push("", "用眼睛看的：", "", ...seen.map((i) => `- ${STATES.find(([v]) => v === record.hand[i.id])[1]}｜${i.ask}`), ...(left ? [`- 還有 ${left} 項沒看`] : []));
  const notes = PLAY.filter((p) => record.notes[p.id]?.trim());
  lines.push("", ...(notes.length ? ["試玩紀錄：", "", ...notes.map((p) => `- ${p.ask} ${record.notes[p.id].trim().replace(/\s*\n\s*/g, "；")}`)] : ["還沒有找人試玩。"]));
  return lines.join("\n");
}
async function copy() {
  try {
    await navigator.clipboard.writeText(report());
    ui.copy.textContent = "已複製";
  } catch { ui.copy.textContent = "無法複製"; }
  setTimeout(() => (ui.copy.textContent = "複製結果"), 2000);
}

// ---------- 草稿列表：每一頁的結果 ----------

function showPages() {
  ui.pages.replaceChildren(...[...document.querySelectorAll(".drafts a")].map((a) => {
    const page = keyOf(new URL(a.href).pathname), found = Object.keys(localStorage).filter((k) => k === page || k.startsWith(`${page}#`)).map((k) => ({ part: partOf(k), ...read(k) })).filter((r) => r.at).sort((x, y) => y.at - x.at);
    const lines = found.map((r) => `${r.part && `${r.part}：`}${count(r)}（${new Date(r.at).toLocaleDateString("zh-TW")}）`);
    return el("li", {}, el("a", { href: a.href, textContent: a.textContent }), ...(lines.length ? lines : ["還沒檢測。打開這一頁，按「場景檢測」。"]).map((textContent) => el("p", { className: "soft", textContent })));
  }));
}

// ---------- 叫出來 ----------

addEventListener("checkscene", () => { if (isOpen()) measure(); }); // 場景載入好，或換成另一個模型
opener.setAttribute("aria-expanded", "false");
opener.setAttribute("aria-keyshortcuts", "C");
opener.title = "快捷鍵 C";
opener.hidden = false;
opener.addEventListener("click", (e) => (isOpen() ? close() : open(e)));
// 按了 C，而且不是正在打字
function isShortcut(e) {
  return e.code === "KeyC" && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && !e.target.closest?.("input:not([type=range], [type=radio], [type=checkbox]), textarea, select");
}
addEventListener("keydown", (e) => {
  if (!isShortcut(e)) return;
  if (isOpen()) close();
  else open();
});
