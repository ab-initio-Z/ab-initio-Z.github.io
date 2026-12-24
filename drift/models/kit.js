// 所有模型共用的色票與工具。改這個檔會影響每個模型，改之前先說一聲。
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export const TAU = Math.PI * 2;

// 風格：明亮、飽和、塊面清楚的手工感。盡量只用這些顏色。
export const PALETTE = {
  wood: 0xb5683a, woodDark: 0x7a3f26, woodLight: 0xd99a5b, bamboo: 0xd8b25a, rope: 0xe0c896,
  leaf: 0x5fae3c, leafDark: 0x2f7d3e, leafLight: 0xa4d64f, grass: 0x7cc243,
  sand: 0xe8c988, rock: 0x9a8f86, rockDark: 0x6d6670,
  coralPink: 0xf0729a, coralCyan: 0x4fd6d2, coralYellow: 0xe3c03c, coralPurple: 0x9a6ad6,
  cloth: 0xf3e6c8, red: 0xd9503a, blue: 0x3f86c4, metal: 0x6f8596, rust: 0xa8552f,
  lantern: 0xffd27a, alien: 0x6ff0ff,
};

const seaTime = { value: 0 };
export const setSeaTime = (t) => (seaTime.value = t);

// 水線有一圈白色浪花，沉在水裡的部分漸漸融入藍綠色
function withSea(material) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uSeaTime = seaTime;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vSea;")
      .replace("#include <project_vertex>", `#include <project_vertex>
        vec4 seaAt = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          seaAt = instanceMatrix * seaAt;
        #endif
        vSea = (modelMatrix * seaAt).xyz;`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vSea;\nuniform float uSeaTime;")
      .replace("#include <opaque_fragment>", `#include <opaque_fragment>
        float deep = smoothstep(0.0, -24.0, vSea.y);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.012, 0.09, 0.17), deep);
        float edge = 0.16 + 0.07 * sin(vSea.x * 1.9 + uSeaTime * 1.1) + 0.05 * sin(vSea.z * 3.1 - uSeaTime * 1.6);
        float foam = smoothstep(edge + 0.05, edge, vSea.y) * smoothstep(-0.5, -0.05, vSea.y);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.92, 1.0, 1.0), foam * 0.9);`);
  };
  material.userData.shared = true; // 共用的材質，移除物件時不要釋放
  return material;
}

const SOLID = withSea(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }));
const GLOW = new THREE.MeshBasicMaterial({ vertexColors: true });
GLOW.userData.shared = true;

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
    glow    自己發光，不受光線影響
    matrix  THREE.Matrix4，擺好之後再套用一次（把整組零件放到別的位置時用）
*/
export class Build {
  constructor() {
    this.solid = [];
    this.glow = [];
  }

  add(geometry, color, { at = [0, 0, 0], turn = [0, 0, 0], scale = 1, top = color, smooth = false, glow = false, matrix } = {}) {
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
