// 攝影棚：光線、天空反射和三種時間。編輯器、縮圖和總覽頁共用。
import * as THREE from "three";
import { glowPower } from "./material.js";

export const TIMES = {
  day: { name: "白天", back: 0xc9d8e4, sky: 0xeaf3fb, ground: 0x9a917f, fill: 1.5, sun: 0xfff1d8, power: 3.1, from: [-0.6, 1.1, 0.85], floor: 0xb9b8a6, env: 0.5, glow: 1.2 },
  dusk: { name: "黃昏", back: 0xe0a987, sky: 0xffd6b8, ground: 0x6b5a6e, fill: 1.0, sun: 0xffa45e, power: 3.4, from: [-1.1, 0.42, 0.6], floor: 0x9a8474, env: 0.45, glow: 2 },
  night: { name: "星海夜", back: 0x070b1c, sky: 0x7f9be0, ground: 0x182040, fill: 0.75, sun: 0xa9c4ff, power: 1.15, from: [0.7, 0.9, 0.5], floor: 0x1c2440, env: 0.25, glow: 3.2 },
};

export function studio(renderer, shadow = 2048) {
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color();
  const fill = new THREE.HemisphereLight(), sun = new THREE.DirectionalLight();
  sun.castShadow = true;
  sun.shadow.mapSize.set(shadow, shadow);
  scene.add(fill, sun, sun.target);

  // 簡單的天空給金屬和玻璃反射：上亮下暗，加一片柔光
  const sky = new THREE.Scene();
  const dome = new THREE.Mesh(new THREE.SphereGeometry(10, 24, 12), new THREE.ShaderMaterial({ side: THREE.BackSide,
    vertexShader: "varying vec3 v; void main() { v = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: "varying vec3 v; void main() { vec3 d = normalize(v); float up = d.y * 0.5 + 0.5; vec3 c = mix(vec3(0.16, 0.14, 0.13), vec3(0.75, 0.86, 1.0), smoothstep(0.35, 0.75, up)); c += vec3(3.2, 2.9, 2.4) * smoothstep(0.86, 0.97, dot(d, normalize(vec3(-0.5, 0.6, 0.6)))); gl_FragColor = vec4(c, 1.0); }" }));
  sky.add(dome);
  const maker = new THREE.PMREMGenerator(renderer);
  scene.environment = maker.fromScene(sky, 0.02).texture;
  maker.dispose(); dome.geometry.dispose(); dome.material.dispose();

  const set = { scene, sun, fill, direction: new THREE.Vector3(), use(name) {
    const t = TIMES[name];
    scene.background.set(t.back); fill.color.set(t.sky); fill.groundColor.set(t.ground); fill.intensity = t.fill;
    sun.color.set(t.sun); sun.intensity = t.power; set.direction.set(...t.from).normalize(); scene.environmentIntensity = t.env; glowPower.value = t.glow;
    return t;
  } };
  set.use("day");
  return set;
}
