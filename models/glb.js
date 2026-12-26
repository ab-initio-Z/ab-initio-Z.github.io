// 讀和改 .glb 裡的材質。只動材質的數值，形狀、貼圖、動畫和名稱一個位元組都不變。不碰 three.js，node 也能測
// 材質的數值：{ color, rough, metal, glow, power }。顏色是 #rrggbb，power 是發光的強度，0 是不發光
const JSON_CHUNK = 0x4e4f534a, STRENGTH = "KHR_materials_emissive_strength";
const linear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const curved = (c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);
export const toLinear = (hex) => [1, 3, 5].map((i) => linear(parseInt(hex.slice(i, i + 2), 16) / 255));
export const toHex = (rgb) => `#${rgb.slice(0, 3).map((c) => Math.round(curved(Math.min(1, Math.max(0, c))) * 255).toString(16).padStart(2, "0")).join("")}`;

export function readGlb(bytes) {
  const view = new DataView(bytes);
  if (bytes.byteLength < 20 || view.getUint32(0, true) !== 0x46546c67 || view.getUint32(16, true) !== JSON_CHUNK) throw Error("這個檔案不是 .glb");
  return JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 20, view.getUint32(12, true))));
}

export function valuesOf(material) {
  const pbr = material.pbrMetallicRoughness ?? {}, color = toHex(pbr.baseColorFactor ?? [1, 1, 1]), glow = material.emissiveFactor ?? [0, 0, 0], lit = glow.some((c) => c > 0);
  return {
    color, rough: pbr.roughnessFactor ?? 1, metal: pbr.metallicFactor ?? 1,
    glow: lit ? toHex(glow) : color, power: lit ? material.extensions?.[STRENGTH]?.emissiveStrength ?? 1 : 0,
  };
}

// edits：{ 第幾個材質: { 改過的數值 } }，回傳新的檔案
export function writeGlb(bytes, edits) {
  const json = readGlb(bytes), used = new Set(json.extensionsUsed);
  for (const [i, edit] of Object.entries(edits)) {
    const m = json.materials[i], pbr = (m.pbrMetallicRoughness ??= {}), all = { ...valuesOf(m), ...edit };
    if ("color" in edit) pbr.baseColorFactor = [...toLinear(edit.color), pbr.baseColorFactor?.[3] ?? 1];
    if ("rough" in edit) pbr.roughnessFactor = edit.rough;
    if ("metal" in edit) pbr.metallicFactor = edit.metal;
    if ("glow" in edit || "power" in edit) {
      const same = !("glow" in edit) && m.emissiveFactor?.some((c) => c > 0) ? m.emissiveFactor : toLinear(all.glow);
      m.emissiveFactor = all.power > 0 ? same.map((c) => c * Math.min(all.power, 1)) : [0, 0, 0]; // 1 以下直接調暗，不用擴充功能
      delete m.extensions?.[STRENGTH];
      if (all.power > 1) { (m.extensions ??= {})[STRENGTH] = { emissiveStrength: all.power }; used.add(STRENGTH); }
      if (m.extensions && !Object.keys(m.extensions).length) delete m.extensions;
    }
  }
  if (used.size) json.extensionsUsed = [...used];
  const text = new TextEncoder().encode(JSON.stringify(json)), long = Math.ceil(text.length / 4) * 4;
  const rest = new Uint8Array(bytes, 20 + new DataView(bytes).getUint32(12, true));
  const out = new Uint8Array(20 + long + rest.length).fill(0x20, 20, 20 + long), view = new DataView(out.buffer);
  [0x46546c67, 2, out.length, long, JSON_CHUNK].forEach((n, i) => view.setUint32(i * 4, n, true));
  out.set(text, 20);
  out.set(rest, 20 + long);
  return out.buffer;
}
