// 風格：地面、切面、植物、水和背景的顏色，以及自動擺上哪些東西。石頭跟著岩壁的顏色。
// 要新增一種風格，在 STYLES 加一筆就會出現在面板上。plants 的名稱見 planet/kinds.js。
import { PLANT } from "./terrain.js";

const style = (name, [plain, shore, rock, peak, side, leaf], [sea, seaAlpha, seaGlow], back, plants) =>
  ({ name, colors: { plain, shore, rock, peak, side, leaf }, look: { sea, seaAlpha, seaGlow, back }, plants });

export const STYLES = {
  green: style("綠意", ["#7cc243", "#e8c988", "#b57a56", "#eef4f8", "#8a5a3c", PLANT], ["#1f8fb0", 68, false], "#0a1836",
    { shore: ["palm"], plain: ["pine", "bush", "flowers", "bamboo", "flowers"], peak: ["pine", "rock"] }),
  autumn: style("秋色", ["#d98a3a", "#e6cf9a", "#8f5b48", "#f4e3c4", "#6e4334", "#d8702c"], ["#2f7f96", 70, false], "#23182e",
    { shore: ["bush", "rock"], plain: ["pine", "bush", "flowers", "pine"], peak: ["pine", "rock"] }),
  swamp: style("沼澤", ["#66803a", "#8a7a48", "#5c5a44", "#a9b873", "#4a3f30", "#6f8438"], ["#4f7a4a", 82, false], "#0d1f1c",
    { shore: ["bamboo", "mushroom"], plain: ["mushroom", "bush", "bamboo", "bush"], peak: ["rock", "bush"] }),
  desert: style("沙漠", ["#dc9a52", "#f0cd8c", "#a8552f", "#c9704a", "#9a5230", "#6d9a4c"], ["#2aa39a", 66, false], "#2a1626",
    { shore: ["palm", "cactus"], plain: ["cactus", "rock", "crag", "cactus"], peak: ["crag"] }),
  ice: style("冰雪", ["#dcebf4", "#a9d3e8", "#6f8fae", "#ffffff", "#5f7f9c", "#a3c6cf"], ["#2b6fa8", 72, false], "#0b1c38",
    { shore: ["rock"], plain: ["pine", "pine", "crystal", "rock"], peak: ["crystal", "crag"] }),
  lava: style("熔岩", ["#4a3a3c", "#7a3f2e", "#2f2a30", "#6b5a58", "#3a2c2e", "#5c4a44"], ["#ff6a1f", 100, true], "#1c0d12",
    { shore: ["rock"], plain: ["crag", "rock", "rock"], peak: ["crag"] }),
  alien: style("異星", ["#8a5cc4", "#e58fb4", "#3f5f86", "#7fe6d8", "#4a3a7c", "#38b8a6"], ["#1fb5a4", 70, false], "#160f34",
    { shore: ["mushroom", "crystal"], plain: ["alientree", "mushroom", "crystal", "alientree"], peak: ["crystal"] }),
  moon: style("月面", ["#a9adb8", "#c9ccd4", "#6d7280", "#e6e8ee", "#5a5f6e", "#8d93a1"], ["#5b7fb8", 60, false], "#05070f",
    { shore: ["rock"], plain: ["rock", "crag", "rock", "crystal"], peak: ["rock"] }),
};
