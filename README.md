# TUMBLEYARD — 14-material physics sandbox

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/Vallneedmoney/physics-sandbox-entry/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/Vallneedmoney/physics-sandbox-entry/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

A physics sandbox game built for the [make.fun](https://make.fun) bounty
**Make the best physics sandbox game** (`best-physics-sandbox-game-20261129-0300`).

Build it, break it, launch it. TUMBLEYARD is a 2D physics sandbox with a
custom verlet engine (no libraries): 14 materials, 10 tools, and 3 scored
challenges on top of free play.

- **14 materials** — wood beam, steel beam, stone block, glass pane, rubber
  ball, bowling ball, TNT crate, balloon, rope, wheel, spring, magnet, ice
  block, sandbag. Each has its own density, friction, bounce and breaking
  strain; joints glow red as stress rises, then snap.
- **10 tools** — build beam, spawn ball, grab/drag, erase, weld pin, rotate,
  wind gust, earthquake, gravity flip, cannon. Plus pause, slow-mo, reset,
  clear and undo.
- **3 scored challenges** — TOWER (tallest tower that survives 10 s + a
  magnitude-7 quake), BRIDGE (span the 6 m gap, drive the cart across),
  DEMOLITION (flatten the fortress with 3 cannon shots). Best scores saved.
- **Feel** — procedural textures (wood grain, steel rivets, stone speckle,
  glass shine), dust/splinter/spark particles, screen shake, trajectory
  dots, and synthesized WebAudio thuds, cracks and booms. No assets, no
  network at runtime.

## Play

Open `game/index.html` in a desktop browser (or serve `game/` with any
static server — `node serve.ts` puts it on http://localhost:8080). Keyboard
1–9/0 picks tools, mouse builds. Press Space to pause, R to reset.

## Layout

- `main.ts` — the hand-in program: copies `game/` + `screenshots/` to
  `/output` and writes `dossier.json` (Node 22, standard library only).
- `game/` — the playable game as static files: `index.html` + ES modules
  under `game/src/`, one file per job.
- `screenshots/` — 4 real renders of the game's own code.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.
