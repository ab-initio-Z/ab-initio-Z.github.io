import * as THREE from "three";
import { Build, TAU } from "./kit.js";
import { KIND } from "./surface.js";

const tones = { orange: 0xd98a4e, rust: 0xb85c38, sand: 0xd6a45c, blue: 0x7fa9c0 };
const V = THREE.Vector3;
const sub = (a, b) => new V().subVectors(a, b);
const cross = (a, b) => new V().crossVectors(a, b);
const mean = points => points.reduce((v, p) => v.add(p), new V()).divideScalar(points.length);

// 兩圈交錯的切平面加上兩極，每三個相鄰平面共用一個交點。
function hull(random) {
  const count = 5 + Math.floor(random() * 3);
  const phase = random() * TAU;
  const thin = .5 + .45 * random();
  const scale = new V(1, thin, thin + (1 - thin) * random());
  const faces = [], corners = [];
  function plane(n) {
    const f = { n: n.divide(scale), points: [] };
    faces.push(f);
    return f;
  }
  const north = plane(new V(0, 1, 0)), south = plane(new V(0, -1, 0));
  function ring(sign) {
    return Array.from({ length: count }, (_, i) => {
      const a = phase + TAU * (i + (sign < 0 ? .5 : 0) + .14 * (random() - .5)) / count;
      const y = sign * (.45 - .044 * (count - 5) + .1 * (random() - .5));
      const w = Math.sqrt(1 - y * y);
      return plane(new V(w * Math.cos(a), y, w * Math.sin(a)));
    });
  }
  const upper = ring(1), lower = ring(-1);
  function meet({ n: a, points: A }, { n: b, points: B }, { n: c, points: C }) {
    const p = cross(b, c);
    const det = a.dot(p);
    p.add(cross(c, a)).add(cross(a, b)).divideScalar(det);
    A.push(p); B.push(p); C.push(p);
    corners.push(p);
  }
  for (let i = 0; i < count; i++) {
    const j = (i + 1) % count;
    meet(north, upper[i], upper[j]);
    meet(upper[i], lower[i], upper[j]);
    meet(lower[i], upper[j], lower[j]);
    meet(south, lower[i], lower[j]);
  }
  const radius = Math.max(...corners.map(p => p.length()));
  for (const p of corners) p.divideScalar(radius);
  for (const face of faces) {
    const { n, points } = face;
    n.normalize();
    const center = mean(points);
    const u = sub(points[0], center).normalize(), v = cross(n, u);
    const angle = p => Math.atan2(p.dot(v) - center.dot(v), p.dot(u) - center.dot(u));
    points.sort((a, b) => angle(a) - angle(b));
    const inward = points.map((p, i) => cross(n, sub(points[(i + 1) % points.length], p)).normalize());
    const inset = points.map((p, i) => {
      const a = inward[i], b = inward[(i + points.length - 1) % points.length];
      return p.clone().addScaledVector(a.clone().add(b), .016 / (1 + a.dot(b)));
    });
    const clearance = Math.min(...inward.map((d, i) => sub(center, inset[i]).dot(d)));
    Object.assign(face, { center, u, v, inset, clearance });
  }
  const score = f => f.points.length <= 6 ? f.clearance : 0;
  return faces.sort((a, b) => score(b) - score(a));
}

export function asteroid(random, { tone, crystals } = {}) {
  const roll = random();
  tone ??= roll < .48 ? "orange" : roll < .68 ? "rust" : roll < .85 ? "sand" : "blue";
  crystals ??= random() < .1;
  const base = new THREE.Color(tones[tone]);
  const shade = k => base.clone().multiplyScalar(k);
  const bevel = shade(1.25), wall = shade(.46), bottom = shade(.69);
  const faces = hull(random), pits = 1 + Math.floor(random() * 3);
  const positions = [], colors = [];
  function tri(a, b, c, ca, cb = ca, cc = ca) {
    positions.push(a, b, c);
    colors.push(ca, cb, cc);
  }
  function cap(points, color) {
    for (let i = 2; i < points.length; i++) tri(points[0], points[i - 1], points[i], color);
  }
  function band(a, b, low, high = low) {
    for (let i = 0; i < a.length; i++) {
      const j = (i + 1) % a.length;
      tri(a[i], a[j], b[j], low, low, high);
      tri(a[i], b[j], b[i], low, high, high);
    }
  }
  function garden({ n, u, v }, floor, center, radius) {
    const root = new THREE.Color(0x4fc9b8), tip = new THREE.Color(0xc8fff0);
    const shoulder = root.clone().lerp(tip, .47);
    const count = 3 + Math.floor(random() * 4), phase = random() * TAU;
    const radial = a => u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v, Math.sin(a));
    const holes = [];
    for (let i = 0; i <= count; i++) {
      const main = i === count;
      const dir = radial(phase + i * TAU / count);
      const foot = center.clone().addScaledVector(dir, main ? 0 : .52 * radius);
      const width = radius * (main ? .275 : .17 + random() * .053);
      const height = radius * (main ? 2.14 : 1.03 + random() * .84);
      const axis = n.clone().addScaledVector(dir, main ? .058 : .17 + random() * .24);
      const spin = TAU * random();
      const hex = Array.from({ length: 6 }, (_, j) =>
        foot.clone().addScaledVector(radial(spin + j * TAU / 6), width));
      const rim = hex.map(p => p.clone().addScaledVector(axis, height - width * 1.55));
      const apex = foot.clone().addScaledVector(axis, height);
      holes.push(hex);
      band(hex, rim, root, shoulder);
      for (let j = 0; j < 6; j++) tri(rim[j], rim[(j + 1) % 6], apex, shoulder, shoulder, tip);
    }
    // 坑底挖出六角形根部，與晶柱共邊。
    const project = ring => ring.map(p => new THREE.Vector2(p.dot(u), p.dot(v)));
    const vertices = floor.concat(...holes);
    for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(project(floor), holes.map(project))) {
      tri(vertices[i], vertices[j], vertices[k], bottom);
    }
  }

  const corners = new Map(), edges = new Map();
  for (const [index, face] of faces.entries()) {
    const { points, inset, center, n, clearance } = face;
    const color = shade(.94 + .12 * random());
    const size = points.length;
    for (let i = 0; i < size; i++) {
      const j = (i + 1) % size, p = points[i], q = points[j];
      if (!corners.has(p)) corners.set(p, []);
      corners.get(p).push(inset[i]);
      if (!edges.has(p)) edges.set(p, new Map());
      const other = edges.get(q)?.get(p);
      if (!other) edges.get(p).set(q, [inset[i], inset[j]]);
      else {
        tri(inset[j], inset[i], other[1], bevel);
        tri(inset[j], other[1], other[0], bevel);
      }
    }
    if (index >= pits) {
      cap(inset, color);
      continue;
    }
    const gems = crystals && index === 0;
    const ratio = gems ? .74 : .4 + random() * .26;
    const depth = clearance * (gems ? .24 : .28 + random() * .19);
    const ring = (scale, h) => inset.map(p =>
      center.clone().lerp(p, ratio * scale).addScaledVector(n, -h));
    const lip = ring(1, 0), inner = ring(.92, depth * .16), floor = ring(.83, depth);
    band(inset, lip, color);
    band(lip, inner, shade(.83));
    band(inner, floor, wall);
    if (gems) garden(face, floor, center.clone().addScaledVector(n, -depth), clearance * ratio * .83);
    else cap(floor, bottom);
  }
  for (const [p, [a, b, c]] of corners) {
    if (cross(sub(b, a), sub(c, a)).dot(p) > 0) tri(a, b, c, bevel);
    else tri(a, c, b, bevel);
  }

  let maxSq = 0;
  for (const p of positions) maxSq = Math.max(maxSq, p.lengthSq());
  const radius = Math.sqrt(maxSq);
  const xyz = new Float32Array(positions.length * 3);
  positions.forEach((p, i) => {
    xyz[3 * i] = p.x / radius;
    xyz[3 * i + 1] = p.y / radius;
    xyz[3 * i + 2] = p.z / radius;
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(xyz, 3));
  const build = new Build();
  build.add(geometry, base, { kind: KIND.plain });
  const group = build.group();
  // 水晶沿各自的生長方向漸變，不受世界座標高度影響。
  const rgb = group.children[0].geometry.attributes.color.array;
  colors.forEach((c, i) => c.toArray(rgb, i * 3));
  return { group, blocks: [], update() {} };
}
