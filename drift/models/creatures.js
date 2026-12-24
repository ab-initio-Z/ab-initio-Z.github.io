// 發光生物群（目前是舊版，等 Cyu 照新風格重做）
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const TAU = Math.PI * 2;

const CREATURE_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  varying vec3 vNormalView;
  varying vec3 vView;
  varying float vFade;
  void main() {
    float rim = 1.0 - abs(dot(normalize(vNormalView), normalize(vView)));
    float far = exp(-pow(length(vView) * 0.004, 2.0));
    gl_FragColor = vec4(uColor * (0.10 + 0.85 * pow(rim, 1.8)) * vFade * far, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

function creatureMaterial(time, color, move) {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: time, uColor: { value: new THREE.Color(color) } },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vNormalView;
      varying vec3 vView;
      varying float vFade;
      void main() {
        vec3 p = position;
        float phase = instanceMatrix[3].x * 1.7 + instanceMatrix[3].z * 2.3;
        vFade = 1.0;
        ${move}
        vec4 view = modelViewMatrix * instanceMatrix * vec4(p, 1.0);
        vNormalView = normalMatrix * mat3(instanceMatrix) * normal;
        vView = -view.xyz;
        gl_Position = projectionMatrix * view;
      }
    `,
    fragmentShader: CREATURE_FRAGMENT,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
}

const jellyShape = () => mergeGeometries([
  new THREE.SphereGeometry(1, 18, 9, 0, TAU, 0, Math.PI * 0.55),
  new THREE.CylinderGeometry(0.62, 0.12, 3.2, 9, 8, true).translate(0, -1.6, 0),
]);
const JELLY_MOVE = /* glsl */ `
  float beat = sin(uTime * 1.5 + phase);
  p.xz *= 1.0 + 0.14 * beat;
  float tail = max(-p.y, 0.0);
  p.x += sin(uTime * 1.2 + phase + p.y * 1.8) * 0.22 * tail;
  p.z += cos(uTime * 1.0 + phase + p.y * 1.5) * 0.22 * tail;
  p.y += 0.5 * sin(uTime * 0.6 + phase);
  vFade = exp(-tail * 0.9) * (0.75 + 0.25 * beat);
`;
const rayShape = () => new THREE.PlaneGeometry(2, 1.1, 12, 3).rotateX(-Math.PI / 2);
const RAY_MOVE = /* glsl */ `
  float wing = abs(p.x);
  p.z = p.z * (1.0 - wing * 0.85) + wing * 0.35;
  p.y += sin(uTime * 2.6 - wing * 1.6 + phase) * wing * 0.45 + sin(uTime * 0.7 + phase) * 0.8;
`;

let dotTexture;
function softDot() {
  if (dotTexture) return dotTexture;
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const x = c.getContext("2d");
  const fade = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  fade.addColorStop(0, "rgba(255,255,255,1)");
  fade.addColorStop(0.3, "rgba(255,255,255,0.35)");
  fade.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = fade;
  x.fillRect(0, 0, 64, 64);
  return (dotTexture = new THREE.CanvasTexture(c));
}

export function school(random, time) {
  const group = new THREE.Group();
  const flying = random() < 0.4;
  const color = [0x3fd8ff, 0x9a7bff, 0x5fffc0, 0xff8ad0][Math.floor(random() * 4)];
  const count = flying ? 16 : 26;
  const animals = new THREE.InstancedMesh(
    flying ? rayShape() : jellyShape(),
    creatureMaterial(time, color, flying ? RAY_MOVE : JELLY_MOVE), count);
  const spot = new THREE.Object3D();
  for (let i = 0; i < count; i++) {
    const angle = random() * TAU;
    const away = flying ? 7 + random() * 12 : Math.sqrt(random()) * 20;
    spot.position.set(Math.cos(angle) * away, flying ? 2.5 + random() * 6 : -1.6 - random() * 6, Math.sin(angle) * away);
    spot.rotation.set(0, flying ? -angle : random() * TAU, 0); // 飛的繞著中心盤旋
    spot.scale.setScalar(flying ? 0.7 + random() * 0.7 : 0.5 + random() * 1.1);
    spot.updateMatrix();
    animals.setMatrixAt(i, spot.matrix);
  }
  animals.frustumCulled = false;
  animals.renderOrder = flying ? 3 : 1;
  group.add(animals);

  const motes = new Float32Array(180 * 3);
  for (let i = 0; i < motes.length; i += 3) {
    const angle = random() * TAU;
    const away = Math.sqrt(random()) * 26;
    motes[i] = Math.cos(angle) * away;
    motes[i + 1] = flying ? 0.3 + random() * 9 : -0.3 - random() * 6;
    motes[i + 2] = Math.sin(angle) * away;
  }
  const cloud = new THREE.Points(
    new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(motes, 3)),
    new THREE.PointsMaterial({ color, size: 0.45, map: softDot(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  cloud.renderOrder = flying ? 3 : 1;
  group.add(cloud);

  return {
    group,
    blocks: [],
    update(t) {
      group.rotation.y = flying ? t * 0.16 : t * 0.015;
    },
  };
}
