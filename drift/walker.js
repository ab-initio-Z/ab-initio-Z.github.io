// 旅人的移動：在木筏上走路、跳躍，掉進水裡後游泳、下潛，再爬回木筏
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
  let mode = "deck"; // deck 木筏上、swim 水裡、climb 正在爬
  let grounded = true;
  let climbing = 0;
  let held = false; // 爬上來後要先放開 Space，才不會馬上又跳起來
  let stride = 0;
  let pace = 0;

  function dive() {
    boat.updateMatrixWorld();
    boat.localToWorld(at);
    velocity.applyAxisAngle(THREE.Object3D.DEFAULT_UP, boat.rotation.y);
    velocity.add(raft.velocity);
    body.rotation.set(0, body.rotation.y + boat.rotation.y, 0);
    scene.add(body);
    mode = "swim";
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
    climbing = 0;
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
    if (at.y < -0.8) dive();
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

  function swim(dt, wantX, wantZ, up, things) {
    const ease = 1 - Math.exp(-dt * 3);
    // 和木筏在同一道海流裡，停下來時不會被丟在後面
    velocity.x += (raft.current.x + wantX * SWIM - velocity.x) * ease;
    velocity.z += (raft.current.z + wantZ * SWIM - velocity.z) * ease;
    // 離水面不遠又沒有按鍵時，會慢慢浮上來；潛得更深就停在原處
    const rise = up || (at.y > FLOAT - 2.5 ? 0.35 : 0);
    velocity.y += (rise * RISE - velocity.y) * ease;
    at.addScaledVector(velocity, dt);
    if (at.y > FLOAT) {
      at.y += (FLOAT - at.y) * ease;
      if (velocity.y > 0) velocity.y = 0;
    } else if (at.y < LOWEST) {
      at.y = LOWEST;
      velocity.y = 0;
    }
    for (const { x, z, blocks } of things) {
      for (const b of blocks) {
        const dx = at.x - x - b.x;
        const dz = at.z - z - b.z;
        const d = Math.hypot(dx, dz) || 0.001;
        if (d >= b.r + WIDE) continue;
        at.x += (dx / d) * (b.r + WIDE - d);
        at.z += (dz / d) * (b.r + WIDE - d);
      }
    }
    avoidHull(dt);
    if (up > 0 && walker.canClimb) climb();
  }

  const walker = {
    get mode() { return mode; },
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

    // ahead、right、up 是 -1 到 1，方向以鏡頭的 yaw 為準
    update(dt, t, { ahead, right, up }, yaw, things) {
      const size = Math.max(Math.hypot(ahead, right), 1);
      const wantX = (-Math.sin(yaw) * ahead + Math.cos(yaw) * right) / size;
      const wantZ = (-Math.cos(yaw) * ahead - Math.sin(yaw) * right) / size;
      const moving = Boolean(ahead || right);
      const face = Math.atan2(-wantX, -wantZ);

      if (mode === "climb") {
        climbing = Math.min(climbing + dt / CLIMB, 1);
        at.lerpVectors(from, to, climbing * climbing * (3 - 2 * climbing));
        at.y = Math.max(at.y, from.y + (to.y + 0.15 - from.y) * Math.min(climbing * 2.2, 1)); // 先往上，再往內
        if (climbing === 1) {
          at.copy(to);
          velocity.set(0, 0, 0);
          grounded = true;
          mode = "deck";
        }
      } else if (mode === "deck") {
        const turn = boat.rotation.y;
        const c = Math.cos(turn), s = Math.sin(turn);
        if (moving) body.rotation.y = turnTo(body.rotation.y, face - turn, 1 - Math.exp(-dt * 12));
        walk(dt, wantX * c - wantZ * s, wantX * s + wantZ * c, up);
      } else {
        if (moving) body.rotation.y = turnTo(body.rotation.y, face, 1 - Math.exp(-dt * 5));
        swim(dt, wantX, wantZ, up, things);
      }

      const swimming = mode === "swim";
      pace += ((moving && (swimming || grounded) ? 1 : 0) - pace) * (1 - Math.exp(-dt * 10));
      stride += dt * (swimming ? 7 : 10);
      traveler.update(t, { stride, pace, swimming, dt });
    },
  };
  return walker;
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
