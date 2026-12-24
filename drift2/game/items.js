// 遊戲裡的東西。只有資料，不碰畫面。要新增一種，在 ITEMS 加一筆
export const ITEMS = {
  stone:   { name: "石塊",     from: "漂流的小行星碎片" },
  iron:    { name: "鐵鎳合金", from: "漂流的小行星碎片" },
  ice:     { name: "冰",       from: "漂流的冰塊" },
  amber:   { name: "琥珀",     from: "樹" },
  twig:    { name: "枝條",     from: "採琥珀時一起拿到，樹越多拿到越多" },
  plate:   { name: "石板地基", from: "用石塊拼成" },
  sapling: { name: "樹苗",     from: "煉金台" },
  tank:    { name: "氧氣瓶",   from: "煉金台、遠處的資源箱" }, // 帶在身上就有用
  seed:    { name: "種子",     from: "煉金台、資源箱、漂流瓶" }, // 種在地基上
  fruit:   { name: "果實",     from: "自己種的作物" },
  lantern: { name: "掛燈",     from: "煉金台", deco: true },
  radio:   { name: "收音機",   from: "煉金台", deco: true },
  cherry:  { name: "櫻花盆栽", from: "煉金台", deco: true },
  rug:     { name: "編織地毯", from: "煉金台", deco: true },
  chime:   { name: "風鈴",     from: "煉金台", deco: true },
  lamppost: { name: "燈柱",    from: "用石塊和鐵鎳拼成", deco: true, tall: true }, // tall：比屋頂高，不能放在屋頂下
  fence:   { name: "圍欄",     from: "用石塊拼成", edge: true }, // 裝在地基的邊上，不佔格子
  wall:    { name: "牆",       from: "用石塊和枝條拼成", edge: true, wall: true }, // 裝在任何一邊，兩格中間也可以
  window:  { name: "有窗的牆", from: "用石塊、枝條和冰拼成", edge: true, wall: true },
  door:    { name: "門",       from: "用枝條和鐵鎳拼成", edge: true, wall: true },
  roof:    { name: "屋頂",     from: "用枝條拼成" }, // 蓋在格子上面，不佔格子
  rod:     { name: "釣竿",     from: "在甲板邊用枝條和鐵鎳做" }, // 做一支就一直能用
  bowl:    { name: "玻璃缸",   from: "用冰和鐵鎳拼成", deco: true }, // 養星魚，一缸最多 RULES.bowlMost 隻
  fishA:   { name: "燈芯魚",   from: "釣竿", fish: true },
  fishB:   { name: "彗尾魚",   from: "釣竿", fish: true },
  fishC:   { name: "月牙魚",   from: "釣竿", fish: true },
};

// 煉金台付帳時的說法
export const UNITS = { amber: "顆琥珀", iron: "塊鐵鎳合金", fruit: "個果實" };

// 漂在路上的碎片，weight 是相對的多寡，gives 是勾到一次拿到幾個（最少、最多）
export const DRIFTING = [
  { kind: "stone", weight: 6, gives: [2, 3] },
  { kind: "ice",   weight: 3, gives: [1, 2] },
  { kind: "iron",  weight: 1.5, gives: [1, 1] },
];

// 偶爾漂來的特別東西：第 from 群碎片開始，每 every 群一個，輪流出現。gives 是裡面有什麼，deco 是隨機一樣煉金台的裝飾
export const SPECIAL = {
  from: 14, every: 12,
  kinds: {
    bottle:  { name: "漂流瓶",   gives: { seed: 2 } },
    toolbox: { name: "舊工具箱", gives: { iron: 2, deco: 1 } },
  },
};

// 可以自己做的東西
export const RECIPES = {
  plate:    { needs: { stone: 4 }, makes: 1 },
  lamppost: { needs: { stone: 4, iron: 1 }, makes: 1 },
  fence:    { needs: { stone: 3 }, makes: 1 },
  wall:     { needs: { stone: 3, twig: 2 }, makes: 1 },
  window:   { needs: { stone: 2, twig: 2, ice: 1 }, makes: 1 }, // 冰當玻璃
  door:     { needs: { twig: 3, iron: 1 }, makes: 1 },
  roof:     { needs: { twig: 3 }, makes: 1 },
  bowl:     { needs: { ice: 3, iron: 1 }, makes: 1 },
  rod:      { needs: { twig: 4, iron: 1 }, makes: 1 }, // 只能做一支
};

// 讓一棵樹苗長大，要餵的養分
export const GROW = { fruit: 3, ice: 2 };

// 初級煉金台：基本的每座島都有，另外隨機放三種裝飾。price 是琥珀（寫了 pay 就是用那樣東西付），limit 是一座島最多換幾個，first 是第一次換的價格，after 是做過那件事才會出現
export const TRADES = {
  basic: [
    { item: "sapling", price: 3, limit: 1, first: 1 }, // 第一株比較便宜，開場送的那顆琥珀就夠
    { item: "tank",    price: 3, limit: 1, pay: "iron" }, // 鐵鎳合金的用處
    { item: "seed",    price: 1, limit: 3 },
    { item: "iron",    price: 1, limit: 4 },
    { item: "amber",   price: 3, limit: 3, pay: "fruit", after: "harvest" }, // 多的果實拿來換琥珀。收成過才會出現
  ],
  extra: [
    { item: "lantern", price: 1, limit: 2 },
    { item: "radio",   price: 3, limit: 1 },
    { item: "cherry",  price: 2, limit: 1 },
    { item: "rug",     price: 2, limit: 1 },
    { item: "chime",   price: 1, limit: 1 },
  ],
  extras: 3,
};
