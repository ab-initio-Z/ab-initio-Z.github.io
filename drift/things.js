// 把 models/ 裡的模型接進場景：漂流時會遇到的東西，以及玩家的木筏
import * as THREE from "three";
import { PALETTE } from "./models/kit.js";
import { createRaft } from "./models/raft.js";
import { createTraveler } from "./models/traveler.js";
import { island } from "./models/island.js";
import { reef } from "./models/reef.js";
import { ruin } from "./models/ruin.js";
import { debris } from "./models/debris.js";
import { belt } from "./models/belt.js";
import { school } from "./models/creatures.js";

export const MAKERS = { island, reef, ruin, debris, school, belt };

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
    update(t) {
      raft.update?.(t);
      traveler.update?.(t);
    },
  };
}
