// 星際旅人：在漂浮物和島嶼上走動。離開漂浮物、腳下沒有東西時，會慢慢往下掉
import * as THREE from "three";
import { createTraveler } from "../drift/models/traveler.js";
import { dry } from "./dry.js";
import { START } from "./home.js";

const WALK = 3.3, GRAVITY = 3, SLOWEST = 3, JUMP = 3.4; // 每秒走幾公尺、重力、往下掉最快多快、跳起的速度
const BODY = 0.24, TALL = 1.8;
export const EYES = 1.56;
const LOWEST = -75; // 掉到這麼低就自動回到漂浮物

const local = new THREE.Vector3(), world = new THREE.Vector3(), wish = new THREE.Vector3();
const spin = new THREE.Quaternion(), turn = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
const angleTo = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

export function createPlayer(home) {
  const traveler = createTraveler(), body = dry(traveler.group), group = new THREE.Group().add(body);
  const player = {
    group, home,
    place: home,                 // 站在哪裡（或最後一次站在哪裡）：漂浮物或某一座島
    at: START.clone(),           // 在那個地方的座標
    speed: new THREE.Vector3(),
    yaw: 0,
    grounded: true,
    back: 0,                     // 大於 0：正在飄往別的地方的路上，例如回漂浮物
    world: new THREE.Vector3(),  // 腳的位置，世界座標
    lost: false,                 // 腳下什麼都沒有，正在往下掉
    haste: 1,                    // 走路是平常的幾倍快
    light: 0,                    // 身體變輕幾成，0 是平常。亂流時會變大，跳得高、落得慢
  };
  const from = new THREE.Vector3(), before = new THREE.Vector3(), safe = new THREE.Vector3();
  let stride = 0;
  let goal = null, trip = 1;     // 要飄去哪裡（地方和座標）、花幾秒
  let left = 0;                  // 離開地面時的高度
  let wedged = 0;                // 卡在石縫裡多久
  let leapt = false;             // 是跳起來的，不是走出邊緣

  function moveTo(place) { // 換到另一個地方的座標
    player.place.group.localToWorld(player.at);
    place.group.worldToLocal(player.at);
    spin.copy(player.place.group.quaternion).invert();
    turn.copy(place.group.quaternion).invert().multiply(player.place.group.quaternion);
    player.speed.applyQuaternion(turn);
    player.yaw += player.place.group.rotation.y - place.group.rotation.y;
    player.place = place;
    safe.set(Infinity, 0, 0);
    wedged = 0;
  }

  player.reset = () => {
    standOn(home, START);
    player.yaw = 0;
  };
  // 沿著一道弧線飄到某個地方
  player.flyTo = (place, at) => {
    if (player.back) return;
    from.copy(player.world);
    goal = { place, at };
    trip = THREE.MathUtils.clamp(place.group.localToWorld(world.copy(at)).distanceTo(from) / 40, 1.8, 5);
    player.back = 0.0001;
  };
  player.goBack = () => player.flyTo(home, START);

  // 直接落到 eye 正下方的地面。底下什麼都沒有，就從那裡開始往下掉。face 是面向的方向
  player.landBelow = (eye, places, face) => {
    let best = null;
    for (const place of places) {
      const { group } = place;
      group.worldToLocal(local.copy(eye));
      let found = "flat";
      if (place.drop) found = place.drop(local);
      else {
        const y = place.groundAt(local.x, local.z, place.holds?.(local) ? 1e4 : local.y - 0.5); // 在岩石裡，改站到最上面
        if (y === null) found = null;
        else group.worldToLocal(local.set(eye.x, group.localToWorld(local.setY(y)).y, eye.z)); // 漂浮物有一點傾斜，要對準正下方
      }
      if (!found) continue;
      const high = group.localToWorld(world.copy(local)).y;
      if (!best || high > best.high) best = { place, high, at: local.clone(), flat: found === "flat" };
    }
    if (best) {
      standOn(best.place, best.at);
      player.grounded = best.flat; // 太陡就會滑下來
    } else {
      standOn(home, home.group.worldToLocal(local.copy(eye).setY(eye.y - EYES)));
      player.grounded = false;
      player.lost = true;
      left = eye.y;
    }
    player.yaw = face - player.place.group.rotation.y;
  };

  function collide(at) {
    for (const w of player.place.walls) {
      if (at.y >= w.y1 || at.y + TALL <= w.y0) continue;
      const dx = w.x1 - w.x0, dz = w.z1 - w.z0, long = dx * dx + dz * dz;
      const k = long ? THREE.MathUtils.clamp(((at.x - w.x0) * dx + (at.z - w.z0) * dz) / long, 0, 1) : 0;
      const ox = at.x - w.x0 - dx * k, oz = at.z - w.z0 - dz * k, d = Math.hypot(ox, oz) || 0.001, need = w.r + BODY;
      if (d < need) { at.x += ox / d * (need - d); at.z += oz / d * (need - d); }
    }
  }

  // 遺跡：用模型的三角形把人推出來
  function shove(at, low) {
    before.copy(at);
    player.place.push(at, low, TALL, 0.3);
    before.subVectors(at, before);
    const far = before.length();
    if (far < 1e-5) return false;
    before.divideScalar(far);
    const into = player.speed.dot(before);
    if (into < 0) player.speed.addScaledVector(before, -into);
    return before.y > 0.2; // 被斜面托住
  }
  // 萬一還是跑進岩石裡，退回上一個安全的位置
  function stayOut() {
    const inside = player.place.holds(world.copy(player.at).setY(player.at.y + 0.9));
    if (!inside) safe.copy(player.at);
    else if (player.at.distanceTo(safe) < 3) {
      player.at.copy(safe);
      player.speed.set(0, Math.min(player.speed.y, 0), 0);
    }
  }

  // move：想往哪走（世界方向，長度 0 到 1）。places：現在碰得到的地方
  player.update = (dt, t, move, jump, places, calm) => {
    if (player.back) {
      player.back = Math.min(1, player.back + dt / trip);
      const k = THREE.MathUtils.smootherstep(player.back, 0, 1);
      goal.place.group.localToWorld(world.copy(goal.at));
      player.world.lerpVectors(from, world, k);
      player.world.y += Math.sin(k * Math.PI) * 3.5 * (trip / 1.8) ** 2;
      group.position.copy(player.world);
      group.quaternion.slerp(goal.place.group.quaternion, 1 - Math.exp(-dt * 4));
      if (player.back >= 1) {
        standOn(goal.place, goal.at);
        player.yaw = 0;
      }
      return;
    }
    if (!places.includes(player.place)) player.reset(); // 站著的島已經漂遠了

    const parts = player.place.push ? Math.max(Math.ceil(dt * 60 - 0.01), 1) : 1; // 畫面慢的時候分成幾小步，才不會穿牆
    for (let i = 0; i < parts; i++) step(dt / parts, move, jump && !i, places);

    player.place.group.localToWorld(player.world.copy(player.at));
    if (player.grounded) {
      left = player.world.y;
      player.lost = false;
    } else {
      player.lost = left - player.world.y > 1.95 ? !places.some(under) : player.lost;
      if (player.lost && player.world.y < LOWEST) player.goBack();
    }

    // 面向走的方向；往下掉時身體會慢慢翻轉
    const moving = move.lengthSq() > 0.001;
    if (moving) player.yaw += angleTo(player.yaw, Math.atan2(-wish.x, -wish.z)) * (1 - Math.exp(-dt * 9));
    const pace = player.grounded ? Math.hypot(player.speed.x, player.speed.z) / WALK : 0;
    stride += dt * pace * 9;
    group.position.copy(player.world);
    group.quaternion.copy(player.place.group.quaternion).multiply(turn.setFromAxisAngle(UP, player.yaw));
    const fall = player.lost ? THREE.MathUtils.clamp((left - player.world.y - 1.5) / 6, 0, 1) * (calm ? 0.2 : 1) : 0;
    traveler.update(t, { stride, pace, dt }); // 腳步
    body.rotation.set(fall * (0.35 + 0.25 * Math.sin(t * 0.5)), 0, fall * 0.3 * Math.sin(t * 0.37 + 1));
  };
  // 這個地方在不在腳下
  const under = (place) => {
    place.group.worldToLocal(local.copy(player.world));
    return place.over ? place.over(local) : place.groundAt(local.x, local.z, local.y) !== null;
  };

  function step(dt, move, jump, places) {
    const moving = move.lengthSq() > 0.001;
    wish.copy(move).applyQuaternion(spin.copy(player.place.group.quaternion).invert());
    wish.y = 0;
    const grip = 1 - Math.exp(-dt * (player.grounded ? 11 : moving ? 0.9 : 0)); // 在真空裡沒有東西可以踩，只能稍微調整
    player.speed.x += (wish.x * WALK * player.haste - player.speed.x) * grip;
    player.speed.z += (wish.z * WALK * player.haste - player.speed.z) * grip;
    const { push, step: high = 0.5 } = player.place; // high：一步能跨多高
    if (jump && (player.grounded || wedged > 0.25)) {
      wedged = 0;
      player.speed.y = JUMP;
      player.grounded = false;
      leapt = true;
    }
    const was = player.at.y;
    local.copy(player.at).addScaledVector(player.speed, dt);
    local.y = was;
    collide(local);
    if (push && player.grounded) {
      shove(local, high);
      local.y = was;
    }
    // 太陡就上不去，改成沿著邊邊走。往前多看一點，才不會卡進去
    if (player.place.blocked) {
      const { x, z } = player.at, dx = local.x - x, dz = local.z - z, go = Math.hypot(dx, dz) || 1;
      const stuck = (a, c) => player.place.blocked(x + a + a / go * BODY, z + c + c / go * BODY, was);
      if (stuck(dx, dz)) {
        if (!stuck(dx, 0)) { local.z = z; player.speed.z = 0; }
        else if (!stuck(0, dz)) { local.x = x; player.speed.x = 0; }
        else { local.x = x; local.z = z; player.speed.x = player.speed.z = 0; }
      }
    }
    if (player.grounded) {
      const y = player.place.groundAt(local.x, local.z, was);
      if (y === null || y < was - high) {
        // 走出邊緣：旁邊如果有另一塊地方就直接踩過去
        player.at.copy(local);
        const next = stepOnto(places, 0.55);
        if (!next) { player.grounded = leapt = false; player.speed.y = 0; }
      } else {
        player.at.copy(local);
        player.at.y = was + (y - was) * (1 - Math.exp(-dt * (high > 0.6 ? 9 : 16)));
        player.speed.y = 0;
      }
    } else {
      before.copy(player.at);
      player.speed.y = Math.max(player.speed.y - GRAVITY * (1 - player.light) * dt, -SLOWEST * (1 - player.light / 2));
      player.at.copy(local);
      if (leapt && player.light > 0 && player.place === home && home.groundAt(player.at.x, player.at.z, was) === null) { // 亂流時跳太高太遠：在甲板邊停住，不會因此掉下去。自己走出去的不擋
        player.at.x = before.x;
        player.at.z = before.z;
        player.speed.x = player.speed.z = 0;
      }
      player.at.y = was + player.speed.y * dt;
      if (push) wedged = shove(player.at, 0.45) ? wedged + dt : 0;
      const top = (player.place.ceilingAt?.(player.at.x, player.at.z, was) ?? Infinity) - TALL;
      if (player.at.y > top && player.speed.y > 0) { player.at.y = Math.max(was, top); player.speed.y = 0; } // 頭頂到地板
      if (player.speed.y <= 0) {
        const y = player.place.groundAt(player.at.x, player.at.z, was);
        if (y !== null && player.at.y <= y && was >= y - 0.45) land(y);
        else stepOnto(places, 0.12);
      }
    }
    if (player.place.push) stayOut();
  }

  // 站到某個地方，座標是那個地方自己的
  function standOn(place, at) {
    Object.assign(player, { place, grounded: true, back: 0, lost: false });
    player.at.copy(at);
    player.speed.set(0, 0, 0);
    safe.set(Infinity, 0, 0);
    wedged = 0;
    place.group.localToWorld(player.world.copy(at));
    left = player.world.y;
  }

  function land(y) {
    player.at.y = y;
    player.speed.y = 0;
    player.grounded = true;
  }
  // 腳剛好在別的地方的地面附近，就站上去
  function stepOnto(places, reach) {
    player.place.group.localToWorld(world.copy(player.at));
    for (const place of places) {
      if (place === player.place) continue;
      place.group.worldToLocal(local.copy(world));
      const y = place.groundAt(local.x, local.z, local.y + reach - 0.45);
      if (y === null || Math.abs(y - local.y) > reach + 0.1) continue;
      moveTo(place);
      land(y);
      return true;
    }
    return false;
  }
  return player;
}
