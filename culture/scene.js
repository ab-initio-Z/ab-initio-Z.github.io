// 畫面：把部件畫出來、點選、預覽、縮圖和匯出。這裡不管復原和面板，那些在 main.js。
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { SURFS, TAU, randomFrom } from "./kit.js";
import { MATERIAL } from "./material.js";
import { forgetCustom, geometryKey, geometryOf } from "./parts.js";
import { studio } from "./studio.js";

export const canvas = document.getElementById("view");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
export const set = studio(renderer);
const { scene, sun } = set;
export const camera = new THREE.PerspectiveCamera(38, 1, 0.3, 900);
export const controls = new OrbitControls(camera, canvas);
controls.maxPolarAngle = Math.PI / 2 - 0.02;
controls.minDistance = 3;
controls.maxDistance = 260;

// ---------- 地面、人和星空 ----------

const floor = new THREE.Mesh(new THREE.CircleGeometry(400, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ roughness: 1 }));
floor.receiveShadow = true;
floor.position.y = -0.02;
export const grid = new THREE.GridHelper(160, 40, 0x14182c, 0x14182c); // 一格 4 公尺
grid.material.transparent = true;
grid.material.opacity = 0.28;
grid.material.depthWrite = false;
grid.visible = false;

export const people = new THREE.Group(); // 1.8 公尺高，用來看比例
{
  const skin = new THREE.MeshStandardMaterial({ color: 0xf3f1ea, roughness: 0.9 });
  const body = new THREE.LatheGeometry([[0.02, 0], [0.24, 0], [0.2, 0.75], [0.25, 1.32], [0.1, 1.48], [0.02, 1.5]].map(([x, y]) => new THREE.Vector2(x, y)), 10), head = new THREE.SphereGeometry(0.15, 10, 8).translate(0, 1.65, 0);
  for (let i = 0; i < 3; i++) { const man = new THREE.Group(); for (const g of [body, head]) { const m = new THREE.Mesh(g, skin); m.castShadow = true; man.add(m); } people.add(man); }
}
const stars = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ size: 1.8, sizeAttenuation: false, vertexColors: true, toneMapped: false, depthWrite: false }));
{
  const random = randomFrom(3), at = [], tint = [], c = new THREE.Color();
  for (let n = 0; n < 1400; n++) {
    const y = random(), a = random() * TAU, w = Math.sqrt(1 - y * y), kind = random();
    at.push(w * Math.cos(a) * 500, y * 500, w * Math.sin(a) * 500);
    tint.push(...c.set(kind < 0.8 ? 0xcfdcff : kind < 0.92 ? 0xb79cff : 0xff9c9c).multiplyScalar(0.12 + 0.8 * random() ** 3).toArray());
  }
  stars.geometry.setAttribute("position", new THREE.Float32BufferAttribute(at, 3)).setAttribute("color", new THREE.Float32BufferAttribute(tint, 3));
  stars.frustumCulled = false;
}
const world = new THREE.Group();
scene.add(floor, grid, people, stars, world);

export function useTime(name) {
  const t = set.use(name);
  floor.material.color.set(t.floor);
  stars.visible = name === "night";
  grid.material.color.set(name === "night" ? 0x9fb4ff : 0x14182c);
  scene.fog = new THREE.Fog(t.back, 160, 420);
  aimSun();
}

// ---------- 部件 ----------

const batches = new Map(); // 同一種幾何的部件一次畫完
const placer = new THREE.Object3D();
placer.rotation.order = "YXZ";
export function place(p, target = placer) {
  target.position.set(p.x, p.y, p.z);
  target.rotation.set(p.tilt?.[0] ?? 0, p.turn, p.tilt?.[1] ?? 0, "YXZ");
  target.scale.setScalar(p.size);
  target.updateMatrix();
  return target;
}

export function sync(pieces) {
  for (const b of batches.values()) b.userData.pieces = [];
  for (const p of pieces) {
    const key = geometryKey(p);
    let batch = batches.get(key);
    if (!batch) {
      batch = new THREE.InstancedMesh(geometryOf(p), MATERIAL, 8);
      batch.userData.pieces = [];
      batches.set(key, batch);
      world.add(batch);
    }
    batch.userData.pieces.push(p);
  }
  for (const [key, old] of batches) {
    const list = old.userData.pieces;
    let batch = old;
    if (!list.length || list.length > old.instanceMatrix.count) {
      world.remove(old);
      old.dispose();
      batches.delete(key);
      if (!list.length) continue;
      batch = new THREE.InstancedMesh(old.geometry, MATERIAL, list.length * 2);
      batch.userData.pieces = list;
      batches.set(key, batch);
      world.add(batch);
    }
    batch.castShadow = batch.receiveShadow = true;
    batch.count = list.length;
    for (const [n, p] of list.entries()) batch.setMatrixAt(n, place(p).matrix);
    batch.instanceMatrix.needsUpdate = true;
    batch.computeBoundingSphere();
  }
  forgetCustom();
  measure();
}

export const bounds = new THREE.Box3(), ball = new THREE.Sphere();
function measure() {
  const own = new THREE.Sphere();
  ball.makeEmpty();
  bounds.makeEmpty();
  for (const b of batches.values()) { ball.union(own.copy(b.boundingSphere)); b.computeBoundingBox(); bounds.union(b.boundingBox); }
  if (ball.isEmpty()) { ball.set(new THREE.Vector3(0, 2, 0), 8); bounds.set(new THREE.Vector3(-6, 0, -6), new THREE.Vector3(6, 4, 6)); }
  bounds.getBoundingSphere(ball);
  aimSun();
}
function aimSun() {
  const r = Math.max(ball.radius, 6);
  sun.target.position.copy(ball.center);
  sun.position.copy(ball.center).addScaledVector(set.direction, r * 3);
  sun.target.updateMatrixWorld();
  Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: r * 0.5, far: r * 6 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = r / 420;
}

// 人站在建築前面
export function placePeople(box = bounds) {
  const z = box.max.z + 1.4, x = (box.min.x + box.max.x) / 2;
  for (const [i, man] of people.children.entries()) { man.position.set(x + [-1.1, 0.4, 2.6][i], 0, z + [0, 0.8, 0.2][i]); man.rotation.y = i * 2; }
}

const VIEWS = { corner: [0.62, 0.34, 1], front: [0, 0.12, 1], far: [0.5, 0.16, 1], above: [0.01, 1, 0.3] };
export function view(name) {
  const back = new THREE.Vector3(...VIEWS[name]).normalize(), half = THREE.MathUtils.degToRad(camera.fov / 2);
  const narrow = Math.min(half, Math.atan(Math.tan(half) * camera.aspect));
  controls.target.copy(ball.center);
  if (name === "far") controls.target.y *= 0.7;
  camera.position.copy(ball.center).addScaledVector(back, ball.radius / Math.sin(narrow) * (name === "far" ? 2.6 : 0.92));
  camera.position.y = Math.max(camera.position.y, 1.2);
  controls.update();
}

// ---------- 點選 ----------

export const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2(), level = new THREE.Plane(new THREE.Vector3(0, 1, 0)), spot = new THREE.Vector3(), turned = new THREE.Matrix4();
export function aim(x, y) {
  const box = canvas.getBoundingClientRect();
  raycaster.setFromCamera(pointer.set((x - box.left) / box.width * 2 - 1, 1 - (y - box.top) / box.height * 2), camera);
}
// 指到的部件，以及指到的位置和那一面的方向
export function hit() {
  const found = raycaster.intersectObjects(world.children, false)[0];
  if (!found) return null;
  found.object.getMatrixAt(found.instanceId, turned);
  return { piece: found.object.userData.pieces[found.instanceId], point: found.point, normal: found.face.normal.clone().transformDirection(turned) };
}
export function ground(y = 0) {
  level.constant = -y;
  const at = raycaster.ray.intersectPlane(level, spot);
  return at && Math.hypot(at.x, at.z) < 300 ? at.clone() : null;
}
const flat = new THREE.Vector3(), center = new THREE.Vector3();
export function onScreen(p) {
  geometryOf(p).boundingSphere ?? geometryOf(p).computeBoundingSphere();
  center.copy(geometryOf(p).boundingSphere.center).applyMatrix4(place(p).matrix);
  flat.copy(center).project(camera);
  const box = canvas.getBoundingClientRect();
  return flat.z > 1 ? null : { x: box.left + (flat.x + 1) / 2 * box.width, y: box.top + (1 - flat.y) / 2 * box.height };
}

// 選取的外框，和還沒放下的預覽
const MARKS = 400, marks = new THREE.Group();
scene.add(marks);
const outer = new THREE.LineBasicMaterial({ color: 0xffd48a, depthTest: false, transparent: true }), cube = new THREE.EdgesGeometry(new THREE.BoxGeometry());
export function mark(pieces) {
  marks.clear();
  for (const p of pieces.slice(0, MARKS)) {
    const g = geometryOf(p), line = new THREE.LineSegments(cube, outer), holder = place(p, new THREE.Group());
    g.boundingBox ?? g.computeBoundingBox();
    g.boundingBox.getCenter(line.position);
    g.boundingBox.getSize(line.scale).addScalar(0.08);
    line.renderOrder = 5;
    holder.add(line);
    marks.add(holder);
  }
}
const ghost = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: 0xffd48a, transparent: true, opacity: 0.55, depthWrite: false }));
ghost.visible = false;
ghost.rotation.order = "YXZ";
scene.add(ghost);
export function preview(p) {
  ghost.visible = !!p;
  if (p) { ghost.geometry = geometryOf(p); place(p, ghost); }
}

// ---------- 看法 ----------

let look = "normal";
const black = new THREE.MeshBasicMaterial({ color: 0x10131c }), paper = new THREE.Color(0xe9edf2);
export function useLook(name) {
  look = name;
  canvas.style.filter = name === "gray" ? "grayscale(1)" : "";
}
export function draw() {
  const shape = look === "shape", back = scene.background, fog = scene.fog, had = [stars.visible, grid.visible];
  if (shape) { scene.overrideMaterial = black; scene.background = paper; scene.fog = null; floor.visible = stars.visible = grid.visible = false; }
  renderer.render(scene, camera);
  if (shape) { scene.overrideMaterial = null; scene.background = back; scene.fog = fog; floor.visible = true; [stars.visible, grid.visible] = had; }
}
export function resize(w, h) {
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
// 場景檢測（check/）用：從別的鏡頭畫一張，只留建築、地面和天空
export const inspecting = {
  renderer, scene, camera, skip: [stars, grid, people, marks, ghost], only: ["outline", "sides", "palette"], why: "這裡只有一棟建築，旁邊沒有別的東西可以比高低，也沒有遊戲場景的遠近和路線",
  draw(from) {
    const hide = [stars, grid, people, marks, ghost], had = hide.map((o) => o.visible);
    for (const o of hide) o.visible = false;
    renderer.render(scene, from);
    hide.forEach((o, n) => (o.visible = had[n]));
  },
  around() {
    if (!world.children.some((o) => o.count)) return { error: "場景是空的，先蓋一棟或擺上素材再測一次。" };
    for (const o of world.children) o.boundingBox = null; // 部件搬過之後要重算範圍
    return {
      group: world, base: 0, floor: 0.1, sides: [["正面", 0, 1], ["斜看", 0.8, 0.6], ["左側", -1, 0], ["右側", 1, 0]],
      eye: (way, { center, radius }) => center.clone().addScaledVector(way, radius * 2.4).setY(1.7), // 站在地上看得到整棟的距離
    };
  },
};
// 沒有選取框和格線的畫面
export function picture(done, type = "image/png", width = 0) {
  const had = [marks.visible, grid.visible, ghost.visible];
  marks.visible = grid.visible = ghost.visible = false;
  draw();
  [marks.visible, grid.visible, ghost.visible] = had;
  const small = document.createElement("canvas"), k = width ? width / canvas.width : 1;
  small.width = Math.round(canvas.width * k); small.height = Math.round(canvas.height * k);
  const pen = small.getContext("2d");
  pen.filter = canvas.style.filter || "none"; // 灰階也要存進圖片
  pen.drawImage(canvas, 0, 0, small.width, small.height);
  if (type === "url") done(small.toDataURL("image/jpeg", 0.8)); else small.toBlob(done, type);
}

// ---------- 縮圖 ----------

const SIZE = 176, tiny = new THREE.WebGLRenderer({ antialias: true, alpha: true });
tiny.setSize(SIZE, SIZE);
const booth = studio(tiny, 512), lens = new THREE.PerspectiveCamera(26, 1, 0.1, 200), thumbs = new Map();
booth.scene.background = null;
let waiting = [];
// 畫到一個 2D canvas 上。還沒畫過的先排隊，畫面閒的時候再畫
export function thumb(part, target) {
  const key = geometryKey(part), done = thumbs.get(key);
  if (done) target.getContext("2d").drawImage(done, 0, 0); else waiting.push({ key, part, target });
}
export const clearThumbs = () => (waiting = []);
export function drawThumbs(budget = 10) {
  const from = performance.now();
  while (waiting.length && performance.now() - from < budget) {
    const { key, part, target } = waiting.shift();
    if (!target.isConnected) continue;
    const mesh = new THREE.Mesh(geometryOf(part), MATERIAL), g = mesh.geometry;
    mesh.castShadow = mesh.receiveShadow = true;
    g.boundingSphere ?? g.computeBoundingSphere();
    const { center: c, radius: r } = g.boundingSphere;
    lens.position.copy(c).add(new THREE.Vector3(part.slot === "ornament" ? 0.25 : 0.6, 0.35, 1).normalize().multiplyScalar(r / Math.sin(THREE.MathUtils.degToRad(13)) * 0.94));
    lens.lookAt(c);
    booth.sun.position.copy(c).addScaledVector(booth.direction, r * 3);
    booth.sun.target.position.copy(c);
    booth.sun.target.updateMatrixWorld();
    Object.assign(booth.sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 0.1, far: r * 6 });
    booth.sun.shadow.camera.updateProjectionMatrix();
    booth.sun.shadow.normalBias = r / 200;
    booth.scene.add(mesh);
    tiny.render(booth.scene, lens);
    booth.scene.remove(mesh);
    const copy = document.createElement("canvas");
    copy.width = copy.height = SIZE;
    copy.getContext("2d").drawImage(tiny.domElement, 0, 0);
    thumbs.set(key, copy);
    target.getContext("2d").drawImage(copy, 0, 0);
  }
}
export const THUMB = SIZE;

// ---------- 匯出 ----------

// 每個部件是獨立物件；磚縫和木紋是即時算的，不會帶出去，顏色會留著
export async function toGlb(pieces) {
  const { GLTFExporter } = await import("three/addons/exporters/GLTFExporter.js");
  const kinds = {
    matte: new THREE.MeshStandardMaterial({ name: "matte", vertexColors: true, roughness: 0.85 }),
    metal: new THREE.MeshStandardMaterial({ name: "metal", vertexColors: true, roughness: 0.4, metalness: 0.85 }),
    glass: new THREE.MeshStandardMaterial({ name: "glass", vertexColors: true, roughness: 0.12 }),
    glow: new THREE.MeshBasicMaterial({ name: "glow", vertexColors: true }),
  };
  const kindOf = SURFS.map((s) => (s === "metal" || s === "patina" ? "metal" : s === "glass" || s === "ice" || s === "glaze" ? "glass" : s === "glow" ? "glow" : "matte"));
  const split = new Map(), root = new THREE.Group();
  root.name = "culture";
  for (const [n, p] of pieces.entries()) {
    const key = geometryKey(p);
    if (!split.has(key)) {
      const g = geometryOf(p), parts = {};
      for (let i = 0; i < g.attributes.aSurf.count; i += 3) (parts[kindOf[g.attributes.aSurf.getX(i)]] ??= []).push(i, i + 1, i + 2);
      split.set(key, Object.entries(parts).map(([kind, list]) => {
        const out = new THREE.BufferGeometry();
        for (const name of ["position", "normal", "color"]) { const from = g.attributes[name].array, to = new Float32Array(list.length * 3); for (const [j, i] of list.entries()) for (let a = 0; a < 3; a++) to[j * 3 + a] = from[i * 3 + a]; out.setAttribute(name, new THREE.BufferAttribute(to, 3)); }
        // 疊在同一平面的面往外挪不到 1 公分，在別的軟體裡才不會閃
        const to = out.attributes.position.array, n = out.attributes.normal.array; for (const [j, i] of list.entries()) for (let a = 0; a < 3; a++) to[j * 3 + a] += n[j * 3 + a] * g.attributes.aOrder.getX(i) * 0.0002;
        return [out, kinds[kind]];
      }));
    }
    const holder = place(p, new THREE.Group());
    holder.name = `${p.culture}_${p.slot}_${n + 1}`;
    for (const [g, material] of split.get(key)) holder.add(new THREE.Mesh(g, material));
    root.add(holder);
  }
  return new GLTFExporter().parseAsync(root, { binary: true });
}
