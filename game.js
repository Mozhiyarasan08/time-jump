import Phaser from "phaser";
import playerSpriteUrl from "./assets/player.svg";

const WIDTH = 960;
const HEIGHT = 540;
const WORLD_WIDTH = 2600;
const GOAL_X = 2505;
const REWIND_CONFIG = {
  sampleIntervalMs: 1000 / 30,
  bufferSeconds: 6,
  chargeDrainPerSecond: 35,
  chargeRechargePerSecond: 15,
};
const PLAYER_CONFIG = {
  spawn: { x: 86, y: 479 },
  display: { width: 32, height: 42 },
  body: { width: 26, height: 38, offsetX: 3, offsetY: 4 },
  moveSpeed: 285,
  moveAcceleration: 1800,
  moveDeceleration: 2200,
  jumpVelocity: -680,
  jumpCutoff: 0.45,
  jumpBufferMs: 130,
  coyoteTimeMs: 110,
  maxFallSpeed: 900,
  gravity: { rising: 1500, falling: 2200 },
  historySampleIntervalMs: 100,
  historyMaxSamples: 600,
};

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

const shardLocations = [
  { x: 218, y: 366 }, { x: 330, y: 355 }, { x: 493, y: 292 },
  { x: 552, y: 292 }, { x: 808, y: 370 }, { x: 1005, y: 300 },
  { x: 1080, y: 300 }, { x: 1350, y: 455 }, { x: 1450, y: 315 },
  { x: 1660, y: 378 }, { x: 1915, y: 305 }, { x: 2340, y: 300 },
];

const hazards = [
  { x: 535, y: 500, width: 56, height: 22 },
  { x: 1010, y: 500, width: 56, height: 22 },
  { x: 1515, y: 500, width: 56, height: 22 },
  { x: 1950, y: 500, width: 56, height: 22 },
  { x: 2320, y: 500, width: 56, height: 22 },
];

const ui = {
  score: document.getElementById("score"),
  lives: document.getElementById("lives"),
  shards: document.getElementById("shardCount"),
  progress: document.getElementById("progressBar"),
  rewindBar: document.getElementById("rewindBar"),
  rewindPercent: document.getElementById("rewindPercent"),
  gameCanvas: document.getElementById("gameCanvas"),
  overlay: document.getElementById("gameOverlay"),
  overlayTag: document.getElementById("overlayTag"),
  overlayTitle: document.getElementById("overlayTitle"),
  overlayText: document.getElementById("overlayText"),
  startButton: document.getElementById("startButton"),
  startButtonText: document.getElementById("startButtonText"),
  pauseIcon: document.getElementById("pauseIcon"),
};

let platformScene;

function formatScore(value) {
  return Math.floor(value).toString().padStart(5, "0");
}

function updateHud(scene) {
  ui.score.textContent = formatScore(scene.score);
  ui.shards.textContent = String(scene.collected).padStart(2, "0");
  ui.lives.textContent = `${"♥ ".repeat(scene.lives).trim()}${scene.lives ? "" : "—"}`;
  ui.progress.style.width = `${Math.min(100, Math.max(0, scene.player.x / GOAL_X * 100))}%`;
  const rewindPercent = Math.round(scene.rewindCharge);
  ui.rewindBar.style.width = `${rewindPercent}%`;
  ui.rewindBar.parentElement.setAttribute("aria-valuenow", String(rewindPercent));
  ui.rewindPercent.textContent = `${rewindPercent}%`;
}

function showOverlay(tag, title, text, buttonText) {
  ui.overlayTag.textContent = tag;
  ui.overlayTitle.innerHTML = title;
  ui.overlayText.textContent = text;
  ui.startButtonText.textContent = buttonText;
  ui.overlay.classList.remove("hidden");
}

class PlatformScene extends Phaser.Scene {
  constructor() {
    super("PlatformScene");
    this.running = false;
    this.paused = false;
    this.finished = false;
    this.score = 0;
    this.lives = 3;
    this.invulnerableUntil = 0;
    this.collected = 0;
    this.checkpointX = PLAYER_CONFIG.spawn.x;
    this.checkpointReached = false;
    this.jumpBufferedUntil = 0;
    this.lastGroundedAt = -Infinity;
    this.movementHistory = [];
    this.historySampleElapsedMs = 0;
    this.runElapsedMs = 0;
    this.rewindHistory = [];
    this.rewindSampleElapsedMs = 0;
    this.rewindCharge = 100;
    this.isRewinding = false;
    this.autoRewinding = false;
    this.autoRewindTarget = null;
  }

  create() {
    platformScene = this;
    this.physics.world.setBounds(0, 0, WORLD_WIDTH, 1200);
    this.createTextures();
    this.createBackground();
    this.createPlatforms();
    this.createHazards();
    this.createCollectibles();
    this.createPlayer();
    this.createGoal();
    this.createInput();

    this.cameras.main.setBounds(0, 0, WORLD_WIDTH, HEIGHT);
    this.cameras.main.startFollow(this.player, true, 0.08, 0.08, -180, 0);
    this.physics.world.pause();
    updateHud(this);
  }

  preload() {
    this.load.image("adventurer", playerSpriteUrl);
  }

  createTextures() {
    const shardGraphics = this.make.graphics({ x: 0, y: 0, add: false });
    shardGraphics.fillStyle(0xf6d778);
    shardGraphics.beginPath();
    shardGraphics.moveTo(14, 0);
    shardGraphics.lineTo(28, 14);
    shardGraphics.lineTo(14, 28);
    shardGraphics.lineTo(0, 14);
    shardGraphics.closePath();
    shardGraphics.fillPath();
    shardGraphics.fillStyle(0xfff4c9);
    shardGraphics.fillRect(12, 7, 4, 14);
    shardGraphics.generateTexture("time-shard", 28, 28);
    shardGraphics.destroy();
  }

  createBackground() {
    const sky = this.add.graphics().setScrollFactor(0);
    sky.fillGradientStyle(0xa9c8c0, 0xa9c8c0, 0xf0c98b, 0xf0c98b);
    sky.fillRect(0, 0, WIDTH, HEIGHT);
    this.add.circle(765, 115, 44, 0xf4d993).setScrollFactor(0.08, 0);

    const farHills = this.add.graphics().setScrollFactor(0.18, 0);
    farHills.fillStyle(0x89aaa0);
    farHills.beginPath();
    farHills.moveTo(0, 540);
    for (let x = -400; x <= WORLD_WIDTH + 400; x += 360) {
      farHills.lineTo(x, 365);
      farHills.lineTo(x + 180, 225);
      farHills.lineTo(x + 360, 365);
    }
    farHills.lineTo(WORLD_WIDTH + 400, 540);
    farHills.closePath();
    farHills.fillPath();

    const nearHills = this.add.graphics().setScrollFactor(0.32, 0);
    nearHills.fillStyle(0x6f9386);
    nearHills.beginPath();
    nearHills.moveTo(0, 540);
    for (let x = -300; x <= WORLD_WIDTH + 300; x += 290) {
      nearHills.lineTo(x, 420);
      nearHills.lineTo(x + 145, 320);
      nearHills.lineTo(x + 290, 420);
    }
    nearHills.lineTo(WORLD_WIDTH + 300, 540);
    nearHills.closePath();
    nearHills.fillPath();

    for (let x = 40; x < WORLD_WIDTH; x += 420) {
      const cloud = this.add.container(x, 115 + (x % 3) * 12);
      cloud.setScrollFactor(0.2, 0);
      cloud.add([
        this.add.circle(0, 10, 18, 0xfff8de, 0.62),
        this.add.circle(20, 0, 24, 0xfff8de, 0.62),
        this.add.circle(47, 10, 17, 0xfff8de, 0.62),
        this.add.rectangle(23, 14, 48, 18, 0xfff8de, 0.62),
      ]);
    }
  }

  createHazards() {
    this.hazardGroup = this.physics.add.staticGroup();

    for (const hazard of hazards) {
      const collider = this.add.zone(
        hazard.x + hazard.width / 2,
        hazard.y - hazard.height / 2,
        hazard.width,
        hazard.height,
      );
      this.physics.add.existing(collider, true);
      this.hazardGroup.add(collider);

      const spikes = this.add.graphics();
      spikes.fillStyle(0xc86454);
      for (let x = hazard.x; x < hazard.x + hazard.width; x += 20) {
        spikes.beginPath();
        spikes.moveTo(x, hazard.y);
        spikes.lineTo(x + 10, hazard.y - hazard.height);
        spikes.lineTo(x + 20, hazard.y);
        spikes.closePath();
        spikes.fillPath();
      }
      spikes.fillStyle(0x843f43);
      spikes.fillRect(hazard.x, hazard.y - 4, hazard.width, 4);
    }
  }

  createPlatforms() {
    this.platformGroup = this.physics.add.staticGroup();
    for (const platform of platforms) {
      const centerX = platform.x + platform.width / 2;
      const centerY = platform.y + platform.height / 2;
      const ground = platform.height > 30;
      const collider = this.add.zone(centerX, centerY, platform.width, platform.height);
      this.physics.add.existing(collider, true);
      this.platformGroup.add(collider);
      this.add.rectangle(
        centerX,
        centerY + 3,
        platform.width,
        platform.height,
        ground ? 0x755944 : 0x80634a,
      );
      const top = this.add.rectangle(centerX, platform.y + 4, platform.width, 12, 0x79946a);
      const highlight = this.add.rectangle(centerX, platform.y + 2, platform.width - 10, 4, 0xabc17a);
      for (let x = platform.x + 20; x < platform.x + platform.width - 18; x += 48) {
        this.add.rectangle(x, platform.y + (ground ? 36 : 22), 17, 7, 0x9a7956);
      }
    }
  }

  createCollectibles() {
    if (!this.shardGroup) {
      this.shardGroup = this.physics.add.group({
        allowGravity: false,
        immovable: true,
      });
    } else {
      this.shardGroup.clear(true, true);
    }
    for (const location of shardLocations) {
      const shard = this.shardGroup.create(location.x, location.y, "time-shard");
      shard.body.setAllowGravity(false);
      shard.body.setCircle(11);
      shard.setData("homeY", location.y);
    }
  }

  createPlayer() {
    this.player = this.physics.add.sprite(PLAYER_CONFIG.spawn.x, PLAYER_CONFIG.spawn.y, "adventurer");
    this.player.setDisplaySize(PLAYER_CONFIG.display.width, PLAYER_CONFIG.display.height);
    this.player.setCollideWorldBounds(true);
    this.player.body
      .setSize(PLAYER_CONFIG.body.width, PLAYER_CONFIG.body.height)
      .setOffset(PLAYER_CONFIG.body.offsetX, PLAYER_CONFIG.body.offsetY);
    this.player.setMaxVelocity(PLAYER_CONFIG.moveSpeed, PLAYER_CONFIG.maxFallSpeed);
    this.player.setGravityY(PLAYER_CONFIG.gravity.falling);
    this.player.setDragX(PLAYER_CONFIG.moveDeceleration);
    this.player.setBounce(0);
    this.player.setDepth(2);
    this.physics.add.collider(
      this.player,
      this.platformGroup,
      undefined,
      this.canLandOnPlatform,
      this,
    );
    this.physics.add.overlap(this.player, this.shardGroup, this.collectShard, undefined, this);
    this.physics.add.overlap(
      this.player,
      this.hazardGroup,
      this.hitHazard,
      this.canHitHazard,
      this,
    );
  }

  canLandOnPlatform(player, platform) {
    const playerBody = player.body;
    const platformBody = platform.body;
    const wasAbovePlatform = playerBody.prev.y + playerBody.height <= platformBody.top + 1;

    return playerBody.velocity.y >= 0 && wasAbovePlatform;
  }

  createGoal() {
    const portal = this.add.graphics();
    portal.lineStyle(7, 0xfff0b7, 1);
    portal.strokeEllipse(GOAL_X, 412, 58, 108);
    portal.lineStyle(3, 0xbb9adb, 1);
    portal.strokeEllipse(GOAL_X, 412, 38, 86);
    portal.setDepth(1);
    this.goalZone = this.add.zone(GOAL_X, 412, 68, 112);
    this.physics.world.enable(this.goalZone, Phaser.Physics.Arcade.STATIC_BODY);
    this.physics.add.overlap(this.player, this.goalZone, this.completeLevel, undefined, this);
  }

  createInput() {
    this.touchInput = { left: false, right: false, jump: false, rewind: false };
    this.keys = this.input.keyboard.addKeys({
      left: Phaser.Input.Keyboard.KeyCodes.LEFT,
      right: Phaser.Input.Keyboard.KeyCodes.RIGHT,
      up: Phaser.Input.Keyboard.KeyCodes.UP,
      a: Phaser.Input.Keyboard.KeyCodes.A,
      d: Phaser.Input.Keyboard.KeyCodes.D,
      w: Phaser.Input.Keyboard.KeyCodes.W,
      space: Phaser.Input.Keyboard.KeyCodes.SPACE,
      rewind: Phaser.Input.Keyboard.KeyCodes.R,
    });
    this.input.keyboard.addCapture([
      Phaser.Input.Keyboard.KeyCodes.LEFT,
      Phaser.Input.Keyboard.KeyCodes.RIGHT,
      Phaser.Input.Keyboard.KeyCodes.UP,
      Phaser.Input.Keyboard.KeyCodes.SPACE,
      Phaser.Input.Keyboard.KeyCodes.R,
    ]);
    this.input.keyboard.on("keydown-P", () => this.togglePause());
    this.input.keyboard.on("keyup", (event) => {
      const jumpKeys = [
        Phaser.Input.Keyboard.KeyCodes.SPACE,
        Phaser.Input.Keyboard.KeyCodes.UP,
        Phaser.Input.Keyboard.KeyCodes.W,
      ];
      if (jumpKeys.includes(event.keyCode)) this.releaseJump();
    });
  }

  queueJump(fromTouch = false) {
    if (!this.running || this.paused) return;
    this.jumpBufferedUntil = this.time.now + PLAYER_CONFIG.jumpBufferMs;
    if (fromTouch) this.touchInput.jump = true;
  }

  isJumpHeld() {
    return (
      this.touchInput.jump ||
      this.keys.space.isDown ||
      this.keys.up.isDown ||
      this.keys.w.isDown
    );
  }

  releaseJump(fromTouch = false) {
    if (fromTouch) this.touchInput.jump = false;
    if (!this.isJumpHeld() && this.player.body.velocity.y < 0) {
      this.player.setVelocityY(this.player.body.velocity.y * PLAYER_CONFIG.jumpCutoff);
    }
  }

  startRun() {
    this.physics.world.resume();
    this.isRewinding = false;
    this.autoRewinding = false;
    this.autoRewindTarget = null;
    ui.gameCanvas.classList.remove("rewinding");
    this.player.setPosition(PLAYER_CONFIG.spawn.x, PLAYER_CONFIG.spawn.y);
    this.player.setVelocity(0, 0);
    this.player.setFlipX(false);
    this.jumpBufferedUntil = 0;
    this.lastGroundedAt = -Infinity;
    this.touchInput.left = false;
    this.touchInput.right = false;
    this.touchInput.jump = false;
    this.touchInput.rewind = false;
    this.movementHistory = [];
    this.historySampleElapsedMs = 0;
    this.runElapsedMs = 0;
    this.rewindHistory = [];
    this.rewindSampleElapsedMs = 0;
    this.rewindCharge = 100;
    this.createCollectibles();
    this.collected = 0;
    this.score = 0;
    this.lives = 3;
    this.invulnerableUntil = 0;
    this.checkpointX = PLAYER_CONFIG.spawn.x;
    this.checkpointReached = false;
    this.running = true;
    this.paused = false;
    this.finished = false;
    this.cameras.main.scrollX = 0;
    this.registry.set("playerMovementHistory", this.movementHistory);
    this.recordMovementSample();
    this.captureRewindSnapshot();
    ui.pauseIcon.textContent = "Ⅱ";
    ui.overlay.classList.add("hidden");
    updateHud(this);
  }

  togglePause() {
    if (!this.running || this.finished) return;
    if (this.isRewinding) this.stopRewind();
    this.paused = !this.paused;
    ui.pauseIcon.textContent = this.paused ? "▶" : "Ⅱ";
    if (this.paused) {
      this.physics.world.pause();
      showOverlay(
        "TAKE YOUR TIME",
        "Catch your<br /><em>breath.</em>",
        "Your adventure is paused. Pick up where you left off when you're ready.",
        "KEEP EXPLORING",
      );
    } else {
      this.physics.world.resume();
      ui.overlay.classList.add("hidden");
    }
  }

  collectShard(_player, shard) {
    if (!shard.active) return;
    shard.disableBody(true, true);
    this.collected += 1;
    this.score += 100;
    updateHud(this);
  }

  recordMovementSample() {
    const sample = {
      elapsedMs: Math.round(this.runElapsedMs),
      x: this.player.x,
      y: this.player.y,
      velocityX: this.player.body.velocity.x,
      velocityY: this.player.body.velocity.y,
      grounded: this.player.body.blocked.down || this.player.body.touching.down,
      facing: this.player.flipX ? -1 : 1,
    };
    this.movementHistory.push(sample);
    if (this.movementHistory.length > PLAYER_CONFIG.historyMaxSamples) {
      this.movementHistory.shift();
    }
    this.events.emit("player-movement-sample", sample);
  }

  captureRewindSnapshot() {
    const snapshot = {
      x: this.player.x,
      y: this.player.y,
      velocityX: this.player.body.velocity.x,
      velocityY: this.player.body.velocity.y,
      accelerationX: this.player.body.acceleration.x,
      gravityY: this.player.body.gravity.y,
      flipX: this.player.flipX,
      score: this.score,
      lives: this.lives,
      collected: this.collected,
      checkpointX: this.checkpointX,
      checkpointReached: this.checkpointReached,
      invulnerableMs: Math.max(0, this.invulnerableUntil - this.time.now),
      grounded: this.player.body.blocked.down || this.player.body.touching.down,
      shards: this.shardGroup.getChildren().map((shard) => ({
        active: shard.active,
        x: shard.x,
        y: shard.y,
      })),
    };

    this.rewindHistory.push(snapshot);
    const maxSnapshots = Math.ceil(
      REWIND_CONFIG.bufferSeconds * 1000 / REWIND_CONFIG.sampleIntervalMs,
    ) + 1;
    if (this.rewindHistory.length > maxSnapshots) this.rewindHistory.shift();
  }

  startRewind(automatic = false) {
    this.isRewinding = true;
    this.autoRewinding = automatic;
    this.physics.world.pause();
    this.tweens.killTweensOf(this.player);
    this.player.setAlpha(1);
    ui.gameCanvas.classList.add("rewinding");
  }

  stopRewind() {
    if (this.autoRewinding) this.invulnerableUntil = this.time.now + 900;
    this.isRewinding = false;
    this.autoRewinding = false;
    this.autoRewindTarget = null;
    this.physics.world.resume();
    ui.gameCanvas.classList.remove("rewinding");
  }

  restoreRewindSnapshot(snapshot) {
    this.player.body.reset(snapshot.x, snapshot.y);
    this.player.setVelocity(snapshot.velocityX, snapshot.velocityY);
    this.player.setAccelerationX(snapshot.accelerationX);
    this.player.setGravityY(snapshot.gravityY);
    this.player.setFlipX(snapshot.flipX);
    this.score = snapshot.score;
    this.lives = snapshot.lives;
    this.collected = snapshot.collected;
    this.checkpointX = snapshot.checkpointX;
    this.checkpointReached = snapshot.checkpointReached;
    this.invulnerableUntil = this.time.now + snapshot.invulnerableMs;
    this.lastGroundedAt = snapshot.grounded ? this.time.now : -Infinity;
    this.jumpBufferedUntil = 0;
    this.player.setAlpha(1);

    this.shardGroup.getChildren().forEach((shard, index) => {
      const shardSnapshot = snapshot.shards[index];
      if (shardSnapshot.active) {
        shard.enableBody(true, shardSnapshot.x, shardSnapshot.y, true, true);
        shard.body.setAllowGravity(false);
        shard.body.setCircle(11);
      } else {
        shard.disableBody(true, true);
      }
    });

    updateHud(this);
  }

  rewindStep(dt) {
    if (this.rewindCharge <= 0 || this.rewindHistory.length < 2) {
      this.stopRewind();
      return;
    }

    this.rewindCharge = Math.max(
      0,
      this.rewindCharge - REWIND_CONFIG.chargeDrainPerSecond * dt,
    );
    this.rewindHistory.pop();
    const snapshot = this.rewindHistory[this.rewindHistory.length - 1];
    this.restoreRewindSnapshot(snapshot);
    if (this.autoRewinding && snapshot === this.autoRewindTarget) this.stopRewind();
  }

  startAutoRewindAfterFall() {
    if (this.rewindCharge <= 0 || this.rewindHistory.length < 2) return false;

    for (let index = this.rewindHistory.length - 2; index >= 0; index -= 1) {
      const snapshot = this.rewindHistory[index];
      const overlapsHazard = hazards.some((hazard) => {
        const left = snapshot.x - PLAYER_CONFIG.body.width / 2;
        const right = snapshot.x + PLAYER_CONFIG.body.width / 2;
        return right > hazard.x && left < hazard.x + hazard.width;
      });
      if (snapshot.grounded && snapshot.y <= HEIGHT && !overlapsHazard) {
        this.autoRewindTarget = snapshot;
        this.startRewind(true);
        return true;
      }
    }

    return false;
  }

  canHitHazard() {
    return this.running && !this.paused && this.time.now >= this.invulnerableUntil;
  }

  hitHazard() {
    if (!this.canHitHazard()) return;
    this.invulnerableUntil = this.time.now + 900;
    if (this.startAutoRewindAfterFall()) return;
    this.respawn();
    if (this.running) {
      this.tweens.add({
        targets: this.player,
        alpha: 0.35,
        duration: 90,
        yoyo: true,
        repeat: 4,
        onComplete: () => this.player.setAlpha(1),
      });
    }
  }

  respawn() {
    this.lives -= 1;
    if (this.lives <= 0) {
      this.running = false;
      this.finished = true;
      this.physics.world.pause();
      showOverlay(
        "ADVENTURE PAUSED",
        "Every fall<br /><em>is a lesson.</em>",
        `You gathered ${this.collected} time shards. Ready to try once more?`,
        "TRY AGAIN",
      );
    } else {
      this.player.setPosition(this.checkpointX, PLAYER_CONFIG.spawn.y);
      this.player.setVelocity(0, 0);
      this.jumpBufferedUntil = 0;
      this.lastGroundedAt = -Infinity;
      this.touchInput.jump = false;
    }
    updateHud(this);
  }

  completeLevel() {
    if (!this.running) return;
    this.running = false;
    this.finished = true;
    this.score += this.lives * 50;
    this.physics.world.pause();
    showOverlay(
      "WORLD 01 COMPLETE",
      "You found<br /><em>your way.</em>",
      `You collected ${this.collected} of 12 time shards and earned ${formatScore(this.score)} points.`,
      "PLAY AGAIN",
    );
    updateHud(this);
  }

  update(_time, delta) {
    if (!this.running || this.paused) return;
    const dt = Math.min(delta / 1000, 0.032);
    this.runElapsedMs += dt * 1000;
    const rewindHeld = this.keys.rewind.isDown || this.touchInput.rewind;
    if (rewindHeld && this.rewindCharge > 0 && this.rewindHistory.length > 1) {
      if (!this.isRewinding) this.startRewind();
      this.rewindStep(dt);
      return;
    }
    if (this.autoRewinding) {
      this.rewindStep(dt);
      return;
    }
    if (this.isRewinding) this.stopRewind();

    this.rewindCharge = Math.min(
      100,
      this.rewindCharge + REWIND_CONFIG.chargeRechargePerSecond * dt,
    );
    this.historySampleElapsedMs += dt * 1000;
    const left = this.keys.left.isDown || this.keys.a.isDown || this.touchInput.left;
    const right = this.keys.right.isDown || this.keys.d.isDown || this.touchInput.right;
    const direction = Number(right) - Number(left);
    this.player.setAccelerationX(direction * PLAYER_CONFIG.moveAcceleration);
    if (right) this.player.setFlipX(false);
    else if (left) this.player.setFlipX(true);

    const jumpPressed =
      Phaser.Input.Keyboard.JustDown(this.keys.space) ||
      Phaser.Input.Keyboard.JustDown(this.keys.up) ||
      Phaser.Input.Keyboard.JustDown(this.keys.w);
    if (jumpPressed) this.queueJump();

    const grounded = this.player.body.blocked.down || this.player.body.touching.down;
    if (grounded) this.lastGroundedAt = this.time.now;

    const jumpBuffered = this.time.now <= this.jumpBufferedUntil;
    const withinCoyoteTime = this.time.now - this.lastGroundedAt <= PLAYER_CONFIG.coyoteTimeMs;
    if (jumpBuffered && withinCoyoteTime) {
      this.player.setVelocityY(PLAYER_CONFIG.jumpVelocity);
      this.jumpBufferedUntil = 0;
      this.lastGroundedAt = -Infinity;
      if (!this.isJumpHeld()) {
        this.player.setVelocityY(this.player.body.velocity.y * PLAYER_CONFIG.jumpCutoff);
      }
    }
    const risingWithJumpHeld = this.player.body.velocity.y < 0 && this.isJumpHeld();
    this.player.setGravityY(
      risingWithJumpHeld ? PLAYER_CONFIG.gravity.rising : PLAYER_CONFIG.gravity.falling,
    );

    for (const shard of this.shardGroup.getChildren()) {
      shard.y = shard.getData("homeY") + Math.sin(this.time.now / 300 + shard.x) * 4;
    }

    if (!this.checkpointReached && this.player.x > 1240) {
      this.checkpointX = 1260;
      this.checkpointReached = true;
    }
    if (this.player.y > HEIGHT + 100) {
      if (this.startAutoRewindAfterFall()) {
        this.rewindStep(dt);
        return;
      }
      this.respawn();
    }

    this.score += dt * 4;
    updateHud(this);
    this.rewindSampleElapsedMs += dt * 1000;
    if (this.rewindSampleElapsedMs >= REWIND_CONFIG.sampleIntervalMs) {
      this.rewindSampleElapsedMs %= REWIND_CONFIG.sampleIntervalMs;
      this.captureRewindSnapshot();
    }
    if (this.historySampleElapsedMs >= PLAYER_CONFIG.historySampleIntervalMs) {
      this.historySampleElapsedMs %= PLAYER_CONFIG.historySampleIntervalMs;
      this.recordMovementSample();
    }
  }
}

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: "gameCanvas",
  width: WIDTH,
  height: HEIGHT,
  backgroundColor: "#a9c8c0",
  pixelArt: false,
  antialias: true,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  physics: {
    default: "arcade",
    arcade: {
      gravity: { y: 0 },
      debug: false,
    },
  },
  scene: [PlatformScene],
});

ui.startButton.addEventListener("click", () => {
  if (platformScene?.paused) platformScene.togglePause();
  else platformScene?.startRun();
});
document.getElementById("pauseButton").addEventListener("click", () => platformScene?.togglePause());

document.querySelectorAll("[data-control]").forEach((button) => {
  const control = button.dataset.control;
  const release = () => {
    if (control !== "jump" && platformScene?.touchInput) platformScene.touchInput[control] = false;
  };
  button.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    if (!platformScene?.keys) return;
    if (control === "jump") {
      platformScene.queueJump(true);
    } else {
      platformScene.touchInput[control] = true;
    }
    button.setPointerCapture(event.pointerId);
  });
  const releaseControl = (event) => {
    release();
    if (control === "jump") platformScene?.releaseJump(true);
    if (event?.pointerId !== undefined && button.hasPointerCapture(event.pointerId)) {
      button.releasePointerCapture(event.pointerId);
    }
  };
  button.addEventListener("pointerup", releaseControl);
  button.addEventListener("pointercancel", releaseControl);
  button.addEventListener("lostpointercapture", () => {
    release();
    if (control === "jump") platformScene?.releaseJump(true);
  });
});

window.addEventListener("blur", () => {
  if (platformScene?.running && !platformScene.paused) platformScene.togglePause();
});
