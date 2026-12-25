// 島上的聚落：用「文明素材組合」（culture/）的部位蓋。三個風格各有固定的文明，遠遠看到屋頂和旗就分得出是哪一種
// 換長相改 FACTIONS。部位名稱見 culture/mix.js 的 MIX_SLOTS，樣式見同一個檔案的 FORMS
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { Build, PALETTE as P, TAU, randomFrom } from "../drift/models/kit.js";
import { rod } from "../drift/models/alive.js";
import { MIX_SLOTS, assemble } from "../culture/mix.js";
import { CULTURES } from "../culture/cultures.js";
import { geometryOf, loadModels } from "../culture/parts.js";
import { MATERIAL } from "../culture/material.js";
import { DRY, GLOW } from "./dry.js";

const MOST = 40000; // 一座島最多幾個三角形
const STAIR = 1.9;  // culture/ 的基座，正面台階往外伸多遠、有多寬
const STAIR_WIDE = 2.9, STEP = 0.24, TREAD = 0.36, MOST_STEPS = 14;
const all = (culture, other = {}) => ({ ...Object.fromEntries(MIX_SLOTS.map((slot) => [slot, culture])), ...other });

/*
  slots  每個部位用哪個文明，可以給好幾組，每棟挑一組
  main   主建築的樣式，由大到小。放不下或三角形太多就換下一個
  small  旁邊的小屋
  ruin   殘破程度 0 到 100
  flag   旗上的記號。三種形狀不同，不只靠顏色分
*/
export const FACTIONS = {
  heavy: { name: "厚重", slots: [all("teutonic", { crown: "medpunk", roof: "medpunk", door: "medpunk" }), all("medpunk", { base: "teutonic", window: "teutonic", column: "teutonic" })],
    main: [{ form: "terrace", wide: 3, floors: 2 }, { form: "house", wide: 3, deep: 2, floors: 1 }, { form: "tower", floors: 2 }, { form: "house", wide: 1, deep: 1, floors: 1 }],
    small: [{ form: "tower", floors: 2 }, { form: "house", wide: 1, deep: 1, floors: 1 }], ruin: 0, flag: "blade", color: 0xff7a2e, cloth: 0xa8322a },
  light: { name: "輕巧", slots: [all("astral", { wall: "hyperborea" }), all("hyperborea", { roof: "astral", base: "astral", door: "astral" })],
    main: [{ form: "house", wide: 3, deep: 1, floors: 2 }, { form: "house", wide: 3, deep: 1, floors: 1 }, { form: "house", wide: 1, deep: 2, floors: 2 }, { form: "house", wide: 1, deep: 1, floors: 1 }],
    small: [{ form: "house", wide: 1, deep: 1, floors: 2 }, { form: "house", wide: 1, deep: 1, floors: 1 }], ruin: 0, flag: "star", color: 0x7ff4ff, cloth: 0x2c4a8c },
  mixed: { name: "混合", slots: [all("industrial", { window: "maya", roof: "viking", base: "darkfantasy", column: "medpunk" }), all("darkfantasy", { wall: "industrial", door: "maya", roof: "medpunk", crown: "viking" }), all("maya", { wall: "teutonic", window: "industrial", column: "astral", crown: "darkfantasy" })],
    main: [{ form: "house", wide: 3, deep: 2, floors: 2 }, { form: "house", wide: 3, deep: 1, floors: 2 }, { form: "tower", floors: 3 }, { form: "tower", floors: 2 }, { form: "house", wide: 1, deep: 1, floors: 1 }],
    small: [{ form: "tower", floors: 2 }, { form: "house", wide: 1, deep: 1, floors: 2 }, { form: "house", wide: 1, deep: 1, floors: 1 }], ruin: 45, flag: "split", color: 0xff5ad0, cloth: 0x4b3a5a },
};

MATERIAL.userData.toned = true; // 會跟著風格變，見 dry.js 的 dress
MATERIAL.userData.shared = true; // 離開島時不要清掉，下一座島還要用
let ready = false;
// 模型檔另外載入，遊戲不用等。第一座島沒有聚落，漂到第二座以前早就好了
export const settlementReady = loadModels([...new Set(Object.values(FACTIONS).flatMap((f) => f.slots.flatMap(Object.values)))]).then((ids) => (ready = ids.length > 0));

const trianglesOf = (pieces) => pieces.reduce((n, p) => n + geometryOf(p).attributes.position.count / 3, 0);
const spot = new THREE.Object3D(), moved = new THREE.Matrix4();
spot.rotation.order = "YXZ";

// 基座的範圍，從部件的排法算出來。x、z 是一半的長度
function footprint(pieces) {
  let x = 2, z = 2;
  for (const p of pieces) if (p.slot === "base") { x = Math.max(x, Math.abs(p.x) + p.w / 2 + 0.3); z = Math.max(z, Math.abs(p.z) + p.d / 2 + 0.3); }
  return { x, z, r: Math.hypot(x, z) };
}

// 一棟的部件。seed 不同，用的組合和塌的方向就不同
function design(faction, shape, seed) {
  const slots = faction.slots[seed % faction.slots.length];
  const pieces = assemble({ wide: 1, deep: 1, floors: 1, ...shape, slots, skin: null, lit: true, plates: shape.wide > 1, ruin: faction.ruin, seed: 1 + seed % 97, crown: slots.crown, base: slots.base })
    .filter((p) => !p.slot.startsWith("prop")); // 院子裡的東西會浮在斜坡上，不放
  const feet = footing(pieces, 1);
  return { pieces, slots, size: footprint(pieces), triangles: trianglesOf([...pieces, ...feet]) + (MOST_STEPS + 1) * 12 }; // 連石腳和台階一起算
}
// 斜坡上用石腳墊平
function footing(pieces, deep) {
  return pieces.filter((p) => p.slot === "base" && p.y < 0.01).map((p) => ({ ...p, y: -deep, h: deep, w: p.w - 0.4, d: p.d - 0.4, plain: true }));
}

function flag(faction, high = 7.5) {
  const b = new Build(), { color, cloth } = faction, top = high - 0.2;
  b.add(new THREE.CylinderGeometry(0.3, 0.42, 0.35, 7), P.stone, { at: [0, 0.12, 0] });
  rod(b, [0, 0, 0], [0, high, 0], 0.075, P.woodDark, { end: 0.045, top: P.wood });
  rod(b, [-0.15, top - 0.1, 0], [1.5, top, 0], 0.035, P.woodDark, { top: P.wood });
  b.add(new THREE.BoxGeometry(1.25, 2.3, 0.03, 4, 5, 1), cloth, { at: [0.82, top - 1.25, 0], turn: [0.05, 0.08, 0] });
  const mark = (shape, at, turn = 0, scale = [1, 1, 1]) => b.add(shape, color, { at: [0.82 + at[0], top - 1.2 + at[1], 0], turn: [0, 0, turn], scale, glow: true });
  if (faction.flag === "blade") { // 往上的刀刃
    mark(new THREE.CylinderGeometry(0, 0.3, 1.1, 3), [0, 0.25], 0, [1, 1, 0.35]);
    mark(new THREE.BoxGeometry(0.85, 0.12, 0.13), [0, -0.42]);
  } else if (faction.flag === "star") { // 圓環裡的星，像羅盤
    mark(new THREE.TorusGeometry(0.42, 0.045, 5, 24), [0, 0]);
    mark(new THREE.OctahedronGeometry(0.3), [0, 0], 0, [0.45, 1.15, 0.3]);
    mark(new THREE.OctahedronGeometry(0.3), [0, 0], Math.PI / 2, [0.45, 1.15, 0.3]);
  } else for (const s of [-1, 1]) mark(new THREE.OctahedronGeometry(0.42), [s * 0.2, s * 0.22], 0.5, [0.42, 1, 0.25]); // 裂成兩半、對不起來
  b.add(new THREE.OctahedronGeometry(0.13), color, { at: [0, high + 0.15, 0], glow: true });
  return b.group();
}

/*
  分成幾步做，用法和 islands.js 的 island 一樣。單位是公尺，座標是島自己的。
  heightAt(x, z)     地面多高
  free(x, z, r)      那裡放不放得下半徑 r 的東西
  take(x, z, r)      佔下來
  toward             登岸的地方 { x, z }：正門朝那裡看，也盡量蓋在差不多高的地方，靠岸時才看得到。沒給就當作在 -x 那一側
  reach(x, z)        從岸邊走不走得到，可以不給。給了就只蓋在走得到門口的地方
  回傳 { group, walls, room, buildings, triangles }。room 和島的 room 用法一樣，鏡頭才不會鑽進房子
*/
export function* settlement({ seed, faction: id, side, heightAt, free, take, toward, reach }) {
  const group = new THREE.Group(), walls = [], buildings = [], nothing = { group, walls, buildings, triangles: 0, room: (from, way, far) => far };
  const faction = FACTIONS[id];
  if (!faction || !ready) return nothing;
  const random = randomFrom(seed * 131 + 7), goal = toward ?? { x: -side / 2, z: 0 }, level = toward && Number.isFinite(heightAt(goal.x, goal.z)) ? heightAt(goal.x, goal.z) : 0;

  // 從基座的台階往外一階一階接下去，直到碰到地面。回傳每一階 { far, y, foot }，太長就是 null
  function stairs(x, z, turn, size, floor) {
    const s = Math.sin(turn), c = Math.cos(turn), list = [];
    const ground = (far) => { // 這一階底下最低的地面
      const at = [-1, 0, 1].map((u) => heightAt(x + s * far + c * u * STAIR_WIDE / 2, z + c * far - s * u * STAIR_WIDE / 2));
      return Math.min(...at);
    };
    for (let n = 0; n <= MOST_STEPS; n++) {
      const far = size.z + STAIR + n * TREAD, y = floor - (n + 1) * STEP, low = ground(far + TREAD / 2);
      if (!Number.isFinite(low)) return null;
      if (low >= y - 0.06) return list;
      list.push({ far, y, foot: low - 0.5 });
    }
    return null;
  }
  // 找最適合蓋的地方：平、和登岸處差不多高、門口走得到。放不下回傳 null
  function look({ size }, { x: cx, z: cz, near, far }) {
    let best = null;
    for (let t = 0; t < 400; t++) {
      const a = random() * TAU, d = near + Math.sqrt(random()) * (far - near), x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
      if (!free(x, z, size.r * 0.92)) continue;
      const turn = Math.atan2(goal.x - x, goal.z - z) + (random() - 0.5) * 0.5, c = Math.cos(turn), s = Math.sin(turn);
      let low = Infinity, high = -Infinity;
      for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) {
        const y = heightAt(x + c * i / 2 * size.x + s * j / 2 * size.z, z - s * i / 2 * size.x + c * j / 2 * size.z);
        low = Math.min(low, y); high = Math.max(high, y);
      }
      const dx = x + s * (size.z + STAIR), dz = z + c * (size.z + STAIR), door = heightAt(dx, dz);
      if (reach && !reach(dx, dz)) continue;
      const steps = stairs(x, z, turn, size, high - 0.3);
      if (!steps) continue;
      const bad = steps.length * 0.3 + (high - low) + Math.max(0, door - high) * 2 + Math.abs(high - level) * 0.35 + Math.hypot(goal.x - x, goal.z - z) * 0.03;
      if (high - low < 4 && Math.abs(high - level) < 5 && (!best || bad < best.bad)) best = { x, z, turn, low, high, steps, bad };
    }
    return best;
  }

  const parts = [];
  let triangles = 0;
  function build(plan, at) {
    const { x, z, turn, low, high, steps } = at, c = Math.cos(turn), s = Math.sin(turn), floor = high - 0.3, deep = Math.ceil((floor - low + 0.6) * 2) / 2; // 半公尺一級，形狀才能重複使用
    for (const p of [...plan.pieces, ...footing(plan.pieces, deep)]) {
      spot.position.set(x + c * p.x + s * p.z, floor + p.y, z - s * p.x + c * p.z);
      spot.rotation.set(p.tilt?.[0] ?? 0, p.turn + turn, p.tilt?.[1] ?? 0);
      spot.scale.setScalar(p.size);
      spot.updateMatrix();
      const g = geometryOf(p).clone().applyMatrix4(moved.copy(spot.matrix));
      triangles += g.attributes.position.count / 3;
      parts.push(g);
    }
    const { size } = plan, out = size.z + STAIR + steps.length * TREAD;
    if (steps.length) {
      const { trim, second } = CULTURES[plan.slots.base].colors, b = new Build(), tone = [trim, second].map((c) => new THREE.Color(c).getHex());
      const block = (from, to, y, foot) => b.add(new THREE.BoxGeometry(STAIR_WIDE, y - foot, to - from), tone[1], { at: [0, (y + foot) / 2, (from + to) / 2], top: tone[0] });
      block(size.z - 0.5, size.z + STAIR, floor + 0.01, steps[0].foot); // 基座自己的台階底下
      for (const { far, y, foot } of steps) block(far, far + TREAD, y, foot);
      const stair = b.group();
      stair.position.set(x, 0, z);
      stair.rotation.y = turn;
      stair.traverse((o) => { if (o.isMesh) { o.material = DRY; triangles += (o.geometry.index ?? o.geometry.attributes.position).count / 3; } });
      group.add(stair);
    }
    const top = Math.max(...plan.pieces.map((p) => p.y)) + 4;
    const place = (u, v) => [x + c * u + s * v, z - s * u + c * v], w = STAIR_WIDE / 2;
    const edge = [[-size.x, size.z], [-w, size.z], [-w, out], [w, out], [w, size.z], [size.x, size.z], [size.x, -size.z], [-size.x, -size.z]]; // 整圈圍起來，連台階一起，房子還不能進去
    edge.forEach((from, n) => {
      const [x0, z0] = place(...from), [x1, z1] = place(...edge[(n + 1) % edge.length]);
      walls.push({ x0, z0, x1, z1, y0: low - 3, y1: floor + top, r: 0.1 });
    });
    buildings.push({ x, z, turn, half: size, low, top: floor + top, out, floor });
    take(x, z, size.r);
    take(...place(0, out), 1.2); // 門口留空
  }

  // 主建築：從大的開始試，放得下又不超過上限就用
  let middle = null;
  for (const [n, shape] of faction.main.entries()) {
    const plan = design(faction, shape, seed + n), at = plan.triangles < MOST * 0.7 && look(plan, { x: 0, z: 0, near: 0, far: side * 0.3 });
    yield;
    if (!at) continue;
    build(plan, at);
    middle = at;
    break;
  }
  if (!middle) return nothing;
  yield;

  // 旗：插在正門旁邊
  for (let t = 0; t < 40; t++) {
    const a = middle.turn + (random() - 0.5) * 2.4, d = buildings[0].half.r + 1 + random() * 3, x = middle.x + Math.sin(a) * d, z = middle.z + Math.cos(a) * d;
    if (!free(x, z, 0.5)) continue;
    const pole = flag(faction), y = heightAt(x, z);
    pole.position.set(x, y - 0.1, z);
    pole.rotation.y = middle.turn;
    pole.traverse((o) => {
      if (!o.isMesh) return;
      triangles += (o.geometry.index ?? o.geometry.attributes.position).count / 3;
      o.material = o.castShadow ? DRY : GLOW;
    });
    group.add(pole);
    walls.push({ x0: x, z0: z, x1: x, z1: z, y0: y - 1, y1: y + 7, r: 0.3 });
    take(x, z, 0.5);
    break;
  }

  // 小屋：圍著主建築
  for (let n = 0; n < 3; n++) {
    const start = Math.floor(random() * faction.small.length);
    for (let k = 0; k < faction.small.length; k++) {
      const plan = design(faction, faction.small[(start + k) % faction.small.length], seed + n * 5 + 3);
      if (triangles + plan.triangles > MOST) continue;
      const at = look(plan, { ...middle, near: buildings[0].half.r + plan.size.r * 0.8, far: side * 0.36 });
      if (!at) continue;
      build(plan, at);
      break;
    }
    yield;
  }

  const mesh = new THREE.Mesh(mergeGeometries(parts), MATERIAL);
  mesh.castShadow = mesh.receiveShadow = true;
  group.add(mesh);
  for (const g of parts) g.dispose();
  return {
    group, walls, buildings, triangles,
    room(from, way, far) {
      for (const { x, z, turn, half, low, top, out, floor } of buildings) {
        if (Math.hypot(from.x - x, from.z - z) > far + half.r + out) continue;
        const c = Math.cos(turn), s = Math.sin(turn), inside = (d) => {
          const y = from.y + way.y * d, dx = from.x + way.x * d - x, dz = from.z + way.z * d - z, u = Math.abs(c * dx - s * dz), w = s * dx + c * dz;
          return (y > low && y < top && u < half.x + 0.1 && Math.abs(w) < half.z + 0.1) || (y < floor + 0.9 && y > low - 3 && u < STAIR_WIDE / 2 + 0.1 && w > 0 && w < out + 0.1); // 房子、門口的台階
        };
        if (!inside(0)) for (let d = 0.3; d < far; d += 0.25) if (inside(d)) { far = Math.max(d - 0.3, 0.3); break; }
      }
      return far;
    },
  };
}
