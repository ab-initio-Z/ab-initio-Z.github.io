// 遺跡的地面：直接用模型的三角形，換了模型不用另外改。換算和舊版共用 drift/footing.js
import * as THREE from "three";
import { bake, createFooting } from "../drift/footing.js";

export { bake };
const DOWN = new THREE.Vector3(0, -1, 0);
const spot = new THREE.Vector3(), side = new THREE.Vector3(), low = new THREE.Vector3(), scale = new THREE.Vector3(), turn = new THREE.Quaternion();

// 回傳 player.js 可以站的地方。bvh 是 bake() 的結果，model 是模型所在的物件，step 是一步能跨多高
// 模型有縮放時，倍數要先乘進 bake() 的矩陣裡
export function solidGround(bvh, model, step) {
  const group = new THREE.Object3D(); // 和模型同一個位置和方向，但是沒有縮放。旅人的座標以它為準
  group.rotation.order = "YXZ";
  const footing = createFooting(bvh, new THREE.Object3D()); // 下面都用模型自己的座標
  footing.refresh();
  const { min, max } = bvh.getBoundingBox(new THREE.Box3());

  // 腳下最高的平面。旁邊也看一點，才不會從小縫掉下去；太陡的不算
  function groundAt(x, z, feet) {
    const from = Math.min(feet + step, max.y + 1), far = from - min.y;
    let best = null;
    if (far <= 0 || x < min.x - 1 || x > max.x + 1 || z < min.z - 1 || z > max.z + 1) return best;
    for (const [dx, dz] of [[0, 0], [0.15, 0], [-0.15, 0], [0, 0.15], [0, -0.15]]) {
      const hit = footing.cast(spot.set(x + dx, from, z + dz), DOWN, far);
      if (hit && hit.up > 0.55 && (best === null || from - hit.distance > best)) best = from - hit.distance;
    }
    return best;
  }
  return {
    group, walls: [], step, groundAt,
    push: footing.push,
    holds: footing.holds,
    over: ({ x, y, z }) => Boolean(footing.cast(spot.set(x, y + 0.5, z), DOWN, 400)), // 腳下還有沒有東西，斜坡也算
    // 從 at 往世界的正下方看，先碰到哪裡，直接寫進 at。回傳 flat（站得住）或 steep，底下沒有東西是 null
    // 剛好是窄縫、尖頂或陡坡時，改找旁邊 2 公尺內的平地
    drop(at) {
      low.copy(DOWN).applyQuaternion(turn.copy(group.quaternion).invert());
      const eye = at.clone();
      let first = null;
      for (const [far, turns] of [[0, 1], [0.6, 8], [1.2, 8], [2, 8]]) for (let k = 0; k < turns; k++) {
        const a = k * Math.PI / 4, from = eye.clone().add(side.set(Math.cos(a) * far, 0, Math.sin(a) * far));
        if (footing.holds(from)) from.addScaledVector(low, -400); // 在岩石裡，改站到最上面
        const hit = footing.cast(from, low, 1000);
        if (!hit && !far) return null;
        if (!hit) continue;
        from.addScaledVector(low, hit.distance);
        const flat = hit.up > 0.55;
        first ??= { at: from, flat };
        if (!flat || footing.holds(spot.copy(from).addScaledVector(low, -0.9))) continue;
        footing.push(spot.copy(from), 0.5, 1.8, 0.3);
        if (spot.distanceTo(from) > 0.12) continue;
        at.copy(from);
        return "flat";
      }
      at.copy(first.at);
      return first.flat ? "flat" : "steep";
    },
    // 鏡頭不要鑽進牆裡。旁邊也看一點，才不會貼著牆角
    room(from, way, far) {
      side.set(-way.z, 0, way.x).normalize().multiplyScalar(0.25);
      for (const k of [0, 1, -1]) {
        const hit = footing.cast(spot.copy(from).addScaledVector(side, k), way, far + 0.4);
        if (hit) far = Math.max(0, Math.min(far, hit.distance - 0.4));
      }
      return far;
    },
    follow() { // 模型動了以後呼叫
      model.updateWorldMatrix(true, false);
      model.matrixWorld.decompose(group.position, group.quaternion, scale);
      group.updateMatrixWorld();
    },
  };
}
