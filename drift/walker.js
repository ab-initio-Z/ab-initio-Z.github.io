// 旅人的移動：在木筏和陸地上走路、跳躍，掉進水裡後游泳、下潛，再爬上木筏或岩壁
import * as THREE from "three";
import { SOLIDS } from "./models/raft.js";

const WALK = 3.4; // 每秒幾公尺
const SWIM = 6;
const RISE = 4;
const JUMP = 5.4;
const GRAVITY = 14;
const WIDE = 0.25; // 身體半徑
const TALL = 1.5; // 比實際矮一點，才進得了小屋的門
const STEP = 0.32; // 可以直接踏上去的高度
const FLOAT = -1.25; // 浮在水面時腳底的高度，頭在水上
const LOWEST = -45;
const HULL = { x: 3.5, z: 4.1, bottom: -0.45, top: 0.45 };
const CLIMB = 0.6; // 爬上木筏花幾秒
const REACH = 7.4; // 從水面最高可以攀上多高的岩壁
const DOWN = new THREE.Vector3(0, -1, 0);
const UP = new THREE.Vector3(0, 1, 0);
export const EYES = 1.56;

const turnTo = (from, to, rate) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * rate;
const touches = (s, x, z) => x > s[0] - WIDE && x < s[1] + WIDE && z > s[4] - WIDE && z < s[5] + WIDE;
const blocked = (x, y, z, step = 0) => SOLIDS.some((s) => touches(s, x, z) && s[3] > y + step && s[2] < y + TALL);

// 木筏上可以爬上去的空位，不包含小屋裡面
const LANDINGS = [];
for (let x = -3; x <= 3; x += 0.25) {
  for (let z = -3.7; z <= 3.5; z += 0.25) {
    const inHut = x > -3.1 && x < -0.6 && z > -1.5 && z < 2.4;
    if (!inHut && !blocked(x, HULL.top + 0.01, z)) LANDINGS.push([x, z]);
  }
}

export function createWalker(scene, raft) {
  const boat = raft.group;
  const { traveler } = raft;
  const body = traveler.group;
  const at = body.position; // 在木筏上時是相對於木筏的位置，在水裡時是世界座標
  const velocity = new THREE.Vector3();
  const world = new THREE.Vector3();
  const local = new THREE.Vector3();
  const from = new THREE.Vector3();
  const to = new THREE.Vector3();
  const via = new THREE.Vector3(); // 爬的時候先經過這裡
  const probe = new THREE.Vector3();
  const spot = new THREE.Vector3();
  let mode = "deck"; // deck 木筏上、land 陸地或離開木筏的半空中、lift 光柱裡、swim 水裡、climb 正在爬
  const safe = new THREE.Vector3(Infinity, 0, 0);
  let lands = []; // 附近有 footing（可以踩）或 lift（光柱）的東西
  let stand = null; // 正踩著的東西，它起伏時要跟著動
  let standY = 0;
  let stuck = 0; // 卡在岩縫裡多久
  let climbTime = CLIMB;
  let grounded = true;
  let climbing = 0;
  let held = false; // 爬上來後要先放開 Space，才不會馬上又跳起來
  let stride = 0;
  let pace = 0;

  // 離開木筏：位置和速度從相對於木筏換成世界座標
  function leaveBoat() {
    boat.updateMatrixWorld();
    boat.localToWorld(at);
    velocity.applyAxisAngle(UP, boat.rotation.y).add(raft.velocity);
    body.rotation.y += boat.rotation.y;
    scene.add(body);
    mode = "land";
    grounded = false;
    stand = null;
  }

  function board() {
    boat.updateMatrixWorld();
    boat.worldToLocal(at);
    velocity.sub(raft.velocity).applyAxisAngle(UP, -boat.rotation.y);
    body.rotation.y -= boat.rotation.y;
    boat.add(body);
    mode = "deck";
    grounded = false;
    raft.moored = false;
  }

  /* ---------- 陸地：遺跡和殘骸 ---------- */

  // 腳下最高的平面，從 y 往下找
  function floorAt(x, z, y, far, wide = 0.15) {
    let best = null;
    for (const { footing } of lands) {
      if (!footing) continue;
      for (const [dx, dz] of [[0, 0], [wide, 0], [-wide, 0], [0, wide], [0, -wide]]) {
        const hit = footing.cast(probe.set(x + dx, y, z + dz), DOWN, far);
        if (hit && hit.up > 0.55 && (!best || y - hit.distance > best.y)) best = { y: y - hit.distance, footing, inside: hit.inside };
      }
    }
    return best;
  }

  const came = new THREE.Vector3();
  const pushed = new THREE.Vector3();
  function pushOut(low) {
    pushed.copy(at);
    for (const { footing } of lands) footing?.push(at, low, TALL, 0.3);
    return pushed.subVectors(at, pushed);
  }

  // 萬一還是跑進岩石裡，退回上一個安全的位置
  const buried = (p) => lands.some(({ footing }) => footing?.holds(probe.set(p.x, p.y + 0.9, p.z)));
  function stayOut() {
    if (!buried(at)) safe.copy(at);
    else if (at.distanceTo(safe) < 3) {
      at.copy(safe);
      velocity.set(0, Math.min(velocity.y, 0), 0);
    }
  }

  // 面前有沒有爬得上去的平台，高度在 low 到 high 之間。找到時放進 spot
  function findLedge(x, z, low, high) {
    for (const far of at.y < 2.5 ? [0.5, 0.9, 1.4, 2, 2.7, 3.6, 4.5] : [0.5, 0.9, 1.4, 2]) {
      const px = at.x + x * far;
      const pz = at.z + z * far;
      const floor = floorAt(px, pz, at.y + high, high - low, 0.05);
      if (!floor || floor.inside) continue;
      spot.set(px, floor.y, pz);
      const room = probe.copy(spot);
      const x0 = room.x, z0 = room.z;
      for (const { footing } of lands) footing?.push(room, 0.5, TALL, 0.3);
      if (Math.hypot(room.x - x0, room.z - z0) > 0.05 || buried(spot)) continue;
      // 頭上要一路淨空。水邊的岩壁常往外突出，可以先退開一點再往上
      const rise = Math.max(spot.y - at.y, 0.1);
      for (const back of at.y < 2.5 ? [0, 1, 2, 3.5] : [0]) {
        via.set(at.x - x * back, at.y, at.z - z * back);
        probe.set(via.x, at.y + TALL, via.z);
        if (!lands.some(({ footing }) => footing?.cast(probe, UP, rise))) return true;
      }
    }
    return false;
  }

  function climbLedge() {
    from.copy(at);
    to.copy(spot);
    climbing = 0;
    climbTime = Math.max(CLIMB, (to.y - from.y) / 3);
    held = true;
    velocity.set(0, 0, 0);
    mode = "climb";
  }

  const liftHere = () => lands.find(({ lift, x, z }) => lift && Math.hypot(at.x - x - lift.x, at.z - z - lift.z) < lift.radius)?.lift;

  function roam(dt, wantX, wantZ, up) {
    const lift = liftHere();
    if (stand) { // 跟著腳下的東西一起起伏
      at.y += stand.node.position.y - standY;
      standY = stand.node.position.y;
    }
    if (up <= 0) held = false;
    const ease = 1 - Math.exp(-dt * (grounded ? 14 : 3));
    velocity.x += (wantX * WALK - velocity.x) * ease;
    velocity.z += (wantZ * WALK - velocity.z) * ease;
    mode = lift ? "lift" : "land";
    if (lift) {
      velocity.y += (up * 7 - velocity.y) * (1 - Math.exp(-dt * 4));
      if (at.y > lift.top) velocity.y = Math.min(velocity.y, (lift.top - at.y) * 3);
      grounded = false;
    } else {
      if ((grounded || stuck > 0.25) && up > 0 && !held) {
        velocity.y = JUMP;
        grounded = false;
        stuck = 0;
      }
      velocity.y = Math.max(velocity.y - GRAVITY * dt, -30);
    }

    const y = at.y;
    at.addScaledVector(velocity, dt);
    const push = pushOut(0.5);
    const far = push.length();
    let caught = false;
    if (far > 1e-5) {
      push.divideScalar(far);
      const into = velocity.dot(push);
      if (into < 0) velocity.addScaledVector(push, -into);
      caught = push.y > 0.2;
    }

    const step = 0.5; // 階梯和小石塊可以直接踏上去
    const top = Math.max(y, at.y) + step;
    const floor = lift ? null : floorAt(at.x, at.z, top, top - at.y + step);
    if (floor && velocity.y <= 0.01 && at.y - floor.y < (grounded ? step : 0)) {
      at.y = floor.y > at.y ? Math.min(floor.y, at.y + Math.max(dt * 5, -velocity.y * dt)) : floor.y;
      velocity.y = 0;
      grounded = true;
      if (stand !== floor.footing) {
        stand = floor.footing;
        standY = stand.node.position.y;
      }
      stuck = 0;
      raft.moored = true; // 上岸後木筏停在原地等
    } else {
      grounded = false;
      stand = null;
      stuck = caught ? stuck + dt : 0;
    }

    // 在半空中往平台的方向按著 Space，就會攀上去。水邊的岩壁比較高，可以多爬一點
    if (!grounded && !lift && !held && up > 0 && velocity.y < 2.5 && (wantX || wantZ)) {
      const size = Math.hypot(wantX, wantZ);
      if (findLedge(wantX / size, wantZ / size, 0.4, at.y < 2.5 ? 5.5 : 2.4)) return climbLedge();
    }
    boat.updateMatrixWorld();
    boat.worldToLocal(local.copy(at));
    if (Math.abs(local.x) < HULL.x + WIDE && Math.abs(local.z) < HULL.z + WIDE - 0.1 && local.y > 0.1) return board();
    if (at.y < -0.8 && !grounded && !(lift && up > 0)) mode = "swim";
  }

  function climb() {
    boat.worldToLocal(at);
    body.rotation.y -= boat.rotation.y;
    boat.add(body);
    from.copy(at);
    let best = Infinity;
    for (const [x, z] of LANDINGS) {
      const d = Math.hypot(x - at.x, z - at.z);
      if (d < best) [best] = [d, to.set(x, HULL.top, z)];
    }
    via.copy(from);
    climbing = 0;
    climbTime = CLIMB;
    held = true;
    mode = "climb";
  }

  function walk(dt, wantX, wantZ, up) {
    const ease = 1 - Math.exp(-dt * (grounded ? 14 : 3));
    velocity.x += (wantX * WALK - velocity.x) * ease;
    velocity.z += (wantZ * WALK - velocity.z) * ease;
    if (up <= 0) held = false;
    if (grounded && up > 0 && !held) {
      velocity.y = JUMP;
      grounded = false;
    }
    velocity.y -= GRAVITY * dt;

    // 兩個方向分開檢查，碰到牆才會沿著牆滑
    const step = grounded ? STEP : 0.05;
    const x = at.x + velocity.x * dt;
    if (blocked(x, at.y, at.z, step)) velocity.x = 0;
    else at.x = x;
    const z = at.z + velocity.z * dt;
    if (blocked(at.x, at.y, z, step)) velocity.z = 0;
    else at.z = z;

    let floor = -Infinity;
    let ceiling = Infinity;
    for (const s of SOLIDS) {
      if (!touches(s, at.x, at.z)) continue;
      if (s[3] <= at.y + step) floor = Math.max(floor, s[3]);
      else if (s[2] >= at.y + TALL) ceiling = Math.min(ceiling, s[2]);
    }
    const y = at.y + velocity.y * dt;
    // 走下樓梯時貼著階梯，不要一階一階往下掉
    if (velocity.y <= 0 && (y <= floor || (grounded && at.y - floor < STEP))) {
      at.y = floor > at.y ? Math.min(floor, at.y + dt * 4) : floor;
      velocity.y = 0;
      grounded = true;
    } else {
      grounded = false;
      at.y = Math.min(y, ceiling - TALL);
      if (at.y < y) velocity.y = 0;
    }
    if (!grounded && (Math.abs(at.x) > HULL.x + WIDE || Math.abs(at.z) > HULL.z + WIDE)) leaveBoat();
  }

  // 不讓旅人穿過木筏：從下面往上浮會頂到底部，從旁邊會被推開
  function avoidHull(dt) {
    boat.updateMatrixWorld();
    boat.worldToLocal(local.copy(at));
    const gapX = HULL.x + WIDE - Math.abs(local.x);
    const gapZ = HULL.z + WIDE - Math.abs(local.z);
    const under = local.y + TALL - HULL.bottom;
    if (gapX <= 0 || gapZ <= 0 || under <= 0) return;
    if (under < 0.6) {
      local.y -= under;
      velocity.y = Math.min(velocity.y, 0);
      // 順著船底滑向最近的船邊，才不會一直卡在下面
      if (gapX < gapZ) local.x += (Math.sign(local.x) || 1) * dt * 2;
      else local.z += (Math.sign(local.z) || 1) * dt * 2;
    } else if (gapX < gapZ) local.x += Math.sign(local.x) * gapX;
    else local.z += Math.sign(local.z) * gapZ;
    at.copy(boat.localToWorld(local));
  }

  function swim(dt, wantX, wantZ, up) {
    const ease = 1 - Math.exp(-dt * 3);
    // 和木筏在同一道海流裡，停下來時不會被丟在後面
    velocity.x += (raft.current.x + wantX * SWIM - velocity.x) * ease;
    velocity.z += (raft.current.z + wantZ * SWIM - velocity.z) * ease;
    // 離水面不遠又沒有按鍵時，會慢慢浮上來；潛得更深就停在原處
    const rise = up || (at.y > FLOAT - 2.5 ? 0.35 : 0);
    velocity.y += (rise * RISE - velocity.y) * ease;
    came.copy(at);
    at.addScaledVector(velocity, dt);
    if (at.y > FLOAT) {
      at.y += (FLOAT - at.y) * ease;
      if (velocity.y > 0) velocity.y = 0;
    } else if (at.y < LOWEST) {
      at.y = LOWEST;
      velocity.y = 0;
    }
    if (pushOut(0).y < 0 && up >= 0) at.copy(came); // 頂到往外斜的岩壁時停住，不要被壓到水下
    avoidHull(dt);
    const floor = floorAt(at.x, at.z, at.y + 0.8, 0.8);
    if (floor && !floor.inside) { // 踩到底了，水夠淺就站起來
      at.y = floor.y;
      velocity.y = Math.max(velocity.y, 0);
      if (at.y > -0.9) {
        mode = "land";
        grounded = true;
      }
    }
    if (up <= 0) return;
    if (liftHere()) mode = "lift";
    else if (walker.canClimb) climb();
    else if (at.y > FLOAT - 0.4) { // 先找正在游的方向，再找四周
      const face = wantX || wantZ ? Math.atan2(-wantX, -wantZ) : body.rotation.y;
      for (const turn of [0, 0.5, -0.5, 1.1, -1.1, 1.8, -1.8, 2.5, -2.5, 3.1]) {
        if (findLedge(-Math.sin(face + turn), -Math.cos(face + turn), 0.4, REACH)) return climbLedge();
      }
    }
  }

  const walker = {
    get mode() { return mode; },
    get aboard() { return body.parent === boat; },
    // 在水面上，而且就在木筏旁邊
    get canClimb() {
      if (mode !== "swim" || at.y < FLOAT - 0.4) return false;
      boat.worldToLocal(local.copy(at));
      return Math.abs(local.x) < HULL.x + 1.2 && Math.abs(local.z) < HULL.z + 1.2;
    },
    get submerged() { return mode === "swim" && at.y < FLOAT - 0.6; },
    get position() { // 世界座標
      body.updateWorldMatrix(true, false);
      return world.setFromMatrixPosition(body.matrixWorld);
    },
    body,

    // 直接落到 eye 正下方：木筏、遺跡、殘骸都站得上去，沒有東西就落進水裡
    landBelow(eye, things) {
      lands = things.filter(({ footing, lift }) => footing || lift);
      for (const { footing } of lands) footing?.refresh();
      if (body.parent !== scene) leaveBoat();
      velocity.set(0, 0, 0);
      stand = null;
      stuck = 0;
      held = true;
      grounded = false;
      at.copy(eye);
      const top = buried(probe.copy(eye).setY(eye.y - 0.9)) ? 300 : eye.y; // 鏡頭在岩石裡，改站到最上面
      const floor = floorAt(eye.x, eye.z, top, 600, 0);

      boat.updateMatrixWorld();
      boat.worldToLocal(local.copy(eye));
      const tops = SOLIDS.filter((s) => touches(s, local.x, local.z) && s[3] < local.y && !blocked(local.x, s[3] + 0.01, local.z)).map((s) => s[3]);
      if (tops.length && (!floor || floor.y < 0.5)) {
        board();
        at.y = Math.max(...tops);
        velocity.set(0, 0, 0);
      } else if (floor && floor.y > -0.8) {
        at.y = floor.y;
        pushOut(0.5);
        mode = "land";
        grounded = true;
        raft.moored = true;
      } else {
        at.y = Math.min(eye.y - EYES, FLOAT);
        mode = "swim";
        raft.moored = false;
      }
    },

    // ahead、right、up 是 -1 到 1，方向以鏡頭的 yaw 為準
    update(dt, t, { ahead, right, up }, yaw, things) {
      lands = things.filter(({ footing, lift }) => footing || lift);
      for (const { footing } of lands) footing?.refresh();
      const size = Math.max(Math.hypot(ahead, right), 1);
      const wantX = (-Math.sin(yaw) * ahead + Math.cos(yaw) * right) / size;
      const wantZ = (-Math.cos(yaw) * ahead - Math.sin(yaw) * right) / size;
      const moving = Boolean(ahead || right);
      const face = Math.atan2(-wantX, -wantZ);

      if (mode === "climb") {
        climbing = Math.min(climbing + dt / climbTime, 1);
        const part = (a, b) => THREE.MathUtils.smoothstep(climbing, a, b);
        at.lerpVectors(from, via, part(0, 0.35)).lerp(to, part(0.35, 1));
        at.y = Math.max(at.y, from.y + (to.y + 0.15 - from.y) * Math.min(climbing * 2.2, 1)); // 先往上，再往內
        if (climbing === 1) {
          at.copy(to);
          velocity.set(0, 0, 0);
          grounded = true;
          mode = walker.aboard ? "deck" : "land";
          if (walker.aboard) raft.moored = false;
          stand = null;
        }
      } else if (mode === "deck") {
        const turn = boat.rotation.y;
        const c = Math.cos(turn), s = Math.sin(turn);
        if (moving) body.rotation.y = turnTo(body.rotation.y, face - turn, 1 - Math.exp(-dt * 12));
        walk(dt, wantX * c - wantZ * s, wantX * s + wantZ * c, up);
      } else {
        if (moving) body.rotation.y = turnTo(body.rotation.y, face, 1 - Math.exp(-dt * (mode === "swim" ? 5 : 12)));
        const parts = Math.ceil(dt * 60 - 0.01); // 畫面慢的時候分成幾小步，才不會穿牆
        for (let i = 0; i < parts && !walker.aboard && mode !== "climb"; i++) {
          if (mode === "swim") swim(dt / parts, wantX, wantZ, up);
          else roam(dt / parts, wantX, wantZ, up);
          if (!walker.aboard && mode !== "climb") stayOut();
        }
      }

      const swimming = mode === "swim";
      pace += ((moving && (swimming || grounded) ? 1 : 0) - pace) * (1 - Math.exp(-dt * 10));
      stride += dt * (swimming ? 7 : 10);
      traveler.update(t, { stride, pace, swimming, dt });
    },
  };
  return walker;
}

// 從 head 往 way 看，碰到地形之前最遠可以退多少。都是世界座標
const unit = new THREE.Vector3();
export function clearLand(head, way, far, things) {
  const long = way.length();
  unit.copy(way).divideScalar(long);
  let best = far;
  for (const { footing } of things) {
    footing?.refresh();
    const hit = footing?.cast(head, unit, best * long + 0.4);
    if (hit) best = Math.max(0, (hit.distance - 0.4) / long);
  }
  return best;
}

// 從旅人往鏡頭看，碰到牆或地板之前最遠可以退多少。from、way 是相對於木筏的位置與方向
export function clearView(from, way, far) {
  let best = far;
  for (const s of SOLIDS) {
    if (!s[6]) continue;
    let near = 0;
    let end = best;
    for (const [axis, lo, hi] of [["x", s[0], s[1]], ["y", s[2], s[3]], ["z", s[4], s[5]]]) {
      const speed = Math.abs(way[axis]) < 1e-6 ? 1e-6 : way[axis];
      const a = (lo - 0.25 - from[axis]) / speed;
      const b = (hi + 0.25 - from[axis]) / speed;
      near = Math.max(near, Math.min(a, b));
      end = Math.min(end, Math.max(a, b));
    }
    if (near > 0 && near < end) best = near;
  }
  return best;
}
