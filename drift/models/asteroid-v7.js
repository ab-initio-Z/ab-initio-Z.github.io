// V7 小行星（Cyu 用 Blender 製作）：無光澤的深色石頭，邊角沒有畫上去的亮線；有發光的裂縫與水晶
// 顏色直接畫在模型的頂點上。資料在 asteroid-v7-data.js，由 tools/asteroid-v7.mjs 產生。
import * as THREE from "three";
import { SOLID, GLOW } from "./kit.js";
import { KIND } from "./surface.js";
import { DATA, LIST, RANGE } from "./asteroid-v7-data.js";

const GLOWS = { CrystalCyan: 0.55, CrystalViolet: 0.7, CrackCyan: 1.1, CrackLava: 1.3 }; // 各種發光部分的亮度

function unpack() {
  const text = atob(DATA), bytes = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i);
  return LIST.map(({ name, used, parts }) => ({
    used, // 原本的場景裡用了幾次，拿來決定出現的機會
    small: name.startsWith("Pebble"),
    parts: parts.map(({ material, emissive, at, vertices, indices }) => {
      const n = vertices * 3, glow = GLOWS[material];
      const take = (type, count) => {
        const part = new type(bytes.buffer, at, count);
        at += (part.byteLength + 3) & ~3;
        return part;
      };
      const position = Float32Array.from(take(Int16Array, n), (v) => v / 32767 * RANGE);
      const normal = Float32Array.from(take(Int8Array, n), (v) => v / 127);
      const color = Float32Array.from(take(Uint8Array, n), (v) => (v / 255) ** 2);
      if (glow) for (let i = 0; i < n; i++) color[i] = (material.startsWith("Crack") ? emissive[i % 3] : color[i]) * glow;
      const grain = new Float32Array(vertices * 4);
      for (let i = 0; i < vertices; i++) {
        grain.set(position.subarray(i * 3, i * 3 + 3), i * 4);
        grain[i * 4 + 3] = KIND.painted;
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.BufferAttribute(position, 3));
      geometry.setAttribute("normal", new THREE.BufferAttribute(normal, 3));
      geometry.setAttribute("color", new THREE.BufferAttribute(color, 3));
      geometry.setAttribute("aGrain", new THREE.BufferAttribute(grain, 4));
      geometry.setIndex(new THREE.BufferAttribute(take(Uint16Array, indices).slice(), 1));
      return { geometry, material: glow ? GLOW : SOLID, glow: !!glow };
    }),
  }));
}

let stones = null;
export const stonesV7 = () => (stones ??= unpack()); // 只解開一次

// 模型預覽用：隨機一顆
export function asteroidV7(random) {
  const all = stonesV7(), group = new THREE.Group();
  for (const { geometry, material } of all[Math.floor(random() * all.length)].parts) group.add(new THREE.Mesh(geometry, material));
  return { group, blocks: [], update() {} };
}
