// 勾索：勾子飛出去、勾住、拉回來。只管動作，勾到什麼由遊戲規則決定
//   const hook = createHook(scene);
//   hook.fire({ from: () => 槍口的世界座標, target: Object3D, done: () => {}, also, haul });  正在忙的時候回傳 false
//     also：一起拉回來的另一塊（Object3D），用第二條繩子連著 target；haul：拉回來快多少，0 是平常，1 是快一倍
//   hook.update(dt);
// target 會被拉到槍口，拉到後呼叫 done()，把 target 拿掉是呼叫的人的事。target 途中被移除時只收繩，不呼叫 done
import * as THREE from "three";
import { PALETTE as P } from "../drift/models/kit.js";
import { claw } from "./props/hookgun.js";

const OUT = 42, BACK = 17, BITE = 0.14; // 飛出去和拉回來每秒幾公尺、勾住時頓一下多久
const LINKS = 14, SHORT = 6, THICK = 0.014;

const UP = new THREE.Vector3(0, 1, 0), FRONT = new THREE.Vector3(0, 0, -1);
const muzzle = new THREE.Vector3(), aim = new THREE.Vector3(), way = new THREE.Vector3();
const a = new THREE.Vector3(), b = new THREE.Vector3(), link = new THREE.Object3D();

export function createHook(scene) {
  const head = claw(), second = claw(), skin = new THREE.MeshStandardMaterial({ color: P.rope, roughness: 0.9 }), stick = new THREE.CylinderGeometry(1, 1, 1, 5);
  const rope = new THREE.InstancedMesh(stick, skin, LINKS), tie = new THREE.InstancedMesh(stick, skin, SHORT); // tie：連到另一塊的繩子
  rope.frustumCulled = tie.frustumCulled = false;
  head.scale.setScalar(1.6); // 飛出去時比較看得到
  second.scale.setScalar(1.2);
  const show = (on, two) => { head.visible = rope.visible = on; second.visible = tie.visible = on && two; };
  show(false, false);
  scene.add(head, second, rope, tie);

  let phase = null, shot = null, time = 0, slack = 0;
  const at = new THREE.Vector3(), other = new THREE.Vector3(), gap = new THREE.Vector3(); // 勾子的位置、第二個勾子的位置，世界座標；gap：另一塊離第一塊多遠
  let whole = 1; // 開始往回拉時，離槍口多遠
  const inScene = (node) => { for (let o = node; o; o = o.parent) if (o === scene) return true; return false; };
  const place = (node, to) => node.position.copy(node.parent.worldToLocal(aim.copy(to)));

  function stop() {
    phase = shot = null;
    show(false, false);
  }

  // 往 goal 前進，到了就回傳 true
  function go(goal, step) {
    way.subVectors(goal, at);
    const far = way.length();
    if (far <= step) { at.copy(goal); return true; }
    at.addScaledVector(way, step / far);
    return false;
  }

  function drawRope(mesh, from, to, loose) {
    const far = from.distanceTo(to), sag = Math.min(far * 0.09, 1.6) * loose, links = mesh.count;
    const point = (k, out) => out.lerpVectors(from, to, k).addScaledVector(UP, -sag * 4 * k * (1 - k));
    for (let i = 0; i < links; i++) {
      point(i / links, a);
      point((i + 1) / links, b);
      way.subVectors(b, a);
      const long = way.length();
      link.position.addVectors(a, b).multiplyScalar(0.5);
      if (long > 1e-5) link.quaternion.setFromUnitVectors(UP, way.divideScalar(long));
      link.scale.set(THICK, Math.max(long, 1e-5), THICK);
      link.updateMatrix();
      mesh.setMatrixAt(i, link.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }

  return {
    get busy() { return phase !== null; },
    fire({ from, target, done, also = null, haul = 0 }) {
      if (phase || !target) return false;
      shot = { from, target, done, also, haul };
      at.copy(from());
      phase = "out";
      time = 0;
      slack = 1;
      return true;
    },
    cancel() { if (phase) stop(); },
    update(dt) {
      if (!phase) return;
      muzzle.copy(shot.from());
      time += dt;
      if (phase !== "empty" && !inScene(shot.target)) phase = "empty";
      if (shot.also && (phase === "empty" || !inScene(shot.also))) shot.also = null;
      if (phase === "out") {
        slack = Math.max(0.35, 1 - time);
        if (go(shot.target.getWorldPosition(aim), OUT * dt)) { phase = "bite"; time = 0; }
        other.copy(at);
      } else if (phase === "bite") {
        shot.target.getWorldPosition(at);
        slack = 0.35 * (1 - Math.min(time / BITE, 1)); // 繩子拉緊
        if (shot.also) other.lerpVectors(at, shot.also.getWorldPosition(gap), Math.min(time / BITE, 1)); // 第二個勾子接著飛到另一塊
        if (time > BITE) { phase = "back"; time = 0; whole = Math.max(at.distanceTo(muzzle), 0.01); gap.subVectors(other, at); }
      } else {
        slack = phase === "empty" ? 0.6 : 0;
        const home = go(muzzle, BACK * (1 + shot.haul) * Math.min(1, 0.25 + time * 2.2) * dt); // 先慢後快
        if (phase === "back") {
          place(shot.target, at);
          if (shot.also) place(shot.also, other.copy(at).addScaledVector(gap, Math.min(1, at.distanceTo(muzzle) / whole))); // 越近靠得越攏
        }
        if (home) {
          const finish = phase === "back" ? shot.done : null;
          stop(); // 先收好，done 裡面才可以馬上再發射一次
          finish?.();
          return;
        }
      }
      show(true, !!shot.also && phase !== "out");
      head.position.copy(at);
      if (tie.visible) {
        second.position.copy(other);
        if (way.subVectors(other, at).lengthSq() > 1e-6) second.quaternion.setFromUnitVectors(FRONT, way.normalize());
        drawRope(tie, at, other, 0.35);
      }
      way.subVectors(at, muzzle);
      if (way.lengthSq() > 1e-6) head.quaternion.setFromUnitVectors(FRONT, way.normalize());
      drawRope(rope, muzzle, at, slack);
    },
  };
}
