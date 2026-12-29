const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const scoreElement = document.getElementById("score");
const bestElement = document.getElementById("best");
const overlay = document.getElementById("gameOverlay");
const overlayKicker = document.getElementById("overlayKicker");
const overlayTitle = document.getElementById("overlayTitle");
const overlayText = document.getElementById("overlayText");
const startButton = document.getElementById("startButton");
const pauseButton = document.getElementById("pauseButton");
const pauseIcon = document.getElementById("pauseIcon");
const jumpButton = document.getElementById("jumpButton");
const rewindButton = document.getElementById("rewindButton");

const world = {
  width: canvas.width,
  height: canvas.height,
  groundY: 430,
};

const player = {
  x: 150,
  y: 0,
  width: 38,
  height: 54,
  vy: 0,
  gravity: 1700,
  jumpForce: 720,
  grounded: true,
};

let running = false;
let paused = false;
let over = false;
let score = 0;
let best = Number(localStorage.getItem("timeJumpBest") || 0);
let speed = 330;
let spawnTimer = 0;
let shardTimer = 0;
let rewind = 0;
let obstacles = [];
let shards = [];
let history = [];
let lastTime = 0;

bestElement.textContent = formatScore(best);

function formatScore(value) {
  return Math.floor(value).toString().padStart(4, "0");
}

function resetGame() {
  player.y = world.groundY - player.height;
  player.vy = 0;
  player.grounded = true;
  obstacles = [];
  shards = [];
  history = [];
  score = 0;
  speed = 330;
  spawnTimer = 1.1;
  shardTimer = 1.8;
  rewind = 100;
  over = false;
  paused = false;
  running = true;
  scoreElement.textContent = "0000";
  pauseIcon.textContent = "II";
  overlay.classList.add("hidden");
}

function jump() {
  if (!running || paused) return;
  if (player.grounded) {
    player.vy = -player.jumpForce;
    player.grounded = false;
  }
}

function rewindTime() {
  if (!running || paused || rewind < 35 || history.length === 0) return;

  rewind -= 35;
  const snapshot = history.shift();
  player.x = snapshot.x;
  player.y = snapshot.y;
  player.vy = snapshot.vy;
  player.grounded = snapshot.grounded;
  obstacles = snapshot.obstacles.map((item) => ({ ...item }));
  shards = snapshot.shards.map((item) => ({ ...item }));
}

function togglePause() {
  if (!running || over) return;
  paused = !paused;
  pauseIcon.textContent = paused ? ">" : "II";
  if (paused) {
    overlayKicker.textContent = "CHRONO RUNNER";
    overlayTitle.textContent = "Paused";
    overlayText.textContent = "The timeline is frozen.";
    startButton.textContent = "RESUME";
    overlay.classList.remove("hidden");
  } else {
    overlay.classList.add("hidden");
  }
}

function endGame() {
  over = true;
  running = false;
  if (score > best) {
    best = Math.floor(score);
    localStorage.setItem("timeJumpBest", String(best));
    bestElement.textContent = formatScore(best);
  }
  overlayKicker.textContent = "TIMELINE COLLAPSED";
  overlayTitle.textContent = "Run over";
  overlayText.textContent = `Final score: ${formatScore(score)}`;
  startButton.textContent = "TRY AGAIN";
  overlay.classList.remove("hidden");
}

function spawnObstacle() {
  const size = 34 + Math.random() * 28;
  obstacles.push({
    x: world.width + 40,
    y: world.groundY - size,
    width: size,
    height: size,
  });
  spawnTimer = Math.max(0.72, 1.35 - score / 2500) + Math.random() * 0.65;
}

function spawnShard() {
  const y = world.groundY - 110 - Math.random() * 170;
  shards.push({
    x: world.width + 30,
    y,
    radius: 10,
    pulse: Math.random() * Math.PI * 2,
  });
  shardTimer = 1.5 + Math.random() * 2;
}

function saveSnapshot() {
  history.unshift({
    x: player.x,
    y: player.y,
    vy: player.vy,
    grounded: player.grounded,
    obstacles: obstacles.map((item) => ({ ...item })),
    shards: shards.map((item) => ({ ...item })),
  });
  if (history.length > 45) history.pop();
}

function intersects(a, b) {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

function update(dt) {
  if (!running || paused) return;

  player.vy += player.gravity * dt;
  player.y += player.vy * dt;

  if (player.y + player.height >= world.groundY) {
    player.y = world.groundY - player.height;
    player.vy = 0;
    player.grounded = true;
  }

  speed += dt * 3.5;
  score += dt * 10;
  rewind = Math.min(100, rewind + dt * 12);
  spawnTimer -= dt;
  shardTimer -= dt;

  if (spawnTimer <= 0) spawnObstacle();
  if (shardTimer <= 0) spawnShard();

  for (const obstacle of obstacles) obstacle.x -= speed * dt;
  for (const shard of shards) {
    shard.x -= speed * dt;
    shard.pulse += dt * 5;
  }

  obstacles = obstacles.filter((item) => item.x + item.width > -20);
  shards = shards.filter((item) => item.x + item.radius > -20);

  for (const obstacle of obstacles) {
    if (intersects(player, obstacle)) {
      endGame();
      break;
    }
  }

  for (let i = shards.length - 1; i >= 0; i -= 1) {
    const shard = shards[i];
    const playerCenter = {
      x: player.x + player.width / 2,
      y: player.y + player.height / 2,
    };
    if (Math.hypot(playerCenter.x - shard.x, playerCenter.y - shard.y) < 38) {
      shards.splice(i, 1);
      rewind = Math.min(100, rewind + 18);
      score += 75;
    }
  }

  scoreElement.textContent = formatScore(score);

  if (Math.floor(score) % 4 === 0) saveSnapshot();
}

function drawBackground() {
  ctx.fillStyle = "#0b1029";
  ctx.fillRect(0, 0, world.width, world.height);

  const gradient = ctx.createLinearGradient(0, 80, 0, world.groundY);
  gradient.addColorStop(0, "rgba(60, 67, 150, 0.16)");
  gradient.addColorStop(1, "rgba(60, 67, 150, 0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, world.width, world.groundY);

  ctx.strokeStyle = "rgba(112, 125, 199, 0.09)";
  ctx.lineWidth = 1;
  const gridOffset = (score * 8) % 80;
  for (let x = -80 - gridOffset; x < world.width + 80; x += 80) {
    ctx.beginPath();
    ctx.moveTo(x, 75);
    ctx.lineTo(x - 160, world.groundY);
    ctx.stroke();
  }

  ctx.fillStyle = "#151a3d";
  ctx.fillRect(0, world.groundY, world.width, world.height - world.groundY);
  ctx.fillStyle = "#665eff";
  ctx.fillRect(0, world.groundY, world.width, 3);
  ctx.fillStyle = "rgba(102, 94, 255, 0.22)";
  ctx.fillRect(0, world.groundY + 3, world.width, 7);
}

function drawPlayer() {
  ctx.save();
  ctx.translate(player.x + player.width / 2, player.y + player.height / 2);
  ctx.rotate(player.grounded ? 0 : Math.min(0.28, -player.vy / 3000));
  ctx.fillStyle = "#f5f6ff";
  ctx.fillRect(-player.width / 2, -player.height / 2, player.width, player.height);
  ctx.fillStyle = "#665eff";
  ctx.fillRect(-player.width / 2, -player.height / 2, 8, player.height);
  ctx.fillStyle = "#72d4ff";
  ctx.fillRect(7, -18, 17, 8);
  ctx.restore();
}

function drawObstacles() {
  for (const obstacle of obstacles) {
    ctx.fillStyle = "#ff5470";
    ctx.shadowColor = "rgba(255, 84, 112, 0.5)";
    ctx.shadowBlur = 14;
    ctx.fillRect(obstacle.x, obstacle.y, obstacle.width, obstacle.height);
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#9d263f";
    ctx.fillRect(obstacle.x + 7, obstacle.y + 7, obstacle.width - 14, obstacle.height - 7);
  }
}

function drawShards() {
  for (const shard of shards) {
    const radius = shard.radius + Math.sin(shard.pulse) * 2;
    ctx.save();
    ctx.translate(shard.x, shard.y);
    ctx.rotate(shard.pulse * 0.25);
    ctx.fillStyle = "#72d4ff";
    ctx.shadowColor = "#72d4ff";
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.moveTo(0, -radius);
    ctx.lineTo(radius * 0.7, 0);
    ctx.lineTo(0, radius);
    ctx.lineTo(-radius * 0.7, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.shadowBlur = 0;
}

function drawRewind() {
  const width = 180;
  ctx.fillStyle = "rgba(20, 25, 58, 0.9)";
  ctx.fillRect(24, 24, width, 10);
  ctx.fillStyle = "#72d4ff";
  ctx.fillRect(24, 24, width * (rewind / 100), 10);
  ctx.fillStyle = "#b8c1e5";
  ctx.font = "700 12px Segoe UI";
  ctx.fillText("TIME", 24, 52);
}

function draw() {
  drawBackground();
  drawObstacles();
  drawShards();
  drawPlayer();
  drawRewind();
}

function loop(time) {
  const dt = Math.min((time - lastTime) / 1000 || 0, 0.032);
  lastTime = time;
  update(dt);
  draw();
  requestAnimationFrame(loop);
}

startButton.addEventListener("click", () => {
  if (paused) {
    togglePause();
  } else {
    resetGame();
  }
});

pauseButton.addEventListener("click", togglePause);
jumpButton.addEventListener("pointerdown", (event) => {
  event.preventDefault();
  jump();
});
rewindButton.addEventListener("pointerdown", (event) => {
  event.preventDefault();
  rewindTime();
});

window.addEventListener("keydown", (event) => {
  if (event.code === "Space") {
    event.preventDefault();
    if (!running) resetGame();
    else jump();
  }
  if (event.code === "KeyP") togglePause();
  if (event.code === "KeyR") rewindTime();
});

player.y = world.groundY - player.height;
requestAnimationFrame(loop);
