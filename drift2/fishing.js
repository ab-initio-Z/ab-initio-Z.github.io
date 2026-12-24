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
const LOW = 0.1;                    // 浮標浮在多高（行動平面附近）
const HAND = new THREE.Vector3(-0.3, 0.98, -0.3), CLOSE = new THREE.Vector3(-0.34, -0.3, -0.5); // 左手；第一人稱時在畫面左下
const HOLD = 0.5, WHIP = 0.55;      // 竿子平常往上翹多少、拋和拉時再往後揚多少（弧度）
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
        prize?.group.removeFromParent();
        prize = starfish(FISH.indexOf(got));
        prize.group.scale.multiplyScalar(1.5); // 拉近以前也看得出是哪一種
        prize.group.position.copy(float.group.position);
        group.add(prize.group);
        back = 0;
      }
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
      const lift = calm ? 0 : prize ? Math.min(1, back * 1.8) : rules.state === "fly" ? Math.max(0, 1 - swing * 2.2) : 0;
      if (firstPerson) rod.group.position.copy(CLOSE).applyQuaternion(camera.quaternion).add(camera.position);
      else rod.group.position.copy(HAND).applyAxisAngle(UP, player.group.rotation.y).add(player.world);
      home.group.localToWorld(at.copy(goal));
      rod.group.rotation.set(HOLD + lift * WHIP, Math.atan2(rod.group.position.x - at.x, rod.group.position.z - at.z), 0, "YXZ"); // 竿子對著浮標
      const pull = rules.state === "bite" ? 0.75 + (calm ? 0 : Math.sin(t * 17) * 0.12) : prize ? 0.6 : rules.state === "fly" && swing < 0.35 ? -0.35 : 0.06;
      bend += (pull - bend) * ease(9);
      rod.bend(bend);
      rod.turning = calm ? 0 : prize ? -16 : rules.state === "fly" ? 20 : 0;
      rod.update(t);
      rod.group.updateMatrixWorld(true);
      rod.group.localToWorld(tip.copy(rod.tip));
      // 浮標：沿弧線飛出去，落下後跟著漂浮物走
      if (rules.state === "fly") {
        const k = calm ? 1 : Math.min(swing / FISHING.fly, 1);
        if (swing <= dt * 1.5) start.copy(tip);
        float.group.position.lerpVectors(start, at, k).y += Math.sin(k * Math.PI) * 1.6;
      } else if (out) float.group.position.copy(at);
      sink += ((rules.state === "bite" ? 1 : 0) - sink) * ease(rules.state === "bite" ? 10 : 4);
      float.sink(sink);
      float.update(t);
      float.group.visible = out;
      line.set(tip, from.copy(prize ? prize.group.position : float.group.position).setY((prize ?? float).group.position.y + (prize ? 0.1 : 0.05 - sink * 0.34)), rules.state === "bite" ? 0.02 : prize ? 0.05 : 0.4);
      if (prize) { // 星魚沿弧線飛回手裡
        back = Math.min(1, back + dt / (calm ? 0.25 : 0.9));
        from.copy(player.world).y += 1.1;
        prize.group.position.lerpVectors(float.group.position, from, back).y += Math.sin(back * Math.PI) * 1.8;
        prize.group.rotation.set(0.9 * back, calm ? 0 : t * 0.8, 0);
        prize.update(t);
        if (back >= 1) { prize.group.removeFromParent(); prize = null; }
      }
      return news;
    },
  };
}
