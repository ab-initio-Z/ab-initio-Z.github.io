import * as THREE from "three";
import { PALETTE as P, TAU, roughen } from "../drift/models/kit.js";

const glass = 0xb5edf1, ink = 0x263954;
const pick = (random, colors) => colors[Math.floor(random() * colors.length)];
const radial = (a, r, y) => [Math.sin(a) * r, y, Math.cos(a) * r];

function mesh(points, faces) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(points.flat(), 3));
  g.setIndex(faces);
  return g;
}

// 由下往上接合各圈，偏移圓心就能讓樹幹彎曲。兩端以扇形封口。
function profile(rows, n = 10) {
  const points = [], faces = [];
  for (const [y, r, x = 0, z = 0] of rows) {
    const start = points.length;
    for (let i = 0; i < n; i++) {
      const a = i * TAU / n;
      points.push([x + r * Math.sin(a), y, z + r * Math.cos(a)]);
      if (start) {
        const j = start + i, k = start + (i + 1) % n;
        faces.push(j - n, k - n, j, j, k - n, k);
      }
    }
  }
  const end = points.length - n;
  for (let i = 1; i < n - 1; i++) faces.push(0, i + 1, i, end, end + i, end + i + 1);
  return mesh(points, faces);
}

// xy 平面逆時針輪廓，沿 z 加厚。
function slab(outline, depth) {
  const points = [], faces = [], n = outline.length;
  for (const z of [-depth / 2, depth / 2]) for (const [x, y] of outline) points.push([x, y, z]);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    faces.push(i, j, i + n, j, j + n, i + n);
  }
  for (let i = 1; i < n - 1; i++) faces.push(0, i + 1, i, n, n + i, n + i + 1);
  return mesh(points, faces);
}

function beam(b, from, to, width, color, glow = false) {
  const [dx, dy, dz] = to.map((v, i) => v - from[i]);
  const length = Math.hypot(dx, dy, dz);
  const g = new THREE.BoxGeometry(width, length + width * 0.45, width);
  g.rotateX(Math.atan2(Math.hypot(dx, dz), dy)).rotateY(Math.atan2(dx, dz));
  b.add(g, color, { at: from.map((v, i) => (v + to[i]) / 2), glow });
}

function drum(b, y, h, bottom, top, color, options = {}, n = 12) {
  b.add(new THREE.CylinderGeometry(top, bottom, h, n), color, { at: [0, y, 0], ...options });
}

function toadstool(b, random, x, z, h, r, color) {
  const at = [x, 0, z], tilt = (random() - 0.5) * r * 0.32;
  b.add(profile([[-0.4, r * 0.32], [0.12, r * 0.39], [h * 0.48, r * 0.24, tilt],
    [h * 0.72, r * 0.36]], 8), P.sand, { at, top: P.cloth });
  const brim = h - r * 0.66;
  b.add(profile([[brim - r * 0.13, r * 0.32], [brim, r * 0.97]], 12), P.rope, { at, top: P.cloth });
  b.add(profile([[brim, r * 0.97], [brim + r * 0.1, r], [h - r * 0.12, r * 0.56],
    [h, r * 0.21]], 12), color, { at, top: color === P.red ? P.coralPink : P.coralPurple });
  // 斑點貼在傘蓋的斜面中央。
  const start = Math.floor(random() * 3);
  for (let i = start; i < 12; i += 2) {
    const a = (i + 0.5) * TAU / 12, u = 0.32 + random() * 0.38;
    const d = (1 - 0.44 * u) * r * Math.cos(TAU / 24);
    const g = new THREE.IcosahedronGeometry().scale(1, 0.32, 1).rotateX(0.8).rotateY(a);
    b.add(g, P.cloth, { at: [x + d * Math.sin(a), brim + r * (0.1 + u * 0.44), z + d * Math.cos(a)],
      scale: r * (0.105 + random() * 0.085) });
  }
  b.add(new THREE.IcosahedronGeometry(), P.cloth, { at: [x, h, z], scale: [r * 0.18, r * 0.04, r * 0.16] });
}

export const MODELS = {
  pine: { name: "松樹", radius: 1.35, dry: true, build(b, random) {
    const h = 4.15 + random() * 1.7, layers = random() < 0.5 ? 3 : 4;
    const spread = 1.12 + random() * 0.36, lean = random() * 0.46 - 0.23;
    drum(b, 0.65, 2.1, 0.31, 0.16, P.woodDark, { top: P.woodLight }, 7);
    for (let i = 0; i < layers; i++) {
      const t = i / (layers - 1), y = h * (0.2 + 0.44 * t), r = spread * (1 - t * 0.49);
      const height = h * (0.45 - 0.09 * t);
      const g = profile([[0.06, r * 0.58], [0, r], [height * 0.32, r * 0.65], [height, 0.035]], 9);
      b.add(roughen(g, 0.08 * r, random() * 100), P.leafDark, {
        at: [lean * t, y, 0], turn: [0, random() * TAU, 0], top: i === layers - 1 ? P.leafLight : P.grass });
    }
  } },

  cactus: { name: "仙人掌", radius: 1.1, dry: true, build(b, random) {
    const h = 2.12 + random() * 1.07, r = 0.3 + random() * 0.1;
    const green = pick(random, [P.leaf, P.grass, P.leafLight]);
    b.add(profile([[-0.4, r * 0.76], [h * 0.58, r], [h - 0.24, r], [h - 0.06, r * 0.68],
      [h, r * 0.27]]), P.leafDark, { top: green });
    for (const s of [-1, 1]) {
      const y = h * (0.28 + random() * 0.25), x = s * (0.74 + random() * 0.23);
      const tip = Math.min(h - 0.12, y + 0.68 + random() * 0.68);
      beam(b, [0, y, 0], [x, y + 0.18, 0], 0.32, P.leaf);
      b.add(profile([[y, 0.12], [y + 0.16, 0.23], [tip - 0.16, 0.22], [tip, 0.1]], 8),
        P.leaf, { at: [x, 0, 0], top: green });
    }
    for (let i = 0; i < 5; i++) {
      const a = i * TAU / 5;
      b.add(new THREE.OctahedronGeometry().scale(0.105, 0.2, 0.1).rotateX(0.86).rotateY(a),
        P.red, { at: radial(a, 0.115, h + 0.055), top: P.coralPink });
    }
    b.add(new THREE.IcosahedronGeometry(0.115), P.coralYellow, { at: [0, h + 0.13, 0] });
  } },

  mushroom: { name: "大蘑菇", radius: 1.65, dry: true, build(b, random) {
    const h = 2.15 + random() * 1.72, r = 0.86 + h * 0.14;
    const color = pick(random, [P.red, P.red, P.coralPink]);
    toadstool(b, random, 0, 0, h, r, color);
    const a = random() * TAU;
    toadstool(b, random, r * Math.sin(a), r * Math.cos(a), h * 0.42, r * 0.46, color);
  } },

  alientree: { name: "異星樹", radius: 2, dry: true, build(b, random) {
    const h = 3.65 + random() * 1.28, bend = random() < 0.5 ? -0.6 : 0.6;
    b.add(profile([[-0.4, 0.55], [0.3, 0.4], [h * 0.36, 0.29, bend], [h * 0.62, 0.26, 0, -0.2],
      [h * 0.8, 0.2, -bend * 0.55], [h, 0.14, 0.15]], 8), ink, { top: P.coralPurple });
    const phase = random() * TAU;
    for (let i = 0; i < 4; i++) {
      const a = phase + i * TAU / 4, y = h * (0.71 + random() * 0.2);
      const [x, , z] = radial(a, 1.12 + random() * 0.32, y);
      b.add(profile([[h * 0.6, 0.2, 0, -0.2], [y - 0.28, 0.15, x * 0.78, z * 0.78],
        [y, 0.12, x, z]], 6), ink, { top: P.coralPurple });
      b.add(roughen(new THREE.IcosahedronGeometry(1, 1), 0.09, random() * 100),
        i % 2 ? P.blue : P.coralPurple, { at: [x, y, z], scale: [0.88, 0.53, 0.87],
          top: i % 2 ? P.coralCyan : P.coralPink });
      const fruit = y - 0.85 - random() * 0.55;
      beam(b, [x, y, z], [x, fruit, z], 0.055, P.coralCyan);
      b.add(new THREE.OctahedronGeometry(), i % 2 ? P.lantern : P.alien,
        { at: [x, fruit, z], scale: [0.18, 0.32, 0.18], glow: true });
    }
    b.add(roughen(new THREE.IcosahedronGeometry(1, 1), 0.1, random() * 100), P.coralPurple,
      { at: [0.15, h, 0], scale: [1.27, 0.86, 1.16], top: P.coralCyan });
  } },

  greenhouse: { name: "玻璃溫室", radius: 2.2, dry: true, build(b, random) {
    const n = 9, step = TAU / n, frame = pick(random, [P.cloth, P.metal, P.bamboo]);
    drum(b, -0.1, 0.6, 2.24, 2.19, P.metal, { top: frame }, n);
    drum(b, 0.21, 0.08, 2.05, 2.05, P.woodDark, {}, n);
    const peak = [0, 2.56, 0], phase = Math.floor(random() * n);
    for (let i = 0; i < n; i++) {
      const a = i * step, lo = radial(a, 2.14, 0.18), next = radial(a + step, 2.14, 0.18);
      const hi = radial(a + step / 2, 1.58, 1.76), right = radial(a + 1.5 * step, 1.58, 1.76);
      for (const end of [lo, next, right, peak]) beam(b, hi, end, 0.085, frame);
      if ((i + phase) % 3 === 0) {
        b.add(mesh([hi, right, peak], [0, 1, 2, 2, 1, 0]), glass, { top: P.cloth });
        b.add(mesh([lo, next, hi], [0, 1, 2, 2, 1, 0]), P.coralCyan, { top: glass });
      }
    }
    drum(b, 2.55, 0.16, 0.26, 0.18, frame);
    const bloom = pick(random, [P.coralPink, P.coralYellow, P.red]);
    for (let i = 0; i < 6; i++) {
      const [x, , z] = radial(i * TAU / 5 + phase, i === 5 ? 0 : 1.13, 0);
      const h = i === 5 ? 1.86 : 0.91 + random() * 0.51;
      drum(b, 0.42, 0.36, 0.24, 0.35, P.rust, { at: [x, 0.42, z], top: P.red }, 7);
      beam(b, [x, 0.52, z], [x, h, z], 0.09, P.leafDark);
      for (let j = 0; j < 5; j++) {
        const a = j * TAU / 5 + i, y = 0.62 + (h - 0.62) * j / 6;
        const g = new THREE.OctahedronGeometry().scale(0.19, 0.39, 0.12).rotateX(1).rotateY(a);
        b.add(g, P.leafDark, { at: [x + 0.24 * Math.sin(a), y + 0.1, z + 0.24 * Math.cos(a)], top: P.leafLight });
      }
      b.add(new THREE.IcosahedronGeometry(0.19), bloom, { at: [x, h, z], top: P.lantern });
    }
  } },

  observatory: { name: "觀測台", radius: 1.85, dry: true, build(b, random) {
    const trim = pick(random, [P.blue, P.red, P.coralCyan]), y = 3.24;
    drum(b, 0.1, 1, 1.76, 1.6, P.metal);
    drum(b, 1.73, 2.52, 1.56, 1.38, P.rope, { top: P.cloth });
    drum(b, 2.95, 0.34, 1.52, 1.85, trim);
    drum(b, 3.16, 0.16, 1.87, 1.87, P.metal);
    for (let i = 0; i < 6; i++) {
      const a = (i + 0.5) * TAU / 6;
      b.add(new THREE.BoxGeometry(0.46, 0.77, 0.17), ink, { at: radial(a, 1.37, 1.9), turn: [0, a, 0] });
      b.add(new THREE.BoxGeometry(0.3, 0.58, 0.09), P.lantern,
        { at: radial(a, 1.45, 1.9), turn: [0, a, 0], glow: true });
    }
    // 兩片球殼的極軸沿 x；開口內縮一層，露出暗色內壁。
    const at = [0, y, 0];
    b.add(new THREE.SphereGeometry(1.4, 16, 5, 0, TAU, 0, TAU / 4), ink, { at });
    for (const s of [-1, 1]) {
      const shell = new THREE.SphereGeometry(1.68, 12, 6, -TAU / 4, TAU / 2, 0, Math.acos(0.46 / 1.68));
      shell.rotateZ(-TAU / 4);
      if (s < 0) shell.rotateY(TAU / 2);
      b.add(shell, P.metal, { at, top: P.cloth });
      b.add(new THREE.CircleGeometry(1.615, 12, 0, TAU / 2).rotateY(-s * TAU / 4), trim,
        { at: [s * 0.46, y, 0] });
    }
    const angle = 0.44 + random() * 0.32;
    function tube(d, length, r, color, glow = false) {
      drum(b, 0, length, r, r, color, { turn: [TAU / 4 - angle, 0, 0],
        at: [0, y + d * Math.sin(angle), d * Math.cos(angle)], glow });
    }
    tube(1.76, 1.55, 0.34, trim);
    tube(1.81, 0.16, 0.4, P.cloth);
    tube(2.54, 0.43, 0.48, P.metal);
    tube(2.77, 0.05, 0.4, ink);
    tube(2.8, 0.04, 0.31, P.alien, true);
  } },

  rocket: { name: "火箭", radius: 1.65, dry: true, build(b, random) {
    const trim = pick(random, [P.red, P.blue, P.coralPink]), h = 5.75 + random() * 0.54;
    drum(b, 0.76, 0.95, 0.66, 0.43, P.metal);
    drum(b, 0.34, 0.16, 0.71, 0.7, ink);
    b.add(profile([[0.97, 0.53], [1.65, 0.86], [2.68, 1], [3.56, 0.97],
      [4.32, 0.81], [4.65, 0.69]], 16), P.rope, { top: P.cloth });
    b.add(profile([[4.6, 0.73], [5.09, 0.58], [h - 0.25, 0.25], [h, 0.06]], 16), trim, { top: P.lantern });
    drum(b, 4.57, 0.15, 0.77, 0.73, P.metal, {}, 16);
    drum(b, 1.66, 0.23, 0.85, 0.91, trim, {}, 16);
    const reach = 1.41 + random() * 0.26;
    for (let i = 0; i < 3; i++) {
      const a = i * TAU / 3 - TAU / 12;
      const fin = slab([[0.63, 1.12], [reach - 0.16, 0.14], [reach + 0.1, 0.14],
        [reach, 1.28], [0.83, 2.45]], 0.26);
      b.add(fin, trim, { turn: [0, a, 0], top: trim });
      drum(b, -0.08, 0.64, 0.25, 0.18, P.metal, { at: [reach * Math.cos(a), -0.08, -reach * Math.sin(a)] }, 8);
    }
    for (const [z, radius, color] of [[0.96, 0.53, trim], [1.04, 0.42, ink], [1.1, 0.32, P.coralCyan]]) {
      drum(b, 3.39, 0.13, radius, radius, color, { at: [0, 3.39, z], turn: [TAU / 4, 0, 0] }, 16);
    }
    b.add(new THREE.IcosahedronGeometry(0.09), glass, { at: [-0.11, 3.51, 1.16] });
    for (const x of [-0.28, 0.28]) beam(b, [x, -0.39, 1.43], [x, 2.78, 0.97], 0.085, P.metal);
    for (let i = 0; i < 8; i++) {
      const y = 0.25 + i * 0.33;
      b.add(new THREE.BoxGeometry(0.58, 0.075, 0.11), P.bamboo, { at: [0, y, 1.43 - (y + 0.39) * 0.145] });
    }
  } },

  arch: { name: "遺跡拱門", radius: 2.35, dry: true, build(b, random) {
    const rune = pick(random, [P.alien, P.lantern, P.coralPink]), broken = random() < 0.5 ? 1 : -1;
    function block(at, size, wear) {
      b.add(roughen(new THREE.BoxGeometry(...size), wear, random() * 100), P.rockDark, { at, top: P.rock });
    }
    for (const s of [-1, 1]) {
      const x = s * 1.62;
      block([x, 0.04, 0], [1.29, 0.88, 1.34], 0.06);
      for (let i = 0; i < 3; i++) {
        block([x, 0.75 + i * 0.55, 0], [0.9 + random() * 0.13, 0.54, 0.93], 0.042);
      }
      block([x, 2.23, 0], [1.14, 0.27, 1.18], 0.04);
      for (const z of [-0.48, 0.48]) {
        const glyph = [[0, 0.71], [0, 1.13], [-0.24, 1.46], [0, 1.81], [0.24, 1.46], [0, 1.13]];
        for (let i = 1; i < glyph.length; i++) {
          const point = ([u, y]) => [x + u, y, z];
          beam(b, point(glyph[i - 1]), point(glyph[i]), 0.09, rune, true);
        }
      }
      for (let i = 0; i < (s === broken ? 4 : 1); i++) {
        b.add(roughen(new THREE.DodecahedronGeometry(), 0.13, random() * 100), P.rockDark, {
          at: [x + random() - 0.5, 0.1, (i % 2 ? -1 : 1) * (0.67 + random() * 0.53)],
          scale: [0.3 + random() * 0.23, 0.25 + random() * 0.3, 0.38], top: P.sand });
      }
    }
    const chip = 4 - broken * (1 + Math.floor(random() * 3));
    for (let i = 0; i < 9; i++) {
      const a = i * TAU / 18 + 0.006, c = (i + 1) * TAU / 18 - 0.006;
      const outer = i === 4 ? 2.24 : 2.02 + random() * 0.12;
      const inner = i === 4 ? 1.02 : 1.16;
      const point = (angle, r) => [Math.cos(angle) * r, Math.sin(angle) * r];
      const wedge = slab([point(a, inner), point(a, outer), point(c, i === chip ? 1.44 : outer),
        point(c, inner)], i === 4 ? 1.26 : 0.94 + random() * 0.14);
      b.add(roughen(wedge, 0.046, random() * 100), P.rock,
        { at: [0, 2.34, 0], top: i === 4 || i === chip ? P.sand : P.rock });
    }
    for (const z of [-0.64, 0.64]) b.add(new THREE.OctahedronGeometry(), rune,
      { at: [0, 3.98, z], scale: [0.18, 0.37, 0.1], glow: true });
  } },
};

export function cloud(b, random) {
  const shift = random() * 0.84 - 0.42;
  for (const [x, y, z, w, h, d] of [
    [-1.62, -0.24, 0, 0.92, 0.52, 0.78], [1.59, -0.2, 0, 0.96, 0.57, 0.84],
    [shift, 0.06, -0.15, 1.24, 0.82, 1.06], [-0.74, -0.14, 0.22, 1, 0.65, 0.91],
    [0.75, -0.18, 0.23, 1.1, 0.61, 0.94],
  ]) {
    b.add(roughen(new THREE.IcosahedronGeometry(1, 1), 0.065, random() * 100), 0xe2edf6,
      { at: [x, y, z], scale: [w, h, d], turn: [0, random() * TAU, 0], top: 0xffffff });
  }
}
