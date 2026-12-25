// 建模工具：零件呼叫這裡的函式堆出形狀。只算數字，不需要 three.js，所以 node 也能檢查。
// 材質：shell 淺色裝甲、dark 深色機體、trim 灰金屬、stone 符文石、bronze 古銅、crystal 水晶、glow 發光
(() => {
  const F = (globalThis.FORGE ??= {});
  const MATS = (F.mats = ["shell", "dark", "trim", "stone", "bronze", "crystal", "glow"]);
  F.parts = {};
  // F.part("gun", "barrel", "coil", { name: "線圈砲管", side: "tech", build(k) {} })，side 是 tech 或 rune
  F.part = (family, slot, id, part) => {
    const shelf = ((F.parts[family] ??= {})[slot] ??= {});
    if (shelf[id]) throw new Error(`重複的零件 ${family}/${slot}/${id}`);
    shelf[id] = part;
  };

  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
  // 沿著 axis 的位置 t，加上截面座標 (a, b)
  const along = { x: (t, a, b) => [t, a, b], y: (t, a, b) => [b, t, a], z: (t, a, b) => [a, b, t] };

  function place([x, y, z], o) {
    const s = o.s ?? 1; x *= s; y *= s; z *= s;
    const t = (a, b, r) => [a * Math.cos(r) - b * Math.sin(r), a * Math.sin(r) + b * Math.cos(r)];
    if (o.rx) [y, z] = t(y, z, o.rx);
    if (o.ry) [z, x] = t(z, x, o.ry);
    if (o.rz) [x, y] = t(x, y, o.rz);
    return [x + (o.x ?? 0), y + (o.y ?? 0), z + (o.z ?? 0)];
  }

  // 凹多邊形切成三角形，回傳索引
  function ears(p) {
    const area = p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0);
    const left = p.map((_, i) => i); if (area < 0) left.reverse();
    const c = (a, b, q) => (b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]);
    const out = [];
    while (left.length > 3) {
      const at = left.findIndex((_, i) => {
        const [a, b, d] = [-1, 0, 1].map((j) => p[left[(i + j + left.length) % left.length]]);
        if (c(a, b, d) <= 1e-12) return false;
        return !left.some((j) => p[j] !== a && p[j] !== b && p[j] !== d && c(a, b, p[j]) > 0 && c(b, d, p[j]) > 0 && c(d, a, p[j]) > 0);
      });
      const i = Math.max(at, 0), n = left.length;
      out.push([left[(i + n - 1) % n], left[i], left[(i + 1) % n]]);
      left.splice(i, 1);
    }
    out.push([...left]);
    return out;
  }

  // 多邊形往內縮 d
  function inset(p, d) {
    const area = p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0);
    const sign = area > 0 ? 1 : -1;
    return p.map((b, i) => {
      const a = p[(i + p.length - 1) % p.length], c = p[(i + 1) % p.length];
      const n = (u, v) => { const l = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1; return [(-(v[1] - u[1]) / l) * sign, ((v[0] - u[0]) / l) * sign]; };
      const m = n(a, b), q = n(b, c), k = d / Math.max(0.4, 1 + m[0] * q[0] + m[1] * q[1]);
      return [b[0] + (m[0] + q[0]) * k, b[1] + (m[1] + q[1]) * k];
    });
  }

  class Kit {
    constructor() { this.tris = Object.fromEntries(MATS.map((m) => [m, []])); this.runeCells = []; this.flip = false; }

    add(mat, tris, o = {}) {
      if (!this.tris[mat]) throw new Error(`沒有這種材質：${mat}`);
      let list = tris.map((t) => t.map((p) => place(p, o)));
      if (this.flip) list = list.map((t) => t.map(([x, y, z]) => [x, y, -z]));
      list = list.filter(([a, b, c]) => Math.hypot(...cross(sub(b, a), sub(c, a))) > 1e-12);
      // 用體積判斷正反面，反了就整個翻過來
      const c = list[0]?.[0] ?? [0, 0, 0];
      const volume = list.reduce((s, [p, q, r]) => s + dot(sub(p, c), cross(sub(q, c), sub(r, c))), 0);
      if (volume < 0) list = list.map(([p, q, r]) => [p, r, q]);
      this.tris[mat].push(...list);
      return this;
    }

    // 左右各做一次
    both(build) { build(); this.flip = !this.flip; build(); this.flip = !this.flip; return this; }

    // 沿 x 排列的截面 [[x, [[y, z], ...]], ...]，每個截面的點數要一樣
    loft(mat, rings, o) {
      const tris = [], at = rings.map(([x, pts]) => pts.map(([y, z]) => [x, y, z])), n = at[0].length;
      if (at.some((r) => r.length !== n)) throw new Error("loft 的每個截面點數要一樣");
      for (let i = 0; i < at.length - 1; i++) for (let j = 0; j < n; j++) {
        const a = at[i][j], b = at[i][(j + 1) % n], c = at[i + 1][(j + 1) % n], d = at[i + 1][j];
        tris.push([a, b, c], [a, c, d]);
      }
      const cap = (r, back) => {
        const m = [0, 1, 2].map((k) => r.reduce((s, p) => s + p[k], 0) / n);
        r.forEach((p, j) => { const q = r[(j + 1) % n]; tris.push(back ? [m, q, p] : [m, p, q]); });
      };
      cap(at[0], true); cap(at.at(-1), false);
      return this.add(mat, tris, o);
    }

    // 方塊，w h d 是 x y z 的長度。bevel 削角；taper: [y 比例, z 比例] 讓 +x 那端縮小
    box(mat, w, h, d, o = {}) {
      const b = Math.min(o.bevel ?? 0, w / 2.01, h / 2.01, d / 2.01), [ty, tz] = o.taper ?? [1, 1];
      const ring = (x, off) => {
        const f = (x + w / 2) / w, y = (h / 2 - off) * (1 + (ty - 1) * f), z = (d / 2 - off) * (1 + (tz - 1) * f), c = Math.max(b - off, 0);
        const cy = Math.min(c, y * 0.9), cz = Math.min(c, z * 0.9);
        return [x, b ? [[y, z - cz], [y - cy, z], [cy - y, z], [-y, z - cz], [-y, cz - z], [cy - y, -z], [y - cy, -z], [y, cz - z]] : [[y, z], [-y, z], [-y, -z], [y, -z]]];
      };
      const k = b * 0.6;
      return this.loft(mat, b ? [ring(-w / 2, k), ring(-w / 2 + k, 0), ring(w / 2 - k, 0), ring(w / 2, k)] : [ring(-w / 2, 0), ring(w / 2, 0)], o);
    }

    // 旋轉體，profile 是 [[沿軸位置, 半徑], ...]。closed: true 時輪廓首尾相接，可以做空心的管
    lathe(mat, profile, o = {}) {
      const n = o.seg ?? 12, put = along[o.axis ?? "x"], tris = [];
      const ring = ([t, r]) => Array.from({ length: n }, (_, i) => { const a = ((i + (o.half ? 0.5 : 0)) / n) * Math.PI * 2; return put(t, r * Math.cos(a), r * Math.sin(a)); });
      const path = o.closed ? [...profile, profile[0]] : [[profile[0][0], 0], ...profile, [profile.at(-1)[0], 0]];
      const at = path.map(ring);
      for (let i = 0; i < at.length - 1; i++) for (let j = 0; j < n; j++) {
        const q = (j + 1) % n; tris.push([at[i][j], at[i][q], at[i + 1][q]], [at[i][j], at[i + 1][q], at[i + 1][j]]);
      }
      return this.add(mat, tris, o);
    }
    // 圓柱或圓錐，r0 在負端、r1 在正端
    cyl(mat, r0, r1, length, o) { return this.lathe(mat, [[-length / 2, r0], [length / 2, r1]], o); }
    // 空心管
    pipe(mat, outer, inner, length, o) { return this.lathe(mat, [[-length / 2, inner], [-length / 2, outer], [length / 2, outer], [length / 2, inner]], { ...o, closed: true }); }
    ball(mat, r, o = {}) { const m = o.rows ?? 6; return this.lathe(mat, Array.from({ length: m + 1 }, (_, i) => [-Math.cos((i / m) * Math.PI) * r, Math.sin((i / m) * Math.PI) * r]), o); }
    // 水晶：兩端尖，long 是全長
    gem(mat, r, long, o = {}) { return this.lathe(mat, [[-long / 2, 0], [-long * 0.18, r], [long * 0.2, r * 0.82], [long / 2, 0]], { seg: 6, axis: "y", ...o }); }

    // 圓環，可以只做一段弧（arc 是弧度）。axis 是環的中心軸
    ring(mat, R, r, o = {}) {
      const arc = o.arc ?? Math.PI * 2, n = o.seg ?? 24, m = o.sides ?? 6, put = along[o.axis ?? "x"], full = arc > 6.28, tris = [];
      const at = Array.from({ length: n + 1 }, (_, i) => { const a = (o.start ?? 0) + (i / n) * arc; return Array.from({ length: m }, (_, j) => { const b = ((j + 0.5) / m) * Math.PI * 2, q = R + r * Math.cos(b); return put(r * (o.wide ?? 1) * Math.sin(b), q * Math.cos(a), q * Math.sin(a)); }); });
      for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const q = (j + 1) % m; tris.push([at[i][j], at[i][q], at[i + 1][q]], [at[i][j], at[i + 1][q], at[i + 1][j]]); }
      if (!full) for (let j = 1; j < m - 1; j++) tris.push([at[0][0], at[0][j + 1], at[0][j]], [at[n][0], at[n][j], at[n][j + 1]]);
      return this.add(mat, tris, o);
    }

    // xy 平面的多邊形，往 z 兩邊長厚 depth。可以是凹的，不能自己相交。bevel 削邊
    prism(mat, points, depth, o = {}) {
      const b = Math.min(o.bevel ?? 0, depth / 2.01), tris = [], cap = ears(points), small = b ? inset(points, b) : points;
      const layers = b ? [[small, -depth / 2], [points, -depth / 2 + b], [points, depth / 2 - b], [small, depth / 2]] : [[points, -depth / 2], [points, depth / 2]];
      const at = layers.map(([p, z]) => p.map(([x, y]) => [x, y, z])), n = points.length;
      const ccw = points.reduce((s, a, i) => { const q = points[(i + 1) % n]; return s + a[0] * q[1] - q[0] * a[1]; }, 0) > 0;
      for (let i = 0; i < at.length - 1; i++) for (let j = 0; j < n; j++) {
        const q = (j + 1) % n, f = [[at[i][j], at[i][q], at[i + 1][q]], [at[i][j], at[i + 1][q], at[i + 1][j]]];
        tris.push(...(ccw ? f : f.map(([x, y, z]) => [x, z, y])));
      }
      for (const [x, y, z] of cap) tris.push([at[0][x], at[0][z], at[0][y]], [at.at(-1)[x], at.at(-1)[y], at.at(-1)[z]]);
      return this.add(mat, tris, o);
    }

    // 沿著一串 [x, y, z] 的管子。r 是半徑，也可以每個點給一個半徑
    tube(mat, points, r, o = {}) {
      const m = o.sides ?? 6, tris = [], last = points.length - 1;
      let side = null;
      const at = points.map((p, i) => {
        const dir = unit(sub(points[Math.min(i + 1, last)], points[Math.max(i - 1, 0)]));
        side ??= Math.abs(dir[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
        side = unit(sub(side, dir.map((v) => v * dot(side, dir))));
        const up = cross(dir, side), w = Array.isArray(r) ? r[i] : r;
        return Array.from({ length: m }, (_, j) => { const a = (j / m) * Math.PI * 2; return p.map((v, k) => v + (side[k] * Math.cos(a) + up[k] * Math.sin(a)) * w); });
      });
      for (let i = 0; i < last; i++) for (let j = 0; j < m; j++) { const q = (j + 1) % m; tris.push([at[i][j], at[i][q], at[i + 1][q]], [at[i][j], at[i + 1][q], at[i + 1][j]]); }
      for (let j = 1; j < m - 1; j++) tris.push([at[0][0], at[0][j + 1], at[0][j]], [at[last][0], at[last][j], at[last][j + 1]]);
      return this.add(mat, tris, o);
    }

    // 一排發光符文（玩家自己選字）。預設在 xy 平面、面向 +z，寬 w 高 h，n 個字；用 rx ry rz 轉到要貼的面
    // 要離表面一點點（槍 0.001、船 0.02），不然會閃爍
    runes(w, h, o = {}) {
      const n = o.n ?? Math.max(1, Math.round(w / h)), size = Math.min(h, (w / n) * 0.92);
      for (let i = 0; i < n; i++) {
        const c = -w / 2 + (w / n) * (i + 0.5), s = size / 2;
        let quad = [[c - s, -s, 0], [c + s, -s, 0], [c + s, s, 0], [c - s, s, 0]].map((p) => place(p, o));
        if (this.flip) quad = quad.map(([x, y, z]) => [x, y, -z]), quad = [quad[1], quad[0], quad[3], quad[2]];
        this.runeCells.push(quad);
      }
      return this;
    }
  }
  F.Kit = Kit;
  F.make = (family, slot, id) => { const k = new Kit(); F.parts[family][slot][id].build(k); return k; };
})();
