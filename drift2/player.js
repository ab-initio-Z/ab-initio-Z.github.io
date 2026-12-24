// 星際旅人：在漂浮物和島嶼上走動。離開漂浮物、腳下沒有東西時，會慢慢往下掉
import * as THREE from "three";
import { createTraveler } from "../drift/models/traveler.js";
import { dry } from "./dry.js";
import { START } from "./home.js";

const WALK = 3.3, GRAVITY = 3, SLOWEST = 3, JUMP = 3.4; // 每秒走幾公尺、重力、往下掉最快多快、跳起的速度
const BODY = 0.24, TALL = 1.8;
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
    back: 0,                     // 大於 0：正在回漂浮物的路上
    world: new THREE.Vector3(),  // 腳的位置，世界座標
    get lost() { return !this.grounded && this.world.y < -1.5; },
  };
  const from = new THREE.Vector3();
  let stride = 0;

  function moveTo(place) { // 換到另一個地方的座標
    player.place.group.localToWorld(player.at);
    place.group.worldToLocal(player.at);
    spin.copy(player.place.group.quaternion).invert();
    turn.copy(place.group.quaternion).invert().multiply(player.place.group.quaternion);
    player.speed.applyQuaternion(turn);
    player.yaw += player.place.group.rotation.y - place.group.rotation.y;
    player.place = place;
  }

  player.reset = () => {
    Object.assign(player, { place: home, yaw: 0, grounded: true, back: 0 });
    player.at.copy(START);
    player.speed.set(0, 0, 0);
  };
  player.goBack = () => {
    if (player.back) return;
    from.copy(player.world);
    player.back = 0.0001;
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

  // move：想往哪走（世界方向，長度 0 到 1）。places：現在碰得到的地方
  player.update = (dt, t, move, jump, places, calm) => {
    if (player.back) {
      // 回漂浮物：沿著一道弧線飄回去
      player.back = Math.min(1, player.back + dt / 1.8);
      const k = THREE.MathUtils.smootherstep(player.back, 0, 1);
      home.group.localToWorld(world.copy(START));
      player.world.lerpVectors(from, world, k);
      player.world.y += Math.sin(k * Math.PI) * 3.5;
      group.position.copy(player.world);
      group.quaternion.slerp(home.group.quaternion, 1 - Math.exp(-dt * 4));
      if (player.back >= 1) player.reset();
      return;
    }
    if (!places.includes(player.place)) player.reset(); // 站著的島已經漂遠了

    // 走路
    const moving = move.lengthSq() > 0.001;
    wish.copy(move).applyQuaternion(spin.copy(player.place.group.quaternion).invert());
    wish.y = 0;
    const grip = 1 - Math.exp(-dt * (player.grounded ? 11 : moving ? 0.9 : 0)); // 在真空裡沒有東西可以踩，只能稍微調整
    player.speed.x += (wish.x * WALK - player.speed.x) * grip;
    player.speed.z += (wish.z * WALK - player.speed.z) * grip;
    if (jump && player.grounded) {
      player.speed.y = JUMP;
      player.grounded = false;
    }
    const before = player.at.y;
    local.copy(player.at).addScaledVector(player.speed, dt);
    local.y = before;
    collide(local);
    // 太陡就上不去，改成沿著邊邊走。往前多看一點，才不會卡進去
    if (player.place.blocked) {
      const { x, z } = player.at, dx = local.x - x, dz = local.z - z, go = Math.hypot(dx, dz) || 1;
      const stuck = (a, c) => player.place.blocked(x + a + a / go * BODY, z + c + c / go * BODY, before);
      if (stuck(dx, dz)) {
        if (!stuck(dx, 0)) { local.z = z; player.speed.z = 0; }
        else if (!stuck(0, dz)) { local.x = x; player.speed.x = 0; }
        else { local.x = x; local.z = z; player.speed.x = player.speed.z = 0; }
      }
    }
    if (player.grounded) {
      const y = player.place.groundAt(local.x, local.z, before);
      if (y === null || y < before - 0.5) {
        // 走出邊緣：旁邊如果有另一塊地方就直接踩過去
        player.at.copy(local);
        const next = stepOnto(places, 0.55);
        if (!next) { player.grounded = false; player.speed.y = 0; }
      } else {
        player.at.copy(local);
        player.at.y = before + (y - before) * (1 - Math.exp(-dt * 16));
        player.speed.y = 0;
      }
    } else {
      player.speed.y = Math.max(player.speed.y - GRAVITY * dt, -SLOWEST);
      player.at.copy(local);
      player.at.y = before + player.speed.y * dt;
      const top = (player.place.ceilingAt?.(player.at.x, player.at.z, before) ?? Infinity) - TALL;
      if (player.at.y > top && player.speed.y > 0) { player.at.y = Math.max(before, top); player.speed.y = 0; } // 頭頂到地板
      if (player.speed.y <= 0) {
        const y = player.place.groundAt(player.at.x, player.at.z, before);
        if (y !== null && player.at.y <= y && before >= y - 0.45) land(y);
        else stepOnto(places, 0.12);
      }
    }
    if (player.place.group.localToWorld(player.world.copy(player.at)).y < LOWEST) player.goBack();

    // 面向走的方向；往下掉時身體會慢慢翻轉
    if (moving) player.yaw += angleTo(player.yaw, Math.atan2(-wish.x, -wish.z)) * (1 - Math.exp(-dt * 9));
    const pace = player.grounded ? Math.hypot(player.speed.x, player.speed.z) / WALK : 0;
    stride += dt * pace * 9;
    group.position.copy(player.world);
    group.quaternion.copy(player.place.group.quaternion).multiply(turn.setFromAxisAngle(UP, player.yaw));
    const fall = player.grounded ? 0 : THREE.MathUtils.clamp((player.at.y < -1 ? -player.at.y : 0) / 6, 0, 1) * (calm ? 0.2 : 1);
    traveler.update(t, { stride, pace, dt }); // 腳步
    body.rotation.set(fall * (0.35 + 0.25 * Math.sin(t * 0.5)), 0, fall * 0.3 * Math.sin(t * 0.37 + 1));
  };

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
