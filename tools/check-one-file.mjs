// 把場景檢測合成一個一般的 .js，給不用網站、直接打開 index.html 的網頁用（只能量平面的畫布）：
//   node tools/check-one-file.mjs ../game-zero/check.js
import { readFileSync, writeFileSync } from "node:fs";

const parts = ["rules.js", "picture.js", "check.js"].map((name) => readFileSync(new URL(`../check/${name}`, import.meta.url), "utf8")
  .replaceAll("\r\n", "\n").replace(/^import .*\n/gm, "").replace(/^export /gm, "").trim());
writeFileSync(process.argv[2], `// 場景檢測。這是合成出來的檔案，不要直接改：
// 到 https://github.com/ab-initio-Z/ab-initio-Z.github.io 改 check/，再執行那裡的 tools/check-one-file.mjs
(() => {
"use strict";
${parts.join("\n\n")}
})();
`);
