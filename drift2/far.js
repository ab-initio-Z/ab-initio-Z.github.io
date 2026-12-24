// 遠景簡化版：把靠在一起的頂點併成一個，離得遠時換上，三角形少很多
// 不用另外存檔案，載入後當場算。用在很細的模型，例如哥德城遺跡
import * as THREE from "three";

// cell 是併在一起的範圍，用模型自己的單位
export function lighten(geometry, cell) {
  const { position, normal, color, aGrain } = geometry.attributes, index = geometry.index, n = position.count;
  const spots = new Map(), looks = new Map(), spotOf = [], sums = [], join = new Uint32Array(n);
  for (let i = 0; i < n; i++) {
    const x = position.getX(i), y = position.getY(i), z = position.getZ(i), nx = normal.getX(i), ny = normal.getY(i), nz = normal.getZ(i);
    const spot = `${Math.round(x / cell)},${Math.round(y / cell)},${Math.round(z / cell)}`;
    let s = spots.get(spot);
    if (!s) spots.set(spot, s = [0, 0, 0, 0]);
    s[0] += x; s[1] += y; s[2] += z; s[3]++;
    // 位置照格子併，法線和顏色再照朝向分開，牆角才不會糊成一團
    const ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz), face = ax > ay && ax > az ? (nx > 0 ? 0 : 1) : ay > az ? (ny > 0 ? 2 : 3) : nz > 0 ? 4 : 5;
    const look = `${spot},${face}`;
    let k = looks.get(look);
    if (k === undefined) {
      looks.set(look, k = sums.length);
      sums.push([0, 0, 0, 0, 0, 0, 0, i]);
      spotOf.push(s);
    }
    const t = sums[k];
    t[0] += nx; t[1] += ny; t[2] += nz; t[3] += color.getX(i); t[4] += color.getY(i); t[5] += color.getZ(i); t[6]++;
    join[i] = k;
  }
  const m = sums.length, positions = new Float32Array(m * 3), normals = new Float32Array(m * 3), colors = new Float32Array(m * 3), grain = new Uint8Array(m * 4);
  for (let k = 0; k < m; k++) {
    const s = spotOf[k], t = sums[k], long = Math.hypot(t[0], t[1], t[2]) || 1;
    for (let a = 0; a < 3; a++) {
      positions[k * 3 + a] = s[a] / s[3];
      normals[k * 3 + a] = t[a] / long;
      colors[k * 3 + a] = t[3 + a] / t[6];
    }
    for (let a = 0; a < 4; a++) grain[k * 4 + a] = aGrain.array[t[7] * 4 + a];
  }
  // 併完以後變成一條線或一個點的三角形不要，重複的只留一個
  const triangles = [], seen = new Set();
  for (let i = 0; i < index.count; i += 3) {
    const a = join[index.getX(i)], b = join[index.getX(i + 1)], c = join[index.getX(i + 2)];
    if (spotOf[a] === spotOf[b] || spotOf[b] === spotOf[c] || spotOf[a] === spotOf[c]) continue;
    const key = a < b && a < c ? `${a},${b},${c}` : b < c ? `${b},${c},${a}` : `${c},${a},${b}`;
    if (seen.has(key)) continue;
    seen.add(key);
    triangles.push(a, b, c);
  }
  const light = new THREE.BufferGeometry();
  light.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  light.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
  light.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  light.setAttribute("aGrain", new THREE.BufferAttribute(grain, 4, aGrain.normalized));
  light.setIndex(triangles);
  light.computeBoundingSphere();
  return light;
}

// 把 mesh 換成會自己切換的 THREE.LOD。levels 是 [離鏡頭多遠開始用, geometry]，由近到遠
export function swapByDistance(mesh, levels) {
  const lod = new THREE.LOD();
  lod.position.copy(mesh.position);
  lod.quaternion.copy(mesh.quaternion);
  lod.scale.copy(mesh.scale);
  mesh.parent.add(lod);
  const like = (geometry) => {
    const copy = new THREE.Mesh(geometry, mesh.material);
    Object.assign(copy, { castShadow: mesh.castShadow, receiveShadow: mesh.receiveShadow });
    Object.assign(copy.userData, mesh.userData);
    return copy;
  };
  for (const [far, geometry] of levels) lod.addLevel(like(geometry), far, 0.04); // 留一點差距，站在交界時才不會一直切換
  lod.addLevel(mesh, 0);
  mesh.position.set(0, 0, 0);
  mesh.quaternion.identity();
  mesh.scale.set(1, 1, 1);
  return lod;
}
