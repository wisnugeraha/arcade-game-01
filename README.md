[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/wisnugeraha/arcade-game-01/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/wisnugeraha/arcade-game-01/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

# Lumen Rush — Neon Arcade

A complete original arcade game for make.fun `best-arcade-game-20261201-2000`. It runs in a
desktop browser from static files, offline, with keyboard and mouse. No external assets:
every image is drawn with canvas code and every sound is synthesized with WebAudio.

## The game

Pilot your light-ship through a neon asteroid field. Collect glowing lumen orbs for points —
chain them fast and your combo multiplier climbs to x8. Skim past an asteroid or a mine
without touching it and the graze pays bonus points. Touch one and you lose a life (you
have 3) — and the game always tells you what killed you. Clear a wave's orbs and the next
wave is faster, denser and worth a bigger bonus. One rule learned in ten seconds, a hundred
waves to master.

## Controls

- **WASD / arrow keys** — fly
- **Hold the mouse button** — steer toward the pointer
- **Space / click** — dash (short burst of speed, with a cooldown ring)
- **P / Esc** — pause
- **M** — mute / unmute
- **Enter / Space / click** — start and restart instantly

## Features

- HUD: score at the top centre, lives as little ships in the top-left corner, wave number
  and orb progress top-right, live combo meter with a draining timer bar
- Title screen, pause screen and a **GAME OVER** screen showing the **FINAL SCORE**,
  the cause of death (asteroid or mine), wave reached, best combo and grazes
- Difficulty ramps wave by wave: more asteroids (5 + 2 per wave) and mines (2 + 1 per wave),
  faster asteroids, more orbs to clear per wave
- Risk-reward scoring: orbs pay 100 x combo, grazes pay 25 x combo, wave-clear bonus is
  500 x the wave number; losing a life resets the combo
- Neon look: glowing orbs with sparkle ticks, jagged spinning asteroids with warning glow,
  pulsing spiked mines, a light-ship with an engine flame and a fading trail, nebulae,
  twinkling starfield and a drifting grid
- Synthesized WebAudio: pickup chimes that climb in pitch with the combo, graze whooshes,
  dash sweeps, explosion hits, wave-clear arpeggios, a lose jingle, and a quiet synthwave
  arpeggio loop (M to mute)
- Best score saved in `localStorage`
- Deterministic seeded runs: `?seed=N`, and `?shot=start|play|wave|over` stages a scene
  for screenshots (sets `window.__shotReady`)

## Play it

```sh
node serve.ts   # then open http://localhost:8080
```

Or serve `game/` with any static file server and open `game/index.html`.

## Layout

- `main.ts` — the make.fun program: validates the whole entry (game tree, no-network
  rule, module graph, arcade constants, screenshots by magic bytes, shots.json,
  scorer caps) and only then copies `game/` and `screenshots/` to the output and writes
  `dossier.json`
- `vendor/makefun-game.ts` — vendored make.fun library, unchanged from the kit
- `game/` — the playable game (`index.html` + `src/*.js`, ES modules, no libraries)
- `screenshots/` — real renders of the game's own code
- `serve.ts` — tiny local static server for development
