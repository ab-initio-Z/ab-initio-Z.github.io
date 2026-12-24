# 遊戲草稿網站

網址：https://ab-initio-z.github.io/

用來快速預覽遊戲草稿。推到 `main` 後，網站會自動更新（通常一兩分鐘）。

## 推上去之前：更新版本號

改了任何 `.js`、`.css` 或 `.html`，推之前先執行（需要 Node.js 20 以上），再把被更新的 `.html` 一起 commit：

```bash
node tools/version.mjs
```

這樣大家打開網站就會直接看到新版。忘記執行的話，看過網站的人最多約 10 分鐘內可能還會看到舊檔。

## 新增草稿

1. 建一個資料夾，例如 `my-game/`，裡面放 `index.html`
2. 在根目錄的 `index.html` 加一行連結
3. 在新頁面的 `<head>` 加上 `<script src="../fresh.js" async></script>`，再執行 `node tools/version.mjs`
4. 推上 `main`，網址就是 `https://ab-initio-z.github.io/my-game/`

用到別的草稿的模組時，在 `<script type="importmap">` 加上 `data-with="資料夾"`，版本工具才會一起處理，多個資料夾用空格隔開（例子見 `block/index.html`）。

## 星海漂流 再版（`drift2/`）

照新的世界樣貌重做：太空是真空，沒有水面，漂浮物在固定高度的「行動平面」上自己漂流，走出去會慢慢往下掉。舊版在 `drift/`，兩個都保留。

- `route.js`：漂多快、沿路先後遇到什麼（`PLAN`），每 2400 公尺重複一輪
- `home.js`：漂浮物、發亮的樹、哪裡能走和會撞到。改 `drift/models/raft.js` 的形狀時，這裡的 `walls` 要一起改
- `islands.js`：可以走上去的碎片島嶼。要換長相，改 `KINDS_OF_ISLAND`（名稱見 `shard/terrain.js` 和 `shard/styles.js`）
- `ruins.js`、`life.js`：外星遺跡、發光生物群和碎石
- `hologram.js`：符文投出的全息影像和聲音
- `sky.js`、`post.js`：星空、行動平面、星帶、後製
- `player.js`、`main.js`：走動與掉落、操作、介面與整合
- `dry.js`：把舊模型的材質去掉水線。`drift/models/kit.js` 的水面程式改了，主控台會提醒這裡要跟著改
- 模型、黑洞和影子沿用 `drift/`，島嶼沿用 `shard/`，改那兩個資料夾時這一頁也要看過

## 星球設計（`planet/`）

- `terrain.js`：球面地形、筆刷、隨機產生
- `kinds.js`、`models.js`：可以擺的東西。要新增一種，在任一個檔案加一筆，大陸板塊設計也會一起有
- `props.js`：把東西擺到星球上
- `look.js`：海、大氣、雲、星環、衛星，以及現成的風格
- `picker.js`、`color.js`：調色工具，來自 [Colorex](https://github.com/Norlin-Studio/colorex)
- `main.js`：畫面、操作、復原、存檔與匯出

## 大陸板塊設計（`block/`）

一塊方形的地形，可以設計地形和風格。

- `terrain.js`：方格高度圖、筆刷、切面和水。要新增一種地形，在 `LANDS` 加一筆
- `styles.js`：風格的顏色，以及自動擺上哪些東西。要新增一種風格，在 `STYLES` 加一筆
- `props.js`：擺放、點選，以及讓植物和石頭跟著風格換色
- `main.js`：畫面、操作、復原、存檔與匯出
- 擺的東西、調色工具和版面沿用 `planet/`

## 星球殘骸設計（`shard/`）

魔法世界的星球爆炸後，漂在太空裡的碎裂岩塊。

- `terrain.js`：碎塊、裂縫、岩底和魔脈。要新增一種碎法，在 `LANDS` 加一筆
- `styles.js`：風格的顏色，以及自動擺上哪些東西。要新增一種風格，在 `STYLES` 加一筆
- `kinds.js`：可以擺的東西（遺跡、魔法、岩石、漂浮），只給這個工具用。要新增一種，在 `KINDS` 加一筆
- `placing.js`：東西站在哪裡、怎麼換色，星海漂流也會用到
- `props.js`：擺放、點選與匯出
- `main.js`：畫面、操作、復原、存檔與匯出
- **放進星海漂流**：按「存成檔案」，把下載的檔案改名蓋掉 `drift/models/shard.json`。位置在 `drift/main.js` 的 `SHARD`，亮度和高度在 `drift/models/shard.js` 開頭
- 調色工具和版面沿用 `planet/` 與 `block/block.css`，改這兩處時這一頁也要看過

**這個專案和網站都是公開的**，不要放密碼、金鑰，或還不想公開的內容。正式開發在私人的 `game-zero`。
