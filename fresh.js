// 網頁本身也會被瀏覽器記住最多 10 分鐘。開啟時向網站確認一次，有新版就重新載入。
(async () => {
  const pattern = /fresh\.js\?v=(\w+)/;
  const mine = document.currentScript.src.match(pattern)?.[1];
  try {
    const page = await fetch(location.href, { cache: "no-cache", signal: AbortSignal.timeout(5000) });
    const latest = page.ok && (await page.text()).match(pattern)?.[1];
    if (!mine || !latest || latest === mine) return;
    if (sessionStorage.getItem("reloadedFor") === latest) return; // 同一版只重新載入一次，避免一直循環
    sessionStorage.setItem("reloadedFor", latest);
    location.reload();
  } catch {
    // 沒有網路或不能存資料時，照常使用目前的版本
  }
})();
