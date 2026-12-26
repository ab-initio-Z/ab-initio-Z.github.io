# 遊戲草稿網站

網址：https://nocy-studio.github.io/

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
4. 加上場景檢測，做法見下面的「場景檢測」
5. 推上 `main`，網址就是 `https://nocy-studio.github.io/my-game/`

用到別的草稿的模組時，在 `<script type="importmap">` 加上 `data-with="資料夾"`，版本工具才會一起處理，多個資料夾用空格隔開（例子見 `block/index.html`）。

## 星海漂流 再版（`drift2/`）

照新的世界樣貌重做：太空是真空，沒有水面，漂浮物在固定高度的「行動平面」上自己漂流，走出去會慢慢往下掉。舊版在 `drift/`，兩個都保留。

- `game/`：遊戲規則，不碰畫面，改完執行 `node --test tools/test-game.mjs`。`items.js` 是物品、價格和配方，`rules.js` 是背包、琥珀、氧氣、交易和存檔，`plan.js` 是漂多快、沿路先後遇到什麼
- `route.js`：把 `game/plan.js` 換成位置，每 2400 公尺重複一輪
- `flotsam.js`：可以勾的碎片。`garden.js`：樹上的琥珀、地基、樹苗、裝飾和靠岸的跳板。`hud.js`：介面和煉金台
- `home.js`：漂浮物、發亮的樹、哪裡能走和會撞到。改 `drift/models/raft.js` 的形狀時，這裡的 `walls` 要一起改
- `islands.js`：可以走上去的碎片島嶼。要換長相，改 `KINDS_OF_ISLAND`（名稱見 `shard/terrain.js` 和 `shard/styles.js`）。每座島用哪一種聚落，改 `SETTLERS`
- 農地：種子種在一格地基上，用一塊冰澆水，長好後收成果實。果實吃了走路會變快，也可以在煉金台換琥珀。數字在 `game/rules.js` 的 `RULES`
- 結束：十個符文找齊後，回到樹旁觸碰符文就會播一段演出，之後黑霧退開，也不再耗氧。鏡頭在 `main.js` 的 `showCamera`，光環在 `finale.js`
- `pets.js`：島上的動物，和帶回家養的。抓一隻的價錢、甲板上最多幾隻在 `game/rules.js` 的 `RULES`（`catchFirst`、`catchMost`、`petsOut`）；哪座島有哪一種、名字和介紹、走多快在 `game/animals.js`；長相在 `animals.js`
- 自己蓋家：要多少材料改 `game/items.js` 的 `RECIPES`；一顆琥珀附幾根枝條改 `game/rules.js` 的 `twigMost`；牆和屋頂的規則在 `game/house.js`（屋頂旁邊要有牆，最多再接一格）。擺出來、門自己開、牆和屋頂讓開鏡頭在 `house.js`，長相在 `props/house.js`。想直接看，開 `drift2/?from=house`
- 釣魚：等多久、咬餌多久、釣到什麼的比例在 `game/fish.js`（`FISHING`、`CATCHES`）；釣竿和玻璃缸要多少材料改 `game/items.js` 的 `RECIPES`。旅人拿釣竿、浮標和線在 `fishing.js`，長相在 `props/fishing.js`。想直接試，開 `drift2/?from=fish`
- 樹苗長大：要多少養分改 `game/items.js` 的 `GROW`，氧氣多幾公尺改 `game/rules.js` 的 `airPerGrown`。大樹前後左右不能蓋屋頂，才不會穿過去。長相在 `props/bigtree.js`，葉子的顏色、飄動和讓開鏡頭在 `leaves.js`，主樹也用它
- 藍圖（科技樹）：六種本事、要幾點、效果多大在 `game/skills.js` 的 `LINES`，第一次遇見會得到點數的東西在 `MEET`。畫面在 `hud.js` 的 `drawPlan`，放在旅人筆記裡
- `game/dice.js`：固定的亂數。同一個進度每次重來結果都一樣，測試才對得起來
- 鯤：什麼時候來、走哪條路、第幾輪開始靠近，改 `game/kun.js` 的 `KUN`、`NEAR`、`FAR`。改完執行 `node --test tools/test-game.mjs`，會檢查有沒有撞到漂浮物和巨環。長相在 `kun.js`
- `guide.js`：指路，標出「下一步」的東西在哪個方向。要指向哪裡在 `main.js` 的 `whereNext`，文字在 `game/rules.js` 的 `goalOf`
- 漏讀的石碑：第十座以後的島會補上，所以一定找得齊十個符文
- `game/story.js`：每座島石碑上的紀錄。現在是示範文字；網站是公開的，還不想公開的劇情不要寫進來
- `ruins.js`、`life.js`：外星遺跡、發光生物群和碎石
- `hologram.js`：符文投出的全息影像和聲音
- `finale.js`：找齊十個符文後，樹頂連起光環的 12 秒演出；在「道具預覽」可以重播
- `sky.js`、`post.js`：星空、行動平面、星帶、後製
- `ground.js`：把遺跡模型的三角形變成可以站的地方，哥德城和巨環都用它。換算和舊版共用 `drift/footing.js`。會轉動的齒輪、散開的碎塊和水晶不能站
- `player.js`、`main.js`：走動、掉落、飄到遺跡、降落，以及操作、介面與整合。人在島上或遺跡上時，漂浮物會自己漂過去等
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
- `trail.js`：產生地形後，如果從低處走不到最高處，就自動開一條緩坡步道。步道的寬度和坡度在檔案開頭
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

## 數值調整（`tune/`）

拉滑桿調整 `drift2/` 的數值，馬上畫出一位假設的玩家前 10 到 30 分鐘會遇到什麼，並檢查節奏（換不換得起樹苗、空檔會不會太長）。「用這些數值試玩」會打開帶著 `?tune=` 的遊戲，進度分開記。

- 材質和光在「材質設計」調
- 決定要用的數值後，按「複製改動」，照上面寫的檔案和欄位改
- 要多調一個數值，在 `drift2/game/knobs.js` 的 `KNOBS` 加一筆
- 「從這裡開始玩」直接跳到某個進度，例如第二座島靠岸前、只差一個符文。要多加一個，在 `drift2/game/starts.js` 的 `STARTS` 加一筆
- 模擬的玩家在 `drift2/game/simulate.js`，用的是遊戲真正的規則；幾秒勾到一塊、在島上待多久是猜的

## 材質設計（`style/`）

校準材質和光。畫面用 `drift2/` 同一套模型、材質、光和後製，調出來就是遊戲裡的樣子。

- **讓遊戲永遠變成調好的樣子**：按「存成檔案」，用下載的 `style.json` 蓋掉 `drift2/style.json`。要改回最初的樣子，把裡面的 `values` 清成 `{}`
- 現在上線的是「手繪稜線」；住著厚重聚落的島用「寫實風化」，輕巧聚落的島用「黏土手作」再染暖一點，混合聚落和沒人住的島跟整個遊戲一樣
- **不同的島不同材質**：上面的「調哪裡」選一種聚落。數值寫成 `heavy/wood.light`，要有 `heavy/own: 1` 才算數。能分開的地方是 `drift/models/style.js` 的 `PLACES`；要讓一組模型用某個地方的材質，用 `drift2/dry.js` 的 `dress(模型, 地方)`。光是整個遊戲共用的
- **全部一起調**：材質選「全部材質一起」，會乘上（或加上）每一種自己的數值。會發光的窗和符文不跟著變
- 「發光的樹跟著風格變」關掉（`tree.keep: 1`），換什麼風格樹都是原本的橘色
- 先不改遊戲、只想試玩：「帶走」分頁的「開新分頁試玩」，網址會帶著 `?style=`（壓縮過的，`z.` 開頭；沒壓縮的舊連結也能用）。`drift2/`、`islands/`、`props/` 都認得這個網址；「複製連結」是給對方接著調的
- 照參考圖調：放一張圖、點圖吸顏色、選材質，按「調成這個顏色」。它會實際畫出來量，再修正色相、飽和和亮度，最後寫出色差（2 以下幾乎看不出差別）。圖只留在自己的瀏覽器
- 每種材質能調什麼、範圍多大、平常的值：`drift/models/style.js` 的 `FIELDS`、`LOOKS`、`LIGHTS`。**平常的值就是遊戲最初的樣子，不要為了換風格改這裡**，改 `drift2/style.json`
- 以前叫「風格編輯器」，網址和存下來的檔案都沒變。分頁順序是材質、光、現成風格、帶走
- 現成的風格在 `style/presets.js`，加一筆就多一種。可以看的場景在 `style/scenes.js` 的 `SCENES`
- 隕石和哥德遺跡的顏色畫在模型上，只能調顏色和反光，沒有紋路可以調
- 會跟著變的程式：`drift/models/surface.js` 和 `kit.js`（共用材質）、`culture/material.js`（聚落）、`drift2/islands.js`（島嶼）、`drift2/leaves.js`（發光的樹）、`drift2/light.js`（光）、`drift2/post.js`（光暈、稜線、陰影）
- 不會跟著變的：舊版 `drift/`、三個星球設計工具，以及少數自己有材質的小東西（鐵塊、玻璃缸、鯤、黑霧、全息影像、天空）

## Blender 模型（`models/`）

看私人倉庫 `Finish-models` 和 `blender-models` 裡的 `.glb`，調材質、和舊版並排，再存成新的 `.glb`。

- **模型不放在這個公開的倉庫**。每個人在頁面上貼自己的 GitHub 鑰匙（只讀那兩個倉庫的 Contents），鑰匙只存在自己的瀏覽器。頁面上有做鑰匙的步驟
- 推了新模型到 `main` 就會出現在清單裡，不用改網站。舊版直接從 git 歷史讀，也走 LFS；看過的檔案記在瀏覽器裡，不會每次重抓
- 調材質只改 `.glb` 裡的顏色、粗糙、金屬感和發光，形狀、貼圖和動畫不動。`.blend` 要自己照著改，「帶走」分頁可以複製改動
- `github.js`：鑰匙、清單、歷史和下載。`glb.js`：讀寫檔案裡的材質，改完執行 `node --test tools/test-models.mjs`。`main.js`：畫面和操作
- 遊戲的光和天空用 `drift2/` 的 `light.js`、`sky.js`、`post.js`，人用 `drift/models/traveler.js`；版面沿用 `planet/planet.css` 和 `style/style.css`

## 道具預覽（`props/`）

看 `drift2/` 用到的道具有多大、會怎麼動、用了多少三角形，也可以試黑霧、勾索和聲音。

- 道具在 `drift2/props/`，一個檔案一種，匯出同名函式，回傳 `{ group, update(t) }`。底部在 y = 0，正面朝 +z；`hookgun` 例外，原點在握把，槍口朝 -z
- 要新增一種道具，在 `props/main.js` 的 `THINGS` 加一筆
- `drift2/settlement.js` 島上的聚落：厚重、輕巧、混合三種風格，各用固定的文明（部位來自 `culture/`）。換文明、樣式、旗號改開頭的 `FACTIONS`；一座島最多 4 萬個三角形
- `drift2/animals.js` 可以帶回家的小動物：小光魟和石背獸。選「動物：…」可以拉走路的速度、摸牠；選「琥珀標本：…」看琥珀包起來和化開。「換一個樣子」換顏色
- `drift2/kun.js` 鯤：180 公尺長的大魚，背上長著樹。可以拉游多快、往哪邊彎、光點多亮，聽長鳴和靠近時的低頻
- `drift2/props/fishing.js` 釣竿、浮標、線、三種星魚和玻璃缸。選「釣魚：整套動作」按按鈕，可以看拋竿、咬餌、收竿；魚的名字改 `FISH`
- `drift2/props/house.js` 自己蓋家用的牆、窗、門和屋頂。選「蓋家：一整間」可以換格局，看屋頂怎麼自動接起來
- `drift2/weather.js` 光雨：落下的光點、落地的光圈、天空的青綠和雨後的暖金。選「天氣：光雨」拉滑桿，可以從開始下看到放晴；什麼時候下、下多久改 `drift2/game/rain.js` 的 `RAIN`；對作物和琥珀的影響在 `drift2/game/rules.js` 的 `rainAmber`、`rainWets`。在遊戲裡試：`drift2/?from=rain`，約 15 秒後開始下
- `drift2/hook.js` 勾索的動作、`drift2/mist.js` 黑霧、`drift2/sound.js` 音樂和音效（都用程式合成，沒有音檔），用法寫在各檔開頭

## 島嶼預覽（`islands/`）

直接看 `drift2/` 路線上的第 1 到第 10 座島，不用真的漂過去。島用遊戲裡同一支程式做，長相一樣。

- 可以從上面、岸邊、石碑、煉金台、資源箱、動物看。網址會記住，例如 `islands/?i=7&view=shore`
- 會標出符文石碑、煉金台、資源箱、走過去的路，和樹的氧氣範圍；路線紅色的部分沒有氧氣
- 「走過去要多久」用玩家的走路速度和步高算，走不到或氧氣不夠會變紅色
- 改了 `drift2/islands.js`、`drift2/settlement.js` 或 `drift2/game/plan.js` 後，來這裡把每座島看一遍

## 文明素材組合（`culture/`）

40 種文明 × 12 種部位的建築素材，每個部位可以各選一種文明，看混在一起好不好看。模型全部由程式產生，沒有使用別人的模型或貼圖。

- `cultures.js`：每種文明的名稱、色盤、材質、特徵和參考圖連結。要改顏色改這裡
- `models/`：一個文明一個檔案，匯出 12 個部位（基座、牆、窗、門、拱廊、柱、屋頂、塔頂、紋飾、地標、兩個道具）和名稱
- `mix.js`：把配方蓋成建築的樣式、殘破，以及「觀察」的規則。要新增一種樣式，在 `FORMS` 加一筆
- `parts.js`、`scene.js`：載入模型、擺放、點選、縮圖與匯出
- `main.js`：畫面、操作、復原、存檔。現成的配方在 `PRESETS`
- `kit.js`、`material.js`：建模工具，以及用算的磚縫、木紋、瓦片
- `sheet.html?c=gothic`：一次看一種文明的全部部位
- 尺寸：一格 4 公尺、一層 4 公尺，正面朝 +z，原點在底面中心。照這個規格做，部位才能互換
- 調色工具和版面沿用 `planet/` 與 `block/block.css`，改這兩處時這一頁也要看過

## 星符工坊（`forge/`）

把外星科技和魔法符文的零件組成槍械、刀劍、法杖、飛船、浮空機車。零件都由程式產生，沒有使用別人的模型或貼圖。

- `slots.js`：每一類有哪些部位、接在哪裡、零件最大多大
- `kit.js`：建模工具。`parts/`：零件，`side` 是 `tech`（外星科技）或 `rune`（魔法符文），加一筆網頁就會出現。改完執行 `node forge/check.mjs`
- `runes.js`：十二個符文。`main.js`：畫面、操作、存檔與匯出
- 原始檔在 `game-zero` 的 `forge/`，要改請兩邊一起改（只有 `index.html` 不同）

## 場景檢測（`check/`）

每一頁都有「場景檢測」按鈕，也可以按 `C`。它檢查場景有沒有達到場景設計的要求：能量的由程式量，其他的由人看過再選，最後可以把結果複製到開發日誌。結果只存在自己的瀏覽器裡。

- `rules.js`：要求、標準和建議的做法。**要調整標準，改開頭的 `LIMITS`**；要新增一項用眼睛看的，在 `HAND` 加一筆
- `picture.js`：量畫面，例如輪廓、天際線、顏色
- `scene.js`：量 3D 場景，例如哪裡看得到地標、最高的地方走不走得到
- `check.js`：面板、紀錄與複製結果

`game-zero` 用的是合成一個檔案的版本。改過 `check/` 後，執行 `node tools/check-one-file.mjs ../game-zero/check.js` 更新它。

標準裡只有「縮到十分之一」來自場景設計的筆記，其他數字是起點，用過覺得太嚴或太鬆就改。

### 加到新的草稿

1. `<script type="importmap">` 的 `data-with` 加上 `check`（沒有 importmap 就加一個，例子見根目錄的 `index.html`）
2. `<head>` 加上 `<script type="module" src="../check/check.js"></script>`
3. 放一顆按鈕：`<button type="button" data-check="scene" hidden>場景檢測</button>`。平面的畫布把 `scene` 改成 `flat`，到這裡就完成了
4. 3D 場景還要在程式最後準備好 `checkScene`，再通知一聲：

```js
globalThis.checkScene = {
  renderer, scene, camera,
  skip: [天空, 海],             // 不算在輪廓裡的東西
  why: "這一頁為什麼有些不量",
  draw(from) { /* 用 from 這個鏡頭畫一張 */ },
  around() { /* 或 land()，見下面 */ },
};
dispatchEvent(new Event("checkscene"));
```

- `around()`：從幾個位置看同一樣東西。例子見 `drift/main.js`、`drift2/main.js`、`drift/models/preview.html`
- `land()`：可以走的地形，會多量走不走得到。例子見 `block/main.js`、`shard/main.js`、`planet/main.js`
- 同一頁有好幾樣東西時，加上 `get part() { return 名稱; }`，結果會分開記

**這個專案和網站都是公開的**，不要放密碼、金鑰，或還不想公開的內容。正式開發在私人的 `game-zero`。
