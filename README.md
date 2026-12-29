# Time Jump

A side-scrolling platform adventure powered by Phaser 3 and Vite.

The player uses an editable SVG sprite in `assets/player.svg`. Sprite size,
collision bounds, movement speed, jump velocity, fall speed, gravity, and spawn
position are configured together in `PLAYER_CONFIG` in `game.js`.
Jump input is buffered briefly, allows a small coyote-time window after leaving
a platform, and supports variable jump height by releasing the jump button early.
Player gravity is applied by Arcade Physics, with separate rising and falling
gravity values; falling is capped at the configured maximum speed. Platforms
use one-way landing collisions, so the player can jump up through a platform
and land on it while falling.
Fixed thorn patches act as hazards: touching one costs a life and returns the
player to the latest checkpoint, with a brief invulnerability window.
The Phaser scene keeps a rolling, in-memory movement history sampled every
100 ms (up to 600 samples). Samples include elapsed time, position, velocity,
grounded state, and facing; they are available as `scene.movementHistory` and
through the Phaser registry key `playerMovementHistory`. The scene also emits
`player-movement-sample` for each sample.
Hold **R** (or the touch rewind button) to rewind up to six seconds. Rewind
restores player movement and reversible level state, including shards, score,
lives, and checkpoints. Charge drains while rewinding and recharges during play.
A failed jump that hits a thorn or falls out of the level automatically rewinds
to the most recent safe landing when charge and history are available; otherwise
the normal life-loss and respawn behavior applies.

## Setup

Requires Node.js 18 or newer.

```sh
npm install
npm run dev
```

Open the local URL printed by Vite. Run `npm run build` to create a production build in `dist/`.

## Controls

- **Left / Right arrows** or **A / D** - Move
- **Space**, **Up arrow**, or **W** - Jump
- **Hold R** - Rewind up to six seconds (uses a charge that recharges over time)
- **P** - Pause or resume
- On touch screens, use the on-screen movement, jump, and rewind buttons
