// 配方：每個部位各選一個文明，再依照建築的樣式把部件排起來。
// 要新增一種樣式：在 FORMS 加一筆，draw 裡用 put 擺部件。格子邊長 4 公尺、每層 4 公尺，正面朝 +z。
import { CELL as U, STOREY as S, randomFrom } from "./kit.js";
import { CULTURES, SLOTS } from "./cultures.js";

export const MIX_SLOTS = ["base", "wall", "window", "door", "arcade", "column", "roof", "crown", "ornament"];
const HALF = Math.PI / 2;

// 一棟方形的房子。w、d 是格數；front 決定正面一樓中間放什麼；top 是 "roof"、"crown" 或 null
function block(put, { x = 0, z = 0, y = 0, w, d, floors, front = "door", top = "roof", blind = false }) {
  const W = w * U, D = d * U;
  for (let f = 0; f < floors; f++) {
    const at = y + f * S;
    for (const [turn, n, far] of [[0, w, D / 2], [HALF, d, W / 2], [Math.PI, w, D / 2], [-HALF, d, W / 2]]) for (let i = 0; i < n; i++) {
      const side = (i - (n - 1) / 2) * U, mid = i === (n - 1) / 2, face = turn === 0;
      const slot = face && f === 0 && mid ? front : turn === Math.PI || blind ? (i + f) % 2 ? "window" : "wall" : n === 1 ? (f % 2 ? "wall" : "window") : (i + f) % 2 === (face && f === 0 ? 0 : 1) ? "wall" : "window";
      const px = x + Math.cos(turn) * side + Math.sin(turn) * far, pz = z - Math.sin(turn) * side + Math.cos(turn) * far;
      put(slot, px, at, pz, turn);
      if (slot === "wall") put("ornament", px + Math.sin(turn) * 0.34, at + 2, pz + Math.cos(turn) * 0.34, turn);
    }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) put("column", x + sx * W / 2, at, z + sz * D / 2, 0);
  }
  if (top === "roof") put("roof", x, y + floors * S, z, 0, { w: W, d: D });
  if (top === "crown") put("crown", x, y + floors * S, z, 0);
}

// use：這個樣式用到哪些部位（其他的選了也看不到差別）
export const FORMS = {
  house: { name: "街屋", limits: { wide: [1, 3], deep: [1, 3], floors: [1, 4] }, start: { wide: 1, deep: 2, floors: 2 }, odd: true, not: ["arcade", "crown"], draw(put, { wide, deep, floors }) {
    put("base", 0, 0, 0, 0, { w: wide * U + 1.4, d: deep * U + 1.4, h: 0.75 });
    block(put, { w: wide, d: deep, floors, y: 0.75 });
    put("prop1", wide * 2 + 2.4, 0, deep * 2 - 1, -0.5); put("prop2", -wide * 2 - 2.2, 0, deep * 2 + 0.6, 0.4);
  } },
  hall: { name: "大廳", limits: { wide: [3, 5], deep: [2, 5], floors: [1, 3] }, start: { wide: 3, deep: 3, floors: 1 }, odd: true, not: [], draw(put, { wide, deep, floors }) {
    put("base", 0, 0, 0, 0, { w: wide * U + 3, d: (deep + 1) * U + 2, h: 1 });
    block(put, { w: wide, d: deep, floors, y: 1, z: -2, top: null });
    const front = -2 + deep * 2 + U; // 前面的門廊
    for (let i = 0; i < wide; i++) put("arcade", (i - (wide - 1) / 2) * U, 1, front, 0);
    for (let i = 0; i <= wide; i++) put("column", (i - wide / 2) * U, 1, front, 0);
    for (const s of [-1, 1]) put("arcade", s * wide * 2, 1, front - 2, s * HALF);
    if (floors === 1) put("roof", 0, 1 + S, 0, 0, { w: wide * U, d: (deep + 1) * U });
    else { put("base", 0, 1 + S, front - 2, 0, { w: wide * U, d: U, h: 0.5, plain: true }); put("roof", 0, 1 + floors * S, -2, 0, { w: wide * U, d: deep * U }); }
    const tx = -wide * 2 - 2.6, tz = -2 - deep * 2 + 2; // 後面一座塔
    put("base", tx, 0, tz, 0, { w: 5.2, d: 5.2, h: 1, plain: true });
    block(put, { x: tx, z: tz, y: 1, w: 1, d: 1, floors: floors + 2, front: "window", top: "crown" });
  } },
  tower: { name: "高塔", limits: { floors: [2, 8] }, start: { floors: 4 }, not: ["roof", "arcade"], draw(put, { floors }) {
    put("base", 0, 0, 0, 0, { w: 6.4, d: 6.4, h: 1.5 });
    block(put, { w: 1, d: 1, floors, y: 1.5, top: "crown" });
  } },
  twin: { name: "雙塔", limits: { wide: [1, 3], deep: [2, 5], floors: [2, 5] }, start: { wide: 1, deep: 3, floors: 3 }, odd: true, not: [], draw(put, { wide, deep, floors }) {
    const apart = wide * 2 + 2, tz = deep * 2 - 2;
    put("base", 0, 0, 0, 0, { w: wide * U + 9.6, d: deep * U + 1.6, h: 1 });
    const low = Math.max(1, floors - 1);
    block(put, { w: wide, d: deep, floors: low, y: 1 });
    for (const s of [-1, 1]) block(put, { x: s * apart, z: tz, y: 1, w: 1, d: 1, floors: floors + 1, front: "window", top: "crown" });
    for (const s of [-1, 1]) for (let i = 0; i < deep - 1; i++) put("arcade", s * (apart + 2), 1, tz - 4 - i * U, s * HALF);
  } },
  gate: { name: "城門", limits: { wide: [1, 3], floors: [2, 5] }, start: { wide: 1, floors: 2 }, odd: true, not: [], draw(put, { wide, floors }) {
    const apart = wide * 2 + 2;
    for (const s of [-1, 1]) {
      put("base", s * apart, 0, 0, 0, { w: 5, d: 5, h: 0.75, plain: true });
      block(put, { x: s * apart, y: 0.75, w: 1, d: 1, floors: floors + 1, front: "wall", top: "crown" });
      for (let i = 0; i < 2; i++) { const wx = s * (apart + 4 + i * U); put("wall", wx, 0, 0, 0); put("wall", wx, 0, -0.5, Math.PI); put("column", wx + s * 2, 0, -0.25, 0); }
    }
    for (let f = 0; f < floors; f++) for (let i = 0; i < wide; i++) for (const [z, turn] of [[1.6, 0], [-1.6, Math.PI]]) {
      const x = (i - (wide - 1) / 2) * U, slot = f === 0 ? "arcade" : (f + i) % 2 ? "wall" : "window";
      put(slot, x, 0.75 * (f > 0) + f * S, z, turn);
      if (slot === "wall") put("ornament", x, 0.75 + f * S + 2, z + Math.cos(turn) * 0.34, turn);
    }
    put("roof", 0, 0.75 + floors * S, 0, HALF, { w: 3.6, d: wide * U });
  } },
  terrace: { name: "階梯高台", limits: { wide: [3, 5], floors: [2, 6] }, start: { wide: 3, floors: 4 }, odd: true, not: ["arcade"], draw(put, { wide, floors }) {
    const h = 2.2, top = wide * U + 1.6; // 每往上一層，四邊各縮 2 公尺，階梯剛好接起來
    for (let i = 0; i < floors; i++) { const s = top + (floors - 1 - i) * 4; put("base", 0, i * h, 0, 0, { w: s, d: s, h }); }
    if (wide === 3) block(put, { w: 1, d: 1, floors: 1, y: floors * h, top: "crown" });
    else { block(put, { w: 3, d: 2, floors: 1, y: floors * h, z: -1.5 }); }
    for (const s of [-1, 1]) for (const z of [-1, 1]) put("column", s * (top / 2 - 0.8), floors * h, z * (top / 2 - 0.8), 0, wide === 3 ? {} : { size: 0.75 });
    for (const s of [-1, 1]) put("prop1", s * (top / 2 + floors * 2 - 0.5), 0, top / 2 + floors * 2 + 2, 0);
  } },
  cloister: { name: "迴廊中庭", limits: { wide: [2, 5], floors: [1, 3] }, start: { wide: 3, floors: 1 }, not: ["roof"], landmark: true, draw(put, { wide, floors }, recipe) {
    const far = wide * 2 + 2;
    put("base", 0, 0, 0, 0, { w: far * 2 + 5, d: far * 2 + 5, h: 0.75 });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) block(put, { x: sx * far, z: sz * far, y: 0.75, w: 1, d: 1, floors: floors + (sz < 0 ? 1 : 0), front: "window", top: "crown" });
    for (let f = 0; f < floors; f++) for (let i = 0; i < wide; i++) for (let q = 0; q < 4; q++) {
      const a = q * HALF, side = (i - (wide - 1) / 2) * U;
      put("arcade", Math.cos(a) * side + Math.sin(a) * (far + 1.4), 0.75 + f * S, -Math.sin(a) * side + Math.cos(a) * (far + 1.4), a);
      if (i) put("column", Math.cos(a) * (side - 2) + Math.sin(a) * (far + 1.4), 0.75 + f * S, -Math.sin(a) * (side - 2) + Math.cos(a) * (far + 1.4), a);
    }
    put("landmark", 0, 0.75, 0, 0, { culture: recipe.crown, size: Math.min(1, wide * U / 14) });
  } },
  ring: { name: "環形拱廊", limits: { wide: [8, 20], floors: [1, 4] }, start: { wide: 14, floors: 2 }, not: ["roof", "window", "door", "crown", "wall"], landmark: true, draw(put, { wide, floors }, recipe) {
    const r = U / 2 / Math.tan(Math.PI / wide), corner = U / 2 / Math.sin(Math.PI / wide);
    for (let f = 0; f < floors; f++) for (let i = 0; i < wide; i++) {
      const a = i * Math.PI * 2 / wide, b = a + Math.PI / wide, y = f * S;
      if (f === floors - 1 && floors > 1 && i % wide > wide * 0.62 && i % wide < wide * 0.86) continue; // 缺一段，露出裡面
      put("arcade", Math.sin(a) * r, y, Math.cos(a) * r, a);
      put("column", Math.sin(b) * corner, y, Math.cos(b) * corner, b);
      if (f === floors - 1 && i % 2 === 0) put("ornament", Math.sin(a) * (r + 0.1), y + 4.9, Math.cos(a) * (r + 0.1), a, { size: 0.8 });
    }
    put("base", 0, 0, 0, 0, { w: Math.min(r * 0.9, 11), d: Math.min(r * 0.9, 11), h: 1 });
    put("landmark", 0, 1, 0, 0, { culture: recipe.base, size: Math.min(1, r / 14) });
  } },
  bridge: { name: "拱橋", limits: { wide: [2, 6], floors: [1, 3] }, start: { wide: 3, floors: 1 }, not: ["wall", "roof"], draw(put, { wide, floors }) {
    for (let f = 0; f < floors; f++) for (let i = 0; i < wide; i++) for (const s of [-1, 1]) {
      const x = (i - (wide - 1) / 2) * U;
      put("arcade", x, f * S, s * 1.9, s > 0 ? 0 : Math.PI);
      put("column", x + 2, f * S, s * 1.9, 0); if (!i) put("column", x - 2, f * S, s * 1.9, 0);
    }
    put("base", 0, floors * S, 0, 0, { w: wide * U + 1, d: 5, h: 0.75, plain: true });
    for (const s of [-1, 1]) { const x = s * (wide * 2 + 2.6); block(put, { x, w: 1, d: 1, floors: floors + 1, y: 0, front: "window", top: "crown" }); }
    for (let i = 0; i < wide; i++) put("ornament", (i - (wide - 1) / 2) * U, floors * S + 0.1, 2.75, 0, { size: 0.5 });
  } },
  plaza: { name: "小聚落", limits: { floors: [1, 3] }, start: { floors: 2 }, not: [], landmark: true, draw(put, { floors }, recipe) {
    const move = (dx, dz, turn, draw) => draw((slot, x, y, z, a, more) => put(slot, dx + Math.cos(turn) * x + Math.sin(turn) * z, y, dz - Math.sin(turn) * x + Math.cos(turn) * z, a + turn, more));
    move(0, -17, 0, (p) => FORMS.hall.draw(p, { wide: 3, deep: 2, floors: 1 }, recipe));
    move(-17, 1, HALF, (p) => FORMS.house.draw(p, { wide: 1, deep: 2, floors }, recipe));
    move(-17, 11, HALF, (p) => FORMS.house.draw(p, { wide: 1, deep: 1, floors: Math.max(1, floors - 1) }, recipe));
    move(17, 0, -HALF, (p) => FORMS.house.draw(p, { wide: 3, deep: 1, floors }, recipe));
    move(17, 14, 0, (p) => FORMS.tower.draw(p, { floors: floors + 1 }, recipe));
    move(0, 21, 0, (p) => FORMS.gate.draw(p, { wide: 1, floors: 1 }, recipe));
    put("base", 0, 0, 0, 0, { w: 12, d: 12, h: 0.75 });
    put("landmark", 0, 0.75, 0, 0, { culture: recipe.crown, size: 0.85 });
    for (const [i, id] of [recipe.wall, recipe.roof, recipe.base, recipe.window].entries()) put(i % 2 ? "prop2" : "prop1", [-8.5, 8.5, -8, 8][i], 0, [8, 8, -7.5, -7.5][i], i, { culture: id });
  } },
};

const wobble = (n) => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };

/*
  把配方變成一串部件。recipe：
    form 樣式、wide、deep、floors 大小、ruin 殘破程度 0 到 100、seed
    slots 每個部位用哪個文明、skin 顏色（null 各用自己的、文明代號、"custom"）、lit 紋飾發光、plates 要不要紋飾
*/
export function assemble(recipe) {
  const form = FORMS[recipe.form], pieces = [], { slots, skin } = recipe;
  const put = (slot, x, y, z, turn, more = {}) => {
    if (slot === "ornament" && !recipe.plates) return;
    const culture = more.culture ?? slots[slot] ?? slots.wall;
    pieces.push({ culture, slot, x, y, z, turn, size: 1, skin: skin ?? null, lit: slot === "ornament" && recipe.lit, ...more });
  };
  form.draw(put, recipe, slots);
  return recipe.ruin ? decay(pieces, recipe) : pieces;
}

// 殘破：從最高的地方開始塌，方向一致；掉下來的變成地上的碎塊
function decay(pieces, { ruin, seed = 1 }) {
  const much = ruin / 100, random = randomFrom(seed * 977 + 5), top = Math.max(...pieces.map((p) => p.y + 1)), from = random() * Math.PI * 2;
  const reach = Math.max(1, ...pieces.map((p) => Math.hypot(p.x, p.z))), kept = [], fallen = [];
  for (const p of pieces) {
    if (p.slot === "base" || p.slot.startsWith("prop") || p.slot === "landmark") { kept.push(p); continue; }
    const side = (p.x * Math.sin(from) + p.z * Math.cos(from)) / reach; // 1 是塌得最嚴重的一側
    const own = wobble(Math.round(p.x * 3) * 1.7 + Math.round(p.z * 3) * 9.1 + seed);
    const stands = top * (1.25 - much * (0.75 + side * 0.55) - own * much * 0.5) + (p.slot === "roof" || p.slot === "crown" ? -top * much * 0.35 : 0);
    if (p.y + 1 > stands) { if (p.slot !== "ornament") fallen.push(p); continue; }
    const lean = much * 0.05;
    kept.push({ ...p, tilt: p.slot === "ornament" ? undefined : [(random() - 0.5) * lean, (random() - 0.5) * lean] });
  }
  for (const p of fallen) {
    if (random() > 0.42) continue;
    const out = 1.5 + random() * 3.5, a = Math.atan2(p.x, p.z) + (random() - 0.5) * 0.9, r = Math.hypot(p.x, p.z) + out, big = p.slot === "roof" || p.slot === "crown";
    kept.push({ ...p, x: Math.sin(a) * r, z: Math.cos(a) * r, y: -0.35, turn: random() * 6, size: big ? 0.3 : 0.4 + random() * 0.35, tilt: [(random() - 0.5) * 2.4, (random() - 0.5) * 2.4] });
  }
  return kept;
}

// ---------- 搭配觀察 ----------

const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
export function light(hex) { const v = [1, 3, 5].map((i) => lin(parseInt(hex.slice(i, i + 2), 16) / 255)); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; }
export const contrast = (a, b) => { const [x, y] = [light(a), light(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const AXES = [["低平", "高聳"], ["圓緩", "尖銳"], ["輕巧", "厚重"], ["樸素", "繁複"]];

// 用固定的規則整理這個配方的特徵。這不是評分，只是提醒看哪裡
export function observe(recipe, paletteOf) {
  const form = FORMS[recipe.form], used = MIX_SLOTS.filter((s) => !form.not.includes(s) && (s !== "ornament" || recipe.plates));
  const total = used.reduce((sum, s) => sum + SLOTS[s].weight, 0), share = {};
  for (const s of used) share[recipe.slots[s]] = (share[recipe.slots[s]] ?? 0) + SLOTS[s].weight / total;
  const ranked = Object.entries(share).sort((a, b) => b[1] - a[1]);
  const axes = AXES.map(([low, high], k) => {
    const each = used.map((s) => ({ slot: s, value: CULTURES[recipe.slots[s]].shape[k], weight: SLOTS[s].weight / total }));
    const mean = each.reduce((sum, e) => sum + e.value * e.weight, 0), lowest = each.reduce((a, b) => (b.value < a.value ? b : a)), highest = each.reduce((a, b) => (b.value > a.value ? b : a));
    return { low, high, mean, lowest, highest, gap: highest.value - lowest.value };
  });
  const colorOf = (slot, role) => paletteOf(recipe.slots[slot])[role];
  return { ranked, axes, used, wallRoof: contrast(colorOf("wall", "main"), colorOf("roof", "roof")), wallTrim: contrast(colorOf("wall", "main"), colorOf("window", "trim")) };
}
