// 調色工具：功能和操作與 Colorex 相同，排成一欄放在側邊。色彩計算在 color.js。
import * as C from "./color.js";

const STORE = "planet-swatches";
const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  if (tag === "button") n.type = "button";
  return n;
};
const css = (rgb) => `rgb(${rgb.join(" ")})`;
const BACK = [27, 34, 64]; // 半透明顏色墊在這個底色上看

const HTML = `
  <div class="p-field" data-p="field">
    <label for="p-code" data-p="title"></label>
    <div class="p-codeline"><input id="p-code" type="text" spellcheck="false" autocomplete="off" autocapitalize="off" aria-describedby="p-hint"><button type="button" data-p="copy">複製</button></div>
  </div>
  <p id="p-hint" class="note"></p>
  <div class="row"><button type="button" data-p="save">加入我的色票</button><button type="button" data-p="eye" hidden>從螢幕取色</button></div>
  <div class="p-pad" data-p="pad" role="slider" tabindex="0" aria-label="飽和度與明度" aria-roledescription="二維滑桿" aria-valuemin="0" aria-valuemax="100"><i data-p="dot"></i></div>
  <label class="p-line"><span>色相</span><input type="range" data-p="hue" min="0" max="360" step="1"><output data-p="hueOut"></output></label>
  <label class="p-line" data-p="alphaRow"><span>不透明</span><input type="range" data-p="alpha" min="0" max="100" step="1"><output data-p="alphaOut"></output></label>
  <fieldset class="p-seg" data-p="modes"><legend>數值微調</legend>
    <label><input type="radio" name="p-mode" value="HSL" checked><span>HSL</span></label>
    <label><input type="radio" name="p-mode" value="RGB"><span>RGB</span></label>
    <label><input type="radio" name="p-mode" value="OKLCH"><span>OKLCH</span></label></fieldset>
  <div data-p="sliders"></div>
  <p data-p="gamut" class="note"></p>
  <fieldset class="p-seg" data-p="tap"><legend>點下方色塊時</legend>
    <label><input type="radio" name="p-tap" value="use" checked><span>使用這個顏色</span></label>
    <label><input type="radio" name="p-tap" value="copy"><span>複製 HEX</span></label></fieldset>
  <details open><summary>我的色票</summary>
    <p data-p="empty" class="note">還沒有色票。調到喜歡的顏色後按「加入我的色票」，會保存在這個瀏覽器。也可以把 Colorex 匯出的色票整段貼到上面的色碼欄。</p>
    <ul data-p="mine"></ul>
    <div class="row" data-p="export"><select data-p="exportAs" aria-label="匯出格式"><option value="hex">HEX 清單</option><option value="css">CSS 變數</option><option value="json">JSON</option></select><button type="button" data-p="copyMine">複製全部</button></div>
  </details>
  <details open><summary>色階</summary><div data-p="scale" class="p-scale"></div><button type="button" data-p="copyScale">複製 CSS 變數</button></details>
  <details open><summary>配色</summary><p data-p="gray" class="note" hidden>目前顏色接近灰階，轉動色相看不出差異。提高飽和度後再看這裡。</p><div data-p="harm"></div></details>
  <details><summary>色碼與對比</summary><div data-p="codes"></div><h4>與黑白的對比</h4><div data-p="contrast"></div></details>`;

const MODES = {
  HSL: [["色相", 360, 1, 0], ["飽和度", 100, 1, 0], ["亮度", 100, 1, 0]],
  RGB: [["紅", 255, 1, 0], ["綠", 255, 1, 0], ["藍", 255, 1, 0]],
  OKLCH: [["明度", 100, 0.1, 1], ["彩度", 0.37, 0.001, 3], ["色相", 360, 1, 0]],
};

/*
  root    放在哪個元素裡
  input   (hex, alpha) 顏色一變就呼叫
  done    一次調整結束時呼叫，用來記錄復原
  say     顯示提示文字
  回傳 { show(名稱, hex, alpha) }；alpha 是 null 表示這個顏色不能透明
*/
export function createPicker(root, { input, done, say }) {
  root.innerHTML = HTML;
  const ui = Object.fromEntries([...root.querySelectorAll("[data-p]")].map((n) => [n.dataset.p, n]));
  const code = root.querySelector("#p-code"), hintLine = root.querySelector("#p-hint");

  let hsv = [159, 0.36, 0.88], alpha = 1, clear = false;
  let okHue = 170;   // 灰階沒有色相，記住最後一次的值
  let mode = "HSL";
  let fine = [];     // 目前微調模式的未取整數值，避免連續調整時累積誤差
  let mine = [];

  const rgbNow = () => C.hsvToRgb(hsv).map(Math.round);
  const hexNow = () => C.toHex(rgbNow(), clear ? alpha : 1);
  function setRgb(rgb, a = alpha) {
    const next = C.rgbToHsv(rgb);
    if (!next[1]) next[0] = hsv[0];
    if (!next[2]) next[1] = hsv[1];
    hsv = next;
    if (clear) alpha = a;
  }
  // 使用者改了顏色：更新畫面並通知星球
  function change(source) {
    render(source);
    input(C.toHex(rgbNow()), clear ? alpha : null);
  }

  // ---------- 解析輸入 ----------
  const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  function parse(text) {
    const t = text.trim(), hex = C.parseHex(t);
    if (hex) return hex;
    const ok = /^oklch\(\s*([\d.]+)(%?)\s+([\d.]+)(%?)\s+(-?[\d.]+)(?:deg)?\s*(?:\/\s*([\d.]+)(%?)\s*)?\)$/i.exec(t);
    if (ok) {
      const a = ok[6] == null ? 1 : ok[6] / (ok[7] ? 100 : 1);
      const out = { rgb: C.oklchToRgb([ok[1] / (ok[2] ? 100 : 1), ok[3] * (ok[4] ? 0.004 : 1), +ok[5]]), a: C.clamp(a, 0, 1) };
      return out.rgb.every(Number.isFinite) && Number.isFinite(out.a) ? out : null;
    }
    // 其餘 CSS 寫法交給瀏覽器。兩次底色不同卻得到不同結果，表示它看不懂
    ctx.fillStyle = "#000"; ctx.fillStyle = t;
    const one = ctx.fillStyle;
    ctx.fillStyle = "#fff"; ctx.fillStyle = t;
    if (!t || ctx.fillStyle !== one) return null;
    const plain = C.parseHex(one);
    if (plain) return plain;
    ctx.clearRect(0, 0, 1, 1); ctx.fillRect(0, 0, 1, 1);
    const d = ctx.getImageData(0, 0, 1, 1).data;
    return { rgb: [d[0], d[1], d[2]], a: d[3] / 255 };
  }

  async function copy(text, label = text) {
    try { await navigator.clipboard.writeText(text); say(`已複製 ${label}`); }
    catch { say(`瀏覽器擋下複製，請手動選取：${label}`); }
  }

  // ---------- 固定元件 ----------
  const fromMode = (v) => (mode === "RGB" ? v : mode === "HSL" ? C.hslToRgb([v[0], v[1] / 100, v[2] / 100]) : C.oklchToRgb([v[0] / 100, v[1], v[2]]));
  function toMode() {
    const rgb = C.hsvToRgb(hsv);
    if (mode === "RGB") return rgb;
    if (mode === "HSL") { const [, s, l] = C.rgbToHsl(rgb); return [hsv[0], s * 100, l * 100]; }
    const [L, c] = C.rgbToOklch(rgb);
    return [L * 100, c, okHue];
  }
  const rows = [0, 1, 2].map((i) => {
    const line = el("div", "p-line"), name = el("span"), range = el("input"), number = el("input");
    range.type = "range"; number.type = "number"; number.inputMode = "decimal";
    const edit = (value) => {
      fine[i] = C.clamp(value, 0, MODES[mode][i][1]);
      const hue = fine[0];
      setRgb(fromMode(fine));
      if (mode === "HSL") hsv[0] = hue;
      if (mode === "OKLCH") okHue = fine[2];
      change("fine");
    };
    range.oninput = () => edit(+range.value);
    number.oninput = () => { if (number.value !== "" && (number.validity.valid || number.validity.stepMismatch)) edit(+number.value); };
    range.onchange = number.onchange = done;
    number.onblur = () => render("fine");
    line.append(name, range, number);
    ui.sliders.append(line);
    return { name, range, number };
  });
  const codeRows = ["HEX", "RGB", "HSL", "OKLCH"].map((k) => {
    const b = el("button", "p-row"), text = el("code");
    b.append(el("b", "", k), text);
    b.onclick = () => copy(text.textContent);
    ui.codes.append(b);
    return { k, b, text };
  });
  const ratioRows = [["白", [255, 255, 255]], ["黑", [0, 0, 0]]].map(([name, base]) => {
    const r = el("div", "p-ratio"), a = el("span", "", `${name}底文字`), b = el("span", "", `${name}色文字`), info = el("p");
    r.append(a, b, info);
    ui.contrast.append(r);
    return { base, a, b, info };
  });
  const using = () => ui.tap.querySelector(":checked").value === "use";
  function swatch(note = "") {
    const b = el("button", "p-sw"), small = el("small", "", note), text = el("span");
    b.append(small, text);
    b.onclick = () => {
      if (!using()) return copy(b.dataset.hex);
      const p = C.parseHex(b.dataset.hex);
      setRgb(p.rgb, p.a);
      change();
      done();
    };
    b.paint = (rgb, a = 1, extra = "") => {
      const hex = C.toHex(rgb, a);
      b.dataset.hex = text.textContent = hex;
      b.style.setProperty("--c", hex);
      b.style.setProperty("--on", C.inkOn(C.over(rgb, a, BACK)));
      small.textContent = note + (extra && " ●");
      b.setAttribute("aria-label", `${using() ? "使用" : "複製"} ${hex}${note && `，${note}`}${extra}`);
    };
    return b;
  }
  const scaleSw = C.STEPS.map((s) => { const b = swatch(String(s)); ui.scale.append(b); return b; });
  const harmSw = C.HARMONIES.map(([name, turns]) => {
    const box = el("div", "p-harmony"), list = turns.map(() => swatch());
    box.append(...list);
    ui.harm.append(el("p", "note", name), box);
    return { turns, list };
  });

  // ---------- 畫面更新 ----------
  function render(source) {
    const rgb = rgbNow(), a = clear ? alpha : 1, hex = hexNow(), f = C.formats(rgb, a);
    const [, chroma, h] = C.rgbToOklch(rgb);
    if (chroma > 0.004 && !(source === "fine" && mode === "OKLCH")) okHue = h;
    const on = C.inkOn(C.over(rgb, a, BACK));
    ui.field.style.setProperty("--c", hex);
    ui.field.style.setProperty("--on", on);
    ui.field.style.setProperty("--onback", on === "#000" ? "#fff" : "#000");
    if (source !== "code") { code.value = hex; hint(); }

    const s = Math.round(hsv[1] * 100), v = Math.round(hsv[2] * 100);
    ui.pad.style.setProperty("--h", css(C.hsvToRgb([hsv[0], 1, 1]).map(Math.round)));
    ui.dot.style.cssText = `left:${hsv[1] * 100}%;top:${100 - hsv[2] * 100}%;background:${css(rgb)}`;
    ui.pad.setAttribute("aria-valuenow", s);
    ui.pad.setAttribute("aria-valuetext", `飽和度 ${s}%，明度 ${v}%`);
    ui.hue.value = hsv[0];
    ui.hueOut.value = `${Math.round(hsv[0])}°`;
    ui.alphaRow.hidden = !clear;
    ui.alpha.value = Math.round(alpha * 100);
    ui.alphaOut.value = `${Math.round(alpha * 100)}%`;
    ui.alpha.style.setProperty("--track", `linear-gradient(90deg,transparent,${css(rgb)}),var(--checker)`);

    if (source !== "fine") fine = toMode();
    rows.forEach((r, i) => {
      const [name, max, step, digits] = MODES[mode][i];
      r.name.textContent = name;
      for (const n of [r.range, r.number]) { n.min = 0; n.max = max; n.step = step; n.setAttribute("aria-label", `${mode} ${name}`); }
      r.range.value = fine[i];
      if (document.activeElement !== r.number || source !== "fine") r.number.value = +fine[i].toFixed(digits);
      const stops = Array.from({ length: 19 }, (_, k) => { const at = [...fine]; at[i] = max * k / 18; return css(fromMode(at).map(Math.round)); });
      r.range.style.setProperty("--track", `linear-gradient(90deg,${stops})`);
    });
    const fit = mode === "OKLCH" ? C.fitChroma([fine[0] / 100, fine[1], fine[2]])[1] : 0;
    ui.gamut.textContent = mode === "OKLCH" && fine[1] - fit > 0.001 ? `螢幕色域（sRGB）放不下，彩度實際用 ${fit.toFixed(3)}` : "";
    ui.gamut.hidden = mode !== "OKLCH";

    for (const r of codeRows) { r.text.textContent = f[r.k]; r.b.setAttribute("aria-label", `複製 ${r.k}：${f[r.k]}`); }
    for (const r of ratioRows) {
      const c = C.over(rgb, a, r.base), k = C.contrast(c, r.base);
      r.a.style.background = r.b.style.color = css(r.base);
      r.a.style.color = r.b.style.background = css(c);
      r.info.textContent = `${(Math.floor(k * 100) / 100).toFixed(2)}∶1　${k >= 4.5 ? "一般文字可用" : k >= 3 ? "只適合大字" : "不適合文字"}`;
    }
    C.scale(rgb).forEach((x, i) => scaleSw[i].paint(x.rgb, 1, x.base ? "，目前顏色" : ""));
    harmSw.forEach(({ turns, list }) => C.harmony(rgb, turns).forEach((c, i) => list[i].paint(c)));
    ui.gray.hidden = chroma > 0.02;
  }

  function renderMine() {
    ui.empty.hidden = mine.length > 0;
    ui.export.hidden = !mine.length;
    ui.mine.replaceChildren(...mine.map((hex, i) => {
      const li = el("li"), b = swatch(), x = el("button", "p-del", "×"), p = C.parseHex(hex);
      b.paint(p.rgb, p.a);
      x.setAttribute("aria-label", `移除 ${hex}`);
      x.onclick = () => {
        mine.splice(i, 1);
        saveMine();
        (ui.mine.querySelectorAll(".p-del")[Math.min(i, mine.length - 1)] || ui.save).focus();
        say(`已移除 ${hex}`);
      };
      li.append(b, x);
      return li;
    }));
  }
  function saveMine() {
    renderMine();
    try { localStorage.setItem(STORE, JSON.stringify(mine)); return true; } catch { return false; }
  }
  function add(list) {
    const fresh = [...new Set(list)].filter((h) => !mine.includes(h));
    if (!fresh.length) return say("已經在我的色票裡");
    mine.push(...fresh);
    const kept = saveMine(), what = fresh.length > 1 ? `${fresh.length} 個色票` : fresh[0];
    say(kept ? `已加入 ${what}` : `已加入 ${what}，但瀏覽器不允許保存，關閉頁面後會消失`);
  }

  // ---------- 操作 ----------
  function hint(bad) {
    hintLine.classList.toggle("bad", !!bad);
    code.setAttribute("aria-invalid", !!bad);
    hintLine.textContent = bad ? "讀不懂這個顏色，試試 #8FE0C4 或 rgb(143 224 196)" : "可貼上 HEX、RGB、HSL、OKLCH 或 CSS 色名";
  }
  code.oninput = () => {
    const p = parse(code.value);
    if (p) { setRgb(p.rgb, p.a); hint(); change("code"); }
  };
  code.onchange = () => { if (parse(code.value)) { render(); done(); } else hint(true); };
  code.onkeydown = (e) => { if (e.key === "Enter") code.onchange(); if (e.key === "Escape") render(); };
  code.onfocus = () => code.select();
  code.onpaste = (e) => { // 一次貼上很多色碼：全部加進我的色票
    const found = e.clipboardData.getData("text").match(/#(?:[\da-f]{8}|[\da-f]{6})\b/gi);
    if (!found || found.length < 2) return;
    e.preventDefault();
    add(found.map((h) => h.toUpperCase()));
  };
  ui.copy.onclick = () => copy(hexNow());
  ui.save.onclick = () => add([hexNow()]);

  const drag = (e) => {
    const r = ui.pad.getBoundingClientRect();
    hsv[1] = C.clamp((e.clientX - r.left) / r.width, 0, 1);
    hsv[2] = 1 - C.clamp((e.clientY - r.top) / r.height, 0, 1);
    change();
  };
  ui.pad.onpointerdown = (e) => { if (e.button) return; e.preventDefault(); ui.pad.focus({ preventScroll: true }); ui.pad.setPointerCapture(e.pointerId); drag(e); };
  ui.pad.onpointermove = (e) => { if (ui.pad.hasPointerCapture(e.pointerId)) drag(e); };
  ui.pad.onlostpointercapture = done;
  ui.pad.onkeydown = (e) => {
    const d = { ArrowLeft: [1, -1], ArrowRight: [1, 1], ArrowUp: [2, 1], ArrowDown: [2, -1] }[e.key];
    if (!d) return;
    e.preventDefault();
    hsv[d[0]] = C.clamp(hsv[d[0]] + d[1] * (e.shiftKey ? 0.1 : 0.01), 0, 1);
    change();
  };
  ui.pad.onkeyup = (e) => { if (e.key.startsWith("Arrow")) done(); };
  ui.hue.style.setProperty("--track", "linear-gradient(90deg,red,#ff0,#0f0,#0ff,#00f,#f0f,red)");
  ui.hue.oninput = () => { hsv[0] = +ui.hue.value; change(); };
  ui.alpha.oninput = () => { alpha = ui.alpha.value / 100; change(); };
  ui.hue.onchange = ui.alpha.onchange = done;
  ui.modes.onchange = (e) => { mode = e.target.value; render(); };
  ui.tap.onchange = () => { render(); renderMine(); };
  const vars = (list) => `:root {\n${list.map(([k, v]) => `  --color-${k}: ${v};`).join("\n")}\n}`;
  ui.copyMine.onclick = () => {
    const as = ui.exportAs.value;
    copy(as === "css" ? vars(mine.map((h, i) => [i + 1, h])) : as === "json" ? JSON.stringify(mine, null, 2) : mine.join("\n"), `${mine.length} 個色票`);
  };
  ui.copyScale.onclick = () => copy(vars(scaleSw.map((b, i) => [C.STEPS[i], b.dataset.hex])), "11 階 CSS 變數");
  if ("EyeDropper" in window) {
    ui.eye.hidden = false;
    ui.eye.onclick = async () => {
      let hex;
      try { hex = (await new EyeDropper().open()).sRGBHex; } catch { return; } // 按 Esc 取消
      const p = parse(hex);
      if (p) { setRgb(p.rgb); change(); done(); }
    };
  }

  try {
    const saved = JSON.parse(localStorage.getItem(STORE));
    if (Array.isArray(saved)) mine = saved.filter((h) => typeof h === "string" && C.parseHex(h));
  } catch { /* 內容損壞時從空白開始 */ }
  renderMine();

  return {
    show(name, hex, a) {
      ui.title.textContent = `${name}的顏色`;
      clear = a !== null;
      if (clear) alpha = a;
      if (C.toHex(rgbNow()) !== hex.toUpperCase()) setRgb(C.parseHex(hex).rgb); // 一樣就不動，灰階才不會忘記色相
      render();
    },
  };
}
