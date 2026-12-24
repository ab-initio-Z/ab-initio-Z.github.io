// 把板塊畫出來：球面、平面圖、邊界、箭頭。計算在 model.js。
// 球面和平面圖共用同一張顏色表，邊界和箭頭也共用同一批形狀，兩邊看到的才會一樣。
import * as THREE from "three";
import { FACES, faceAt, faces, geometry, hasSea, heights, points, shape, surfaceAt } from "../planet/terrain.js";
import { look } from "../planet/look.js";
import { oklchToRgb, parseHex, rgbToOklch } from "../planet/color.js";
import * as model from "./model.js";

const V = () => new THREE.Vector3();
const { clamp } = THREE.MathUtils;

// ---------- 顏色表 ----------

// 每個小三角形六格：前三格是靠近三個角時的顏色，後三格是中間區域離哪個角最近時的顏色。
// 這樣邊界會從三角形中間切過去，不會是一顆一顆的鋸齒。
const WIDE = 256, ROWS = Math.ceil(FACES * 6 / WIDE);
const table = new Uint32Array(WIDE * ROWS);
const texture = new THREE.DataTexture(new Uint8Array(table.buffer), WIDE, ROWS);
const pack = (r, g, b) => (255 << 24 | b << 16 | g << 8 | r) >>> 0;

// 海洋地殼用同一個色相，但是暗很多
export function shadesOf(hex) {
  const { rgb } = parseHex(hex), [L, C, h] = rgbToOklch(rgb);
  return { land: rgb, sea: oklchToRgb([L * 0.46, C * 0.75, h]).map(Math.round) };
}

export function paintPlates() {
  const { plate, crust } = model.now;
  const tone = model.plates.flatMap((p) => { const { land, sea } = shadesOf(p.color); return [pack(...sea), pack(...land)]; });
  for (let f = 0, q = 0; f < FACES; f++, q += 6) {
    const [i, j, k] = faces[f], a = tone[plate[i] * 2 + crust[i]], b = tone[plate[j] * 2 + crust[j]], c = tone[plate[k] * 2 + crust[k]];
    table[q] = a; table[q + 1] = b; table[q + 2] = c;
    if (a !== b && b !== c && a !== c) { table[q + 3] = a; table[q + 4] = b; table[q + 5] = c; }
    else table[q + 3] = table[q + 4] = table[q + 5] = a === b || a === c ? a : b;
  }
  texture.needsUpdate = true;
}

// 平面圖上的地形：地面顏色加上從左上方來的光，海越深越暗
const gamma = Uint8Array.from({ length: 1025 }, (_, n) => { const c = n / 1024; return 255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055); });
export function paintTerrain() {
  const color = geometry.attributes.color.array, normal = geometry.attributes.normal.array;
  const { rgb } = parseHex(look.seaColor), m = V(), n = V();
  for (let f = 0, q = 0; f < FACES; f++, q += 6) {
    const [i, j, k] = faces[f], h = (heights[i] + heights[j] + heights[k]) / 3;
    m.copy(points[i]).add(points[j]).add(points[k]).normalize();
    n.fromArray(normal, f * 9);
    const { east, north } = model.compass(m), slope = n.dot(north) - n.dot(east);
    let out;
    if (hasSea() && h < shape.sea) {
      const light = (1.05 - 0.75 * clamp((shape.sea - h) / 0.26, 0, 1)) * (1 + 0.25 * slope);
      out = rgb.map((c) => clamp(c * light, 0, 255));
    } else out = [0, 1, 2].map((c) => clamp(gamma[Math.round(clamp(color[f * 9 + c], 0, 1) * 1024)] * (1 + 0.5 * slope), 0, 255));
    table.fill(pack(...out), q, q + 6);
  }
}

// ---------- 球面 ----------

const at = new Float32Array(FACES * 9);
faces.forEach((face, f) => face.forEach((k, n) => points[k].toArray(at, f * 9 + n * 3)));
export const globe = new THREE.Mesh(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(at, 3)), new THREE.ShaderMaterial({
  uniforms: { uTable: { value: texture } },
  vertexShader: `flat varying int vFace; varying vec3 vPart; varying vec3 vNormalAt;
    void main() {
      vFace = gl_VertexID / 3;
      int corner = gl_VertexID % 3;
      vPart = vec3(corner == 0, corner == 1, corner == 2);
      vNormalAt = normalize(normalMatrix * position);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: `flat varying int vFace; varying vec3 vPart; varying vec3 vNormalAt; uniform sampler2D uTable;
    void main() {
      int near = vPart.x >= vPart.y && vPart.x >= vPart.z ? 0 : vPart.y >= vPart.z ? 1 : 2;
      int cell = vFace * 6 + near + (vPart[near] > 0.5 ? 0 : 3);
      vec3 color = texelFetch(uTable, ivec2(cell % ${WIDE}, cell / ${WIDE}), 0).rgb;
      gl_FragColor = vec4(color * (0.72 + 0.32 * clamp(dot(normalize(vNormalAt), normalize(vec3(-0.35, 0.5, 0.8))), 0.0, 1.0)), 1.0);
    }`,
}));
globe.frustumCulled = false;

// ---------- 邊界和箭頭 ----------

export const TONES = { close: "#ff8a7a", open: "#6fd4ff", slide: "#ffe27a", still: "#c3cbe6", arrow: "#ffffff", chosen: "#ffd48a", dark: "#14182c" };
const LIMIT = 30000;
let marks = []; // { pts, tone, layer, on }，pts 是凸多邊形的角（球面上的方向）；on 是用哪幾個位置的地面決定高度

const edgeSide = V(), edgeAlong = V();
// 沿著 p 到 q 的一條帶子。from、to 是離中線多遠
function ribbon(p, q, side, from, to, tone, layer, longer = 0.004, on = [p, q]) {
  edgeAlong.subVectors(q, p).normalize();
  const spot = (end, sign, off) => end.clone().addScaledVector(edgeAlong, sign * longer).addScaledVector(side, off).normalize();
  const a = spot(p, -1, from), b = spot(p, -1, to), c = spot(q, 1, from), d = spot(q, 1, to);
  marks.push({ pts: [a, b, d, c], tone, layer, on });
}

export function buildMarks(chosen) {
  marks = [];
  const teeth = [];
  for (const e of model.edges) {
    const { p, q, mid, way, kind } = e, side = edgeSide.copy(e.raw).normalize();
    const w = kind === "still" ? 0.005 : 0.009;
    ribbon(p, q, side, -w - 0.007, w + 0.007, "dark", 0);
    if (kind === "slide") ribbon(p.clone().lerp(q, 0.22), p.clone().lerp(q, 0.78), side, -w, w, kind, 1, 0); // 虛線
    else if (kind === "open") { ribbon(p, q, side, -w - 0.003, -0.004, kind, 1); ribbon(p, q, side, 0.004, w + 0.003, kind, 1); } // 雙線
    else ribbon(p, q, side, -w, w, kind, 1);
    if (kind === "close" && teeth.every((t) => t.distanceToSquared(mid) > 0.0125)) { // 三角形指向壓在上面的那一塊；互撞時兩邊都有
      const along = V().crossVectors(mid, way);
      for (const sign of e.over < 0 ? [1, -1] : [e.over === e.b ? 1 : -1]) {
        const tooth = (big, tone, layer) => marks.push({
          pts: [mid.clone().addScaledVector(along, 0.024 * big), mid.clone().addScaledVector(along, -0.024 * big), mid.clone().addScaledVector(way, sign * 0.052 * big)],
          tone, layer, on: [mid],
        });
        tooth(1.35, "dark", 0);
        tooth(1, kind, 1);
      }
      teeth.push(mid);
    }
  }
  model.centers().forEach(({ at: from }, n) => {
    if (!from) return;
    const tone = n === chosen ? "chosen" : "arrow", v = model.motionAt(n, from), speed = v.length();
    const spot = (r, angle, east, north) => from.clone().addScaledVector(east, r * Math.sin(angle)).addScaledVector(north, r * Math.cos(angle)).normalize();
    const { east, north } = model.compass(from), { path, side } = arrow(n, from, speed); // 整支箭頭一樣高
    for (const [r, t, layer] of [[0.031, "dark", 2], [0.022, tone, 3]])
      marks.push({ pts: Array.from({ length: 12 }, (_, i) => spot(r, i * Math.PI / 6, east, north)), tone: t, layer, on: path });
    if (speed < 0.1) return;
    const tip = path.at(-1), before = path.at(-2), on = V().subVectors(tip, before).normalize();
    for (const [w, big, t, layer] of [[0.018, 1.4, "dark", 2], [0.01, 1, tone, 3]]) {
      for (let i = 1; i < path.length; i++) ribbon(path[i - 1], path[i], side(path[i]), -w, w, t, layer, 0.001, path);
      const s = side(tip);
      const back = tip.clone().addScaledVector(on, -0.024 * (big - 1));
      marks.push({ pts: [back.clone().addScaledVector(s, 0.04 * big), back.clone().addScaledVector(s, -0.04 * big), tip.clone().addScaledVector(on, 0.065 * big)], tone: t, layer, on: path });
    }
  });
}
// 箭頭沿著板塊真正會走的弧線，越快越長
function arrow(n, from, speed) {
  if (speed < 0.1) return { path: [from] };
  const axis = model.plates[n].spin.clone().normalize(), long = 0.05 + 0.026 * speed;
  return {
    path: Array.from({ length: 7 }, (_, i) => from.clone().applyAxisAngle(axis, long * i / 6)),
    side: (d) => V().crossVectors(d, V().crossVectors(axis, d)).normalize(),
  };
}
export const arrowTip = (n, from) => {
  const speed = model.motionAt(n, from).length();
  return speed < 0.1 ? null : from.clone().applyAxisAngle(model.plates[n].spin.clone().normalize(), 0.11 + 0.026 * speed);
};

export const lines = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, toneMapped: false, fog: false }));
lines.geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(LIMIT * 9), 3)).setAttribute("color", new THREE.BufferAttribute(new Float32Array(LIMIT * 9), 3));
lines.material.onBeforeCompile = (shader) => { // 往鏡頭方向拉近一點，線才不會陷進起伏的山裡
  shader.vertexShader = shader.vertexShader.replace("#include <begin_vertex>", "vec3 transformed = position + normalize(cameraPosition - position) * 0.6;");
};
lines.frustumCulled = false;
lines.renderOrder = 4;
export function placeMarks(flatGround) {
  const p = lines.geometry.attributes.position, c = lines.geometry.attributes.color, R = shape.radius, d = V();
  const tones = Object.fromEntries(Object.entries(TONES).map(([k, hex]) => [k, new THREE.Color(hex)]));
  let count = 0;
  const high = new Map();
  const highAt = (from) => { if (!high.has(from)) high.set(from, surfaceAt(d.copy(from).normalize()) + R * 0.006); return high.get(from); };
  for (const m of marks) {
    const t = tones[m.tone];
    // 每一小段維持水平，不跟著山坡立起來，不然深色的底會糊成一大片
    const up = (flatGround ? R : Math.max(...m.on.map(highAt))) + R * (0.003 + 0.002 * m.layer);
    for (let i = 2; i < m.pts.length && count < LIMIT; i++, count++) [m.pts[0], m.pts[i - 1], m.pts[i]].forEach((corner, n) => {
      d.copy(corner).setLength(up).toArray(p.array, count * 9 + n * 3);
      t.toArray(c.array, count * 9 + n * 3);
    });
  }
  for (const a of [p, c]) { a.clearUpdateRanges(); a.addUpdateRange(0, count * 9); a.needsUpdate = true; }
  lines.geometry.setDrawRange(0, count * 3);
}

// ---------- 平面圖 ----------

const W = 1200, H = 600;
const picture = document.createElement("canvas");
picture.width = W; picture.height = H;
let cells = null, image, pixels;
function prepare() { // 每個像素落在顏色表的哪一格，只算一次
  cells = new Uint32Array(W * H);
  const d = V(), e = V(), m = new THREE.Matrix3(), ready = new Map();
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
    toDirection((x + 0.5) / W, (y + 0.5) / H, 0, d);
    const { face } = faceAt(d);
    if (!ready.has(face)) {
      const [a, b, c] = faces[face].map((k) => points[k]);
      ready.set(face, m.set(a.x, b.x, c.x, a.y, b.y, c.y, a.z, b.z, c.z).invert().elements.slice());
    }
    const q = ready.get(face);
    e.set(q[0] * d.x + q[3] * d.y + q[6] * d.z, q[1] * d.x + q[4] * d.y + q[7] * d.z, q[2] * d.x + q[5] * d.y + q[8] * d.z);
    const near = e.x >= e.y && e.x >= e.z ? 0 : e.y >= e.z ? 1 : 2;
    cells[i] = face * 6 + near + (e.getComponent(near) > 0.5 * (e.x + e.y + e.z) ? 0 : 3);
  }
  image = picture.getContext("2d").createImageData(W, H);
  pixels = new Uint32Array(image.data.buffer);
}
export function drawPicture() {
  if (!cells) prepare();
  for (let i = 0; i < cells.length; i++) pixels[i] = table[cells[i]];
  picture.getContext("2d").putImageData(image, 0, 0);
}

// 平面圖上的比例位置（0 到 1）和球面方向互換。turn 是畫面中央的經度
export function toDirection(u, v, turn, out = V()) {
  const lon = (u - 0.5) * 2 * Math.PI + turn, lat = (0.5 - v) * Math.PI, w = Math.cos(lat);
  return out.set(w * Math.sin(lon), Math.sin(lat), w * Math.cos(lon));
}
export function toMap(d, turn) {
  const u = (Math.atan2(d.x, d.z) - turn) / (2 * Math.PI) + 0.5;
  return [u - Math.floor(u), 0.5 - Math.asin(clamp(d.y / d.length(), -1, 1)) / Math.PI];
}

// box：平面圖在畫布上的位置
export function drawMap(ctx, box, turn, withMarks) {
  const { x, y, w, h } = box, shift = ((turn / (2 * Math.PI)) % 1 + 1) % 1 * w;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  for (const n of [0, 1]) ctx.drawImage(picture, x - shift + n * w, y, w, h);
  if (withMarks) {
    for (const m of [...marks].sort((a, b) => a.layer - b.layer)) { // 一塊一塊填，比塞進同一條路徑快很多
      const spots = m.pts.map((d) => toMap(d, turn)), us = spots.map((s) => s[0]);
      const split = Math.max(...us) - Math.min(...us) > 0.5; // 跨過左右邊緣的，兩邊各畫一次
      if (split) for (const s of spots) if (s[0] < 0.5) s[0]++;
      ctx.fillStyle = TONES[m.tone];
      for (const back of split ? [0, 1] : [0]) {
        ctx.beginPath();
        for (const [u, v] of spots) ctx.lineTo(x + (u - back) * w, y + v * h);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}
// 筆刷的圈、切開的線
export function drawWires(ctx, { x, y, w, h }, turn, wires) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  for (const { dirs, closed } of wires) {
    ctx.beginPath();
    let last = null;
    for (const d of closed ? [...dirs, dirs[0]] : dirs) {
      const [u, v] = toMap(d, turn);
      ctx[last !== null && Math.abs(u - last) < 0.5 ? "lineTo" : "moveTo"](x + u * w, y + v * h);
      last = u;
    }
    for (const [size, tone] of [[5, TONES.dark], [2.5, "#ffffff"]]) { ctx.lineWidth = size * devicePixelRatio; ctx.strokeStyle = tone; ctx.stroke(); }
  }
  ctx.restore();
}
