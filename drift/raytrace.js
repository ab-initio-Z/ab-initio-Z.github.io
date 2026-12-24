// 光線追蹤：畫面定格後，每個像素反覆射出光線，累積越多次越清楚
// 真的計算反射、折射、柔和影子、遮蔽和光線在物體間的反彈
import * as THREE from "three";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";
import { MeshBVH, MeshBVHUniformStruct, FloatVertexAttributeTexture, BVHShaderGLSL, SAH } from "three-mesh-bvh";
import { HOLE } from "./blackhole.js";
import { SPIRAL, BAND } from "./galaxy.js";
import { COMMON, SKY, FOG, SUN, SUN_COLOR, DIM } from "./sky.js";
import { SURFACE_GLSL, surfaceUniforms } from "./models/surface.js";

const GOAL = 400; // 每個像素累積幾次就停
const BAKE_WIDTH = 2048;

/* ---------- 把場景變成一大包三角形 ---------- */

// 會擺動的模型是在 GPU 上變形的，所以請 GPU 把變形後的頂點畫成一張圖再讀回來
const bakers = new WeakMap();
const which = { value: 0 }; // 0 位置，1 法線
const vertexCount = { value: 0 };
const bakeSize = { value: new THREE.Vector2() };
function bakerOf(material) {
  if (bakers.has(material)) return bakers.get(material);
  const baker = new THREE.MeshStandardMaterial({ blending: THREE.NoBlending, depthTest: false, depthWrite: false });
  baker.onBeforeCompile = (shader) => {
    material.onBeforeCompile(shader);
    Object.assign(shader.uniforms, { uWhich: which, uVertices: vertexCount, uBakeSize: bakeSize });
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uWhich;\nuniform int uVertices;\nuniform vec2 uBakeSize;\nvarying vec3 vBake;")
      .replace("#include <fog_vertex>", `#include <fog_vertex>
        vec4 bakeAt = vec4(transformed, 1.0);
        vec3 bakeNormal = objectNormal;
        int id = gl_VertexID;
        #ifdef USE_INSTANCING
          bakeAt = instanceMatrix * bakeAt;
          bakeNormal = mat3(instanceMatrix) * bakeNormal;
          id += gl_InstanceID * uVertices;
        #endif
        vBake = uWhich < 0.5 ? (modelMatrix * bakeAt).xyz : normalize(mat3(modelMatrix) * bakeNormal);
        int across = int(uBakeSize.x);
        gl_Position = vec4((vec2(id % across, id / across) + 0.5) / uBakeSize * 2.0 - 1.0, 0.0, 1.0);
        gl_PointSize = 1.0;`);
    shader.fragmentShader = "varying vec3 vBake;\nvoid main() { gl_FragColor = vec4(vBake, 1.0); }";
  };
  baker.customProgramCacheKey = () => `bake-${material.customProgramCacheKey()}`;
  bakers.set(material, baker);
  return baker;
}

function bakeMoving(renderer, mesh) {
  const count = mesh.geometry.attributes.position.count;
  const copies = mesh.isInstancedMesh ? mesh.count : 1;
  const total = count * copies;
  const height = Math.ceil(total / BAKE_WIDTH);
  const target = new THREE.WebGLRenderTarget(BAKE_WIDTH, height, { type: THREE.FloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const baker = bakerOf(mesh.material);
  const dots = mesh.isInstancedMesh ? new THREE.InstancedMesh(mesh.geometry, baker, copies) : new THREE.Mesh(mesh.geometry, baker);
  if (mesh.isInstancedMesh) dots.instanceMatrix = mesh.instanceMatrix;
  dots.isMesh = false; // 當成一個個點來畫
  dots.isPoints = true;
  dots.frustumCulled = false;
  dots.matrixAutoUpdate = dots.matrixWorldAutoUpdate = false;
  dots.matrixWorld.copy(mesh.matrixWorld);
  const stage = new THREE.Scene();
  stage.matrixWorldAutoUpdate = false;
  stage.add(dots);
  vertexCount.value = count;
  bakeSize.value.set(BAKE_WIDTH, height);
  const out = [];
  const before = renderer.getRenderTarget();
  for (const w of [0, 1]) {
    which.value = w;
    renderer.setRenderTarget(target);
    renderer.clear();
    renderer.render(stage, new THREE.Camera());
    const pixels = new Float32Array(BAKE_WIDTH * height * 4);
    renderer.readRenderTargetPixels(target, 0, 0, BAKE_WIDTH, height, pixels);
    out.push(pixels);
  }
  renderer.setRenderTarget(before);
  target.dispose();
  return { positions: out[0], normals: out[1], total, count };
}

const v = new THREE.Vector3();
const normalMatrix = new THREE.Matrix3();
const tint = new THREE.Color();
const placed = new THREE.Matrix4();

// position、normal + 發光程度、color + 材質、紋路座標 + 是否有白浪
function gather(renderer, objects, center, limit) {
  const meshes = [];
  for (const object of objects) {
    object.updateWorldMatrix(true, true);
    object.traverseVisible((o) => {
      if (!o.isMesh || !o.material.isMeshStandardMaterial && !o.material.isMeshBasicMaterial) return;
      const one = o.geometry.index?.count ?? o.geometry.attributes.position.count;
      if (o.isInstancedMesh && !o.geometry.attributes.aGlow) { // 隕石帶：一顆一顆挑，太小太遠的看不見就略過
        for (let c = 0; c < o.count; c++) {
          placed.fromArray(o.instanceMatrix.array, c * 16).premultiply(o.matrixWorld);
          const d = v.setFromMatrixPosition(placed).distanceTo(center);
          if (placed.getMaxScaleOnAxis() / d > 0.005) meshes.push({ o, n: one, d: d * 2, c }); // 乘 2：先留島和遺跡
        }
        return;
      }
      const n = one * (o.isInstancedMesh ? o.count : 1);
      meshes.push({ o, n, d: v.setFromMatrixPosition(o.matrixWorld).distanceTo(center) });
    });
  }
  meshes.sort((a, b) => a.d - b.d); // 太多時先留近的
  let total = 0;
  const chosen = meshes.filter(({ n }) => total + n <= limit * 3 && (total += n));
  const position = new Float32Array(total * 3);
  const normal = new Float32Array(total * 4);
  const color = new Float32Array(total * 4);
  const grain = new Float32Array(total * 4);
  let at = 0;
  for (const { o, n, c: only } of chosen) {
    const { attributes, index } = o.geometry;
    const alive = !!attributes.aGlow;
    const baked = alive ? bakeMoving(renderer, o) : null;
    const copies = o.isInstancedMesh && only === undefined ? o.count : 1;
    const each = n / copies;
    const base = o.material.color;
    for (let c = only ?? 0; c < (only ?? 0) + copies; c++) {
      // 隕石帶這類很多份的物件，每一份有自己的位置
      if (o.isInstancedMesh) placed.fromArray(o.instanceMatrix.array, c * 16).premultiply(o.matrixWorld);
      else placed.copy(o.matrixWorld);
      normalMatrix.getNormalMatrix(placed);
      if (o.instanceColor) o.getColorAt(c, tint);
      else tint.setRGB(1, 1, 1);
      tint.multiply(base);
      for (let k = 0; k < each; k++, at++) {
        const i = index ? index.getX(k) : k;
        if (alive) {
          const p = (c * baked.count + i) * 4;
          for (let a = 0; a < 3; a++) {
            position[at * 3 + a] = baked.positions[p + a];
            normal[at * 4 + a] = baked.normals[p + a];
          }
          normal[at * 4 + 3] = attributes.aGlow.getX(i);
        } else {
          v.fromBufferAttribute(attributes.position, i).applyMatrix4(placed).toArray(position, at * 3);
          v.fromBufferAttribute(attributes.normal, i).applyMatrix3(normalMatrix).normalize().toArray(normal, at * 4);
          normal[at * 4 + 3] = o.material.isMeshBasicMaterial ? 1 : 0;
        }
        const from = attributes.color;
        color[at * 4] = tint.r * (from ? from.getX(i) : 1);
        color[at * 4 + 1] = tint.g * (from ? from.getY(i) : 1);
        color[at * 4 + 2] = tint.b * (from ? from.getZ(i) : 1);
        const g = attributes.aGrain;
        if (g) {
          color[at * 4 + 3] = g.getW(i);
          grain[at * 4] = g.getX(i);
          grain[at * 4 + 1] = g.getY(i);
          grain[at * 4 + 2] = g.getZ(i);
        }
        grain[at * 4 + 3] = alive ? 0 : 1;
      }
    }
  }
  return { position, normal, color, grain, triangles: total / 3 };
}

/* ---------- 追蹤光線 ---------- */

const TRACE = /* glsl */ `
  precision highp isampler2D;
  precision highp usampler2D;
  #define EYE uEye
  #define TRACING
  uniform vec3 uEye;
  ${COMMON}
  ${SKY}
  ${SURFACE_GLSL}
  ${BVHShaderGLSL.common_functions}
  ${BVHShaderGLSL.bvh_struct_definitions}
  ${BVHShaderGLSL.bvh_ray_functions}
  uniform BVH uBvh;
  uniform sampler2D uNormals, uColors, uGrains;
  uniform mat4 uCamera, uUnproject;
  uniform vec2 uSize;
  uniform float uWeight, uPixel;
  uniform int uSeed;
  uniform vec3 uSunColor, uSkyLight, uGroundLight, uLanternAt, uLanternColor;

  uvec4 seed;
  float random() { // PCG
    seed = seed * 1664525u + 1013904223u;
    seed.x += seed.y * seed.w; seed.y += seed.z * seed.x; seed.z += seed.x * seed.y; seed.w += seed.y * seed.z;
    seed ^= seed >> 16u;
    seed.x += seed.y * seed.w; seed.y += seed.z * seed.x; seed.z += seed.x * seed.y; seed.w += seed.y * seed.z;
    return float(seed.x) / 4294967296.0;
  }
  vec3 onSphere() {
    float z = random() * 2.0 - 1.0, a = random() * 6.28318;
    return vec3(sqrt(max(1.0 - z * z, 0.0)) * vec2(cos(a), sin(a)), z);
  }

  bool blocked(vec3 from, vec3 dir, float limit) {
    uvec4 face = uvec4(0u);
    vec3 fn = vec3(0.0), bary = vec3(0.0);
    float side = 1.0, dist = 0.0;
    return bvhIntersectFirstHit(uBvh, from, dir, face, fn, bary, side, dist) && dist < limit;
  }

  vec3 trace(vec3 ro, vec3 rd, bool under) {
    vec3 light = vec3(0.0), power = vec3(1.0);
    bool mirror = true; // 上一次是鏡面反射或折射
    float gone = 0.0;
    vec3 look = vec3(0.0); // 從水面往下看時，看銀河的方向
    for (int bounce = 0; bounce < 7; bounce++) {
      uvec4 face = uvec4(0u);
      vec3 fn = vec3(0.0), bary = vec3(0.0);
      float side = 1.0, dist = 1e5;
      bool hit = bvhIntersectFirstHit(uBvh, ro, rd, face, fn, bary, side, dist);
      float toSea = abs(rd.y) > 1e-5 ? -ro.y / rd.y : -1.0;
      bool sea = toSea > 0.0 && (under ? rd.y > 0.0 : rd.y < 0.0) && (!hit || toSea < dist);
      float d = sea ? toSea : hit ? dist : 1e5;

      if (under) { // 水會吸收光，紅色最快消失
        vec3 keep = exp(-min(d, 24.0) * vec3(0.020, 0.006, 0.0045));
        light += power * DEEP * uDim * 1.1 * (1.0 - keep);
        power *= keep;
      } else if (d < 1e5) { // 遠處的霧
        float haze = 1.0 - exp(-pow(d * 0.0019, 2.0));
        light += power * uFog * haze;
        power *= 1.0 - haze;
      }
      gone += min(d, 1e4);

      if (sea) {
        vec3 p = ro + rd * toSea;
        float close = 1.0 - smoothstep(25.0, 200.0, gone);
        vec2 s = ripple(p.xz) * 1.3 / (1.0 + gone * 0.006) + glint(p.xz) * close * 0.55;
        vec3 n = normalize(vec3(-s.x, 1.0, -s.y));
        if (under) n = -n;
        if (dot(n, rd) > -0.01) n = vec3(0.0, under ? -1.0 : 1.0, 0.0);
        if (!under) {
          vec2 fine = ripple(p.xz) / (1.0 + gone * 0.012) + glint(p.xz) * close; // 高光用更細的波紋
          float shine = min(waterSpecular(normalize(vec3(-fine.x, 1.0, -fine.y)), -rd, uSun, mix(0.24, 0.085, close)), 3.0);
          if (shine > 0.01 && !blocked(vec3(p.x, 0.02, p.z), uSun, 1e5)) light += power * uSunColor * GLOW * shine;
        }
        float c = -dot(n, rd);
        vec3 through = refract(rd, n, under ? 1.33 : 1.0 / 1.02); // 往下看時折射弱一點，水下的東西才會和即時畫面在同一個位置
        float f = 0.02 + 0.98 * pow(1.0 - (under ? sqrt(max(1.0 - 1.77 * (1.0 - c * c), 0.0)) : c), 5.0);
        if (!under) f *= 0.65; // 水很透明，反光少一點
        if (dot(through, through) < 0.5) f = 1.0;
        if (random() < f) {
          rd = reflect(rd, n);
          rd.y = under ? min(rd.y, -0.001) : max(rd.y, 0.001);
        } else {
          if (!under) { // 水本身散射出來的藍綠色
            light += power * SEA * uDim * 0.05;
            power *= 0.9;
          }
          look = under ? vec3(0.0) : refract(rd, n, 1.0 / 1.33);
          rd = through;
          under = !under;
          rd.y = under ? min(rd.y, -0.001) : max(rd.y, 0.001);
        }
        rd = normalize(rd);
        ro = vec3(p.x, under ? -0.001 : 0.001, p.z);
        mirror = true;
        continue;
      }

      if (!hit) {
        if (under && mirror && look.y < 0.0) rd = look; // 銀河照即時畫面的折射
        vec3 far = under
          ? mix(DEEP * uDim, galaxy(rd), smoothstep(0.05, 0.28, abs(rd.y))) // 水中的遠方是深藍
          : sky(rd);
        // 星帶本來就在水裡，把水吸掉的顏色補回來，才會和即時畫面一樣
        if (under && rd.y < 0.0) far += river(ro.xz, rd.xz / max(-rd.y, 0.05), max(ro.y, -7.0)) * vec3(1.62, 1.16, 1.12) * smoothstep(0.05, 0.28, -rd.y);
        if (!mirror) far = min(far, vec3(1.5)) + mix(uGroundLight, uSkyLight, rd.y * 0.5 + 0.5) * (under ? 1.6 : 1.0);
        light += power * far;
        break;
      }

      vec3 p = ro + rd * dist;
      vec4 shape = textureSampleBarycoord(uNormals, bary, face.xyz);
      vec4 paint = textureSampleBarycoord(uColors, bary, face.xyz);
      vec4 grain = textureSampleBarycoord(uGrains, bary, face.xyz);
      int kind = int(paint.w + 0.5);
      vec3 flatN = dot(fn, rd) > 0.0 ? -fn : fn;
      vec3 n = normalize(shape.xyz);
      if (dot(n, flatN) < 0.0) n = -n;
      float width = max(gone * uPixel, 0.0005);

      // bump mapping：沿著三角形的兩個方向量高度差
      vec3 a = texelFetch1D(uBvh.position, face.x).xyz;
      vec3 e1 = texelFetch1D(uBvh.position, face.y).xyz - a, e2 = texelFetch1D(uBvh.position, face.z).xyz - a;
      vec3 ga = texelFetch1D(uGrains, face.x).xyz;
      vec3 g1 = texelFetch1D(uGrains, face.y).xyz - ga, g2 = texelFetch1D(uGrains, face.z).xyz - ga;
      float l1 = length(e1);
      vec3 t1 = e1 / max(l1, 1e-6), t2 = cross(flatN, t1);
      float across = dot(e2, t2);
      if (l1 > 1e-5 && abs(across) > 1e-6) {
        vec3 d1 = g1 / l1, d2 = (g2 - g1 * dot(e2, t1) / l1) / across;
        float e = max(0.0025, width * 0.7);
        float h = surfaceHeight(kind, grain.xyz, width);
        n = normalize(n - t1 * (surfaceHeight(kind, grain.xyz + d1 * e, width) - h) / e
                        - t2 * (surfaceHeight(kind, grain.xyz + d2 * e, width) - h) / e);
      }
      if (dot(n, rd) > -0.02) n = normalize(n - rd * (dot(n, rd) + 0.02));

      vec3 color = paint.rgb;
      if (shape.w > 0.01) {
        light += power * color * 1.4 * shape.w;
        power *= 1.0 - min(shape.w, 1.0);
        if (shape.w > 0.8) break;
      }
      float rough, metal;
      vec3 clean = color;
      surfaceLook(kind, grain.xyz, width, color, rough, metal);
      color = mix(clean, color, surfaceDetail(kind));
      surfaceWet(p.y, color, rough);
      float edge = 0.16 + 0.07 * sin(p.x * 1.9 + uTime * 1.1) + 0.05 * sin(p.z * 3.1 - uTime * 1.6);
      float foam = grain.w * smoothstep(edge + 0.05, edge, p.y) * smoothstep(-0.5, -0.05, p.y);
      color = mix(color, vec3(0.92, 1.0, 1.0), foam * 0.9);
      rough = mix(rough, 0.9, foam);

      vec3 start = p + flatN * (0.004 + gone * 0.00002);
      vec3 base = mix(vec3(0.04), color, metal);
      float nv = max(-dot(n, rd), 0.02);

      // 直接光：赤日，或附近的掛燈（隨機挑一個，亮度補回來）
      vec3 lamp = uLanternAt - p;
      float reach = length(lamp);
      bool useLamp = reach < 18.0 && random() < 0.4;
      vec3 l = useLamp ? lamp / reach : normalize(uSun + onSphere() * 0.03);
      vec3 shine = useLamp
        ? uLanternColor / max(reach * reach, 0.1) * pow(clamp(1.0 - pow(reach / 18.0, 4.0), 0.0, 1.0), 2.0) / 0.4
        : uSunColor / (reach < 18.0 ? 0.6 : 1.0);
      if (under && !useLamp) shine *= exp(p.y / uSun.y * vec3(0.012, 0.004, 0.003)) * 0.95;
      float nl = dot(n, l);
      if (nl > 0.0 && dot(flatN, l) > 0.0 && !blocked(start, l, useLamp ? reach - 0.35 : 1e5)) {
        vec3 half_ = normalize(l - rd);
        float r2 = max(rough * rough, 0.02);
        float nh = max(dot(n, half_), 0.0), k = nh * nh * (r2 * r2 - 1.0) + 1.0;
        vec3 fr = base + (1.0 - base) * pow(1.0 - max(dot(l, half_), 0.0), 5.0);
        vec3 glossy = fr * r2 * r2 / (3.14159 * k * k) / (4.0 * max(mix(nl * nv, nl + nv, 0.5 * r2), 0.05));
        light += power * shine * nl * (color * (1.0 - metal) / 3.14159 + min(glossy, vec3(4.0)));
      }

      // 從鏡頭這邊補的柔光，和 main.js 的 fill 同方向
      if (mirror) light += power * color * (1.0 - metal) * uSunColor * (under ? 0.22 : 0.12) * max(dot(n, vec3(-0.43, 0.48, 0.77)), 0.0);

      // 下一段：反射或散射
      vec3 f = base + (max(vec3(1.0 - rough), base) - base) * pow(1.0 - nv, 5.0);
      float chance = clamp(max(f.r, max(f.g, f.b)), 0.04, 0.96);
      if (random() < chance) {
        power *= f / chance;
        rd = normalize(reflect(rd, n) + rough * rough * onSphere() * 0.9);
        mirror = rough < 0.4;
      } else {
        power *= color * (1.0 - metal) / (1.0 - chance);
        rd = normalize(n + onSphere() * 0.999);
        mirror = false;
      }
      if (dot(rd, flatN) <= 0.0) break;
      ro = start;
      if (bounce > 2) { // 剩下的光很弱就提早結束
        float alive = clamp(max(power.r, max(power.g, power.b)), 0.05, 1.0);
        if (random() > alive) break;
        power /= alive;
      }
    }
    return light;
  }

  void main() {
    seed = uvec4(uvec2(gl_FragCoord.xy), uint(uSeed), 77u);
    random();
    vec2 at = (gl_FragCoord.xy + vec2(random(), random()) - 0.5) / uSize * 2.0 - 1.0;
    vec4 view = uUnproject * vec4(at, 0.5, 1.0);
    vec3 rd = normalize(mat3(uCamera) * (view.xyz / view.w));
    vec3 col = trace(uEye, rd, uEye.y < 0.0);
    if (!(dot(col, col) < 1e8)) col = vec3(0.0); // 算壞的光線不要留在畫面上
    gl_FragColor = vec4(min(col, vec3(12.0)), uWeight); // 太亮的單一光線會變成雜點，所以限制
  }
`;

const FLAT_VERTEX = "varying vec2 vUv;\nvoid main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";

export function createTracer(renderer, { time, ambient, skyLight, lantern, show }) {
  if (!renderer.extensions.has("EXT_color_buffer_float")) throw new Error("這個裝置不支援光線追蹤需要的功能");
  const type = renderer.extensions.has("EXT_float_blend") ? THREE.FloatType : THREE.HalfFloatType;
  const options = { type, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
  if (type === THREE.FloatType && !renderer.extensions.has("OES_texture_float_linear")) options.minFilter = options.magFilter = THREE.NearestFilter;
  const sharp = new THREE.WebGLRenderTarget(1, 1, options); // 慢慢累積
  const rough = new THREE.WebGLRenderTarget(1, 1, options); // 轉動鏡頭時的低解析度畫面
  const bvh = new MeshBVHUniformStruct();
  const normals = new FloatVertexAttributeTexture();
  const colors = new FloatVertexAttributeTexture();
  const grains = new FloatVertexAttributeTexture();
  const total = (light, color) => color.copy(light).multiplyScalar(2.1 / Math.PI);

  const tracing = new THREE.ShaderMaterial({
    uniforms: {
      ...surfaceUniforms,
      uTime: time, uDim: DIM, uFog: { value: FOG }, uSun: { value: SUN }, uHole: HOLE, uSpiral: SPIRAL, uBand: BAND, uSunColor: { value: new THREE.Color() },
      uSkyLight: { value: new THREE.Color() }, uGroundLight: { value: new THREE.Color() },
      uLanternAt: { value: new THREE.Vector3() },
      uLanternColor: { value: new THREE.Color() },
      uBvh: { value: bvh }, uNormals: { value: normals }, uColors: { value: colors }, uGrains: { value: grains },
      uCamera: { value: new THREE.Matrix4() }, uUnproject: { value: new THREE.Matrix4() }, uEye: { value: new THREE.Vector3() },
      uSize: { value: new THREE.Vector2() }, uWeight: { value: 1 }, uPixel: { value: 0.001 }, uSeed: { value: 0 },
    },
    vertexShader: FLAT_VERTEX,
    fragmentShader: TRACE,
    transparent: true, // 用混合來平均每一次的結果
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
  const u = tracing.uniforms;
  const tracingQuad = new FullScreenQuad(tracing);

  const size = new THREE.Vector2();
  const lastCamera = new THREE.Matrix4();
  const lastLens = new THREE.Matrix4();
  const state = { samples: 0, triangles: 0, goal: GOAL };
  let row = 0;
  let rows = 48; // 每格畫面算幾列，依速度自動調整
  let shots = 0;

  function reset() {
    state.samples = 0;
    row = 0;
  }

  function shoot(target, from, count, weight) {
    u.uSize.value.set(target.width, target.height);
    u.uPixel.value = 2 / lastLens.elements[5] / target.height;
    u.uWeight.value = weight;
    u.uSeed.value = ++shots;
    target.scissorTest = true;
    target.scissor.set(0, from, target.width, count);
    renderer.setRenderTarget(target);
    tracingQuad.render(renderer);
  }

  return Object.assign(state, {
    // 讀取場景目前的樣子
    build(objects, center, limit) {
      const data = gather(renderer, objects, center, limit);
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.BufferAttribute(data.position, 3));
      bvh.updateFrom(new MeshBVH(geometry, { strategy: SAH, maxLeafTris: 4 }));
      normals.updateFrom(new THREE.BufferAttribute(data.normal, 4));
      colors.updateFrom(new THREE.BufferAttribute(data.color, 4));
      grains.updateFrom(new THREE.BufferAttribute(data.grain, 4));
      lantern.getWorldPosition(u.uLanternAt.value);
      // 用現在的光線（極暗區域裡會比較暗）
      const fill = ambient.color.clone().multiplyScalar(ambient.intensity);
      total(skyLight.color.clone().multiplyScalar(skyLight.intensity).add(fill), u.uSkyLight.value);
      total(skyLight.groundColor.clone().multiplyScalar(skyLight.intensity).add(fill), u.uGroundLight.value);
      u.uSunColor.value.copy(SUN_COLOR).multiplyScalar(DIM.value);
      u.uLanternColor.value.copy(lantern.color).multiplyScalar(lantern.intensity);
      state.triangles = data.triangles;
      reset();
    },

    // 先在背景編譯，畫面才不會停住
    async prepare() {
      const stage = new THREE.Scene().add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), tracing));
      renderer.setRenderTarget(sharp);
      const ready = renderer.compileAsync(stage, new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1));
      renderer.setRenderTarget(null);
      await ready;
    },

    render(camera, dt) {
      renderer.getDrawingBufferSize(size);
      const resized = sharp.width !== size.x || sharp.height !== size.y;
      if (resized) {
        sharp.setSize(size.x, size.y);
        rough.setSize(Math.ceil(size.x * 0.34), Math.ceil(size.y * 0.34));
      }
      camera.updateMatrixWorld();
      const auto = renderer.autoClear;
      renderer.autoClear = false;
      if (resized || !lastCamera.equals(camera.matrixWorld) || !lastLens.equals(camera.projectionMatrix)) {
        lastCamera.copy(camera.matrixWorld);
        lastLens.copy(camera.projectionMatrix);
        u.uCamera.value.copy(camera.matrixWorld);
        u.uUnproject.value.copy(camera.projectionMatrixInverse);
        u.uEye.value.setFromMatrixPosition(camera.matrixWorld);
        reset();
        shoot(rough, 0, rough.height, 1);
      } else if (state.samples < GOAL) {
        if (dt < 0.021) rows = Math.min(rows * 1.15, sharp.height);
        else if (dt > 0.032) rows = Math.max(rows * 0.7, 8);
        const count = Math.min(Math.round(rows), sharp.height - row);
        shoot(sharp, row, count, 1 / (state.samples + 1));
        row += count;
        if (row >= sharp.height) {
          row = 0;
          state.samples++;
        }
      }
      renderer.autoClear = auto;
      show(state.samples ? sharp : rough, camera);
    },
  });
}
