const CELLS = 20; // 每邊幾格
const STEP_MS = 120; // 每走一格的毫秒數，越小越快

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const scoreText = document.getElementById("score");
const messageText = document.getElementById("message");
const size = canvas.width / CELLS;

const UP = { x: 0, y: -1 };
const DOWN = { x: 0, y: 1 };
const LEFT = { x: -1, y: 0 };
const RIGHT = { x: 1, y: 0 };
const KEYS = {
  ArrowUp: UP, KeyW: UP,
  ArrowDown: DOWN, KeyS: DOWN,
  ArrowLeft: LEFT, KeyA: LEFT,
  ArrowRight: RIGHT, KeyD: RIGHT,
};

let snake, direction, turns, food, state; // state：ready、playing、over

function reset() {
  snake = [{ x: 10, y: 10 }, { x: 9, y: 10 }, { x: 8, y: 10 }]; // 第一節是頭
  direction = RIGHT;
  turns = [];
  food = randomFood();
  state = "ready";
  scoreText.textContent = 0;
  messageText.textContent = "按方向鍵、WASD，或在畫面上滑動開始";
}

const onSnake = (cell) => snake.some((s) => s.x === cell.x && s.y === cell.y);

function randomFood() {
  const empty = [];
  for (let x = 0; x < CELLS; x++) {
    for (let y = 0; y < CELLS; y++) {
      if (!onSnake({ x, y })) empty.push({ x, y });
    }
  }
  return empty[Math.floor(Math.random() * empty.length)]; // 沒有空格時是 undefined
}

function turn(next) {
  if (state === "over") return;
  const last = turns.length ? turns[turns.length - 1] : direction;
  const reversed = next.x === -last.x && next.y === -last.y;
  if (reversed) return; // 不能直接掉頭
  if (next !== last && turns.length < 2) turns.push(next); // 記住快速連按的兩次轉彎
  if (state === "ready") {
    state = "playing";
    messageText.textContent = "";
  }
}

function end(text) {
  state = "over";
  messageText.textContent = `${text}按空白鍵或點畫面重來`;
}

function step() {
  if (state !== "playing") return;
  direction = turns.shift() || direction;
  const head = { x: snake[0].x + direction.x, y: snake[0].y + direction.y };
  const eating = head.x === food.x && head.y === food.y;
  if (!eating) snake.pop(); // 先移走尾巴，才能走進尾巴剛離開的格子

  const outside = head.x < 0 || head.y < 0 || head.x >= CELLS || head.y >= CELLS;
  if (outside || onSnake(head)) return end("遊戲結束！");

  snake.unshift(head);
  if (eating) {
    scoreText.textContent = snake.length - 3;
    food = randomFood();
    if (!food) end("全部吃完，你贏了！");
  }
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const cell = (c, color) => {
    ctx.fillStyle = color;
    ctx.fillRect(c.x * size + 1, c.y * size + 1, size - 2, size - 2);
  };
  if (food) cell(food, "#ff6b6b");
  snake.forEach((s, i) => cell(s, i === 0 ? "#ffd08a" : "#ffb454"));
}

window.addEventListener("keydown", (e) => {
  if (e.code === "Space" && state === "over") {
    e.preventDefault();
    reset();
    draw();
  } else if (KEYS[e.code]) {
    e.preventDefault(); // 避免頁面捲動
    turn(KEYS[e.code]);
  }
});

// 手機：滑動轉彎，結束後點一下重來
let touchStart = null;
canvas.addEventListener("pointerdown", (e) => {
  if (state === "over") {
    reset();
    draw();
    return;
  }
  touchStart = { x: e.clientX, y: e.clientY };
});
canvas.addEventListener("pointermove", (e) => {
  if (!touchStart) return;
  const dx = e.clientX - touchStart.x;
  const dy = e.clientY - touchStart.y;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
  turn(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? RIGHT : LEFT) : (dy > 0 ? DOWN : UP));
  touchStart = { x: e.clientX, y: e.clientY }; // 不放手也能連續轉彎
});
window.addEventListener("pointerup", () => (touchStart = null));
window.addEventListener("pointercancel", () => (touchStart = null));

reset();
draw();
setInterval(() => {
  step();
  draw();
}, STEP_MS);
