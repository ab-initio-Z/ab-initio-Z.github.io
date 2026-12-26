// 從私人倉庫讀模型。這個網站是公開的，所以模型不放在這裡，每個人用自己的 GitHub 鑰匙讀
// 鑰匙只存在自己的瀏覽器，只會送到 api.github.com
const OWNER = "NOCY-studio", KEY = "github-key", BOX = "blender-models";
export const REPOS = [["Finish-models", "完成品"], ["blender-models", "製作中"]];
// 打開 GitHub 的新增鑰匙頁，先填好名稱、期限和唯讀權限
export const NEW_KEY = `https://github.com/settings/personal-access-tokens/new?${new URLSearchParams({ name: "NOCY 模型預覽", description: "在草稿網站上看 Blender 模型，只能讀", target_name: OWNER, expires_in: 90, contents: "read" })}`;

let key = "";
try { key = localStorage.getItem(KEY) ?? ""; } catch { /* 不能存就每次重貼 */ }
export const hasKey = () => key !== "";
export function setKey(text) {
  key = text.trim();
  try { key ? localStorage.setItem(KEY, key) : localStorage.removeItem(KEY); } catch { /* 同上 */ }
  if (!key) globalThis.caches?.delete(BOX).catch(() => {});
}

export class KeyError extends Error {}
async function ask(repo, rest) {
  if (!/^[\x21-\x7e]+$/.test(key)) throw new KeyError("這不像鑰匙。它是 github_pat_ 開頭的一串英文和數字。");
  let answer;
  try {
    answer = await fetch(`https://api.github.com/repos/${OWNER}/${repo}/${rest}`, { headers: { Authorization: `Bearer ${key}`, Accept: "application/vnd.github+json" }, cache: "no-cache" });
  } catch { throw Error("連不上 GitHub，請檢查網路後再試一次。"); }
  if (answer.ok) return answer.json();
  if (answer.status === 401) throw new KeyError("這把鑰匙不能用，可能過期了或沒有貼完整。");
  if (answer.headers.get("x-ratelimit-remaining") === "0" || answer.status === 429) throw Error("這一小時讀太多次了，GitHub 要你等一下再來。");
  if (answer.status === 403 || answer.status === 404) throw new KeyError(`這把鑰匙讀不到 ${repo}。請確認選了這個倉庫、給了 Contents 唯讀權限；如果 GitHub 說要等組織管理員同意，要先同意。`);
  throw Error(`GitHub 回答 ${answer.status}，請等一下再試。`);
}
const enc = (path) => path.split("/").map(encodeURIComponent).join("/");

// 兩個倉庫裡所有的 .glb：[{ id, repo, path, sha }]
export async function listModels() {
  const all = await Promise.all(REPOS.map(async ([repo]) => (await ask(repo, "git/trees/main?recursive=1")).tree
    .filter((f) => f.type === "blob" && /\.glb$/i.test(f.path)).map(({ path, sha }) => ({ id: `${repo}/${path}`, repo, path, sha }))));
  return all.flat();
}
// 這個檔案改過幾次：[{ ref, date, text }]，新的在前面
export async function historyOf({ repo, path }) {
  return (await ask(repo, `commits?sha=main&per_page=30&path=${encodeURIComponent(path)}`))
    .map(({ sha, commit }) => ({ ref: sha, date: commit.committer.date.slice(0, 10), text: commit.message.split("\n")[0] }));
}

// 下載檔案。看過的記在瀏覽器裡，大檔案不用每次重抓，也省 LFS 的流量
export async function download({ repo, path }, ref = "main") {
  const { sha, download_url } = await ask(repo, `contents/${enc(path)}?ref=${ref}`);
  const box = await globalThis.caches?.open(BOX).catch(() => null), name = `${location.origin}/${BOX}/${sha}`;
  const had = await box?.match(name);
  if (had) return { sha, bytes: await had.arrayBuffer() };
  let answer;
  try { answer = await fetch(download_url); } catch { throw Error("下載到一半斷線了，請再試一次。"); }
  if (!answer.ok) throw Error(`下載失敗（${answer.status}）。如果一直這樣，可能是 GitHub LFS 這個月的流量用完了。`);
  const bytes = await answer.arrayBuffer();
  if (box) {
    await box.put(name, new Response(bytes)).catch(() => {}); // 空間不夠就不記
    const names = await box.keys();
    for (const old of names.slice(0, Math.max(names.length - 40, 0))) box.delete(old);
  }
  return { sha, bytes };
}
