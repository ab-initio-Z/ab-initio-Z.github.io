// 巨大的外星遺跡（目前是舊版，等 Cyu 照新風格重做）
import * as THREE from "three";

const TAU = Math.PI * 2;
const solid = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, flatShading: true, ...extra });
const glow = (color) => new THREE.MeshBasicMaterial({ color });
const mesh = (geometry, material, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  return m;
};

const STONE = 0x565c78;
const GLYPH = 0x5fe0ff;

// 四角柱，稍微往上收，表面有一道發光的刻痕
function pillar(width, height, random) {
  const g = new THREE.Group();
  const depth = 50; // 水面下的長度
  const body = new THREE.CylinderGeometry(width * 0.42, width * 0.75, height + depth, 4, 6);
  g.add(mesh(body, solid(STONE), 0, (height - depth) / 2));
  const mark = new THREE.BoxGeometry(width * 0.05, height * 0.55, width * 0.9);
  const line = mesh(mark, glow(GLYPH), 0, height * 0.5);
  line.rotation.y = Math.PI / 4;
  g.add(line);
  g.rotation.set((random() - 0.5) * 0.16, random() * TAU, (random() - 0.5) * 0.16);
  return g;
}

function brokenRing(random) {
  const group = new THREE.Group();
  const R = 60 + random() * 30;
  const arc = 4.6 + random() * 0.8;
  const ring = new THREE.Group();
  ring.add(mesh(new THREE.TorusGeometry(R, R * 0.12, 4, 40, arc), solid(STONE)));
  ring.add(mesh(new THREE.TorusGeometry(R * 0.875, R * 0.008, 6, 90, arc), glow(GLYPH)));
  ring.rotation.z = -0.9 + random() * 0.5; // 缺口的位置
  ring.position.y = R * 0.45;
  group.add(ring);
  const shards = [];
  for (let i = 0; i < 7; i++) {
    const s = mesh(new THREE.OctahedronGeometry(2 + random() * 4), solid(STONE),
      (random() - 0.5) * R, R * (0.5 + random() * 0.9), (random() - 0.5) * 24);
    shards.push(s);
    group.add(s);
  }
  const foot = R * 0.89;
  return {
    group,
    blocks: [{ x: foot, z: 0, r: R * 0.17 }, { x: -foot, z: 0, r: R * 0.17 }],
    update(t) {
      shards.forEach((s, i) => (s.rotation.y = t * 0.1 + i));
    },
  };
}

function obelisks(random) {
  const group = new THREE.Group();
  const blocks = [];
  const count = 4 + Math.floor(random() * 3);
  for (let i = 0; i < count; i++) {
    const width = 9 + random() * 9;
    const p = pillar(width, 45 + random() * 95, random);
    const angle = (i / count) * TAU;
    const away = 26 + random() * 24;
    p.position.set(Math.cos(angle) * away, 0, Math.sin(angle) * away);
    group.add(p);
    blocks.push({ x: p.position.x, z: p.position.z, r: width * 0.8 + 1 });
  }
  return { group, blocks, update() {} };
}

function gate(random) {
  const group = new THREE.Group();
  const height = 80 + random() * 40;
  const left = pillar(16, height, random);
  const right = pillar(16, height * 0.72, random);
  left.position.x = -34;
  right.position.x = 34;
  const lintel = mesh(new THREE.BoxGeometry(52, 9, 13), solid(STONE), -14, height + 3);
  lintel.rotation.z = -0.1;
  const core = mesh(new THREE.OctahedronGeometry(6), glow(0x9fefff), 0, height * 0.5);
  group.add(left, right, lintel, core);
  return {
    group,
    blocks: [{ x: -34, z: 0, r: 13 }, { x: 34, z: 0, r: 13 }],
    update(t) {
      core.rotation.y = t * 0.3;
      core.position.y = height * 0.5 + Math.sin(t * 0.5) * 3;
    },
  };
}

export function ruin(random) {
  const kinds = [brokenRing, obelisks, gate];
  return kinds[Math.floor(random() * kinds.length)](random);
}
