// 哥德 × 瑪雅 × 工業革命遺跡 v3（Cyu 用 Blender 製作）：一座漂浮島，島底沉在水裡
// 顏色直接畫在模型的頂點上。資料在 gothic-ruin.bin.gz，由 tools/gothic-ruin.mjs 產生。
import * as THREE from "three";
import { SOLID, GLOW } from "./kit.js";
import { KIND } from "./surface.js";
import { FILE, LIST, MOST, REACH } from "./gothic-ruin-data.js";

const SIZE = 1.6;    // 放大幾倍
const HEIGHT = 4;    // 地面離水面多高
const BRIGHT = 3.6;  // 場景很暗，石頭要調亮才看得清楚
const SHINE = 0.55;  // 符文、水晶和爐火的亮度
const NO_REFLECTION = 1; // 碎石和藤蔓這類細節放這一層，水面倒影就不畫

let pieces = null;

async function load() {
  const answer = await fetch(new URL(FILE, import.meta.url));
  if (!answer.ok) throw Error(`讀不到遺跡模型：${answer.status}`);
  const data = await new Response(answer.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
  let at = 0;
  const take = (type, count) => {
    const part = new type(data, at, count);
    at += part.byteLength;
    for (let i = 1; i < count; i++) part[i] += part[i - 1]; // 檔案裡只記錄和前一個的差
    return part;
  };
  const indices = LIST.map((l) => new Uint32Array(take(Int32Array, l.indices)));
  const rows = (type, n) => LIST.map((l) => Array.from({ length: n }, () => take(type, l.vertices)));
  const positions = rows(Int16Array, 3), rest = rows(Int8Array, 6);
  pieces = LIST.map(({ name, glow, vertices }, k) => {
    const attribute = (get) => {
      const out = new Float32Array(vertices * 3);
      for (let a = 0; a < 3; a++) for (let i = 0; i < vertices; i++) out[i * 3 + a] = get(a, i);
      return new THREE.BufferAttribute(out, 3);
    };
    const light = glow ? SHINE : BRIGHT;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", attribute((a, i) => positions[k][a][i] / 32767 * REACH));
    geometry.setAttribute("normal", attribute((a, i) => rest[k][a][i] / 127));
    geometry.setAttribute("color", attribute((a, i) => ((rest[k][a + 3][i] & 255) / 255) ** 2 * MOST * light));
    const grain = new Uint8Array(vertices * 4);
    for (let i = 3; i < grain.length; i += 4) grain[i] = KIND.painted;
    geometry.setAttribute("aGrain", new THREE.BufferAttribute(grain, 4));
    geometry.setIndex(new THREE.BufferAttribute(indices[k], 1));
    // 每一塊以自己的中心為原點，才能由近到遠畫，被擋住的地方不用算
    geometry.computeBoundingBox();
    const middle = geometry.boundingBox.getCenter(new THREE.Vector3());
    geometry.translate(-middle.x, -middle.y, -middle.z);
    return { name, glow, geometry, middle };
  });
}

// 檔案比較大，先開始下載；讀不到時場景照常，只是沒有遺跡
export const gothicRuinReady = load().then(() => true, (e) => (console.warn(e), false));

export function gothicRuin() {
  const group = new THREE.Group();
  const floats = { floatA: new THREE.Group(), floatB: new THREE.Group() };
  group.add(...Object.values(floats));
  for (const { name, glow, geometry, middle } of pieces ?? []) {
    const mesh = new THREE.Mesh(geometry, glow ? GLOW : SOLID);
    mesh.position.copy(middle);
    mesh.castShadow = mesh.receiveShadow = !glow;
    if (name === "detail") mesh.layers.set(NO_REFLECTION);
    (floats[name] ?? group).add(mesh);
  }
  for (const o of group.children) {
    o.position.multiplyScalar(SIZE);
    o.position.y += HEIGHT;
    o.scale.setScalar(SIZE);
  }
  return {
    group,
    solids: { // 走路時會碰到的部分，由 footing.js 換算。浮在空中的石塊，以及碎石、藤蔓這類細節不會擋住人
      node: group,
      parts: () => pieces?.filter(({ name }) => !floats[name] && name !== "detail").map(({ geometry, middle }) => ({
        geometry, matrix: new THREE.Matrix4().makeScale(SIZE, SIZE, SIZE).setPosition(middle.x * SIZE, middle.y * SIZE + HEIGHT, middle.z * SIZE),
      })),
    },
    blocks: [{ x: 1 * SIZE, z: 1 * SIZE, r: 30 * SIZE }],
    update(t) { // 空中的符文石塊緩緩浮動
      floats.floatA.position.y = HEIGHT + Math.sin(t * 0.45) * 0.7;
      floats.floatB.position.y = HEIGHT + Math.sin(t * 0.37 + 2) * 0.9;
    },
  };
}
