// 參考圖：放圖、吸顏色。圖只留在這個瀏覽器（IndexedDB），不會上傳
const store = (mode, work) => new Promise((yes, no) => {
  const ask = indexedDB.open("style-editor", 1);
  ask.onupgradeneeded = () => ask.result.createObjectStore("photo");
  ask.onerror = () => no(ask.error);
  ask.onsuccess = () => {
    const db = ask.result, job = work(db.transaction("photo", mode).objectStore("photo"));
    job.onsuccess = () => { yes(job.result); db.close(); };
    job.onerror = () => { no(job.error); db.close(); };
  };
});

const MOST = 2000; // 太大的圖縮到這個邊長
/*
  canvas  畫在哪裡
  pick    吸到顏色時呼叫 ([r, g, b])，0 到 255
  回傳 { put(檔案), drop(), restore(), draw() }
*/
export function createPhoto(canvas, pick) {
  const paint = canvas.getContext("2d"), full = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  let has = false, cross = null; // 準星在圖上的位置，0 到 1

  const place = () => { // 圖在畫布上的範圍
    const { width: W, height: H } = canvas, { width: w, height: h } = full.canvas, k = Math.min(W / w, H / h);
    return { x: (W - w * k) / 2, y: (H - h * k) / 2, w: w * k, h: h * k };
  };
  function draw() {
    const ratio = Math.min(devicePixelRatio, 2);
    canvas.width = Math.max(1, Math.round(canvas.clientWidth * ratio));
    canvas.height = Math.max(1, Math.round(canvas.clientHeight * ratio));
    if (!has) return;
    const { x, y, w, h } = place();
    paint.imageSmoothingQuality = "high";
    paint.drawImage(full.canvas, x, y, w, h);
    if (!cross) return;
    for (const [color, wide] of [["#000", 5], ["#fff", 2]]) {
      paint.beginPath();
      paint.arc(x + cross.x * w, y + cross.y * h, 10 * ratio, 0, 7);
      paint.strokeStyle = color;
      paint.lineWidth = wide * ratio;
      paint.stroke();
    }
  }
  function take() { // 取一小塊的平均，照片的雜點才不會影響
    const { width: w, height: h } = full.canvas, r = Math.max(2, Math.round(Math.min(w, h) * 0.006)), x = Math.round(cross.x * (w - 1)), y = Math.round(cross.y * (h - 1));
    const x0 = Math.max(0, x - r), y0 = Math.max(0, y - r), { data } = full.getImageData(x0, y0, Math.min(w, x + r + 1) - x0, Math.min(h, y + r + 1) - y0), sum = [0, 0, 0];
    for (let i = 0; i < data.length; i += 4) for (let c = 0; c < 3; c++) sum[c] += data[i + c];
    pick(sum.map((v) => Math.round(v / (data.length / 4))));
  }
  const show = (image) => {
    const k = Math.min(1, MOST / Math.max(image.width, image.height));
    full.canvas.width = Math.max(1, Math.round(image.width * k));
    full.canvas.height = Math.max(1, Math.round(image.height * k));
    full.fillStyle = "#808080"; // 透明的地方墊中灰
    full.fillRect(0, 0, full.canvas.width, full.canvas.height);
    full.drawImage(image, 0, 0, full.canvas.width, full.canvas.height);
    has = true;
    cross = null;
  };

  canvas.addEventListener("pointerdown", (e) => {
    if (!has) return;
    const { x, y, w, h } = place(), box = canvas.getBoundingClientRect(), k = canvas.width / box.width;
    const u = ((e.clientX - box.left) * k - x) / w, v = ((e.clientY - box.top) * k - y) / h;
    if (u < 0 || u > 1 || v < 0 || v > 1) return;
    cross = { x: u, y: v };
    draw();
    take();
  });
  canvas.addEventListener("keydown", (e) => {
    const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!has || (!way && e.key !== "Enter" && e.key !== " ")) return;
    e.preventDefault();
    cross ??= { x: 0.5, y: 0.5 };
    if (way) {
      const step = e.shiftKey ? 0.05 : 0.01;
      cross.x = Math.min(1, Math.max(0, cross.x + way[0] * step));
      cross.y = Math.min(1, Math.max(0, cross.y + way[1] * step));
      draw();
    } else { draw(); take(); }
  });
  new ResizeObserver(draw).observe(canvas);

  return {
    draw,
    get has() { return has; },
    async put(file, keep = true) {
      show(await createImageBitmap(file)); // 不是圖片會丟出錯誤，原本的圖不變
      if (keep) store("readwrite", (s) => s.put(file, "photo")).catch(() => {}); // 記不了就算了，這次照樣能用
    },
    drop() {
      has = false;
      store("readwrite", (s) => s.delete("photo")).catch(() => {});
    },
    async restore() {
      const file = await store("readonly", (s) => s.get("photo")).catch(() => null);
      if (file) await this.put(file, false);
      return !!file;
    },
  };
}
