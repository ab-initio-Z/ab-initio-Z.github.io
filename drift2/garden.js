// 漂浮物上會改變的東西：樹上的琥珀、鋪出去的地基、種下的樹苗和裝飾，還有靠岸時的跳板
// 每一格寫成 "欄,列"。欄是中心的 x；列 0 緊接船頭，往前是正的，左舷旁邊是負的
import * as THREE from "three";
import { Build, PALETTE as P, randomFrom, roughen } from "../drift/models/kit.js";
import { dry } from "./dry.js";
import { ITEMS } from "./game/items.js";
import { DECK, EDGE_X, TREE } from "./home.js";
import { createHouse } from "./house.js";
import { amber } from "./props/amber.js";
import { bigtree } from "./props/bigtree.js";
import { cherry } from "./props/cherry.js";
import { chime } from "./props/chime.js";
import { crop } from "./props/crop.js";
import { fence } from "./props/fence.js";
import { fishbowl } from "./props/fishing.js";
import { lamppost } from "./props/lamppost.js";
import { lantern } from "./props/lantern.js";
import { radio } from "./props/radio.js";
import { rug } from "./props/rug.js";
import { FISH } from "./game/fish.js";
import { RULES, SIDES } from "./game/rules.js";
import { sapling } from "./props/sapling.js";

const MODELS = { sapling, bigtree, seed: crop, lantern, radio, cherry, rug, chime, lamppost, bowl: fishbowl };
const CELL = 2, BOW = -7.1; // 一格多寬、船頭邊緣的 z
const FRONT = [-7, -5, -3, -1, 1], LEFT = [-7, -5], ROWS = 5, BACK = -8; // 右邊要靠岸，所以不往右鋪
const ROOTS = ["-1,0", "1,0"]; // 直接接著船頭的兩格
const ALL = [];
for (let j = BACK; j < ROWS; j++) for (const i of j < 0 ? LEFT : FRONT) ALL.push(`${i},${j}`);

export function middleOf(cell, out = new THREE.Vector3()) {
  const [i, j] = cell.split(",").map(Number);
  return out.set(i, DECK, BOW - CELL / 2 - j * CELL);
}
// 這個位置在哪一格，漂浮物的座標。上面沒有地基也會回答
export const cellAt = (x, z) => `${Math.round((x + 1) / CELL) * CELL - 1},${Math.round((BOW - z) / CELL - 0.5)}`;
// 屋頂蓋住哪些格子，給光雨的著色器用：一列一個數字，第 n 欄有屋頂就加上 2 的 n 次方
export const SHELTER = { left: FRONT[0] - 1, bow: BOW, cell: CELL, back: BACK, rows: ROWS - BACK, value: new Float32Array(ROWS - BACK) };
function shelter(roofs) {
  SHELTER.value.fill(0);
  for (const cell of roofs) { const [i, j] = cell.split(",").map(Number); SHELTER.value[j - BACK] += 2 ** ((i - FRONT[0]) / CELL); }
}
// 圍欄的位置：edge 是 "欄,列/邊"。turned：沿著 z 還是沿著 x
function edgeOf(edge, out = new THREE.Vector3()) {
  const [cell, side] = edge.split("/"), [i, j] = SIDES[side];
  middleOf(cell, out);
  out.x += i / 2 * 0.94;
  out.z -= j * CELL / 2 * 0.94;
  return { at: out, turned: side === "l" || side === "r" };
}
const RAIL_SIDE = { l: "left", r: "right", f: "front", b: "back" };
// 貼著漂浮物的邊不裝圍欄，那裡是走過來的路
const atShip = (cell, side) => { const [i, j] = cell.split(",").map(Number); return (side === "b" && j === 0 && Math.abs(i) <= 3) || (side === "r" && i === -5 && j < 0); };
const beside = (cell) => { const [i, j] = cell.split(",").map(Number); return [`${i - CELL},${j}`, `${i + CELL},${j}`, `${i},${j - 1}`, `${i},${j + 1}`]; };

export function createGarden(home, game) {
  const { state } = game;
  const group = new THREE.Group(), slabs = new THREE.Group(), spot = new THREE.Vector3();
  home.group.add(group);
  group.add(slabs);

  /* ---------- 琥珀：掛在旅人伸手拿得到的枝頭 ---------- */
  // 第四顆要學會「結實的枝頭」才會長
  const drops = [[1.15, 2.05, 0.75], [-0.95, 2.2, 1.05], [0.35, 2.35, 1.4], [-1.45, 2.1, 0.1]].map(([x, y, z], i) => {
    const drop = amber(), stem = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 1.1, 4).translate(0, 0.95, 0), new THREE.MeshBasicMaterial({ color: 0x8a6528 }));
    drop.group.add(stem);
    drop.group.position.set(TREE.x + x, y, TREE.z + z);
    drop.size = i < state.amber.ripe ? 1 : 0;
    group.add(drop.group);
    return drop;
  });

  /* ---------- 符文：找到幾個，樹幹旁邊就繞著幾個 ---------- */
  const runes = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.15).scale(0.6, 1.3, 0.6), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x7ff0ff).multiplyScalar(1.5) }), 10), one = new THREE.Object3D();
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
    const big = item === "sapling" && state.grown.includes(cell), thing = big ? MODELS.bigtree(randomFrom(cell.split(",").reduce((n, c) => n * 31 + +c, 97) >>> 0)) : MODELS[item](), at = middleOf(cell);
    if (item === "bowl") thing.tank = state.deco.find((d) => d.cell === cell);
    if (item === "seed") thing.plot = state.crops.find((c) => c.cell === cell);
    thing.group.position.copy(at);
    group.add(thing.group);
    const block = item !== "rug" && item !== "seed" ? { x0: at.x, z0: at.z, x1: at.x, z1: at.z, y0: DECK, y1: DECK + 1.6, r: 0.3 } : null;
    if (block) home.walls.push(block);
    things.set(cell, { ...thing, item, block, big, size: born ? 0 : 1 });
  }
  function drop(cell) {
    const thing = things.get(cell);
    group.remove(thing.group);
    thing.group.traverse((o) => { if (o.isInstancedMesh) o.dispose(); else o.geometry?.dispose(); }); // 葉子的形狀是共用的
    if (thing.block) home.walls.splice(home.walls.indexOf(thing.block), 1);
    things.delete(cell);
  }
  // 圍欄：照規則那邊的清單，多的裝上、少的拆掉
  const rails = new Map();
  function railAll(born) {
    for (const [edge, rail] of rails) if (!state.fences.includes(edge)) {
      group.remove(rail.group);
      rail.group.traverse((o) => o.geometry?.dispose());
      home.walls.splice(home.walls.indexOf(rail.wall), 1);
      rails.delete(edge);
    }
    for (const edge of state.fences) if (!rails.has(edge) && ALL.includes(edge.split("/")[0])) {
      const [cell, side] = edge.split("/"), rail = fence(undefined, [RAIL_SIDE[side]]), at = middleOf(cell, rail.group.position), [{ x0, z0, x1, z1, r }] = rail.walls;
      rail.size = born ? 0 : 1;
      rail.wall = { x0: at.x + x0, z0: at.z + z0, x1: at.x + x1, z1: at.z + z1, y0: DECK, y1: DECK + 0.9, r };
      group.add(rail.group);
      home.walls.push(rail.wall);
      rails.set(edge, rail);
    }
  }
  const house = createHouse(home, game, group, { middleOf, cellAt });
  function restore() {
    layAll();
    railAll();
    house.sync();
    shelter(state.roofs);
    for (const cell of state.saplings) put(cell, "sapling");
    for (const { cell, item } of state.deco) put(cell, item);
    for (const { cell } of state.crops) put(cell, "seed");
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
  const PUT = new THREE.Color(0xffd48a), TAKE = new THREE.Color(0xff8f7a);
  const ghost = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: PUT.clone(), transparent: true, opacity: 0.5, depthWrite: false }));
  ghost.visible = false;
  group.add(ghost);
  const mine = () => state.plates.filter((c) => ALL.includes(c));
  const roomFor = (item) => (!ITEMS[item] ? []
    : ITEMS[item].wall ? mine().flatMap((c) => Object.keys(SIDES).map((side) => `${c}/${side}`).filter(game.canWall))
    : item === "roof" ? mine().filter(game.canRoof)
    : ITEMS[item].edge
    ? state.plates.filter((c) => ALL.includes(c)).flatMap((c) => Object.keys(SIDES).filter((side) => !atShip(c, side) && game.canFence(`${c}/${side}`)).map((side) => `${c}/${side}`))
    : item === "plate"
    ? ALL.filter((c) => !state.plates.includes(c) && (ROOTS.includes(c) || beside(c).some((n) => state.plates.includes(n))))
    : state.plates.filter((c) => ALL.includes(c) && !things.has(c) && !((item === "sapling" || ITEMS[item].tall) && state.roofs.includes(c))));
  // 拆得掉的東西：{ what, where, item, at, size }，前三個交給 game.takeDown
  function taken() {
    const list = [];
    for (const { edge, item, mid, along } of house.walls.values()) list.push({ what: "wall", where: edge, item, at: [mid.x, DECK + 1.2, mid.z], size: along === "x" ? [2.05, 2.5, 0.4] : [0.4, 2.5, 2.05] });
    for (const edge of rails.keys()) { const { at, turned } = edgeOf(edge, spot); list.push({ what: "fence", where: edge, item: "fence", at: [at.x, DECK + 0.45, at.z], size: turned ? [0.25, 1, 2] : [2, 1, 0.25] }); }
    for (const cell of house.roofs.keys()) { const { x, z } = middleOf(cell, spot); list.push({ what: "roof", where: cell, item: "roof", at: [x, DECK + 2.8, z], size: [2.1, 1, 2.1] }); }
    for (const [cell, { item, big }] of things) { const { x, z } = middleOf(cell, spot); list.push({ what: "thing", where: cell, item, big, at: [x, DECK + (big ? 1.2 : 0.5), z], size: item === "rug" ? [1.9, 0.15, 1.9] : [1.2, big ? 2.6 : 1.2, 1.2] }); }
    return list;
  }

  // 種下樹苗時，一道光從樹苗連到主樹
  const link = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: 0xffc46b, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  link.frustumCulled = false;
  group.add(link);
  let linked = 9;
  function connect(cell, high) { // high：光從多高的地方出發
    const a = middleOf(cell).setY(DECK + high), b = TREE.clone().setY(DECK + 1.4), m = a.clone().lerp(b, 0.5).setY(DECK + 2.6);
    link.geometry.dispose();
    link.geometry = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, m, b), 32, 0.05, 6);
    linked = 0;
  }

  function aimAtBuilt(eye, way) { // 要拆的是離畫面中央最近的那一樣
    const from = home.group.worldToLocal(eye.clone()), to = home.group.worldToLocal(eye.clone().add(way)).sub(from);
    let best = null, least = 0.6;
    for (const one of taken()) {
      const away = spot.set(...one.at).sub(from), far = away.length(), off = away.angleTo(to);
      if (far < 14 && off + far * 0.004 < least) { least = off + far * 0.004; best = one; }
    }
    for (const { line } of frames) line.visible = false;
    ghost.visible = !!best;
    if (best) {
      ghost.position.set(...best.at);
      ghost.scale.set(...best.size);
      ghost.material.color.copy(TAKE);
    }
    return best;
  }

  return {
    // item 現在可以放在哪些格子
    roomFor, taken, covers: house.covers,
    see: house.see,
    // 拆掉一樣東西以後，照規則那邊的清單重新擺
    removed() {
      const used = new Set([...state.saplings, ...[...state.deco, ...state.crops].map((d) => d.cell)]);
      for (const cell of [...things.keys()]) if (!used.has(cell)) drop(cell);
      railAll();
      house.sync();
      shelter(state.roofs);
    },
    // 建造模式：item 是手上的東西，沒有就關掉。eye、way 是鏡頭的位置和方向（世界座標）。回傳瞄準的格子
    aim(item, eye, way) {
      if (item === "undo") return aimAtBuilt(eye, way);
      const cells = item ? roomFor(item) : [], edges = ITEMS[item]?.edge, whole = edges ? cells.map((e) => e.split("/")[0]) : cells;
      for (const { cell, line } of frames) line.visible = whole.includes(cell);
      let best = null, least = Infinity;
      if (cells.length) {
        const from = home.group.worldToLocal(eye.clone()), to = home.group.worldToLocal(eye.clone().add(way)).sub(from);
        const high = item === "roof" && to.y > 0.05 ? DECK + 2.5 : DECK, far = Math.abs(to.y) > 0.02 && (high - from.y) / to.y > 0 ? Math.min((high - from.y) / to.y, 30) : 12; // 抬頭時，看著的是屋頂的高度
        from.addScaledVector(to, Math.max(far, 0));
        for (const cell of cells) {
          const { x, z } = edges ? edgeOf(cell, spot).at : middleOf(cell, spot), d = Math.hypot(x - from.x, z - from.z); // 兩格中間的牆，算在看著的那一格
          if (d < least) { least = d; best = cell; }
        }
      }
      ghost.visible = !!best;
      if (best) {
        const turned = edges && edgeOf(best, ghost.position).turned, tall = ITEMS[item].wall ? 2.4 : edges ? 0.9 : item === "roof" ? 0.6 : 0.12;
        if (!edges) middleOf(best, ghost.position);
        ghost.position.y += edges ? tall / 2 : item === "roof" ? 2.75 : 0.08;
        ghost.scale.set(edges && turned ? 0.19 : 1.9, tall, edges && !turned ? 0.19 : 1.9);
        ghost.material.color.copy(PUT);
      }
      return best;
    },
    laid() { layAll(); railAll(); },
    planted(cell, item) {
      if (ITEMS[item].wall || item === "roof") house.sync(true);
      if (ITEMS[item].edge) return railAll(true); // 換成牆的地方，圍欄要拆掉
      if (item === "roof") return shelter(state.roofs);
      put(cell, item, true);
      if (item === "sapling") connect(cell, 0.5);
    },
    // 樹苗長大：換成大樹的模型，從樹苗那麼高慢慢長
    grown(cell) {
      drop(cell);
      put(cell, "sapling", true);
      connect(cell, 1.1);
    },
    // docked：正靠著島
    update(t, dt, docked) {
      const k = 1 - Math.exp(-dt * 3), was = reach > 0.7;
      reach = Math.min(1, Math.max(0, reach + (docked ? dt : -dt) * 1.4));
      if (was !== reach > 0.7) was ? home.decks.splice(home.decks.indexOf(PLANK), 1) : home.decks.push(PLANK);
      plank.visible = reach > 0;
      plank.position.set(EDGE_X + 0.45 - 1.6 * (1 - THREE.MathUtils.smoothstep(reach, 0, 1)), DECK + 0.02 - 0.16 * (1 - reach), -1.2);
      lit = Math.min(state.read.length, lit + dt * 0.7);
      runes.count = state.done.finale ? 0 : Math.ceil(lit); // 結束後，符文都到樹頂的光環上了
      for (let i = 0; i < runes.count; i++) {
        const a = t * 0.16 + i / 10 * Math.PI * 2;
        one.position.set(TREE.x + Math.cos(a) * 1.7, DECK + 2.35 + Math.sin(t * 0.8 + i * 1.7) * 0.09, TREE.z + Math.sin(a) * 1.7);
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
        const { plot } = thing, full = !plot ? 1 : plot.wait === null ? 0 : 1 - plot.wait / RULES.cropTime; // 作物照規則那邊的進度長
        thing.size += (full - thing.size) * k * (thing.big ? 0.22 : 0.4);
        if (Math.abs(full - thing.size) < 0.004) thing.size = full;
        thing.wet?.(plot?.wait !== null);
        if (thing.tank && thing.shown !== thing.tank.fish.length) { // 放了一隻進去
          thing.shown = thing.tank.fish.length;
          thing.show(thing.tank.fish.map((f) => FISH.indexOf(f)));
        }
        if (thing.grow) thing.grow(thing.size);
        else thing.group.scale.setScalar(Math.max(thing.size, 0.001));
        thing.update(t);
      }
      for (const rail of rails.values()) if (rail.size < 1) {
        rail.size = Math.min(1, rail.size + (1.02 - rail.size) * k);
        rail.group.scale.y = Math.max(rail.size, 0.001);
      }
      linked += dt;
      link.material.opacity = Math.max(0, Math.sin(Math.min(linked / 3.5, 1) * Math.PI)) * 0.8;
      link.visible = linked < 3.5;
    },
  };
}
