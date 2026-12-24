// 每座島石碑上的紀錄。只有資料，不碰畫面
// 這個網站是公開的：這裡只放示範文字，正式的內容等決定可以公開再換
// image 是影像的種類，見 hologram.js 的 kinds
const NUMBERS = "一二三四五六七八九十";
export const RECORDS = [...NUMBERS].map((n) => ({
  title: `第${n}塊石碑`,
  image: "planet",
  text: `示範文字：這裡之後會換成第${n}段紀錄。`,
}));
