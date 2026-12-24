// 星球殘骸：用「星球殘骸設計」（shard/）做的一片碎裂岩塊，懸在水面上方。
// 要換成別的設計：在編輯器按「存成檔案」，把下載的檔案改名蓋掉 shard.json。
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { Build, SOLID, GLOW, randomFrom } from "./kit.js";
import { KIND } from "./surface.js";
import { KINDS } from "../../shard/kinds.js";
import { dye, floats, place, seedOf } from "../../shard/placing.js";
import * as land from "../../shard/terrain.js";

const ABOVE = 8;     // 岩底最低的地方離水面幾公尺
const BRIGHT = 3;    // 場景很暗，石頭要調亮才看得清楚
const TILT = 0.15;   // 往木筏那邊傾斜一點，從水面上才看得到地表
const SHINE = 0.6;   // 魔脈和符文的亮度

let pieces = null, high = 0;

async function load() {
  const answer = await fetch(new URL("shard.json", import.meta.url), { cache: "no-cache" }); // 換了設計馬上看得到
  if (!answer.ok) throw Error(`讀不到星球殘骸：${answer.status}`);
  const design = await answer.json();
  for (const k of ["heights", "base", "rock"]) land[k].set(design[k]);
  land.ground.set(Array.from(design.ground, Number));
  Object.assign(land.shape, design.shape);
  Object.assign(land.colors, design.colors);
  land.rebuild();
  high = ABOVE - land.range()[0] * land.shape.side;

  // still 不動；driftA、driftB 是漂浮的東西，分兩群各自浮動
  const lists = {};
  const put = (name, glow, geometry) => ((lists[name] ??= { solid: [], glow: [] })[glow ? "glow" : "solid"].push(geometry));
  put("still", false, land.solid(land.mesh));
  put("still", true, land.solid(land.veins));
  const models = new Map(); // 同樣子的東西只做一次
  for (const [n, item] of design.items.entries()) {
    const key = `${item.kind}:${item.look}`;
    if (!models.has(key)) {
      const b = new Build();
      KINDS[item.kind].build(b, randomFrom(seedOf(item.kind, item.look)));
      models.set(key, b.group().children.map(({ geometry, material }) => {
        geometry.deleteAttribute("aGrain");
        const { array } = geometry.attributes.color;
        dye(array.slice(), array, land.colors);
        return { geometry, glow: material === GLOW };
      }));
    }
    const { matrix } = place(item), name = floats(item.kind) ? (n % 2 ? "driftA" : "driftB") : "still";
    for (const { geometry, glow } of models.get(key)) put(name, glow, geometry.clone().applyMatrix4(matrix));
  }
  pieces = Object.entries(lists).flatMap(([name, list]) => ["solid", "glow"].filter((k) => list[k].length).map((k) => {
    const geometry = mergeGeometries(list[k]), color = geometry.attributes.color.array, light = k === "glow" ? SHINE : BRIGHT;
    for (let i = 0; i < color.length; i++) color[i] *= light;
    const grain = new Uint8Array(geometry.attributes.position.count * 4);
    for (let i = 3; i < grain.length; i += 4) grain[i] = KIND.painted;
    geometry.setAttribute("aGrain", new THREE.BufferAttribute(grain, 4));
    return { name, glow: k === "glow", geometry };
  }));
  for (const parts of models.values()) for (const { geometry } of parts) geometry.dispose();
}

// 讀不到時場景照常，只是沒有殘骸
export const shardReady = load().then(() => true, (e) => (console.warn(e), false));

export function shard() {
  const group = new THREE.Group(), parts = { still: new THREE.Group(), driftA: new THREE.Group(), driftB: new THREE.Group() };
  group.add(...Object.values(parts));
  group.rotation.x = TILT;
  for (const { name, glow, geometry } of pieces ?? []) {
    const mesh = new THREE.Mesh(geometry, glow ? GLOW : SOLID);
    mesh.castShadow = mesh.receiveShadow = !glow;
    parts[name].add(mesh);
  }
  const update = (t) => { // 整片很慢地起伏，漂浮的碎片動得多一點
    const y = high + Math.sin(t * 0.21) * 0.35;
    parts.still.position.y = y;
    parts.driftA.position.y = y + Math.sin(t * 0.42) * 0.7;
    parts.driftB.position.y = y + Math.sin(t * 0.35 + 2) * 0.9;
  };
  update(0);
  // 走路時會碰到的部分，由 footing.js 換算。漂浮的碎片不會擋住人。side：懸在空中，要有光柱才上得去
  const solids = { node: parts.still, parts: () => pieces?.filter(({ name }) => name === "still"), side: land.shape.side };
  return { group, blocks: [], solids, update }; // 懸在空中，木筏可以從底下划過去
}
