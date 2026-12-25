// 自己蓋的屋子：照規則那邊的清單擺出牆、窗、門和屋頂。長相在 props/house.js，規則在 game/house.js
//   sync(born)            清單變了就呼叫。born：新的那些從地上長出來
//   see(dt, { ... })      每一格呼叫：擋在鏡頭和旅人中間的牆矮下去、屋頂淡掉；有人走近門就打開
//   covers(x, z)          這裡有沒有屋頂，漂浮物的座標。下雨時用
import * as THREE from "three";
import { randomFrom } from "../drift/models/kit.js";
import { SIDES, nearRoofs, nextTo } from "./game/house.js";
import { DECK } from "./home.js";
import { ROOF_HIGH, WALL_HIGH, fadeRoofs, roof, wall } from "./props/house.js";

const TURN = { f: 0, l: Math.PI / 2, b: Math.PI, r: -Math.PI / 2 }, OUT = 0.07; // 牆往外移一點，剛好在兩格正中間
const LOW = 0.13, FAINT = 0.45; // 讓開時牆剩多高；正在蓋屋頂時，頭上的屋頂多淡
const DOOR = 1.45;              // 離門多近就打開
const dice = (text) => randomFrom([...text].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7) >>> 0);

export function createHouse(home, game, parent, { middleOf, cellAt }) {
  const { state } = game, walls = new Map(), roofs = new Map(), rooms = new Map(), spot = new THREE.Vector3(), eye = new THREE.Vector3(), body = new THREE.Vector3(), aim = new THREE.Vector3();
  let solid = 1;

  // 牆的中間、轉多少
  function placeOf(edge, out = new THREE.Vector3()) {
    const [cell, side] = edge.split("/"), [i, j] = SIDES[side];
    middleOf(cell, out);
    out.x += i / 2 * OUT;
    out.z -= j * OUT;
    return { at: out, turn: TURN[side], mid: { x: out.x + i / 2 * 0.93, z: out.z - j * 0.93 }, along: i ? "z" : "x" };
  }
  function drop(node) {
    parent.remove(node);
    node.traverse((o) => { o.geometry?.dispose(); if (o.material && !o.material.userData.shared) o.material.dispose(); });
  }
  function sync(born) {
    for (const [key, one] of walls) if (!state.walls.some((w) => `${w.edge} ${w.item}` === key)) {
      drop(one.group);
      for (const w of one.blocks) home.walls.splice(home.walls.indexOf(w), 1);
      walls.delete(key);
    }
    for (const { edge, item } of state.walls) {
      const key = `${edge} ${item}`;
      if (!walls.has(key)) {
        const made = wall(item, dice(key)), { at, turn, mid, along } = placeOf(edge), c = Math.cos(turn), s = Math.sin(turn);
        made.group.position.copy(at);
        made.group.rotation.y = turn;
        parent.add(made.group);
        const lines = item === "door" ? [...made.walls, { ...made.walls[0], x0: made.walls[0].x1, x1: made.walls[1].x0, up: 1.95 }] : made.walls; // 門的上面也擋住，人走得過去，跳高時過不去
        const blocks = lines.map(({ x0, z0, x1, z1, r, up = 0 }) => ({ x0: at.x + x0 * c + z0 * s, z0: at.z - x0 * s + z0 * c, x1: at.x + x1 * c + z1 * s, z1: at.z - x1 * s + z1 * c, y0: DECK + up, y1: DECK + 9, r })); // 比牆高很多：亂流時跳得比牆高，才不會從屋頂掉進屋裡
        home.walls.push(...blocks);
        walls.set(key, { ...made, blocks, edge, item, mid, along, size: born ? 0 : 1, low: 0, ajar: 0, wide: false });
      }
      const [cell, side] = edge.split("/");
      walls.get(key).light(state.roofs.includes(cell) || state.roofs.includes(nextTo(cell, side)) ? 1 : 0.12); // 有屋頂的房間才點燈
    }
    // 屋頂的形狀看鄰居，鄰居變了就重做
    for (const [cell, one] of roofs) if (!state.roofs.includes(cell) || one.near !== JSON.stringify(nearRoofs(state.roofs, cell))) { drop(one.group); roofs.delete(cell); }
    for (const cell of state.roofs) if (!roofs.has(cell)) {
      const near = nearRoofs(state.roofs, cell), made = roof(near, dice(cell));
      middleOf(cell, made.group.position);
      parent.add(made.group);
      roofs.set(cell, { ...made, near: JSON.stringify(near) });
    }
    fadeRoofs(roofs.values(), solid);
    // 連在一起的屋頂是同一間，記下每一間的中間，燈亮在那裡
    rooms.clear();
    for (const first of state.roofs) if (!rooms.has(first)) {
      const cells = [first], middle = new THREE.Vector3();
      for (const cell of cells) for (const side of Object.keys(SIDES)) { const next = nextTo(cell, side); if (state.roofs.includes(next) && !cells.includes(next)) cells.push(next); }
      for (const cell of cells) { middle.add(middleOf(cell, spot)); rooms.set(cell, middle); }
      middle.divideScalar(cells.length).y = DECK + 2.25;
    }
  }
  const covers = (x, z) => state.roofs.includes(cellAt(x, z));

  // 從旅人（或要蓋的地方）看向鏡頭的這條線，有沒有穿過這道牆。side：往旁邊移多少，旅人的左右也要看得到
  function crosses({ mid, along }, side, body) {
    const dx = eye.x - body.x, dz = eye.z - body.z, long = Math.hypot(dx, dz) || 1, x = body.x - dz / long * side, z = body.z + dx / long * side;
    const [from, way, line, start, slide, middle] = along === "x" ? [z, dz, mid.z, x, dx, mid.x] : [x, dx, mid.x, z, dz, mid.z];
    const k = (line - from) / way;
    return k > -0.02 && k < 1 && Math.abs(start + slide * k - middle) < 1.05 && body.y + (eye.y - body.y) * k < DECK + WALL_HIGH + 0.25;
  }
  function overhead(body) { // 屋頂有沒有擋住
    if (covers(body.x, body.z)) return true;
    for (let k = 0.05; k < 1; k += 0.05) {
      spot.lerpVectors(body, eye, k);
      if (spot.y > DECK + WALL_HIGH - 0.1 && spot.y < DECK + WALL_HIGH + ROOF_HIGH + 0.3 && covers(spot.x, spot.z)) return true;
    }
    return false;
  }

  return {
    sync, covers, placeOf, walls, roofs,
    // from：鏡頭的世界座標。at：旅人在漂浮物上的位置，不在上面就是 null。clear：要不要讓開（第一人稱和自由鏡頭不用）
    // hand、cell：建造時手上的東西和瞄準的地方，那裡也要看得到。others：動物的位置。knock(open)：門開始打開或關上
    see(dt, { from, at, clear, hand, cell, others = [], knock, calm }) {
      home.inside = (at && Math.abs(at.y - DECK) < 1.5 && rooms.get(cellAt(at.x, at.z))) || null;
      if (!walls.size && !roofs.size) return;
      const quick = 1 - Math.exp(-dt * 9);
      clear &&= !!at;
      if (clear) {
        home.group.worldToLocal(eye.copy(from));
        body.copy(at).y += 1.1;
      }
      const aimed = typeof cell === "string" && hand !== "roof";
      if (aimed) (cell.includes("/") ? aim.set(placeOf(cell, aim).mid.x, 0, placeOf(cell).mid.z) : middleOf(cell, aim)).setY(DECK + 0.6);
      for (const one of walls.values()) {
        const hide = clear && ([0, 0.65, -0.65].some((side) => crosses(one, side, body)) || (aimed && one.edge !== cell && crosses(one, 0, aim))), was = one.group.scale.y;
        one.low += (hide - one.low) * (calm ? 1 : quick); // 減少動態時直接變矮
        if (Math.abs(hide - one.low) < 0.003) one.low = +hide;
        one.size = Math.min(1, one.size + (1.02 - one.size) * quick * 0.5);
        const now = one.size * (1 - (1 - LOW) * one.low);
        if (now !== was) one.group.scale.y = Math.max(now, 0.001);
        if (!one.open) continue;
        const near = [at, ...others].some((p) => p && Math.abs(p.y - DECK) < 1.4 && Math.hypot(p.x - one.mid.x, p.z - one.mid.z) < DOOR + (one.wide ? 0.25 : 0));
        if (near !== one.wide) {
          one.wide = near;
          if (at && Math.hypot(at.x - one.mid.x, at.z - one.mid.z) < 3) knock?.(near); // 動物自己進出時不出聲
        }
        one.ajar += (near - one.ajar) * (calm ? 1 : 1 - Math.exp(-dt * 6));
        one.open(one.ajar);
      }
      const want = clear && overhead(body) ? (hand === "roof" ? FAINT : 0) : clear && aimed && overhead(aim) ? 0.2 : 1, before = solid;
      solid += (want - solid) * quick;
      if (Math.abs(want - solid) < 0.004) solid = want;
      if (solid !== before) fadeRoofs(roofs.values(), solid);
    },
  };
}
