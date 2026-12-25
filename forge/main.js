(async () => {
  const F = globalThis.FORGE, $ = (id) => document.getElementById(id);
  const hint = (text) => { $("hint").textContent = text; clearTimeout(hint.timer); if (text) hint.timer = setTimeout(() => { $("hint").textContent = ""; }, 5000); };
  let THREE, OrbitControls, RoomEnvironment, GLTFExporter, EffectComposer, RenderPass, UnrealBloomPass, OutputPass;
  try {
    const add = (p) => import(`three/addons/${p}.js`);
    [THREE, { OrbitControls }, { RoomEnvironment }, { GLTFExporter }, { EffectComposer }, { RenderPass }, { UnrealBloomPass }, { OutputPass }] = await Promise.all([
      import("three"), add("controls/OrbitControls"), add("environments/RoomEnvironment"), add("exporters/GLTFExporter"),
      add("postprocessing/EffectComposer"), add("postprocessing/RenderPass"), add("postprocessing/UnrealBloomPass"), add("postprocessing/OutputPass")]);
  } catch { $("hint").textContent = "載入失敗。這個工具要連網下載 three.js，請確認網路後重新整理。"; return; }

  // ---------- 設計 ----------
  const MAT_NAMES = { shell: "淺色裝甲", dark: "深色機體", trim: "金屬", stone: "符文石", bronze: "古銅", crystal: "水晶", glow: "發光" };
  const THEMES = {
    "雙生": { shell: "#d8dee6", dark: "#222a38", trim: "#7f8b9c", stone: "#4a536b", bronze: "#b9803f", crystal: "#7fd8ff", glow: "#3fe0ff" },
    "黑艦": { shell: "#46505f", dark: "#14181f", trim: "#5d6878", stone: "#2b3038", bronze: "#7a6a52", crystal: "#5fe8d8", glow: "#2fd6ff" },
    "奧術": { shell: "#cfc8e2", dark: "#262046", trim: "#8478ad", stone: "#514a72", bronze: "#d0a04c", crystal: "#c79bff", glow: "#a77bff" },
    "餘燼": { shell: "#d9cbb8", dark: "#2b2020", trim: "#8c7466", stone: "#5a4640", bronze: "#c0703a", crystal: "#ffb066", glow: "#ff8a3c" },
    "琥珀樹": { shell: "#e3dcc4", dark: "#25312c", trim: "#7f8f7c", stone: "#56604c", bronze: "#a9823c", crystal: "#ffc65c", glow: "#8dffb0" },
    "赤日": { shell: "#e6e0dc", dark: "#241a22", trim: "#8d7f88", stone: "#4d3d49", bronze: "#b98a52", crystal: "#ff8f9c", glow: "#ff5668" },
  };
  const FAMILIES = Object.keys(F.families).filter((f) => !F.families[f].hidden);
  const slotsOf = (f) => ({ ...F.families[f].slots, aura: F.families.aura.slots.aura });
  const shelfOf = (f, slot) => (slot === "aura" ? F.parts.aura?.aura : F.parts[f]?.[slot]) ?? {};
  const idsOf = (f, slot, side) => Object.keys(shelfOf(f, slot)).filter((id) => !side || shelfOf(f, slot)[id].side === side);
  const any = (list) => list[Math.floor(Math.random() * list.length)];

  // 一開始就是科技和符文混搭的樣子
  const fresh = () => ({
    family: "gun", name: "", glyphs: [0, 4, 8, 1], power: 60, edges: true, colors: { ...THEMES["雙生"] }, locks: {},
    picks: Object.fromEntries(FAMILIES.map((f) => [f, Object.fromEntries(Object.keys(slotsOf(f)).map((slot, i) => [slot, slot === "aura" ? "" : idsOf(f, slot, i % 2 ? "rune" : "tech")[0] ?? ""]))])),
  });
  // 讀進來的東西一律重新檢查，不認得的就用預設
  function clean(raw) {
    const d = fresh();
    if (!raw || typeof raw !== "object" || !FAMILIES.includes(raw.family)) throw new Error("bad");
    d.family = raw.family;
    if (typeof raw.name === "string") d.name = raw.name.slice(0, 40);
    if (Array.isArray(raw.glyphs)) d.glyphs = raw.glyphs.filter((g) => Number.isInteger(g) && F.runes[g]).slice(0, 8);
    if (Number.isFinite(raw.power)) d.power = Math.min(100, Math.max(0, raw.power));
    if (typeof raw.edges === "boolean") d.edges = raw.edges;
    for (const m of F.mats) if (/^#[0-9a-f]{6}$/i.test(raw.colors?.[m])) d.colors[m] = raw.colors[m];
    for (const f of FAMILIES) for (const [slot, s] of Object.entries(slotsOf(f))) {
      const id = raw.picks?.[f]?.[slot];
      if (typeof id === "string" && (Object.hasOwn(shelfOf(f, slot), id) || (id === "" && s.optional))) d.picks[f][slot] = id;
      if (raw.locks?.[`${f}/${slot}`] === true) d.locks[`${f}/${slot}`] = true;
    }
    return d;
  }
  const KEY = "game-zero-forge";
  const encode = (d) => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(d)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const decode = (t) => JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(t.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0))));
  let design = fresh(), start = "";
  try { const old = localStorage.getItem(KEY); if (old) design = clean(JSON.parse(old)); } catch { /* 沒有舊設計，或存不了 */ }
  if (location.hash.startsWith("#d=")) {
    try { design = clean(decode(location.hash.slice(3))); start = "已打開連結裡的設計。"; } catch { start = "這個連結的設計壞了，改用原本的設計。"; }
    history.replaceState(null, "", location.pathname + location.search);
  }
  const past = [], future = [];
  let last = JSON.stringify(design);
  function commit() {
    const now = JSON.stringify(design);
    if (now !== last) { past.push(last); if (past.length > 200) past.shift(); future.length = 0; last = now; }
    refresh();
  }
  function travel(from, to) {
    if (!from.length) return;
    to.push(last); last = from.pop(); design = JSON.parse(last); refresh();
  }

  // ---------- 畫面 ----------
  const canvas = $("view");
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); }
  catch { $("hint").textContent = "這個瀏覽器開不了 3D 畫面，請確認已開啟硬體加速。"; return; }
  const setup = (r) => { r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05; };
  setup(renderer);
  const lit = (r) => {
    const scene = new THREE.Scene(), pm = new THREE.PMREMGenerator(r);
    scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.32;
    const key = new THREE.DirectionalLight("#fff1dc", 1.9), rim = new THREE.DirectionalLight("#6fa8ff", 1.6);
    key.position.set(3, 5, 4); rim.position.set(-4, 2, -5); scene.add(key, rim);
    return scene;
  };
  const scene = lit(renderer), camera = new THREE.PerspectiveCamera(32, 1, 0.01, 500), controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true; controls.enablePan = false; controls.autoRotateSpeed = 1.4;
  scene.background = new THREE.Color("#121935");
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: devicePixelRatio > 1.25 ? 2 : 4 }));
  const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.4, 0.5, 1.6);
  // 光暈本來就是糊的，用一半的解析度算，看起來差不多，省很多
  const bloomSize = bloom.setSize.bind(bloom); bloom.setSize = (w, h) => bloomSize(Math.ceil(w / 2), Math.ceil(h / 2));
  composer.addPass(new RenderPass(scene, camera)); composer.addPass(bloom); composer.addPass(new OutputPass());

  const mats = {
    shell: new THREE.MeshStandardMaterial({ roughness: 0.42, metalness: 0.15 }),
    dark: new THREE.MeshStandardMaterial({ roughness: 0.5, metalness: 0.45 }),
    trim: new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0.8 }),
    stone: new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0 }),
    bronze: new THREE.MeshStandardMaterial({ roughness: 0.38, metalness: 0.75 }),
    crystal: new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0 }),
    glow: new THREE.MeshStandardMaterial({ roughness: 0.6 }),
  };
  for (const [name, m] of Object.entries(mats)) m.name = name;
  const lineMats = Object.fromEntries(F.mats.map((m) => [m, new THREE.LineBasicMaterial({ transparent: true, opacity: 0.55 })]));

  // 符文圖集：4 x 3 格
  const atlas = document.createElement("canvas"); atlas.width = 512; atlas.height = 384;
  { const c = atlas.getContext("2d"); c.strokeStyle = "#fff"; c.lineWidth = 11; c.lineCap = c.lineJoin = "round";
    F.runes.forEach((r, i) => { const x = (i % 4) * 128 + 14, y = Math.floor(i / 4) * 128 + 14; for (const l of r.lines) { c.beginPath(); l.forEach(([a, b], j) => c[j ? "lineTo" : "moveTo"](x + a, y + b)); c.stroke(); } }); }
  const atlasMap = new THREE.CanvasTexture(atlas); atlasMap.colorSpace = THREE.SRGBColorSpace; atlasMap.anisotropy = 8;
  const runeMat = new THREE.MeshBasicMaterial({ map: atlasMap, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  runeMat.name = "rune";

  function paint() {
    for (const m of F.mats) {
      mats[m].color.set(design.colors[m]);
      lineMats[m].color.set(design.colors[m]).lerp(new THREE.Color("#ffffff"), 0.45);
    }
    const p = design.power / 100;
    mats.glow.emissive.set(design.colors.glow); mats.glow.emissiveIntensity = 0.15 + p * 2.6;
    mats.crystal.emissive.set(design.colors.crystal); mats.crystal.emissiveIntensity = 0.05 + p * 0.45; mats.crystal.color.multiplyScalar(0.6);
    runeMat.color.set(design.colors.glow).lerp(new THREE.Color("#ffffff"), 0.25).multiplyScalar(0.5 + p * 1.8);
  }

  const shapes = new Map(); // 每個零件只算一次形狀
  function shape(family, slot, id) {
    const key = `${family}/${slot}/${id}`;
    if (!shapes.has(key)) {
      const kit = F.make(family, slot, id), solid = {}, lines = {};
      for (const m of F.mats) if (kit.tris[m].length) {
        const g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.Float32BufferAttribute(kit.tris[m].flat(2), 3)); g.computeVertexNormals();
        solid[m] = g; if (m !== "glow") lines[m] = new THREE.EdgesGeometry(g, 28);
      }
      shapes.set(key, { solid, lines, cells: kit.runeCells, count: Object.values(kit.tris).reduce((s, t) => s + t.length, 0) });
    }
    return shapes.get(key);
  }
  function runeMesh(cells, glyphs) {
    const pos = [], uv = [], idx = [];
    cells.forEach((q, i) => {
      const g = glyphs[i % glyphs.length], u = (g % 4) / 4, v = 1 - (Math.floor(g / 4) + 1) / 3;
      pos.push(...q.flat()); uv.push(u, v, u + 0.25, v, u + 0.25, v + 1 / 3, u, v + 1 / 3); idx.push(...[0, 1, 2, 0, 2, 3].map((k) => k + i * 4));
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    const mesh = new THREE.Mesh(g, runeMat); mesh.name = "符文"; mesh.userData.own = true; return mesh;
  }
  function model(family, slot, id, plain) {
    const { solid, lines, cells } = shape(family, slot, id), group = new THREE.Group();
    for (const [m, g] of Object.entries(solid)) { const mesh = new THREE.Mesh(g, mats[m]); mesh.name = m; group.add(mesh); }
    if (!plain && design.edges) for (const [m, g] of Object.entries(lines)) group.add(new THREE.LineSegments(g, lineMats[m]));
    if (design.glyphs.length && cells.length) group.add(runeMesh(cells, design.glyphs));
    return group;
  }

  const item = new THREE.Group(); scene.add(item);
  let spinner = null, box = new THREE.Box3(), shownFamily = "";
  function drop(group) { group.traverse((o) => { if (o.userData.own) o.geometry.dispose(); }); group.clear(); }
  function assemble() {
    drop(item); spinner = null;
    const f = design.family, info = F.families[f];
    for (const [slot, id] of Object.entries(design.picks[f])) {
      if (!id) continue;
      const isAura = slot === "aura", part = model(isAura ? "aura" : f, slot, id), holder = new THREE.Group();
      holder.name = `${slotsOf(f)[slot].name}_${shelfOf(f, slot)[id].name}`; holder.userData = { slot, at: isAura ? info.aura.at : info.slots[slot].at };
      if (isAura) { holder.scale.setScalar(info.aura.size); if (info.aura.axis === "y") holder.rotation.z = Math.PI / 2; spinner = part; }
      holder.add(part); item.add(holder);
    }
    spread(0); box.setFromObject(item); spread();
    if (shownFamily !== f) { shownFamily = f; look("corner"); placeMan(); }
  }
  // 拆開：沿著接點的方向往外移
  function spread(f = $("apart").value / 100) {
    const size = box.isEmpty() ? 1 : box.getSize(new THREE.Vector3()).length();
    for (const h of item.children) {
      const at = new THREE.Vector3(...h.userData.at), way = at.lengthSq() ? at.clone().normalize() : at.clone();
      h.position.copy(at).addScaledVector(way, h.userData.slot === "aura" ? 0 : f * size * 0.22);
    }
    wake();
  }

  // 1.8 公尺的人，只用來比大小
  const man = new THREE.Group(); man.visible = false; scene.add(man);
  { const k = new F.Kit(); k.cyl("dark", 0.09, 0.075, 0.84, { axis: "y", y: 0.42, z: 0.1 }).cyl("dark", 0.09, 0.075, 0.84, { axis: "y", y: 0.42, z: -0.1 });
    k.box("dark", 0.24, 0.62, 0.42, { y: 1.14, bevel: 0.07 }).cyl("dark", 0.05, 0.06, 0.62, { axis: "y", y: 1.12, z: 0.27 }).cyl("dark", 0.05, 0.06, 0.62, { axis: "y", y: 1.12, z: -0.27 }).ball("dark", 0.13, { y: 1.67 });
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(k.tris.dark.flat(2), 3)); g.computeVertexNormals();
    man.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: "#8d9cc9", roughness: 1 }))); }
  function placeMan() { man.position.set(box.min.x - 1.1, design.family === "gun" ? -1.3 : box.min.y, 0); wake(); }

  const VIEWS = { corner: [0.75, 0.42, 1], side: [0, 0.02, 1], front: [1, 0.08, 0.001], above: [0.001, 1, 0.12] };
  function look(name = "corner") {
    const all = box.clone(); if (man.visible) all.expandByObject(man);
    const c = all.getCenter(new THREE.Vector3()), dir = (name === "same" ? camera.position.clone().sub(controls.target) : new THREE.Vector3(...VIEWS[name])).normalize();
    // 照這個角度實際看到的寬高決定距離
    camera.position.copy(c).add(dir); camera.lookAt(c); camera.updateMatrixWorld();
    const inv = camera.matrixWorldInverse, tan = Math.tan((camera.fov * Math.PI) / 360); let far = 0.1;
    for (let i = 0; i < 8; i++) {
      const p = new THREE.Vector3(i & 1 ? all.max.x : all.min.x, i & 2 ? all.max.y : all.min.y, i & 4 ? all.max.z : all.min.z).applyMatrix4(inv);
      far = Math.max(far, p.z + 1 + Math.abs(p.x) / (tan * camera.aspect), p.z + 1 + Math.abs(p.y) / (tan * 0.78));
    }
    far *= 1.08;
    controls.target.copy(c).addScaledVector(new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion), -far * tan * 0.1);
    camera.position.copy(controls.target).addScaledVector(dir, far);
    controls.minDistance = far * 0.2; controls.maxDistance = far * 4; camera.near = far * 0.02; camera.far = far * 20; camera.updateProjectionMatrix();
    controls.update(); wake();
  }

  let quality = 1; // 跑不順時自動降低解析度
  function resize(refit = true) {
    const { clientWidth: w, clientHeight: h } = $("stage"); if (!w || !h) return;
    const ratio = Math.min(devicePixelRatio, 1.5) * quality;
    renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); composer.setPixelRatio(ratio); composer.setSize(w, h);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    if (shownFamily && refit) look("same"); // 角度不變，重新對準大小
  }
  // 只在有東西動的時候才重畫，比較省電。環繞物在沒人操作 8 秒後停下來，視窗不在前面時也停
  const calm = matchMedia("(prefers-reduced-motion: reduce)"), REST = 8000;
  let rotate = false, until = 0, queued = false, before = 0, touched = performance.now(), slow = 0;
  function wake(ms = 600) { until = Math.max(until, performance.now() + ms); queue(); }
  function queue() { if (!queued) { queued = true; requestAnimationFrame(frame); } }
  function frame(now) {
    queued = false;
    const busy = now < until, gap = now - before;
    const turning = spinner && !calm.matches && document.hasFocus() && now - touched < REST;
    controls.autoRotate = rotate && document.hasFocus();
    // 高更新率的螢幕不用每一格都畫：操作時最多約 72 格，自動旋轉約 60 格，只有環繞物在轉時約 30 格
    if (gap < (busy ? 12 : controls.autoRotate ? 15 : 30)) { queue(); return; }
    before = now;
    const dt = Math.min(0.05, gap / 1000);
    if (turning) spinner.rotation.x += dt * 0.5;
    if (busy && gap < 250) {
      slow = gap > 30 ? slow + 1 : Math.max(0, slow - 1);
      if (slow > 20 && quality > 0.5) { quality = Math.max(0.5, quality * 0.75); slow = 0; resize(false); }
    }
    controls.update(dt); composer.render();
    if (busy || turning || controls.autoRotate) queue();
  }
  for (const type of ["pointermove", "pointerdown", "keydown", "wheel", "focus"]) addEventListener(type, () => {
    touched = performance.now();
    if (rotate || (spinner && !calm.matches)) queue();
  }, { passive: true });
  controls.addEventListener("change", () => { if (!controls.autoRotate) wake(200); }); // 自己在轉的時候不算操作

  // ---------- 縮圖 ----------
  const small = new THREE.WebGLRenderer({ antialias: true, alpha: true }); setup(small); small.setSize(144, 144, false);
  const smallScene = lit(small), smallCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 200);
  function thumb(family, slot, id) {
    const g = model(family, slot, id, true); smallScene.add(g);
    const b = new THREE.Box3().setFromObject(g), c = b.getCenter(new THREE.Vector3());
    smallCam.position.copy(c).add(new THREE.Vector3(0.6, 0.45, 1).normalize().multiplyScalar(40)); smallCam.lookAt(c); smallCam.updateMatrixWorld();
    let r = 0;
    for (let i = 0; i < 8; i++) { const p = new THREE.Vector3(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).applyMatrix4(smallCam.matrixWorldInverse); r = Math.max(r, Math.abs(p.x), Math.abs(p.y)); }
    // 很細長的（杖身）只看中段，不然縮圖只剩一條線
    const thin = b.getSize(new THREE.Vector3()).toArray().sort((x, y) => x - y)[1]; r = Math.min(r, thin * 2.6);
    r *= 1.04; Object.assign(smallCam, { left: -r, right: r, top: r, bottom: -r }); smallCam.updateProjectionMatrix();
    small.render(smallScene, smallCam); smallScene.remove(g); const url = small.domElement.toDataURL(); drop(g); return url;
  }
  let thumbKey = "", thumbTimer;
  function thumbs() {
    const key = JSON.stringify([design.family, design.colors, design.glyphs, design.power]);
    if (key === thumbKey) return;
    const wait = thumbKey && JSON.parse(thumbKey)[0] === design.family ? 250 : 0;
    clearTimeout(thumbTimer);
    thumbTimer = setTimeout(() => {
      thumbKey = key;
      for (const img of document.querySelectorAll("#slots img")) img.src = thumb(img.dataset.slot === "aura" ? "aura" : design.family, img.dataset.slot, img.dataset.id);
    }, wait);
  }

  // ---------- 面板 ----------
  const make = (tag, props = {}, ...kids) => { const { data, ...rest } = props, e = Object.assign(document.createElement(tag), rest); Object.assign(e.dataset, data ?? {}); e.append(...kids); return e; };
  const button = (text, props = {}) => make("button", { type: "button", ...props }, text);
  const press = (e, on) => e.setAttribute("aria-pressed", String(!!on));
  const glyphSvg = (g) => `<svg class="glyph" viewBox="0 0 100 100" aria-hidden="true">${F.runes[g].lines.map((l) => `<polyline points="${l.map((p) => p.join()).join(" ")}"/>`).join("")}</svg>`;

  for (const f of FAMILIES) $("families").append(button(F.families[f].name, { data: { family: f }, title: F.families[f].kind, onclick: () => { design.family = f; commit(); } }));
  F.runes.forEach((r, g) => { const b = button("", { title: `加上「${r.name}」`, onclick: () => { if (design.glyphs.length < 8) { design.glyphs.push(g); commit(); } } }); b.innerHTML = glyphSvg(g) + r.name; $("glyphs").append(b); });
  for (const [name, c] of Object.entries(THEMES)) $("themes").append(make("button", { type: "button", data: { theme: name }, onclick: () => { design.colors = { ...c }; commit(); } }, name, make("i", {}, ...Object.values(c).map((v) => { const b = make("b"); b.style.background = v; return b; }))));
  for (const m of F.mats) $("colors").append(make("label", {}, MAT_NAMES[m], make("input", { type: "color", data: { mat: m }, oninput: (e) => { design.colors[m] = e.target.value; paint(); wake(); }, onchange: commit })));

  let builtFor = "";
  function buildSlots() {
    if (builtFor === design.family) return;
    builtFor = design.family; $("slots").replaceChildren();
    for (const [slot, s] of Object.entries(slotsOf(design.family))) {
      const shelf = shelfOf(design.family, slot), row = make("div", { className: "shelf" });
      row.setAttribute("role", "group"); row.setAttribute("aria-label", s.name);
      const pick = (id) => () => { design.picks[design.family][slot] = id; commit(); };
      for (const [id, p] of Object.entries(shelf)) {
        const label = `${p.name}（${p.side === "tech" ? "外星科技" : "魔法符文"}）`, b = make("button", { type: "button", className: p.side, title: label, data: { id }, onclick: pick(id) }, make("img", { alt: "", data: { slot, id } }));
        b.setAttribute("aria-label", label); row.append(b);
      }
      if (s.optional) row.append(button("不裝", { data: { id: "" }, onclick: pick("") }));
      const lock = button("", { data: { lock: slot }, onclick: () => { const k = `${design.family}/${slot}`; if (design.locks[k]) delete design.locks[k]; else design.locks[k] = true; commit(); } });
      $("slots").append(make("section", { className: "slot", id: `slot-${slot}` }, make("header", {}, make("h2", {}, s.name, make("span")), lock), row));
    }
  }
  function mix(choose) {
    const f = design.family;
    for (const [slot, s] of Object.entries(slotsOf(f))) if (!design.locks[`${f}/${slot}`]) design.picks[f][slot] = choose(slot, s) ?? design.picks[f][slot];
    commit();
  }
  $("random").onclick = () => mix((slot, s) => (s.optional && Math.random() < (slot === "aura" ? 0.5 : 0.15) ? "" : any(idsOf(design.family, slot))));
  for (const b of document.querySelectorAll("[data-all]")) b.onclick = () => mix((slot) => {
    // 已經是這一邊的就換下一個，連按可以看不同的樣子
    const ids = idsOf(design.family, slot, b.dataset.all), at = ids.indexOf(design.picks[design.family][slot]);
    return slot === "aura" && !design.picks[design.family].aura ? "" : ids[(at + 1) % ids.length];
  });

  function refresh() {
    const f = design.family; buildSlots(); paint(); assemble(); thumbs();
    for (const b of $("families").children) press(b, b.dataset.family === f);
    let tech = 0, rune = 0, tris = 0;
    for (const [slot, id] of Object.entries(design.picks[f])) {
      const row = $(`slot-${slot}`), part = shelfOf(f, slot)[id], lock = row.querySelector("[data-lock]"), locked = !!design.locks[`${f}/${slot}`];
      row.querySelector("h2 span").textContent = part?.name ?? "不裝";
      for (const b of row.querySelectorAll(".shelf button")) press(b, b.dataset.id === id);
      press(lock, locked); lock.textContent = locked ? "已鎖住" : "鎖住"; lock.setAttribute("aria-label", `鎖住${slotsOf(f)[slot].name}`);
      if (part) { part.side === "tech" ? tech++ : rune++; tris += shape(slot === "aura" ? "aura" : f, slot, id).count; }
    }
    const size = box.getSize(new THREE.Vector3()), long = Math.max(size.x, size.y, size.z);
    $("stats").textContent = `外星科技 ${tech}・魔法符文 ${rune}・最長 ${long.toFixed(long < 3 ? 2 : 1)} 公尺・${tris.toLocaleString()} 個三角形`;
    $("spell").innerHTML = design.glyphs.length ? design.glyphs.map(glyphSvg).join("") : "沒有刻符文";
    $("spell").setAttribute("aria-label", design.glyphs.map((g) => F.runes[g].name).join("、"));
    for (const b of $("glyphs").children) b.disabled = design.glyphs.length >= 8;
    $("unspell").disabled = $("clearSpell").disabled = !design.glyphs.length;
    $("power").value = design.power; $("powerValue").textContent = `${design.power}%`;
    for (const b of $("themes").children) press(b, F.mats.every((m) => THEMES[b.dataset.theme][m] === design.colors[m]));
    for (const i of $("colors").querySelectorAll("input")) i.value = design.colors[i.dataset.mat];
    press($("edges"), design.edges);
    if ($("name") !== document.activeElement) $("name").value = design.name;
    $("undo").disabled = !past.length; $("redo").disabled = !future.length;
    try { localStorage.setItem(KEY, last); } catch { /* 無痕模式存不了，不影響使用 */ }
  }

  $("undo").onclick = () => travel(past, future); $("redo").onclick = () => travel(future, past);
  $("unspell").onclick = () => { design.glyphs.pop(); commit(); };
  $("clearSpell").onclick = () => { design.glyphs = []; commit(); };
  $("power").oninput = (e) => { design.power = +e.target.value; $("powerValue").textContent = `${design.power}%`; paint(); wake(); };
  $("power").onchange = commit;
  $("edges").onclick = () => { design.edges = !design.edges; commit(); };
  $("name").onchange = (e) => { design.name = e.target.value.trim(); commit(); };
  $("apart").oninput = () => spread();
  $("man").onclick = () => { man.visible = !man.visible; press($("man"), man.visible); placeMan(); look("corner"); };
  $("spin").onclick = () => { rotate = !rotate; press($("spin"), rotate); wake(); };
  for (const b of document.querySelectorAll("[data-view]")) b.onclick = () => look(b.dataset.view);

  const tabs = [...document.querySelectorAll("[role=tab]")];
  function openTab(t) { for (const x of tabs) { const on = x === t; x.setAttribute("aria-selected", on); x.tabIndex = on ? 0 : -1; $(x.getAttribute("aria-controls")).hidden = !on; } $("panel").scrollTop = 0; }
  tabs.forEach((t, i) => { t.onclick = () => openTab(t); t.onkeydown = (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { const n = tabs[(i + d + tabs.length) % tabs.length]; openTab(n); n.focus(); } }; });

  addEventListener("keydown", (e) => {
    if (!(e.ctrlKey || e.metaKey) || e.target.type === "text") return;
    const k = e.key.toLowerCase();
    if (k === "z" && !e.shiftKey) { e.preventDefault(); travel(past, future); } else if (k === "y" || k === "z") { e.preventDefault(); travel(future, past); }
  });
  canvas.addEventListener("keydown", (e) => {
    const s = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target)), step = 0.15;
    if (e.ctrlKey || e.metaKey) return;
    if (e.key === "ArrowLeft") s.theta -= step; else if (e.key === "ArrowRight") s.theta += step; else if (e.key === "ArrowUp") s.phi -= step; else if (e.key === "ArrowDown") s.phi += step;
    else if (e.key === "+" || e.key === "=") s.radius *= 0.9; else if (e.key === "-") s.radius *= 1.1; else return;
    e.preventDefault(); s.radius = Math.min(controls.maxDistance, Math.max(controls.minDistance, s.radius)); s.makeSafe(); camera.position.setFromSpherical(s).add(controls.target); wake();
  });
  // 點零件（不是拖曳）就跳到它的部位
  let down = null;
  canvas.addEventListener("pointerdown", (e) => { down = [e.clientX, e.clientY]; });
  canvas.addEventListener("pointerup", (e) => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 4) return;
    const r = canvas.getBoundingClientRect(), ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), camera);
    const hit = ray.intersectObject(item, true).find((h) => h.object.isMesh); if (!hit) return;
    let o = hit.object; while (!o.userData.slot) o = o.parent;
    openTab(tabs[0]); const row = $(`slot-${o.userData.slot}`); row.scrollIntoView({ block: "center" }); (row.querySelector("[aria-pressed=true]") ?? row.querySelector("button")).focus({ preventScroll: true });
  });

  // ---------- 檔案 ----------
  const title = () => (design.name || F.families[design.family].name).replace(/[\\/:*?"<>|]/g, "_");
  function give(blob, name) { const a = make("a", { href: URL.createObjectURL(blob), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10000); hint(`已存成「${name}」。`); }
  $("save").onclick = () => give(new Blob([JSON.stringify(design, null, 2)], { type: "application/json" }), `${title()}.forge.json`);
  $("open").onclick = () => $("file").click();
  $("file").onchange = async (e) => {
    const f = e.target.files[0]; e.target.value = ""; if (!f) return;
    try { design = clean(JSON.parse(await f.text())); commit(); hint("已打開設計。"); } catch { hint("這個檔案不是星符工坊的設計，目前的設計沒有變。"); }
  };
  async function glb() {
    const out = new THREE.Group(), f = design.family; out.name = title();
    item.updateMatrixWorld(true);
    for (const h of item.children) {
      const c = new THREE.Group(); c.name = h.name; c.position.set(...h.userData.at); c.rotation.copy(h.rotation); c.scale.copy(h.scale);
      const slot = h.userData.slot; c.add(...model(slot === "aura" ? "aura" : f, slot, design.picks[f][slot], true).children); out.add(c);
    }
    return new Blob([await new GLTFExporter().parseAsync(out, { binary: true })], { type: "model/gltf-binary" });
  }
  $("glb").onclick = async () => { try { give(await glb(), `${title()}.glb`); } catch { hint("匯出失敗，請再試一次。"); } };
  $("picture").onclick = () => { composer.render(); canvas.toBlob((b) => (b ? give(b, `${title()}.png`) : hint("存圖失敗，請再試一次。"))); };
  $("link").onclick = async () => {
    const url = `${location.href.split("#")[0]}#d=${encode(design)}`;
    try { await navigator.clipboard.writeText(url); hint("已複製連結。"); } catch { prompt("複製這個連結：", url); }
  };

  // 草稿網站的場景檢測（check/）用：從別的鏡頭畫一張
  globalThis.checkScene = {
    renderer, scene, camera, skip: [man], only: ["outline", "sides", "palette"], why: "這裡只有一件東西，沒有遠近和路線",
    get part() { return design.name || F.families[design.family].name; },
    draw(from) { const had = man.visible; man.visible = false; renderer.render(scene, from); man.visible = had; wake(); },
    around: () => ({
      group: item, base: box.min.y, floor: box.min.y - 0.01, sides: [["斜看", 0.6, 0.8], ["側面", 0, 1], ["正面", 1, 0], ["背面", -1, 0]],
      eye: (way, { center, radius }) => center.clone().addScaledVector(way, radius * 2.6).setY(center.y + radius * 0.5),
    }),
  };
  dispatchEvent(new Event("checkscene"));

  F.debug = { glb, render: () => composer.render(), get quality() { return quality; }, get turn() { return spinner?.rotation.x; }, look, get design() { return design; }, set(d) { design = clean(d); commit(); }, renderer };
  new ResizeObserver(() => resize()).observe($("stage")); resize(); refresh(); look("corner"); hint(start);
})();
