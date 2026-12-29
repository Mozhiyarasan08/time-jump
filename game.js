const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const scoreElement = document.getElementById("score");
const livesElement = document.getElementById("lives");
const shardElement = document.getElementById("shardCount");
const progressBar = document.getElementById("progressBar");
const overlay = document.getElementById("gameOverlay");
const overlayTag = document.getElementById("overlayTag");
const overlayTitle = document.getElementById("overlayTitle");
const overlayText = document.getElementById("overlayText");
const startButton = document.getElementById("startButton");
const startButtonText = document.getElementById("startButtonText");
const pauseButton = document.getElementById("pauseButton");
const pauseIcon = document.getElementById("pauseIcon");

const view = { width: canvas.width, height: canvas.height };
const world = { width: 2600, groundY: 500, goalX: 2505 };
const platforms = [
  { x: 0, y: 500, width: 620, height: 70 },
  { x: 720, y: 500, width: 420, height: 70 },
  { x: 1240, y: 500, width: 500, height: 70 },
  { x: 1830, y: 500, width: 770, height: 70 },
  { x: 250, y: 402, width: 150, height: 18 },
  { x: 455, y: 330, width: 135, height: 18 },
  { x: 755, y: 410, width: 145, height: 18 },
  { x: 950, y: 338, width: 150, height: 18 },
  { x: 1155, y: 425, width: 130, height: 18 },
  { x: 1400, y: 355, width: 155, height: 18 },
  { x: 1605, y: 420, width: 125, height: 18 },
  { x: 1865, y: 345, width: 155, height: 18 },
  { x: 2110, y: 420, width: 145, height: 18 },
  { x: 2290, y: 340, width: 135, height: 18 },
];
const initialShards = [
  { x: 218, y: 366 }, { x: 330, y: 355 }, { x: 493, y: 292 },
  { x: 552, y: 292 }, { x: 808, y: 370 }, { x: 1005, y: 300 },
  { x: 1080, y: 300 }, { x: 1350, y: 455 }, { x: 1450, y: 315 },
  { x: 1660, y: 378 }, { x: 1915, y: 305 }, { x: 2340, y: 300 },
];
const player = {
  x: 70,
  y: 0,
  width: 32,
  height: 42,
  vx: 0,
  vy: 0,
  grounded: false,
  facing: 1,
};
const input = { left: false, right: false, jump: false };

let shards = [];
let collected = 0;
let score = 0;
let lives = 3;
let cameraX = 0;
let checkpointX = 70;
let running = false;
let paused = false;
let finished = false;
let lastTime = 0;
let elapsed = 0;
let checkpointReached = false;

function formatScore(value) {
  return Math.floor(value).toString().padStart(5, "0");
}

function updateHud() {
  scoreElement.textContent = formatScore(score);
  shardElement.textContent = String(collected).padStart(2, "0");
  livesElement.textContent = `${"♥ ".repeat(lives).trim()}${lives ? "" : "—"}`;
  progressBar.style.width = `${Math.min(100, Math.max(0, player.x / world.goalX * 100))}%`;
}

function clearInput() {
  input.left = false;
  input.right = false;
  input.jump = false;
}

function resetGame() {
  player.x = 70;
  player.y = 420;
  player.vx = 0;
  player.vy = 0;
  player.grounded = false;
  player.facing = 1;
  shards = initialShards.map((shard) => ({ ...shard, collected: false }));
  collected = 0;
  score = 0;
  lives = 3;
  cameraX = 0;
  checkpointX = 70;
  checkpointReached = false;
  paused = false;
  finished = false;
  running = true;
  clearInput();
  pauseIcon.textContent = "Ⅱ";
  updateHud();
  overlay.classList.add("hidden");
}

function showOverlay(tag, title, text, buttonText) {
  overlayTag.textContent = tag;
  overlayTitle.innerHTML = title;
  overlayText.textContent = text;
  startButtonText.textContent = buttonText;
  overlay.classList.remove("hidden");
}

function togglePause() {
  if (!running || finished) return;
  paused = !paused;
  clearInput();
  pauseIcon.textContent = paused ? "▶" : "Ⅱ";
  if (paused) {
    showOverlay("TAKE YOUR TIME", "Catch your<br /><em>breath.</em>", "Your adventure is paused. Pick up where you left off when you're ready.", "KEEP EXPLORING");
  } else {
    overlay.classList.add("hidden");
  }
}

function jump() {
  if (!running || paused || !player.grounded) return;
  player.vy = -680;
  player.grounded = false;
}

function respawn() {
  lives -= 1;
  if (lives <= 0) {
    running = false;
    finished = true;
    showOverlay("ADVENTURE PAUSED", "Every fall<br /><em>is a lesson.</em>", `You gathered ${collected} time shards. Ready to try once more?`, "TRY AGAIN");
    updateHud();
    return;
  }

  player.x = checkpointX;
  player.y = 390;
  player.vx = 0;
  player.vy = 0;
  player.grounded = false;
  cameraX = Math.max(0, Math.min(world.width - view.width, player.x - 280));
  updateHud();
}

function update(dt) {
  if (!running || paused) return;
  elapsed += dt;

  const direction = Number(input.right) - Number(input.left);
  player.vx = direction * 285;
  if (direction) player.facing = direction;
  player.x += player.vx * dt;
  player.x = Math.max(0, Math.min(world.width - player.width, player.x));

  const previousBottom = player.y + player.height;
  player.vy = Math.min(player.vy + 1750 * dt, 900);
  player.y += player.vy * dt;
  player.grounded = false;

  if (player.vy >= 0) {
    for (const platform of platforms) {
      const horizontalOverlap = player.x + player.width > platform.x && player.x < platform.x + platform.width;
      const crossedTop = previousBottom <= platform.y && player.y + player.height >= platform.y;
      if (horizontalOverlap && crossedTop) {
        player.y = platform.y - player.height;
        player.vy = 0;
        player.grounded = true;
        break;
      }
    }
  }

  for (const shard of shards) {
    if (shard.collected) continue;
    const dx = player.x + player.width / 2 - shard.x;
    const dy = player.y + player.height / 2 - shard.y;
    if (Math.hypot(dx, dy) < 28) {
      shard.collected = true;
      collected += 1;
      score += 100;
    }
  }

  if (!checkpointReached && player.x > 1240) {
    checkpointX = 1260;
    checkpointReached = true;
  }
  if (player.y > view.height + 100) respawn();
  if (player.x >= world.goalX) {
    running = false;
    finished = true;
    score += lives * 50;
    showOverlay("WORLD 01 COMPLETE", "You found<br /><em>your way.</em>", `You collected ${collected} of 12 time shards and earned ${formatScore(score)} points.`, "PLAY AGAIN");
  }

  const targetCamera = Math.max(0, Math.min(world.width - view.width, player.x - 280));
  cameraX += (targetCamera - cameraX) * Math.min(1, dt * 5);
  updateHud();
}

function roundedRect(x, y, width, height, radius) {
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, radius);
}

function drawCloud(x, y, scale) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = "rgba(255, 248, 222, .6)";
  ctx.beginPath();
  ctx.arc(0, 9, 18, 0, Math.PI * 2);
  ctx.arc(19, 0, 24, 0, Math.PI * 2);
  ctx.arc(46, 10, 17, 0, Math.PI * 2);
  ctx.rect(-1, 9, 48, 18);
  ctx.fill();
  ctx.restore();
}

function drawBackground() {
  const sky = ctx.createLinearGradient(0, 0, 0, view.height);
  sky.addColorStop(0, "#a9c8c0");
  sky.addColorStop(0.65, "#d5d1aa");
  sky.addColorStop(1, "#f0c98b");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, view.width, view.height);

  ctx.fillStyle = "#f4d993";
  ctx.beginPath();
  ctx.arc(765 - cameraX * 0.08, 115, 44, 0, Math.PI * 2);
  ctx.fill();

  for (let i = 0; i < 7; i += 1) {
    const x = ((i * 215 - cameraX * 0.2) % 1500 + 1500) % 1500 - 160;
    drawCloud(x, 78 + (i % 3) * 54, 0.65 + (i % 2) * 0.2);
  }

  for (let layer = 0; layer < 2; layer += 1) {
    const parallax = layer === 0 ? 0.18 : 0.32;
    const baseY = layer === 0 ? 365 : 420;
    const segment = layer === 0 ? 360 : 290;
    ctx.fillStyle = layer === 0 ? "#89aaa0" : "#6f9386";
    ctx.beginPath();
    ctx.moveTo(0, view.height);
    for (let i = -2; i < 7; i += 1) {
      const x = i * segment - (cameraX * parallax % segment);
      ctx.lineTo(x, baseY);
      ctx.quadraticCurveTo(x + segment * 0.5, baseY - 120 - (i % 2) * 40, x + segment, baseY);
    }
    ctx.lineTo(view.width, view.height);
    ctx.closePath();
    ctx.fill();
  }
}

function drawPlatform(platform) {
  const x = Math.round(platform.x - cameraX);
  const top = platform.y;
  const ground = platform.height > 30;
  ctx.fillStyle = ground ? "#755944" : "#80634a";
  roundedRect(x, top + 5, platform.width, platform.height, ground ? 5 : 8);
  ctx.fill();

  ctx.fillStyle = "#79946a";
  roundedRect(x, top, platform.width, 12, 6);
  ctx.fill();
  ctx.fillStyle = "#abc17a";
  roundedRect(x + 5, top + 2, platform.width - 10, 4, 3);
  ctx.fill();

  ctx.fillStyle = "#9a7956";
  const stoneCount = Math.floor(platform.width / 52);
  for (let i = 0; i < stoneCount; i += 1) {
    const stoneX = x + 16 + i * 48;
    if (stoneX + 17 < x + platform.width - 5) {
      roundedRect(stoneX, top + (ground ? 27 : 13), 17, 7, 3);
      ctx.fill();
    }
  }
}

function drawShard(shard) {
  if (shard.collected) return;
  const x = shard.x - cameraX;
  const bob = Math.sin(elapsed * 3 + shard.x) * 4;
  ctx.save();
  ctx.translate(x, shard.y + bob);
  ctx.rotate(Math.sin(elapsed * 2 + shard.x) * 0.12);
  ctx.shadowColor = "#f6d778";
  ctx.shadowBlur = 17;
  ctx.fillStyle = "#f6d778";
  ctx.beginPath();
  ctx.moveTo(0, -13);
  ctx.lineTo(10, 0);
  ctx.lineTo(0, 13);
  ctx.lineTo(-10, 0);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#fff4c9";
  ctx.fillRect(-2, -6, 4, 12);
  ctx.restore();
}

function drawGoal() {
  const x = world.goalX - cameraX;
  const pulse = 1 + Math.sin(elapsed * 3) * 0.04;
  ctx.save();
  ctx.translate(x, 412);
  ctx.scale(pulse, pulse);
  ctx.shadowColor = "#d7a7ef";
  ctx.shadowBlur = 26;
  ctx.strokeStyle = "#fff0b7";
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.ellipse(0, 0, 29, 54, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = "#bb9adb";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(0, 0, 19, 43, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawPlayer() {
  const x = Math.round(player.x - cameraX);
  const y = Math.round(player.y);
  const runBob = player.grounded && Math.abs(player.vx) > 0 ? Math.sin(elapsed * 17) * 2 : 0;
  ctx.save();
  ctx.translate(x + player.width / 2, y + player.height / 2 + runBob);
  ctx.scale(player.facing, 1);

  ctx.fillStyle = "#d77d57";
  roundedRect(-15, -19, 30, 35, 9);
  ctx.fill();
  ctx.fillStyle = "#f0b27b";
  roundedRect(-12, -16, 24, 25, 7);
  ctx.fill();
  ctx.fillStyle = "#43594b";
  roundedRect(-15, -19, 30, 11, 6);
  ctx.fill();
  ctx.fillStyle = "#35443c";
  ctx.fillRect(3, -8, 3, 4);
  ctx.fillStyle = "#fff0c4";
  ctx.fillRect(4, -7, 1, 1);
  ctx.fillStyle = "#bb704e";
  roundedRect(-12, 14, 11, 8, 3);
  ctx.fill();
  roundedRect(2, 14, 11, 8, 3);
  ctx.fill();
  ctx.restore();
}

function draw() {
  drawBackground();
  for (const platform of platforms) drawPlatform(platform);
  for (const shard of shards) drawShard(shard);
  drawGoal();
  drawPlayer();
}

function loop(time) {
  const dt = Math.min((time - lastTime) / 1000 || 0, 0.032);
  lastTime = time;
  update(dt);
  draw();
  requestAnimationFrame(loop);
}

function setKey(code, pressed) {
  if (code === "ArrowLeft" || code === "KeyA") input.left = pressed;
  if (code === "ArrowRight" || code === "KeyD") input.right = pressed;
  if (code === "Space" || code === "ArrowUp" || code === "KeyW") {
    if (pressed && !input.jump) jump();
    input.jump = pressed;
  }
}

startButton.addEventListener("click", () => {
  if (paused) togglePause();
  else resetGame();
});
pauseButton.addEventListener("click", togglePause);

window.addEventListener("keydown", (event) => {
  if (["ArrowLeft", "ArrowRight", "ArrowUp", "Space"].includes(event.code)) event.preventDefault();
  if (event.code === "KeyP") togglePause();
  setKey(event.code, true);
});
window.addEventListener("keyup", (event) => setKey(event.code, false));
window.addEventListener("blur", clearInput);

document.querySelectorAll("[data-control]").forEach((button) => {
  const control = button.dataset.control;
  const press = (event) => {
    event.preventDefault();
    if (control === "jump") jump();
    else input[control] = true;
  };
  const release = (event) => {
    event.preventDefault();
    if (control !== "jump") input[control] = false;
  };
  button.addEventListener("pointerdown", press);
  button.addEventListener("pointerup", release);
  button.addEventListener("pointercancel", release);
  button.addEventListener("lostpointercapture", release);
});

player.y = 420;
shards = initialShards.map((shard) => ({ ...shard, collected: false }));
updateHud();
requestAnimationFrame(loop);
