// 文明素材組合：配方、擺放、觀察、復原與檔案。
// 部件的模型在 models/，載入和上色在 parts.js，配方怎麼變成建築在 mix.js，畫面在 scene.js。
import { createPicker } from "../planet/picker.js";
import { CULTURES, GROUPS, NAMES, SLOTS, refLink } from "./cultures.js";
import { FORMS, MIX_SLOTS, assemble, observe } from "./mix.js";
import { custom, loadModels, models, partName } from "./parts.js";
import * as view from "./scene.js";
import { TIMES } from "./studio.js";

const $ = (id) => document.getElementById(id);
const { canvas } = view;
const STORE = "culture-design", KEPT = "culture-kept", MAX = 3000;
const TAU = Math.PI * 2;
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
const round = (n, by) => Math.round(n * by) / by;
const TOUCH = matchMedia("(pointer: coarse)").matches;

const all = (id) => Object.fromEntries(MIX_SLOTS.map((s) => [s, id]));
const PALETTE = { main: "主體", second: "次要", trim: "框線", roof: "屋頂", accent: "重點", metal: "金屬", glow: "發光" };
const PRESETS = [
  { name: "主要方向", note: "哥德尖塔、瑪雅符文、工業銅鐵的古代遺跡", recipe: { form: "twin", wide: 1, deep: 3, floors: 3, ruin: 25, seed: 17, plates: true, lit: true, skin: null, slots: { ...all("gothic"), base: "maya", ornament: "maya", column: "industrial", door: "industrial", wall: "industrial" } } },
  { name: "能擴建的家", note: "德式木骨架，配阿爾卑斯的石地基和寬屋簷", recipe: { form: "house", wide: 3, deep: 2, floors: 2, ruin: 0, plates: false, lit: false, skin: null, slots: { ...all("fachwerk"), base: "alpine", roof: "alpine", door: "alpine" } } },
  { name: "遠遠就認得的港口", note: "哥德雙塔，下面是漢薩倉庫", recipe: { form: "twin", wide: 3, deep: 3, floors: 2, ruin: 0, plates: true, lit: false, skin: null, slots: { ...all("hansa"), crown: "gothic", arcade: "gothic", window: "brickgothic" } } },
  { name: "逐層探索的遺跡", note: "蘇美高台、印加石牆", recipe: { form: "terrace", wide: 5, floors: 4, deep: 3, ruin: 10, plates: true, lit: false, skin: null, slots: { ...all("inca"), base: "sumer", column: "sumer", ornament: "sumer", crown: "sumer" } } },
  { name: "會運轉的船艙", note: "發條機械，用奧術供能", recipe: { form: "hall", wide: 3, deep: 2, floors: 1, ruin: 0, plates: true, lit: true, skin: null, slots: { ...all("clockpunk"), column: "arcane", arcade: "arcane", ornament: "arcane", crown: "arcane" } } },
  { name: "星界航程", note: "星界木艙、德式窗、哥德塔尖", recipe: { form: "tower", wide: 1, deep: 1, floors: 3, ruin: 0, plates: true, lit: true, skin: null, slots: { ...all("astral"), window: "fachwerk", base: "alpine", crown: "gothic" } } },
  { name: "水上神廟", note: "高棉塔群，換上亞特蘭提斯的顏色", recipe: { form: "cloister", wide: 3, deep: 3, floors: 1, ruin: 0, plates: true, lit: true, skin: "atlantis", slots: { ...all("khmer"), base: "atlantis", ornament: "atlantis", column: "atlantis" } } },
  { name: "沙漠王都", note: "巴比倫藍磚、波斯高柱、埃及塔頂", recipe: { form: "gate", wide: 1, deep: 1, floors: 3, ruin: 0, plates: true, lit: false, skin: null, slots: { ...all("babylon"), column: "persia", arcade: "persia", crown: "egypt", base: "egypt" } } },
];

// ---------- 目前的設計 ----------

const recipe = { form: "twin", wide: 1, deep: 3, floors: 3, ruin: 0, seed: 1, slots: all("gothic"), skin: null, lit: false, plates: true };
let pieces = []; // 自己擺的、固定下來的部件。house 是同一棟的編號
let built = []; // 配方蓋出來的這一棟
const site = { live: true, x: 0, z: 0 }; // 這一棟的位置；live 為 false 表示已經固定，下次改配方會另外蓋
let time = "day";
let custom7 = null; // 自己調的顏色 { colors, from }
const locks = new Set();
const state = { page: "mix", tool: "pick", browse: "culture", culture: "gothic", slot: "roof", part: null, chosen: [], snap: 2, look: "normal", ghostTurn: 0, men: true };
const everything = () => (site.live ? [...pieces, ...built] : pieces);

function build() {
  built = site.live ? assemble(recipe).map((p) => ({ ...p, x: p.x + site.x, z: p.z + site.z, house: 0 })) : [];
}
function setCustom(next) {
  custom7 = next;
  custom.version++;
  custom.colors = next ? { ...CULTURES[next.from].colors, ...next.colors } : null;
  custom.surf = next ? CULTURES[next.from].surf : null;
}

// 改配方之前呼叫：如果上一棟已經固定，就在旁邊找一塊空地
function needSite() {
  if (site.live) return;
  view.sync(pieces);
  site.x = pieces.length ? Math.ceil((view.bounds.max.x + 16) / 4) * 4 : 0;
  site.z = 0;
  site.live = true;
  refit = true;
}
// 把配方蓋的這一棟變成一件件可以改的部件
function pin() {
  if (!site.live) return;
  const house = pieces.reduce((n, p) => Math.max(n, p.house ?? 0), 0) + 1;
  for (const p of built) p.house = house; // 同一批物件，選取的部件不會斷掉
  pieces.push(...built);
  built = [];
  site.live = false;
}

let dirty = true, refit = false, lastPointer = null;
function change(edit, { save = true } = {}) { // 改配方
  needSite();
  edit();
  build();
  dirty = true;
  showMix();
  if (save) commit();
}

// ---------- 復原 ----------

const past = [];
let now = -1;
const clone = (p) => ({ ...p });
const snapshot = () => ({ recipe: { ...recipe, slots: { ...recipe.slots } }, pieces: pieces.map(clone), site: { ...site }, time, custom7: custom7 && { from: custom7.from, colors: { ...custom7.colors } } });
function restore(s) {
  Object.assign(recipe, s.recipe, { slots: { ...s.recipe.slots } });
  pieces = s.pieces.map(clone);
  Object.assign(site, s.site);
  setCustom(s.custom7 && { from: s.custom7.from, colors: { ...s.custom7.colors } });
  setTime(s.time);
  build();
  dirty = true;
  choose([]);
  showMix();
}
function commit() {
  past.length = now + 1;
  past.push(snapshot());
  if (past.length > 80) past.shift();
  now = past.length - 1;
  after();
}
function step(by) {
  if (stroke || !past[now + by]) return;
  now += by;
  restore(past[now]);
  after();
}
function after() {
  $("undo").disabled = now <= 0;
  $("redo").disabled = now >= past.length - 1;
  $("loose").hidden = site.live;
  $("keep").disabled = !site.live;
  $("stats").textContent = `${everything().length} 個部件`;
  showNotes();
  try { localStorage.setItem(STORE, JSON.stringify(toFile())); } catch { say("這個瀏覽器不能自動儲存，記得存成檔案。"); }
}

// ---------- 檔案 ----------

const num = (n) => round(n, 1000);
const toFile = () => ({
  type: "culture", version: 1, name: $("name").value.trim(), recipe: { ...recipe, slots: { ...recipe.slots } }, site: { ...site }, time, custom: custom7,
  pieces: pieces.map((p) => ({ ...p, x: num(p.x), y: num(p.y), z: num(p.z), turn: num(p.turn), size: num(p.size), tilt: p.tilt?.map(num) })),
});

// 檢查過才套用，壞掉的檔案不會動到目前的設計。不認得的欄位不會帶進來
const between = (n, lo, hi) => Number.isFinite(n) && n >= lo && n <= hi;
const known = (id) => typeof id === "string" && Object.hasOwn(CULTURES, id);
const isColor = (c) => typeof c === "string" && /^#[0-9a-f]{6}$/i.test(c);
const wrong = () => { throw new Error("格式不對"); };
function readRecipe(r) {
  if (!r || !Object.hasOwn(FORMS, r.form) || !r.slots || !MIX_SLOTS.every((s) => known(r.slots[s])) || !(r.skin == null || r.skin === "custom" || known(r.skin))) wrong();
  if (![["wide", 1, 20], ["deep", 1, 5], ["floors", 1, 8]].every(([k, lo, hi]) => Number.isInteger(r[k]) && between(r[k], lo, hi)) || !between(r.ruin, 0, 100) || !between(r.seed, 0, 1e9)) wrong();
  const { form, wide, deep, floors, ruin, seed, skin, slots } = r;
  return fitLimits({ form, wide, deep, floors, ruin, seed, skin: skin ?? null, lit: r.lit === true, plates: r.plates !== false, slots: Object.fromEntries(MIX_SLOTS.map((s) => [s, slots[s]])) });
}
function readCustom(c) {
  if (c == null) return null;
  if (!known(c.from) || !c.colors || !Object.keys(PALETTE).every((k) => isColor(c.colors[k]))) wrong();
  return { from: c.from, colors: Object.fromEntries(Object.keys(PALETTE).map((k) => [k, c.colors[k]])) };
}
function readPiece(p) {
  if (!p || !known(p.culture) || !Object.hasOwn(SLOTS, p.slot) || ![p.x, p.z].every((n) => between(n, -400, 400)) || !between(p.y, -20, 200) || !Number.isFinite(p.turn) || !between(p.size, 0.05, 5) || !(p.skin == null || p.skin === "custom" || known(p.skin))) wrong();
  const out = { culture: p.culture, slot: p.slot, x: p.x, y: p.y, z: p.z, turn: p.turn, size: p.size, skin: p.skin ?? null, lit: p.lit === true };
  if (SLOTS[p.slot].size) { if (!between(p.w, 3, 80) || !between(p.d, 3, 80)) wrong(); out.w = p.w; out.d = p.d; }
  if (p.slot === "base") { if (!between(p.h, 0.4, 5)) wrong(); out.h = p.h; if (p.plain === true) out.plain = true; }
  if (p.tilt != null) { if (!Array.isArray(p.tilt) || p.tilt.length !== 2 || !p.tilt.every((n) => between(n, -7, 7))) wrong(); out.tilt = [...p.tilt]; }
  if (Number.isInteger(p.house)) out.house = p.house;
  return out;
}
function fromFile(data) {
  if (data?.type !== "culture" || data.version !== 1 || !Array.isArray(data.pieces) || data.pieces.length > MAX || !Object.hasOwn(TIMES, data.time) || !between(data.site?.x, -400, 400) || !between(data.site?.z, -400, 400)) wrong();
  const next = { recipe: readRecipe(data.recipe), pieces: data.pieces.map(readPiece), site: { live: data.site.live === true, x: data.site.x, z: data.site.z }, time: data.time, custom7: readCustom(data.custom) };
  if (!next.custom7 && (next.recipe.skin === "custom" || next.pieces.some((p) => p.skin === "custom"))) wrong();
  restore(next);
  $("name").value = String(data.name ?? "").slice(0, 40);
  refit = true;
}

function download(blob, ending) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = ($("name").value.trim() || "culture").replace(/[\\/:*?"<>|]/g, "_") + ending;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
  say(`已匯出 ${link.download}`);
}

// 連結：只帶配方和自己調的顏色
const toHash = () => btoa(JSON.stringify({ r: recipe, c: recipe.skin === "custom" ? custom7 : null, t: time })).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
function fromHash(text) {
  const { r, c, t } = JSON.parse(atob(text.replaceAll("-", "+").replaceAll("_", "/")));
  const next = readRecipe(r), colors = readCustom(c);
  if (next.skin === "custom" && !colors) wrong();
  return { recipe: next, custom7: colors, time: Object.hasOwn(TIMES, t) ? t : "day" };
}

// ---------- 小工具 ----------

let hintTimer;
const MOVE = TOUCH ? "拖曳轉視角，兩指縮放和平移。" : "拖曳轉視角，右鍵拖曳平移，滾輪縮放。";
const hint = () => {
  if (state.page !== "parts") return MOVE;
  if (state.tool === "put") return state.part ? `點一下擺上「${title(state.part)}」，可以疊在別的部件上。${TOUCH ? "" : "按 R 轉 90 度。"}` : "先從素材庫選一個部件。";
  if (state.tool === "erase") return "點一下就刪除那個部件。";
  return `點一下選取，再拖曳就能移動。${TOUCH ? "" : "按住 Shift 可以加選或拉方框。"}`;
};
function say(text) {
  $("hint").textContent = text;
  clearTimeout(hintTimer);
  hintTimer = setTimeout(() => ($("hint").textContent = hint()), 5000);
}
const make = (tag, props = {}, ...children) => { const n = Object.assign(document.createElement(tag), props); if (tag === "button") n.type = "button"; n.append(...children); return n; };
const press = (parent, value) => { for (const b of parent.querySelectorAll("[data-value]")) b.setAttribute("aria-pressed", b.dataset.value === String(value)); };
function choice(parent, entries, pick) {
  for (const [value, ...content] of entries) {
    const b = make("button", {}, ...content);
    b.dataset.value = value;
    b.onclick = () => { press(parent, value); pick(value); };
    parent.append(b);
  }
}
const title = (p) => `${CULTURES[p.culture].name}　${partName(p.culture, p.slot)}`;
const usable = () => NAMES.filter((id) => models[id]);

// 選文明的一列。extra 是排在最前面的其他選項
let rows = 0;
function cultureRow(parent, name, pick, { extra = [], lock } = {}) {
  const id = `culture-${rows++}`, select = make("select", { id }), box = make("div", { className: `culture${lock ? " lockable" : ""}` });
  for (const [value, text] of extra) select.append(make("option", { value, textContent: text }));
  for (const [group, label] of Object.entries(GROUPS)) {
    const g = make("optgroup", { label });
    g.append(...NAMES.filter((n) => CULTURES[n].group === group).map((n) => make("option", { value: n, textContent: CULTURES[n].name, disabled: !models[n] })));
    select.append(g);
  }
  const move = (by) => { const list = [...select.options].filter((o) => !o.disabled && o.value !== "mixed"), n = list.findIndex((o) => o.selected); pick(list[(n + by + list.length) % list.length].value); };
  const prev = make("button", { ariaLabel: `${name}：上一個`, textContent: "◀" }), next = make("button", { ariaLabel: `${name}：下一個`, textContent: "▶" });
  prev.onclick = () => move(-1);
  next.onclick = () => move(1);
  select.onchange = () => pick(select.value);
  box.append(make("label", { htmlFor: id, textContent: name }), select, prev, next);
  if (lock) {
    const b = make("button", { className: "lock", ariaLabel: `鎖住${name}`, title: `鎖住${name}` });
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path class="shut" d="M8 11V8a4 4 0 0 1 8 0v3"/><path class="open" d="M8 11V7a4 4 0 0 1 7.6-1.7"/></svg>';
    b.setAttribute("aria-pressed", "false");
    b.onclick = () => { const on = !locks.has(lock); locks[on ? "add" : "delete"](lock); b.setAttribute("aria-pressed", on); };
    box.append(b);
  }
  parent.append(box);
  return { box, select, show: (value) => (select.value = value) };
}

// ---------- 配方分頁 ----------

const slotRows = {};
let allRow, skinRow;
function fitLimits(r) {
  const { limits } = FORMS[r.form];
  for (const [k, [lo, hi]] of Object.entries(limits)) r[k] = clamp(r[k], lo, hi);
  if (FORMS[r.form].odd && r.wide % 2 === 0) r.wide--; // 門要在正中間，所以寬是單數
  return r;
}
function setupMix() {
  allRow = cultureRow($("allRow"), "全部", (id) => { if (id !== "mixed") change(() => { for (const s of MIX_SLOTS) if (!locks.has(s)) recipe.slots[s] = id; }); }, { extra: [["mixed", "混搭中"]] });
  for (const s of MIX_SLOTS) slotRows[s] = cultureRow($("slotRows"), SLOTS[s].name, (id) => change(() => (recipe.slots[s] = id)), { lock: s });
  choice($("forms"), Object.entries(FORMS).map(([id, f]) => [id, f.name]), (id) => change(() => { recipe.form = id; Object.assign(recipe, FORMS[id].start); fitLimits(recipe); refit = true; }));
  for (const id of ["wide", "deep", "floors", "ruin"]) {
    $(id).oninput = () => { change(() => { recipe[id] = Number($(id).value); fitLimits(recipe); }, { save: false }); };
    $(id).onchange = () => { refit = id !== "ruin"; dirty = true; commit(); };
  }
  for (const id of ["plates", "lit"]) $(id).onclick = () => change(() => { recipe[id] = !recipe[id]; if (id === "lit" && recipe.lit) recipe.plates = true; });
  $("random").onclick = () => change(() => {
    // 三個文明分工：一個管牆，一個管屋頂，一個管細節，才不會每個部位都不一樣
    const list = usable(), one = () => list[Math.floor(Math.random() * list.length)], [a, b, c] = [one(), one(), one()];
    const team = { wall: a, window: a, door: a, roof: b, crown: b, arcade: Math.random() < 0.5 ? a : b, base: c, column: c, ornament: c };
    for (const s of MIX_SLOTS) if (!locks.has(s)) recipe.slots[s] = team[s];
    recipe.seed = Math.floor(Math.random() * 1e6);
  });
  skinRow = cultureRow($("skinRow"), "色盤", (id) => change(() => {
    if (id === "custom" && !custom7) startCustom();
    recipe.skin = id === "own" ? null : id;
  }), { extra: [["own", "各用自己的"], ["custom", "自己調"]] });
  for (const p of PRESETS) {
    const b = make("button", {}, p.name, make("small", { textContent: p.note }));
    b.onclick = () => change(() => { Object.assign(recipe, { seed: 1 }, structuredClone(p.recipe)); fitLimits(recipe); refit = true; });
    $("presets").append(b);
  }
  $("keep").onclick = () => { pin(); dirty = true; commit(); say("已固定。改配方會在旁邊蓋一棟新的，也可以到「素材」拆開來改。"); };
}
function showMix() {
  const form = FORMS[recipe.form], used = new Set(MIX_SLOTS.map((s) => recipe.slots[s]));
  allRow.show(used.size === 1 ? [...used][0] : "mixed");
  for (const s of MIX_SLOTS) {
    slotRows[s].show(recipe.slots[s]);
    slotRows[s].box.classList.toggle("unused", form.not.includes(s) || (s === "ornament" && !recipe.plates));
  }
  press($("forms"), recipe.form);
  for (const id of ["wide", "deep", "floors"]) {
    const limit = form.limits[id];
    $(id + "Row").hidden = !limit;
    if (!limit) continue;
    Object.assign($(id), { min: limit[0], max: limit[1], step: id === "wide" && form.odd ? 2 : 1 });
    $(id).value = recipe[id];
    $(id + "Value").textContent = id === "floors" ? `${recipe[id]} 層` : recipe.form === "ring" ? `${recipe[id]} 拱一圈` : `${recipe[id] * 4} 公尺`;
  }
  $("ruin").value = recipe.ruin;
  $("ruinValue").textContent = recipe.ruin ? `${recipe.ruin}%` : "完好";
  $("plates").ariaChecked = recipe.plates;
  $("lit").ariaChecked = recipe.lit && recipe.plates;
  skinRow.show(recipe.skin ?? "own");
  $("customBox").hidden = recipe.skin !== "custom";
  if (recipe.skin === "custom") { showSwatches(); showPicker(); }
  $("loose").hidden = site.live;
}

// ---------- 自己調顏色 ----------

let role = "main";
function startCustom() {
  const from = known(recipe.skin) ? recipe.skin : recipe.slots.wall, { colors } = CULTURES[from];
  // 從現在看到的顏色開始：牆的主體、屋頂的屋頂色
  const colorsNow = recipe.skin === null ? { ...colors, roof: CULTURES[recipe.slots.roof].colors.roof, accent: CULTURES[recipe.slots.ornament].colors.accent, metal: CULTURES[recipe.slots.column].colors.metal } : colors;
  setCustom({ from, colors: Object.fromEntries(Object.keys(PALETTE).map((k) => [k, colorsNow[k]])) });
}
const picker = createPicker($("picker"), {
  input(hex) { custom7.colors[role] = hex; setCustom(custom7); dirty = true; showSwatches(); },
  done() { if (custom7 && JSON.stringify(past[now]?.custom7) !== JSON.stringify(custom7)) commit(); },
  say: (text) => say(text),
});
for (const [k, name] of Object.entries(PALETTE)) {
  const b = make("button", {}, make("i"), name);
  b.dataset.value = k;
  b.onclick = () => { role = k; showSwatches(); showPicker(); };
  $("slots").append(b);
}
function showSwatches() {
  press($("slots"), role);
  for (const b of $("slots").children) b.firstChild.style.setProperty("--c", custom7.colors[b.dataset.value]);
}
const showPicker = () => picker.show(PALETTE[role], custom7.colors[role], null);

// ---------- 素材分頁 ----------

let libraryRow, slotRow, swapRow, tintRow;
const sample = (culture, slot) => ({ culture, slot, x: 0, y: 0, z: 0, turn: 0, size: 1, skin: null, lit: false, ...(slot === "base" ? { w: 8, d: 8, h: 1 } : slot === "roof" ? { w: 8, d: 8 } : {}) });
function setupParts() {
  choice($("tools"), [["pick", "選取"], ["put", "擺放"], ["erase", "擦掉"]], useTool);
  choice($("snaps"), [["2", "2 公尺"], ["1", "1 公尺"], ["0.25", "細調"]], (v) => (state.snap = Number(v)));
  press($("snaps"), 2);
  for (const b of $("browse").children) b.onclick = () => { state.browse = b.dataset.value; showLibrary(); };
  libraryRow = cultureRow($("libraryRow"), "文明", (id) => { state.culture = id; showLibrary(); });
  const select = make("select", { id: "slotPick" }), box = make("div", { className: "culture" });
  select.append(...Object.keys(SLOTS).map((s) => make("option", { value: s, textContent: SLOTS[s].name + (s === "prop1" ? "（一）" : s === "prop2" ? "（二）" : "") })));
  select.onchange = () => { state.slot = select.value; showLibrary(); };
  const go = (by) => { const list = Object.keys(SLOTS); state.slot = list[(list.indexOf(state.slot) + by + list.length) % list.length]; showLibrary(); };
  const prev = make("button", { ariaLabel: "上一種部位", textContent: "◀" }), next = make("button", { ariaLabel: "下一種部位", textContent: "▶" });
  prev.onclick = () => go(-1); next.onclick = () => go(1);
  box.append(make("label", { htmlFor: "slotPick", textContent: "部位" }), select, prev, next);
  $("libraryRow").append(box);
  slotRow = { box, select };

  swapRow = cultureRow($("swapRow"), "文明", (id) => { if (id !== "mixed") edit((p) => (p.culture = id)); }, { extra: [["mixed", "好幾種"]] });
  tintRow = cultureRow($("tintRow"), "顏色", (id) => { if (id !== "mixed") edit((p) => (p.skin = id === "own" ? null : id)); }, { extra: [["mixed", "好幾種"], ["own", "自己的顏色"]] });
  $("shine").onclick = () => { const on = !state.chosen.every((p) => p.lit); edit((p) => (p.lit = on)); };
  $("copy").onclick = () => {
    if (everything().length + state.chosen.length > MAX) return say(`最多 ${MAX} 個部件。`);
    pin();
    const wide = spanOf(state.chosen), house = pieces.reduce((n, p) => Math.max(n, p.house ?? 0), 0) + 1, copies = state.chosen.map((p) => ({ ...p, x: p.x + wide, house }));
    pieces.push(...copies);
    choose(copies);
    dirty = true;
    commit();
  };
  $("remove").onclick = removeChosen;
  $("whole").onclick = () => { const houses = new Set(state.chosen.map((p) => p.house)); choose(everything().filter((p) => state.chosen.includes(p) || (p.house !== undefined && houses.has(p.house)))); };

  // 滑桿：一次選很多個時，方向和大小以整群的中心為準
  const sliders = {
    turn: (v, was) => { const by = (v - was) * Math.PI / 180, c = middle(state.chosen); for (const p of state.chosen) { const x = p.x - c.x, z = p.z - c.z; p.x = c.x + x * Math.cos(by) + z * Math.sin(by); p.z = c.z - x * Math.sin(by) + z * Math.cos(by); p.turn = (p.turn + by + TAU) % TAU; } },
    size: (v, was) => { const k = v / was, c = middle(state.chosen); if (state.chosen.some((p) => !between(p.size * k, 0.05, 5))) return; for (const p of state.chosen) { p.x = c.x + (p.x - c.x) * k; p.z = c.z + (p.z - c.z) * k; p.y = c.y + (p.y - c.y) * k; p.size *= k; } },
    atY: (v, was) => { for (const p of state.chosen) p.y += v - was; },
    atX: (v, was) => { for (const p of state.chosen) p.x += v - was; },
    atZ: (v, was) => { for (const p of state.chosen) p.z += v - was; },
    spanW: (v) => { for (const p of state.chosen) if (SLOTS[p.slot].size) p.w = v; },
    spanD: (v) => { for (const p of state.chosen) if (SLOTS[p.slot].size) p.d = v; },
    spanH: (v) => { for (const p of state.chosen) if (p.slot === "base") p.h = v; },
  };
  for (const [id, apply] of Object.entries(sliders)) {
    $(id).oninput = () => { pin(); apply(Number($(id).value), values()[id]); dirty = true; outputs(); };
    $(id).onchange = () => { label(); commit(); };
  }
}
const middle = (list) => { const xs = list.map((p) => p.x), zs = list.map((p) => p.z); return { x: (Math.min(...xs) + Math.max(...xs)) / 2, z: (Math.min(...zs) + Math.max(...zs)) / 2, y: Math.min(...list.map((p) => p.y)) }; };
const spanOf = (list) => { const xs = list.map((p) => p.x); return Math.max(4, Math.ceil((Math.max(...xs) - Math.min(...xs) + 6) / 2) * 2); };
function values() {
  const p = state.chosen[0], c = middle(state.chosen), sized = state.chosen.find((q) => SLOTS[q.slot].size), base = state.chosen.find((q) => q.slot === "base");
  return { turn: (Math.round(p.turn * 180 / Math.PI) + 360) % 360, size: p.size, atY: c.y, atX: c.x, atZ: c.z, spanW: sized?.w, spanD: sized?.d, spanH: base?.h };
}
function outputs() {
  const v = values();
  for (const [id, text] of Object.entries({ turn: `${v.turn} 度`, size: `${Math.round(v.size * 100)}%`, atY: `${round(v.atY, 100)} 公尺`, atX: `${round(v.atX, 100)} 公尺`, atZ: `${round(v.atZ, 100)} 公尺`, spanW: `${v.spanW} 公尺`, spanD: `${v.spanD} 公尺`, spanH: `${v.spanH} 公尺` })) $(id + "Value").textContent = text;
}
function edit(apply) {
  pin();
  state.chosen.forEach(apply);
  dirty = true;
  label();
  commit();
}
function choose(list) {
  state.chosen = list;
  dirty = true;
  label();
}
function label() {
  const list = state.chosen;
  $("chosen").hidden = !list.length;
  if (!list.length) return;
  $("chosenName").textContent = list.length === 1 ? title(list[0]) : `選了 ${list.length} 個部件`;
  const same = (get) => (new Set(list.map(get)).size === 1 ? get(list[0]) : "mixed");
  for (const r of [swapRow, tintRow]) r.select.options[0].hidden = true;
  swapRow.show(same((p) => p.culture));
  tintRow.show(same((p) => p.skin ?? "own"));
  $("shine").ariaChecked = list.every((p) => p.lit);
  $("spanRow").hidden = !list.some((p) => SLOTS[p.slot].size);
  $("spanHRow").hidden = !list.some((p) => p.slot === "base");
  const v = values();
  for (const id of Object.keys(v)) if (v[id] !== undefined) $(id).value = v[id];
  outputs();
}
function removeChosen() {
  if (!state.chosen.length) return;
  pin();
  const gone = new Set(state.chosen);
  pieces = pieces.filter((p) => !gone.has(p));
  choose([]);
  commit();
}

function showLibrary() {
  press($("browse"), state.browse);
  const byCulture = state.browse === "culture";
  libraryRow.box.hidden = !byCulture;
  slotRow.box.hidden = byCulture;
  $("about").hidden = !byCulture;
  libraryRow.show(state.culture);
  slotRow.select.value = state.slot;
  if (byCulture) {
    const c = CULTURES[state.culture], colors = Object.keys(PALETTE).map((k) => c.colors[k]);
    $("place").textContent = c.place;
    $("strip").replaceChildren(...colors.map((hex) => { const i = make("i"); i.style.background = hex; return i; }));
    $("strip").ariaLabel = `代表色：${Object.entries(PALETTE).map(([k, n]) => `${n} ${c.colors[k]}`).join("、")}`;
    $("read").replaceChildren(...c.read.map((text) => make("li", { textContent: text })));
    $("myth").hidden = !c.myth;
    $("refLine").hidden = !c.ref;
    if (c.ref) $("ref").href = refLink(state.culture);
  }
  const list = byCulture ? Object.keys(SLOTS).map((s) => [state.culture, s]) : usable().map((id) => [id, state.slot]);
  view.clearThumbs();
  $("shelf").replaceChildren(...list.map(([culture, slot]) => {
    const part = sample(culture, slot), c = make("canvas", { width: view.THUMB, height: view.THUMB }), name = partName(culture, slot), b = make("button", {}, c, make("span", { textContent: byCulture ? name : `${CULTURES[culture].name}　${name}` }));
    c.setAttribute("aria-hidden", "true");
    b.setAttribute("aria-pressed", state.part?.culture === culture && state.part?.slot === slot);
    b.onclick = () => { state.part = part; for (const o of $("shelf").children) o.setAttribute("aria-pressed", o === b); choose([]); useTool("put"); if (matchMedia("(max-width: 720px)").matches) say(hint()); };
    queueMicrotask(() => view.thumb(part, c));
    return b;
  }));
}
function useTool(tool = state.tool) {
  state.tool = tool;
  if (tool !== "pick") choose([]);
  press($("tools"), tool);
  canvas.classList.toggle("put", state.page === "parts" && tool !== "pick");
  view.preview(null);
  clearTimeout(hintTimer);
  $("hint").textContent = hint();
}

// ---------- 觀察分頁 ----------

const LOOKS = { normal: ["一般", "原本的顏色和光線。"], shape: ["剪影", "只剩輪廓。遠看或在霧裡，還認得出來是什麼嗎？"], gray: ["灰階", "拿掉顏色，只看明暗。牆、屋頂和重點分得開嗎？"] };
function setTime(name) { time = name; view.useTime(name); press($("times"), name); }
let kept = [];
function setupSee() {
  choice($("times"), Object.entries(TIMES).map(([id, t]) => [id, t.name]), (id) => { setTime(id); commit(); });
  choice($("looks3"), Object.entries(LOOKS).map(([id, [name]]) => [id, name]), (id) => { state.look = id; view.useLook(id); $("lookNote").textContent = LOOKS[id][1]; });
  press($("looks3"), "normal");
  $("lookNote").textContent = LOOKS.normal[1];
  $("men").ariaChecked = true;
  $("men").onclick = () => { state.men = !state.men; $("men").ariaChecked = view.people.visible = state.men; };
  try { const list = JSON.parse(localStorage.getItem(KEPT)); if (Array.isArray(list)) kept = list.filter((k) => { try { readRecipe(k.recipe); readCustom(k.custom7); return typeof k.image === "string" && k.image.startsWith("data:image/jpeg"); } catch { return false; } }); } catch { /* 沒有收藏 */ }
  $("save2").onclick = () => {
    if (kept.length >= 12) return say("最多收藏 12 個，先移除一個。");
    refresh();
    view.picture((image) => {
      kept.push({ recipe: structuredClone(recipe), custom7: recipe.skin === "custom" ? structuredClone(custom7) : null, name: nameOf(recipe), image });
      storeKept();
      say("已收藏。");
    }, "url", 320);
  };
}
// 用占比最大的兩三個文明當名字
function nameOf(r) {
  const { ranked } = observe(r, (id) => CULTURES[id].colors);
  return `${ranked.slice(0, 3).map(([id]) => CULTURES[id].name).join("＋")}，${FORMS[r.form].name}`;
}
function storeKept() {
  try { localStorage.setItem(KEPT, JSON.stringify(kept)); } catch { say("這個瀏覽器的空間滿了，收藏只會留到關掉網頁。"); }
  showKept();
}
function showKept() {
  $("noneKept").hidden = kept.length > 0;
  $("kept").replaceChildren(...kept.map((k, n) => {
    const see = make("button", { className: "see" }, make("img", { src: k.image, alt: "" }), make("span", { textContent: k.name })), drop = make("button", { className: "drop", textContent: "移除", ariaLabel: `移除${k.name}` });
    see.onclick = () => change(() => { Object.assign(recipe, structuredClone(k.recipe)); if (k.custom7) setCustom(structuredClone(k.custom7)); refit = true; });
    drop.onclick = () => { kept.splice(n, 1); storeKept(); ($("kept").querySelectorAll(".drop")[Math.min(n, kept.length - 1)] ?? $("save2")).focus(); };
    return make("li", {}, see, drop);
  }));
}
function showNotes() {
  const colors = (id) => (recipe.skin === "custom" ? custom.colors : CULTURES[recipe.skin ?? id].colors);
  const { ranked, axes, wallRoof } = observe(recipe, colors), pct = (n) => `${Math.round(n * 100)}%`, name = (id) => CULTURES[id].name;
  const [first, second] = ranked, spread = axes.reduce((a, b) => (b.gap > a.gap ? b : a));
  const lead = !second ? `全部都是${name(first[0])}。`
    : first[1] >= 0.45 ? `${name(first[0])}是主調，約占 ${pct(first[1])}，其次是${name(second[0])}（${pct(second[1])}）。`
    : `沒有明顯的主調，最多的${name(first[0])}只占約 ${pct(first[1])}。想統一一點，可以把牆和屋頂換成同一個文明。`;
  const { lowest: lo, highest: hi } = spread;
  const clash = spread.gap < 3 ? "各部位的造型傾向很接近，看起來會像同一套。"
    : `差最多的是「${spread.low}或${spread.high}」：${SLOTS[hi.slot].name}偏${spread.high}（${name(recipe.slots[hi.slot])} ${hi.value}），${SLOTS[lo.slot].name}偏${spread.low}（${name(recipe.slots[lo.slot])} ${lo.value}）。想要反差就留著，想要一致先改這兩個。`;
  const tone = wallRoof >= 1.8 ? `牆和屋頂的明暗差 ${wallRoof.toFixed(1)} 倍，遠看分得開。` : `牆和屋頂的明暗只差 ${wallRoof.toFixed(1)} 倍，遠看容易連成一塊。`;
  const table = make("table"), body = make("tbody");
  for (const a of axes) body.append(make("tr", {}, make("th", { scope: "row", textContent: `${a.low} 0，${a.high} 10` }), make("td", { textContent: a.mean.toFixed(1) })));
  table.append(body);
  $("notes").replaceChildren(...[["主調", lead], ["造型", clash], ["明暗", tone]].flatMap(([t, d]) => [make("dt", { textContent: t }), make("dd", { textContent: d })]), make("dt", { textContent: "整體傾向（依面積加權）" }), make("dd", {}, table));
}

// ---------- 滑鼠、手指和鍵盤 ----------

let stroke = null;
const fingers = new Set();
const snap = (n) => Math.round(n / state.snap) * state.snap;

// 部件要放在哪裡：指到平面就疊上去，紋飾會貼在牆上，指到側面就放在旁邊的地上
function spot() {
  if (!state.part) return null;
  const at = view.hit(), part = { ...state.part, turn: state.ghostTurn };
  if (at && part.slot === "ornament" && Math.abs(at.normal.y) < 0.5) {
    const turn = Math.atan2(at.normal.x, at.normal.z);
    return { ...part, turn, x: at.point.x + at.normal.x * 0.02, y: Math.max(1, round(at.point.y, 4)), z: at.point.z + at.normal.z * 0.02 };
  }
  if (at && at.normal.y > 0.6) return { ...part, x: snap(at.point.x), y: round(at.point.y, 100) + (part.slot === "ornament" ? 1 : 0), z: snap(at.point.z) };
  const y = at ? at.piece.y : 0, on = at ? at.point.clone().addScaledVector(at.normal, 0.6) : view.ground(0);
  return on && { ...part, x: snap(on.x), y: (at ? y : 0) + (part.slot === "ornament" ? 1 : 0), z: snap(on.z) };
}
function put() {
  if (!state.part) return say("先從素材庫選一個部件。");
  if (everything().length >= MAX) return say(`最多 ${MAX} 個部件。`);
  const p = spot();
  if (!p) return say("這裡放不了，指著地面或別的部件。");
  pieces.push(p);
  dirty = true;
  commit();
}
function tap(shift) {
  if (state.page !== "parts") return;
  if (state.tool === "put") return put();
  const found = view.hit()?.piece;
  if (state.tool === "erase") { if (found) { choose([found]); removeChosen(); } return; }
  if (!shift) return choose(found ? [found] : []);
  if (found) choose(state.chosen.includes(found) ? state.chosen.filter((p) => p !== found) : [...state.chosen, found]);
}

// 用 capture 比轉視角的程式先收到，才能決定這一下是移動部件還是轉視角
$("scene").addEventListener("pointerdown", (e) => {
  if (e.target !== canvas) return;
  fingers.add(e.pointerId);
  lastPointer = e;
  if (fingers.size > 1) { cancel(); return; }
  if (e.button !== 0) return;
  view.aim(e.clientX, e.clientY);
  stroke = { sx: e.clientX, sy: e.clientY, shift: e.shiftKey };
  if (state.page !== "parts" || state.tool !== "pick") return;
  if (e.shiftKey) { stroke.box = true; view.controls.enabled = false; return; }
  const at = view.hit();
  if (at && state.chosen.includes(at.piece)) {
    view.controls.enabled = false;
    stroke.move = { level: at.point.y, x: at.point.x, z: at.point.z, dx: 0, dz: 0 };
  }
}, true);
addEventListener("pointermove", (e) => {
  if (!stroke || fingers.size > 1) { if (e.target === canvas && e.pointerType !== "touch") lastPointer = e; return; }
  lastPointer = e;
  if (!stroke.far && Math.hypot(e.clientX - stroke.sx, e.clientY - stroke.sy) < 5) return;
  stroke.far = true;
  if (stroke.box) {
    const area = $("scene").getBoundingClientRect(), [x, x2] = [stroke.sx, e.clientX].sort((a, b) => a - b), [y, y2] = [stroke.sy, e.clientY].sort((a, b) => a - b);
    stroke.area = { x, y, x2, y2 };
    $("box").hidden = false;
    Object.assign($("box").style, { left: x - area.left + "px", top: y - area.top + "px", width: x2 - x + "px", height: y2 - y + "px" });
  } else if (stroke.move) {
    view.aim(e.clientX, e.clientY);
    const m = stroke.move, at = view.ground(m.level);
    if (!at) return;
    const dx = snap(at.x - m.x), dz = snap(at.z - m.z);
    if (dx === m.dx && dz === m.dz) return;
    pin();
    for (const p of state.chosen) { p.x += dx - m.dx; p.z += dz - m.dz; }
    m.dx = dx; m.dz = dz;
    dirty = stroke.changed = true;
    label();
  }
});
function finish(e) {
  const s = stroke;
  stroke = null;
  view.controls.enabled = true;
  $("box").hidden = true;
  if (!s) return;
  if (s.area) {
    const inside = everything().filter((p) => { const q = view.onScreen(p); return q && q.x > s.area.x && q.x < s.area.x2 && q.y > s.area.y && q.y < s.area.y2; });
    choose([...new Set([...state.chosen, ...inside])]);
  } else if (s.changed) commit();
  else if (!s.far) { view.aim(e.clientX, e.clientY); tap(s.shift); }
}
function cancel() {
  if (stroke?.changed) restore(past[now]);
  stroke = null;
  view.controls.enabled = true;
  $("box").hidden = true;
}
addEventListener("pointerup", (e) => {
  const mine = fingers.delete(e.pointerId);
  if (mine && e.button === 0) finish(e);
  if (e.pointerType === "touch") { lastPointer = null; view.preview(null); }
});
addEventListener("pointercancel", (e) => { fingers.delete(e.pointerId); cancel(); lastPointer = null; });
canvas.addEventListener("pointerleave", () => { if (!stroke) { lastPointer = null; view.preview(null); } });
canvas.addEventListener("contextmenu", (e) => e.preventDefault());
addEventListener("blur", () => { fingers.clear(); cancel(); });

canvas.addEventListener("keydown", (e) => {
  const by = { ArrowLeft: [-0.1, 0, 1], ArrowRight: [0.1, 0, 1], ArrowUp: [0, -0.08, 1], ArrowDown: [0, 0.08, 1], "+": [0, 0, 0.9], "=": [0, 0, 0.9], "-": [0, 0, 1.1] }[e.key];
  if (by && !e.ctrlKey && !e.metaKey) {
    e.preventDefault();
    const { camera, controls } = view, arm = camera.position.clone().sub(controls.target), r = clamp(arm.length() * by[2], controls.minDistance, controls.maxDistance);
    const theta = Math.atan2(arm.x, arm.z) + by[0], phi = clamp(Math.acos(clamp(arm.y / arm.length(), -1, 1)) + by[1], 0.02, controls.maxPolarAngle);
    camera.position.set(Math.sin(phi) * Math.sin(theta), Math.cos(phi), Math.sin(phi) * Math.cos(theta)).multiplyScalar(r).add(controls.target);
    controls.update();
  } else if (e.key === "Enter" && !stroke && state.page === "parts") {
    e.preventDefault();
    const box = canvas.getBoundingClientRect();
    view.camera.updateMatrixWorld();
    view.aim(box.left + box.width / 2, box.top + box.height / 2);
    tap(e.shiftKey);
  }
});
addEventListener("keydown", (e) => {
  if (e.target.matches("input[type=text], input[type=number], select")) return;
  const key = e.key.toLowerCase();
  if ((e.ctrlKey || e.metaKey) && (key === "z" || key === "y")) { e.preventDefault(); step(key === "y" || e.shiftKey ? 1 : -1); }
  else if (e.ctrlKey || e.metaKey || e.altKey || state.page !== "parts" || stroke) return;
  else if ((key === "delete" || key === "backspace") && state.chosen.length) removeChosen();
  else if (key === "escape") { choose([]); useTool("pick"); }
  else if (key === "r") {
    if (state.tool === "put") state.ghostTurn = (state.ghostTurn + Math.PI / 2) % TAU;
    else if (state.chosen.length) { $("turn").value = (values().turn + 90) % 360; pinTurn(); }
  }
});
function pinTurn() { // 整群一起轉 90 度
  pin();
  const c = middle(state.chosen);
  for (const p of state.chosen) { const x = p.x - c.x, z = p.z - c.z; p.x = c.x + z; p.z = c.z - x; p.turn = (p.turn + Math.PI / 2) % TAU; }
  dirty = true;
  label();
  commit();
}

// ---------- 分頁和按鈕 ----------

const tabs = [...$("tabs").children];
function openTab(tab) {
  for (const t of tabs) {
    t.setAttribute("aria-selected", t === tab);
    t.tabIndex = t === tab ? 0 : -1;
    $(t.getAttribute("aria-controls")).hidden = t !== tab;
  }
  $("panel").scrollTop = 0;
  state.page = tab.id.slice(4);
  view.grid.visible = state.page === "parts";
  if (state.page !== "parts") choose([]); else if (!$("shelf").children.length) showLibrary();
  if (state.page === "see") showKept();
  useTool(state.page === "parts" ? state.tool : "pick");
}
for (const [n, tab] of tabs.entries()) {
  tab.onclick = () => openTab(tab);
  tab.onkeydown = (e) => {
    const to = { ArrowLeft: n - 1, ArrowRight: n + 1, Home: 0, End: tabs.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    const next = tabs[(to + tabs.length) % tabs.length];
    openTab(next);
    next.focus();
  };
}
$("undo").onclick = () => step(-1);
$("redo").onclick = () => step(1);
for (const b of $("views").children) b.onclick = () => view.view(b.dataset.view);

$("name").onchange = after;
$("save").onclick = () => download(new Blob([JSON.stringify(toFile())], { type: "application/json" }), ".culture.json");
$("open").onclick = () => $("file").click();
$("file").onchange = async () => {
  const file = $("file").files[0];
  $("file").value = "";
  if (!file) return;
  try { fromFile(JSON.parse(await file.text())); commit(); say(`已讀取 ${file.name}`); }
  catch { say("讀不了這個檔案。請選「存成檔案」產生的 .culture.json。"); }
};
$("glb").onclick = async () => {
  if (!everything().length) return say("場景是空的，沒有東西可以匯出。");
  $("glb").disabled = true;
  try { download(new Blob([await view.toGlb(everything())], { type: "model/gltf-binary" }), ".glb"); }
  catch (e) { console.error(e); say("匯出失敗，請確認網路後再試一次。"); }
  $("glb").disabled = false;
};
$("picture").onclick = () => { refresh(); view.picture((blob) => (blob ? download(blob, ".png") : say("圖片存不了，請再試一次。"))); };
$("link").onclick = async () => {
  const url = `${location.origin}${location.pathname}#${toHash()}`;
  try { await navigator.clipboard.writeText(url); say("已複製連結。對方打開就會看到同一個配方。"); }
  catch { history.replaceState(null, "", url); say("沒辦法自動複製，連結已經放在網址列，請從那裡複製。"); }
};
$("clear").onclick = () => { pin(); pieces = []; Object.assign(site, { live: false, x: 0, z: 0 }); choose([]); commit(); say("已清空。按「復原」可以找回來。"); };

// ---------- 開始 ----------

function refresh() {
  if (!dirty) return;
  dirty = false;
  view.sync(everything());
  view.mark(state.chosen);
  if (state.men) view.placePeople();
  if (refit) { refit = false; view.view("corner"); }
}
const resize = () => view.resize(Math.max($("scene").clientWidth, 1), Math.max($("scene").clientHeight, 1));
new ResizeObserver(resize).observe($("scene"));
resize();

await loadModels();
const missing = NAMES.filter((id) => !models[id]);
if (missing.length === NAMES.length) $("hint").textContent = "模型載入失敗，請確認網路後重新整理。";
else {
  setupMix();
  setupParts();
  setupSee();
  setTime("day");
  try { fromFile(JSON.parse(localStorage.getItem(STORE))); } catch { Object.assign(recipe, structuredClone(PRESETS[0].recipe)); build(); showMix(); }
  commit();
  if (location.hash.length > 1) { // 別人給的配方連結：蓋在原本的設計上，按復原就會回來
    try {
      const got = fromHash(location.hash.slice(1));
      restore({ ...got, pieces: [], site: { live: true, x: 0, z: 0 } });
      commit();
      say("已打開連結裡的配方。按「復原」可以回到你原本的設計。");
    } catch { say("這個配方連結不完整，沒有套用。"); }
    history.replaceState(null, "", location.pathname + location.search);
  }
  label();
  refit = true;
  if (!$("hint").textContent.startsWith("已打開") && !$("hint").textContent.startsWith("這個配方")) $("hint").textContent = missing.length ? `有 ${missing.length} 個文明沒載到，先用別的造型頂替。重新整理可以再試一次。` : hint();

  // 場景檢測（check/）。取了名稱的設計，結果分開記
  globalThis.checkScene = { ...view.inspecting, get part() { return $("name").value.trim() || undefined; } };
  dispatchEvent(new Event("checkscene"));

  let seen = "";
  (function frame() {
    requestAnimationFrame(frame);
    view.controls.update();
    refresh();
    // 還沒放下的部件跟著游標
    const key = lastPointer && `${lastPointer.clientX},${lastPointer.clientY},${state.ghostTurn},${now},${view.camera.position.x},${view.camera.position.z},${state.part?.culture}${state.part?.slot}`;
    if (state.page === "parts" && state.tool === "put" && state.part && lastPointer && !stroke?.far) {
      if (key !== seen) { seen = key; view.camera.updateMatrixWorld(); view.aim(lastPointer.clientX, lastPointer.clientY); view.preview(spot()); }
    } else if (seen) { seen = ""; view.preview(null); }
    view.draw();
    if (state.page === "parts") view.drawThumbs(12);
  })();
}
