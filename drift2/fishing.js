// 釣竿的畫面：拿在手上、拋出去的浮標和線、釣上來的東西飛回手裡。規則在 game/fish.js，模型在 props/fishing.js
//   const angler = createAngler(game, home);
//   angler.spot(player, yaw)     面前能不能拋竿：回傳浮標落下的位置（漂浮物的座標），不行就是 null
//   angler.cast(player, yaw)     拋竿，回傳有沒有拋出去
//   angler.pull()                拉竿，回傳釣到什麼；只是收竿就是 null
//   angler.update(dt, t, { player, camera, firstPerson, calm })   每一格呼叫，回傳剛發生的事：land、bite、slip
import * as THREE from "three";
import { FISH, FISHING, createFishing } from "./game/fish.js";
import { bobber, fishLine, fishingRod, starfish } from "./props/fishing.js";

const FAR = 6.2, NEAR = 1.5;        // 浮標落在前面幾公尺；面前幾公尺內要是空的
const ASIDE = 0.3;                  // 往左偏多少弧度，旅人才不會擋住浮標
const LOW = -0.12;                  // 浮標浮在多高（行動平面附近）
const HAND = new THREE.Vector3(-0.27, 0.95, -0.24), CLOSE = new THREE.Vector3(-0.3, -0.42, -0.62); // 左手；第一人稱時在畫面左下
const UP = new THREE.Vector3(0, 1, 0);

export function createAngler(game, home) {
  const rules = createFishing(game), rod = fishingRod(), float = bobber(), line = fishLine(), group = new THREE.Group();
  group.add(rod.group, float.group, line.group);
  group.visible = false;
  const goal = new THREE.Vector3(), start = new THREE.Vector3(), at = new THREE.Vector3(), tip = new THREE.Vector3(), from = new THREE.Vector3(), way = new THREE.Vector3();
  const front = (yaw, out) => out.set(-Math.sin(yaw + ASIDE), 0, -Math.cos(yaw + ASIDE)).applyQuaternion(home.group.quaternion.clone().invert()).setY(0).normalize();
  let bend = 0, sink = 0, swing = 9, prize = null, back = 0, stood = null; // swing：拋出去幾秒了；prize：正飛回來的魚

  // 面前有沒有牆：從旅人的胸口往前看
  const walled = (x, z, y) => home.walls.some((w) => {
    if (w.y1 < y + 1 || w.y0 > y + 1.4) return false;
    const dx = w.x1 - w.x0, dz = w.z1 - w.z0, long = dx * dx + dz * dz, k = long ? THREE.MathUtils.clamp(((x - w.x0) * dx + (z - w.z0) * dz) / long, 0, 1) : 0;
    return Math.hypot(x - w.x0 - dx * k, z - w.z0 - dz * k) < w.r + 0.12;
  });
  function spot(player, yaw, docked) {
    if (player.place !== home || !player.grounded || player.back || player.lost) return null;
    const { x, y, z } = player.at;
    front(yaw, way);
    for (let d = 0.2; d < FAR + 0.4; d += 0.25) {
      if (d < NEAR + 0.3 && walled(x + way.x * d, z + way.z * d, y)) return null;
      if (d > NEAR && home.groundAt(x + way.x * d, z + way.z * d, y) !== null) return null;
    }
    goal.set(x + way.x * FAR, LOW, z + way.z * FAR);
    return docked && goal.x > 2.5 ? null : goal; // 右邊正靠著島
  }

  return {
    group, spot,
    get state() { return rules.state; },
    get window() { return rules.window; },
    cast(player, yaw, docked) {
      if (!spot(player, yaw, docked) || !rules.cast()) return false;
      stood = player.at.clone();
      swing = 0;
      sink = 0;
      prize?.group.removeFromParent();
      prize = null;
      return true;
    },
    pull() {
      const got = rules.pull();
      if (FISH.includes(got)) {
        prize = starfish(FISH.indexOf(got));
        prize.group.position.copy(float.group.position);
        group.add(prize.group);
        back = 0;
      }
      bend = got ? 1.2 : 0.4;
      return got;
    },
    stop() { rules.stop(); },
    update(dt, t, { player, camera, firstPerson, calm, paused }) {
      const ease = (speed) => (calm ? 1 : 1 - Math.exp(-dt * speed));
      if (rules.state !== "idle" && (player.place !== home || player.at.distanceTo(stood) > 0.45)) rules.stop(); // 走開就收竿
      const news = paused ? null : rules.tick(dt), out = rules.state !== "idle";
      group.visible = out || !!prize;
      if (!group.visible) return news;
      swing += dt;
      // 竿子：拿在左手，拋出去時往前甩一下
      const lift = out && rules.state === "fly" && !calm ? Math.sin(Math.min(swing / FISHING.fly, 1) * Math.PI) * 0.9 : 0;
      if (firstPerson) rod.group.position.copy(CLOSE).applyQuaternion(camera.quaternion).add(camera.position);
      else rod.group.position.copy(HAND).applyAxisAngle(UP, player.group.rotation.y).add(player.world);
      home.group.localToWorld(at.copy(goal));
      rod.group.rotation.set(lift, Math.atan2(rod.group.position.x - at.x, rod.group.position.z - at.z), 0, "YXZ"); // 竿子對著浮標
      bend += ((rules.state === "bite" ? 1 : out ? 0.12 : 0) - bend) * ease(6);
      rod.bend(Math.min(bend, 1));
      rod.group.updateMatrixWorld(true);
      rod.group.localToWorld(tip.copy(rod.tip));
      // 浮標：沿弧線飛出去，落下後跟著漂浮物走
      if (rules.state === "fly") {
        const k = calm ? 1 : Math.min(swing / FISHING.fly, 1);
        if (swing <= dt * 1.5) start.copy(tip);
        float.group.position.lerpVectors(start, at, k).y += Math.sin(k * Math.PI) * 1.6;
      } else if (out) float.group.position.copy(at);
      sink += ((rules.state === "bite" ? 1 : 0) - sink) * ease(rules.state === "bite" ? 9 : 4);
      float.sink(sink);
      float.update(t);
      float.group.visible = line.group.visible = out;
      line.set(tip, float.group.position, rules.state === "bite" ? 0 : 0.35);
      if (prize) { // 星魚沿弧線飛回手裡
        back = Math.min(1, back + dt / (calm ? 0.25 : 0.9));
        from.copy(player.world).y += 1.1;
        prize.group.position.lerpVectors(float.group.position, from, back).y += Math.sin(back * Math.PI) * 1.8;
        prize.group.scale.setScalar(1 - 0.6 * back);
        prize.update(t);
        if (back >= 1) { prize.group.removeFromParent(); prize = null; }
      }
      return news;
    },
  };
}
