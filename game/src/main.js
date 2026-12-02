// LUMEN REEF — the loop, the states, the scoring. One job: run the game.
// Title -> playing -> (wave clear -> next wave) -> game over -> restart.
// ?shot=title|play|wave|gameover freezes one deterministic frame for the
// screenshots instead of starting the live loop.
import {
  VIEW_W, VIEW_H, START_LIVES, PLAYER_RADIUS, PLAYER_SPEED, DASH_SPEED,
  DASH_MS, DASH_COOLDOWN_MS, INVULN_MS, COMBO_WINDOW_MS, ORB_VALUE,
  NEAR_MISS_VALUE, WAVE_CLEAR_BONUS, PALETTE,
} from './config.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';
import { World, autopilotInput } from './world.js';
import { Renderer } from './render.js';

const params = new URLSearchParams(window.location.search);
const SHOT = params.get('shot');
const FIXED_DT = 1 / 60;

function loadBest() {
  try {
    return Number(window.localStorage.getItem('lumen-reef-best') ?? 0) || 0;
  } catch {
    return 0;
  }
}

function saveBest(best) {
  try {
    window.localStorage.setItem('lumen-reef-best', String(best));
  } catch {
    /* storage unavailable on the hosted page — best stays in memory */
  }
}

class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.input = new Input(canvas);
    this.sounds = new SoundBank();
    this.world = new World(20261201);
    this.renderer = new Renderer(canvas);
    this.state = 'title';
    this.paused = false;
    this.score = 0;
    this.best = loadBest();
    this.newBest = false;
    this.lives = START_LIVES;
    this.wave = 1;
    this.waveTotal = this.world.startWave(1);
    this.combo = 1;
    this.comboTimer = 0;
    this.lastCollectAt = -99;
    this.orbsCollected = 0;
    this.banner = '';
    this.bannerSub = '';
    this.bannerT = 99;
    this.clearing = false;
    this.clearTimer = 0;
    this.shake = 0;
    this.player = this.freshPlayer();
  }

  freshPlayer() {
    return {
      x: VIEW_W / 2,
      y: VIEW_H / 2 + 40,
      vx: 0,
      vy: 0,
      angle: -Math.PI / 2,
      alive: true,
      invulnUntil: 0,
      dashUntil: 0,
      dashCooldownUntil: 0,
    };
  }

  dashReadyFrac() {
    const now = this.world.time;
    const until = this.player.dashCooldownUntil;
    if (until <= now) return 1;
    const total = DASH_COOLDOWN_MS / 1000;
    return Math.max(0, Math.min(1, 1 - (until - now) / total));
  }

  startGame(seed = Date.now() % 2147483647) {
    this.world = new World(seed);
    this.score = 0;
    this.lives = START_LIVES;
    this.wave = 1;
    this.combo = 1;
    this.comboTimer = 0;
    this.lastCollectAt = -99;
    this.orbsCollected = 0;
    this.newBest = false;
    this.clearing = false;
    this.shake = 0;
    this.waveTotal = this.world.startWave(1);
    this.banner = 'WAVE 01';
    this.bannerSub = '';
    this.bannerT = 0;
    this.player = this.freshPlayer();
    this.state = 'playing';
    this.paused = false;
    this.sounds.ensure();
    this.sounds.startMusic();
  }

  gameOver() {
    this.state = 'over';
    this.newBest = this.score > this.best;
    if (this.newBest) {
      this.best = this.score;
      saveBest(this.best);
    }
    this.sounds.gameOver();
    this.sounds.stopMusic();
  }

  nextWave() {
    this.wave += 1;
    this.waveTotal = this.world.startWave(this.wave);
    this.orbsCollected = 0;
    this.clearing = false;
    this.banner = `WAVE ${String(this.wave).padStart(2, '0')}`;
    this.bannerSub = '';
    this.bannerT = 0;
  }

  handleKeys() {
    const inp = this.input;
    if (inp.wasPressed('KeyM')) this.sounds.setMuted(!this.sounds.muted);
    if (this.state === 'title') {
      if (inp.wasPressed('Enter') || inp.wasPressed('Space') || inp.consumeClick()) {
        this.startGame();
      }
      return;
    }
    if (this.state === 'over') {
      if (inp.wasPressed('KeyR') || inp.consumeClick()) this.startGame();
      return;
    }
    if (inp.wasPressed('KeyP')) this.paused = !this.paused;
  }

  update(dt, override = null) {
    if (this.state !== 'playing') {
      // Title and game-over screens keep the water moving behind them.
      this.world.update(dt, null, []);
      if (this.bannerT < 99) this.bannerT += dt;
      return;
    }
    if (this.paused) return;
    const t = this.world.time;
    const p = this.player;
    const dir = override ? { x: override.x, y: override.y } : this.input.axis();
    const wantDash = override ? override.dash : this.input.dashPressed();
    if (wantDash && t >= p.dashCooldownUntil) {
      p.dashUntil = t + DASH_MS / 1000;
      p.dashCooldownUntil = t + DASH_COOLDOWN_MS / 1000;
      p.invulnUntil = Math.max(p.invulnUntil, p.dashUntil);
      const bx = dir.x !== 0 || dir.y !== 0 ? dir.x : Math.cos(p.angle);
      const by = dir.x !== 0 || dir.y !== 0 ? dir.y : Math.sin(p.angle);
      p.vx = bx * DASH_SPEED;
      p.vy = by * DASH_SPEED;
      this.sounds.dash();
    }
    const dashing = t < p.dashUntil;
    if (!dashing) {
      p.vx = dir.x * PLAYER_SPEED;
      p.vy = dir.y * PLAYER_SPEED;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.x < 30) { p.x = 30; p.vx = 0; }
    if (p.x > VIEW_W - 30) { p.x = VIEW_W - 30; p.vx = 0; }
    if (p.y < 76) { p.y = 76; p.vy = 0; }
    if (p.y > VIEW_H - 30) { p.y = VIEW_H - 30; p.vy = 0; }
    if (p.vx !== 0 || p.vy !== 0) {
      const target = Math.atan2(p.vy, p.vx);
      let diff = target - p.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      p.angle += diff * Math.min(1, dt * 14);
    }

    const events = [];
    this.world.update(dt, p, events);
    for (const e of events) this.handleEvent(e);

    if (this.bannerT < 99) this.bannerT += dt;
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 1.8);
    if (this.comboTimer > 0) {
      this.comboTimer -= dt * 1000;
      if (this.comboTimer <= 0) this.combo = 1;
    }
    if (this.clearing) {
      this.clearTimer -= dt;
      if (this.clearTimer <= 0) this.nextWave();
    }
  }

  handleEvent(e) {
    if (e.type === 'collect') {
      const now = this.world.time;
      if (now - this.lastCollectAt <= COMBO_WINDOW_MS / 1000) this.combo += 1;
      else this.combo = 1;
      this.lastCollectAt = now;
      this.comboTimer = COMBO_WINDOW_MS;
      this.score += ORB_VALUE * this.combo;
      this.orbsCollected += 1;
      this.sounds.collect(this.combo);
      this.world.burst(e.x, e.y, PALETTE.gold, 10);
      if (this.world.orbsLeft() === 0 && !this.clearing) {
        const bonus = WAVE_CLEAR_BONUS + this.wave * 25;
        this.score += bonus;
        this.banner = 'WAVE CLEAR';
        this.bannerSub = `+${bonus} BONUS`;
        this.bannerT = 0;
        this.clearing = true;
        this.clearTimer = 1.6;
        this.sounds.waveClear();
      }
    } else if (e.type === 'nearMiss') {
      this.score += NEAR_MISS_VALUE;
      this.sounds.nearMiss();
      this.world.burst(e.x, e.y, PALETTE.sky, 6);
    } else if (e.type === 'hit') {
      this.lives -= 1;
      this.combo = 1;
      this.comboTimer = 0;
      this.shake = 1;
      this.sounds.hit();
      this.world.burst(e.x, e.y, PALETTE.danger, 26);
      this.player.invulnUntil = this.world.time + INVULN_MS / 1000;
      if (this.lives <= 0) {
        this.player.alive = false;
        this.gameOver();
      }
    }
  }

  run() {
    let last = performance.now();
    const loop = (now) => {
      const dt = Math.min(0.033, (now - last) / 1000);
      last = now;
      this.handleKeys();
      if (!this.paused) this.update(dt);
      this.renderer.draw(this);
      this.input.endFrame();
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
}

function simulate(game, seconds) {
  const steps = Math.round(seconds * 60);
  for (let i = 0; i < steps; i++) {
    const ap = autopilotInput(game.world, game.player);
    game.update(FIXED_DT, ap);
  }
  game.banner = '';
  game.bannerSub = '';
  game.bannerT = 99;
}

const canvas = document.getElementById('reef');
const game = new Game(canvas);

if (SHOT) {
  // Deterministic frozen frames for the screenshots. No loop, no audio.
  if (SHOT === 'play') {
    game.startGame(20261201);
    simulate(game, 8);
  } else if (SHOT === 'wave') {
    game.startGame(20261201);
    game.wave = 4;
    game.waveTotal = game.world.startWave(4);
    game.orbsCollected = 0;
    simulate(game, 5);
  } else if (SHOT === 'gameover') {
    game.startGame(20261201);
    simulate(game, 5);
    game.score = 1870;
    game.lives = 0;
    game.player.alive = false;
    game.state = 'over';
    game.newBest = true;
    game.best = 1870;
  }
  // 'title' needs nothing: the game already sits on its title screen.
  game.renderer.draw(game);
} else {
  game.run();
}
