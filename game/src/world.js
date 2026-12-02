// LUMEN REEF — the reef itself: orbs, mines, eels, particles and waves.
// One job: hold the things in the water, move them, and report what
// happened (collect / hit / near-miss / wave clear) as events. It never
// draws anything and never decides the score.
import {
  VIEW_W, VIEW_H, ORBS_PER_WAVE, PLAYER_RADIUS,
} from './config.js';

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randRange(rng, min, max) {
  return min + rng() * (max - min);
}

export class Orb {
  constructor(rng) {
    this.x = randRange(rng, 70, VIEW_W - 70);
    this.y = randRange(rng, 90, VIEW_H - 90);
    this.r = randRange(rng, 10, 13);
    this.baseY = this.y;
    this.phase = rng() * Math.PI * 2;
    this.taken = false;
  }
}

export class Mine {
  constructor(rng, wave) {
    this.x = randRange(rng, 90, VIEW_W - 90);
    this.y = randRange(rng, 110, VIEW_H - 110);
    this.r = randRange(rng, 16, 22);
    const speed = randRange(rng, 12, 26) + wave * 2;
    const a = rng() * Math.PI * 2;
    this.vx = Math.cos(a) * speed;
    this.vy = Math.sin(a) * speed;
    this.phase = rng() * Math.PI * 2;
    this.nearMissed = false;
  }
}

export class Eel {
  constructor(rng, wave) {
    this.dir = rng() < 0.5 ? 1 : -1;
    this.x = this.dir === 1 ? -140 : VIEW_W + 140;
    this.baseY = randRange(rng, 110, VIEW_H - 110);
    this.y = this.baseY;
    this.speed = randRange(rng, 90, 150) + wave * 14;
    this.len = randRange(rng, 120, 170);
    this.amp = randRange(rng, 26, 48);
    this.phase = rng() * Math.PI * 2;
    this.r = 15;
  }
}

export class Particle {
  constructor(x, y, color) {
    const a = Math.random() * Math.PI * 2;
    const s = 60 + Math.random() * 220;
    this.x = x;
    this.y = y;
    this.vx = Math.cos(a) * s;
    this.vy = Math.sin(a) * s;
    this.life = 0;
    this.maxLife = 0.5 + Math.random() * 0.5;
    this.color = color;
    this.size = 2 + Math.random() * 4;
  }
}

export class World {
  constructor(seed) {
    this.rng = mulberry32(seed);
    this.orbs = [];
    this.mines = [];
    this.eels = [];
    this.particles = [];
    this.time = 0;
    // Decorative reef ridges, fixed per seed so every frame agrees.
    this.ridges = [];
    for (let ridge = 0; ridge < 3; ridge++) {
      const pts = [];
      const base = VIEW_H - 30 - ridge * 46;
      for (let x = -40; x <= VIEW_W + 40; x += 64) {
        pts.push({ x, y: base - this.rng() * (26 + ridge * 18) });
      }
      this.ridges.push(pts);
    }
    this.corals = [];
    for (let i = 0; i < 26; i++) {
      this.corals.push({
        x: randRange(this.rng, 20, VIEW_W - 20),
        y: VIEW_H - randRange(this.rng, 0, 90),
        h: randRange(this.rng, 26, 74),
        hue: this.rng(),
      });
    }
  }

  startWave(n) {
    this.orbs = [];
    this.mines = [];
    this.eels = [];
    const orbCount = Math.min(ORBS_PER_WAVE + (n - 1) * 2, 26);
    for (let i = 0; i < orbCount; i++) this.orbs.push(new Orb(this.rng));
    const mineCount = Math.min(4 + n * 2, 18);
    for (let i = 0; i < mineCount; i++) this.mines.push(new Mine(this.rng, n));
    const eelCount = Math.min(1 + Math.floor(n / 2), 5);
    for (let i = 0; i < eelCount; i++) this.eels.push(new Eel(this.rng, n));
    return orbCount;
  }

  burst(x, y, color, count) {
    for (let i = 0; i < count; i++) this.particles.push(new Particle(x, y, color));
  }

  update(dt, player, events) {
    this.time += dt;
    for (const orb of this.orbs) {
      orb.y = orb.baseY + Math.sin(this.time * 2 + orb.phase) * 6;
    }
    for (const mine of this.mines) {
      mine.x += mine.vx * dt;
      mine.y += mine.vy * dt;
      if (mine.x < mine.r + 8 || mine.x > VIEW_W - mine.r - 8) mine.vx *= -1;
      if (mine.y < 70 + mine.r || mine.y > VIEW_H - mine.r - 8) mine.vy *= -1;
      mine.x = Math.max(mine.r + 8, Math.min(VIEW_W - mine.r - 8, mine.x));
      mine.y = Math.max(70 + mine.r, Math.min(VIEW_H - mine.r - 8, mine.y));
    }
    for (const eel of this.eels) {
      eel.x += eel.dir * eel.speed * dt;
      eel.y = eel.baseY + Math.sin(this.time * 2.2 + eel.phase) * eel.amp;
      if (eel.dir === 1 && eel.x - eel.len > VIEW_W + 60) {
        eel.x = -160;
        eel.baseY = randRange(this.rng, 110, VIEW_H - 110);
      }
      if (eel.dir === -1 && eel.x + eel.len < -60) {
        eel.x = VIEW_W + 160;
        eel.baseY = randRange(this.rng, 110, VIEW_H - 110);
      }
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.98;
      p.vy *= 0.98;
      if (p.life >= p.maxLife) this.particles.splice(i, 1);
    }
    if (!player || !player.alive) return;

    const px = player.x;
    const py = player.y;
    const pr = PLAYER_RADIUS;

    for (const orb of this.orbs) {
      if (orb.taken) continue;
      const dx = orb.x - px;
      const dy = orb.y - py;
      if (dx * dx + dy * dy < (pr + orb.r + 6) * (pr + orb.r + 6)) {
        orb.taken = true;
        events.push({ type: 'collect', x: orb.x, y: orb.y });
      }
    }
    if (player.invulnUntil > this.time) return;
    for (const mine of this.mines) {
      const dx = mine.x - px;
      const dy = mine.y - py;
      const d = Math.hypot(dx, dy);
      if (d < pr + mine.r - 2) {
        events.push({ type: 'hit', x: px, y: py });
        return;
      }
      if (!mine.nearMissed && d < pr + mine.r + 48) {
        mine.nearMissed = true;
        events.push({ type: 'nearMiss', x: px, y: py });
      } else if (mine.nearMissed && d > pr + mine.r + 130) {
        mine.nearMissed = false;
      }
    }
    for (const eel of this.eels) {
      // The eel is a swimming ribbon: test the head, middle and tail.
      for (let s = 0; s <= 1; s += 0.5) {
        const ex = eel.x - eel.dir * s * eel.len;
        const ey = eel.y + Math.sin(this.time * 2.2 + eel.phase - s * 2.4) * eel.amp * 0.5;
        const dx = ex - px;
        const dy = ey - py;
        if (dx * dx + dy * dy < (pr + eel.r - 4) * (pr + eel.r - 4)) {
          events.push({ type: 'hit', x: px, y: py });
          return;
        }
      }
    }
  }

  orbsLeft() {
    let n = 0;
    for (const o of this.orbs) if (!o.taken) n++;
    return n;
  }
}

// Deterministic demo pilot for the screenshot poses: steer at the nearest
// orb, flinch away from close mines, dash when one is right on top of us.
// The game itself never calls this — only ?shot= play states do.
export function autopilotInput(world, player) {
  let tx = null;
  let ty = null;
  let best = Infinity;
  for (const orb of world.orbs) {
    if (orb.taken) continue;
    const d = (orb.x - player.x) ** 2 + (orb.y - player.y) ** 2;
    if (d < best) {
      best = d;
      tx = orb.x;
      ty = orb.y;
    }
  }
  let ax = 0;
  let ay = 0;
  if (tx !== null) {
    const d = Math.max(1, Math.hypot(tx - player.x, ty - player.y));
    ax = (tx - player.x) / d;
    ay = (ty - player.y) / d;
  }
  let dash = false;
  for (const mine of world.mines) {
    const dx = player.x - mine.x;
    const dy = player.y - mine.y;
    const d = Math.hypot(dx, dy);
    if (d < 150) {
      const w = (150 - d) / 150;
      ax += (dx / Math.max(1, d)) * w * 1.6;
      ay += (dy / Math.max(1, d)) * w * 1.6;
      if (d < 95) dash = true;
    }
  }
  const len = Math.hypot(ax, ay) || 1;
  return { x: ax / len, y: ay / len, dash };
}
