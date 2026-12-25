// 檢查零件：node forge/check.mjs [類別]。看尺寸、三角形數、接點有沒有碰到、每個欄位兩種風格都有
import { readFileSync, existsSync } from "node:fs";
const at = (p) => new URL(p, import.meta.url);
const run = (p) => (0, eval)(readFileSync(at(p), "utf8"));
run("slots.js"); run("kit.js");
const F = globalThis.FORGE, only = process.argv[2];
let bad = 0, count = 0;
const say = (text) => { bad++; console.log("✗", text); };
for (const [family, { slots }] of Object.entries(F.families)) {
  if (only && only !== family) continue;
  if (!existsSync(at(`parts/${family}.js`))) { say(`缺少 parts/${family}.js`); continue; }
  run(`parts/${family}.js`);
  for (const [slot, { box, most }] of Object.entries(slots)) {
    const shelf = F.parts[family]?.[slot] ?? {};
    for (const side of ["tech", "rune"]) if (Object.values(shelf).filter((p) => p.side === side).length < 2) say(`${family}/${slot} 的 ${side} 零件少於 2 個`);
    for (const [id, part] of Object.entries(shelf)) {
      const tag = `${family}/${slot}/${id}`; count++;
      if (!part.name || !["tech", "rune"].includes(part.side)) say(`${tag} 缺少 name 或 side`);
      let k; try { k = F.make(family, slot, id); } catch (e) { say(`${tag} ${e.message}`); continue; }
      const pts = Object.values(k.tris).flat(2).concat(k.runeCells.flat()), n = Object.values(k.tris).flat().length;
      if (pts.some((p) => p.some((v) => !Number.isFinite(v)))) { say(`${tag} 有不是數字的座標`); continue; }
      const lo = [0, 1, 2].map((i) => pts.reduce((m, p) => Math.min(m, p[i]), Infinity)), hi = [0, 1, 2].map((i) => pts.reduce((m, p) => Math.max(m, p[i]), -Infinity));
      const slack = Math.max(...box) * 0.005;
      for (const i of [0, 1, 2]) if (lo[i] < box[i * 2] - slack || hi[i] > box[i * 2 + 1] + slack) say(`${tag} ${"xyz"[i]} 超出範圍：${lo[i].toFixed(3)}..${hi[i].toFixed(3)}，應在 ${box[i * 2]}..${box[i * 2 + 1]}`);
      if (n > most) say(`${tag} 有 ${n} 個三角形，上限 ${most}`);
      if (n < 60) say(`${tag} 只有 ${n} 個三角形，太簡陋`);
      if (family !== "aura" && [0, 1, 2].some((i) => lo[i] > 0 || hi[i] < 0)) say(`${tag} 沒有碰到接點（原點）`);
      if (!k.runeCells.length) say(`${tag} 沒有符文位置`);
      if (!k.tris.glow.length && !k.tris.crystal.length) say(`${tag} 沒有發光或水晶`);
      if (process.argv.includes("-v")) console.log(tag, n);
    }
  }
}
console.log(bad ? `${bad} 個問題` : `${count} 個零件都通過`);
process.exit(bad ? 1 : 0);
