// 藍圖（科技樹）：用探索得到的點數學會新本事。不碰畫面
// 點數從哪裡來：讀過一塊石碑 1 點，第一次遇見一種新東西（見 MEET）1 點。沒有時間限制，也不用重複做同一件事
import { ANIMALS } from "./animals.js";
import { FISH } from "./fish.js";
import { RECORDS } from "./story.js";

// 兩條線，每條由左到右學。cost 是要幾點；其他的欄位是學會以後多多少，用 power(state, 欄位) 拿：
//   reach 勾得多遠（公尺）、haul 拉得多快（1 是快一倍）、pair 旁邊幾公尺內算「剛好」、sap 琥珀長多快、bough 多掛幾顆、lung 多撐幾秒
export const LINES = [
  { id: "hook", name: "勾索", skills: [
    { id: "rope", name: "加長的繩子", note: "勾得到更遠的碎片。", cost: 1, reach: 10 },
    { id: "winch", name: "上油的捲線器", note: "碎片拉回來快一倍。", cost: 2, haul: 1 },
    { id: "pair", name: "第二個勾子", note: "旁邊剛好有另一塊碎片，就一起帶回來。", cost: 2, pair: 14 },
  ] },
  { id: "tree", name: "樹", skills: [
    { id: "sap", name: "暖和的樹根", note: "琥珀長得快四分之一。", cost: 1, sap: 0.25 },
    { id: "bough", name: "結實的枝頭", note: "樹上多掛一顆琥珀。", cost: 2, bough: 1 },
    { id: "lung", name: "深呼吸", note: "離開樹的範圍，多撐 10 秒。", cost: 2, lung: 10 },
  ] },
];
export const SKILLS = Object.fromEntries(LINES.flatMap(({ id: line, skills }) => skills.map((skill, i) => [skill.id, { ...skill, line, after: skills[i - 1]?.id ?? null }])));

// 第一次遇見就得到一點的東西
export const MEET = [...Object.keys(ANIMALS), ...FISH, "kun", "rain", "stir"];

export const earned = (state) => state.read.length + state.met.length;
export const spent = (state) => state.skills.reduce((n, id) => n + SKILLS[id].cost, 0);
export const mostPoints = RECORDS.length + MEET.length;
// 學過的本事在這一項加了多少，沒學就是 0
export const power = (state, field) => state.skills.reduce((n, id) => n + (SKILLS[id][field] ?? 0), 0);
// 不能學的原因：known 學過了、after 要先學前一個、points 點數不夠。可以學就是 null
export function whyNot(state, id) {
  const skill = SKILLS[id];
  if (state.skills.includes(id)) return "known";
  if (skill.after && !state.skills.includes(skill.after)) return "after";
  return earned(state) - spent(state) >= skill.cost ? null : "points";
}
// 存檔裡的本事：只留認得的、前一個學過的、點數夠的
export function mend(state, list) {
  state.skills = [];
  for (const id of Array.isArray(list) ? list : []) if (Object.hasOwn(SKILLS, id) && !whyNot(state, id)) state.skills.push(id);
}
