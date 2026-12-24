// 更新版本號，讓瀏覽器不會用到舊檔。改完任何 .js、.css 或 .html，推上去之前執行：
//   node tools/version.mjs
// 版本號由檔案內容算出來，內容沒變就不會變。
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, posix, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const files = readdirSync(root, { recursive: true })
  .map((f) => f.replaceAll("\\", "/"))
  .filter((f) => !/(^|\/)(\.git|node_modules|tools)\//.test(f))
  .sort();
const read = (f) => readFileSync(resolve(root, f), "utf8");

// 把版本號寫進一個網頁，回傳新的內容
function stamp(page, version) {
  // <script src> 和 <link href>：直接在網址後面加版本號
  const html = read(page).replaceAll("\r\n", "\n")
    .replace(/((?:src|href)="(?![a-z]+:|\/\/)[^"?]+\.(?:js|css))(?:\?v=\w*)?"/g, `$1?v=${version}"`);
  // 模組之間的 import：用 importmap 把每個檔案對應到加了版本號的網址，.js 裡面不用改
  return html.replace(/([ \t]*)(<script type="importmap"[^>]*>)([\s\S]*?)(<\/script>)/, (_, pad, open, json, close) => {
    const { imports } = JSON.parse(json);
    for (const key of Object.keys(imports)) if (/^\.\.?\//.test(key)) delete imports[key];
    // 除了自己的資料夾，也包含 data-with 寫的資料夾（用到別的草稿的模組時，多個用空格隔開）
    const tops = [page.split("/")[0], ...(open.match(/data-with="([^"]+)"/)?.[1].split(" ") ?? [])].map((t) => t + "/");
    for (const f of files.filter((f) => tops.some((t) => f.startsWith(t)) && f.endsWith(".js"))) {
      const path = posix.relative(posix.dirname(page), f);
      const key = path.startsWith(".") ? path : "./" + path;
      imports[key] = `${key}?v=${version}`;
    }
    const text = JSON.stringify({ imports }, null, 2).replace(/^/gm, pad + "  ");
    return `${pad}${open}\n${text}\n${pad}${close}`;
  });
}

const pages = files.filter((f) => f.endsWith(".html"));
const hash = createHash("sha256");
for (const f of files.filter((f) => /\.(js|css)$/.test(f))) {
  hash.update(f + "\0" + read(f).replaceAll("\r\n", "\n") + "\0"); // Windows 的換行不影響版本號
}
for (const f of pages) hash.update(f + "\0" + stamp(f, "") + "\0");
const version = hash.digest("hex").slice(0, 8);

for (const page of pages) {
  const before = read(page);
  let html = stamp(page, version);
  if (before.includes("\r\n")) html = html.replaceAll("\n", "\r\n");
  if (html !== before) writeFileSync(resolve(root, page), html);
  console.log(html === before ? "沒變" : "更新", page);
}
console.log("版本號", version);
