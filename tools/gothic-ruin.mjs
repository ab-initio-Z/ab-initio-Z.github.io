// 把 blender-models 的哥德 × 瑪雅遺跡（v3）轉成網頁用的壓縮檔。模型有更新時，在這個倉庫執行：
//   node tools/gothic-ruin.mjs ../blender-models/gothic-maya-ruin/gothic-maya-ruin.glb
// 然後執行 node tools/version.mjs
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";

const file = readFileSync(process.argv[2] ?? "../blender-models/gothic-maya-ruin/gothic-maya-ruin.glb");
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

// 分成幾塊：看不到的不用畫，拍照模式放不下時也可以只放一部分
const GROUPS = [
  ["towers", /^Tower/], ["front", /^(Facade|Calendar_Rose)$/], ["nave", /^Nave$/], ["ground", /^(Plinth_Stairs|Stela_\d)$/],
  ["machine", /^(Boiler_Engine|Engine_Core|Engine_Dais|Pipes)$/], ["island", /^(Island_Rock|Crystals|Shard_\d+)$/],
  ["floatA", /^Float_\d[13579]$/], ["floatB", /^Float_\d[02468]$/], ["detail", /^(Rubble|Ground_Growth|Vines)$/],
];

// 原本場景裡的青綠光和爐火光，直接染在附近的表面上，不用多開即時燈光
const GREEN = [0.05, 0.67, 0.39], EMBER = [1, 0.19, 0.027];
const LIGHTS = [
  [[0, 9.4, -7.6], GREEN, 650], [[0, 5.4, 5], GREEN, 330], [[0, 15.3, 11.6], GREEN, 70],
  [[-8.6, 22.4, 6.5], GREEN, 240], [[-3.75, 4.2, 18.4], GREEN, 110], [[19.5, 3, 3.8], EMBER, 520],
];
function lit(p, n) {
  const sum = [1, 1, 1];
  for (const [at, color, power] of LIGHTS) {
    const d = at.map((v, a) => v - p[a]), far = Math.hypot(...d);
    const face = Math.max(0, (d[0] * n[0] + d[1] * n[1] + d[2] * n[2]) / far);
    for (let a = 0; a < 3; a++) sum[a] += color[a] * power * face / (far * far + 1.5) * 0.09;
  }
  return sum;
}

const REACH = 40, MOST = 4; // 位置和亮度的最大值
const parts = new Map();
for (const node of gltf.nodes) {
  if (node.rotation || node.scale || node.matrix || node.children) throw Error("沒處理過的擺放方式");
  const shift = node.translation ?? [0, 0, 0];
  const name = GROUPS.find(([, rule]) => rule.test(node.name))?.[0];
  if (!name) throw Error("沒分類：" + node.name);
  for (const part of gltf.meshes[node.mesh].primitives) {
    const material = gltf.materials[part.material];
    const strength = material.extensions?.KHR_materials_emissive_strength?.emissiveStrength ?? 1;
    const glow = material.emissiveFactor?.map((v) => v * strength);
    const key = name + (glow ? "Glow" : "");
    if (!parts.has(key)) parts.set(key, { name, glow: !!glow, vertices: [], index: [], seen: new Map() });
    const to = parts.get(key);
    const position = read(part.attributes.POSITION), normal = read(part.attributes.NORMAL), color = read(part.attributes.COLOR_0);
    const map = [];
    for (let i = 0; i < position.length; i += 3) {
      const p = [0, 1, 2].map((a) => position[i + a] + shift[a]), n = [0, 1, 2].map((a) => normal[i + a]);
      const light = glow ? null : lit(p, n);
      const shade = 0.8 + 0.2 * n[1]; // 發光的東西也看得出一點立體
      const c = [0, 1, 2].map((a) => (glow ? glow[a] * shade : color[i + a] * light[a]));
      const v = [
        ...p.map((x) => Math.round(x / REACH * 32767)), ...n.map((x) => Math.round(x * 127)),
        ...c.map((x) => Math.round(Math.sqrt(Math.min(x / MOST, 1)) * 255)), // 開根號，暗色才不會失真
      ];
      const id = v.join();
      if (!to.seen.has(id)) {
        to.seen.set(id, to.vertices.length);
        to.vertices.push(v);
      }
      map.push(to.seen.get(id));
    }
    for (const i of read(part.indices)) to.index.push(map[i]);
  }
}

// 只記錄和前一個的差，壓縮後小很多
const chunks = [], list = [];
const push = (type, count, get) => {
  const out = new type(count);
  let before = 0;
  for (let i = 0; i < count; i++) {
    const v = get(i);
    out[i] = v - before;
    before = v;
  }
  chunks.push(Buffer.from(out.buffer));
};
const order = [...parts.values()].sort((a, b) => GROUPS.findIndex(([n]) => n === a.name) - GROUPS.findIndex(([n]) => n === b.name));
for (const { vertices, index } of order) push(Int32Array, index.length, (i) => index[i]); // 位元組多的放前面，才會對齊
for (const { vertices } of order) for (let a = 0; a < 3; a++) push(Int16Array, vertices.length, (i) => vertices[i][a]);
for (const { vertices } of order) for (let a = 3; a < 9; a++) push(Int8Array, vertices.length, (i) => vertices[i][a]);
for (const { name, glow, vertices, index } of order) list.push({ name, glow, vertices: vertices.length, indices: index.length });

const packed = gzipSync(Buffer.concat(chunks), { level: 9 });
const folder = new URL("../drift/models/", import.meta.url);
writeFileSync(new URL("gothic-ruin.bin.gz", folder), packed);
writeFileSync(new URL("gothic-ruin-data.js", folder), `// 由 tools/gothic-ruin.mjs 產生，不要手動改。來源：blender-models 的 gothic-maya-ruin（Cyu 製作）
export const FILE = "gothic-ruin.bin.gz?v=${createHash("sha256").update(packed).digest("hex").slice(0, 8)}";
export const REACH = ${REACH}, MOST = ${MOST};
export const LIST = ${JSON.stringify(list, null, 2)};
`);
console.log(list.map((l) => `${l.name}${l.glow ? "(光)" : ""} ${l.vertices}v ${l.indices / 3}t`).join("\n"));
console.log("壓縮後", Math.round(packed.length / 1024), "KB");
