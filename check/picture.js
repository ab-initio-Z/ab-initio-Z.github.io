// 從縮小的畫面量輪廓、天際線和顏色。這裡只處理像素，不需要 three.js。
import { LIMITS } from "./rules.js";

export const NONE = 0, SUBJECT = 1, OTHER = 2; // 每一點是背景、要量的東西，還是別的（擋在前面、在水下、地塊的切面）

const sheet = document.createElement("canvas");
const pen = sheet.getContext("2d", { willReadFrequently: true });

// 縮小畫面，算出每一點的亮度（0 到 100，照眼睛的感覺）
export function shrink(source, w, h, back = "#000") {
  sheet.width = w;
  sheet.height = h;
  pen.imageSmoothingQuality = "high";
  pen.fillStyle = back;
  pen.fillRect(0, 0, w, h);
  pen.drawImage(source, 0, 0, w, h);
  const { data } = pen.getImageData(0, 0, w, h);
  const light = Float32Array.from({ length: w * h }, (_, k) => {
    const y = 0.2126 * linear(data[k * 4]) + 0.7152 * linear(data[k * 4 + 1]) + 0.0722 * linear(data[k * 4 + 2]);
    return y > 0.008856 ? 116 * Math.cbrt(y) - 16 : 903.3 * y;
  });
  return { w, h, data, light };
}
const linear = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);

// 給人看的灰階小圖。spot 是地標的位置
export function thumbnail({ w, h, light }, spot) {
  const canvas = document.createElement("canvas"), c = canvas.getContext("2d");
  canvas.width = w;
  canvas.height = h;
  const image = c.createImageData(w, h);
  light.forEach((l, k) => image.data.set([l * 2.55, l * 2.55, l * 2.55, 255], k * 4));
  c.putImageData(image, 0, 0);
  if (spot) {
    c.strokeStyle = "#ffd48a";
    c.beginPath();
    c.arc(spot.x, spot.y, 6, 0, Math.PI * 2);
    c.stroke();
  }
  return canvas;
}

// 輪廓有幾成和背景分得開
export function outline({ w, h, light }, mask) {
  const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? -1 : y * w + x);
  let clear = 0, all = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (mask[at(x, y)] !== SUBJECT) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const next = at(x + dx, y + dy);
      if (next < 0 || mask[next] !== NONE) continue;
      // 邊緣那一點是混在一起的顏色，兩邊各退一點再比
      const inner = at(x - dx, y - dy), outer = at(x + dx * 2, y + dy * 2);
      const a = light[mask[inner] === SUBJECT ? inner : at(x, y)], b = light[mask[outer] === NONE ? outer : next];
      all++;
      if (Math.abs(a - b) >= LIMITS.step) clear++;
    }
  }
  return all ? clear / all : 0;
}

// 天際線：最高點多高，以及接近最高點的部分佔幾成寬。tall 是每一欄最上面那一點有多高（畫面高度的幾倍）
export function skyline(tall) {
  const rise = Math.max(0, ...tall);
  return { rise, crowd: rise ? tall.filter((t) => t >= rise * 0.6).length / tall.length : 1 };
}

// 最多的幾種色相，加上灰色，一共佔幾成
export function palette({ data }, mask) {
  const bins = new Float64Array(36);
  let grey = 0, all = 0;
  mask.forEach((m, k) => {
    if (m !== SUBJECT) return;
    const [r, g, b] = [0, 1, 2].map((n) => linear(data[k * 4 + n]));
    const l = Math.cbrt(0.4122 * r + 0.5363 * g + 0.0815 * b), m2 = Math.cbrt(0.2119 * r + 0.6807 * g + 0.1074 * b), s = Math.cbrt(0.0883 * r + 0.2817 * g + 0.63 * b);
    const x = 1.978 * l - 2.4286 * m2 + 0.4506 * s, y = 0.0259 * l + 0.7828 * m2 - 0.8087 * s; // OKLab 的 a、b
    all++;
    if (Math.hypot(x, y) < 0.03) grey++;
    else bins[Math.floor((Math.atan2(y, x) / (Math.PI * 2) + 1) * 36) % 36]++;
  });
  let main = grey;
  for (let n = 0; n < LIMITS.hues; n++) { // 每次挑最多的 40 度，算一種顏色
    const sum = (i) => [0, 1, 2, 3].reduce((t, d) => t + bins[(i + d) % 36], 0);
    const best = Array.from(bins, (_, i) => i).reduce((a, b) => (sum(b) > sum(a) ? b : a));
    main += sum(best);
    for (let d = 0; d < 4; d++) bins[(best + d) % 36] = 0;
  }
  return all ? main / all : 0;
}

// 畫面切成小格，明暗幾乎沒有變化的格子佔幾成
export function quiet({ w, h, light }) {
  const size = 8;
  let calm = 0, all = 0;
  for (let y = 0; y + size <= h; y += size) for (let x = 0; x + size <= w; x += size) {
    let sum = 0, square = 0;
    for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) { const l = light[(y + j) * w + x + i]; sum += l; square += l * l; }
    const n = size * size;
    all++;
    if (Math.sqrt(Math.max(square / n - (sum / n) ** 2, 0)) < 4) calm++;
  }
  return calm / all;
}

const percent = (n) => `${Math.round(n * 100)}%`;
export const judge = {
  outline: (n, where = "") => ({ id: "outline", ok: n >= LIMITS.outline, text: `${where}有 ${percent(n)} 的輪廓和背景分得開，標準是 ${percent(LIMITS.outline)}。` }),
  palette: (n) => ({ id: "palette", ok: n >= LIMITS.palette, text: `${LIMITS.hues} 種主要顏色和灰色佔 ${percent(n)}，標準是 ${percent(LIMITS.palette)}。` }),
  skyline: ({ rise, crowd }) => ({ id: "skyline", ok: rise >= LIMITS.rise && crowd <= LIMITS.crowd,
    text: rise < LIMITS.rise ? `最高的地方只高出畫面的 ${percent(rise)}，幾乎是平的。標準是 ${percent(LIMITS.rise)}。`
      : `接近最高點的部分佔天際線的 ${percent(crowd)}，標準是 ${percent(LIMITS.crowd)} 以內。` }),
};

// 平面的畫布：和底色不同的都算是主要的東西
export function inspectFlat(canvas) {
  const w = Math.max(8, Math.round(canvas.width / 10)), h = Math.max(8, Math.round(canvas.height / 10));
  const picture = shrink(canvas, w, h, getComputedStyle(canvas).backgroundColor);
  const { data } = picture, seen = new Map();
  for (let k = 0; k < data.length; k += 4) {
    const key = `${data[k]},${data[k + 1]},${data[k + 2]}`;
    seen.set(key, (seen.get(key) ?? 0) + 1);
  }
  const back = [...seen].reduce((a, b) => (b[1] > a[1] ? b : a))[0].split(",").map(Number);
  const mask = Uint8Array.from({ length: w * h }, (_, k) => (Math.hypot(...back.map((v, n) => data[k * 4 + n] - v)) > 24 ? SUBJECT : NONE));
  if (!mask.includes(SUBJECT)) return { error: "畫面上還沒有東西，開始之後再測一次。" };
  return {
    views: [{ name: "縮到十分之一", canvas: thumbnail(picture) }],
    results: [judge.outline(outline(picture, mask)), judge.palette(palette(picture, mask))],
    why: "這是平面的畫面，沒有遠近和高低",
  };
}
