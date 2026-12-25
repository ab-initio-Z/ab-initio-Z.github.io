import * as THREE from "three";
import { Build, TAU, randomFrom } from "../../drift/models/kit.js";
import { KIND } from "../../drift/models/surface.js";
import { AMBER, done } from "./common.js";

const { clamp, lerp, smoothstep } = THREE.MathUtils;

const WHITE = 0xffffff, WHITE_LOW = 0xe2e5ea, DARK = 0x2a313c, DARK_LIGHT = 0x4b5563, CORE = 0x15171b; // 白色外殼、黑灰色邊框、縫隙深處
const DUST = new THREE.Color(0x8f7f69), DUST_LIGHT = new THREE.Color(0xb5a68c);
const GEM = [0x0b5f96, 0x1c9bd0, 0x62d2ee]; // 能量石：暗面、本色、亮面

// 側面的輪廓 [半徑, 高度]，由下往上，單位公尺
const BODY = [[0.40, 0.075], [0.425, 0.085], [0.47, 0.135], [0.487, 0.158], [0.5, 0.19], [0.508, 0.24], [0.512, 0.3], [0.51, 0.36], [0.503, 0.41], [0.492, 0.45]];
const LID = [[0.49, 0.555], [0.497, 0.59], [0.493, 0.63], [0.48, 0.66], [0.452, 0.692], [0.425, 0.715], [0.395, 0.733], [0.35, 0.752], [0.3, 0.77], [0.25, 0.786], [0.2, 0.8], [0.15, 0.811]];
const RIM = 0.5, HINGE = -0.575; // 蓋子和箱身的交界高度、後面轉軸的位置

// 平滑的雜訊，0 到 1，灰塵才會一塊一塊的
function patch(x, y, z, seed) {
  const at = (i, j, k) => { const n = Math.sin(i * 127.1 + j * 311.7 + k * 74.7 + seed * 17.3) * 43758.5453; return n - Math.floor(n); };
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), s = (v) => v * v * (3 - 2 * v), u = s(x - i), v = s(y - j), w = s(z - k);
  const row = (b, c) => lerp(at(i, b, c), at(i + 1, b, c), u);
  return lerp(lerp(row(j, k), row(j + 1, k), v), lerp(row(j, k + 1), row(j + 1, k + 1), v), w);
}

// 把輪廓繞著中軸轉成曲面，正面 +z 是 0 度。輪廓往上走時面朝外，折回來往下走就面朝裡
function turned(line, sides, from = 0, to = TAU, bend = null) {
  const whole = to - from >= TAU - 1e-6, wide = whole ? sides : sides + 1, points = [], faces = [];
  for (let j = 0; j < line.length; j++) for (let i = 0; i < wide; i++) {
    let r = line[j][0], y = line[j][1], a = from + (to - from) * i / sides;
    if (bend) [r, y, a] = bend(i, j);
    points.push(Math.sin(a) * r, y, Math.cos(a) * r);
  }
  for (let j = 0; j < line.length - 1; j++) for (let i = 0; i < sides; i++) {
    const a = j * wide + i, b = j * wide + (i + 1) % wide;
    faces.push(a, b, b + wide, a, b + wide, a + wide);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  g.setIndex(faces);
  g.computeVertexNormals();
  return g;
}

// 往法線的反方向縮一點
function inward(line, deep) {
  return line.map(([r, y], j) => {
    const a = line[Math.max(j - 1, 0)], b = line[Math.min(j + 1, line.length - 1)], dr = b[0] - a[0], dy = b[1] - a[1], n = Math.hypot(dr, dy);
    return [r - dy / n * deep, y + dr / n * deep];
  });
}

// 三塊外殼中的一塊：左右兩邊往內收成圓角，和隔壁那塊之間留一道細縫
const ACROSS = 28, SEAM = [[0.0035, 0.02], [0.0048, 0.003], [0.0085, 0]]; // [離縫中間多遠, 往內多深]
function shell(line, from, to, puff) {
  const deep = SEAM.map(([, d]) => inward(line, d - puff)), flat = deep[2], last = ACROSS;
  return turned(line, ACROSS, from, to, (i, j) => {
    const edge = Math.min(i, last - i), [r, y] = edge < 3 ? deep[edge][j] : flat[j];
    if (edge < 3) return [r, y, i < 3 ? from + SEAM[edge][0] / r : to - SEAM[edge][0] / r];
    const a = from + SEAM[2][0] / r, b = to - SEAM[2][0] / r;
    return [r, y, a + (b - a) * (i - 2) / (last - 4)];
  });
}

// 基礎資源箱子：圓形的白色箱子，被丟在這裡很久，積滿灰塵
// open(k) 掀開蓋子，k 從 0 到 1，裡面會透出光
export function chest(random = randomFrom(1)) {
  const body = new Build(), lid = new Build(), light = new Build(), gem = new Build(), seed = random() * 50;
  const seams = [TAU / 6, TAU / 2, TAU * 5 / 6]; // 正面剛好是一整塊
  const tint = new THREE.Color(), dust = new THREE.Color();

  // 灰塵直接畫在頂點上：朝上的面最厚，縫隙、邊框旁和靠近地面的地方也會積
  const dusty = (build, much = 1) => {
    const { position: p, normal: n, color: c } = build.solid.at(-1).attributes;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = Math.hypot(x, z), up = n.getY(i);
      const big = patch(x * 5, y * 5, z * 5, seed), small = patch(x * 15, y * 15, z * 15, seed + 9), spots = big * 0.65 + small * 0.35;
      const turn = Math.atan2(x, z), gap = Math.min(...seams.map((s) => Math.abs(Math.atan2(Math.sin(turn - s), Math.cos(turn - s))))) * r;
      const top = smoothstep(up, 0.15, 0.85) * (0.24 + 0.76 * smoothstep(spots, 0.42, 0.55));
      const low = smoothstep(0.24 - y + spots * 0.2, 0.08, 0.24) * 0.85;
      const crack = (1 - smoothstep(gap, 0.02, 0.085)) * smoothstep(spots, 0.38, 0.6) * 0.6;
      const ledge = y > RIM ? (1 - smoothstep(y - 0.56, 0, 0.07)) * 0.5 * spots : 0; // 蓋子和邊框的夾角
      const film = 0.1 + 0.42 * smoothstep(spots, 0.44, 0.58); // 直立的面也有一塊一塊的
      const k = clamp(Math.max(top, low, crack, ledge, film) * much, 0, 0.92);
      dust.lerpColors(DUST, DUST_LIGHT, small);
      tint.fromBufferAttribute(c, i).lerp(dust, k).toArray(c.array, i * 3);
    }
  };
  // 縫隙的內側塗深，遠看也看得出是一條線
  const lined = (build) => {
    const c = build.solid.at(-1).attributes.color, p = build.solid.at(-1).attributes.position;
    for (let i = 0; i < p.count; i++) {
      const turn = Math.atan2(p.getX(i), p.getZ(i)), gap = Math.min(...seams.map((s) => Math.abs(Math.atan2(Math.sin(turn - s), Math.cos(turn - s))))) * Math.hypot(p.getX(i), p.getZ(i));
      if (gap < 0.0052) tint.set(CORE).toArray(c.array, i * 3);
    }
  };
  const add = (build, geometry, color, top = color, options = {}, much = 1) => { build.add(geometry, color, { top, kind: KIND.plain, smooth: true, ...options }); dusty(build, much); };
  const block = (build, size, at, turn, much) => add(build, new THREE.BoxGeometry(...size), DARK, DARK_LIGHT, { at, turn, smooth: false }, much);

  // 縫隙底下的深色內殼，和拼在外面的三塊白色外殼
  for (const [build, line] of [[body, BODY], [lid, LID]]) {
    build.add(turned(inward(line, 0.017), 48), CORE, { smooth: true, kind: KIND.plain });
    for (const from of seams) {
      add(build, shell(line, from, from + TAU / 3, (random() - 0.5) * 0.006), WHITE_LOW, WHITE);
      lined(build);
    }
  }
  // 黑灰色邊框：箱身和蓋子各一圈，中間留一條開口的縫；內側折下去就是箱子的內壁
  add(body, turned([[0.485, 0.432], [0.53, 0.436], [0.545, 0.448], [0.545, 0.484], [0.535, 0.495], [0.47, 0.495], [0.455, 0.485], [0.445, 0.36]], 48), DARK, DARK_LIGHT, {}, 0.22);
  add(lid, turned([[0.44, 0.52], [0.455, 0.505], [0.535, 0.505], [0.545, 0.516], [0.545, 0.556], [0.53, 0.57], [0.48, 0.574]], 48), DARK, DARK_LIGHT, {}, 0.26);
  lid.add(turned([[0.0001, 0.775], [0.25, 0.76], [0.38, 0.69], [0.44, 0.6], [0.445, 0.515]], 32), CORE, { top: DARK, smooth: true, kind: KIND.plain });
  // 底座和三隻腳，腳踩在縫的正下方
  add(body, turned([[0.0001, 0.035], [0.36, 0.035], [0.405, 0.045], [0.42, 0.065], [0.41, 0.09]], 40), DARK, DARK_LIGHT);
  for (const a of seams) add(body, new THREE.CylinderGeometry(0.062, 0.072, 0.07, 12), DARK, DARK_LIGHT, { at: [Math.sin(a) * 0.34, 0.035, Math.cos(a) * 0.34], smooth: false });
  // 前面的扣環：從蓋子扣到箱身，看得出從這裡打開
  block(body, [0.2, 0.06, 0.045], [0, 0.462, 0.55], [0, 0, 0], 0.22);
  block(lid, [0.15, 0.125, 0.04], [0, 0.505, 0.582], [-0.04, 0, 0], 0.22);
  block(lid, [0.09, 0.025, 0.035], [0, 0.47, 0.607], [0.25, 0, 0], 0.22);
  // 堆在角落的積灰：靠著邊框和能量石底座，一段一段的，兩頭變薄
  const drift = (build, radius, base, wide, high, from, long) => {
    const sides = 14, seedAt = random() * 9;
    const g = turned([[0, 0], [0, 0], [0, 0], [0, 0]], sides, from, from + long, (i, j) => {
      const k = Math.sin(Math.PI * i / sides) ** 0.7 * (0.7 + 0.6 * patch(i * 0.5, 0, 0, seedAt)), [out, up] = [[1, 0], [0.6, 0.55], [0.2, 0.95], [-0.15, 1]][j];
      return [radius + out * wide * k, base(radius + out * wide * k) + up * high * k, from + long * i / sides];
    });
    build.add(g, 0x8f7f69, { top: 0xb5a68c, kind: KIND.plain, smooth: true });
  };
  const slope = (r) => { const i = Math.max(1, LID.findIndex(([x], n) => n > 1 && x <= r)), [r0, y0] = LID[i - 1], [r1, y1] = LID[i]; return lerp(y0, y1, clamp((r - r0) / (r1 - r0), 0, 1)) - 0.004; }; // 蓋子在這個半徑多高
  for (const [from, long] of [[0.35, 1.5], [2.5, 1.1], [4.5, 1.3]]) {
    const at = from + (random() - 0.5) * 0.5;
    drift(lid, 0.497, () => 0.566, 0.035, 0.034, at, long);
    drift(lid, 0.172, slope, 0.055, 0.02, at + 0.5, long * 1.1);
  }
  // 後面的轉軸
  for (const s of [-1, 1]) block(body, [0.07, 0.075, 0.06], [s * 0.12, 0.48, HINGE + 0.02], [0, 0, 0], 0.3);
  add(lid, new THREE.CylinderGeometry(0.028, 0.028, 0.16, 10).rotateZ(Math.PI / 2), DARK, DARK_LIGHT, { at: [0, RIM, HINGE] }, 0.3);
  block(lid, [0.15, 0.05, 0.06], [0, 0.53, HINGE + 0.03], [0, 0, 0], 0.3);

  // 蓋子頂上的底座，能量石嵌在裡面，三根爪子扣住
  add(lid, turned([[0.172, 0.812], [0.176, 0.838], [0.162, 0.852], [0.125, 0.852], [0.108, 0.83]], 30), DARK, DARK_LIGHT, {}, 0.26);
  for (const a of seams) block(lid, [0.045, 0.03, 0.065], [Math.sin(a) * 0.118, 0.862, Math.cos(a) * 0.118], [0.25, a, 0], 0.2);
  const stone = turned([[0.112, 0.832], [0.108, 0.862], [0.066, 0.902], [0.0001, 0.906]], 8);
  gem.add(stone, GEM[1], { glow: true });
  { // 每個切面一個顏色，發光也看得出形狀
    const { normal: n, color: c } = gem.glow[0].attributes;
    for (let i = 0; i < n.count; i++) {
      const k = clamp(n.getY(i) * 0.45 - n.getX(i) * 0.4 + n.getZ(i) * 0.3, 0, 1);
      tint.set(GEM[k < 0.4 ? 0 : 1]).lerp(dust.set(GEM[k < 0.4 ? 1 : 2]), k < 0.4 ? k / 0.4 : (k - 0.4) / 0.6).toArray(c.array, i * 3);
    }
  }
  light.add(turned([[0.45, 0.4], [0.3, 0.4], [0.0001, 0.401]], 32), 0x9a3f08, { top: AMBER, glow: true });
  { const { position: p, color: c } = light.glow[0].attributes; for (let i = 0; i < p.count; i++) tint.set(0x9a3f08).lerp(dust.set(AMBER), 1 - Math.hypot(p.getX(i), p.getZ(i)) / 0.45).toArray(c.array, i * 3); } // 中間亮、邊緣暗

  const group = new THREE.Group(), top = new THREE.Group(), cover = done(lid), jewel = done(gem), inside = done(light);
  top.position.set(0, RIM, HINGE);
  for (const part of [cover, jewel]) part.position.set(0, -RIM, -HINGE);
  top.add(cover, jewel);
  inside.visible = false;
  group.add(done(body), top, inside);
  return {
    group,
    open(k) {
      top.rotation.x = -clamp(k, 0, 1) * 1.85;
      inside.visible = k > 0.02;
    },
    update() {},
  };
}
