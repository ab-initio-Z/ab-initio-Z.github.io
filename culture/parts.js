// 載入模型，並把每一種部件（文明、部位、尺寸、色盤）的幾何算一次後記住。
import { CULTURES, NAMES } from "./cultures.js";
import { Kit } from "./kit.js";
import { paint } from "./material.js";

export const models = {};
// 自己調的色盤：{ colors, surf }，由 main.js 設定。version 改變時會重新上色
export const custom = { colors: null, surf: null, version: 0 };

export async function loadModels(ids = NAMES) {
  const found = await Promise.allSettled(ids.map((id) => import(`./models/${id}.js`)));
  for (const [n, result] of found.entries()) {
    if (result.status === "fulfilled") models[ids[n]] = result.value.default;
    else console.error(`讀不到模型 ${ids[n]}`, result.reason);
  }
  return Object.keys(models);
}

// 檔案沒載到的文明先用別的造型頂替，設計裡的資料不會變，重新整理就會回來
const modelOf = (id) => models[id] ?? Object.values(models)[0];
const seedOf = (text) => { let n = 7; for (const c of text) n = (Math.imul(n, 31) + c.charCodeAt(0)) >>> 0; return n; };
const shapes = new Map(), painted = new Map();

const sizeKey = (p) => (p.slot === "base" ? `${p.w}x${p.d}x${p.h}${p.plain ? "p" : ""}` : p.slot === "roof" ? `${p.w}x${p.d}` : "");
export function shapeOf(part) {
  const key = `${part.culture}.${part.slot}.${sizeKey(part)}`;
  if (!shapes.has(key)) {
    const kit = new Kit(seedOf(`${part.culture}.${part.slot}`));
    modelOf(part.culture)[part.slot](kit, { w: part.w ?? 4, d: part.d ?? 4, h: part.h ?? 1, plain: !!part.plain });
    shapes.set(key, kit.finish());
  }
  return shapes.get(key);
}

// 紋飾發光時，重點色的部分改成發光色
const LIT = ["accent"];
export const geometryKey = (part) => `${part.culture}.${part.slot}.${sizeKey(part)}|${part.skin ?? ""}${part.skin === "custom" ? custom.version : ""}|${part.lit ? 1 : 0}`;
export function geometryOf(part) {
  const key = geometryKey(part);
  if (!painted.has(key)) {
    const look = part.skin === "custom" ? custom : CULTURES[part.skin] ?? CULTURES[part.culture];
    painted.set(key, paint(shapeOf(part), look.colors, look.surf, part.lit ? LIT : null));
  }
  return painted.get(key);
}
// 自己調的顏色一改，舊的就用不到了
export function forgetCustom() {
  for (const [key, g] of painted) if (key.includes("|custom") && !key.includes(`|custom${custom.version}|`)) { g.dispose(); painted.delete(key); }
}
export const partName = (culture, slot) => models[culture]?.names?.[slot] ?? slot;
