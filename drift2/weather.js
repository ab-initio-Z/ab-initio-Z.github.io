// 光雨的畫面：落下的光點、碰到地面的一圈光、天空和周圍的顏色。什麼時候下、下多大在 game/rain.js
//   rain 和 clear 都是 0 到 1。下雨時天空泛青綠，和石碑的光同一個色系；放晴時泛暖金，和樹同一個色系
//   光點跟著漂浮物走，所以漂得再快，看起來還是直直落下。小屋和二樓的屋簷下不會淋到
// createWeather({ weak, calm }) 回傳 { group, update(dt, t, { rain, clear, home, player, floor }) }
//   home 是漂浮物的 group；player 是旅人的世界座標；floor(x, z) 給淋得到雨的地面高度（世界座標），沒有就是 null
//   calm（減少動態）：光點停在空中，慢慢變亮變暗，也沒有落地的光
import * as THREE from "three";
import { TAU, randomFrom } from "../drift/models/kit.js";
import { SHELTER } from "./garden.js";
import { DECK } from "./home.js";
import { CLEAR, RAIN, scaleOf } from "./sky.js";

const ROOM = [46, 26, 46];   // 光點圍著鏡頭的範圍，公尺
const FALL = 3.4;            // 每秒落下幾公尺，每一滴差一點
const REACH = 11, LIFE = 0.95; // 落地的光離旅人最遠多少、亮多久
const TEAL = new THREE.Color(0.30, 0.95, 0.86), GOLD = new THREE.Color(1.0, 0.70, 0.34);

// 屋頂蓋住的地方，漂浮物的座標：中間、半寬。屋脊高 5.2，往兩側每公尺低 0.585（和 home.js 的屋簷相同）
const ROOF = { x: -1.87, z: 4.96, wide: 1.9, deep: 2.6, top: 5.2, slope: 0.585 };
const spot = new THREE.Vector3();
// 漂浮物上淋得到雨的地面。給 update 的 floor 用
export const deckFloor = (home, covers = () => false) => (x, z) => { // covers：自己蓋的屋頂有沒有蓋住
  home.group.worldToLocal(spot.set(x, 0, z));
  if (covers(spot.x, spot.z)) return null;
  if (Math.abs(spot.x - ROOF.x) < ROOF.wide && Math.abs(spot.z - ROOF.z) < ROOF.deep) return null;
  const y = home.groundAt(spot.x, spot.z, 1);
  return y === null ? null : home.group.localToWorld(spot.setY(y)).y;
};

export function createWeather({ weak = false, calm = false } = {}) {
  const group = new THREE.Group(), random = randomFrom(1450);

  /* 落下的光點 */
  const N = weak ? 1100 : 2600, at = new Float32Array(N * 3), look = new Float32Array(N * 2);
  for (let i = 0; i < N; i++) {
    at.set([random(), random(), random()], i * 3);
    look.set([random(), random()], i * 2);
  }
  const uniforms = {
    uRain: RAIN, uClear: CLEAR, uFall: { value: 0 }, uTime: { value: 0 }, uScale: scaleOf, uStill: { value: calm ? 1 : 0 },
    uRoofs: SHELTER, uHome: { value: new THREE.Vector3() }, uInside: { value: new THREE.Matrix4() },
  };
  const drops = new THREE.Points(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(at, 3)).setAttribute("aLook", new THREE.BufferAttribute(look, 2)), new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      attribute vec2 aLook; // 快慢、出現的順序
      uniform float uRain, uClear, uFall, uTime, uScale, uStill;
      uniform vec3 uHome;
      uniform float uRoofs[${SHELTER.rows}]; // 自己蓋的屋頂
      uniform mat4 uInside;
      varying vec3 vColor;
      varying float vTall;
      const vec3 ROOM = vec3(${ROOM.map((n) => n.toFixed(1)).join(", ")});
      void main() {
        vec3 p = position * ROOM + uHome;
        p.y -= uFall * (0.75 + 0.5 * aLook.x);
        p.xz += 0.35 * (1.0 - uStill) * vec2(sin(uTime * 0.5 + aLook.y * 40.0), cos(uTime * 0.43 + aLook.x * 40.0));
        p = mod(p - cameraPosition, ROOM) - ROOM * 0.5 + cameraPosition; // 永遠圍著鏡頭
        vec4 seen = viewMatrix * vec4(p, 1.0);
        float d = length(seen.xyz);
        vec3 q = (uInside * vec4(p, 1.0)).xyz - vec3(${ROOF.x}, 0.0, ${ROOF.z});
        float covered = step(abs(q.x), ${ROOF.wide.toFixed(2)}) * step(abs(q.z), ${ROOF.deep.toFixed(2)}) * step(0.0, q.y) * step(q.y, ${ROOF.top.toFixed(2)} - ${ROOF.slope} * abs(q.x));
        vec3 at = (uInside * vec4(p, 1.0)).xyz;
        vec2 cell = floor(vec2(at.x - (${SHELTER.left.toFixed(1)}), ${SHELTER.bow.toFixed(1)} - at.z) / ${SHELTER.cell.toFixed(1)}) - vec2(0.0, ${SHELTER.back.toFixed(1)});
        if (cell.x >= 0.0 && cell.x < 5.0 && cell.y >= 0.0 && cell.y < ${SHELTER.rows.toFixed(1)} && at.y > 0.0 && at.y < ${(DECK + 2.9).toFixed(2)}) covered = max(covered, mod(floor(uRoofs[int(cell.y)] / exp2(cell.x)), 2.0));
        float here = smoothstep(aLook.y, aLook.y + 0.12, uRain * 1.12); // 雨變大時，一滴一滴多起來
        float fade = smoothstep(${(ROOM[0] / 2).toFixed(1)}, 11.0, d) * smoothstep(0.9, 2.6, d) * (1.0 - covered);
        float pulse = mix(1.0, 0.35 + 0.65 * sin(uTime * 0.8 + aLook.x * 60.0), uStill);
        vColor = mix(vec3(${TEAL.toArray().join(", ")}), vec3(${GOLD.toArray().join(", ")}), uClear) * here * fade * max(pulse, 0.0) * (0.40 + 0.75 * aLook.x * aLook.x);
        // 從旁邊看是一小段光，往上或往下看時縮成一點
        vTall = mix(length((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xy), 0.0, uStill);
        gl_PointSize = here * fade > 0.0 ? clamp(uScale * 330.0 / max(d, 0.5), 5.0 * uScale, 46.0 * uScale) : 0.0;
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      varying float vTall;
      void main() {
        vec2 q = gl_PointCoord * 2.0 - 1.0; // y 往下
        float wide = 0.13, head = length(vec2(q.x, (q.y - 0.55 * vTall)) / wide);
        float tail = exp(-pow(q.x / (wide * 0.45), 2.0)) * smoothstep(-1.0, 0.5, q.y) * step(q.y, 0.55) * vTall;
        gl_FragColor = vec4(vColor * (1.5 * exp(-head * head) + 0.5 * tail), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  drops.frustumCulled = false;
  drops.renderOrder = 4;

  /* 落地：一圈往外散開的光 */
  const M = calm ? 0 : weak ? 26 : 60, born = new Float32Array(M).fill(-9), rings = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.62, 0.62).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: { uTime: uniforms.uTime, uClear: CLEAR },
    vertexShader: /* glsl */ `
      attribute float aBorn;
      uniform float uTime;
      varying vec2 vAt;
      varying float vAge;
      void main() {
        vAt = uv * 2.0 - 1.0;
        vAge = (uTime - aBorn) / ${LIFE.toFixed(2)};
        gl_Position = vAge < 1.0 ? projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uClear;
      varying vec2 vAt;
      varying float vAge;
      void main() {
        float d = length(vAt), k = 1.0 - pow(1.0 - vAge, 2.0);
        float ring = smoothstep(0.13, 0.0, abs(d - 0.12 - 0.74 * k)) * (1.0 - vAge), dot = exp(-d * d * 60.0) * exp(-vAge * 7.0) * 2.4;
        gl_FragColor = vec4(mix(vec3(${TEAL.toArray().join(", ")}), vec3(${GOLD.toArray().join(", ")}), uClear) * (ring * 0.75 + dot), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  }), M);
  const birth = new THREE.InstancedBufferAttribute(born, 1), place = new THREE.Matrix4();
  rings.geometry.setAttribute("aBorn", birth);
  rings.frustumCulled = false;
  rings.renderOrder = 4;

  // 天空的顏色也照在東西上。一直開著，只改亮度，才不用重新編譯材質
  const light = new THREE.HemisphereLight(0xffffff, 0x203040, 0);
  group.add(drops, rings, light);

  return {
    group,
    update(dt, t, { rain = 0, clear = 0, home, player, floor = null }) {
      RAIN.value = rain;
      CLEAR.value = clear;
      light.intensity = 0.55 * rain + 1.1 * clear;
      light.color.copy(TEAL).lerp(GOLD, rain + clear > 0 ? clear / (rain + clear) : 0);
      drops.visible = rain > 0.001;
      rings.visible = M > 0 && (rain > 0.001 || clear > 0.001);
      if (!drops.visible && !rings.visible) return;
      uniforms.uTime.value = t;
      if (!calm) uniforms.uFall.value = (uniforms.uFall.value + dt * FALL) % 1e4;
      uniforms.uHome.value.copy(home.position);
      uniforms.uInside.value.copy(home.matrixWorld).invert();
      rings.position.copy(home.position); // 光圈跟著漂浮物，才不會在甲板上往後滑。靠岸時漂浮物不動，在島上也對
      rings.quaternion.copy(home.quaternion);
      if (!M || !floor || rain < 0.02) return;
      let changed = false;
      for (let i = 0; i < M; i++) {
        if (t - born[i] < LIFE || Math.random() > rain * dt * 3) continue;
        const a = Math.random() * TAU, r = REACH * Math.sqrt(Math.random()), x = player.x + Math.sin(a) * r, z = player.z + Math.cos(a) * r, y = floor(x, z);
        if (y === null) continue;
        home.worldToLocal(spot.set(x, y + 0.03, z));
        rings.setMatrixAt(i, place.makeTranslation(spot.x, spot.y, spot.z));
        born[i] = t;
        changed = true;
      }
      if (changed) rings.instanceMatrix.needsUpdate = birth.needsUpdate = true;
    },
  };
}
