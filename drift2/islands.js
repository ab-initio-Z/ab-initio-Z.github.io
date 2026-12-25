// 碎片島嶼：用「星球殘骸設計」（shard/）的地形和東西，做出可以上去走完的小島
// 換長相改 KINDS_OF_ISLAND；名稱見 shard/terrain.js 的 LANDS 和 shard/styles.js 的 STYLES
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { Build, TAU, randomFrom } from "../drift/models/kit.js";
import { STEPPED, lightOf, onStyle } from "../drift/models/style.js";
import { KIND, SURFACE_GLSL, bump, surfaceUniforms } from "../drift/models/surface.js";
import * as land from "../shard/terrain.js";
import { KINDS } from "../shard/kinds.js";
import { STYLES } from "../shard/styles.js";
import { dress } from "./dry.js";
import { DECK, EDGE_X, TREE } from "./home.js";
import { alchemy } from "./props/alchemy.js";
import { chest } from "./props/chest.js";
import { settlement } from "./settlement.js";

const KINDS_OF_ISLAND = [
  { land: "whole", style: "rust", seed: 12, side: 58, rough: 0.55, pieces: 1, thick: 0.34 },
  { land: "impact", style: "frost", seed: 5, side: 66, rough: 0.5, pieces: 2, thick: 0.3 },
  { land: "terrace", style: "marble", seed: 9, side: 62, rough: 0.25, pieces: 1, thick: 0.36 },
  { land: "whole", style: "arcane", seed: 31, side: 56, rough: 0.7, pieces: 2, thick: 0.32 },
  { land: "fangs", style: "star", seed: 4, side: 70, rough: 0.5, pieces: 2, thick: 0.34 },
];
// 每座島上的聚落是哪一種風格（settlement.js 的 FACTIONS，也是 drift/models/style.js 的 PLACES）。第一座島沒有人住過，之後三種輪流
const SETTLERS = ["heavy", "light", "mixed"];
export const settlerOf = (order) => (order > 0 ? SETTLERS[(order - 1) % SETTLERS.length] : null);
const GAP = 0.45; // 島和漂浮物之間留多寬

export const SOLID = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 });
const SHINE = new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color().setScalar(1.5) });
SOLID.userData.shared = SHINE.userData.shared = true;
SOLID.userData.look = "land"; // 在風格編輯器裡是哪一種材質
SOLID.userData.toned = true; // 會跟著風格變，見 dry.js 的 dress
onStyle(() => SHINE.color.setScalar(1.5 * lightOf("glow") / 100));
// 平常是素面。風格編輯器把紋路或凹凸調高時，才長出岩石的紋路
SOLID.onBeforeCompile = (shader) => {
  Object.assign(shader.uniforms, surfaceUniforms);
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>\nvarying vec3 vPlace;")
    .replace("#include <begin_vertex>", "#include <begin_vertex>\nvPlace = position;");
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", `#include <common>\nvarying vec3 vPlace;\n${SURFACE_GLSL}`)
    .replace("#include <color_fragment>", `#include <color_fragment>
      float placeWidth = max(length(dFdx(vPlace)), length(dFdy(vPlace)));
      if (surfaceDetail(${KIND.land}) > 0.0) {
        vec3 veined = diffuseColor.rgb;
        float unusedRough, unusedMetal;
        surfaceLook(${KIND.land}, vPlace, placeWidth, veined, unusedRough, unusedMetal);
        diffuseColor.rgb = mix(diffuseColor.rgb, veined, surfaceDetail(${KIND.land}));
      }
      diffuseColor.rgb = toned(${KIND.land}, diffuseColor.rgb);`)
    .replace("#include <metalnessmap_fragment>", `#include <metalnessmap_fragment>\npolished(${KIND.land}, roughnessFactor, metalnessFactor);`)
    .replace("#include <normal_fragment_maps>", bump(KIND.land, "vPlace", "placeWidth"))
    .replace("#include <aomap_fragment>", STEPPED);
};

const { CELLS, SIDE } = land;
const sampler = (list) => (x, z) => { // 和畫出來的三角形一致，x、z 是邊長的幾倍
  const gx = THREE.MathUtils.clamp((x + 0.5) * CELLS, 0, CELLS), gz = THREE.MathUtils.clamp((z + 0.5) * CELLS, 0, CELLS);
  const i = Math.min(Math.floor(gx), CELLS - 1), j = Math.min(Math.floor(gz), CELLS - 1), u = gx - i, v = gz - j, k = j * SIDE + i;
  const a = list[k], b = list[k + 1], c = list[k + SIDE], d = list[k + SIDE + 1];
  if ((i + j) % 2) return u + v < 1 ? a + u * (b - a) + v * (c - a) : d + (1 - u) * (c - d) + (1 - v) * (b - d);
  return u > v ? a + u * (b - a) + v * (d - b) : a + v * (c - a) + u * (d - c);
};

// kinds.js 的顏色是記號（只有一個通道有值），換成這座島的顏色。和 shard/props.js 的 tint 相同
function tint(geometry, tones) {
  const c = geometry.attributes.color.array;
  for (let k = 0; k < c.length; k += 3) {
    const which = [0, 1, 2].filter((n) => c[k + n] > 1e-4);
    if (which.length !== 1) continue;
    const tone = tones[which[0]], light = c[k + which[0]] * 1.8;
    c[k] = tone.r * light; c[k + 1] = tone.g * light; c[k + 2] = tone.b * light;
  }
}

// 分成幾步做，漂流時一格畫面做一步，才不會頓住。最後回傳島
export function* island({ order, seed }) {
  const make = KINDS_OF_ISLAND[order % KINDS_OF_ISLAND.length], style = STYLES[make.style], S = make.side;
  const random = randomFrom(make.seed * 77 + seed);
  Object.assign(land.shape, { side: S, thick: make.thick, veins: 50 });
  Object.assign(land.colors, style.colors);
  land.generate(make.land, make.seed + (order >= KINDS_OF_ISLAND.length ? order : 0), { rough: make.rough, pieces: make.pieces, gap: 0.12, drift: 0.25 });
  // 靠岸的地方：整座島最靠近漂浮物的那一點，其他地方就一定不會撞到
  const nearest = () => {
    const rockAt = sampler(land.rock);
    let best = { x: 9, z: 0 };
    for (let j = 1; j < CELLS * 2; j++) {
      const z = j / (CELLS * 2) - 0.5;
      for (let x = -0.5; x < Math.min(best.x, 0.5); x += 0.25 / CELLS) if (rockAt(x, z) > 0) { best = { x, z }; break; }
    }
    return best;
  };
  // 把那裡整成一小塊平的登岸處，不會剛好是尖角或陡坡
  const tip = nearest(), landing = sampler(land.heights)(tip.x + 3 / S, tip.z);
  for (let j = 0, k = 0; j < SIDE; j++) for (let i = 0; i < SIDE; i++, k++) {
    const x = (i / CELLS - 0.5 - tip.x) * S, z = (j / CELLS - 0.5 - tip.z) * S;
    if (x > 0.4 && x < 5 && Math.abs(z) < 2.4) land.rock[k] = Math.max(land.rock[k], 0.02);
    land.heights[k] = THREE.MathUtils.lerp(landing, land.heights[k], THREE.MathUtils.smoothstep(Math.hypot(x, z), 3.5, 8));
  }
  const dock = { x: nearest().x, z: tip.z };
  const heights = land.heights.slice(), rock = land.rock.slice();
  const heightAt = sampler(heights), rockAt = sampler(rock);
  const zones = (x, z) => land.zoneAt(x, z);

  // 擺東西：先放一塊可以互動的符文石碑，其他照風格挑
  // 從岸邊走得到的格子，一格半公尺。和 player.js 一樣，一步最多跨 0.5 公尺
  const step = 0.5 / S, half = Math.ceil(0.5 / step), wide = half * 2 + 1, walked = new Uint8Array(wide * wide);
  const survey = (inHouse = () => false) => {
    walked.fill(0);
    const todo = [[Math.round((dock.x + 1.5 / S) / step), Math.round(dock.z / step)]];
    while (todo.length) {
      const [i, j] = todo.pop(), k = (j + half) * wide + i + half;
      if (Math.abs(i) > half || Math.abs(j) > half || walked[k] || rockAt(i * step, j * step) <= 0 || inHouse(i * step * S, j * step * S)) continue;
      walked[k] = 1;
      const y = heightAt(i * step, j * step);
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if ((heightAt((i + di) * step, (j + dj) * step) - y) * S < 0.4) todo.push([i + di, j + dj]);
    }
  };
  survey();
  const reachable = (x, z) => walked[(Math.round(z / step) + half) * wide + Math.round(x / step) + half] === 1;
  const items = [], free = (x, z, r) => rockAt(x, z) > (r + 0.8) / S && items.every((i) => Math.hypot(i.x - x, i.z - z) * S > i.r + r + 0.7) && Math.hypot(x - dock.x, z - dock.z) * S > r + 3.5;
  const put = (kind, x, z, size, turn) => items.push({ kind, x, z, size, turn, r: KINDS[kind].radius * size, y: heightAt(x, z) });
  let stone = null;
  // 石碑靠岸的那一面要走得到，不然摸不到符文
  for (let far = 7; far < 26 && !stone; far += 0.7) for (const a of [0, 0.35, -0.35, 0.7, -0.7]) {
    const x = dock.x + Math.cos(a) * far / S, z = dock.z + Math.sin(a) * far / S;
    const flat = Math.abs(heightAt(x + 0.02, z) - heightAt(x - 0.02, z)) + Math.abs(heightAt(x, z + 0.02) - heightAt(x, z - 0.02));
    if (!stone && flat < 0.02 && free(x, z, 1.2) && reachable(x + Math.cos(a + Math.PI) * 2.2 / S, z + Math.sin(a + Math.PI) * 2.2 / S)) { put("rune", x, z, 1.05, Math.PI / 2 + a * 0.5); stone = items[0]; }
  }
  // 煉金台放在離岸不遠的地方，資源箱要多走幾步
  const spots = {};
  const levelAt = (x, z, y) => Math.max(...[[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dz]) => Math.abs(heightAt(x + dx / S, z + dz / S) - y))) * S;
  const claim = (name, x, z, r, far = false) => {
    const y = heightAt(x, z), turn = Math.atan2(dock.x - x, dock.z - z); // 正面朝著岸邊
    spots[name] = { x: x * S, y: y * S, z: z * S, r, turn, far };
    items.push({ kind: null, x, z, size: 1, turn, r, y });
  };
  const AROUND = [0.45, -0.45, 0.8, -0.8, 0.15, -0.15, 1.1, -1.1]; // 從岸邊看出去的角度
  const near = (name, far, a, r) => {
    const x = dock.x + Math.cos(a) * far / S, z = dock.z + Math.sin(a) * far / S;
    if (!spots[name] && levelAt(x, z, heightAt(x, z)) <= 0.3 && free(x, z, r) && reachable(x, z)) claim(name, x, z, r);
  };
  for (let far = 4.6; far < 15 && !spots.forge; far += 0.6) for (const a of AROUND) near("forge", far, a, 1.1);
  yield;

  // 聚落：先蓋房子，再重算哪裡走得到，箱子才不會被房子擋住
  const faction = settlerOf(order), town = faction && (yield* settlement({
    seed: make.seed * 31 + seed, faction, side: S,
    heightAt: (x, z) => (rockAt(x / S, z / S) > 0 ? heightAt(x / S, z / S) * S : -Infinity),
    free: (x, z, r) => free(x / S, z / S, r),
    take: (x, z, r) => items.push({ kind: null, x: x / S, z: z / S, size: 1, turn: 0, r, y: heightAt(x / S, z / S) }),
    toward: { x: dock.x * S, z: dock.z * S },
    reach: (x, z) => reachable(x / S, z / S),
  }));
  if (town?.buildings.length) survey((x, z) => town.buildings.some((b) => {
    const c = Math.cos(b.turn), s = Math.sin(b.turn), dx = x - b.x, dz = z - b.z, u = Math.abs(c * dx - s * dz), w = s * dx + c * dz;
    return (u < b.half.x + 0.5 && Math.abs(w) < b.half.z + 0.5) || (u < 2 && w > 0 && w < b.out + 0.5); // 房子和門口的台階
  }));

  // 第二座島開始，箱子放在主樹的氧氣範圍外，離樹 31 到 44 公尺，讓玩家自己決定要不要走過去
  if (order > 0) {
    const tx = dock.x + (TREE.x - EDGE_X - GAP) / S, tz = dock.z + (TREE.z + 1.2) / S;
    let best = null;
    for (let j = -half; j <= half; j += 2) for (let i = -half; i <= half; i += 2) {
      const x = i * step, z = j * step, away = Math.hypot(x - tx, z - tz) * S, score = Math.abs(away - 35) + 5 * Math.abs(Math.sin(i * 12.9 + j * 78.2));
      if (away < 31 || away > 44 || !reachable(x, z) || (best && score >= best.score) || !free(x, z, 0.9) || levelAt(x, z, heightAt(x, z)) > 0.3) continue;
      best = { x, z, score };
    }
    if (best) claim("chest", best.x, best.z, 0.9, true);
  }
  for (let far = 14; far < 27 && !spots.chest; far += 0.6) for (const a of AROUND) near("chest", far, a, 0.9);
  const landmark = { rust: "arch", frost: "portal", marble: "tower", arcane: "portal", star: "arch" }[make.style];
  const before = items.length;
  for (let t = 0; t < 300 && items.length === before; t++) {
    const x = (random() - 0.5) * 0.6 + 0.08, z = (random() - 0.5) * 0.6;
    if (free(x, z, KINDS[landmark].radius * 1.7)) put(landmark, x, z, 1.7, random() * TAU);
  }
  for (let t = 0; t < 900 && items.length < 30; t++) {
    const x = random() - 0.5, z = random() - 0.5, list = style.plants[zones(x, z)] ?? style.plants.plain;
    const kind = list[Math.floor(random() * list.length)], size = 0.7 + random() * 0.7;
    if (kind !== "rune" && free(x, z, KINDS[kind].radius * size)) put(kind, x, z, size, random() * TAU);
  }
  yield;

  land.rebuild();
  const body = [land.solid(land.mesh)], glow = [land.solid(land.veins)];
  yield;

  const tones = [style.colors.rock, style.colors.ruin, style.colors.mana].map((hex) => new THREE.Color(hex));
  const spot = new THREE.Object3D();
  function build(kind, position, turn, size) {
    const b = new Build();
    KINDS[kind].build(b, random);
    spot.position.copy(position);
    spot.rotation.set(0, turn, 0);
    spot.scale.setScalar(size);
    spot.updateMatrix();
    for (const part of b.group().children) {
      const g = part.geometry;
      g.deleteAttribute("aGrain");
      tint(g, tones);
      g.applyMatrix4(spot.matrix);
      (part.castShadow ? body : glow).push(g);
    }
  }
  const at = new THREE.Vector3();
  for (const [n, i] of items.entries()) {
    if (i.kind) build(i.kind, at.set(i.x * S, i.y * S - 0.06, i.z * S), i.turn, i.size);
    if (n % 6 === 5) yield;
  }
  yield;
  // 漂在島四周的碎塊
  for (let n = 0; n < 16; n++) {
    const a = -1.9 + random() * 3.8, r = S * (0.52 + random() * 0.28), kind = style.floats[Math.floor(random() * style.floats.length)]; // 不放在漂浮物那一側
    build(kind, at.set(Math.cos(a) * r, (random() - 0.62) * S * 0.5, Math.sin(a) * r), random() * TAU, 0.8 + 2.4 * random() ** 2);
  }
  yield;

  const group = new THREE.Group(), inner = new THREE.Group();
  const solid = new THREE.Mesh(mergeGeometries(body), SOLID), shine = new THREE.Mesh(mergeGeometries(glow), SHINE);
  solid.castShadow = solid.receiveShadow = true;
  group.add(inner.add(solid, shine));
  for (const g of [...body, ...glow]) g.dispose();

  const props = { forge: spots.forge && alchemy(), chest: spots.chest && chest() };
  for (const [name, prop] of Object.entries(props)) if (prop) {
    const { x, y, z, turn } = spots[name];
    prop.group.position.set(x, y - 0.03, z);
    prop.group.rotation.y = turn;
    group.add(prop.group);
  }
  if (town) group.add(town.group);
  dress(group, faction); // 每種聚落的島可以有自己的風格
  const blocks = Object.values(spots).map(({ x, y, z, r }) => ({ x0: x, z0: z, x1: x, z1: z, y0: y - 1, y1: y + 1.4, r: r * 0.62 }));
  const walls = items.filter((i) => i.kind && !KINDS[i.kind].flat && i.kind !== "arch").map((i) => ({ x0: i.x * S, z0: i.z * S, x1: i.x * S, z1: i.z * S, y0: i.y * S - 1, y1: i.y * S + 2.2, r: i.r * (i.kind === "crystal" || i.kind === "rubble" ? 0.6 : 0.5) }));
  return {
    group, walls: [...walls, ...blocks, ...(town?.walls ?? [])], side: S, spots, props, town,
    // 停好時，島在漂浮物座標裡的位置
    offset: new THREE.Vector3(EDGE_X + GAP - dock.x * S, DECK - landing * S, -1.2 - dock.z * S),
    rune: stone && new THREE.Vector3(stone.x * S, stone.y * S, stone.z * S),
    color: tones[2],
    groundAt(x, z, feet) {
      const u = x / S, v = z / S;
      if (!land.inside(u, v) || rockAt(u, v) <= 0) return null;
      const y = heightAt(u, v) * S;
      return y <= feet + 0.55 ? y : null;
    },
    // 地面多高，島外是 null
    top: (x, z) => (land.inside(x / S, z / S) && rockAt(x / S, z / S) > 0 ? heightAt(x / S, z / S) * S : null),
    // 是不是在島的岩石裡面
    holds({ x, y, z }) {
      const u = x / S, v = z / S, deep = rockAt(u, v);
      if (!land.inside(u, v) || deep <= 0) return false;
      const top = heightAt(u, v) * S;
      return y < top && y > top - make.thick * Math.min(deep / 0.24, 1) ** 0.8 * S;
    },
    // 前面是走不上去的陡坡或崖壁
    blocked: (x, z, feet) => land.inside(x / S, z / S) && rockAt(x / S, z / S) > 0 && heightAt(x / S, z / S) * S > feet + 0.5,
    // 鏡頭不要鑽進山裡和房子裡
    room(from, way, far) {
      if (town) far = town.room(from, way, far);
      for (let d = 0.8; d < far; d += 0.35) {
        const u = (from.x + way.x * d) / S, v = (from.z + way.z * d) / S;
        if (land.inside(u, v) && rockAt(u, v) > 0 && heightAt(u, v) * S > from.y + way.y * d - 0.35 && from.y + way.y * d > heightAt(u, v) * S - 6) return d - 0.35;
      }
      return far;
    },
    update(t) { for (const prop of Object.values(props)) prop?.update(t); },
  };
}
