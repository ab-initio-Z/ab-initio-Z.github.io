// 換來的裝飾。名稱和 game/items.js 裡 deco: true 的相同；新增一種就在這裡加一筆
import { randomFrom } from "../../drift/models/kit.js";
import { cherry } from "./cherry.js";
import { chime } from "./chime.js";
import { lantern } from "./lantern.js";
import { radio } from "./radio.js";
import { rug } from "./rug.js";

export const DECO = { lantern, radio, cherry, rug, chime };
// seed 不同，長得就有一點不一樣（地毯會換配色）
export const deco = (item, seed = 1) => DECO[item](randomFrom(seed));
