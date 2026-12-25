// 道具預覽：看 drift2/props/ 的東西有多大、會怎麼動、用了多少三角形，也可以試黑霧、勾索和聲音
// 新增一種道具：在 THINGS 加一筆
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { randomFrom } from "../drift/models/kit.js";
import { createTraveler } from "../drift/models/traveler.js";
import { dress, dry } from "../drift2/dry.js";
import { alchemy } from "../drift2/props/alchemy.js";
import { amber } from "../drift2/props/amber.js";
import { bottle } from "../drift2/props/bottle.js";
import { cherry } from "../drift2/props/cherry.js";
import { chest } from "../drift2/props/chest.js";
import { chime } from "../drift2/props/chime.js";
import { crop } from "../drift2/props/crop.js";
import { fence } from "../drift2/props/fence.js";
import { FISH, bobber, fishLine, fishbowl, fishingRod, starfish } from "../drift2/props/fishing.js";
import { hookgun } from "../drift2/props/hookgun.js";
import { fadeRoofs, roof, wall } from "../drift2/props/house.js";
import { ice } from "../drift2/props/ice.js";
import { lamppost } from "../drift2/props/lamppost.js";
import { lantern } from "../drift2/props/lantern.js";
import { radio } from "../drift2/props/radio.js";
import { rug } from "../drift2/props/rug.js";
import { sapling } from "../drift2/props/sapling.js";
import { toolbox } from "../drift2/props/toolbox.js";
import { ANIMALS, animal, specimen } from "../drift2/animals.js";
import { createFinale } from "../drift2/finale.js";
import { TREE, createHome } from "../drift2/home.js";
import { createHologram } from "../drift2/hologram.js";
import { createHook } from "../drift2/hook.js";
import { createKun } from "../drift2/kun.js";
import { createMist } from "../drift2/mist.js";
import { loadStyle } from "../drift2/light.js";
import { createSound } from "../drift2/sound.js";
import { createSky, setSkyScale, setTime } from "../drift2/sky.js";
import { createWeather, deckFloor } from "../drift2/weather.js";
import { RAIN, weatherAt } from "../drift2/game/rain.js";
import { FACTIONS, settlement, settlementReady } from "../drift2/settlement.js";

const $ = (id) => document.getElementById(id);
const sound = createSound();

// make 回傳模型；amount 是滑桿：[名稱, 一開始的值, 拉動時做什麼]；more 是更多滑桿，寫法一樣；act 是按鈕：[名稱, 按下時做什麼]
const THINGS = {
  chest: { name: "生鏽資源箱", make: chest, amount: ["打開多少", 0, (thing, k) => thing.open(k)] },
  alchemy: { name: "初級煉金台", make: alchemy, amount: ["運轉多快", 0, (thing, k) => thing.work(k)] },
  sapling: { name: "樹苗", make: sapling, amount: ["長大多少", 1, (thing, k) => thing.grow(k)] },
  crop: { name: "作物：燈籠果", make: crop, amount: ["長大多少", 1, (thing, k) => thing.grow(k)] },
  amber: { name: "琥珀", make: amber },
  ice: { name: "冰", make: ice },
  lantern: { name: "掛燈", make: lantern },
  radio: { name: "收音機", make: radio },
  cherry: { name: "櫻花盆栽", make: cherry },
  rug: { name: "編織地毯", make: rug },
  chime: { name: "風鈴", make: chime },
  lamppost: { name: "燈柱", make: lamppost },
  fence: { name: "圍欄", make: fence },
  wall: { name: "蓋家：牆", make: (random) => wall("wall", random) },
  window: { name: "蓋家：窗", make: (random) => wall("window", random), amount: ["多亮", 1, (thing, k) => thing.light(k)] },
  door: { name: "蓋家：門", make: (random) => wall("door", random), amount: ["開多少", 0, (thing, k) => thing.open(k)], act: ["開關門", (thing) => { thing.wide = !thing.wide; $("amount").value = thing.wide ? 1 : 0; slide(); sound.play("door"); }] },
  roof: { name: "蓋家：一格屋頂", make: (random) => roof({}, random) },
  house: { name: "蓋家：一整間", make: houseScene, amount: ["屋頂多透明", 0, (thing, k) => thing.fade(1 - k)], act: ["換一種格局", (thing) => { thing.next(); count(); sound.play("wall"); }] },
  bottle: { name: "漂流瓶", make: bottle, lift: 0.9 },
  toolbox: { name: "舊工具箱", make: toolbox, lift: 0.9 },
  hookgun: { name: "勾索槍", make: hookgun, lift: 0.9, amount: ["繩捲轉多快", 0, (thing, k) => (thing.turning = k * 20)] },
  ...Object.fromEntries(Object.entries(ANIMALS).flatMap(([id, { name }]) => [
    [id, { name: `動物：${name}`, make: () => pet(id), amount: ["走多快", 0, (thing, k) => (thing.pace = k)], act: ["摸摸牠", (thing) => { thing.pat(); sound.play("pet"); }] }],
    [`${id}Amber`, { name: `琥珀標本：${name}`, make: () => amberPet(id), amount: ["化開多少", 0, (thing, k) => thing.to(k)], act: ["化開，再包起來", (thing) => thing.play()] }],
  ])),
  fishing: { name: "釣魚：整套動作", make: fishScene, act: ["拋竿", (thing) => { $("act").textContent = ["拋竿", "咬餌", "收竿"][thing.next()]; }] },
  rod: { name: "釣竿", make: rodAlone, lift: 0.9, amount: ["彎多少", 0, (thing, k) => thing.bend(k)], more: [["捲線器轉多快", 0, (thing, k) => (thing.turning = k * 20)]] },
  bobber: { name: "浮標", make: bobber, lift: 0.9, amount: ["沉下去多少", 0, (thing, k) => thing.sink(k)] },
  ...Object.fromEntries(FISH.map(({ name }, i) => [`fish${i}`, { name: `星魚：${name}`, make: (random) => fishAlone(i, random), lift: 0.9 }])),
  fishbowl: { name: "玻璃缸", make: bowlScene, act: ["換幾隻魚", (thing) => { thing.next(); count(); }] },
  hook: { name: "勾索的動作", make: hookScene, act: ["發射", (thing) => thing.fire()] },
  ...Object.fromEntries(Object.entries(FACTIONS).map(([id, f]) => [id, { name: `聚落：${f.name}`, make: () => village(id), big: true }])),
  planet: { name: "影像：裂開的星球", make: () => holoScene("planet"), space: true, act: ["從頭播放", (thing) => thing.again()] },
  mist: { name: "黑霧", make: mistScene, wide: true, amount: ["氧氣用掉多少", 0, (thing, k) => (thing.danger = k)], act: ["種下樹苗，推開黑霧", (thing) => { thing.push(); sound.play("plant"); }] },
  rain: { name: "天氣：光雨", make: rainScene, wide: true, amount: ["天氣走到哪裡", 0.4, (thing, k) => thing.to(k)], act: ["從頭播放（快 4 倍）", (thing) => thing.play()] },
  kun: { name: "鯤（全長 180 公尺）", make: kunScene, wide: true, amount: ["游多快", 0.4, (thing, k) => (thing.pace = k * 20)], act: ["叫一聲", () => sound.play("kunCall")],
    more: [["往哪邊彎（中間是直的）", 0.5, (thing, k) => (thing.turn = k * 2 - 1)], ["光點多亮", 1, (thing, k) => (thing.glow = k)], ["離多近（低頻的聲音）", 0, (thing, k) => sound.mood({ kun: k })]] },
  finale: { name: "結尾：樹頂的光環", make: finaleScene, wide: true, act: ["播放", (thing) => { thing.play(); sound.play("finale"); }] },
};

/* ---------- 畫面 ---------- */

const renderer = new THREE.WebGLRenderer({ canvas: $("view"), antialias: true });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(45, 1, 0.05, 2000);
const controls = new OrbitControls(camera, renderer.domElement);
const fill = new THREE.HemisphereLight(0xc3d0ff, 0x38436a, 2), sun = new THREE.DirectionalLight(0xffd2a8, 3);
sun.position.set(-4, 7, 5);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.normalBias = 0.02;
Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6 });
const floor = new THREE.Mesh(new THREE.CircleGeometry(5, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x39456d, roughness: 1 }));
floor.receiveShadow = true;
const stars = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ color: 0xcfdcff, size: 2, sizeAttenuation: false }));
{
  const random = randomFrom(5), list = [];
  for (let i = 0; i < 2600; i++) list.push(...new THREE.Vector3().randomDirection().multiplyScalar(900 + random() * 200).toArray());
  stars.geometry.setAttribute("position", new THREE.Float32BufferAttribute(list, 3));
}
const traveler = createTraveler();
dry(traveler.group);
traveler.group.rotation.y = Math.PI; // 和道具一樣面向 +z
scene.add(fill, sun, floor, stars, traveler.group);
await loadStyle(); // 材質和遊戲相同；光是這一頁自己的

/* ---------- 需要場景的東西 ---------- */

function hookScene() {
  const group = new THREE.Group(), gun = hookgun(), hook = createHook(group);
  gun.group.position.set(0.32, 1.25, 0.35);
  gun.group.rotation.y = Math.PI;
  group.add(gun.group);
  let n = 0, last = 0, prize = null;
  const place = () => {
    prize = (n++ % 2 ? amber : ice)(randomFrom(n));
    prize.group.position.set(-2 + (n % 3) * 1.8, 0.6 + (n % 2), 9);
    group.add(prize.group);
  };
  place();
  return {
    group,
    fire() {
      if (hook.fire({ from: () => gun.group.localToWorld(gun.muzzle.clone()), target: prize.group, done() { sound.play("got"); prize.group.removeFromParent(); place(); } })) sound.play("hook");
    },
    update(t) {
      const dt = Math.min(t - last, 0.1);
      last = t;
      gun.group.lookAt(gun.group.position.clone().multiplyScalar(2).sub(prize.group.getWorldPosition(new THREE.Vector3())));
      gun.hook.visible = !hook.busy;
      gun.turning = hook.busy ? 16 : 0;
      gun.update(t);
      prize.update(t);
      hook.update(dt);
    },
    drop() { hook.cancel(); },
  };
}

function mistScene() {
  const mist = createMist(), home = new THREE.Vector3(), player = new THREE.Vector3();
  let last = null, radius = 15;
  return {
    group: mist.group, danger: 0,
    push() { radius += 5; mist.push(); },
    update(t) {
      const dt = last === null ? 0 : Math.min(t - last, 0.1);
      last = t;
      player.set(traveler.group.position.x, 0, this.danger > 0 ? 18 : 0); // 離開範圍時，人在漂浮物後方
      traveler.group.position.z = player.z;
      mist.update(dt, { home, yaw: 0, radius, player, danger: this.danger });
      sound.mood({ danger: this.danger, dark: 0 });
    },
  };
}

// 結尾：主樹在原點，後面是黑霧
function finaleScene() {
  const group = new THREE.Group(), home = createHome(), finale = createFinale(), mist = createMist(), middle = new THREE.Vector3();
  home.group.position.copy(TREE).negate();
  finale.set(true);
  group.add(home.group, finale.group, mist.group);
  let last = null;
  return {
    group, finale,
    play() { finale.play(); },
    update(t) {
      const dt = last === null ? 0 : Math.min(t - last, 0.1);
      last = t;
      home.update(t, dt, 0, 0);
      finale.update(dt, t);
      mist.away = finale.opened;
      mist.update(dt, { home: middle, radius: 35 });
    },
  };
}

// 蓋好的房子：看牆、門、窗和屋頂接起來的樣子。字母是有地基的格子，牆自動圍在外面
const PLANS = [["xxx", "xxx"], ["xx", "xxx", ".xx"], ["x"], ["xxxx", "x..x", "xxxx"], ["xxx", "xxx", "xxx"]];
let plan = 0;
function houseScene() {
  const group = new THREE.Group();
  let roofs = [], k = 1;
  function build() {
    const random = randomFrom(seed + plan * 7), rows = PLANS[plan], has = (x, z) => rows[z]?.[x] === "x", inner = new THREE.Group();
    roofs = [];
    let n = 0;
    rows.forEach((row, z) => [...row].forEach((_, x) => {
      if (!has(x, z)) return;
      const cell = new THREE.Group();
      cell.position.set((x - (rows[0].length - 1) / 2) * 2, 0, (z - (rows.length - 1) / 2) * 2);
      inner.add(cell);
      for (const [dx, dz, turn] of [[0, -1, 0], [-1, 0, Math.PI / 2], [0, 1, Math.PI], [1, 0, -Math.PI / 2]]) if (!has(x + dx, z + dz)) {
        const made = wall(dz === 1 && x === Math.floor(rows[0].length / 2) ? "door" : n++ % 3 === 1 ? "window" : "wall", random);
        made.group.rotation.y = turn;
        made.group.position.set(dx * 0.07, 0, dz * 0.07); // 剛好在兩格正中間，和遊戲一樣
        cell.add(made.group);
      }
      const top = roof({ n: has(x, z - 1), s: has(x, z + 1), e: has(x + 1, z), w: has(x - 1, z), ne: has(x + 1, z - 1), nw: has(x - 1, z - 1), se: has(x + 1, z + 1), sw: has(x - 1, z + 1) }, random);
      cell.add(top.group);
      roofs.push(top);
    }));
    group.clear();
    group.add(inner);
    fadeRoofs(roofs, k);
  }
  build();
  return { group, update() {}, fade(to) { k = to; fadeRoofs(roofs, k); }, next() { plan = (plan + 1) % PLANS.length; build(); } };
}

// 釣魚：按一次拋竿、再按一次咬餌、再按一次收竿
function rodAlone() { const made = fishingRod(); made.group.rotation.x = 0.5; return made; }
function fishAlone(kind, random) { const made = starfish(kind, random); made.group.rotation.y = -2.2; return made; } // 側著看
function fishScene() {
  const group = new THREE.Group(), pole = fishingRod(), float = bobber(), line = fishLine();
  const tip = new THREE.Vector3(), at = new THREE.Vector3(), rest = new THREE.Vector3(1.2, 0.35, -4.6);
  pole.group.position.set(-1.1, 1.05, -0.35);
  group.add(pole.group, float.group, line.group);
  group.rotation.y = Math.PI; // 和旅人面向同一邊
  group.position.set(-3, 0, 0);
  let fish = null, kind = 0, step = 0, start = 0, last = null, bend = 0, sink = 0;
  return {
    group,
    next() {
      step = (step + 1) % 3;
      start = last;
      sound.play(["reel", "cast", "bite"][step]);
      if (fish) group.remove(fish.group);
      fish = step === 0 ? starfish(kind++ % 3, randomFrom(kind)) : null;
      if (fish) group.add(fish.group);
      return step;
    },
    update(t) {
      const dt = last === null ? 0 : Math.min(t - last, 0.1), since = t - start;
      last = t;
      const swing = step === 1 ? Math.max(0, 1 - since * 2.2) : step === 0 && fish ? Math.min(1, since * 1.6) : 0; // 竿子往後揚多少
      bend += ((step === 2 ? 0.75 + Math.sin(t * 17) * 0.12 : step === 0 && fish && since < 0.9 ? 0.6 : step === 1 && since < 0.35 ? -0.35 : 0.06) - bend) * (1 - Math.exp(-dt * 9));
      sink += ((step === 2 ? 1 : 0) - sink) * (1 - Math.exp(-dt * 10));
      pole.group.rotation.x = 0.5 + swing * 0.55;
      pole.bend(bend);
      pole.turning = step === 0 && fish && since < 0.9 ? -16 : step === 1 && since < 0.6 ? 20 : 0;
      pole.update(t);
      pole.group.updateMatrixWorld();
      group.worldToLocal(pole.group.localToWorld(tip.copy(pole.tip)));
      const out = step === 0 ? 1 - Math.min(1, since * 1.1) : step === 1 ? 1 - (1 - Math.min(1, since / 0.7)) ** 2 : 1;
      at.lerpVectors(tip, rest, step === 0 && !fish ? 0 : out);
      at.y += Math.sin(out * Math.PI) * (step === 1 ? 1.1 : 0.4) - (out < 0.05 ? 0.45 : 0);
      float.group.position.copy(at);
      float.group.scale.setScalar(1);
      float.sink(sink);
      float.update(t);
      if (fish) {
        fish.group.position.copy(at).y -= 0.32;
        fish.group.rotation.set(0.9 * (1 - out), t * 0.8, 0);
        fish.update(t);
      }
      at.y += 0.05 - sink * 0.34;
      line.set(tip, at, step === 2 ? 0.02 : 0.05 + out * 0.35);
    },
  };
}
const BOWLS = [[0, 1, 2], [], [1], [0, 2]];
function bowlScene(random) {
  const made = fishbowl(random);
  let n = 0;
  made.show(BOWLS[0]);
  made.next = () => made.show(BOWLS[n = (n + 1) % BOWLS.length]);
  return made;
}

// 鯤：旁邊放漂浮物，比出牠有多大
function kunScene() {
  const group = new THREE.Group(), kun = createKun(), home = createHome();
  home.group.position.set(-46, 24, 40).sub(TREE);
  home.group.traverse((o) => { o.userData.ground = true; }); // 三角形只算鯤的
  group.add(kun.group, home.group);
  let last = null;
  return {
    group, pace: 8, turn: 0, glow: 1,
    update(t) {
      const dt = last === null ? 0 : Math.min(t - last, 0.1);
      last = t;
      home.update(t, dt, 0, 0);
      kun.update(dt, t, this);
    },
  };
}

// 動物：走路時繞圈，停下時看著旅人
function pet(kind) {
  const group = new THREE.Group(), made = animal(kind, seed), head = new THREE.Vector3();
  group.add(made.group);
  let last = null, way = 0, joy = 0, happy = 0;
  return {
    group, pace: 0,
    pat() { joy = 2.4; },
    update(t) {
      const dt = last === null ? 0 : Math.min(t - last, 0.1);
      last = t;
      joy -= dt;
      happy += ((joy > 0 ? 1 : 0) - happy) * (1 - Math.exp(-dt * 6));
      const pace = joy > 0 ? 0 : this.pace; // 摸的時候停下來
      way += pace * dt / 0.7;
      made.group.position.set(0.7 * Math.sin(way), 0, 0.7 * Math.cos(way) - 0.7);
      made.group.rotation.y = way + Math.PI / 2 * Math.min(1, way * 4);
      made.group.updateMatrixWorld();
      made.update(dt, t, { pace, happy, look: traveler.group.visible && !pace ? head.copy(traveler.group.position).setY(1.5) : null });
    },
  };
}
function amberPet(kind) {
  const made = specimen(kind, seed);
  let last = null, k = 0, way = 0;
  made.to = (to) => { k = to; way = 0; made.melt(k); };
  made.play = () => { way = k < 0.5 ? 1 : -1; sound.play(way > 0 ? "melt" : "catch"); };
  made.update = (t) => {
    const dt = last === null ? 0 : Math.min(t - last, 0.1);
    last = t;
    if (!way) return;
    k = THREE.MathUtils.clamp(k + way * dt / (way > 0 ? 1.8 : 0.7), 0, 1);
    made.melt(k);
    $("amount").value = k;
    $("amountValue").textContent = `${Math.round(k * 100)}%`;
    if (k === 0 || k === 1) way = 0;
  };
  return made;
}

// 光雨：從開始下到放晴結束，和遊戲用同一份時間表（game/rain.js）
let dome = null; // 天空只畫一次
function rainScene() {
  const group = new THREE.Group(), home = createHome(), weather = createWeather({ calm: matchMedia("(prefers-reduced-motion: reduce)").matches }), player = new THREE.Vector3();
  dome ??= createSky(renderer, true).group;
  home.group.position.copy(TREE).negate();
  group.add(dome, home.group, weather.group);
  let last = null, k = 0, playing = false;
  const floor = deckFloor(home), draw = (dt, t) => weather.update(dt, t, { ...weatherAt(RAIN.from + k * (RAIN.end - RAIN.from)), home: home.group, player, floor });
  return {
    group,
    to(to) { k = to; playing = false; },
    play() { k = 0; playing = true; },
    update(t) {
      const dt = last === null ? 0 : Math.min(t - last, 0.1);
      last = t;
      if (playing) {
        k = Math.min(1, k + dt * 4 * 4.5 / (RAIN.end - RAIN.from));
        $("amount").value = k;
        $("amountValue").textContent = `${Math.round(k * 100)}%`;
        if (k === 1) playing = false;
      }
      setTime(t);
      dome.position.copy(camera.position);
      group.updateMatrixWorld();
      traveler.group.getWorldPosition(player);
      home.update(t, dt, 0, 0);
      draw(dt, t);
      sound.mood({ rain: weatherAt(RAIN.from + k * (RAIN.end - RAIN.from)).rain });
    },
    drop() { weather.update(0, 0, { rain: 0, clear: 0, home: home.group, player }); },
  };
}

// 全息影像：和遊戲裡一樣，從符文上方投出來
const dot = { value: 1 };
function holoScene(kind) {
  const holo = createHologram(dot), group = new THREE.Group(), at = new THREE.Vector3(0, 2.4, 0), root = new THREE.Vector3(0, 0.05, 0);
  let last = 0;
  const again = () => holo.show(kind, group, at, root);
  return {
    group, again,
    update(t) {
      if (!holo.kind) { holo.update(t, 0); again(); }
      holo.update(t, Math.min(t - last, 0.1));
      last = t;
    },
    drop() { holo.close(); },
  };
}

// 聚落：放在一塊有起伏的地上，和真的島差不多大
function village(faction) {
  const SIDE = 62, taken = [], group = new THREE.Group();
  const heightAt = (x, z) => Math.sin(x * 0.11 + seed) * 0.9 + Math.sin(z * 0.13 + seed * 2) * 0.8 + Math.sin((x + z) * 0.05) * 0.6;
  const work = settlement({ seed, faction, side: SIDE, heightAt, toward: { x: 0, z: SIDE }, free: (x, z, r) => Math.hypot(x, z) + r < SIDE / 2 && taken.every((o) => Math.hypot(o.x - x, o.z - z) > o.r + r + 0.7), take: (x, z, r) => taken.push({ x, z, r }) });
  let step = work.next();
  while (!step.done) step = work.next();
  const ground = new THREE.PlaneGeometry(SIDE, SIDE, 62, 62).rotateX(-Math.PI / 2), { position } = ground.attributes;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), z = position.getZ(i), k = Math.min(1, SIDE / 2 / (Math.hypot(x, z) || 1)); // 收成圓的
    position.setXYZ(i, x * k, heightAt(x * k, z * k), z * k);
  }
  ground.computeVertexNormals();
  const land = new THREE.Mesh(ground, new THREE.MeshStandardMaterial({ color: 0x4d5672, roughness: 1, flatShading: true }));
  land.receiveShadow = true;
  land.userData.ground = true;
  group.add(land, dress(step.value.group, faction)); // 和遊戲一樣，用這種聚落自己的風格
  return { group, update() {} };
}

/* ---------- 切換 ---------- */

const query = new URLSearchParams(location.search);
let name = Object.hasOwn(THINGS, query.get("m") ?? "") ? query.get("m") : "chest", seed = Number(query.get("seed")) || 1, thing = null;
for (const [key, { name: text }] of Object.entries(THINGS)) $("model").add(new Option(text, key, false, key === name));

const narrow = () => THREE.MathUtils.clamp(1.1 / camera.aspect, 1, 2.4); // 畫面窄的時候站遠一點
function aim() {
  const { wide } = THINGS[name];
  if (name === "kun") {
    controls.target.set(0, 2, 0);
    camera.position.set(-190, 62, 130).multiplyScalar(narrow());
  } else if (name === "finale" || name === "rain") { // 從船頭往船尾看，樹、光環和後面的黑霧都在畫面裡
    controls.target.set(0, 4.2, 0);
    camera.position.set(-7, 5.5, -17).multiplyScalar(narrow());
  } else if (wide) { // 站在漂浮物前方往船尾看，旅人在中間
    controls.target.set(0, 3, 20);
    camera.position.set(-5, 4.2, -12);
  } else if (THINGS[name].big) {
    controls.target.set(0, 4, 0);
    camera.position.set(16, 17, 44).multiplyScalar(narrow());
  } else if (THINGS[name].space) {
    controls.target.set(0, 2.1, 0);
    camera.position.set(1.4, 2.9, 6.6).multiplyScalar(narrow());
  } else if (name === "fishing") {
    controls.target.set(-1.4, 1, 1.6);
    camera.position.set(-9, 3, 1.2).multiplyScalar(narrow());
  } else if (name === "hook") {
    controls.target.set(0, 1, 4);
    if (camera.aspect < 1) camera.position.set(-6, 5, -11); // 畫面窄的時候從背後看，勾子才不會飛出畫面
    else camera.position.set(-7, 3.4, -2);
  } else {
    const box = new THREE.Box3().setFromObject(thing.group), size = box.getSize(new THREE.Vector3()), people = $("person").checked;
    box.getCenter(controls.target);
    if (people) controls.target.set(controls.target.x - 0.5, 0.9, 0);
    const far = Math.max(size.x, size.y, size.z, people ? 2 : 0) * 1.9 * narrow();
    camera.position.copy(controls.target).add(new THREE.Vector3(0.45, 0.38, 1).normalize().multiplyScalar(far));
  }
  controls.update();
}

function load() {
  thing?.drop?.();
  if (thing) scene.remove(thing.group);
  const { make, amount, act, lift = 0, wide } = THINGS[name];
  thing = make(randomFrom(seed));
  thing.group.position.y += lift;
  scene.add(thing.group);
  $("amountRow").hidden = $("amount").hidden = !amount;
  if (amount) {
    $("amountName").textContent = amount[0];
    $("amount").value = amount[1];
    slide();
  }
  $("more").replaceChildren(...(THINGS[name].more ?? []).flatMap(([text, value, set], i) => {
    const label = document.createElement("label"), shown = document.createElement("output"), input = document.createElement("input");
    const change = () => { shown.textContent = `${Math.round(input.value * 100)}%`; set(thing, Number(input.value)); };
    Object.assign(input, { id: `more${i}`, type: "range", min: 0, max: 1, step: 0.01, value });
    label.htmlFor = input.id;
    label.append(text, " ", shown);
    input.addEventListener("input", () => { sound.start(); change(); });
    change();
    return [label, input];
  }));
  $("act").hidden = !act;
  if (act) $("act").textContent = act[0];
  sound.mood({ danger: 0, dark: 0 });
  thing.update(performance.now() / 1000);
  look();
  aim();
  count();
  history.replaceState(null, "", `?m=${name}&seed=${seed}`);
  dispatchEvent(new Event("checkscene"));
}
function look() {
  const { wide, big, space } = THINGS[name], dark = wide || space || $("space").checked;
  $("space").disabled = !!(wide || space);
  floor.visible = !wide && !big;
  const reach = big ? 40 : 6; // 影子涵蓋多大
  Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, far: 40 + reach * 3 });
  sun.position.set(-4, 7, 5).multiplyScalar(big ? 8 : 1);
  sun.shadow.camera.updateProjectionMatrix();
  stars.visible = dark && name !== "rain"; // 光雨有遊戲裡的整片天空
  scene.background = new THREE.Color(dark ? 0x050a18 : 0x1a2442);
  fill.intensity = dark ? 0.75 : 2;
  traveler.group.visible = name !== "kun" && (wide || name === "hook" || $("person").checked);
  traveler.group.position.set(name === "finale" || name === "rain" ? 2.2 : wide || name === "hook" ? 0 : big ? 9 : name === "house" ? -4.6 : -1.5, big ? 1.5 : 0, big ? 24 : 0);
}
function count() {
  let triangles = 0, draws = 0;
  thing.group.traverse((o) => {
    if (!o.isMesh || !o.visible || o.userData.ground) return;
    draws++;
    triangles += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : o.geometry.instanceCount !== Infinity && o.geometry.isInstancedBufferGeometry ? o.geometry.instanceCount : 1);
  });
  const text = [`${Math.round(triangles).toLocaleString()} 個三角形，${draws} 次繪製`];
  if (!THINGS[name].wide && !THINGS[name].big && !THINGS[name].space && name !== "hook") {
    const size = new THREE.Box3().setFromObject(thing.group).getSize(new THREE.Vector3());
    text.push(`寬 ${size.x.toFixed(2)}、高 ${size.y.toFixed(2)}、深 ${size.z.toFixed(2)} 公尺`);
  }
  $("info").textContent = text.join("。");
}
function slide() {
  const k = Number($("amount").value);
  $("amountValue").textContent = `${Math.round(k * 100)}%`;
  THINGS[name].amount?.[2](thing, k);
}

$("model").addEventListener("change", () => { name = $("model").value; load(); });
$("next").addEventListener("click", () => { seed++; load(); });
$("reset").addEventListener("click", aim);
$("amount").addEventListener("input", () => { sound.start(); slide(); });
$("act").addEventListener("click", () => { sound.start(); THINGS[name].act[1](thing); });
$("person").addEventListener("change", () => { look(); aim(); });
$("space").addEventListener("change", look);

const SOUNDS = { hook: "射出勾索", got: "收到東西", amber: "採琥珀", open: "開箱", trade: "交易", build: "鋪地基", wall: "蓋牆", door: "開關門", undo: "拆掉", plant: "種樹", harvest: "收成", catch: "抓到動物", melt: "琥珀化開", pet: "摸動物", cast: "拋竿", bite: "咬餌", reel: "收竿", kunCall: "鯤的長鳴", finale: "結尾" };
for (const key of sound.names) {
  const b = document.createElement("button");
  b.type = "button";
  b.textContent = SOUNDS[key] ?? key;
  b.addEventListener("click", async () => { await sound.start(); sound.play(key); });
  $("sounds").append(b);
}
const mute = document.createElement("button");
mute.type = "button";
mute.textContent = "靜音";
mute.setAttribute("aria-pressed", "false");
mute.addEventListener("click", () => { sound.muted = !sound.muted; mute.setAttribute("aria-pressed", sound.muted); mute.textContent = sound.muted ? "開聲音" : "靜音"; });
$("sounds").append(mute);

function resize() {
  const w = Math.max(innerWidth, 1), h = Math.max(innerHeight, 1);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(w, h, false);
  setSkyScale(renderer.domElement.height);
  dot.value = renderer.domElement.height / 760; // 光點大小跟著畫面高度，和遊戲一樣
  camera.aspect = w / h;
  if (w > 640) camera.setViewOffset(w + 296, h, 0, 0, w, h); // 讓東西在面板右邊的空位中間
  else camera.setViewOffset(w, h * 1.3, 0, h * 0.37, w, h); // 手機的面板在下面，東西放在上半部
  camera.updateProjectionMatrix();
}
addEventListener("resize", resize);

globalThis.checkScene = {
  renderer, scene, camera, skip: [floor, stars, traveler.group], only: ["palette"], why: "單一道具沒有遠近和路線，輪廓請看上面四張小圖",
  get part() { return THINGS[name].name; },
  draw: (from) => renderer.render(scene, from),
  around() {
    if (THINGS[name].wide || THINGS[name].space || name === "hook") return { error: "這一項是動作和氣氛，不量輪廓。" };
    const base = thing.group.position.y;
    return {
      group: thing.group, base, floor: base - 0.1, sides: [["正面", 0, 1], ["左側", -1, 0], ["右側", 1, 0], ["背面", 0, -1]],
      eye: (way, { center, radius }) => center.clone().addScaledVector(way, radius * 2.6).setY(base + radius * 0.7),
    };
  },
};

resize();
load();
settlementReady.then(() => THINGS[name].big && load()); // 聚落的模型另外載入
renderer.setAnimationLoop((now) => {
  const t = now / 1000;
  traveler.update(t, { stride: 0, pace: 0, dt: 1 / 60 });
  thing.update(t);
  controls.update();
  renderer.render(scene, camera);
});
