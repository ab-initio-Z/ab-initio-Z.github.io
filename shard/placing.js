// 東西怎麼站在殘骸上、怎麼跟著風格換色。編輯器（props.js）和星海漂流（drift/models/shard.js）共用。
import * as THREE from "three";
import { KINDS } from "./kinds.js";
import { heightAt, shape, surfaceAt } from "./terrain.js";

export const LOOKS = 3; // 每種東西有幾個樣子
export const seedOf = (kind, look) => Object.keys(KINDS).indexOf(kind) * 100 + look + 1;
export const floats = (kind) => KINDS[kind].lift !== undefined;

const placer = new THREE.Object3D(), UP = new THREE.Vector3(0, 1, 0), slope = new THREE.Vector3(), spin = new THREE.Quaternion();
export function place(item, target = placer) {
  const S = shape.side, { x, z, kind, size } = item;
  target.position.set(x * S, floats(kind) ? surfaceAt(x, z) * S + item.lift : heightAt(x, z) * S - 0.05, z * S);
  slope.copy(UP);
  if (KINDS[kind].flat) { // 平的東西順著地面傾斜，才不會一半埋在土裡
    const far = KINDS[kind].radius * size * 0.7 / S;
    slope.set(heightAt(x - far, z) - heightAt(x + far, z), far * 2, heightAt(x, z - far) - heightAt(x, z + far)).normalize();
  }
  target.quaternion.setFromUnitVectors(UP, slope).multiply(spin.setFromAxisAngle(UP, item.turn));
  target.scale.setScalar(size);
  target.updateMatrix();
  return target;
}

// 把 kinds.js 的記號（只有一個通道有值）換成風格的顏色。1.8 和 kinds.js 的 channel 相同
export function dye(from, to, colors) {
  const tones = [colors.rock, colors.ruin, colors.mana].map((hex) => new THREE.Color(hex));
  for (let k = 0; k < from.length; k += 3) {
    const which = [0, 1, 2].filter((n) => from[k + n] > 1e-4);
    if (which.length !== 1) continue;
    const tone = tones[which[0]], light = from[k + which[0]] * 1.8;
    to[k] = tone.r * light; to[k + 1] = tone.g * light; to[k + 2] = tone.b * light;
  }
}
