// 風格：殘骸各部分的顏色，以及自動擺上哪些東西。東西的名稱見 kinds.js。
// 要新增一種風格，在 STYLES 加一筆就會出現在面板上。plants 分低處、地表、高處；floats 是漂在四周的。
const style = (name, [plain, dust, rock, peak, scorch, side], [ruin, mana, back], plants, floats) =>
  ({ name, colors: { plain, dust, rock, peak, scorch, side, ruin, mana }, look: { back }, plants, floats });

export const STYLES = {
  star: style("星輝", ["#8a93ad", "#c9a27c", "#5d6a8a", "#d5dbea", "#3a3442", "#54577a"], ["#cdbfa6", "#4fe3ff", "#070b1c"],
    { dust: ["rubble", "crystal"], plain: ["column", "rubble", "rune", "spire", "wall", "lamp"], peak: ["spire", "crystal"] },
    ["driftrock", "driftrock", "driftruin", "driftcrystal"]),
  arcane: style("秘法", ["#7d6a9c", "#b793b8", "#54477a", "#d9c8ee", "#2e2540", "#473a68"], ["#b9b0cf", "#d07bff", "#0c0820"],
    { dust: ["crystal", "rubble"], plain: ["rune", "crystal", "column", "circle", "spire"], peak: ["crystal", "spire"] },
    ["driftrock", "driftcrystal", "driftrune", "driftrock"]),
  ember: style("餘燼", ["#6b4a42", "#a8654a", "#4a3436", "#8f7a72", "#241b20", "#4b3136"], ["#a58a78", "#ff8a3c", "#140a0e"],
    { dust: ["meteor", "rubble"], plain: ["meteor", "spire", "rubble", "column", "deadtree"], peak: ["spire"] },
    ["driftrock", "driftrock", "driftruin"]),
  frost: style("霜封", ["#a9c3da", "#dceaf5", "#5f7fa3", "#f4faff", "#37455f", "#4d6a90"], ["#c3d3e0", "#7df0ff", "#061226"],
    { dust: ["crystal", "rubble"], plain: ["crystal", "spire", "column", "statue", "deadtree"], peak: ["crystal", "spire"] },
    ["driftrock", "driftcrystal", "driftrock"]),
  grove: style("枯林", ["#7a8564", "#a99a6c", "#5a5a4c", "#b9c49a", "#2f2f2a", "#4a4a40"], ["#b3ab8c", "#7dff9a", "#07130f"],
    { dust: ["deadtree", "rubble"], plain: ["deadtree", "deadtree", "wall", "rune", "rubble"], peak: ["deadtree", "spire"] },
    ["driftrock", "driftrock", "driftrune"]),
  rust: style("赤原", ["#b8623c", "#d9a060", "#8a4530", "#e0b080", "#3c2226", "#7a3f30"], ["#d8b488", "#ffd35c", "#120a18"],
    { dust: ["rubble", "meteor"], plain: ["spire", "column", "rubble", "wall", "statue"], peak: ["spire"] },
    ["driftrock", "driftruin", "driftrock"]),
  marble: style("白都", ["#c2bfb8", "#e2d5bb", "#8d8f99", "#f4f1ea", "#4a4650", "#777a8a"], ["#efe8da", "#6fb2ff", "#0a1024"],
    { dust: ["pave", "rubble"], plain: ["column", "wall", "statue", "pave", "lamp", "column", "rubble"], peak: ["column", "wall"] },
    ["driftruin", "driftruin", "driftrock"]),
  voided: style("虛蝕", ["#3b3a52", "#57496e", "#26253a", "#6a6890", "#15131f", "#2a2740"], ["#77748f", "#ff5fa8", "#04030a"],
    { dust: ["crystal", "rubble"], plain: ["spire", "rune", "crystal", "spire", "rubble"], peak: ["spire", "crystal"] },
    ["driftrock", "driftcrystal", "chain", "driftrock"]),
};
