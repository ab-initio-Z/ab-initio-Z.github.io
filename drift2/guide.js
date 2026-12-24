// 指路：標出「下一步」的東西在哪裡。看得到就標在它上面，看不到就在畫面左邊或右邊放箭頭，往那邊轉就會看到
//   const guide = createGuide(node, message);   node 是 index.html 的 #guide；message 是提示文字，字放大而疊到它時先讓開
//   guide.update(camera, at, name, far);        每一格呼叫。at 是世界座標，far 是離玩家幾公尺；name 是 null 就收起來
import * as THREE from "three";

const seen = new THREE.Vector3(), { clamp } = THREE.MathUtils;

export function createGuide(node, message) {
  const label = node.querySelector("span");
  let shown = "", check = 0;
  return {
    update(camera, at, name, far = 0) {
      node.hidden = !name;
      if (!name) return;
      const text = far ? `${name} ${Math.round(far)} 公尺` : name;
      if (text !== shown) label.textContent = shown = text;
      seen.copy(at).applyMatrix4(camera.matrixWorldInverse);
      const ahead = seen.z < 0, right = seen.x > 0;
      seen.applyMatrix4(camera.projectionMatrix);
      const side = ahead && Math.abs(seen.x) < 0.86 ? "" : right ? "right" : "left";
      if (node.dataset.side !== side) node.dataset.side = side;
      const now = performance.now();
      if (now > check) { // 量位置比較慢，一秒四次就好
        check = now + 250;
        const a = node.getBoundingClientRect(), b = message.getBoundingClientRect();
        node.style.visibility = message.style.opacity === "1" && a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top ? "hidden" : "";
      }
      node.style.left = side ? "" : `${(seen.x + 1) * 50}%`;
      node.style.top = side ? "" : `${(1 - clamp(seen.y, -0.4, 0.5)) * 50}%`; // 不要蓋到上面的引導和下面的按鈕
    },
  };
}
