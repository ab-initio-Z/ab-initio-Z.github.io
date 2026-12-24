// 取自 Norlin Studio 的 Colorex（https://github.com/Norlin-Studio/colorex），內容相同。
// 純色彩運算，不碰 DOM。rgb 為 0–255，hsv / hsl 的 s、v、l 與 oklch 的 L 為 0–1，色相為 0–360。
export const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
const mod = (h) => ((h % 360) + 360) % 360;

export function hsvToRgb([h, s, v]) {
  const f = (n) => {
    const k = (n + mod(h) / 60) % 6;
    return 255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1)));
  };
  return [f(5), f(3), f(1)];
}

function hue([r, g, b], max, d) {
  if (!d) return 0;
  if (max === r) return mod(60 * ((g - b) / d));
  if (max === g) return 60 * ((b - r) / d + 2);
  return 60 * ((r - g) / d + 4);
}

export function rgbToHsv(rgb) {
  const max = Math.max(...rgb), d = max - Math.min(...rgb);
  return [hue(rgb, max, d), max ? d / max : 0, max / 255];
}

export function rgbToHsl(rgb) {
  const max = Math.max(...rgb), min = Math.min(...rgb), d = max - min;
  const l = (max + min) / 510;
  return [hue(rgb, max, d), d ? d / 255 / (1 - Math.abs(2 * l - 1)) : 0, l];
}

export function hslToRgb([h, s, l]) {
  const v = l + s * Math.min(l, 1 - l);
  return hsvToRgb([h, v ? 2 * (1 - l / v) : 0, v]);
}

const toLinear = (c) => ((c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toGamma = (c) => 255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);

export function rgbToOklch(rgb) {
  const [r, g, b] = rgb.map(toLinear);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    Math.hypot(A, B),
    mod((Math.atan2(B, A) * 180) / Math.PI),
  ];
}

function oklchToLinear([L, C, h]) {
  const t = (h * Math.PI) / 180, a = C * Math.cos(t), b = C * Math.sin(t);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

const inGamut = (lch) => oklchToLinear(lch).every((c) => c >= -0.0005 && c <= 1.0005);

/** 超出 sRGB 時保留明度與色相，只降低彩度。 */
export function fitChroma([L, C, h]) {
  L = clamp(L, 0, 1);
  if (L === 0 || L === 1) return [L, 0, h];
  if (inGamut([L, C, h])) return [L, C, h];
  let lo = 0, hi = C;
  for (let i = 0; i < 18; i++) {
    const mid = (lo + hi) / 2;
    if (inGamut([L, mid, h])) lo = mid; else hi = mid;
  }
  return [L, lo, h];
}

export const oklchToRgb = (lch) =>
  oklchToLinear(fitChroma(lch)).map((c) => clamp(toGamma(clamp(c, 0, 1)), 0, 255));

const hex2 = (n) => Math.round(n).toString(16).padStart(2, '0').toUpperCase();
export const toHex = (rgb, a = 1) => '#' + rgb.map(hex2).join('') + (a < 1 ? hex2(a * 255) : '');

export function parseHex(text) {
  const m = /^#?([\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i.exec(text.trim());
  if (!m) return null;
  const s = m[1].length < 6 ? [...m[1]].map((c) => c + c).join('') : m[1];
  const n = s.match(/../g).map((p) => parseInt(p, 16));
  return { rgb: n.slice(0, 3), a: n.length > 3 ? n[3] / 255 : 1 };
}

const num = (n, d) => String(+n.toFixed(d));

/** 四種格式都從同一個 8 位元色值算出，彼此不會對不上。 */
export function formats(rgbIn, a = 1) {
  const rgb = rgbIn.map(Math.round);
  const end = a < 1 ? ` / ${num(a * 100, 0)}%)` : ')';
  const [h, s, l] = rgbToHsl(rgb);
  const [L, C, H] = rgbToOklch(rgb);
  const gray = C < 0.0005;
  return {
    HEX: toHex(rgb, a),
    RGB: `rgb(${rgb.join(' ')}${end}`,
    HSL: `hsl(${num(h, 1)} ${num(s * 100, 1)}% ${num(l * 100, 1)}%${end}`,
    OKLCH: `oklch(${num(L * 100, 2)}% ${gray ? 0 : num(C, 4)} ${gray ? 0 : num(H, 2)}${end}`,
  };
}

const luminance = (rgb) => {
  const [r, g, b] = rgb.map(toLinear);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export function contrast(x, y) {
  const a = luminance(x), b = luminance(y);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}
export const over = (rgb, a, back) => rgb.map((c, i) => Math.round(c * a + back[i] * (1 - a)));
export const inkOn = (rgb) => (contrast(rgb, [0, 0, 0]) >= contrast(rgb, [255, 255, 255]) ? '#000' : '#fff');

export const STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];
const STEP_L = [0.975, 0.945, 0.89, 0.82, 0.73, 0.64, 0.55, 0.47, 0.39, 0.31, 0.23];

/** 最接近的一階直接放入原色，其餘依 OKLCH 明度展開。 */
export function scale(rgb) {
  const [L, C, h] = rgbToOklch(rgb);
  let base = 0;
  STEP_L.forEach((l, i) => { if (Math.abs(l - L) < Math.abs(STEP_L[base] - L)) base = i; });
  return STEPS.map((step, i) => {
    if (i === base) return { step, rgb: rgb.map(Math.round), base: true };
    const l = STEP_L[i];
    const fade = l > L ? Math.min(1, (1 - l) / (1 - L)) ** 0.7 : Math.min(1, l / L) ** 0.7;
    return { step, rgb: oklchToRgb([l, C * fade, h]).map(Math.round), base: false };
  });
}

export const HARMONIES = [
  ['互補', [0, 180]],
  ['類似', [-30, 0, 30]],
  ['分裂互補', [0, 150, 210]],
  ['三等分', [0, 120, 240]],
  ['四等分', [0, 90, 180, 270]],
];
export function harmony(rgb, turns) {
  const [L, C, h] = rgbToOklch(rgb);
  return turns.map((t) => (t ? oklchToRgb([L, C, mod(h + t)]) : rgb).map(Math.round));
}
