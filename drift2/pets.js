// 動物的畫面：島上走動的、甲板上養的，抓、放、摸的過程。模型在 animals.js，抓放的規則在 game/rules.js，怎麼走在 game/animals.js
//   const pets = createPets(game, home, calm);   calm：使用者要求減少動態
//   pets.enter(isle)、pets.leave(isle)   島做好、移除時各呼叫一次
//   pets.near(player)                    旅人身邊最近的一隻 { wild, kind, order }，沒有就是 null
//   pets.catch(order)、pets.pat(order)   抓、摸；放和收由 update 照 game.state.pets 自己對齊
//   pets.update(dt, t, player)           每一格呼叫
import * as THREE from "three";
import { ANIMALS, createWander } from "./game/animals.js";
import { animal, specimen } from "./animals.js";
import { DECK, EDGE_X, TREE } from "./home.js";

const BODY = 0.4, REACH = 2.4;            // 動物的半徑；旅人離多近算在旁邊
const GROW = 0.9, FLY = 0.7, MELT = 2.2;  // 琥珀包起來、飛進背包、化開，各要幾秒
const AROUND = Array.from({ length: 16 }, (_, i) => i * Math.PI / 8);
const EDGES = [[0, 0], [BODY, 0], [-BODY, 0], [0, BODY], [0, -BODY]];

// 沒有碰到牆、樹、房子
const open = (walls, x, y, z) => walls.every((w) => {
  if (y >= w.y1 || y + 0.6 <= w.y0) return true;
  const dx = w.x1 - w.x0, dz = w.z1 - w.z0, long = dx * dx + dz * dz, k = long ? THREE.MathUtils.clamp(((x - w.x0) * dx + (z - w.z0) * dz) / long, 0, 1) : 0;
  return Math.hypot(x - w.x0 - dx * k, z - w.z0 - dz * k) > w.r + BODY;
});
// 島上能走的地方：腳邊一圈都是平的地面
const onIsle = (isle) => (x, z) => {
  const y = isle.top(x, z);
  return y !== null && EDGES.every(([a, b]) => { const near = isle.top(x + a, z + b); return near !== null && Math.abs(near - y) < 0.3; }) && open(isle.walls, x, y, z);
};
// 漂浮物上能走的地方：一樓的甲板，不上樓梯、不上土堆、不上跳板
const onDeck = (home) => (x, z) => x < EDGE_X - BODY && EDGES.every(([a, b]) => { const y = home.groundAt(x + a, z + b, DECK); return y !== null && Math.abs(y - DECK) < 0.03; }) && open(home.walls, x, DECK, z);

// 島上的動物住在哪裡：煉金台附近最寬敞的一塊。島嶼預覽也用這個
export function animalSpot(isle) {
  const { forge } = isle.spots, ok = onIsle(isle);
  if (!forge) return null;
  let best = null;
  for (let r = 4; r <= 8; r += 0.8) for (const a of AROUND) {
    const x = forge.x + Math.sin(a) * r, z = forge.z + Math.cos(a) * r;
    if (!ok(x, z) || (isle.rune && Math.hypot(x - isle.rune.x, z - isle.rune.z) < 3.4)) continue; // 不要躲在石碑後面
    const wide = AROUND.reduce((n, b) => { let d = 0; while (d < 3 && ok(x + Math.sin(b) * (d + 0.4), z + Math.cos(b) * (d + 0.4))) d += 0.4; return n + d; }, 0) - r;
    if (!best || wide > best.wide) best = { x, y: isle.top(x, z), z, wide };
  }
  return best;
}

export function createPets(game, home, calm = false) {
  const living = new Map(), going = []; // 走動的：第幾座島抓的（或島上的）→ 動物；正被收進琥珀的
  const eye = new THREE.Vector3(), local = new THREE.Vector3(), deck = onDeck(home);
  let shown = "", built = 0; // 甲板上現在有誰；甲板上有幾樣擋路的東西

  // 走過去會不會更靠近別隻動物
  const apart = (one, x, z) => [...living.values()].every((o) => { if (o === one || o.place !== one.place) return true; const far = Math.hypot(o.walk.x - x, o.walk.z - z); return far > 1 || far > Math.hypot(o.walk.x - one.walk.x, o.walk.z - one.walk.z); });

  function add(order, kind, place, at, ok, near, wild) {
    const body = animal(kind, order), one = { ok, order, kind, place, wild, body, happy: 0, glad: 0, seen: 0, near, floor: (x, z) => (place === home ? DECK : place.top(x, z)), walk: createWander({ ...at, yaw: Math.random() * 6, pace: ANIMALS[kind].pace, near, ok: (x, z) => ok(x, z) && (!one.walk || apart(one, x, z)) }) };
    place.group.add(body.group);
    living.set(order, one);
    body.group.rotation.order = "YXZ";
    set(one, 1);
    return one;
  }
  // 站到地面上。四隻腳的要順著坡度傾斜，soft 是這一格轉過去多少
  function set({ kind, body: { group }, walk, floor }, soft) {
    const y = floor(walk.x, walk.z) ?? group.position.y, sin = Math.sin(walk.yaw) * 0.2, cos = Math.cos(walk.yaw) * 0.2;
    const rise = (x, z) => Math.atan2((floor(walk.x + x, walk.z + z) ?? y) - (floor(walk.x - x, walk.z - z) ?? y), 0.4);
    group.position.set(walk.x, y, walk.z);
    group.rotation.y = walk.yaw;
    if (kind === "ray") return;
    group.rotation.x += (-rise(sin, cos) - group.rotation.x) * soft;
    group.rotation.z += (rise(cos, -sin) - group.rotation.z) * soft;
  }
  function drop(thing) { // 移除模型。共用的材質不要丟掉
    thing.group.removeFromParent();
    thing.group.traverse((o) => { if (!o.userData.keep) o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); if (o.material && !o.material.userData.shared) o.material.dispose(); });
  }
  function remove(order) {
    const one = living.get(order);
    if (!one) return;
    living.delete(order);
    drop(one.body);
    if (one.amber) drop(one.amber);
  }
  // 甲板上找一個能站的地方：先找旅人面前，再找樹的四周
  function free(player) {
    const spots = [];
    if (player?.place === home) for (const r of [1.5, 2.2, 3]) for (const a of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.4, -2.4, 3.1]) spots.push([player.at.x - Math.sin(player.yaw + a) * r, player.at.z - Math.cos(player.yaw + a) * r]);
    const turn = Math.random() * 6;
    for (const r of [3, 2.6, 3.5, 4]) for (const a of AROUND) spots.push([TREE.x + Math.sin(a + turn) * r, TREE.z + Math.cos(a + turn) * r]);
    const [x, z] = spots.find(([x, z]) => deck(x, z) && [...living.values()].every((o) => o.place !== home || Math.hypot(o.walk.x - x, o.walk.z - z) > 1)) ?? spots.find(([x, z]) => deck(x, z)) ?? [0, 0];
    return { x, z };
  }
  function sync(player) { // 照規則那邊的清單，把甲板上的動物補齊或收走
    const now = game.petsAt("deck"), text = now.map((p) => p.order).join();
    if (text === shown) return;
    const first = !shown && !player;
    shown = text;
    for (const [order, one] of living) if (!one.wild && !now.some((p) => p.order === order)) remove(order);
    for (const { order, kind } of now) if (!living.has(order)) {
      const one = add(order, kind, home, free(player), deck, { x: TREE.x, z: TREE.z, r: 4.5 }, false);
      if (first) continue; // 剛打開遊戲時，牠們本來就在
      one.amber = specimen(kind, order);
      one.amber.group.position.copy(one.body.group.position);
      one.amber.group.rotation.copy(one.body.group.rotation);
      home.group.add(one.amber.group);
      one.body.group.visible = false;
      one.melt = 0;
    }
  }
  // 腳下被蓋了東西：移到旁邊最近的空位
  function clear() {
    if (built === home.walls.length) return;
    built = home.walls.length;
    for (const { place, walk } of living.values()) {
      if (place !== home || deck(walk.x, walk.z)) continue;
      for (let r = 0.3; r < 4; r += 0.3) {
        const a = AROUND.find((a) => deck(walk.x + Math.sin(a) * r, walk.z + Math.cos(a) * r));
        if (a === undefined) continue;
        walk.x += Math.sin(a) * r;
        walk.z += Math.cos(a) * r;
        break;
      }
    }
  }
  sync(null);

  return {
    enter(isle) {
      const kind = game.animalAt(isle.order), at = kind && animalSpot(isle);
      if (at) add(isle.order, kind, isle, at, onIsle(isle), { x: at.x, z: at.z, r: 3 }, true);
    },
    leave(isle) { if (living.get(isle.order)?.wild) remove(isle.order); },
    near(player) {
      if (!player.grounded) return null;
      let best = null;
      for (const one of living.values()) {
        if (one.place !== player.place || one.amber || Math.abs(player.at.y - one.body.group.position.y) > 1.2) continue;
        const far = Math.hypot(one.walk.x - player.at.x, one.walk.z - player.at.z);
        if (far < (one.wild ? REACH : 1.7) && (!best || far < best.far)) best = { far, one };
      }
      return best && best.one;
    },
    catch(order) { // 琥珀從腳邊長出來包住牠，再飛進背包
      const one = living.get(order);
      if (!one) return;
      living.delete(order);
      one.amber = specimen(one.kind, order);
      one.amber.group.position.copy(one.body.group.position);
      one.amber.group.rotation.copy(one.body.group.rotation);
      one.amber.melt(1);
      one.place.group.add(one.amber.group);
      drop(one.body);
      going.push({ ...one, age: 0, from: one.amber.group.position.clone() });
    },
    pat(order) { // 還在開心就不用再算一次
      const one = living.get(order);
      if (!one || one.glad > 0.6) return false;
      one.glad = 2;
      return true;
    },
    get size() { return living.size; },
    get deck() { return [...living.values()].filter((o) => o.place === home && !o.amber).map((o) => o.body.group.position); }, // 甲板上每一隻在哪裡，門要替牠們開
    update(dt, t, player) {
      sync(player);
      clear();
      for (const one of living.values()) {
        if (one.amber) { // 琥珀化開
          one.melt = Math.min(1, one.melt + dt / MELT);
          one.amber.melt(one.melt);
          if (one.melt < 1) continue;
          drop(one.amber);
          one.amber = null;
          one.body.group.visible = true;
          one.glad = 1.5;
        }
        const here = one.place === player.place && !player.back;
        if (here) one.place.group.worldToLocal(local.copy(player.world));
        const dx = one.walk.x - local.x, dz = one.walk.z - local.z, far = here ? Math.hypot(dx, dz) : Infinity, close = far < REACH + 0.6;
        // 島上的一直看著旅人；家裡的看幾秒就去忙自己的，過一陣子再看
        one.seen = one.wild || one.glad ? 0 : close ? (one.seen + dt) % 16 : Math.max(0, one.seen - dt);
        const stay = close && (one.wild || (far < 2 && one.seen < 5));
        one.walk.update(dt, stay ? local : null);
        if (far < 0.7 && far > 0.01) { // 旅人走過來了，讓開一點
          const x = local.x + dx / far * 0.7, z = local.z + dz / far * 0.7;
          if (one.ok(x, z)) { one.walk.x += (x - one.walk.x) * Math.min(1, dt * 8); one.walk.z += (z - one.walk.z) * Math.min(1, dt * 8); }
        }
        one.glad = Math.max(0, one.glad - dt);
        one.happy = THREE.MathUtils.damp(one.happy, one.glad ? 1 : 0, 5, dt);
        set(one, 1 - Math.exp(-dt * 8));
        one.body.update(dt, t, { pace: one.walk.pace, happy: one.happy * (calm ? 0.3 : 1), look: close ? eye.copy(player.world).setY(player.world.y + 1.5) : null });
      }
      for (let i = going.length - 1; i >= 0; i--) {
        const one = going[i];
        one.age += dt;
        one.amber.melt(1 - Math.min(1, one.age / GROW));
        const k = THREE.MathUtils.smootherstep(one.age, GROW, GROW + FLY);
        if (k > 0) {
          one.place.group.worldToLocal(local.copy(player.world).setY(player.world.y + 1.1));
          if (!calm) one.amber.group.position.lerpVectors(one.from, local, k); // 減少動態時在原地變小
          one.amber.group.scale.setScalar(Math.max(0.01, 1 - k * 0.95));
        }
        if (k >= 1) { drop(one.amber); going.splice(i, 1); }
      }
    },
  };
}
