// 數值調整：拉動數值，用真正的規則模擬一位玩家的前幾分鐘。要多調一個數值，改 drift2/game/knobs.js
import { KNOBS, apply, pack } from "../drift2/game/knobs.js";
import { HABITS, REPEAT, longestGap, simulate } from "../drift2/game/simulate.js";
import { STARTS } from "../drift2/game/starts.js";

const $ = (id) => document.getElementById(id);
const make = (tag, props = {}, ...inside) => { const node = Object.assign(document.createElement(tag), props); node.append(...inside); return node; };
const draw = (tag, attrs = {}, ...inside) => {
  const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  node.append(...inside);
  return node;
};
const clock = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;

/* ---------- 數值 ---------- */

const PLAYER = [ // 假設的玩家：只影響模擬，不會存進遊戲
  { id: "hookEvery", group: "假設的玩家", name: "幾秒勾到一塊碎片", unit: "秒", min: 2, max: 60, step: 1, start: HABITS.hookEvery },
  { id: "visit", group: "假設的玩家", name: "在一座島上待多久", unit: "秒", min: 20, max: 300, step: 10, start: HABITS.visit },
];
const SAVE = "tune-values", ALL = [...KNOBS, ...PLAYER];
const BEFORE = { air: [90, 45], airPerSaplingTime: [20, 15], cropTime: [150] }; // 遊戲以前的數值。以前連沒改過的也記，這些不能當成使用者改的
let values = {};
try {
  const kept = JSON.parse(localStorage.getItem(SAVE)) ?? {};
  values = kept.changed ?? Object.fromEntries(Object.entries(kept).filter(([id, v]) => !BEFORE[id]?.includes(v)));
} catch { /* 第一次用，或瀏覽器不讓網頁記東西 */ }
values = Object.fromEntries(ALL.map((k) => [k.id, typeof values[k.id] === "number" ? Math.min(k.max, Math.max(k.min, values[k.id])) : k.start]));

const rows = new Map();
for (const group of new Set(ALL.map((k) => k.group))) {
  const set = make("fieldset", {}, make("legend", { textContent: group }));
  if (group === PLAYER[0].group) set.append(make("p", { className: "soft", textContent: "只影響這一頁的模擬，不會帶進遊戲。" }));
  for (const k of ALL.filter((k) => k.group === group)) {
    const input = make("input", { type: "range", id: k.id, min: k.min, max: k.max, step: k.step }), out = make("output"), row = make("div", { className: "knob" }, make("label", { htmlFor: k.id, textContent: k.name }), out, input);
    out.htmlFor = k.id;
    input.addEventListener("input", () => { values[k.id] = Number(input.value); refresh(); });
    rows.set(k.id, { k, row, input, out });
    set.append(row);
  }
  $("knobs").append(set);
}

/* ---------- 模擬和檢查 ---------- */

const habits = (v) => ({ hookEvery: v.hookEvery, visit: v.visit });
const starts = Object.fromEntries(ALL.map((k) => [k.id, k.start]));
let now, was, seconds;
function run() {
  seconds = Number($("minutes").value) * 60;
  apply();
  was = simulate(seconds, habits(values)); // 原本的遊戲數值，配上同一位玩家
  apply(values);
  now = simulate(seconds, habits(values));
}
function check() {
  const first = (kind) => now.events.find((e) => e.kind === kind)?.t, dock = first("dock"), trade = first("trade"), build = first("build"), plant = first("plant");
  const list = [], add = (ok, text) => list.push([ok, text]);
  if (dock === undefined) add(false, "這段時間內沒有靠岸。");
  else {
    const amber = now.events.filter((e) => e.kind === "amber" && e.t < dock).length, price = values.firstPrice;
    add(amber >= price, amber >= price ? `第一次靠岸（${clock(dock)}）時有 ${amber} 顆琥珀，換得起樹苗。` : `第一次靠岸（${clock(dock)}）時只有 ${amber} 顆琥珀，樹苗要 ${price} 顆，會換不起。`);
    add(build < dock, build < dock ? `靠岸以前就鋪好第一格地基（${clock(build)}）。` : "靠岸以前還鋪不了地基，換到樹苗也沒地方種。");
  }
  add(trade <= 240, trade === undefined ? "這段時間內沒有交易。" : `第一次交易在 ${clock(trade)}${trade <= 240 ? "。" : "，超過 4 分鐘，玩家可能等太久。"}`);
  add(plant <= 600, plant === undefined ? "這段時間內沒有種下樹苗。" : `第一株樹苗在 ${clock(plant)} 種下。`);
  const gap = longestGap(now.events, seconds);
  add(gap.long <= 90, `最長的空檔 ${Math.round(gap.long)} 秒：從 ${clock(gap.from.t)}「${gap.from.text}」到 ${clock(gap.to.t)}「${gap.to.text}」${gap.long <= 90 ? "。" : "。超過 90 秒，中間可以加一點東西。"}`);
  const { stone = 0, ice = 0, amber = 0 } = now.state.bag;
  add(null, `結束時還剩石塊 ${stone}、冰 ${ice}、琥珀 ${amber}。剩很多代表沒有地方用。`);
  $("checks").replaceChildren(...list.map(([ok, text]) => make("li", { className: ok === null ? "info" : ok ? "" : "no" }, make("span", { textContent: text }))));
}

/* ---------- 圖：時間表一條，下面是琥珀和石塊的數量，共用同一條時間軸 ---------- */

const ENDS = { dock: "leave", rain: "clear" }; // 這幾種有長度，畫成一段
const LANES = [["dock", "在島上"], ["sight", "路過的景色"], ["rain", "光雨"], ["build", "鋪地基"], ["trade", "換東西"], ["plant", "種樹"]];
const LEFT = 104, RIGHT = 16, LANE = 30, TALL = 96, GAP = 44;
let wide = 0, cross = null, at = null;
const x = (t) => LEFT + (t / seconds) * (wide - LEFT - RIGHT);
const nice = (most) => { const step = [1, 2, 5, 10, 20, 50, 100, 200, 500].find((s) => most / s <= 3) ?? 1000; return { step, top: Math.max(step, Math.ceil(most / step) * step) }; };
function steps(samples, field, y) { // 數量是一階一階變的，不要畫成斜線
  let d = "", last = null;
  for (const s of samples) {
    const px = x(s.t).toFixed(1), py = y(s[field]).toFixed(1);
    d += last === null ? `M${px} ${py}` : `H${px}` + (py !== last ? `V${py}` : "");
    last = py;
  }
  return d;
}
function paint() {
  wide = Math.max($("charts").clientWidth, 280);
  const changed = pack(values) !== "", lanes = LANES.length * LANE, tall = lanes + (GAP + TALL) * 2 + 32;
  const svg = draw("svg", { viewBox: `0 0 ${wide} ${tall}`, height: tall, "aria-hidden": "true" });
  const minute = seconds / 60, every = [1, 2, 5, 10].find((m) => (wide - LEFT) / (minute / m) > 44) ?? 10;
  for (let m = 0; m <= minute; m += every) {
    svg.append(draw("line", { x1: x(m * 60), x2: x(m * 60), y1: 0, y2: tall - 28, stroke: "var(--grid)" }));
    const label = draw("text", { x: x(m * 60), y: tall - 8, "text-anchor": "middle" });
    label.textContent = m === 0 ? "0 分" : m;
    svg.append(label);
  }
  LANES.forEach(([kind, name], i) => {
    const y = i * LANE + LANE / 2, label = draw("text", { x: 0, y: y + 5 });
    label.textContent = name;
    svg.append(label);
    const shown = now.events.filter((e) => e.kind === kind);
    if (ENDS[kind]) for (const e of shown) {
      const end = now.events.find((o) => o.kind === ENDS[kind] && o.t >= e.t)?.t ?? seconds;
      svg.append(draw("rect", { x: x(e.t), y: y - 8, width: Math.max(x(end) - x(e.t), 4), height: 16, rx: 4, fill: "var(--accent)" }));
    } else for (const e of shown) svg.append(draw("circle", { cx: x(e.t), cy: y, r: 5, fill: "var(--accent)", stroke: "var(--surface)", "stroke-width": 2 }));
  });
  [["amber", "手上的琥珀"], ["stone", "手上的石塊"]].forEach(([field, name], i) => {
    const top = lanes + GAP + i * (TALL + GAP), series = changed ? [...now.samples, ...was.samples] : now.samples, { step, top: most } = nice(Math.max(...series.map((s) => s[field])));
    const y = (v) => top + TALL - (v / most) * TALL, title = draw("text", { x: 0, y: top - 12, class: "name" });
    title.textContent = name;
    svg.append(title);
    for (let v = 0; v <= most; v += step) {
      const label = draw("text", { x: LEFT - 8, y: y(v) + 5, "text-anchor": "end" });
      label.textContent = v;
      svg.append(draw("line", { x1: LEFT, x2: wide - RIGHT, y1: y(v), y2: y(v), stroke: v ? "var(--grid)" : "var(--line)" }), label);
    }
    if (changed) svg.append(draw("path", { d: steps(was.samples, field, y), fill: "none", stroke: "#8a94b8", "stroke-width": 2, "stroke-linejoin": "round" }));
    const line = steps(now.samples, field, y);
    svg.append(draw("path", { d: `${line}V${y(0)}H${LEFT}Z`, fill: "var(--accent)", opacity: 0.1 }), draw("path", { d: line, fill: "none", stroke: "var(--accent)", "stroke-width": 2, "stroke-linejoin": "round" }));
  });
  cross = draw("line", { y1: 0, y2: tall - 28, stroke: "var(--ink)", visibility: "hidden" });
  svg.append(cross);
  $("charts").replaceChildren(svg);
  $("key").hidden = !changed;
  if (at !== null) point(at);
}

/* ---------- 指到哪裡，就顯示那個時間的數字 ---------- */

function point(t, px, py) {
  at = Math.min(seconds, Math.max(0, Math.round(t / 5) * 5));
  const s = now.samples[Math.min(now.samples.length - 1, at / 5)], near = now.events.filter((e) => !REPEAT.includes(e.kind) && Math.abs(e.t - at) <= seconds / 60).slice(0, 3), box = $("charts").getBoundingClientRect(), tip = $("tip");
  cross.setAttribute("x1", x(at));
  cross.setAttribute("x2", x(at));
  cross.setAttribute("visibility", "visible");
  tip.replaceChildren(make("b", { textContent: clock(at) }), make("span", { textContent: `琥珀 ${s.amber}　石塊 ${s.stone}　冰 ${s.ice}` }), make("span", { textContent: `氧氣範圍 ${s.radius} 公尺` }), ...near.map((e) => make("span", { className: "soft", textContent: `${clock(e.t)} ${e.text}` })));
  tip.hidden = false;
  const left = px ?? box.left + x(at), top = py ?? box.top + 40;
  tip.style.left = `${Math.max(8, left + 16 + tip.offsetWidth > innerWidth ? left - 16 - tip.offsetWidth : left + 16)}px`;
  tip.style.top = `${Math.min(Math.max(8, top + 16), innerHeight - tip.offsetHeight - 8)}px`;
}
function away() {
  at = null;
  $("tip").hidden = true;
  cross?.setAttribute("visibility", "hidden");
}
$("charts").addEventListener("pointermove", (e) => {
  const px = e.clientX - $("charts").getBoundingClientRect().left;
  if (px < LEFT - 12) return away();
  point((px - LEFT) / (wide - LEFT - RIGHT) * seconds, e.clientX, e.clientY);
});
$("charts").addEventListener("pointerleave", away);
$("charts").addEventListener("blur", away);
$("charts").addEventListener("focus", () => $("charts").matches(":focus-visible") && point(0));
$("charts").addEventListener("keydown", (e) => {
  const step = { ArrowLeft: -5, ArrowRight: 5, PageDown: 60, PageUp: -60, Home: -Infinity, End: Infinity }[e.key];
  if (step === undefined) return void (e.key === "Escape" && away());
  e.preventDefault();
  point((at ?? 0) + step);
});

/* ---------- 清單、改動、按鈕 ---------- */

function list() {
  const events = now.events.filter((e) => $("all").checked || !REPEAT.includes(e.kind));
  $("events").replaceChildren(...events.map((e) => make("tr", {}, make("td", { textContent: clock(e.t) }), make("td", { textContent: e.text }))));
}
const changes = () => KNOBS.filter((k) => values[k.id] !== k.start);
function refresh() {
  for (const { k, row, input, out } of rows.values()) {
    input.value = values[k.id];
    out.textContent = `${values[k.id]} ${k.unit}`;
    input.setAttribute("aria-valuetext", out.textContent);
    row.classList.toggle("changed", values[k.id] !== k.start);
  }
  run();
  check();
  paint();
  list();
  const done = changes();
  $("none").hidden = done.length > 0;
  $("changes").replaceChildren(...done.map((k) => make("li", {}, `${k.name}：${k.start} → ${values[k.id]} ${k.unit}`, make("small", { textContent: `${k.file} 的 ${k.field}` }))));
  $("play").href = `../drift2/?tune=${pack(values)}`;
  $("starts").replaceChildren(...STARTS.map(({ id, name, note }) => make("li", {}, make("a", { href: `../drift2/?tune=${pack(values)}&from=${id}`, textContent: name }), make("small", { textContent: note }))));
  $("copy").disabled = !done.length;
  $("said").textContent = "";
  // 只記改過的，遊戲的數值變了才會跟著變
  try { localStorage.setItem(SAVE, JSON.stringify({ changed: Object.fromEntries(ALL.filter((k) => values[k.id] !== k.start).map((k) => [k.id, values[k.id]])) })); } catch { /* 記不了就算了 */ }
}
$("minutes").addEventListener("change", refresh);
$("all").addEventListener("change", list);
$("reset").addEventListener("click", () => { values = { ...starts }; refresh(); $("said").textContent = "已還原成遊戲現在的數值。"; });
$("copy").addEventListener("click", async () => {
  const text = changes().map((k) => `${k.name}：${k.start} → ${values[k.id]} ${k.unit}（${k.file} 的 ${k.field}）`).join("\n");
  try {
    await navigator.clipboard.writeText(text);
    $("said").textContent = "已複製。";
  } catch { $("said").textContent = "瀏覽器不讓網頁複製，請直接選取上面的文字。"; }
});
new ResizeObserver(() => { if (Math.abs($("charts").clientWidth - wide) > 1) paint(); }).observe($("charts"));
refresh();
