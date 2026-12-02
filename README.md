[![LUMEN REEF — best arcade game](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/c/best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/Kopler12/lumen-reef-dash/rank.svg)](https://make.fun/c/best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/Kopler12/lumen-reef-dash/reward.svg)](https://make.fun/c/best-arcade-game-20261201-2000)

# LUMEN REEF — a neon reef arcade dash

Pilot a glow-manta through a living neon reef. Gobble light orbs to score,
thread the gap past spiked mines and hunting eels, and chain pickups into a
combo — the closer you brush death, the more it pays. Every wave the reef
gets denser, faster, and hungrier. Three lives. No mercy. Instant restarts.

## How to play

- **Move** — WASD or arrow keys. The manta answers in the same frame.
- **Dash** — Space or mouse click. A burst of speed with a blink of
  invulnerability. 1.1 s cooldown, so spend it like it matters.
- **Score** — orbs are worth 10 × your combo. Pickups inside 2.6 s of each
  other raise the combo. Skim a mine without touching it for a +25 risk bonus.
- **Waves** — clear every orb in the wave for a wave bonus, then the next
  wave spawns more mines and faster eels.
- **Lives** — three hearts, top left. A hit costs one and shatters your
  combo. **P** pauses, **M** mutes, **R** restarts instantly after game over.

## Run it

Static files, no build step, no network. Serve `game/` with any static
server and open `game/index.html` in desktop Chrome:

```sh
python3 -m http.server 8080 --directory game
```

`main.ts` (Node 22, standard library only) hands the entry in: it copies
`game/` and `screenshots/` to `/output` and writes `/output/dossier.json`
with `buildDossier` from `vendor/makefun-game.ts`.

## Structure

- `game/index.html` — the page: one canvas, one module script.
- `game/src/config.js` — tuning numbers and the palette.
- `game/src/audio.js` — every sound synthesized live with WebAudio.
- `game/src/input.js` — keyboard + mouse, converted to reef coordinates.
- `game/src/world.js` — the reef itself: orbs, mines, eels, particles, waves.
- `game/src/render.js` — all drawing: reef, manta, HUD, title, game over.
- `game/src/main.js` — the loop, the states, the scoring, the screenshot
  poses (`?shot=title|play|wave|gameover` freezes a deterministic frame).
- `screenshots/` — real renders of this game's own code in a browser.

Everything is original: the idea, the art (drawn in code), the sounds
(synthesized), the names. No libraries, no copied sprites, no network.

## License

MIT — see [LICENSE](LICENSE).
