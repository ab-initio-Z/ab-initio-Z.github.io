// 動物：有哪幾種、哪座島上有、在地上怎麼走。只算數字，不碰畫面；模型在 drift2/animals.js
// 要多加一種，在 ANIMALS 加一筆，再到 drift2/animals.js 做同名的模型

export const ANIMALS = {
  ray: { name: "小光魟", note: "離地半公尺慢慢飄。和天上那群像一家人，只是還小。", pace: 0.7 },
  stonecub: { name: "石背獸", note: "背著石頭和小水晶，走幾步就坐下來看人。", pace: 0.45 },
};
const KINDS = Object.keys(ANIMALS);

// 第 order 座島上的動物（從 0 開始）。第一座島沒有，之後每座島一隻，幾種輪流
export const animalOn = (order) => (Number.isInteger(order) && order > 0 ? KINDS[(order - 1) % KINDS.length] : null);

// 走走停停。ok(x, z)：這裡能不能走；random：0 到 1 的亂數；near：離家太遠就往回走 { x, z, r }
export function createWander({ x, z, yaw = 0, pace, ok, near = null, random = Math.random }) {
  const me = { x, z, yaw, pace: 0 };
  let goal = null, rest = random() * 3;
  function choose() { // 找一個走得到的地方：一路上每半步都要能走
    for (let i = 0; i < 12; i++) {
      const away = near && Math.hypot(me.x - near.x, me.z - near.z) > near.r;
      const turn = away ? Math.atan2(near.x - me.x, near.z - me.z) + (random() - 0.5) : random() * Math.PI * 2, far = 1 + random() * 3;
      let clear = true;
      for (let d = 0.25; d <= far && clear; d += 0.25) clear = ok(me.x + Math.sin(turn) * d, me.z + Math.cos(turn) * d);
      if (clear) return { x: me.x + Math.sin(turn) * far, z: me.z + Math.cos(turn) * far };
    }
    return null;
  }
  return Object.assign(me, {
    // look：旅人在旁邊時停下來看著他 { x, z }，沒有就是 null
    update(dt, look = null) {
      const face = look ?? goal;
      if (face) {
        const want = Math.atan2(face.x - me.x, face.z - me.z), gap = Math.atan2(Math.sin(want - me.yaw), Math.cos(want - me.yaw));
        me.yaw += Math.max(-2.4 * dt, Math.min(2.4 * dt, gap));
        if (!look && Math.abs(gap) > 0.5) { me.pace = 0; return; } // 先轉身再走
      }
      if (look) { me.pace = 0; goal = null; rest = Math.max(rest, 1); return; }
      if (!goal) {
        me.pace = 0;
        if ((rest -= dt) <= 0) { goal = choose(); rest = 2 + random() * 5; }
        return;
      }
      const left = Math.hypot(goal.x - me.x, goal.z - me.z), step = Math.min(left, pace * dt), x = me.x + (goal.x - me.x) / (left || 1) * step, z = me.z + (goal.z - me.z) / (left || 1) * step;
      if (left < 0.05 || !ok(x, z)) { goal = null; me.pace = 0; return; } // 到了，或地面變了（例如新種了樹）
      me.x = x;
      me.z = z;
      me.pace = pace;
    },
  });
}
