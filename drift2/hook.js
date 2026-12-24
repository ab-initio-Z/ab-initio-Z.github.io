// 勾索：勾子飛出去、勾住、拉回來。只管動作，勾到什麼由遊戲規則決定
//   const hook = createHook(scene);
//   hook.fire({ from: () => 槍口的世界座標, target: Object3D, done: () => {} });  正在忙的時候回傳 false
//   hook.update(dt);
// target 會被拉到槍口，拉到後呼叫 done()，把 target 拿掉是呼叫的人的事。target 途中被移除時只收繩，不呼叫 done
import * as THREE from "three";
import { PALETTE as P } from "../drift/models/kit.js";
import { claw } from "./props/hookgun.js";

const OUT = 42, BACK = 17, BITE = 0.14; // 飛出去和拉回來每秒幾公尺、勾住時頓一下多久
const LINKS = 14, THICK = 0.014;

const UP = new THREE.Vector3(0, 1, 0), FRONT = new THREE.Vector3(0, 0, -1);
const muzzle = new THREE.Vector3(), aim = new THREE.Vector3(), way = new THREE.Vector3();
const a = new THREE.Vector3(), b = new THREE.Vector3(), link = new THREE.Object3D();

export function createHook(scene) {
  const head = claw(), rope = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 5), new THREE.MeshStandardMaterial({ color: P.rope, roughness: 0.9 }), LINKS);
  rope.frustumCulled = false;
  head.scale.setScalar(1.6); // 飛出去時比較看得到
  head.visible = rope.visible = false;
  scene.add(head, rope);

  let phase = null, shot = null, time = 0, slack = 0;
  const at = new THREE.Vector3(); // 勾子的位置，世界座標
  const attached = () => { for (let o = shot.target; o; o = o.parent) if (o === scene) return true; return false; };

  function stop() {
    phase = shot = null;
    head.visible = rope.visible = false;
  }

  // 往 goal 前進，到了就回傳 true
  function go(goal, step) {
    way.subVectors(goal, at);
    const far = way.length();
    if (far <= step) { at.copy(goal); return true; }
    at.addScaledVector(way, step / far);
    return false;
  }

  function drawRope() {
    const far = muzzle.distanceTo(at), sag = Math.min(far * 0.09, 1.6) * slack;
    const point = (k, out) => out.lerpVectors(muzzle, at, k).addScaledVector(UP, -sag * 4 * k * (1 - k));
    for (let i = 0; i < LINKS; i++) {
      point(i / LINKS, a);
      point((i + 1) / LINKS, b);
      way.subVectors(b, a);
      const long = way.length();
      link.position.addVectors(a, b).multiplyScalar(0.5);
      if (long > 1e-5) link.quaternion.setFromUnitVectors(UP, way.divideScalar(long));
      link.scale.set(THICK, Math.max(long, 1e-5), THICK);
      link.updateMatrix();
      rope.setMatrixAt(i, link.matrix);
    }
    rope.instanceMatrix.needsUpdate = true;
  }

  return {
    get busy() { return phase !== null; },
    fire({ from, target, done }) {
      if (phase || !target) return false;
      shot = { from, target, done };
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
      if (phase !== "empty" && !attached()) phase = "empty";
      if (phase === "out") {
        slack = Math.max(0.35, 1 - time);
        if (go(shot.target.getWorldPosition(aim), OUT * dt)) { phase = "bite"; time = 0; }
      } else if (phase === "bite") {
        shot.target.getWorldPosition(at);
        slack = 0.35 * (1 - Math.min(time / BITE, 1)); // 繩子拉緊
        if (time > BITE) { phase = "back"; time = 0; }
      } else {
        slack = phase === "empty" ? 0.6 : 0;
        const home = go(muzzle, BACK * Math.min(1, 0.25 + time * 2.2) * dt); // 先慢後快
        if (phase === "back") {
          const { target } = shot;
          target.position.copy(target.parent.worldToLocal(aim.copy(at)));
        }
        if (home) {
          const finish = phase === "back" ? shot.done : null;
          stop(); // 先收好，done 裡面才可以馬上再發射一次
          finish?.();
          return;
        }
      }
      head.visible = rope.visible = true;
      head.position.copy(at);
      way.subVectors(at, muzzle);
      if (way.lengthSq() > 1e-6) head.quaternion.setFromUnitVectors(FRONT, way.normalize());
      drawRope();
    },
  };
}
