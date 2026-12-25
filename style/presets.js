// 現成的風格。要多一種，在 PRESETS 加一筆；數值的意思在 drift/models/style.js
import { LOOKS } from "../drift/models/style.js";

const each = (test, make) => Object.fromEntries(LOOKS.filter(test).flatMap((l) => Object.entries(typeof make === "function" ? make(l) : make).filter(([field]) => l.fields.includes(field)).map(([field, v]) => [`${l.id}.${field}`, v])));
const all = () => true, kit = (l) => l.set === "kit" && l.slot <= 10, town = (l) => l.set === "town", stone = (l) => ["rock", "land", "ruin", "asteroid", "t1", "t3", "t17"].includes(l.id), glows = (l) => ["t14", "t15"].includes(l.id);
const on = (id, fields) => Object.fromEntries(Object.entries(fields).map(([f, v]) => [`${id}.${f}`, v]));

export const PRESETS = [
  { id: "old", name: "最初的樣子", note: "還沒調整過", values: {} },
  { id: "ridge", name: "手繪稜線", note: "深色塊面、亮稜線", values: {
    ...each(kit, { detail: 8, bump: 6, rough: 40, sat: 94, light: 68 }), ...each(town, { detail: 45, rough: 40, sat: 90, light: 72 }), ...each(stone, { light: 68, sat: 84, rough: 50 }), ...each(glows, { detail: 100, rough: 0, sat: 100, light: 100 }),
    ...on("metal", { age: 40, light: 84 }), ...on("tree", { hue: -14, sat: 132, light: 60, rough: 30 }),
    ...on("light", { sun: 135, stars: 150, fill: 150, ridge: 400, contact: 110, bloom: 115, steps: 45, env: 70 }),
  } },
  { id: "clay", name: "黏土手作", note: "霧面、柔和、溫暖", values: {
    ...each(kit, { detail: 0, bump: 70, size: 260, age: 0, rough: 100, metal: -100, sat: 84, light: 116 }), ...each(town, { detail: 28, age: 0, rough: 100, metal: -100, sat: 82, light: 112 }), ...each(stone, { sat: 80, light: 112, rough: 100 }), ...each(glows, { rough: 0, metal: 0, sat: 100, light: 100, detail: 100 }),
    ...on("land", { bump: 24, size: 200 }), ...on("tree", { hue: -16, sat: 60, light: 118, rough: 100 }),
    ...on("light", { sun: 78, sunColor: "#ffe9d2", stars: 210, starsColor: "#a9a6d8", groundColor: "#6a4a58", fill: 260, env: 30, ridge: 20, contact: 190, bloom: 130, exposure: 100 }),
  } },
  { id: "worn", name: "寫實風化", note: "木紋、鏽斑、裂縫", values: {
    ...each(kit, { detail: 100, bump: 105, age: 145, sat: 78, light: 122 }), ...each(town, { detail: 100, age: 160, sat: 80 }), ...each(stone, { sat: 78 }),
    ...on("rock", { detail: 85, bump: 55, age: 80 }), ...on("land", { detail: 80, bump: 40, age: 25, size: 130, light: 125 }), ...on("ground", { detail: 90, bump: 60 }), ...on("metal", { metal: 20, rough: -15 }), ...on("t10", { rough: -20 }), ...on("tree", { hue: 28, sat: 55, light: 62 }),
    ...on("light", { sun: 128, stars: 74, fill: 85, env: 170, ridge: 45, contact: 130, bloom: 85 }),
  } },
  { id: "toon", name: "卡通平塗", note: "鮮豔、沒有紋路", values: {
    ...each(all, { detail: 0, bump: 0, rough: 100, metal: -100, sat: 138, light: 112 }), ...each(town, { detail: 22 }), ...each(stone, { sat: 145, light: 110 }), ...each(glows, { rough: 0, metal: 0, sat: 110, light: 100, detail: 100 }), ...on("tree", { hue: 14, sat: 150, light: 100 }),
    ...on("light", { sun: 118, stars: 150, fill: 70, env: 0, ridge: 60, contact: 35, bloom: 70, steps: 100 }),
  } },
];
