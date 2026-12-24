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

用到別的草稿的模組時，在 `<script type="importmap">` 加上 `data-with="資料夾"`，版本工具才會一起處理，多個資料夾用空格隔開（例子見 `plates/index.html`）。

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

## 板塊漂移（`plates/`）

模擬地球的板塊移動。首頁沒有放連結，網址還能用。

- `model.js`：板塊、漂移、邊界與地形的計算
- `draw.js`：球面、平面圖、邊界與箭頭的畫法
- `main.js`：操作、復原、存檔，以及送到星球設計
- 球面、海、調色工具和版面沿用 `planet/`。改 `planet/` 的 `terrain.js`、`look.js`、`picker.js`、`planet.css` 時，兩個頁面都要看過

**這個專案和網站都是公開的**，不要放密碼、金鑰，或還不想公開的內容。正式開發在私人的 `game-zero`。
