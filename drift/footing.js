// 可以踩的地形：直接用模型的三角形做碰撞，換了模型不用另外改
import * as THREE from "three";
import { MeshBVH } from "three-mesh-bvh";
import { createLift, liftSpot } from "./lift.js";

const ray = new THREE.Ray();
const line = new THREE.Line3();
const box = new THREE.Box3();
const onFace = new THREE.Vector3();
const onLine = new THREE.Vector3();
const before = new THREE.Vector3();

// 讓模型可以踩：回傳加上 footing 的 thing，懸在空中的再加上光柱 lift。要在擺到世界裡之前呼叫
const baked = new Map(); // 每種模型只換算一次
export function giveFooting(kind, thing) {
  const { node, parts, side } = thing.solids;
  let made = baked.get(kind);
  if (!made) {
    const list = parts();
    if (!list) return thing; // 模型沒有下載成功
    baked.set(kind, made = { bvh: bake(list) });
    if (side) made.spot = liftSpot(createFooting(made.bvh, node), side);
  }
  const footing = createFooting(made.bvh, node);
  if (!made.spot) return { ...thing, footing };
  const lift = createLift(made.spot);
  const { group } = thing; // 光柱要直立，把整片的傾斜抵消掉
  lift.mesh.quaternion.copy(group.quaternion).invert();
  lift.mesh.position.applyQuaternion(lift.mesh.quaternion);
  group.add(lift.mesh);
  return { ...thing, footing, lift, update: (t) => { thing.update(t); lift.update(t); } };
}

// parts 是 { geometry, matrix }，合成一份只有位置的模型
export function bake(parts) {
  const total = parts.reduce((n, { geometry: g }) => n + (g.index ?? g.attributes.position).count, 0);
  const position = new Float32Array(total * 3);
  let at = 0;
  for (const { geometry: g, matrix } of parts) {
    const p = g.attributes.position;
    const count = (g.index ?? p).count;
    for (let i = 0; i < count; i++, at += 3) {
      onFace.fromBufferAttribute(p, g.index ? g.index.getX(i) : i);
      if (matrix) onFace.applyMatrix4(matrix);
      onFace.toArray(position, at);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(position, 3));
  return new MeshBVH(geometry);
}

// node 是模型所在的物件，可以移動和傾斜，但不能縮放。以下的位置都是世界座標
export function createFooting(bvh, node) {
  const inverse = new THREE.Matrix4();
  return {
    node,
    refresh() {
      node.updateWorldMatrix(true, false);
      inverse.copy(node.matrixWorld).invert();
    },
    // 碰到的東西：distance、up（那一面有多平，1 是水平）、inside（看到的是背面）
    cast(from, way, far) {
      ray.origin.copy(from);
      ray.direction.copy(way);
      ray.applyMatrix4(inverse);
      const hit = bvh.raycastFirst(ray, THREE.DoubleSide, 0, far);
      if (!hit) return null;
      const inside = hit.face.normal.dot(ray.direction) > 0;
      return { distance: hit.distance, up: Math.abs(hit.face.normal.transformDirection(node.matrixWorld).y), inside };
    },
    // 是不是在岩石裡面：往上看，穿出去的面比穿進來的多。模型是很多塊疊在一起的，只看第一面會誤判
    holds(from) {
      ray.origin.copy(from);
      ray.direction.set(0, 1, 0);
      ray.applyMatrix4(inverse);
      let out = 0;
      for (const { face } of bvh.raycast(ray, THREE.DoubleSide)) out += Math.sign(face.normal.dot(ray.direction));
      return out > 0;
    },
    // 直立的膠囊（腳底 at，從 low 到 high）卡進牆裡時，把 at 推出來
    push(at, low, high, radius) {
      line.start.set(at.x, at.y + low + radius, at.z).applyMatrix4(inverse);
      line.end.set(at.x, at.y + high - radius, at.z).applyMatrix4(inverse);
      before.copy(line.start);
      box.makeEmpty().expandByPoint(line.start).expandByPoint(line.end).expandByScalar(radius);
      bvh.shapecast({
        intersectsBounds: (b) => b.intersectsBox(box),
        intersectsTriangle: (triangle) => {
          const d = triangle.closestPointToSegment(line, onFace, onLine);
          if (d >= radius || d < 1e-6) return;
          onLine.sub(onFace).multiplyScalar((radius - d) / d);
          line.start.add(onLine);
          line.end.add(onLine);
        },
      });
      line.start.sub(before);
      const moved = line.start.length();
      if (moved < 1e-7) return;
      line.start.transformDirection(node.matrixWorld).multiplyScalar(moved);
      at.add(line.start);
    },
  };
}
