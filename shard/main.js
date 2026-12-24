// 星球殘骸設計：一片碎裂岩塊的畫面、操作、復原與檔案。操作方式和大陸板塊設計（block/）相同。
// 岩塊在 terrain.js，風格在 styles.js，東西的模型在 kinds.js、擺放在 props.js。
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { TAU, randomFrom } from "../drift/models/kit.js";
import { createPicker } from "../planet/picker.js";
import * as land from "./terrain.js";
import * as props from "./props.js";
import { STYLES } from "./styles.js";

const $ = (id) => document.getElementById(id);
const canvas = $("view");
const { KINDS, floats } = props;
const { clamp, degToRad, radToDeg, euclideanModulo } = THREE.MathUtils;
const STORE = "shard-design";

const TOUCH = matchMedia("(pointer: coarse)").matches;
const TOOLS = {
  raise: ["升高", "按住拖曳，把地表推高。"],
  lower: ["降低", "按住拖曳，把地表壓低。"],
  smooth: ["磨平", "按住拖曳，讓起伏變和緩。"],
  flat: ["整平", "按住的地方是多高，拖過的地方就變多高。"],
  crater: ["隕石坑", "點一下撞出一個坑，筆刷越大坑越大。"],
  paint: ["塗地面", "選一種地面再塗。「魔脈」會發光，「自動」依高度和坡度決定。"],
  break: ["敲開", "拖過的地方整塊敲掉，畫一條線就能把岩塊切成兩塊。"],
  mend: ["補岩", "在虛空拖曳，長出新的岩石。從岩塊邊緣開始拖會接在一起。"],
  put: ["擺東西", "選一種東西，點一下擺一個，拖曳會連續擺。"],
  pick: ["選取", `點一個東西，可以拖動、轉向、縮放或刪除。${TOUCH ? "" : "按住 Shift 再點或拖出方框，可以選很多個。"}`],
  erase: ["擦掉", "拖過的地方，擺的東西會消失，岩塊不變。"],
  look: ["轉視角", "拖曳轉動視角，也可以從底下往上看。"],
};
const MOVE = TOUCH ? "兩指可以隨時轉視角和縮放。" : "右鍵拖曳轉視角，滾輪縮放。";
const LOOKING = TOUCH ? "拖曳轉視角，兩指縮放。" : "拖曳轉視角，滾輪縮放。";
const GOTO = "想動手改，按「捏塑」。";

// make 是產生這片殘骸用的設定；look 是背景和魔力微粒
const make = { land: "split", style: "star", seed: 8, rough: 50, pieces: 7, gap: 40, drift: 45, density: 40, floating: 40 };
const look = { back: "#070b1c", motes: 45 };
const state = { tool: "raise", ground: 0, kind: "column", chosen: [], page: "land", edited: false };
// 捏塑以外的分頁，拖曳一律是轉視角，才不會不小心改到地形
const toolNow = () => (state.page === "shape" ? state.tool : "look");

// ---------- 畫面 ----------

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
scene.background = new THREE.Color();
const camera = new THREE.PerspectiveCamera(40, 1, 0.5, 2400);
const controls = new OrbitControls(camera, canvas);
controls.maxPolarAngle = Math.PI - 0.05; // 可以看到底部
controls.touches.TWO = THREE.TOUCH.DOLLY_ROTATE;
const fill = new THREE.HemisphereLight(0xdfe8ff, 0x8a8494, 1.9); // 下面的光是魔力的顏色
const sun = new THREE.DirectionalLight(0xfff0dc, 2.6);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
scene.add(fill, sun, land.mesh, land.veins, props.group);

// 遠方的星星，大多是藍白色，少數偏紫或偏紅
const sky = randomFrom(3);
const stars = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ size: 1.8, sizeAttenuation: false, vertexColors: true, toneMapped: false, depthWrite: false }));
{
  const at = [], tint = [], v = new THREE.Vector3(), c = new THREE.Color();
  for (let n = 0; n < 1400; n++) {
    const y = sky() * 2 - 1, a = sky() * TAU, w = Math.sqrt(1 - y * y), kind = sky();
    at.push(...v.set(w * Math.cos(a), y, w * Math.sin(a)).toArray());
    tint.push(...c.set(kind < 0.8 ? 0xcfdcff : kind < 0.92 ? 0xb79cff : 0xff9c9c).multiplyScalar(0.12 + 0.8 * sky() ** 3).toArray());
  }
  stars.geometry.setAttribute("position", new THREE.Float32BufferAttribute(at, 3)).setAttribute("color", new THREE.Float32BufferAttribute(tint, 3));
  stars.frustumCulled = false;
  stars.renderOrder = -1;
  scene.add(stars);
}

// 從裂縫飄上來的魔力微粒。系統設定「減少動態」時停住不動
const MOTES = 500, still = matchMedia("(prefers-reduced-motion: reduce)");
const motes = new THREE.Points(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(Array.from({ length: MOTES * 3 }, () => sky() - 0.5), 3)), new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color() }, uSize: { value: 1 } },
  vertexShader: `uniform float uTime, uSize; varying float vLight;
    void main() {
      float own = fract(position.x * 91.7 + position.z * 37.3), up = fract(position.y + 0.5 + uTime * (0.012 + 0.02 * own));
      vec3 at = vec3(position.x + 0.015 * sin(uTime * 0.4 + own * 40.0), up * 0.6 - 0.3, position.z + 0.015 * cos(uTime * 0.3 + own * 60.0));
      vLight = sin(up * 3.1416) * (0.55 + 0.45 * sin(uTime * 1.3 + own * 90.0));
      vec4 seen = modelViewMatrix * vec4(at, 1.0);
      gl_Position = projectionMatrix * seen;
      gl_PointSize = uSize * (0.5 + own) / -seen.z;
    }`,
  fragmentShader: `uniform vec3 uColor; varying float vLight;
    void main() {
      float far = length(gl_PointCoord - 0.5) * 2.0;
      gl_FragColor = vec4(uColor * vLight * pow(max(0.0, 1.0 - far), 2.0), 1.0);
      #include <colorspace_fragment>
    }`,
}));
motes.frustumCulled = false;
motes.renderOrder = 3;
scene.add(motes);

// 把鏡頭放到剛好看得到整塊的距離
const VIEWS = { whole: new THREE.Vector3(0.46, 0.5, 0.73).normalize(), above: new THREE.Vector3(0, 1, 0.006).normalize(), below: new THREE.Vector3(0.4, -0.55, 0.73).normalize() };
function view(name) {
  fit();
  const S = land.shape.side, [low, top] = land.range(), back = VIEWS[name];
  const right = new THREE.Vector3(0, 1, 0).cross(back).normalize(), up = back.clone().cross(right), corner = new THREE.Vector3();
  const high = Math.tan(degToRad(camera.fov / 2)) * 0.9, wide = high * camera.aspect; // 四周留一點空
  let far = 0;
  for (const x of [-0.5, 0.5]) for (const y of [low, top]) for (const z of [-0.5, 0.5]) {
    corner.set(x, y - (low + top) / 2, z);
    far = Math.max(far, corner.dot(back) + Math.max(Math.abs(corner.dot(right)) / wide, Math.abs(corner.dot(up)) / high));
  }
  controls.target.set(0, (low + top) / 2 * S, 0);
  camera.position.copy(back).multiplyScalar(far * S).add(controls.target);
  controls.update();
}

// 邊長改變時，鏡頭範圍和影子範圍也要跟著變
let fitted = 0;
function fit() {
  const S = land.shape.side;
  if (fitted === S) return;
  if (fitted) { // 看起來一樣大，東西相對變小或變大
    camera.position.multiplyScalar(S / fitted);
    controls.target.multiplyScalar(S / fitted);
  }
  fitted = S;
  controls.minDistance = S * 0.2;
  controls.maxDistance = S * 5;
  camera.near = S / 100;
  camera.far = S * 12;
  camera.updateProjectionMatrix();
  sun.position.set(-0.75, 1.25, 0.6).multiplyScalar(S);
  Object.assign(sun.shadow.camera, { left: -S * 0.8, right: S * 0.8, top: S * 0.8, bottom: -S * 0.8, near: S * 0.3, far: S * 3 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = S / 400;
  stars.scale.setScalar(S * 6);
  motes.scale.setScalar(S);
}
// 平移時不要離開地塊
controls.addEventListener("change", () => {
  const { target } = controls, half = land.shape.side / 2;
  const x = clamp(target.x, -half, half) - target.x, y = clamp(target.y, -half / 2, half) - target.y, z = clamp(target.z, -half, half) - target.z;
  if (!x && !y && !z) return;
  target.set(target.x + x, target.y + y, target.z + z);
  camera.position.set(camera.position.x + x, camera.position.y + y, camera.position.z + z);
});

function applyLook() {
  scene.background.set(look.back);
  motes.material.uniforms.uColor.value.set(land.colors.mana).multiplyScalar(0.8);
  motes.geometry.setDrawRange(0, Math.round(MOTES * look.motes / 100));
  fill.groundColor.set(land.colors.mana).lerp(new THREE.Color(0xb0a8bc), 0.6);
}

// 貼著地面的圈。亮色在內、深色在外，什麼顏色的地面上都看得到
const SIDES = 48, EDGES = [-0.14, 0.03, 0.03, 0.14]; // 一圈幾段；四條邊離圈多遠（公尺）
const VERTS = SIDES * EDGES.length, CORNERS = SIDES * 12;
function rings(count) {
  const index = [], color = [], bright = new THREE.Color(0xffd48a).toArray(), dark = new THREE.Color(0x14182c).toArray();
  for (let n = 0; n < count; n++) for (let i = 0; i < SIDES; i++) {
    const a = n * VERTS + i * 4, b = n * VERTS + (i + 1) % SIDES * 4;
    for (const e of [0, 2]) index.push(a + e, a + e + 1, b + e, b + e, a + e + 1, b + e + 1);
    color.push(...bright, ...bright, ...dark, ...dark);
  }
  const mesh = new THREE.Mesh(new THREE.BufferGeometry().setAttribute("color", new THREE.Float32BufferAttribute(color, 3))
    .setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * VERTS * 3), 3)),
  new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, depthTest: false, transparent: true, toneMapped: false }));
  mesh.geometry.setIndex(index);
  mesh.frustumCulled = mesh.visible = false;
  mesh.renderOrder = 5;
  scene.add(mesh);
  // list 裡每一個是 { x, z, size, lift }，size 是公尺；lift 是漂在地表上方幾公尺，沒寫就貼著地面
  mesh.userData.draw = (list) => {
    const p = mesh.geometry.attributes.position, S = land.shape.side, wide = Math.max(1, camera.position.distanceTo(controls.target) / 60); // 離得遠就畫粗一點
    let at = 0;
    for (const { x, z, size, lift } of list) for (let i = 0; i < SIDES; i++) for (const edge of EDGES) {
      const far = Math.max(0, size + edge * wide) / S, px = clamp(x + far * Math.cos(i * TAU / SIDES), -0.5, 0.5), pz = clamp(z + far * Math.sin(i * TAU / SIDES), -0.5, 0.5);
      p.setXYZ(at++, px * S, lift === undefined ? land.surfaceAt(px, pz) * S + 0.1 : land.surfaceAt(x, z) * S + lift, pz * S);
    }
    p.clearUpdateRanges();
    p.addUpdateRange(0, at * 3);
    p.needsUpdate = true;
    mesh.geometry.setDrawRange(0, list.length * CORNERS);
    mesh.visible = list.length > 0;
  };
  return mesh;
}
const ring = rings(1), mark = rings(props.MAX);

// ---------- 復原、自動儲存 ----------

const FIELDS = ["heights", "base", "rock", "ground"]; // 岩塊的形狀
let past = [], now = -1, dirtyLand = true, dirtyItems = true, dirtyLook = true;
const copyItems = (list) => list.map((i) => ({ ...i }));
const snapshot = () => ({
  ...Object.fromEntries(FIELDS.map((k) => [k, land[k].slice()])), items: copyItems(props.items),
  shape: { ...land.shape }, colors: { ...land.colors }, look: { ...look }, make: { ...make }, edited: state.edited,
});

function restore(s) {
  for (const k of FIELDS) land[k].set(s[k]);
  props.setItems(copyItems(s.items));
  Object.assign(land.shape, s.shape);
  Object.assign(land.colors, s.colors);
  Object.assign(look, s.look);
  Object.assign(make, s.make);
  state.edited = s.edited;
  changed();
}

// 整塊都換過：重新計算，並讓面板顯示目前的設定
function changed() {
  choose([]);
  dirtyLand = dirtyItems = dirtyLook = true;
  showPanel();
}

function commit() {
  past.length = now + 1;
  past.push(snapshot());
  if (past.length > 60) past.shift();
  now = past.length - 1;
  afterChange();
}

function step(by) {
  if (stroke || !past[now + by]) return;
  now += by;
  restore(past[now]);
  afterChange();
}

function afterChange() {
  $("undo").disabled = now <= 0;
  $("redo").disabled = now >= past.length - 1;
  const S = land.shape.side;
  $("stats").textContent = `${S} × ${S} 公尺｜${land.parts().length} 塊岩石｜擺了 ${props.items.length} 個`;
  remember();
}

function remember() {
  try { localStorage.setItem(STORE, JSON.stringify(toFile())); }
  catch { say("這個瀏覽器不能自動儲存，記得存成檔案。"); }
}

// ---------- 檔案 ----------

const round = (n, by) => Math.round(n * by) / by;
const toFile = () => ({
  type: "shard", version: 1, name: $("name").value.trim(),
  make: { ...make }, shape: { ...land.shape }, colors: { ...land.colors }, look: { ...look }, edited: state.edited,
  ...Object.fromEntries(["heights", "base", "rock"].map((k) => [k, Array.from(land[k], (h) => round(h, 1e5))])),
  ground: Array.from(land.ground).join(""),
  items: props.items.map((i) => ({ ...i, x: round(i.x, 1e5), z: round(i.z, 1e5), turn: round(i.turn, 1000), size: round(i.size, 100), lift: round(i.lift, 100) })),
});

// 檢查過才套用，壞掉的檔案不會動到目前的設計
const between = (n, lo, hi) => Number.isFinite(n) && n >= lo && n <= hi;
const isColor = (c) => typeof c === "string" && /^#[0-9a-f]{6}$/i.test(c);
const percent = (o, ...names) => names.every((k) => between(o[k], 0, 100));
const list = (l, lo, hi) => Array.isArray(l) && l.length === land.heights.length && l.every((n) => between(n, lo, hi));
function fromFile(data) {
  const { make: m, shape: s, look: l, colors: c } = data ?? {};
  const good = data?.type === "shard" && data.version === 1
    && m && Object.hasOwn(land.LANDS, m.land) && Object.hasOwn(STYLES, m.style) && between(m.seed, 0, 1e9) && percent(m, "rough", "gap", "drift", "density", "floating")
    && Number.isInteger(m.pieces) && between(m.pieces, 1, 14)
    && s && between(s.side, 20, 120) && between(s.thick, 0.06, 0.5) && percent(s, "veins")
    && l && isColor(l.back) && percent(l, "motes")
    && c && Object.keys(land.colors).every((k) => isColor(c[k]))
    && list(data.heights, land.LOW, land.HIGH) && list(data.base, land.LOW, land.HIGH) && list(data.rock, -land.EDGE, land.EDGE)
    && typeof data.ground === "string" && data.ground.length === land.ground.length && /^[0-6]*$/.test(data.ground)
    && Array.isArray(data.items) && data.items.length <= props.MAX
    && data.items.every((i) => i && Object.hasOwn(KINDS, i.kind) && between(i.x, -0.5, 0.5) && between(i.z, -0.5, 0.5) && Number.isFinite(i.turn)
      && between(i.size, 0.4, 2.5) && Number.isInteger(i.look) && between(i.look, 0, props.LOOKS - 1) && between(i.lift, -props.LIFT, props.LIFT));
  if (!good) throw new Error("格式不對");
  for (const [to, from] of [[make, m], [land.shape, s], [look, l], [land.colors, c]]) for (const k of Object.keys(to)) to[k] = from[k]; // 不認得的欄位不要帶進來
  for (const k of ["heights", "base", "rock"]) land[k].set(data[k]);
  land.trim();
  land.ground.set(Array.from(data.ground, Number));
  props.setItems(data.items.map(({ kind, x, z, turn, size, look: n, lift, auto }) => ({ kind, x, z, turn, size, look: n, lift, auto: auto === true })));
  state.edited = data.edited === true;
  $("name").value = String(data.name ?? "").slice(0, 40);
  changed();
}

function download(blob, ending) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = (($("name").value.trim() || "shard").replace(/[\\/:*?"<>|]/g, "_")) + ending;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
  say(`已匯出 ${link.download}`);
}

async function exportGlb() {
  $("glb").disabled = true;
  try {
    refresh();
    const { GLTFExporter } = await import("three/addons/exporters/GLTFExporter.js");
    const solid = new THREE.MeshStandardMaterial({ name: "shard", vertexColors: true, roughness: 0.85 });
    const glow = new THREE.MeshBasicMaterial({ name: "glow", vertexColors: true });
    const root = new THREE.Group();
    root.name = "shard";
    for (const [part, material] of [[land.mesh, solid], [land.veins, glow]]) {
      const copy = new THREE.Mesh(land.solid(part), material);
      copy.name = part.name;
      root.add(copy);
    }
    root.add(...props.separate(solid, glow));
    const bytes = await new GLTFExporter().parseAsync(root, { binary: true });
    download(new Blob([bytes], { type: "model/gltf-binary" }), ".glb");
  } catch (e) {
    console.error(e);
    say("匯出失敗，請確認網路後再試一次。");
  }
  $("glb").disabled = false;
}

// ---------- 整片殘骸 ----------

const inMeters = (item, d) => Math.hypot(item.x - d.x, item.z - d.z) * land.shape.side;

// 依風格重新擺上東西。自己擺的、動過的留著不變
function plant() {
  const { plants, floats: drifting } = STYLES[make.style], S = land.shape.side;
  const list = props.items.filter((i) => !i.auto);
  const scatter = (r, wanted, choose) => {
    const limit = Math.min(list.length + wanted, props.MAX);
    for (let n = 0; n < wanted * 8 && list.length < limit; n++) {
      const x = r() - 0.5, z = r() - 0.5, item = choose(x, z);
      if (!item) continue;
      const wide = KINDS[item.kind].radius;
      if (list.some((o) => floats(o.kind) === floats(item.kind) && inMeters(o, { x, z }) < (KINDS[o.kind].radius + wide) * 0.75)) continue;
      list.push({ kind: item.kind, x, z, turn: r() * TAU, size: item.size, look: Math.floor(r() * props.LOOKS), lift: item.lift, auto: true });
    }
  };
  const r = randomFrom(make.seed + 1), f = randomFrom(make.seed + 2);
  scatter(r, Math.min(Math.round(S * S / 26 * make.density / 100), 300), (x, z) => {
    if (!land.solidAt(x, z)) return null;
    const kinds = plants[land.zoneAt(x, z)], kind = kinds[Math.floor(r() * kinds.length)], size = round(0.6 + r() * 0.5, 20);
    const far = KINDS[kind].radius * size * 0.7 / S, h = land.heightAt(x, z);
    for (const [dx, dz] of [[far, 0], [-far, 0], [0, far], [0, -far]]) // 不要懸在斷崖外，也不要擺在太陡的地方
      if (!land.solidAt(x + dx, z + dz) || Math.abs(land.heightAt(x + dx, z + dz) - h) > far * 0.55) return null;
    return { kind, size, lift: 0 };
  });
  // 漂浮的碎片散在裂縫和四周的虛空裡，有高有低
  scatter(f, Math.round((20 + S * 0.9) * make.floating / 100), (x, z) => {
    if (land.solidAt(x, z)) return null;
    return { kind: drifting[Math.floor(f() * drifting.length)], size: round(0.45 + f() ** 2 * 1.3, 20), lift: round((f() - 0.62) * Math.min(S * 0.3, props.LIFT), 10) };
  });
  props.setItems(list);
}

const landscape = () => land.generate(make.land, make.seed, { rough: make.rough / 100, pieces: make.pieces, gap: make.gap / 100, drift: make.drift / 100 });
// 重新產生整片殘骸。捏過的地方和擺的東西都會重來
function generate() {
  landscape();
  props.setItems([]);
  plant();
  state.edited = false;
}

function useStyle(name) {
  make.style = name;
  Object.assign(land.colors, STYLES[name].colors);
  Object.assign(look, STYLES[name].look);
}

// ---------- 工具 ----------

let stroke = null; // 正在畫的一筆
let lastPointer = null;
const raycaster = new THREE.Raycaster();
const point = new THREE.Vector3(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0));
const SCULPT = ["raise", "lower", "smooth", "flat"];
const radiusNow = () => (state.tool === "put" ? KINDS[state.kind].radius : Number($("radius").value)); // 公尺

function aim(e) {
  const box = canvas.getBoundingClientRect();
  raycaster.setFromCamera(new THREE.Vector2((e.clientX - box.left) / box.width * 2 - 1, 1 - (e.clientY - box.top) / box.height * 2), camera);
}

// 指到的地方：岩塊表面；empty 為真時，沒有指到岩塊就用地表高度的平面，虛空裡也能擺東西和補岩石
function target(empty) {
  const at = land.hit(raycaster.ray, point);
  if (at || !empty) return at;
  plane.constant = 0;
  if (!raycaster.ray.intersectPlane(plane, point)) return null;
  point.divideScalar(land.shape.side);
  return land.inside(point.x, point.z) ? point : null;
}
const reachesVoid = () => ["break", "mend", "erase"].includes(state.tool) || (state.tool === "put" && floats(state.kind));

// 游標指到的位置。捏的時候沿著一開始的高度移動，地面升起來筆刷才不會往鏡頭跑
function locate() {
  if (stroke?.level === undefined) return target(reachesVoid());
  plane.constant = -stroke.level * land.shape.side;
  if (!raycaster.ray.intersectPlane(plane, point)) return null;
  point.divideScalar(land.shape.side);
  return Math.max(Math.abs(point.x), Math.abs(point.z)) < 0.6 ? point : null;
}

function put({ x, z }) {
  const info = KINDS[state.kind];
  if (props.items.length >= props.MAX) return say(`最多擺 ${props.MAX} 個東西。`);
  if (!props.stands(state.kind, x, z)) return say(`${info.name}要放在岩塊上。「漂浮」那一組才能擺在虛空。`);
  props.items.push({ kind: state.kind, x, z, turn: Math.random() * TAU, size: round(0.75 + Math.random() * 0.35, 20), look: Math.floor(Math.random() * props.LOOKS), lift: info.lift ?? 0, auto: false });
  stroke.last = props.items.at(-1);
  stroke.changed = dirtyItems = true;
}

// 游標下的東西。被岩塊擋在後面的不算
function pickNow() {
  const found = props.pick(raycaster);
  if (!found) return null;
  const wall = raycaster.intersectObjects([land.mesh, land.veins], false)[0];
  return wall && wall.distance < found.distance - 0.3 ? null : found.item;
}

function begin(e) {
  aim(e);
  const tool = toolNow();
  if (tool === "look") return;
  if (tool === "pick") {
    const item = pickNow();
    if (e.shiftKey) { // 放開時才知道是點一下還是拉方框
      stroke = { item, box: true, sx: e.clientX, sy: e.clientY };
      return;
    }
    if (!item) return choose([]);
    if (!state.chosen.includes(item)) choose([item]);
    const at = target(true);
    // 記住抓的位置離東西多遠，拖動時才不會跳一下
    stroke = { item, away: at ? { x: item.x - at.x, z: item.z - at.z } : { x: 0, z: 0 }, from: copyItems(state.chosen), sx: e.clientX, sy: e.clientY };
    return;
  }
  const at = target(reachesVoid());
  if (!at) {
    if (["break", "mend", "erase"].includes(tool)) stroke = { level: tool === "erase" ? undefined : 0 }; // 可以從外面一路拖進來
    else say(tool === "put" && !floats(state.kind) ? `${KINDS[state.kind].name}要放在岩塊上。「漂浮」那一組才能擺在虛空。` : "這裡碰不到。請指著岩塊的上面。");
    return;
  }
  stroke = {};
  if (SCULPT.includes(tool)) stroke.level = land.surfaceAt(at.x, at.z);
  if (tool === "break" || tool === "mend") stroke.level = land.surfaceAt(at.x, at.z);
  if (tool === "flat") stroke.goal = land.heightAt(at.x, at.z);
  if (tool === "put") put(at);
  else if (tool === "crater") {
    const size = radiusNow() / 1.6 / land.shape.side;
    land.crater(at.x, at.z, size, size * 0.3 * (0.4 + Number($("power").value) / 8));
    stroke.changed = state.edited = dirtyLand = true;
  } else work(1 / 30);
}

// 按住時每一格執行一次
function work(dt) {
  const at = locate();
  if (!at) return;
  const { tool } = state, size = radiusNow() / land.shape.side, power = Number($("power").value);
  if (SCULPT.includes(tool)) {
    land.brush(tool, at.x, at.z, size, power * dt * (tool === "smooth" || tool === "flat" ? 1.6 : 0.025), stroke.goal);
    stroke.changed = state.edited = dirtyLand = true;
  } else if (tool === "break" || tool === "mend") {
    if (stroke.at && Math.hypot(stroke.at.x - at.x, stroke.at.z - at.z) < size * 0.15) return; // 停著不動就不用重算
    // 拖很快時，中間也要補滿
    const from = stroke.at ?? { x: at.x, z: at.z }, n = Math.min(40, Math.ceil(Math.hypot(at.x - from.x, at.z - from.z) / (size * 0.5)) || 1);
    for (let k = 1; k <= n; k++) {
      const x = from.x + (at.x - from.x) * k / n, z = from.z + (at.z - from.z) * k / n;
      if (tool === "break") land.breakOff(x, z, size); else land.mend(x, z, size, stroke.level);
    }
    stroke.at = { x: at.x, z: at.z };
    stroke.changed = state.edited = dirtyLand = true;
  } else if (tool === "paint") {
    land.paint(state.ground, at.x, at.z, size);
    stroke.changed = state.edited = dirtyLand = true;
  } else if (tool === "erase") {
    const left = props.items.filter((i) => inMeters(i, at) > radiusNow());
    if (left.length === props.items.length) return;
    props.setItems(left);
    stroke.changed = dirtyItems = true;
  } else if (tool === "put") {
    if (stroke.last && inMeters(stroke.last, at) > KINDS[state.kind].radius * 1.7) put(at);
  }
}

// 一起移動，彼此的距離不變，也不會超出地塊
function moveAll(items, from, dx, dz) {
  const keep = (d, axis) => clamp(d, Math.max(...from.map((i) => -0.5 - i[axis])), Math.min(...from.map((i) => 0.5 - i[axis])));
  const x = keep(dx, "x"), z = keep(dz, "z");
  for (const [n, item] of items.entries()) Object.assign(item, { x: clamp(from[n].x + x, -0.5, 0.5), z: clamp(from[n].z + z, -0.5, 0.5), auto: false });
}

function drag(e) {
  if (stroke?.sx === undefined) return;
  if (!stroke.moved && Math.hypot(e.clientX - stroke.sx, e.clientY - stroke.sy) < 5) return;
  stroke.moved = true;
  if (stroke.box) return showBox(e);
  const at = target(true);
  if (!at) return;
  const held = stroke.from[state.chosen.indexOf(stroke.item)];
  moveAll(state.chosen, stroke.from, at.x + stroke.away.x - held.x, at.z + stroke.away.z - held.z);
  stroke.changed = dirtyItems = true;
}

function showBox(e) {
  const box = canvas.getBoundingClientRect(), x = [stroke.sx, e.clientX].sort((a, b) => a - b), y = [stroke.sy, e.clientY].sort((a, b) => a - b);
  stroke.area = { x, y };
  Object.assign($("box").style, { left: `${x[0] - box.left}px`, top: `${y[0] - box.top}px`, width: `${x[1] - x[0]}px`, height: `${y[1] - y[0]}px` });
  $("box").hidden = false;
}

function inBox({ x, y }) {
  const box = canvas.getBoundingClientRect(), at = new THREE.Vector3();
  camera.updateMatrixWorld();
  return props.items.filter((item) => {
    at.copy(props.place(item).position);
    at.y += KINDS[item.kind].radius * item.size; // 大約在東西的中間
    at.project(camera);
    const px = box.left + (at.x + 1) / 2 * box.width, py = box.top + (1 - at.y) / 2 * box.height;
    return px >= x[0] && px <= x[1] && py >= y[0] && py <= y[1];
  });
}

function finish() {
  const done = stroke;
  stroke = null;
  $("box").hidden = true;
  if (!done) return;
  const { item } = done;
  if (done.box) {
    if (done.area) choose([...new Set([...state.chosen, ...inBox(done.area)])]);
    else if (item) choose(state.chosen.includes(item) ? state.chosen.filter((i) => i !== item) : [...state.chosen, item]);
  } else if (item) choose(done.moved ? state.chosen : [item]); // 在一群裡只點一下，就改成只選它
  if (!done.changed) return;
  const fell = settle();
  commit();
  if (fell) say(`${fell} 個東西腳下沒有岩石，收起來了。想拿回來，按「復原」。`);
}

// 岩塊被敲掉後，站在上面的東西不能懸空
function settle() {
  const left = props.items.filter((i) => props.stands(i.kind, i.x, i.z)), gone = props.items.length - left.length;
  if (!gone) return 0;
  props.setItems(left);
  choose(state.chosen.filter((i) => left.includes(i)));
  return gone;
}

function cancel() {
  if (stroke?.changed) restore(past[now]);
  stroke = null;
  $("box").hidden = true;
}

const fingers = new Set();
canvas.addEventListener("pointerdown", (e) => {
  fingers.add(e.pointerId);
  lastPointer = e;
  if (fingers.size > 1) return cancel(); // 第二根手指放上來是要轉視角
  if (e.button === 0) begin(e);
});
canvas.addEventListener("pointermove", (e) => {
  if (fingers.size > 1) return;
  lastPointer = e;
  aim(e);
  drag(e);
});
addEventListener("pointerup", (e) => {
  fingers.delete(e.pointerId);
  if (e.button === 0) finish();
  if (e.pointerType === "touch") lastPointer = null;
});
addEventListener("pointercancel", (e) => { fingers.delete(e.pointerId); cancel(); lastPointer = null; });
canvas.addEventListener("pointerleave", () => { if (!stroke) lastPointer = null; });
canvas.addEventListener("contextmenu", (e) => e.preventDefault());
addEventListener("blur", () => { fingers.clear(); finish(); });

// 鍵盤：畫面有焦點時可以轉視角，並在畫面中央使用工具
const ball = new THREE.Spherical(), arm = new THREE.Vector3();
canvas.addEventListener("keydown", (e) => {
  const turn = { ArrowLeft: [-0.1, 0, 1], ArrowRight: [0.1, 0, 1], ArrowUp: [0, -0.08, 1], ArrowDown: [0, 0.08, 1], "+": [0, 0, 0.9], "=": [0, 0, 0.9], "-": [0, 0, 1.1] }[e.key];
  if (turn && !e.ctrlKey && !e.metaKey) {
    e.preventDefault();
    ball.setFromVector3(arm.subVectors(camera.position, controls.target));
    ball.theta += turn[0];
    ball.phi = clamp(ball.phi + turn[1], 0.01, controls.maxPolarAngle);
    ball.radius = clamp(ball.radius * turn[2], controls.minDistance, controls.maxDistance);
    camera.position.setFromSpherical(ball).add(controls.target);
    controls.update();
  } else if (e.key === "Enter" && !stroke) {
    e.preventDefault();
    if (toolNow() === "look") return;
    camera.updateMatrixWorld();
    const box = canvas.getBoundingClientRect();
    lastPointer = { clientX: box.left + box.width / 2, clientY: box.top + box.height / 2, shiftKey: e.shiftKey };
    begin(lastPointer);
    if (stroke && SCULPT.includes(state.tool)) work(0.2); // 敲開和補岩在 begin 已經做了
    finish();
  }
});
addEventListener("keydown", (e) => {
  if (e.target.matches("input[type=text], input[type=number]")) return;
  const key = e.key.toLowerCase();
  if ((e.ctrlKey || e.metaKey) && (key === "z" || key === "y")) {
    e.preventDefault();
    step(key === "y" || e.shiftKey ? 1 : -1);
  } else if ((key === "delete" || key === "backspace") && state.chosen.length && !stroke) removeChosen();
});

// ---------- 面板 ----------

const tabs = [...$("tabs").children];
function openTab(tab) {
  for (const t of tabs) {
    t.setAttribute("aria-selected", t === tab);
    t.tabIndex = t === tab ? 0 : -1;
    $(t.getAttribute("aria-controls")).hidden = t !== tab;
  }
  $("panel").scrollTop = 0;
  state.page = tab.id.slice(4);
  if (state.page !== "shape") choose([]);
  useTool();
}
for (const [n, tab] of tabs.entries()) {
  tab.onclick = () => openTab(tab);
  tab.onkeydown = (e) => {
    const to = { ArrowLeft: n - 1, ArrowRight: n + 1, Home: 0, End: tabs.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    const next = tabs[(to + tabs.length) % tabs.length];
    openTab(next);
    next.focus();
  };
}

let hintTimer;
const hint = () => (state.page === "shape" ? TOOLS[state.tool][1] + (state.tool === "look" ? "" : MOVE) : LOOKING + GOTO);
function say(text) {
  $("hint").textContent = text;
  clearTimeout(hintTimer);
  hintTimer = setTimeout(() => ($("hint").textContent = hint()), 5000);
}

function choice(parent, entries, pick) {
  for (const [value, ...text] of entries) {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.value = value;
    button.append(...text);
    button.onclick = () => { press(parent, value); pick(value); };
    parent.append(button);
  }
}
const press = (parent, value) => { for (const b of parent.children) b.setAttribute("aria-pressed", b.dataset.value === String(value)); };

// 讓滑鼠、手指和提示符合目前的工具
function useTool() {
  const tool = toolNow(), looking = tool === "look";
  $("groundRow").hidden = tool !== "paint";
  $("kindRow").hidden = tool !== "put";
  $("breakNote").hidden = tool !== "break";
  $("radiusRow").hidden = ["put", "pick", "look"].includes(tool);
  $("powerRow").hidden = !SCULPT.includes(tool) && tool !== "crater";
  controls.mouseButtons = { LEFT: looking ? THREE.MOUSE.ROTATE : null, MIDDLE: THREE.MOUSE.PAN, RIGHT: THREE.MOUSE.ROTATE };
  controls.touches.ONE = looking ? THREE.TOUCH.ROTATE : null;
  canvas.style.cursor = looking ? "grab" : tool === "pick" ? "pointer" : "crosshair";
  clearTimeout(hintTimer);
  $("hint").textContent = hint();
}

// 選一個時，拉桿是它的方向和大小；選很多個時，拉桿是每一個再多轉多少、放大幾倍
let base = [];
function choose(items) {
  const [item] = items, many = items.length > 1;
  state.chosen = items;
  base = items.map(({ turn, size, lift }) => (many ? { turn, size, lift } : { turn: 0, size: 1, lift: 0 }));
  dirtyItems = true;
  $("chosen").hidden = !item;
  if (!item) return;
  $("chosenName").textContent = many ? `選取了 ${items.length} 個` : `選取中：${KINDS[item.kind].name}`;
  $("turnLabel").textContent = many ? "每個再轉" : "方向";
  $("sizeLabel").textContent = many ? "每個縮放" : "大小";
  $("liftLabel").textContent = many ? "每個再升高" : "離地表";
  $("liftRow").hidden = !items.every((i) => floats(i.kind));
  $("lift").value = many ? 0 : item.lift;
  $("copy").textContent = many ? `複製 ${items.length} 個` : "複製一個";
  $("remove").textContent = many ? `刪除 ${items.length} 個` : "刪除";
  $("turn").value = many ? 0 : Math.round(radToDeg(euclideanModulo(item.turn, TAU)) / 5) * 5 % 360;
  $("size").value = many ? 1 : item.size;
  label();
}

function removeChosen() {
  const gone = new Set(state.chosen);
  props.setItems(props.items.filter((i) => !gone.has(i)));
  choose([]);
  commit();
}

function label() {
  const S = Number($("wide").value), meters = (id) => `${(S * $(id).value / 100).toFixed(1)} 公尺`;
  $("radiusValue").textContent = `${$("radius").value} 公尺`;
  $("powerValue").textContent = $("power").value;
  for (const id of ["rough", "gap", "drift", "density", "floating", "veins", "motes"]) $(`${id}Value`).textContent = `${$(id).value}%`;
  $("wideValue").textContent = `${S} 公尺`;
  $("thickValue").textContent = meters("thick");
  $("piecesValue").textContent = `${$("pieces").value} 塊`;
  $("liftValue").textContent = `${Number($("lift").value).toFixed(1)} 公尺`;
  $("turnValue").textContent = `${$("turn").value}°`;
  $("sizeValue").textContent = `${Math.round($("size").value * 100)}%`;
}

choice($("tools"), Object.entries(TOOLS).map(([k, v]) => [k, v[0]]), (tool) => {
  state.tool = tool;
  if (tool !== "pick") choose([]);
  useTool();
});
choice($("groundRow"), [[0, "自動"], [1, "地表"], [2, "塵土"], [3, "岩壁"], [4, "高處"], [5, "焦土"], [6, "魔脈"]], (v) => (state.ground = v));
// 東西分組放，按了一個，其他組的也要放開
for (const [key, title] of Object.entries(props.GROUPS)) {
  const head = document.createElement("h3"), box = document.createElement("div");
  head.textContent = title;
  head.id = `kinds-${key}`;
  box.className = "grid kinds";
  box.setAttribute("role", "group");
  box.setAttribute("aria-labelledby", head.id);
  $("kindRow").append(head, box);
  choice(box, Object.entries(KINDS).filter(([, v]) => v.group === key).map(([k, v]) => [k, v.name]), (v) => { state.kind = v; pressKind(); });
}
const pressKind = () => { for (const box of $("kindRow").querySelectorAll(".kinds")) press(box, state.kind); };
press($("tools"), state.tool);
press($("groundRow"), state.ground);
pressKind();
for (const input of document.querySelectorAll("#panel input[type=range]")) input.addEventListener("input", label);

const setChosen = (use) => { for (const [n, item] of state.chosen.entries()) { use(item, base[n]); item.auto = false; } dirtyItems = true; };
$("turn").addEventListener("input", () => setChosen((item, from) => (item.turn = from.turn + degToRad(Number($("turn").value)))));
$("size").addEventListener("input", () => setChosen((item, from) => (item.size = clamp(from.size * Number($("size").value), 0.4, 2.5))));
$("lift").addEventListener("input", () => setChosen((item, from) => (item.lift = clamp(from.lift + Number($("lift").value), -props.LIFT, props.LIFT))));
$("turn").onchange = $("size").onchange = $("lift").onchange = commit;
$("undo").onclick = () => step(-1);
$("redo").onclick = () => step(1);
$("whole").onclick = () => view("whole");
$("above").onclick = () => view("above");
$("below").onclick = () => view("below");
$("remove").onclick = removeChosen;
$("copy").onclick = () => {
  const from = state.chosen;
  if (props.items.length + from.length > props.MAX) return say(`最多擺 ${props.MAX} 個東西，現在有 ${props.items.length} 個。`);
  const aside = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion).setY(0).normalize();
  const wide = Math.max(...from.map((i) => KINDS[i.kind].radius)) * 1.5 / land.shape.side, copies = copyItems(from);
  // 靠邊放不下時，改放另一邊
  const fits = from.every((i) => land.inside(i.x + aside.x * wide, i.z + aside.z * wide)) ? 1 : -1;
  moveAll(copies, from, aside.x * wide * fits, aside.z * wide * fits);
  props.items.push(...copies);
  choose(copies);
  const fell = settle();
  commit();
  if (fell) say(`${fell} 個旁邊沒有岩石可以站，沒有複製。`);
};

// ---------- 殘骸 ----------

const REDO = () => (state.edited || props.items.some((i) => !i.auto) ? "捏過的地方和自己擺的東西也重來了。想拿回來，按「復原」。" : "想回到上一個，按「復原」。");
choice($("lands"), Object.entries(land.LANDS).map(([k, v]) => [k, v.name]), (name) => {
  const back = REDO();
  make.land = name;
  make.pieces = land.LANDS[name].pieces;
  generate();
  changed();
  commit();
  say(`換成${land.LANDS[name].name}。${back}`);
});
// 這幾個設定會重新產生岩塊
for (const id of ["rough", "pieces", "gap", "drift"]) {
  $(id).addEventListener("input", () => {
    if (make[id] === Number($(id).value)) return;
    make[id] = Number($(id).value);
    generate();
    dirtyLand = dirtyItems = true;
  });
  $(id).onchange = () => {
    const back = past[now].edited || past[now].items.some((i) => !i.auto);
    commit();
    if (back) say("捏過的地方和自己擺的東西也重來了。想拿回來，按「復原」。");
  };
}
$("random").onclick = () => {
  const back = REDO();
  make.seed = Math.floor(Math.random() * 1e9);
  generate();
  changed();
  commit();
  say(`換了一個新的${land.LANDS[make.land].name}。${back}`);
};
$("clear").onclick = () => {
  land.clear();
  props.setItems([]);
  state.edited = true;
  changed();
  commit();
  say("已清成一整塊平台。想拿回來，按「復原」。");
};
$("wide").addEventListener("input", () => { land.shape.side = Number($("wide").value); dirtyLand = true; });
$("wide").onchange = () => { plant(); changed(); commit(); };
$("thick").addEventListener("input", () => { land.shape.thick = Number($("thick").value) / 100; dirtyLand = true; });
$("thick").onchange = commit;
$("veins").addEventListener("input", () => { land.shape.veins = Number($("veins").value); dirtyLand = true; });
$("motes").addEventListener("input", () => { look.motes = Number($("motes").value); dirtyLook = true; });
$("veins").onchange = $("motes").onchange = commit;

// ---------- 風格 ----------

choice($("looks"), Object.entries(STYLES).map(([k, { name, colors: c }]) => {
  const strip = document.createElement("i"), list = [c.plain, c.dust, c.rock, c.peak, c.side, c.ruin, c.mana];
  strip.style.setProperty("--strip", `linear-gradient(90deg, ${list.map((hex, n) => `${hex} ${n * 100 / 7}% ${(n + 1) * 100 / 7}%`).join(", ")})`);
  return [k, strip, name];
}), (name) => {
  useStyle(name);
  plant();
  changed();
  commit();
  say(`換成${STYLES[name].name}風格。想回到上一個，按「復原」。`);
});
$("density").addEventListener("input", () => { make.density = Number($("density").value); plant(); dirtyItems = true; });
$("floating").addEventListener("input", () => { make.floating = Number($("floating").value); plant(); dirtyItems = true; });
$("density").onchange = $("floating").onchange = commit;

// 可以調色的部分：名稱、存在哪裡
const COLORS = {
  plain: ["地表", land.colors], dust: ["塵土", land.colors], rock: ["岩壁", land.colors], peak: ["高處", land.colors], scorch: ["焦土", land.colors],
  side: ["岩底", land.colors], ruin: ["遺跡", land.colors], mana: ["魔力", land.colors], back: ["背景", look],
};
let slotNow = "plain"; // 正在調哪一個
const picker = createPicker($("picker"), {
  input(hex) {
    COLORS[slotNow][1][slotNow] = hex;
    dirtyLook = dirtyLand = true;
    showSlots();
  },
  done() { if (JSON.stringify([past[now].colors, past[now].look]) !== JSON.stringify([land.colors, look])) commit(); },
  say: (text) => say(text),
});
for (const [k, [name]] of Object.entries(COLORS)) {
  const button = document.createElement("button");
  button.type = "button";
  button.append(document.createElement("i"), name);
  button.onclick = () => { slotNow = k; showSlots(); showPicker(); };
  $("slots").append(button);
}
function showSlots() {
  for (const [n, [k, [, from]]] of Object.entries(COLORS).entries()) {
    const button = $("slots").children[n];
    button.setAttribute("aria-pressed", k === slotNow);
    button.firstChild.style.setProperty("--c", from[k]);
  }
}
function showPicker() {
  const [name, from] = COLORS[slotNow];
  picker.show(name, from[slotNow], null);
}

function showPanel() {
  const { shape } = land;
  $("wide").value = shape.side;
  $("thick").value = shape.thick * 100;
  $("veins").value = shape.veins;
  $("motes").value = look.motes;
  for (const id of ["rough", "pieces", "gap", "drift", "density", "floating"]) $(id).value = make[id];
  press($("lands"), make.land);
  press($("looks"), make.style);
  showSlots();
  showPicker();
  label();
}

// ---------- 檔案按鈕 ----------

$("name").onchange = remember;
$("save").onclick = () => download(new Blob([JSON.stringify(toFile())], { type: "application/json" }), ".shard.json");
$("open").onclick = () => $("file").click();
$("file").onchange = async () => {
  const file = $("file").files[0];
  $("file").value = "";
  if (!file) return;
  try {
    fromFile(JSON.parse(await file.text()));
    commit();
    say(`已讀取 ${file.name}`);
  } catch {
    say("讀不了這個檔案。請選「存成檔案」產生的 .shard.json。");
  }
};
$("glb").onclick = exportGlb;
$("picture").onclick = () => {
  refresh();
  ring.visible = mark.visible = false;
  renderer.render(scene, camera);
  canvas.toBlob((blob) => (blob ? download(blob, ".png") : say("圖片存不了，請再試一次。")));
};

// ---------- 開始 ----------

function refresh() {
  if (dirtyLand) { land.rebuild(); props.tint(); fit(); }
  if (dirtyItems || dirtyLand) props.sync();
  if (dirtyLook) applyLook();
  dirtyLand = dirtyItems = dirtyLook = false;
}

function resize() {
  const w = Math.max($("scene").clientWidth, 1), h = Math.max($("scene").clientHeight, 1);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(w, h, false);
  motes.material.uniforms.uSize.value = h * renderer.getPixelRatio() * land.shape.side * 0.012;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe($("scene"));
resize();

try {
  fromFile(JSON.parse(localStorage.getItem(STORE)));
} catch {
  useStyle(make.style);
  generate();
  changed();
}
refresh(); // 先算出岩底，鏡頭才抓得到整塊
view("whole");
useTool();
commit();

let before = 0;
renderer.setAnimationLoop((time) => {
  const dt = Math.min((time - before) / 1000, 0.05);
  before = time;
  if (!still.matches) { // 魔力緩緩明滅，微粒往上飄
    motes.material.uniforms.uTime.value += dt;
    land.MANA.color.setScalar(1.1 + 0.15 * Math.sin(time / 1400));
  }
  stars.position.copy(camera.position);
  controls.update();
  if (lastPointer) {
    camera.updateMatrixWorld();
    aim(lastPointer);
  }
  if (stroke && stroke.sx === undefined && lastPointer) work(dt);
  refresh();
  const at = lastPointer && !["look", "pick"].includes(toolNow()) ? locate() : null;
  ring.userData.draw(at ? [{ x: at.x, z: at.z, size: radiusNow() }] : []);
  mark.userData.draw(state.chosen.map((i) => ({ x: i.x, z: i.z, size: KINDS[i.kind].radius * i.size, lift: floats(i.kind) ? i.lift : undefined })));
  renderer.render(scene, camera);
});

// ---------- 場景檢測（check/） ----------

globalThis.checkScene = {
  renderer, scene, camera, skip: [ring, mark], why: "殘骸漂在太空，沒有霧",
  draw(from) {
    ring.visible = mark.visible = false;
    renderer.render(scene, from);
  },
  land() {
    refresh();
    const S = land.shape.side, far = 1.5 / S;
    return {
      mesh: land.mesh, out: false, base: 0, floor: -S, sea: -Infinity, size: S, from: "碎塊邊緣",
      shore: (p) => [[far, 0], [-far, 0], [0, far], [0, -far]].some(([x, z]) => !land.solidAt(p.x / S + x, p.z / S + z)), // 旁邊是虛空
      items: props.items.map((i) => ({ kind: i.kind, at: props.place(i).position.clone(), radius: KINDS[i.kind].radius * i.size })),
    };
  },
};
dispatchEvent(new Event("checkscene"));
