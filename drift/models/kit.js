// 所有模型共用的色票與工具。改這個檔會影響每個模型，改之前先說一聲。
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { KIND, SURFACE_GLSL, surfaceUniforms } from "./surface.js";

export const TAU = Math.PI * 2;

// 風格：明亮、飽和、塊面清楚的手工感。盡量只用這些顏色。
export const PALETTE = {
  wood: 0xb5683a, woodDark: 0x7a3f26, woodLight: 0xd99a5b, bamboo: 0xd8b25a, rope: 0xe0c896,
  leaf: 0x5fae3c, leafDark: 0x2f7d3e, leafLight: 0xa4d64f, grass: 0x7cc243,
  sand: 0xe8c988, rock: 0xc48b60, rockDark: 0x95604a,
  coralPink: 0xf0729a, coralCyan: 0x4fd6d2, coralYellow: 0xe3c03c, coralPurple: 0x9a6ad6,
  cloth: 0xf3e6c8, red: 0xd9503a, blue: 0x3f86c4, metal: 0x6f8596, rust: 0xa8552f,
  lantern: 0xffd27a, alien: 0x6ff0ff,
};

const seaTime = { value: 0 };
export const setSeaTime = (t) => (seaTime.value = t);
const seaDim = { value: 1 }; // 極暗區域裡，白浪和海水也要變暗
export const setSeaDim = (d) => (seaDim.value = d);

// 寫實材質與凹凸，加上水線的白色浪花；沉在水裡的部分漸漸融入藍綠色
function withSea(material) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uSeaTime = seaTime;
    shader.uniforms.uSeaDim = seaDim;
    Object.assign(shader.uniforms, surfaceUniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vSea;\nattribute vec4 aGrain;\nvarying vec4 vGrain;")
      .replace("#include <project_vertex>", `#include <project_vertex>
        vGrain = aGrain;
        vec4 seaAt = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          seaAt = instanceMatrix * seaAt;
        #endif
        vSea = (modelMatrix * seaAt).xyz;`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>
        varying vec3 vSea;
        varying vec4 vGrain;
        uniform float uSeaTime;
        uniform float uSeaDim;
        ${SURFACE_GLSL}`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        int kind = int(vGrain.w + 0.5);
        float grainWidth = max(length(dFdx(vGrain.xyz)), length(dFdy(vGrain.xyz)));
        float kindRough, kindMetal;
        vec3 cleanColor = diffuseColor.rgb;
        surfaceLook(kind, vGrain.xyz, grainWidth, diffuseColor.rgb, kindRough, kindMetal);
        diffuseColor.rgb = mix(cleanColor, diffuseColor.rgb, surfaceDetail(kind)); // 乾淨的塊面，只留一點紋路
        surfaceWet(vSea.y, diffuseColor.rgb, kindRough);`)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = kindRough;")
      .replace("#include <metalnessmap_fragment>", "float metalnessFactor = kindMetal;")
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        { // bump mapping：比較旁邊像素的高度，把法線推斜
          float h = surfaceHeight(kind, vGrain.xyz, grainWidth);
          float hx = dFdx(h), hy = dFdy(h);
          vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition);
          vec3 r1 = cross(py, normal), r2 = cross(normal, px);
          float det = dot(px, r1) * faceDirection;
          normal = normalize(abs(det) * normal - sign(det) * (hx * r1 + hy * r2));
        }`)
      .replace("#include <opaque_fragment>", `#include <opaque_fragment>
        float deep = smoothstep(-6.0, -120.0, vSea.y);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.002, 0.016, 0.044) * uSeaDim, deep);
        float edge = 0.16 + 0.07 * sin(vSea.x * 1.9 + uSeaTime * 1.1) + 0.05 * sin(vSea.z * 3.1 - uSeaTime * 1.6);
        float foam = smoothstep(edge + 0.05, edge, vSea.y) * smoothstep(-0.5, -0.05, vSea.y);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.92, 1.0, 1.0) * uSeaDim, foam * 0.9);`);
  };
  material.userData.shared = true; // 共用的材質，移除物件時不要釋放
  return material;
}

export const SOLID = withSea(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }));
export const GLOW = new THREE.MeshBasicMaterial({ vertexColors: true });
GLOW.color.setScalar(2.2); // 夠亮才會有光暈
GLOW.userData.shared = true;

// 從顏色和形狀看出是什麼材質，所以各個模型不用改
function kindOf(color, top, type) {
  const P = PALETTE;
  const long = type === "CylinderGeometry";
  const custom = type === "BufferGeometry";
  if (color === P.bamboo || top === P.bamboo) return long ? KIND.bamboo : KIND.wood;
  if (custom && top === P.sand && color === P.woodLight) return KIND.sand;
  if (custom && (color === P.grass || top === P.grass)) return KIND.ground;
  if (custom && (color === P.metal || top === P.metal)) return KIND.rock; // 礁石的灰藍岩塊
  if (top === P.metal) return KIND.metal;
  if (color === P.rust && top === P.red) return KIND.plain; // 陶盆
  switch (color) {
    case P.wood: case P.woodDark: case P.woodLight: return KIND.wood;
    case P.rope: return KIND.rope;
    case P.leaf: case P.leafDark: case P.leafLight: case P.grass: return KIND.leaf;
    case P.rock: case P.rockDark: case P.sand: return KIND.rock;
    case P.coralPink: case P.coralCyan: case P.coralYellow: case P.coralPurple: return KIND.coral;
    case P.cloth: case P.red: case P.blue: return KIND.cloth;
    case P.metal: case P.rust: return KIND.metal;
    default: return KIND.plain;
  }
}

// 找出零件的長邊方向（斜放的桿子也找得到）
const axis = new THREE.Vector3();
const spin = new THREE.Quaternion();
const turner = new THREE.Matrix4();
const UP = new THREE.Vector3(0, 1, 0);
function longAxis(p, scale) {
  let xx = 0, xy = 0, xz = 0, yy = 0, yz = 0, zz = 0, mx = 0, my = 0, mz = 0;
  const step = Math.max(1, Math.floor(p.count / 90));
  let n = 0;
  for (let i = 0; i < p.count; i += step, n++) { mx += p.getX(i); my += p.getY(i); mz += p.getZ(i); }
  mx /= n; my /= n; mz /= n;
  for (let i = 0; i < p.count; i += step) {
    const x = (p.getX(i) - mx) * scale.x, y = (p.getY(i) - my) * scale.y, z = (p.getZ(i) - mz) * scale.z;
    xx += x * x; xy += x * y; xz += x * z; yy += y * y; yz += y * z; zz += z * z;
  }
  if (yy >= xx && yy >= zz) axis.set(0.02, 1, 0.01);
  else if (xx >= zz) axis.set(1, 0.02, 0.01);
  else axis.set(0.01, 0.02, 1);
  for (let k = 0; k < 6; k++) {
    axis.set(xx * axis.x + xy * axis.y + xz * axis.z, xy * axis.x + yy * axis.y + yz * axis.z, xz * axis.x + yz * axis.y + zz * axis.z).normalize();
  }
  return axis;
}

const bottomColor = new THREE.Color();
const topColor = new THREE.Color();
const mixed = new THREE.Color();
const placer = new THREE.Object3D();

/*
  把很多零件合併成一個 mesh，畫起來才快。用法：
    const b = new Build();
    b.add(new THREE.BoxGeometry(1, 1, 1), PALETTE.wood, { at: [0, 1, 0], turn: [0, 0.3, 0], scale: 1 });
    const group = b.group();
  其他選項：
    top     頂端的顏色，由下往上漸層
    smooth  保留圓滑的面（預設是塊面）
    kind    材質，見 surface.js 的 KIND；沒寫就從顏色判斷
    glow    自己發光，不受光線影響
    matrix  THREE.Matrix4，擺好之後再套用一次（把整組零件放到別的位置時用）
*/
export class Build {
  constructor() {
    this.solid = [];
    this.glow = [];
    this.pieces = 0; // 每個零件的紋路錯開，不會一模一樣
  }

  add(geometry, color, { at = [0, 0, 0], turn = [0, 0, 0], scale = 1, top = color, smooth = false, glow = false, kind = kindOf(color, top, geometry.type), matrix } = {}) {
    let g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    for (const name of Object.keys(g.attributes)) {
      if (name !== "position" && name !== "normal") g.deleteAttribute(name);
    }
    if (!smooth) g.computeVertexNormals();
    g.computeBoundingBox();
    const { min, max } = g.boundingBox;
    bottomColor.set(color);
    topColor.set(top);
    const p = g.attributes.position;
    const colors = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      mixed.lerpColors(bottomColor, topColor, (p.getY(i) - min.y) / (max.y - min.y || 1)).toArray(colors, i * 3);
    }
    g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    placer.position.set(...at);
    placer.rotation.set(...turn);
    if (Array.isArray(scale)) placer.scale.set(...scale);
    else placer.scale.setScalar(scale);
    placer.updateMatrix();
    const grain = new Float32Array(p.count * 4);
    const directed = kind === KIND.wood || kind === KIND.bamboo || kind === KIND.rope;
    if (directed) spin.setFromUnitVectors(longAxis(p, placer.scale), UP);
    // 沿著長邊擺正，再錯開；其他材質用零件的位置錯開
    turner.makeRotationFromQuaternion(directed ? spin : spin.identity()).scale(placer.scale);
    if (directed) turner.setPosition(0, (this.pieces++ * 3.7) % 64, 0);
    else turner.setPosition(placer.position);
    const e = turner.elements, from = p.array;
    for (let i = 0, j = 0, k = 0; i < p.count; i++, j += 3, k += 4) {
      const x = from[j], y = from[j + 1], z = from[j + 2];
      grain[k] = e[0] * x + e[4] * y + e[8] * z + e[12];
      grain[k + 1] = e[1] * x + e[5] * y + e[9] * z + e[13];
      grain[k + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
      grain[k + 3] = kind;
    }
    g.setAttribute("aGrain", new THREE.BufferAttribute(grain, 4));
    g.applyMatrix4(placer.matrix);
    if (matrix) g.applyMatrix4(matrix);
    this[glow ? "glow" : "solid"].push(g);
    geometry.dispose();
    return this;
  }

  group() {
    const group = new THREE.Group();
    for (const [parts, material] of [[this.solid, SOLID], [this.glow, GLOW]]) {
      if (!parts.length) continue;
      const mesh = new THREE.Mesh(mergeGeometries(parts), material);
      mesh.castShadow = mesh.receiveShadow = material === SOLID;
      group.add(mesh);
      parts.forEach((g) => g.dispose());
    }
    return group;
  }
}

// 把頂點推歪一點，讓石頭、木板看起來不規則。同一個位置的頂點會一起移動，不會裂開。
export function roughen(geometry, amount, seed = 0) {
  const p = geometry.attributes.position;
  const wobble = (x, y, z, k) => {
    const n = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719 + seed * 4.13 + k * 19.19) * 43758.5453;
    return (n - Math.floor(n) - 0.5) * 2 * amount;
  };
  for (let i = 0; i < p.count; i++) {
    const x = Math.round(p.getX(i) * 1000) / 1000;
    const y = Math.round(p.getY(i) * 1000) / 1000;
    const z = Math.round(p.getZ(i) * 1000) / 1000;
    p.setXYZ(i, x + wobble(x, y, z, 1), y + wobble(x, y, z, 2), z + wobble(x, y, z, 3));
  }
  geometry.computeVertexNormals();
  return geometry;
}

export function randomFrom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
