// 把 models/ 裡的模型接進場景：漂流時會遇到的東西，以及玩家的木筏
import * as THREE from "three";
import { PALETTE } from "./models/kit.js";
import { createRaft } from "./models/raft.js";
import { createTraveler } from "./models/traveler.js";
import { belt } from "./models/belt.js";
import { gothicRuin } from "./models/gothic-ruin.js";
import { shard } from "./models/shard.js";

export const MAKERS = { belt, monument: gothicRuin, shard };

export function createBoat() {
  const raft = createRaft();
  const traveler = createTraveler();
  const boat = new THREE.Group();
  traveler.group.position.copy(raft.seat);
  boat.add(raft.group, traveler.group);
  const light = new THREE.PointLight(PALETTE.lantern, 18, 18);
  light.position.set(-2.61, 1.93, -2.04); // 木筏前方的掛燈
  boat.add(light);
  return {
    group: boat,
    radius: raft.radius,
    light,
    traveler, // 由 walker.js 控制
    velocity: new THREE.Vector3(0, 0, -3), // 木筏的速度
    moored: false, // 旅人上岸時停在原地
    current: new THREE.Vector3(0, 0, -3), // 海流
    update(t) {
      raft.update?.(t);
    },
  };
}
