// 把 blender-models 的 V7 小行星轉成網頁用的檔案。模型有更新時，在這個倉庫執行：
//   node tools/asteroid-v7.mjs ../blender-models/asteroid-belt-matte/asteroid-belt-matte.glb
import { readFileSync, writeFileSync } from "node:fs";

const file = readFileSync(process.argv[2] ?? "../blender-models/asteroid-belt-matte/asteroid-belt-matte.glb");
const jsonSize = file.readUInt32LE(12);
const gltf = JSON.parse(file.subarray(20, 20 + jsonSize));
const binary = file.subarray(28 + jsonSize);

function read(index) {
  const a = gltf.accessors[index], view = gltf.bufferViews[a.bufferView];
  if (view.byteStride) throw Error("沒處理過的排列方式");
  const at = (view.byteOffset ?? 0) + (a.byteOffset ?? 0);
  const [type, size] = { 5126: [Float32Array, 4], 5125: [Uint32Array, 4], 5123: [Uint16Array, 2] }[a.componentType];
  const n = a.count * { SCALAR: 1, VEC3: 3 }[a.type];
  return new type(Uint8Array.from(binary.subarray(at, at + n * size)).buffer);
}

const used = {};
for (const node of gltf.nodes) if (node.mesh !== undefined) used[node.mesh] = (used[node.mesh] ?? 0) + 1;

const RANGE = 1.25; // 座標的上限。放大的水晶會稍微超出 1
const list = [], chunks = [];
let offset = 0;
const push = (array) => {
  const bytes = Buffer.from(array.buffer);
  chunks.push(bytes, Buffer.alloc(-bytes.length & 3)); // 對齊 4 個位元組
  offset += bytes.length + (-bytes.length & 3);
};
gltf.meshes.forEach((mesh, m) => {
  const parts = mesh.primitives.map((part) => {
    const position = read(part.attributes.POSITION), normal = read(part.attributes.NORMAL), color = read(part.attributes.COLOR_0), index = read(part.indices);
    const material = gltf.materials[part.material];
    const info = { material: material.name, emissive: material.emissiveFactor, at: offset, vertices: position.length / 3, indices: index.length };
    if (position.some((v) => Math.abs(v) > RANGE)) throw Error(`${mesh.name} 超出範圍，把 RANGE 調大`);
    push(Int16Array.from(position, (v) => Math.round(v / RANGE * 32767)));
    push(Int8Array.from(normal, (v) => Math.round(v * 127)));
    push(Uint8Array.from(color, (v) => Math.round(Math.sqrt(Math.max(0, Math.min(1, v))) * 255))); // 開根號，暗色才不會失真
    push(Uint16Array.from(index));
    return info;
  });
  list.push({ name: mesh.name, used: used[m] ?? 0, parts });
});
const target = new URL("../drift/models/asteroid-v7-data.js", import.meta.url);
writeFileSync(target, `// 由 tools/asteroid-v7.mjs 產生，不要手動改。來源：blender-models 的 asteroid-belt-matte（Cyu 製作）
export const RANGE = ${RANGE};
export const LIST = ${JSON.stringify(list)};
export const DATA = "${Buffer.concat(chunks).toString("base64")}";
`);
console.log(list.length, "種石頭", Math.round(offset / 1024), "KB");
