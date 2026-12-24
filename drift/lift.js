// 光柱：從水裡一路升到殘骸的邊緣，走進去就會被托起來
import * as THREE from "three";
import { PALETTE } from "./models/kit.js";

export const LIFT_RADIUS = 1.6;
const BOTTOM = -5;
const FACING = [-0.47, 0.88]; // 木筏過來的方向，光柱盡量放在這一側
const DOWN = new THREE.Vector3(0, -1, 0);

// 找一個上下都沒有東西，旁邊又有平地可以踩上去的地方。換了殘骸的設計也會自動重找
export function liftSpot(footing, side) {
  footing.refresh();
  const from = new THREE.Vector3();
  const over = (x, z) => footing.cast(from.set(x, 200, z), DOWN, 400);
  const around = (x, z, r, use) => {
    for (let k = 0; k < 12; k++) {
      const a = k * Math.PI / 6;
      if (use(over(x + Math.cos(a) * r, z + Math.sin(a) * r))) return true;
    }
    return false;
  };
  const spots = [];
  const far = side / 2 + 8;
  for (let x = -far; x <= far; x += 1) for (let z = -far; z <= far; z += 1) spots.push([x, z]);
  spots.sort((a, b) => b[0] * FACING[0] + b[1] * FACING[1] - a[0] * FACING[0] - a[1] * FACING[1]);
  for (const [x, z] of spots) {
    if (over(x, z)) continue;
    const edge = []; // 旁邊的平地要夠寬，高低差不多，才走得上去
    around(x, z, LIFT_RADIUS + 1.2, (hit) => { if (hit?.up > 0.75) edge.push(200 - hit.distance); });
    const top = Math.max(...edge);
    if (edge.length < 4 || top - Math.min(...edge) > 1.2) continue;
    if (around(x, z, LIFT_RADIUS + 0.2, Boolean) || around(x, z, 0.8, Boolean)) continue;
    return { x, z, top: top + 1 };
  }
  return null;
}

export function createLift({ x, z, top }) {
  const tall = top + 2.5 - BOTTOM;
  const time = { value: 0 };
  const material = new THREE.ShaderMaterial({
    uniforms: { uTime: time, uColor: { value: new THREE.Color(PALETTE.alien) }, uTall: { value: tall } },
    vertexShader: `
      varying vec2 vAt;
      varying float vFace;
      void main() {
        vAt = vec2(uv.x, uv.y);
        vec4 seen = modelViewMatrix * vec4(position, 1.0);
        vFace = abs(dot(normalize(normalMatrix * normal), normalize(seen.xyz)));
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: `
      uniform float uTime, uTall;
      uniform vec3 uColor;
      varying vec2 vAt;
      varying float vFace;
      void main() {
        float y = vAt.y * uTall;
        float ends = smoothstep(0.0, 4.0, y) * smoothstep(uTall, uTall - 5.0, y);
        float rings = pow(0.5 + 0.5 * sin(y * 1.6 - uTime * 2.4), 8.0);
        float strands = 0.5 + 0.5 * sin(vAt.x * 75.4 + y * 0.35 - uTime * 0.5);
        float light = (0.10 + 0.10 * strands + 0.16 * rings) * ends * smoothstep(0.0, 0.7, vFace);
        gl_FragColor = vec4(uColor * light, 1.0);
      }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  });
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(LIFT_RADIUS, LIFT_RADIUS, tall, 32, 1, true), material);
  mesh.position.set(x, BOTTOM + tall / 2, z);
  return { x, z, top, radius: LIFT_RADIUS, mesh, update: (t) => (time.value = t) };
}
