// 可以調的數值：調整頁（tune/）和遊戲網址的 ?tune= 都用這一份。要多調一個，在 KNOBS 加一筆
import { RECIPES, TRADES } from "./items.js";
import { PLAN, ROUTE } from "./plan.js";
import { RULES } from "./rules.js";

const RULE = "drift2/game/rules.js", ITEM = "drift2/game/items.js", WAY = "drift2/game/plan.js";
const sapling = TRADES.basic.find((t) => t.item === "sapling"), island = PLAN.find((p) => p.first);
// id、分組、名稱、單位、最小、最大、一格多少、放在哪個物件的哪個欄位、哪個檔案
export const KNOBS = [
  ["amberEvery", "樹", "多久結一顆琥珀", "秒", 10, 300, 5, RULES, "amberEvery", RULE],
  ["amberMost", "樹", "樹上最多掛幾顆", "顆", 1, 10, 1, RULES, "amberMost", RULE],
  ["iceBoost", "樹", "餵一塊冰，早多久結出來", "秒", 0, 120, 5, RULES, "iceBoost", RULE],
  ["firstPrice", "煉金台", "第一株樹苗要幾顆琥珀", "顆", 0, 10, 1, sapling, "first", ITEM],
  ["price", "煉金台", "之後每株樹苗要幾顆", "顆", 1, 15, 1, sapling, "price", ITEM],
  ["stone", "建造", "一格地基要幾塊石頭", "塊", 1, 20, 1, RECIPES.plate.needs, "stone", ITEM],
  ["airRadius", "氧氣", "主樹的範圍", "公尺", 5, 60, 1, RULES, "airRadius", RULE],
  ["airPerSapling", "氧氣", "每多一棵樹，範圍大多少", "公尺", 0, 30, 1, RULES, "airPerSapling", RULE],
  ["airPerGrown", "氧氣", "一棵樹苗長大，範圍再大多少", "公尺", 0, 20, 1, RULES, "airPerGrown", RULE],
  ["airPerRune", "氧氣", "每找到一個符文，範圍大多少", "公尺", 0, 10, 1, RULES, "airPerRune", RULE],
  ["air", "氧氣", "離開範圍能撐多久", "秒", 15, 600, 5, RULES, "air", RULE],
  ["airPerSaplingTime", "氧氣", "每多一棵樹，多撐多久", "秒", 0, 120, 5, RULES, "airPerSaplingTime", RULE],
  ["airPerTank", "氧氣", "每個氧氣瓶，多撐多久", "秒", 0, 120, 5, RULES, "airPerTank", RULE],
  ["cropTime", "農地", "澆水後多久可以收成", "秒", 20, 600, 10, RULES, "cropTime", RULE],
  ["mealTime", "農地", "吃一個果實，走路變快多久", "秒", 0, 300, 10, RULES, "mealTime", RULE],
  ["speed", "路線", "漂浮物每秒漂多遠", "公尺", 1, 15, 0.5, ROUTE, "speed", WAY],
  ["firstIsland", "路線", "第一座島在哪裡", "公尺", 100, 1500, 10, island, "first", WAY],
  ["flotsamEvery", "路線", "每幾公尺一群碎片", "公尺", 16, 200, 4, ROUTE, "flotsamEvery", WAY],
].map(([id, group, name, unit, min, max, step, on, field, file]) => ({ id, group, name, unit, min, max, step, on, field, file, start: on[field] }));

// 一次設定全部，沒寫到的回到原本的值。超出範圍的夾回來，看不懂的不理會
export function apply(values = {}) {
  for (const k of KNOBS) {
    const v = Number(values[k.id] ?? k.start);
    k.on[k.field] = Number.isFinite(v) && values[k.id] !== "" ? Math.min(k.max, Math.max(k.min, v)) : k.start;
  }
}
// 改過的寫成「名稱:數字」，放進網址
export const pack = (values) => KNOBS.filter((k) => values[k.id] !== undefined && values[k.id] !== k.start).map((k) => `${k.id}:${values[k.id]}`).join(",");
export const unpack = (text) => Object.fromEntries(String(text ?? "").split(",").map((p) => p.split(":")).filter(([id, v]) => v !== undefined && KNOBS.some((k) => k.id === id)));
