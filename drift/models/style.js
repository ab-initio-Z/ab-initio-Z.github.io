// 風格：每種材質的顏色、紋路和反光，加上場景的光。材質和光都來這裡讀，一調整馬上看得到
// 預設值就是遊戲現在的樣子。用「風格編輯器」（style/）調整，遊戲套用的數值在 drift2/style.json
// 這個檔不碰 three.js，規則測試（tools/test-game.mjs）也讀得到
//
// 風格是一張「編號: 數值」的表，只寫和平常不同的：
//   "wood.light": 80        整個遊戲的木頭
//   "all.light": 90         再把全部材質一起調
//   "light.sun": 130        場景的光，整個遊戲共用
//   "heavy/own": 1          住著厚重聚落的島有自己的材質，不跟整個遊戲走（PLACES）
//   "heavy/wood.light": 70  那些島上的木頭

const PATTERN = ["detail", "bump", "size"], COLOR = ["hue", "sat", "light", "dye", "dyeColor"], SHINE = ["rough", "metal"];
// 每一項怎麼調：名稱、單位、最小、最大、平常的值
export const FIELDS = {
  hue: ["色相", "°", -180, 180, 0],
  sat: ["飽和", "%", 0, 300, 100],
  light: ["亮度", "%", 10, 500, 100],
  dye: ["染色的濃淡", "%", 0, 100, 0],
  dyeColor: ["染成這個顏色", "", null, null, "#b98a5a"],
  detail: ["紋路的濃淡", "%", 0, 100, 32],
  bump: ["凹凸", "%", 0, 200, 32],
  size: ["紋路的大小", "%", 25, 400, 100],
  age: ["風化", "%", 0, 200, 100],
  rough: ["亮滑或霧面", "", -100, 100, 0],
  metal: ["像不像金屬", "", -100, 100, 0],
  keep: ["保持原本的顏色", "", 0, 1, 0], // 1 就不管其他數值，永遠是原本的樣子
};

// 材質。slot 是在畫面程式裡的編號：set 是 kit 的和 surface.js 的 KIND 相同，town 的和 culture/kit.js 的 SURFS 順序相同
// 後面的數字是紋路和凹凸平常的濃淡，最後是「風化」在這種材質上是什麼
const kit = (id, slot, name, detail, bump = detail, age = null) => ({ id, set: "kit", group: "共用材質", slot, name, starts: { detail, bump }, age, fields: [...COLOR, ...PATTERN, ...(age ? ["age"] : []), ...SHINE] });
const flat = (id, slot, group, name) => ({ id, set: "kit", group, slot, name, starts: {}, age: null, fields: [...COLOR, ...SHINE] });
const town = (id, slot, name, age = null) => ({ id, set: "town", group: "聚落的建築", slot, name, starts: { detail: 100 }, age, fields: [...COLOR, "detail", "size", ...(age ? ["age"] : []), ...SHINE] });
export const LOOKS = [
  kit("wood", 1, "木頭", 45, 45, "裂縫和日曬"), kit("bamboo", 2, "竹子", 32, 32, "竹節的深淺"), kit("rope", 3, "繩子", 32), kit("leaf", 4, "葉子和草", 32),
  kit("ground", 5, "整片的草地和土", 14, 14, "乾枯的地方"), kit("sand", 6, "沙", 14), kit("rock", 7, "岩石", 14, 14, "青苔和裂隙"), kit("coral", 8, "珊瑚", 32),
  kit("cloth", 9, "布", 32), kit("metal", 10, "金屬", 32, 32, "鐵鏽"), kit("plain", 0, "其他素面的東西", 32),
  { ...flat("tree", 14, "共用材質", "發光的樹：葉子"), fields: [...COLOR, ...SHINE, "keep"] },
  flat("asteroid", 11, "畫好的模型", "隕石"), flat("ruin", 12, "畫好的模型", "哥德遺跡"),
  { ...kit("land", 13, "島嶼的岩石和土地", 0, 0, "裂隙"), group: "島嶼" },
  ...["素面的牆", "方石", "磚", "亂石", "木頭", "木板", "灰泥", "筒瓦", "石板瓦", "茅草", "金屬", "長銅綠的青銅", "布", "植物", "玻璃和水", "發光的窗和符文", "釉磚", "天然岩石", "冰"]
    .map((name, slot) => town(`t${slot}`, slot, name, slot === 11 ? "銅綠" : null)),
];
// 星海漂流再版還沒用到的，風格編輯器把它們排在最後
for (const id of ["ground", "sand", "coral", "t7", "t9", "t16"]) LOOKS.find((l) => l.id === id).group = "遊戲裡還沒用到";
LOOKS.sort((a, b) => (a.group === "遊戲裡還沒用到") - (b.group === "遊戲裡還沒用到"));
// 全部材質一起調：每種材質自己的數值，再乘上（或加上）這裡的。會發光的窗和符文不跟著變
export const ALL = { id: "all", name: "全部材質一起", age: "風化", fields: [...COLOR, ...PATTERN, "age", ...SHINE], starts: { detail: 100, bump: 100 }, most: { detail: 300, bump: 300 } };
const ALONE = ["t15"], ADDS = ["hue", "rough", "metal"];
export const lookOf = (set, slot) => LOOKS.find((l) => l.set === set && l.slot === slot);

// 場景的光。數字都是「遊戲現在的幾 %」，顏色是遊戲現在的顏色
export const LIGHTS = [
  ["sun", "主光", "亮度", 0, 300, 100], ["sunColor", "主光", "顏色", null, null, "#c6d4ff"],
  ["stars", "底光", "亮度", 0, 500, 100], ["starsColor", "底光", "從上面來的顏色", null, null, "#6f8fd0"], ["groundColor", "底光", "從下面來的顏色", null, null, "#2a3560"],
  ["fill", "補光", "亮度", 0, 500, 100], ["fillColor", "補光", "顏色", null, null, "#ffdcc0"],
  ["exposure", "氣氛", "整體曝光", 50, 200, 100], ["env", "氣氛", "天空映在表面的亮度", 0, 400, 100],
  ["glow", "氣氛", "發光的東西多亮", 0, 300, 100], ["bloom", "氣氛", "光暈", 0, 400, 100], ["beams", "氣氛", "赤日的光束", 0, 300, 100],
  ["ridge", "筆觸", "稜線提亮", 0, 400, 100], ["contact", "筆觸", "角落的陰影", 0, 250, 100], ["steps", "筆觸", "明暗分階", 0, 100, 0],
].map(([field, group, name, min, max, start]) => ({ id: `light.${field}`, field, group, name, unit: min === null ? "" : "%", min, max, start }));

// 每一個可以調的數值，照編號找
export const KNOBS = new Map([
  ...LIGHTS.map((k) => [k.id, { ...k, of: "light" }]),
  ...[ALL, ...LOOKS].flatMap((look) => look.fields.map((field) => {
    const [name, unit, min, max, start] = FIELDS[field], id = `${look.id}.${field}`;
    return [id, { id, of: look.id, field, name: field === "age" ? look.age : name, unit, min, max: look.most?.[field] ?? max, start: look.starts[field] ?? start }];
  })),
]);

// 可以有自己材質的地方：住著這種聚落的島（drift2/islands.js 的 SETTLERS）。發光的樹長在漂浮物上，不在這裡
export const PLACES = [{ id: "heavy", name: "厚重聚落的島" }, { id: "light", name: "輕巧聚落的島" }, { id: "mixed", name: "混合聚落的島" }];
const OWN = { id: "own", of: "place", field: "own", name: "自己的材質", unit: "", min: 0, max: 1, start: 0 };
export const idIn = (place, id) => (place ? `${place}/${id}` : id);
export function knobOf(id) {
  const cut = id.indexOf("/");
  if (cut < 0) return KNOBS.get(id);
  const place = id.slice(0, cut), rest = id.slice(cut + 1), k = rest === "own" ? OWN : KNOBS.get(rest);
  return PLACES.some((p) => p.id === place) && k && k.of !== "light" && k.of !== "tree" ? k : undefined;
}

// 只留看得懂、而且和平常不同的。數字夾在範圍裡
export function clean(values) {
  const out = {};
  for (const [id, raw] of Object.entries(values ?? {})) {
    const k = knobOf(id);
    if (!k) continue;
    let v = raw;
    if (k.min === null) {
      v = `#${String(raw).replace(/^#/, "").toLowerCase()}`;
      if (!/^#[\da-f]{6}$/.test(v)) continue;
    } else {
      if (typeof raw === "boolean" || raw === null || String(raw).trim() === "" || !Number.isFinite(Number(raw))) continue;
      v = Math.min(k.max, Math.max(k.min, Math.round(Number(raw))));
    }
    if (v !== k.start) out[id] = v;
  }
  for (const id of Object.keys(out)) { const place = id.split("/")[0]; if (place !== id && !out[`${place}/own`]) delete out[id]; }
  return out;
}
// 只看材質：某個地方實際用的那一份，編號不帶地方。沒有自己的就是整個遊戲的
export function looksAt(values, place = "") {
  const from = place && values[`${place}/own`] ? `${place}/` : "";
  return Object.fromEntries(Object.entries(values)
    .filter(([id]) => (from ? id.startsWith(from) && id !== `${from}own` : !id.includes("/") && !id.startsWith("light.") && !(place && id.startsWith("tree."))))
    .map(([id, v]) => [id.slice(from.length), v]));
}
// 寫成「名稱:數字」放進網址
export const pack = (values) => Object.entries(clean(values)).map(([id, v]) => `${id}:${String(v).replace("#", "")}`).join(",");
export const unpack = (text) => clean(Object.fromEntries(String(text ?? "").split(",").map((p) => p.split(":")).filter((p) => p.length === 2)));
// 整套風格寫出來很長，壓縮過再放進網址，貼到聊天室才不會被切斷。舊的連結沒有壓縮，也讀得懂
const pour = async (bytes, through) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(through)).arrayBuffer());
export async function toLink(values) {
  const text = pack(values);
  if (text.length < 60 || !globalThis.CompressionStream) return text;
  const small = await pour(new TextEncoder().encode(text), new CompressionStream("deflate-raw"));
  return `z.${btoa(String.fromCharCode(...small)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")}`;
}
export async function fromLink(text) {
  if (!text?.startsWith("z.")) return unpack(text);
  try {
    const small = Uint8Array.from(atob(text.slice(2).replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
    return unpack(new TextDecoder().decode(await pour(small, new DecompressionStream("deflate-raw"))));
  } catch { return {}; } // 連結不完整，就當作沒調過
}

/* ---------- 交給畫面 ---------- */

const KIT = 15, TOWN = 19; // 各有幾種
// 每種材質 3 組，每組 4 個數字，見下面的 GLSL。整個遊戲一份，每種地方各一份
const sheet = () => ({ kit: { value: new Float32Array(KIT * 12) }, town: { value: new Float32Array(TOWN * 12) } });
const tones = sheet();
export const placeTones = Object.fromEntries(PLACES.map(({ id }) => [id, sheet()]));
const steps = { value: new Float32Array([0, 2.5 / Math.PI]) }; // 明暗分階的程度，以及正對主光時有多亮
export const kitUniforms = { uTone: tones.kit, uSteps: steps }, townUniforms = { uTone: tones.town, uSteps: steps };
export const finish = { uBloomPower: { value: 0 }, uContactPower: { value: 0 }, uRidgePower: { value: 0 }, uBeamPower: { value: 0 } }; // 給 drift2/post.js
export const setSteps = (sunPower) => (steps.value[1] = Math.max(sunPower / Math.PI, 0.001)); // 主光變了要跟著說，分階才切在對的地方

const linear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
// 染色只要「往哪個顏色、多濃」：Oklab 的 a、b 除以明度，不管原本多亮都一樣
function dyeOf(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => linear(parseInt(hex.slice(i, i + 2), 16) / 255));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const light = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  return light < 1e-4 ? [0, 0] : [(1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s) / light, (0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s) / light];
}

let now = {};
const listeners = [];
export const current = () => ({ ...now });
export const valueOf = (id, values = now) => values[id] ?? knobOf(id)?.start;
export const lightOf = (field) => valueOf(`light.${field}`);
// 風格一換就呼叫 fn，馬上也先呼叫一次
export function onStyle(fn) {
  listeners.push(fn);
  fn();
}
function fill(to, looks) {
  for (const look of LOOKS) {
    const still = look.fields.includes("keep") && valueOf(`${look.id}.keep`, looks), alone = still || ALONE.includes(look.id);
    const own = (field) => (look.fields.includes(field) ? valueOf(`${look.id}.${field}`, still ? {} : looks) : look.starts[field] ?? FIELDS[field][4]);
    const at = (field) => {
      const all = alone ? null : valueOf(`all.${field}`, looks);
      if (all === null) return own(field) / 100;
      return (ADDS.includes(field) ? own(field) + all : own(field) * all / 100) / 100;
    };
    let dye = dyeOf(own("dyeColor")), deep = own("dye") / 100;
    const over = alone ? 0 : valueOf("all.dye", looks) / 100;
    if (over > 0) { // 先染自己的，再染全部的
      const top = dyeOf(valueOf("all.dyeColor", looks)), both = 1 - (1 - deep) * (1 - over);
      dye = dye.map((v, i) => (v * deep * (1 - over) + top[i] * over) / both);
      deep = both;
    }
    const within = (v) => Math.min(1, Math.max(-1, v));
    to[look.set].value.set([
      at("hue") * 100 * Math.PI / 180, at("sat"), at("light"), deep,
      ...dye, within(at("metal")), at("age"),
      Math.min(at("detail"), 1), at("bump"), 1 / at("size"), within(at("rough")),
    ], look.slot * 12);
  }
}
export function applyStyle(values = {}) {
  now = clean(values);
  fill(tones, looksAt(now));
  for (const { id } of PLACES) fill(placeTones[id], looksAt(now, id));
  steps.value[0] = lightOf("steps") / 100;
  finish.uBloomPower.value = 0.11 * lightOf("bloom") / 100;
  finish.uContactPower.value = 0.42 * lightOf("contact") / 100;
  finish.uRidgePower.value = 0.45 * lightOf("ridge") / 100;
  finish.uBeamPower.value = 0.004 * lightOf("beams") / 100;
  for (const fn of listeners) fn();
}
applyStyle();

const glsl = (count) => /* glsl */ `
  // 每種材質 3 組：[色相, 飽和, 亮度, 染色的濃淡] [染色的 a、b, 金屬感, 風化] [紋路, 凹凸, 紋路的細密, 霧面]
  uniform vec4 uTone[${count * 3}];
  uniform float uSteps[2];
  vec3 toned(int slot, vec3 color) {
    vec4 t = uTone[slot * 3];
    if (t == vec4(0.0, 1.0, 1.0, 0.0)) return color; // 沒調過就完全不動
    vec3 c = max(color, 0.0);
    c = pow(vec3(dot(c, vec3(0.4122214708, 0.5363325363, 0.0514459929)), dot(c, vec3(0.2119034982, 0.6806995451, 0.1073969566)), dot(c, vec3(0.0883024619, 0.2817188376, 0.6299787005))), vec3(1.0 / 3.0));
    float light = dot(c, vec3(0.2104542553, 0.793617785, -0.0040720468));
    vec2 ab = vec2(dot(c, vec3(1.9779984951, -2.428592205, 0.4505937099)), dot(c, vec3(0.0259040371, 0.7827717662, -0.808675766)));
    ab = mix(ab, uTone[slot * 3 + 1].xy * light, t.w);
    ab = vec2(cos(t.x) * ab.x - sin(t.x) * ab.y, sin(t.x) * ab.x + cos(t.x) * ab.y) * t.y;
    c = vec3(light + dot(ab, vec2(0.3963377774, 0.2158037573)), light - dot(ab, vec2(0.1055613458, 0.0638541728)), light - dot(ab, vec2(0.0894841775, 1.291485548)));
    c = c * c * c;
    return max(vec3(dot(c, vec3(4.0767416621, -3.3077115913, 0.2309699292)), dot(c, vec3(-1.2684380046, 2.6097574011, -0.3413193965)), dot(c, vec3(-0.0041960863, -0.7034186147, 1.707614701))), 0.0) * t.z;
  }
  void polished(int slot, inout float rough, inout float metal) {
    float r = uTone[slot * 3 + 2].w, m = uTone[slot * 3 + 1].z;
    rough = mix(rough, r > 0.0 ? 1.0 : 0.05, abs(r));
    metal = mix(metal, m > 0.0 ? 1.0 : 0.0, abs(m));
  }
  // 明暗分階：把光分成暗、半亮、全亮三塊
  vec3 stepped(vec3 lit, vec3 base) {
    if (uSteps[0] <= 0.0) return lit;
    float k = max(lit.r, max(lit.g, lit.b)) / max(max(base.r, max(base.g, base.b)), 0.001) / uSteps[1], soft = clamp(fwidth(k), 0.04, 0.12);
    float flatter = 0.4 * smoothstep(0.1 - soft, 0.1 + soft, k) + 0.6 * smoothstep(0.5 - soft, 0.5 + soft, k);
    return lit * mix(1.0, (k > 1.0 ? k : flatter) / max(k, 0.001), uSteps[0]);
  }
`;
export const KIT_GLSL = glsl(KIT), TOWN_GLSL = glsl(TOWN);
// 接在 three.js 算完光的地方
export const STEPPED = "#include <aomap_fragment>\nreflectedLight.directDiffuse = stepped(reflectedLight.directDiffuse, diffuseColor.rgb);";
