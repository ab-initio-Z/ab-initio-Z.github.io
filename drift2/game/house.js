// 自己蓋家：格子、牆和屋頂的關係。只算規則，不碰畫面
// 格子寫成 "欄,列"，一欄差 2、一列差 1。格子的一邊寫成 "欄,列/邊"：l 左、r 右、f 前（往船頭外面）、b 後
export const SIDES = { l: [-2, 0], r: [2, 0], f: [0, 1], b: [0, -1] };
export const ACROSS = { l: "r", r: "l", f: "b", b: "f" };
export const nextTo = (cell, side) => { const [i, j] = cell.split(",").map(Number); return `${i + SIDES[side][0]},${j + SIDES[side][1]}`; };
const around = Object.keys(SIDES);

// 兩格中間的那一邊有兩種寫法，這是另一種
export const mirror = (edge) => { const [cell, side] = edge.split("/"); return `${nextTo(cell, side)}/${ACROSS[side]}`; };
// 這一邊的牆（窗、門也算），沒有就是 undefined。walls：[{ edge, item }]
export function wallAt(walls, edge) {
  const other = mirror(edge);
  return walls.find((w) => w.edge === edge || w.edge === other);
}
// 撐得住的屋頂：自己那一格旁邊有牆，或是接著這樣的屋頂。所以屋子最寬可以到四格，中間不用柱子
export function held(walls, roofs) {
  const firm = new Set(roofs.filter((cell) => around.some((side) => wallAt(walls, `${cell}/${side}`))));
  return roofs.filter((cell) => firm.has(cell) || around.some((side) => firm.has(nextTo(cell, side))));
}
// 八個方向有沒有屋頂，給 props/house.js 決定形狀。n 是往前（-z）、e 是右邊（+x）
export function nearRoofs(roofs, cell) {
  const at = (...ways) => roofs.includes(ways.reduce(nextTo, cell));
  return { n: at("f"), e: at("r"), s: at("b"), w: at("l"), ne: at("f", "r"), se: at("b", "r"), sw: at("b", "l"), nw: at("f", "l") };
}
