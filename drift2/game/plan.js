// 漂流的路線：沿路會遇到什麼、多遠遇到。只有資料，直接改數字就好。單位是公尺和秒
export const ROUTE = {
  speed: 4.5,       // 每秒漂幾公尺
  loop: 2400,       // 每隔這麼遠重複一輪，每一輪的島嶼和遺跡長得不一樣
  flotsamEvery: 48, // 每幾公尺一群碎片
  flotsamEach: 3,   // 一群幾塊
};
export const PLAN = [
  { kind: "manta", at: 120 },
  { kind: "island", at: 260, first: 470 }, // first：第一輪改在這裡，讓玩家先撈到東西再靠岸
  { kind: "river", at: 650 },  // 行動平面下，一長條密集的星星
  { kind: "ring", at: 900 },   // 巨大的外星遺跡：斷掉的環，會從中間穿過去
  { kind: "manta", at: 1040 },
  { kind: "dark", at: 1330 },  // 極暗區域的正中間
  { kind: "jelly", at: 1330 },
  { kind: "ruin", at: 1720 },  // 巨大的外星遺跡：哥德 × 瑪雅 × 工業革命
  { kind: "island", at: 1990 },
  { kind: "jelly", at: 2190 },
];
export const SLOW_FROM = 34; // 離島多遠開始慢下來
export const STAY = 24;      // 人在漂浮物上時，靠岸多久就自己漂走
