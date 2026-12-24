// 漂浮物上會改變的東西：樹上的琥珀、鋪出去的地基、種下的樹苗和裝飾，還有靠岸時的跳板
// 每一格寫成 "欄,列"。欄是中心的 x；列 0 緊接船頭，往前是正的，左舷旁邊是負的
import * as THREE from "three";
import { Build, PALETTE as P, roughen } from "../drift/models/kit.js";
import { dry } from "./dry.js";
import { DECK, EDGE_X, TREE } from "./home.js";
import { amber } from "./props/amber.js";
import { cherry } from "./props/cherry.js";
import { chime } from "./props/chime.js";
import { lantern } from "./props/lantern.js";
import { radio } from "./props/radio.js";
import { rug } from "./props/rug.js";
import { sapling } from "./props/sapling.js";

const MODELS = { sapling, lantern, radio, cherry, rug, chime };
const CELL = 2, BOW = -7.1; // 一格多寬、船頭邊緣的 z
const FRONT = [-7, -5, -3, -1, 1], LEFT = [-7, -5], ROWS = 5, BACK = -8; // 右邊要靠岸，所以不往右鋪
const ROOTS = ["-1,0", "1,0"]; // 直接接著船頭的兩格
const ALL = [];
for (let j = BACK; j < ROWS; j++) for (const i of j < 0 ? LEFT : FRONT) ALL.push(`${i},${j}`);

export function middleOf(cell, out = new THREE.Vector3()) {
  const [i, j] = cell.split(",").map(Number);
  return out.set(i, DECK, BOW - CELL / 2 - j * CELL);
}
const beside = (cell) => { const [i, j] = cell.split(",").map(Number); return [`${i - CELL},${j}`, `${i + CELL},${j}`, `${i},${j - 1}`, `${i},${j + 1}`]; };

export function createGarden(home, game) {
  const { state } = game;
  const group = new THREE.Group(), slabs = new THREE.Group(), spot = new THREE.Vector3();
  home.group.add(group);
  group.add(slabs);

  /* ---------- 琥珀：掛在旅人伸手拿得到的枝頭 ---------- */
  const drops = [[1.15, 2.05, 0.75], [-0.95, 2.2, 1.05], [0.35, 2.35, 1.4]].map(([x, y, z], i) => {
    const drop = amber(), stem = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 1.1, 4).translate(0, 0.95, 0), new THREE.MeshBasicMaterial({ color: 0x8a6528 }));
    drop.group.add(stem);
    drop.group.position.set(TREE.x + x, y, TREE.z + z);
    drop.size = i < state.amber.ripe ? 1 : 0;
    group.add(drop.group);
    return drop;
  });

  /* ---------- 符文：找到幾個，樹幹旁邊就繞著幾個 ---------- */
  const runes = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.085).scale(0.7, 1.25, 0.7), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x7ff0ff).multiplyScalar(1.5) }), 10), one = new THREE.Object3D();
  runes.frustumCulled = false;
  group.add(runes);
  let lit = state.read.length; // 慢慢增加到現在的數量，新的那個會長出來

  /* ---------- 跳板：靠岸時從右舷伸到島上。島只有這一段離得夠近，也讓人一眼看出從哪裡上島 ---------- */
  const PLANK = { x0: EDGE_X - 0.3, x1: EDGE_X + 1.15, z0: -2.35, z1: -0.05 }, b = new Build();
  for (let i = 0; i < 7; i++) b.add(new THREE.BoxGeometry(1.5, 0.07, 0.3), i % 2 ? P.wood : P.woodDark, { at: [0.1, -0.02 - (i % 3) * 0.006, (i - 3) * 0.325], turn: [0, (i % 3 - 1) * 0.012, 0], top: P.woodLight });
  for (const x of [-0.4, 0.6]) b.add(new THREE.BoxGeometry(0.12, 0.09, 2.3), P.woodDark, { at: [x, -0.1, 0], top: P.wood });
  for (const z of [-1.1, 1.1]) b.add(new THREE.OctahedronGeometry(0.07), 0xff9a2f, { at: [0.72, 0.09, z], top: 0xffd48a, glow: true }); // 兩顆小燈標出上岸的地方
  const plank = dry(b.group());
  plank.visible = false;
  group.add(plank);
  let reach = 0; // 伸出多少

  /* ---------- 地基 ---------- */
  const things = new Map(); // 格子 → 種在上面的樹苗或裝飾
  function layAll() {
    slabs.traverse((o) => o.geometry?.dispose());
    slabs.clear();
    const b = new Build(), cells = state.plates.filter((c) => ALL.includes(c));
    home.decks.length = 0;
    if (reach > 0.7) home.decks.push(PLANK);
    for (const cell of cells) {
      const { x, z } = middleOf(cell, spot), seed = x * 7 + z;
      b.add(roughen(new THREE.BoxGeometry(1.97, 0.24, 1.97, 3, 1, 3), 0.025, seed), 0x59657f, { at: [x, DECK - 0.13, z], top: 0x97a3bb });
      b.add(roughen(new THREE.IcosahedronGeometry(0.72, 1), 0.12, seed), 0x3d4766, { at: [x, DECK - 0.72, z], scale: [1.1, 0.7, 1.1], top: 0x6d7a99 });
      for (const [dx, dz] of [[-0.8, -0.8], [0.8, 0.8]]) b.add(new THREE.BoxGeometry(0.16, 0.05, 0.16), 0x8a6528, { at: [x + dx, DECK, z + dz], top: 0xe0b95e });
      home.decks.push({ x0: x - 1.02, x1: x + 1.02, z0: z - 1.02, z1: z + 1.02 });
    }
    if (cells.length) slabs.add(dry(b.group()));
  }
  function put(cell, item, born) {
    if (!ALL.includes(cell) || things.has(cell)) return;
    const thing = MODELS[item](), at = middleOf(cell);
    thing.group.position.copy(at);
    group.add(thing.group);
    things.set(cell, { ...thing, item, size: born ? 0 : 1 });
    if (item !== "rug") home.walls.push({ x0: at.x, z0: at.z, x1: at.x, z1: at.z, y0: DECK, y1: DECK + 1.6, r: 0.3 });
  }
  function restore() {
    layAll();
    for (const cell of state.saplings) put(cell, "sapling");
    for (const { cell, item } of state.deco) put(cell, item);
  }
  restore();

  /* ---------- 建造時：可以用的格子亮起來 ---------- */
  const frame = new THREE.BufferGeometry().setFromPoints([[-0.92, -0.92], [0.92, -0.92], [0.92, 0.92], [-0.92, 0.92]].map(([x, z]) => new THREE.Vector3(x, 0.05, z)));
  const frames = ALL.map((cell) => {
    const line = new THREE.LineLoop(frame, new THREE.LineBasicMaterial({ color: 0x8fdcff, transparent: true, opacity: 0.55 }));
    line.position.copy(middleOf(cell));
    line.visible = false;
    group.add(line);
    return { cell, line };
  });
  const ghost = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.12, 1.9), new THREE.MeshBasicMaterial({ color: 0xffd48a, transparent: true, opacity: 0.5, depthWrite: false }));
  ghost.visible = false;
  group.add(ghost);
  const roomFor = (item) => (item === "plate"
    ? ALL.filter((c) => !state.plates.includes(c) && (ROOTS.includes(c) || beside(c).some((n) => state.plates.includes(n))))
    : state.plates.filter((c) => ALL.includes(c) && !things.has(c)));

  // 種下樹苗時，一道光從樹苗連到主樹
  const link = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: 0xffc46b, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  link.frustumCulled = false;
  group.add(link);
  let linked = 9;

  return {
    // item 現在可以放在哪些格子
    roomFor,
    // 建造模式：item 是手上的東西，沒有就關掉。eye、way 是鏡頭的位置和方向（世界座標）。回傳瞄準的格子
    aim(item, eye, way) {
      const cells = item ? roomFor(item) : [];
      for (const { cell, line } of frames) line.visible = cells.includes(cell);
      let best = null, least = Infinity;
      if (cells.length) {
        const from = home.group.worldToLocal(eye.clone()), to = home.group.worldToLocal(eye.clone().add(way)).sub(from);
        const far = to.y < -0.02 ? Math.min((DECK - from.y) / to.y, 30) : 12;
        from.addScaledVector(to, Math.max(far, 0));
        for (const cell of cells) {
          const { x, z } = middleOf(cell, spot), d = Math.hypot(x - from.x, z - from.z);
          if (d < least) { least = d; best = cell; }
        }
      }
      ghost.visible = !!best;
      if (best) middleOf(best, ghost.position).y += 0.08;
      return best;
    },
    laid: layAll,
    planted(cell, item) {
      put(cell, item, true);
      if (item !== "sapling") return;
      const a = middleOf(cell).setY(DECK + 0.5), b = TREE.clone().setY(DECK + 1.4), m = a.clone().lerp(b, 0.5).setY(DECK + 2.6);
      link.geometry.dispose();
      link.geometry = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, m, b), 32, 0.05, 6);
      linked = 0;
    },
    // docked：正靠著島
    update(t, dt, docked) {
      const k = 1 - Math.exp(-dt * 3), was = reach > 0.7;
      reach = Math.min(1, Math.max(0, reach + (docked ? dt : -dt) * 1.4));
      if (was !== reach > 0.7) was ? home.decks.splice(home.decks.indexOf(PLANK), 1) : home.decks.push(PLANK);
      plank.visible = reach > 0;
      plank.position.set(EDGE_X + 0.45 - 1.6 * (1 - THREE.MathUtils.smoothstep(reach, 0, 1)), DECK + 0.02 - 0.16 * (1 - reach), -1.2);
      lit = Math.min(state.read.length, lit + dt * 0.7);
      runes.count = Math.ceil(lit);
      for (let i = 0; i < runes.count; i++) {
        const a = t * 0.16 + i / 10 * Math.PI * 2;
        one.position.set(TREE.x + Math.cos(a) * 1.25, DECK + 2.05 + Math.sin(t * 0.8 + i * 1.7) * 0.09, TREE.z + Math.sin(a) * 1.25);
        one.rotation.y = -a;
        one.scale.setScalar(Math.min(1, lit - i) || 0.001);
        one.updateMatrix();
        runes.setMatrixAt(i, one.matrix);
      }
      runes.instanceMatrix.needsUpdate = true;
      drops.forEach((drop, i) => {
        drop.size += ((i < state.amber.ripe) - drop.size) * (i < state.amber.ripe ? k * 0.4 : k * 2);
        drop.group.visible = drop.size > 0.02;
        drop.group.scale.setScalar(Math.max(drop.size, 0.001));
        drop.update(t + i * 2);
        drop.group.rotation.z = Math.sin(t * 1.1 + i) * 0.05;
      });
      for (const thing of things.values()) {
        thing.size += (1 - thing.size) * k * 0.4;
        if (thing.grow) thing.grow(thing.size);
        else thing.group.scale.setScalar(Math.max(thing.size, 0.001));
        thing.update(t);
      }
      linked += dt;
      link.material.opacity = Math.max(0, Math.sin(Math.min(linked / 3.5, 1) * Math.PI)) * 0.8;
      link.visible = linked < 3.5;
    },
  };
}
