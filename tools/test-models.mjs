// 檢查改材質會不會弄壞 .glb：node --test tools/test-models.mjs
import assert from "node:assert/strict";
import test from "node:test";
import { readGlb, toHex, toLinear, valuesOf, writeGlb } from "../models/glb.js";

function glb(json, bin) {
  const text = Buffer.from(JSON.stringify(json)), body = Buffer.concat([text, Buffer.alloc(-text.length & 3, " ")]), n = Buffer.alloc(8);
  const head = Buffer.alloc(20);
  [0x46546c67, 2, 28 + body.length + bin.length, body.length, 0x4e4f534a].forEach((v, i) => head.writeUInt32LE(v, i * 4));
  n.writeUInt32LE(bin.length, 0); n.writeUInt32LE(0x004e4942, 4);
  return new Uint8Array(Buffer.concat([head, body, n, bin])).buffer;
}
const bin = Buffer.from([1, 2, 3, 4, 5, 6, 7, 8]);
const make = () => glb({ asset: { version: "2.0" }, materials: [
  { name: "琥珀 • 1", pbrMetallicRoughness: { baseColorFactor: [0.2, 0.4, 0.6, 0.5] }, extensions: { KHR_materials_clearcoat: { clearcoatFactor: 1 } } },
  { name: "火", emissiveFactor: [1, 0.5, 0], extensions: { KHR_materials_emissive_strength: { emissiveStrength: 4 } } }, {},
], extensionsUsed: ["KHR_materials_clearcoat", "KHR_materials_emissive_strength"] }, bin);
const tail = (b) => Buffer.from(b).subarray(-16);

test("沒寫的數值用 glTF 的預設", () => assert.deepEqual(valuesOf({}), { color: "#ffffff", rough: 1, metal: 1, glow: "#ffffff", power: 0 }));
test("顏色來回不變", () => { for (const hex of ["#000000", "#ffffff", "#1f3557", "#0a0b0c"]) assert.equal(toHex(toLinear(hex)), hex); });
test("什麼都不改，內容完全一樣", () => { const a = make(), b = writeGlb(a, {}); assert.deepEqual(readGlb(b), readGlb(a)); assert.deepEqual(tail(b), tail(a)); });
test("只動改過的那一項", () => {
  const a = make(), b = writeGlb(a, { 0: { color: "#ff0000", rough: 0.3 } }), was = readGlb(a), now = readGlb(b);
  assert.deepEqual(now.materials[0].pbrMetallicRoughness, { baseColorFactor: [1, 0, 0, 0.5], roughnessFactor: 0.3 });
  assert.deepEqual(now.materials[0].extensions, was.materials[0].extensions);
  assert.deepEqual(now.materials.slice(1), was.materials.slice(1));
  assert.deepEqual(tail(b), tail(a));
  assert.equal(b.byteLength % 4, 0);
  assert.equal(new DataView(b).getUint32(8, true), b.byteLength);
});
test("發光：調強、調弱、關掉", () => {
  const at = (edit, i = 1) => readGlb(writeGlb(make(), { [i]: edit })).materials[i];
  assert.deepEqual([at({ power: 9 }).emissiveFactor, valuesOf(at({ power: 9 })).power], [[1, 0.5, 0], 9]);
  assert.deepEqual([at({ power: 0.5 }).emissiveFactor, at({ power: 0.5 }).extensions], [[0.5, 0.25, 0], undefined]);
  assert.deepEqual([at({ power: 0 }).emissiveFactor, valuesOf(at({ power: 0 })).power], [[0, 0, 0], 0]);
  assert.equal(valuesOf(at({ power: 2 }, 2)).glow, "#ffffff"); // 原本不發光的，用自己的顏色發光
});
test("壞檔案會說不是 .glb", () => assert.throws(() => readGlb(new ArrayBuffer(40)), /不是 \.glb/));
