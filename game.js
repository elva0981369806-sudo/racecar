// 極速賽道 Apex Drift - 核心遊戲邏輯
const params = new URLSearchParams(window.location.search);
const mode = params.get('mode') || localStorage.getItem('apex_mode') || 'rookie';
const carChoice = params.get('car') || localStorage.getItem('apex_car') || 'red';

const CAR_COLORS = {
  red: '#ff2a55',
  blue: '#00d4ff',
  yellow: '#ffd000'
};

document.getElementById('modeBadge').textContent = mode === 'pro' ? '熟練' : '新手';

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

function resize() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
window.addEventListener('resize', resize);
resize();

// 簡易環形賽道定義 (世界座標)
const TRACK = {
  cx: 0,
  cy: 0,
  rx: 560,
  ry: 340,
  width: 170
};

// 玩家狀態
const player = {
  x: 0,
  y: -TRACK.ry,
  angle: 0,
  speed: 0,
  maxSpeed: mode === 'pro' ? 9.5 : 7.2,
  accel: mode === 'pro' ? 0.16 : 0.13,
  turnRate: mode === 'pro' ? 0.052 : 0.042,
  friction: mode === 'pro' ? 0.985 : 0.972,
  color: CAR_COLORS[carChoice] || CAR_COLORS.red,
  lap: 1,
  passedHalf: false,
  finished: false
};

// AI 對手
const ai = {
  t: -0.05,
  speed: mode === 'pro' ? 0.0115 : 0.0085,
  color: '#a855f7'
};

// 控制輸入
const input = {
  gas: false,
  brake: false,
  steer: 0 // -1 ~ 1
};

// 鍵盤事件
window.addEventListener('keydown', e => {
  if (e.code === 'ArrowUp' || e.code === 'KeyW') input.gas = true;
  if (e.code === 'ArrowDown' || e.code === 'KeyS') input.brake = true;
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') input.steer = -1;
  if (e.code === 'ArrowRight' || e.code === 'KeyD') input.steer = 1;
});

window.addEventListener('keyup', e => {
  if (e.code === 'ArrowUp' || e.code === 'KeyW') input.gas = false;
  if (e.code === 'ArrowDown' || e.code === 'KeyS') input.brake = false;
  if (e.code === 'ArrowLeft' || e.code === 'KeyA' || e.code === 'ArrowRight' || e.code === 'KeyD') {
    input.steer = 0;
  }
});

// 踏板觸控 / 滑鼠事件
const gasPedal = document.getElementById('gasPedal');
const brakePedal = document.getElementById('brakePedal');

function bindPedal(el, key) {
  const down = e => { e.preventDefault(); input[key] = true; el.classList.add('pressed'); };
  const up = e => { e.preventDefault(); input[key] = false; el.classList.remove('pressed'); };
  el.addEventListener('pointerdown', down);
  window.addEventListener('pointerup', up);
  el.addEventListener('pointerleave', up);
}
bindPedal(gasPedal, 'gas');
bindPedal(brakePedal, 'brake');

// 方向盤拖曳旋轉
const wheelContainer = document.getElementById('wheelContainer');
const wheelSvg = document.getElementById('wheelSvg');
let draggingWheel = false;
let wheelAngle = 0;

wheelContainer.addEventListener('pointerdown', e => {
  draggingWheel = true;
  updateWheel(e);
});
window.addEventListener('pointermove', e => {
  if (draggingWheel) updateWheel(e);
});
window.addEventListener('pointerup', () => {
  draggingWheel = false;
  wheelAngle = 0;
  input.steer = 0;
});

function updateWheel(e) {
  const rect = wheelContainer.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const dx = e.clientX - cx;
  const clamped = Math.max(-1, Math.min(1, dx / 70));
  input.steer = clamped;
  wheelAngle = clamped * 75;
}

// 遊戲計時
let startTime = performance.now();
let elapsed = 0;

function update() {
  if (player.finished) return;

  elapsed = (performance.now() - startTime) / 1000;
  document.getElementById('timeVal').textContent = elapsed.toFixed(1);

  // 加減速
  if (input.gas) {
    player.speed += player.accel;
  } else if (input.brake) {
    player.speed -= player.accel * 1.4;
  } else {
    player.speed *= player.friction;
  }
  player.speed = Math.max(-2.5, Math.min(player.maxSpeed, player.speed));

  // 轉向
  if (Math.abs(player.speed) > 0.1) {
    const dir = player.speed >= 0 ? 1 : -1;
    player.angle += input.steer * player.turnRate * dir;
  }

  // 移動
  player.x += Math.cos(player.angle) * player.speed;
  player.y += Math.sin(player.angle) * player.speed;

  // 賽道邊界緩衝
  const normDist = Math.hypot(player.x / TRACK.rx, player.y / TRACK.ry);
  const innerLimit = 1 - (TRACK.width / 2) / 420;
  const outerLimit = 1 + (TRACK.width / 2) / 420;
  if (normDist < innerLimit || normDist > outerLimit) {
    player.speed *= 0.92;
  }

  // 圈數判定
  if (player.y > TRACK.ry * 0.6) {
    player.passedHalf = true;
  }
  if (player.passedHalf && player.y < -TRACK.ry * 0.6 && Math.abs(player.x) < 120) {
    player.passedHalf = false;
    player.lap += 1;
    if (player.lap > 3) {
      finishRace();
    } else {
      document.getElementById('lapVal').textContent = player.lap;
    }
  }

  // AI 移動
  ai.t += ai.speed;

  // UI 同步
  document.getElementById('speedVal').textContent = Math.round(Math.abs(player.speed) * 24);
  gasPedal.classList.toggle('pressed', input.gas);
  brakePedal.classList.toggle('pressed', input.brake);
  const targetDeg = draggingWheel ? wheelAngle : input.steer * 65;
  wheelSvg.style.transform = `rotate(${targetDeg}deg)`;
}

function finishRace() {
  player.finished = true;
  const finalStr = elapsed.toFixed(1);
  document.getElementById('finalTime').textContent = finalStr;
  const key = 'apex_best_' + mode;
  const prev = parseFloat(localStorage.getItem(key));
  const notice = document.getElementById('recordNotice');
  if (!prev || elapsed < prev) {
    localStorage.setItem(key, finalStr);
    notice.textContent = '🎉 恭喜刷新最佳紀錄！';
  } else {
    notice.textContent = `目前最佳紀錄：${prev.toFixed(1)} 秒`;
  }
  document.getElementById('finishModal').classList.add('show');
}

function drawCar(x, y, angle, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(-22, -12, 44, 24, 6);
  ctx.fill();
  // 車窗
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(-6, -9, 14, 18);
  // 頭燈
  ctx.fillStyle = '#fff5b8';
  ctx.fillRect(19, -9, 3, 6);
  ctx.fillRect(19, 3, 3, 6);
  ctx.restore();
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // 相機跟隨玩家置中
  ctx.save();
  ctx.translate(canvas.width / 2 - player.x, canvas.height / 2 - player.y);

  // 草地底紋
  ctx.fillStyle = '#18241d';
  ctx.fillRect(-1600, -1200, 3200, 2400);

  // 賽道外框路緣石
  ctx.beginPath();
  ctx.ellipse(TRACK.cx, TRACK.cy, TRACK.rx, TRACK.ry, 0, 0, Math.PI * 2);
  ctx.lineWidth = TRACK.width + 16;
  ctx.strokeStyle = '#ff2a55';
  ctx.stroke();

  // 柏油路面
  ctx.beginPath();
  ctx.ellipse(TRACK.cx, TRACK.cy, TRACK.rx, TRACK.ry, 0, 0, Math.PI * 2);
  ctx.lineWidth = TRACK.width;
  ctx.strokeStyle = '#2b303a';
  ctx.stroke();

  // 中線虛線
  ctx.beginPath();
  ctx.setLineDash([28, 28]);
  ctx.ellipse(TRACK.cx, TRACK.cy, TRACK.rx, TRACK.ry, 0, 0, Math.PI * 2);
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.stroke();
  ctx.setLineDash([]);

  // 起終點線
  ctx.fillStyle = '#ffffff';
  for (let i = -80; i < 80; i += 20) {
    ctx.fillRect(-6, -TRACK.ry + i, 12, 10);
  }

  // AI 車
  const aiX = Math.cos(ai.t) * TRACK.rx;
  const aiY = Math.sin(ai.t) * TRACK.ry;
  const aiAngle = Math.atan2(Math.cos(ai.t) * TRACK.ry, -Math.sin(ai.t) * TRACK.rx);
  drawCar(aiX, aiY, aiAngle, ai.color);

  // 玩家車
  drawCar(player.x, player.y, player.angle, player.color);

  ctx.restore();
}

function loop() {
  update();
  draw();
  requestAnimationFrame(loop);
}
loop();
