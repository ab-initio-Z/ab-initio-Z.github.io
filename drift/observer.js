// 觀察者模式：鏡頭離開小船，自由飛行，也能潛進水裡
import * as THREE from "three";

export const observer = { active: false, speed: 24 };

const LOWEST = -45;
const HIGHEST = 400;
const velocity = new THREE.Vector3();
const wanted = new THREE.Vector3();
const position = new THREE.Vector3();

export function enterObserver(camera) {
  observer.active = true;
  position.copy(camera.position); // 從目前的視角接著飛，不跳鏡頭
  velocity.set(0, 0, 0);
}

export function leaveObserver() {
  observer.active = false;
}

// 往看的方向飛；camera 的旋轉要先設定好
export function flyObserver(camera, { ahead, right, up }, dt) {
  wanted.set(right, 0, -ahead).applyEuler(camera.rotation);
  wanted.y += up;
  if (wanted.lengthSq() > 0) wanted.setLength(observer.speed);
  velocity.lerp(wanted, 1 - Math.exp(-dt * 6));
  position.addScaledVector(velocity, dt);
  position.y = THREE.MathUtils.clamp(position.y, LOWEST, HIGHEST);
  camera.position.copy(position);
  // 貼著水面時會切到一半，直接讓鏡頭落在水上或水下
  if (Math.abs(camera.position.y) < 0.2) camera.position.y = camera.position.y < 0 ? -0.2 : 0.2;
}
