// 量 3D 場景：從玩家會站的位置各畫一次，同時記下每一點離鏡頭多遠，再看哪裡走得到。
// 頁面要準備 globalThis.checkScene，寫法見 README.md 的「場景檢測」。
import * as THREE from "three";
import { LIMITS } from "./rules.js";
import { NONE, OTHER, SUBJECT, judge, outline, palette, quiet, shrink, skyline, thumbnail } from "./picture.js";

const W = 128, H = 80; // 1280 x 800 的十分之一
const EYE = 1.6;       // 玩家眼睛的高度（公尺）
const { degToRad, lerp } = THREE.MathUtils;
const UP = new THREE.Vector3(0, 1, 0);
const percent = (n) => `${Math.round(n * 100)}%`;

// ---------- 每一點離鏡頭多遠 ----------

const target = new THREE.WebGLRenderTarget(W, H, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
const GAUGE = new THREE.ShaderMaterial({ // rg 是距離，b 是有多陡，a 是在 uFloor 之上（1）或之下（0.5）
  side: THREE.DoubleSide,
  uniforms: { uOut: { value: false }, uFloor: { value: 0 } },
  vertexShader: `varying vec3 vAt;
    void main() {
      vec4 at = vec4(position, 1.0);
      #ifdef USE_INSTANCING
        at = instanceMatrix * at;
      #endif
      at = modelMatrix * at;
      vAt = at.xyz;
      gl_Position = projectionMatrix * viewMatrix * at;
    }`,
  fragmentShader: `varying vec3 vAt; uniform bool uOut; uniform float uFloor;
    void main() {
      vec3 up = uOut ? normalize(vAt) : vec3(0.0, 1.0, 0.0);
      float far = log2(1.0 + distance(vAt, cameraPosition)) / 14.0 * 255.0;
      float steep = 1.0 - abs(dot(normalize(cross(dFdx(vAt), dFdy(vAt))), up));
      gl_FragColor = vec4(floor(far) / 255.0, fract(far), steep, (uOut ? length(vAt) : vAt.y) < uFloor ? 0.5 : 1.0);
    }`,
});

function gauge({ renderer, scene, skip }, camera, { out = false, floor }) {
  const hidden = [], { background, overrideMaterial } = scene, { autoUpdate } = renderer.shadowMap;
  const clear = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha();
  scene.traverse((o) => {
    const light = o.material?.blending === THREE.AdditiveBlending; // 光柱、光暈這類透明的光，不會擋住後面的東西
    if (o.visible && (o.isPoints || o.isLine || o.isSprite || light || skip.includes(o))) { o.visible = false; hidden.push(o); }
  });
  GAUGE.uniforms.uOut.value = out;
  GAUGE.uniforms.uFloor.value = floor;
  scene.background = null;
  scene.overrideMaterial = GAUGE;
  renderer.shadowMap.autoUpdate = false;
  renderer.setClearColor(0, 0);
  renderer.setRenderTarget(target);
  renderer.render(scene, camera);
  const raw = new Uint8Array(W * H * 4);
  renderer.readRenderTargetPixels(target, 0, 0, W, H, raw);
  renderer.setRenderTarget(null);
  renderer.setClearColor(clear, alpha);
  renderer.shadowMap.autoUpdate = autoUpdate;
  Object.assign(scene, { background, overrideMaterial });
  for (const o of hidden) o.visible = true;

  const far = new Float32Array(W * H).fill(Infinity), steep = new Float32Array(W * H), low = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const from = ((H - 1 - y) * W + x) * 4, k = y * W + x; // 讀回來的圖是上下顛倒的
    if (!raw[from + 3]) continue;
    far[k] = 2 ** ((raw[from] + raw[from + 1] / 255) / 255 * 14) - 1;
    steep[k] = raw[from + 2] / 255;
    low[k] = raw[from + 3] < 200 ? 1 : 0;
  }
  return { far, steep, low };
}

// ---------- 從一個位置看 ----------

const spotOf = (camera, point) => {
  const v = point.clone().project(camera);
  return { x: (v.x + 1) / 2 * W, y: (1 - v.y) / 2 * H, inside: Math.abs(v.x) < 1 && Math.abs(v.y) < 1 && v.z < 1 };
};

function shoot(page, site, { name, eye, look, up = UP }) {
  const camera = page.camera.clone();
  Object.assign(camera, { fov: 50, aspect: W / H, near: Math.min(camera.near, 0.2) });
  camera.up.copy(up);
  camera.position.copy(eye);
  camera.lookAt(look);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  page.draw(camera);
  const picture = shrink(page.renderer.domElement, W, H), { far, steep, low } = gauge(page, camera, site);
  const middle = eye.distanceTo(site.center);
  const mask = Uint8Array.from(far, (d, k) => (d > middle + site.radius ? NONE : low[k] || d < middle - site.radius ? OTHER : SUBJECT));
  // 某一點有沒有被擋住：量到的距離和它應該有的距離差不多，就是看得到
  const sees = (point) => {
    const { x, y, inside } = spotOf(camera, point), want = eye.distanceTo(point) * 0.97 - 0.4;
    if (!inside) return false;
    for (const dx of [-1, 0, 1]) for (const dy of [-1, 0, 1]) {
      const i = Math.floor(x) + dx, j = Math.floor(y) + dy;
      if (i >= 0 && j >= 0 && i < W && j < H && far[j * W + i] >= want) return true;
    }
    return false;
  };
  // 天際線：每一欄最上面那一點，換算成真正的高度，遠處的平地才不會被當成高的東西
  const tall = [], ray = new THREE.Vector3(), lens = 2 * Math.tan(degToRad(camera.fov / 2));
  for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) {
    const k = y * W + x;
    if (mask[k] !== SUBJECT) continue;
    ray.set((x + 0.5) / W * 2 - 1, 1 - (y + 0.5) / H * 2, 0.5).unproject(camera).sub(eye).normalize().multiplyScalar(far[k]).add(eye);
    tall.push(((site.out ? ray.length() : ray.y) - site.base) / (far[k] * lens));
    break;
  }
  const top = site.tips.find(sees); // 最高的地方可能是一片平台，看得到其中一點就算
  return { name, picture, mask, far, steep, low, sees, top, tall, reach: Math.max(eye.distanceTo(site.tip), site.radius * 0.4), canvas: thumbnail(picture, top && spotOf(camera, top)) };
}

// 近、中、遠：以地標的距離當尺。只算立起來的東西，平的地面不算
const layerOf = (d, reach) => (d < reach * 0.25 ? 0 : d < reach * 0.7 ? 1 : 2);
function layers({ far, steep, low, reach }) {
  const part = [0, 0, 0];
  far.forEach((d, k) => { if (d < Infinity && !low[k] && steep[k] > 0.2) part[layerOf(d, reach)] += 1 / far.length; });
  const empty = ["近處", "中間", "遠處"].filter((_, n) => part[n] < LIMITS.layer);
  return { id: "layers", ok: !empty.length, text: `近、中、遠各佔畫面 ${part.map(percent).join("、")}，標準是各 ${percent(LIMITS.layer)}。${empty.length ? `${empty.join("和")}太空。` : ""}` };
}

// 遠處的明暗變化是不是比近處小
function haze({ far, low, reach, picture: { light } }) {
  const sum = [0, 0], count = [0, 0];
  for (let k = 0; k < far.length - W; k++) for (const to of [k + 1, k + W]) {
    if (far[k] === Infinity || far[to] === Infinity || low[k] || low[to] || Math.abs(far[k] - far[to]) > far[k] * 0.3) continue; // 只比同一個東西上的
    const n = layerOf(far[k], reach) === 2 ? 1 : 0;
    sum[n] += Math.abs(light[k] - light[to]);
    count[n]++;
  }
  if (Math.min(...count) < 40) return { id: "haze", ok: null, text: "近處或遠處的東西太少，比不出來。" };
  const ratio = sum[1] / count[1] / (sum[0] / count[0]);
  return { id: "haze", ok: ratio <= LIMITS.haze, text: `遠處的明暗變化是近處的 ${ratio.toFixed(2)} 倍，標準是 ${LIMITS.haze} 倍以內。` };
}

// 接近最高點的位置，最多取 40 個
const crest = (points, high, peak, base) => {
  const near = points.filter((p) => high(p) > peak - Math.max(0.3, (peak - base) * 0.04)), step = Math.ceil(near.length / 40);
  return near.filter((_, n) => n % step === 0);
};

// ---------- 走得到的地形 ----------

// 讀地形的三角形，從最高處往下走，看走不走得到岸邊
function readLand({ mesh, out, base, sea, size, shore, items }) {
  const { position } = mesh.geometry.attributes, count = Math.min(mesh.geometry.drawRange.count, position.count);
  const limit = Math.cos(degToRad(LIMITS.slope)), high = (v) => (out ? v.length() : v.y);
  const [a, b, c, n] = Array.from({ length: 4 }, () => new THREE.Vector3());
  const ids = new Map(), edges = new Map(), tiles = [], tip = new THREE.Vector3(), points = [];
  let peak = -Infinity;
  for (let k = 0; k + 2 < count; k += 3) {
    const corners = [a, b, c].map((v, i) => v.fromBufferAttribute(position, k + i));
    const at = a.clone().add(b).add(c).divideScalar(3);
    n.subVectors(b, a).cross(at.clone().sub(a));
    const area = n.length() * 1.5, lean = n.normalize().dot(out ? at.clone().normalize() : UP);
    if (!area || lean <= 0 || high(at) <= sea) continue; // 底面和水下的不算
    for (const v of corners) {
      points.push(v.clone());
      if (high(v) > peak) { peak = high(v); tip.copy(v); }
    }
    const tile = { at, area, high: high(at), next: [] };
    tiles.push(tile);
    if (!(tile.flat = lean >= limit)) continue;
    const name = corners.map((v) => {
      const key = `${Math.round(v.x * 500)},${Math.round(v.y * 500)},${Math.round(v.z * 500)}`;
      if (!ids.has(key)) ids.set(key, ids.size);
      return ids.get(key);
    });
    for (const [i, j] of [[0, 1], [1, 2], [2, 0]]) { // 共用一條邊的三角形可以互相走過去
      const edge = Math.min(name[i], name[j]) * 2 ** 21 + Math.max(name[i], name[j]), other = edges.get(edge);
      if (other) { other.next.push(tile); tile.next.push(other); } else edges.set(edge, tile);
    }
  }
  if (!tiles.length) return { error: "沒有露出來的地面，先做出地形再測一次。" };

  const near = (at, room) => items.some((i) => i.at.distanceTo(at) < i.radius + room);
  const flat = tiles.filter((t) => t.flat), shores = flat.filter((t) => shore(t.at) && !near(t.at, 0.8));
  const tops = flat.filter((t) => t.high > peak - Math.max(1.5, (peak - base) * 0.1) && t.at.distanceTo(tip) < Math.max(6, size * 0.12));
  const walked = new Set(tops);
  let landing = null;
  const dock = items.find((i) => i.kind === "dock"); // 有碼頭就從碼頭上岸，沒有就選離最高處最近的岸邊
  const closest = (list, to) => list.reduce((x, y) => (!x || y.at.distanceTo(to) < x.at.distanceTo(to) ? y : x), null);
  if (dock) landing = closest(shores, dock.at);
  const onShore = new Set(shores);
  for (const t of walked) { // 一邊走一邊加，走完就是所有走得到的地方
    if (!landing && onShore.has(t)) landing = t;
    for (const to of t.next) walked.add(to);
  }
  const arrived = walked.has(landing);
  landing ??= closest(shores, tip) ?? closest(flat, tip) ?? tiles[0];
  const land = tiles.reduce((s, t) => s + t.area, 0), open = tiles.reduce((s, t) => s + (near(t.at, 2) ? 0 : t.area), 0) / land;
  return { tip, tips: crest(points, high, peak, base), peak, tops: tops.filter((t) => !near(t.at, 0.8)), climbed: tops.length > 0, arrived, landing: landing.at, open, kinds: new Set(items.map((i) => i.kind)).size };
}

function inspectLand(page) {
  const info = page.land(), read = readLand(info), { out, base, floor, size, from } = info;
  if (read.error) return read;
  const { tip, peak, landing } = read, upAt = (v) => (out ? v.clone().normalize() : UP), up = upAt(tip);
  const way = landing.clone().addScaledVector(up, -landing.dot(up));
  if (way.length() < size * 0.03) way.set(0.53, 0, 0.85).addScaledVector(up, -(0.53 * up.x + 0.85 * up.z));
  way.normalize();
  const site = {
    out, base, floor, tip, tips: read.tips, center: new THREE.Vector3().addScaledVector(up, out ? 0 : base), radius: size * (out ? 1.6 : 0.75),
  };
  // 在外面，眼睛離水面 4 公尺，和木筏上的鏡頭差不多高
  const outside = (name, turn) => ({ name, up, look: up.clone().multiplyScalar(out ? size * 0.45 : lerp(base, peak, 0.4)),
    eye: way.clone().applyAxisAngle(up, degToRad(turn)).multiplyScalar(size * (out ? 3.4 : 1.15)).addScaledVector(up, out ? size * 0.5 : base + 4) });
  const around = [["遠看", 0], ["左側", -90], ["右側", 90]].map(([name, turn]) => shoot(page, site, outside(name, turn)));
  const stand = (at) => at.clone().addScaledVector(upAt(at), EYE);
  const ashore = shoot(page, site, { name: "靠岸處", up: upAt(landing), eye: stand(landing), look: tip });

  // 在最高處附近換幾個位置回頭看，有一個看得到就算
  const goal = landing.clone().addScaledVector(upAt(landing), 1), tops = read.tops.sort((x, y) => x.at.distanceTo(landing) - y.at.distanceTo(landing));
  let back = null;
  for (let n = 0; n < tops.length && !back?.sees(goal); n += Math.ceil(tops.length / 8)) back = shoot(page, site, { name: "最高處回望", up: upAt(tops[n].at), eye: stand(tops[n].at), look: goal });

  const tall = `高 ${(peak - base).toFixed(1)} 公尺`;
  return {
    views: [...around, ashore, ...(back ? [back] : [])],
    results: [
      ...shape(around), layers(ashore),
      { id: "variety", ok: read.kinds >= LIMITS.kinds && read.open >= LIMITS.open, text: `擺了 ${read.kinds} 種東西，空地佔 ${percent(read.open)}。標準是 ${LIMITS.kinds} 種以上、空地 ${percent(LIMITS.open)} 以上。` },
      { id: "reach", ok: read.arrived, text: read.arrived ? `從${from}走得到最高處附近（${tall}），坡度都在 ${LIMITS.slope} 度以內。`
        : read.climbed ? `從${from}走不到最高處附近（${tall}），中間的坡超過 ${LIMITS.slope} 度。` : `最高處（${tall}）四周都超過 ${LIMITS.slope} 度，站不上去。` },
      { id: "home", ok: Boolean(back?.sees(goal)), text: !back ? "最高處沒有地方站，看不到出發的地方。" : back.sees(goal) ? "站在最高處，看得到靠岸的地方。" : "站在最高處，靠岸的地方被擋住了。" },
    ],
  };
}

// 四面看都要認得出來的共同項目。第一個是玩家最先看到的方向
function shape(shots) {
  const worst = shots.map((s) => ({ name: s.name, part: outline(s.picture, s.mask) })).reduce((x, y) => (y.part < x.part ? y : x));
  const lost = shots.filter((s) => !s.top).map((s) => s.name);
  return [
    judge.outline(worst.part, `最不清楚的是「${worst.name}」，`), judge.skyline(skyline(shots[0].tall)),
    { id: "sides", ok: !lost.length, text: lost.length ? `從${lost.map((n) => `「${n}」`).join("")}看不到最高點。` : `${shots.length} 個方向都看得到最高點。` },
    judge.palette(palette(shots[0].picture, shots[0].mask)),
  ];
}

// ---------- 圍著一個東西看 ----------

// 每個零件最高的一點，由高到低
function highest(group) {
  const all = [], v = new THREE.Vector3(), m = new THREE.Matrix4();
  group.updateWorldMatrix(true, true);
  group.traverse((o) => {
    if (!o.isMesh) return;
    for (let n = 0; n < (o.isInstancedMesh ? o.count : 1); n++) {
      if (o.isInstancedMesh) { o.getMatrixAt(n, m); m.premultiply(o.matrixWorld); } else m.copy(o.matrixWorld);
      const tip = new THREE.Vector3(0, -Infinity, 0), { position } = o.geometry.attributes;
      for (let i = 0; i < position.count; i++) if (v.fromBufferAttribute(position, i).applyMatrix4(m).y > tip.y) tip.copy(v);
      all.push(tip);
    }
  });
  return all.sort((a, b) => b.y - a.y);
}

function inspectAround(page) {
  const info = page.around();
  if (info.error) return info;
  const { group, base, floor, eye, sides } = info, tops = highest(group), [tip] = tops;
  const { center, radius } = new THREE.Box3().setFromObject(group).getBoundingSphere(new THREE.Sphere());
  const site = { tip, tips: crest(tops, (p) => p.y, tip.y, base), base, floor, center, radius };
  const look = center.clone().setY(lerp(base, tip.y, 0.4));
  const shots = sides.map(([name, x, z]) => shoot(page, site, { name, look, eye: eye(new THREE.Vector3(x, 0, z), site) }));
  const [first] = shots, results = shape(shots);
  if (info.whole) { // 完整的場景才有遠近
    const calm = quiet(first.picture);
    results.push(layers(first), haze(first), { id: "variety", ok: calm >= LIMITS.open && calm <= 0.9, text: `有 ${percent(calm)} 的畫面是安靜的，標準是 ${percent(LIMITS.open)} 到 90%。` });
  }
  return { views: shots, results };
}

export function inspect(page) {
  try {
    const found = page.land ? inspectLand(page) : inspectAround(page);
    return { why: page.why, ...found, results: found.results?.filter((r) => !page.only || page.only.includes(r.id)) };
  } finally {
    page.done?.();
    page.draw(page.camera); // 換回原本的畫面，才不會閃一下
  }
}
