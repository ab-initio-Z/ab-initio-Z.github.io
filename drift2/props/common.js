// 道具共用的顏色和小工具
import * as THREE from "three";
import { KIND } from "../../drift/models/surface.js";
import { dry } from "../dry.js";

export const AMBER = 0xff8a1f, AMBER_LIGHT = 0xffc35c, RUNE = 0x7ff4ff; // 和漂浮物那棵樹上的琥珀、符文同色
export const IRON = 0x4c5468, IRON_LIGHT = 0x8792a8, BRASS = 0x8a6528, BRASS_LIGHT = 0xe0b95e;
export const STONE = 0x59657f, STONE_LIGHT = 0x9aa6bd, BARK = 0x7c5a40, BARK_LIGHT = 0xc79a68;
export const metal = (top) => ({ top, kind: KIND.metal });
export const done = (build) => dry(build.group()); // 組好，換成沒有水線的材質
export const box = (b, at, scale, color, options) => b.add(new THREE.BoxGeometry(), color, { at, scale, ...options });
