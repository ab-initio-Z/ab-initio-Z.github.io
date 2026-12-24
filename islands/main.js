// 島嶼預覽：直接看漂流路線上的第幾座島，不用真的漂過去。島是用遊戲裡同一支程式做的，長相完全一樣
// 路線在 drift2/game/plan.js，島的長相在 drift2/islands.js，聚落在 drift2/settlement.js
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { ANIMALS, animalOn } from "../drift2/game/animals.js";
import { ROUTE } from "../drift2/game/plan.js";
import { RULES } from "../drift2/game/rules.js";
import { RECORDS } from "../drift2/game/story.js";
import { animal } from "../drift2/animals.js";
import { DECK, EDGE_X, TREE, createHome } from "../drift2/home.js";
import { island, settlerOf } from "../drift2/islands.js";
import { animalSpot } from "../drift2/pets.js";
import { EYES } from "../drift2/player.js";
import { poseAt, stationsNear } from "../drift2/route.js";
import { FACTIONS, settlementReady } from "../drift2/settlement.js";
import { SUN, createSky, setSkyScale } from "../drift2/sky.js";

const $ = (id) => document.getElementById(id);
const WALK = 3.3, BODY = 0.24, TALL = 1.8; // 和 drift2/player.js 相同
const SPOTS = { rune: "符文石碑", forge: "煉金台", chest: "資源箱", beast: "動物" };
const VIEWS = { top: "上面", shore: "岸邊", rune: "石碑", forge: "煉金台", chest: "資源箱", beast: "動物" };
const ISLANDS = stationsNear(0, 0, ROUTE.loop * RECORDS.length).filter((p) => p.kind === "island").slice(0, RECORDS.length);

/* ---------- 畫面 ---------- */

const renderer = new THREE.WebGLRenderer({ canvas: $("view"), antialias: true });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, 0.1, 4000);
const controls = new OrbitControls(camera, renderer.domElement);
// 光和 drift2/main.js 相同。畫面以島為中心不轉動，所以改轉天空和光
const sky = createSky(renderer, false), turned = new THREE.Group();
const sun = new THREE.DirectionalLight(0xc6d4ff, 2.5), stars = new THREE.HemisphereLight(0x6f8fd0, 0x2a3560, 0.75), fill = new THREE.DirectionalLight(0xffdcc0, 0.42);
sun.position.copy(SUN).multiplyScalar(130);
fill.position.set(-0.5, 0.35, 0.8);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.normalBias = 0.05;
Object.assign(sun.shadow.camera, { left: -48, right: 48, top: 48, bottom: -48, near: 1, far: 260 });
turned.add(sky.group, sun, sun.target);
{
  const maker = new THREE.PMREMGenerator(renderer);
  scene.environment = maker.fromScene(new THREE.Scene().add(sky.group.children[0].clone()), 0, 0.1, 10).texture;
  maker.dispose();
}
const home = createHome(), marks = new THREE.Group();
scene.add(turned, stars, fill, home.group, marks);

/* ---------- 走路：從岸邊走得到哪裡、要走多遠 ---------- */

const STEP = 0.5;
// 和玩家一樣，一步最多跨上 0.55 公尺，不能穿過牆。回傳 to(點)：沿路的點，走不到是 null
function walk(isle, start) {
  const wide = Math.ceil(isle.side / STEP) + 2, half = wide / 2, spot = (k) => [(k % wide - half) * STEP, (Math.floor(k / wide) - half) * STEP];
  const cell = (x, z) => Math.round(z / STEP + half) * wide + Math.round(x / STEP + half);
  const far = new Float32Array(wide * wide).fill(Infinity), from = new Int32Array(wide * wide).fill(-1), high = new Float32Array(wide * wide);
  const blocked = (x, y, z) => isle.walls.some((w) => {
    if (y >= w.y1 || y + TALL <= w.y0) return false;
    const dx = w.x1 - w.x0, dz = w.z1 - w.z0, long = dx * dx + dz * dz, k = long ? THREE.MathUtils.clamp(((x - w.x0) * dx + (z - w.z0) * dz) / long, 0, 1) : 0;
    return Math.hypot(x - w.x0 - dx * k, z - w.z0 - dz * k) < w.r + BODY;
  });
  const first = cell(start.x, start.z), queue = [first];
  far[first] = 0;
  high[first] = start.y;
  for (let n = 0; n < queue.length; n++) { // 走到更近的路就重算一次，直到沒有更近的
    const k = queue[n], [x, z] = spot(k);
    for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const nx = x + i * STEP, nz = z + j * STEP, to = cell(nx, nz), d = far[k] + Math.hypot(i, j) * STEP;
      if (d >= far[to] - 0.01) continue;
      const y = isle.groundAt(nx, nz, high[k]);
      if (y === null || blocked(nx, y, nz)) continue;
      far[to] = d;
      from[to] = k;
      high[to] = y;
      queue.push(to);
    }
  }
  return ({ x, z }, reach) => { // 站到旁邊 reach 公尺內就摸得到
    let best = -1;
    const n = Math.ceil(reach / STEP);
    for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) {
      const k = cell(x + i * STEP, z + j * STEP);
      if (Math.hypot(i, j) * STEP <= reach && far[k] < (best < 0 ? Infinity : far[best])) best = k;
    }
    if (best < 0) return null;
    const path = [];
    for (let k = best; k >= 0; k = from[k]) { const [px, pz] = spot(k); path.unshift(new THREE.Vector3(px, high[k], pz)); }
    return path;
  };
}

/* ---------- 換一座島 ---------- */

const query = new URLSearchParams(location.search);
let at = THREE.MathUtils.clamp(Math.round(Number(query.get("i")) || 1), 1, ISLANDS.length) - 1, view = Object.hasOwn(VIEWS, query.get("view") ?? "") ? query.get("view") : "top";
let isle = null, work = null, places = [], tree = new THREE.Vector3(), tags = [], broken = false;
ISLANDS.forEach(({ s }, n) => $("which").add(new Option(`第 ${n + 1} 座，${Math.round(s).toLocaleString()} 公尺`, n)));

const clean = (group) => {
  group.removeFromParent();
  group.traverse((o) => o.geometry?.dispose());
};
function load() {
  if (isle) clean(isle.group);
  isle = null;
  clear();
  home.group.visible = false;
  $("which").value = at;
  $("back").disabled = at === 0;
  $("next").disabled = at === ISLANDS.length - 1;
  $("walks").replaceChildren();
  $("info").textContent = "正在做這座島…";
  work = island(ISLANDS[at]); // 一格畫面做一點，頁面才不會卡住
}
function ready(made) {
  isle = made;
  const { s, order } = ISLANDS[at], yaw = poseAt(s).yaw;
  turned.rotation.y = -yaw;
  home.group.position.copy(isle.offset).negate();
  home.group.visible = true;
  tree.copy(TREE).sub(isle.offset);
  scene.add(isle.group);
  isle.group.updateMatrixWorld(true);
  const start = new THREE.Vector3(EDGE_X + 1.6, DECK, -1.2).sub(isle.offset), way = walk(isle, start);
  const kind = animalOn(order), spot = kind && animalSpot(isle);
  if (spot) { // 遊戲裡牠會在這附近走動
    const { group } = animal(kind, order);
    group.position.copy(spot);
    group.rotation.y = Math.atan2(isle.spots.forge.x - spot.x, isle.spots.forge.z - spot.z);
    isle.group.add(group);
  }
  places = Object.entries({ ...SPOTS, beast: kind ? ANIMALS[kind].name : SPOTS.beast }).map(([id, name]) => {
    const point = id === "rune" ? isle.rune : id === "beast" ? spot && new THREE.Vector3(spot.x, spot.y, spot.z) : isle.spots[id] && new THREE.Vector3(isle.spots[id].x, isle.spots[id].y, isle.spots[id].z);
    return { id, name, point, path: point && way(point, 2.4) };
  });
  const people = settlerOf(order), houses = isle.town?.buildings.length ?? 0;
  const town = !people ? "沒有聚落" : broken ? "聚落的模型載入失敗，這裡沒有房子" : `${FACTIONS[people].name}的聚落，${houses} 棟`;
  $("info").textContent = `${town}。邊長 ${isle.side} 公尺，${triangles().toLocaleString()} 個三角形。一路不停也要漂 ${Math.round(s / ROUTE.speed / 60)} 分鐘。`;
  mark();
  aim();
  dispatchEvent(new Event("checkscene"));
}
function triangles() {
  let n = 0;
  isle.group.traverse((o) => { if (o.isMesh) n += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1); });
  return Math.round(n);
}

/* ---------- 標示 ---------- */

const paint = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthTest: false, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
const RING = paint(0x7fe0ff, 0.85), INSIDE = paint(0xffd48a, 0.9), OUTSIDE = paint(0xff8d7a, 0.95);
const surface = (x, z) => isle.top(x, z) ?? DECK - isle.offset.y; // 島外就畫在漂浮物的高度
// 貼著地面的帶子
function ribbon(points, width, material, closed = false) {
  const list = [], side = new THREE.Vector3(), n = points.length;
  for (let i = 0; i < n; i++) {
    const a = points[closed ? (i + n - 1) % n : Math.max(i - 1, 0)], b = points[closed ? (i + 1) % n : Math.min(i + 1, n - 1)], p = points[i];
    side.set(b.z - a.z, 0, a.x - b.x).normalize().multiplyScalar(width / 2);
    list.push(p.x - side.x, p.y + 0.12, p.z - side.z, p.x + side.x, p.y + 0.12, p.z + side.z);
  }
  const index = [];
  for (let i = 0; i < (closed ? n : n - 1); i++) { const a = i * 2, b = (i + 1) % n * 2; index.push(a, a + 1, b, a + 1, b + 1, b); }
  const mesh = new THREE.Mesh(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(list, 3)).setIndex(index), material);
  mesh.renderOrder = 5;
  mesh.frustumCulled = false;
  return mesh;
}
function clear() {
  for (const o of [...marks.children]) clean(o);
  $("tags").replaceChildren();
  tags = [];
}
function mark() {
  clear();
  const radius = Number($("air").value);
  $("airValue").textContent = `${radius} 公尺`;
  if (!isle) return;
  marks.visible = $("marks").checked;
  $("tags").hidden = !marks.visible;
  // 遊戲算的是到樹的直線距離，高低差也算進去
  const circle = Array.from({ length: 180 }, (_, i) => {
    const a = i / 180 * Math.PI * 2, p = new THREE.Vector3();
    let r = radius;
    for (let n = 0; n < 4; n++) {
      p.set(tree.x + Math.cos(a) * r, 0, tree.z + Math.sin(a) * r).y = surface(tree.x + Math.cos(a) * r, tree.z + Math.sin(a) * r);
      r = Math.sqrt(Math.max(radius ** 2 - (p.y - tree.y) ** 2, 1));
    }
    return p;
  });
  marks.add(ribbon(circle, 0.3, RING, true));
  const rows = places.map(({ name, point, path }) => {
    const li = document.createElement("li"), b = document.createElement("b"), text = document.createElement("span");
    b.textContent = name;
    if (!point) text.textContent = name === SPOTS.beast ? "第一座島沒有動物" : "這座島沒有放";
    else if (!path) text.textContent = "從岸邊走不到";
    else {
      let far = 0, out = 0;
      const parts = [[path[0]]], isOut = (p) => p.distanceTo(tree) > radius;
      for (let i = 1; i < path.length; i++) {
        const d = Math.hypot(path[i].x - path[i - 1].x, path[i].z - path[i - 1].z), away = isOut(path[i]);
        far += d;
        if (away) out += d;
        if (away !== isOut(path[i - 1])) parts.push([path[i - 1]]);
        parts.at(-1).push(path[i]);
      }
      for (const part of parts) if (part.length > 1) marks.add(ribbon(part, 0.22, isOut(part[1]) ? OUTSIDE : INSIDE));
      const time = out * 2 / WALK;
      text.textContent = `從岸邊走 ${Math.round(far)} 公尺。` + (out < 0.5 ? "全程都有氧氣。" : `來回有 ${Math.round(time)} 秒沒有氧氣，一開始能撐 ${RULES.air} 秒。`);
      li.className = time > RULES.air ? "no" : "";
    }
    if (!path) li.className = "no";
    li.append(b, text);
    if (point) tag(name, point.clone().setY(point.y + 2.6));
    return li;
  });
  tag("主樹", tree.clone().setY(tree.y + 7.5));
  $("walks").replaceChildren(...rows);
}
function tag(name, point) {
  const node = document.createElement("span");
  node.textContent = name;
  $("tags").append(node);
  tags.push({ node, point });
}
const seen = new THREE.Vector3();
function pin() {
  const put = [];
  for (const { node, point } of tags) {
    seen.copy(point).project(camera);
    node.hidden = seen.z > 1 || Math.abs(seen.x) > 1 || Math.abs(seen.y) > 1;
    if (node.hidden) continue;
    const x = (seen.x + 1) / 2 * innerWidth;
    let y = (1 - seen.y) / 2 * innerHeight;
    for (const o of put) if (Math.abs(o.x - x) < 92 && Math.abs(o.y - y) < 30) y = o.y + 30; // 疊在一起就往下排
    put.push({ x, y });
    node.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
  }
}

/* ---------- 鏡頭 ---------- */

function aim() {
  for (const b of $("views").children) {
    b.setAttribute("aria-pressed", b.dataset.view === view);
    b.disabled = !!isle && !["top", "shore"].includes(b.dataset.view) && !places.find((p) => p.id === b.dataset.view)?.point;
  }
  history.replaceState(null, "", `?i=${at + 1}&view=${view}`);
  if (!isle) return;
  const place = places.find((p) => p.id === view && p.point);
  if (place) { // 從走過來的方向，站在 7 公尺外看
    const from = place.path?.at(-Math.min(15, place.path.length)) ?? tree, way = from.clone().sub(place.point).setY(0).normalize();
    const small = view === "beast"; // 動物比較小，靠近一點看
    controls.target.copy(place.point).setY(place.point.y + (small ? 0.4 : 1.1));
    way.setY(0.2).normalize();
    camera.position.copy(controls.target).addScaledVector(way, Math.max(isle.room(controls.target, way, small ? 3.5 : 7), small ? 2 : 2.5)); // 中間有房子或山壁就靠近一點
    camera.position.y = Math.max(camera.position.y, (isle.top(camera.position.x, camera.position.z) ?? -Infinity) + 0.6);
  } else if (view === "shore") { // 旅人站在漂浮物右邊，眼睛的高度
    camera.position.set(EDGE_X - 0.7, DECK + EYES, -1.2).sub(isle.offset);
    controls.target.copy(isle.rune ?? new THREE.Vector3()).setY(camera.position.y + 0.8);
    controls.target.sub(camera.position).setLength(4).add(camera.position);
  } else {
    controls.target.set((tree.x + 4) * 0.25, 0, 0);
    camera.position.set(controls.target.x, isle.side * 1.35 * Math.max(1, 1.25 / camera.aspect), isle.side * 0.35);
  }
  controls.update();
}

/* ---------- 操作 ---------- */

for (const [id, name] of Object.entries(VIEWS)) {
  const b = document.createElement("button");
  b.type = "button";
  b.dataset.view = id;
  b.textContent = name;
  b.addEventListener("click", () => { view = id; aim(); });
  $("views").append(b);
}
const go = (n) => { at = THREE.MathUtils.clamp(n, 0, ISLANDS.length - 1); load(); aim(); };
$("which").addEventListener("change", () => go(Number($("which").value)));
$("back").addEventListener("click", () => go(at - 1));
$("next").addEventListener("click", () => go(at + 1));
$("air").value = RULES.airRadius;
$("air").addEventListener("input", mark);
$("marks").addEventListener("change", mark);
$("bright").addEventListener("change", () => { stars.intensity = $("bright").checked ? 3 : 0.75; });

function resize() {
  const w = Math.max(innerWidth, 1), h = Math.max(innerHeight, 1);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(w, h, false);
  setSkyScale(renderer.domElement.height);
  camera.aspect = w / h;
  if (w > 640) camera.setViewOffset(w + 296, h, 0, 0, w, h); // 讓島在面板右邊的空位中間
  else camera.setViewOffset(w, h * 1.3, 0, h * 0.37, w, h);
  camera.updateProjectionMatrix();
}
addEventListener("resize", resize);

globalThis.checkScene = {
  renderer, scene, camera, skip: [sky.group, marks, home.group], why: "這一頁看的是單獨一座島，漂過去的樣子請在星海漂流裡測",
  get part() { return `第 ${at + 1} 座島`; },
  draw: (from) => renderer.render(scene, from),
  around() {
    if (!isle) return { error: "島還沒做好，等一下再測。" };
    return {
      group: isle.group, base: DECK - isle.offset.y, floor: -Infinity, whole: true, sides: [["岸邊", -1, 0], ["前方", 0, -1], ["後方", 0, 1]],
      eye: (way, { center }) => center.clone().addScaledVector(way, isle.side * 1.1).setY(DECK - isle.offset.y + EYES),
    };
  },
};

resize();
let last = performance.now();
settlementReady.catch(() => (broken = true)).then(load);
renderer.setAnimationLoop((now) => {
  const dt = Math.min((now - last) / 1000, 0.1), t = now / 1000;
  last = now;
  for (const until = performance.now() + 12; work && performance.now() < until;) {
    const { done, value } = work.next();
    if (done) { work = null; ready(value); }
  }
  isle?.update(t);
  home.update(t, dt, 0, 0);
  controls.update();
  renderer.render(scene, camera);
  pin();
});
