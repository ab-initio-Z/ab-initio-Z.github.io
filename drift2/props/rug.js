import { Build, PALETTE as P, randomFrom } from "../../drift/models/kit.js";
import { KIND } from "../../drift/models/surface.js";
import { done, box } from "./common.js";

const COLORS = [[P.red, P.cloth, P.blue], [0x2f6d74, P.cloth, 0xe0913a], [0x7a4a8c, 0xf0d9a8, 0xd9604a]]; // 底、線、花樣

// 編織地毯：長 1.7、寬 1.1，很薄，可以直接踩過去。每張的配色和花樣不一樣
export function rug(random = randomFrom(1)) {
  const b = new Build(), W = 1.7, D = 1.1, [ground, line, accent] = COLORS[Math.floor(random() * COLORS.length)];
  const patch = (x, z, w, d, color, y, turn = 0) => box(b, [x, y, z], [w, 0.008, d], color, { turn: [0, turn, 0], kind: KIND.cloth });
  patch(0, 0, W, D, ground, 0.008);
  for (const s of [-1, 1]) {
    patch(0, s * (D / 2 - 0.07), W - 0.1, 0.035, line, 0.012);
    patch(s * (W / 2 - 0.07), 0, 0.035, D - 0.105, line, 0.012);
    for (let i = 0; i < 16; i++) patch(s * (W / 2 + 0.035), (i - 7.5) * D / 16.5, 0.07, 0.02, line, 0.006, (random() - 0.5) * 0.35); // 流蘇
  }
  const many = 3 + Math.floor(random() * 2);
  for (let i = 0; i < many; i++) { // 中間一排菱形
    const x = (i - (many - 1) / 2) * 1.36 / many, r = 0.9 / many;
    patch(x, 0, r, r, line, 0.012, Math.PI / 4);
    patch(x, 0, r * 0.74, r * 0.74, accent, 0.016, Math.PI / 4);
    patch(x, 0, r * 0.3, r * 0.3, line, 0.02, Math.PI / 4);
  }
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) patch((i - 4) * 0.165, s * (D / 2 - 0.15), 0.055, 0.055, accent, 0.012, Math.PI / 4);
  return { group: done(b), update() {} };
}
