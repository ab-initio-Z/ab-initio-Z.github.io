// 聲音：背景音樂和音效都用 Web Audio 當場合成，不需要音檔
//   const sound = createSound();
//   sound.start();                    第一次點擊時呼叫，瀏覽器才准出聲。重複呼叫沒關係
//   sound.play("hook");               名稱見 EFFECTS，沒有的名稱會略過
//   sound.mood({ danger, dark, rain, kun }); 每一格都可以呼叫，0 到 1。danger 是氧氣快用完，dark 是極暗區域，rain 是光雨有多大，kun 是鯤離得多近
//   sound.muted = true;
const MUSIC = 0.34, EFFECT = 0.5;
const BAR = 9.6; // 一個和弦幾秒

const hz = (note) => 440 * 2 ** ((note - 69) / 12); // MIDI 音高
// 慢慢換的四個和弦，音都在 D 大調五聲附近，和旋律怎麼疊都不會刺耳
const CHORDS = [[38, 57, 62, 66, 69], [35, 54, 62, 66, 69], [31, 55, 59, 62, 69], [33, 57, 59, 64, 71]];
const TUNE = [74, 76, 78, 81, 83, 86, 88];

export function createSound() {
  let ctx = null, master, music, effects, echo, tone, low, lowGain, rainGain, kunGain, muted = false, timer = null, next = 0, bar = 0;
  const now = { danger: 0, dark: 0, rain: 0, kun: 0 };

  // 一段會自己衰減的回聲，讓聲音像在很大的地方
  function space(seconds) {
    const n = Math.floor(ctx.sampleRate * seconds), buffer = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const data = buffer.getChannelData(c);
      for (let i = 0, soft = 0; i < n; i++) data[i] = (soft += (Math.random() * 2 - 1 - soft) * 0.35) * (1 - i / n) ** 2.6;
    }
    const node = ctx.createConvolver();
    node.buffer = buffer;
    return node;
  }
  const gain = (value, to) => { const g = ctx.createGain(); g.gain.value = value; g.connect(to); return g; };

  // 一個音：attack 秒升起，總長 long 秒
  function note(pitch, at, long, loud, { type = "sine", attack = 0.01, to = effects, slide = 0, detune = 0 } = {}) {
    const o = ctx.createOscillator(), g = gain(0, to);
    o.type = type;
    o.detune.value = detune;
    o.frequency.setValueAtTime(hz(pitch), at);
    if (slide) o.frequency.exponentialRampToValueAtTime(hz(pitch + slide), at + long);
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(loud, at + attack);
    g.gain.setTargetAtTime(0, at + attack, Math.max((long - attack) / 4, 0.01));
    o.connect(g);
    o.start(at);
    o.stop(at + long + 0.3);
  }
  let hiss = null;
  function noise(at, long, loud, from, to, q = 1) { // 一陣風聲，頻率從 from 滑到 to
    if (!hiss) {
      hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = hiss.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = gain(0, effects);
    s.buffer = hiss;
    s.loop = true;
    f.type = "bandpass";
    f.Q.value = q;
    f.frequency.setValueAtTime(from, at);
    f.frequency.exponentialRampToValueAtTime(to, at + long);
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(loud, at + Math.min(0.03, long / 4));
    g.gain.linearRampToValueAtTime(0, at + long);
    s.connect(f).connect(g);
    s.start(at);
    s.stop(at + long + 0.05);
  }
  const bell = (pitch, at, loud = 0.2, long = 1.6, to = effects) => {
    note(pitch, at, long, loud, { to });
    note(pitch + 12, at, long * 0.6, loud * 0.35, { to });
    note(pitch + 19.02, at, long * 0.3, loud * 0.16, { to });
  };

  const EFFECTS = {
    hook(t) { noise(t, 0.34, 0.5, 900, 3200, 1.4); note(50, t, 0.12, 0.35, { type: "triangle", slide: -10 }); }, // 射出去
    got(t) { note(62, t, 0.12, 0.3, { type: "triangle" }); bell(74, t + 0.06, 0.16, 0.7); },                       // 收到東西
    amber(t) { [78, 81, 86].forEach((p, i) => bell(p, t + i * 0.09, 0.2, 1.8)); },                                 // 採琥珀
    open(t) { noise(t, 0.55, 0.22, 240, 620, 6); note(38, t, 0.3, 0.4, { type: "triangle", slide: 3 }); bell(69, t + 0.45, 0.12); bell(76, t + 0.55, 0.12); }, // 開箱
    trade(t) { note(57, t, 1.1, 0.12, { attack: 0.5, slide: 12 }); [74, 78, 83, 86].forEach((p, i) => bell(p, t + 0.5 + i * 0.07, 0.16, 1.5)); },            // 煉金台
    build(t) { for (const d of [0, 0.13]) { note(43, t + d, 0.14, 0.5, { type: "triangle", slide: -7 }); noise(t + d, 0.07, 0.4, 700, 300, 1); } },          // 鋪地基
    wall(t) { for (const [d, p] of [[0, 45], [0.16, 47], [0.3, 50]]) { note(p, t + d, 0.12, 0.42, { type: "triangle", slide: -6 }); noise(t + d, 0.05, 0.34, 1500, 600, 1.2); } }, // 蓋牆和屋頂：敲三下木頭
    door(t) { noise(t, 0.42, 0.13, 320, 760, 9); note(43, t + 0.4, 0.12, 0.3, { type: "triangle", slide: -5 }); noise(t + 0.4, 0.05, 0.22, 900, 400, 1.2); }, // 開門和關門：一聲吱呀，再碰一下
    undo(t) { for (const [d, p] of [[0, 52], [0.12, 47]]) { note(p, t + d, 0.12, 0.34, { type: "triangle", slide: -8 }); noise(t + d, 0.1, 0.24, 900, 260, 1); } bell(69, t + 0.26, 0.09, 0.7); }, // 拆掉，材料收回來
    plant(t) { [50, 57, 62, 66, 69, 74, 81].forEach((p, i) => bell(p, t + i * 0.13, 0.17, 2.6)); noise(t + 0.2, 1.8, 0.16, 300, 2400, 0.7); },              // 種樹，光擴散出去
    harvest(t) { noise(t, 0.12, 0.25, 1800, 900, 1.2); [66, 71, 74, 78].forEach((p, i) => bell(p, t + 0.05 + i * 0.07, 0.17, 1.2)); }, // 收成
    catch(t) { noise(t, 0.3, 0.16, 2600, 700, 1.6); [81, 78, 74, 69].forEach((p, i) => bell(p, t + 0.05 + i * 0.06, 0.15, 1.4)); }, // 動物包進琥珀，音往下收
    melt(t) { note(50, t, 1.4, 0.12, { type: "triangle", attack: 0.4, slide: 7 }); [69, 74, 78, 81].forEach((p, i) => bell(p, t + 0.25 + i * 0.22, 0.14, 1.8)); }, // 琥珀化開，音慢慢往上
    pet(t) { for (const [d, p] of [[0, 76], [0.13, 81], [0.3, 79]]) note(p, t + d, 0.16, 0.16, { type: "triangle", attack: 0.02, slide: 3 }); bell(86, t + 0.42, 0.08, 0.9); }, // 摸動物，牠開心地叫
    cast(t) { noise(t, 0.38, 0.2, 500, 2600, 1.6); for (let i = 0; i < 6; i++) noise(t + 0.12 + i * 0.055, 0.02, 0.12, 3000, 2400, 3); bell(81, t + 0.62, 0.11, 1.1); }, // 拋竿：揮出去、線放出去、浮標停住
    bite(t) { for (const d of [0, 0.17]) { note(64, t + d, 0.16, 0.32, { type: "triangle", slide: -9 }); bell(88, t + d, 0.16, 0.6); } }, // 咬餌：往下扯兩下，要一聽就知道
    reel(t) { for (let i = 0; i < 9; i++) noise(t + i * 0.05, 0.022, 0.16, 2200 + i * 120, 1800, 3); note(50, t, 0.5, 0.14, { type: "triangle", attack: 0.08, slide: 12 }); bell(76, t + 0.5, 0.13, 0.9); }, // 收竿：捲線的喀喀聲，越來越高
    kunCall(t) { // 鯤的長鳴：先往上揚，再慢慢沉下去。高的那幾個音讓筆電的小喇叭也聽得到
      for (const [p, loud, detune] of [[38, 0.26, 0], [50, 0.2, 4], [57, 0.1, -5], [62, 0.07, 3], [69, 0.025, -4]]) {
        note(p - 3, t, 1.9, loud * 0.8, { attack: 1.1, slide: 4, detune });
        note(p + 1, t + 1.5, 4.2, loud, { attack: 0.7, slide: -6, detune });
      }
      noise(t + 0.4, 4.6, 0.05, 420, 130, 2);
    },
    finale(t) { // 結尾：和 finale.js 的時間對齊。十顆符文各一個音，光環連起來是長和弦，光推開時最亮
      [57, 62, 64, 66, 69, 74, 76, 78, 81, 86].forEach((p, i) => bell(p, t + 1.6 + i * 0.34, 0.13, 3));
      [38, 50, 57, 62, 66].forEach((p) => note(p, t + 6.4, 6.4, 0.1, { type: "triangle", attack: 2.2 }));
      noise(t + 6.4, 2.4, 0.08, 200, 1200, 0.8);
      [62, 69, 74, 78, 81, 86, 90].forEach((p, i) => bell(p, t + 8.76 + i * 0.05, 0.13, 3.6));
      noise(t + 8.76, 3, 0.2, 2600, 260, 0.6);
    },
  };

  function playBar(at) {
    const chord = CHORDS[bar++ % CHORDS.length];
    chord.forEach((p, i) => {
      const loud = i ? 0.055 : 0.13;
      note(p, at, BAR * 1.35, loud, { type: i ? "triangle" : "sine", attack: BAR * 0.38, to: tone, detune: -5 });
      if (i) note(p, at, BAR * 1.35, loud * 0.8, { type: "triangle", attack: BAR * 0.45, to: tone, detune: 6 });
    });
    // 稀疏的旋律。危險或很暗的時候更少
    const many = Math.round((2 + Math.random() * 3) * (1 - 0.8 * Math.max(now.danger, now.dark * 0.7)));
    let step = Math.floor(Math.random() * TUNE.length);
    for (let i = 0; i < many; i++) {
      step = Math.min(TUNE.length - 1, Math.max(0, step + Math.floor(Math.random() * 5) - 2));
      bell(TUNE[step], at + 1.2 + i * (BAR - 2) / many + Math.random() * 0.5, 0.07, 3.2, tone);
    }
  }
  let beat = 0, drop = 0;
  function schedule() { // 提早一點排好後面的音，畫面卡住時音樂也不會斷
    if (ctx.state !== "running") return;
    if (next < ctx.currentTime) next = ctx.currentTime + 0.1; // 分頁停過一陣子
    while (next < ctx.currentTime + 1.5) { playBar(next); next += BAR; }
    if (now.rain > 0.05) for (drop = Math.max(drop, ctx.currentTime + 0.05); drop < ctx.currentTime + 0.6; drop += (0.12 + Math.random() * 0.5) / now.rain) { // 光點落地的細響，和旋律同一組音
      bell(TUNE[Math.floor(Math.random() * TUNE.length)] + 12, drop, 0.012 + 0.018 * Math.random(), 1.1, music);
    }
    if (now.danger > 0.35) { // 心跳，越危險越快
      const every = 1.25 - now.danger * 0.6;
      beat = Math.max(beat, ctx.currentTime + 0.05);
      for (; beat < ctx.currentTime + 0.6; beat += every) for (const [d, k] of [[0, 1], [0.2, 0.65]]) note(33, beat + d, 0.2, 0.75 * k * (now.danger - 0.2), { slide: -8 });
    }
  }
  const quiet = () => { if (ctx) (document.hidden ? ctx.suspend() : ctx.resume()).catch(() => {}); };

  return {
    names: Object.keys(EFFECTS),
    get muted() { return muted; },
    set muted(on) {
      muted = !!on;
      if (ctx) master.gain.setTargetAtTime(muted ? 0 : 1, ctx.currentTime, 0.05);
    },
    start() {
      if (ctx) return ctx.resume().catch(() => {});
      const Context = globalThis.AudioContext ?? globalThis.webkitAudioContext;
      if (!Context) return; // 沒有聲音也能玩
      ctx = new Context();
      const limit = ctx.createDynamicsCompressor();
      limit.connect(ctx.destination);
      master = gain(muted ? 0 : 1, limit);
      echo = space(4.5);
      echo.connect(gain(0.9, master));
      music = gain(MUSIC, master);
      music.connect(echo);
      effects = gain(EFFECT, master);
      effects.connect(gain(0.35, echo));
      tone = ctx.createBiquadFilter(); // 危險時把音樂悶住
      tone.type = "lowpass";
      tone.frequency.value = 2600;
      tone.connect(music);
      low = ctx.createOscillator(); // 黑霧靠近時的低鳴
      low.type = "sawtooth";
      low.frequency.value = hz(26);
      const dull = ctx.createBiquadFilter();
      dull.type = "lowpass";
      dull.frequency.value = 130;
      lowGain = gain(0, master);
      low.connect(dull).connect(lowGain);
      low.start();
      rainGain = gain(0, master); // 光雨：很輕的沙沙聲，亮的細響在 schedule 裡
      rainGain.connect(gain(0.5, echo));
      const soft = ctx.createBiquadFilter(), fall = ctx.createBufferSource(), long = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate), data = long.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      Object.assign(fall, { buffer: long, loop: true });
      soft.type = "bandpass";
      soft.frequency.value = 3200;
      soft.Q.value = 0.5;
      fall.connect(soft).connect(rainGain);
      fall.start();
      kunGain = gain(0, master); // 鯤經過時的低頻：兩個很近的低音，疊出慢慢的起伏
      kunGain.connect(gain(0.3, echo));
      for (const [p, detune, loud] of [[26, 0, 1], [26, 9, 1], [38, -4, 0.45], [45, 5, 0.16]]) {
        const o = ctx.createOscillator();
        o.frequency.value = hz(p);
        o.detune.value = detune;
        o.connect(gain(loud, kunGain));
        o.start();
      }
      next = ctx.currentTime + 0.2;
      timer = setInterval(schedule, 250);
      document.addEventListener("visibilitychange", quiet);
      ctx.resume().then(schedule, () => {});
    },
    play(name) {
      if (ctx?.state === "running" && !muted && Object.hasOwn(EFFECTS, name)) EFFECTS[name](ctx.currentTime + 0.01);
    },
    mood({ danger = 0, dark = 0, rain = 0, kun = 0 }) {
      if (!ctx || (Math.abs(danger - now.danger) < 0.01 && Math.abs(dark - now.dark) < 0.01 && Math.abs(rain - now.rain) < 0.01 && Math.abs(kun - now.kun) < 0.01)) return; // 沒變就不用一直設定
      Object.assign(now, { danger, dark, rain, kun });
      const t = ctx.currentTime;
      tone.frequency.setTargetAtTime(2600 * (1 - 0.6 * dark) * (1 - 0.78 * danger), t, 0.6);
      lowGain.gain.setTargetAtTime(0.32 * danger ** 1.5 + 0.05 * dark, t, 0.8);
      rainGain.gain.setTargetAtTime(0.022 * rain, t, 1);
      music.gain.setTargetAtTime(MUSIC * (1 - 0.3 * rain) * (1 - 0.35 * kun), t, 1.5); // 下雨和鯤靠近時音樂輕一點
      kunGain.gain.setTargetAtTime(0.13 * kun ** 1.4, t, 1.2);
    },
    stop() {
      if (!ctx) return;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", quiet);
      ctx.close();
      ctx = null;
      hiss = null;
    },
  };
}
