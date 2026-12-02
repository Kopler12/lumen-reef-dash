// LUMEN REEF — all drawing. One job: turn a game state into a picture.
// The HUD is drawn on the canvas itself, so every screenshot carries it:
// score across the top, lives in the top-left corner, the wave number
// top-right, and game over with the final score in the middle.
import { VIEW_W, VIEW_H, PALETTE, PLAYER_RADIUS } from './config.js';

function fmt(n) {
  return n.toLocaleString('en-US');
}

function heart(ctx, x, y, s, fill) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s / 16, s / 16);
  ctx.beginPath();
  ctx.moveTo(0, 5);
  ctx.bezierCurveTo(-9, -4, -4, -11, 0, -5);
  ctx.bezierCurveTo(4, -11, 9, -4, 0, 5);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.restore();
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
  }

  draw(game) {
    const ctx = this.ctx;
    const w = game.world;
    ctx.save();
    if (game.shake > 0.01) {
      ctx.translate((Math.random() - 0.5) * game.shake * 14, (Math.random() - 0.5) * game.shake * 14);
    }
    this.drawWater(ctx, w);
    this.drawReef(ctx, w);
    this.drawOrbs(ctx, w);
    this.drawMines(ctx, w);
    this.drawEels(ctx, w);
    this.drawParticles(ctx, w);
    if (game.player.alive) this.drawManta(ctx, game);
    ctx.restore();
    this.drawHud(ctx, game);
    if (game.state === 'title') this.drawTitle(ctx, game);
    if (game.state === 'over') this.drawGameOver(ctx, game);
    if (game.paused) this.drawPaused(ctx);
    if (game.banner) this.drawBanner(ctx, game);
  }

  drawWater(ctx, w) {
    const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    g.addColorStop(0, PALETTE.water);
    g.addColorStop(1, PALETTE.deep);
    ctx.fillStyle = g;
    ctx.fillRect(-20, -20, VIEW_W + 40, VIEW_H + 40);
    // God rays.
    ctx.save();
    ctx.globalAlpha = 0.05;
    ctx.fillStyle = PALETTE.sky;
    for (let i = 0; i < 4; i++) {
      const x = 140 + i * 320 + Math.sin(w.time * 0.1 + i) * 30;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 90, 0);
      ctx.lineTo(x + 220, VIEW_H);
      ctx.lineTo(x + 40, VIEW_H);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  drawReef(ctx, w) {
    // Corals on the floor.
    for (const c of w.corals) {
      ctx.save();
      ctx.globalAlpha = 0.5;
      ctx.strokeStyle = c.hue < 0.33 ? PALETTE.coral : c.hue < 0.66 ? PALETTE.reefLight : PALETTE.mint;
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(c.x, c.y);
      ctx.quadraticCurveTo(c.x - 8, c.y - c.h * 0.6, c.x - 4, c.y - c.h);
      ctx.moveTo(c.x, c.y);
      ctx.quadraticCurveTo(c.x + 9, c.y - c.h * 0.55, c.x + 6, c.y - c.h * 0.9);
      ctx.stroke();
      ctx.restore();
    }
    // Ridges.
    for (let r = 0; r < w.ridges.length; r++) {
      const pts = w.ridges[r];
      ctx.beginPath();
      ctx.moveTo(pts[0].x, VIEW_H + 20);
      for (const p of pts) ctx.lineTo(p.x, p.y);
      ctx.lineTo(VIEW_W + 40, VIEW_H + 20);
      ctx.closePath();
      ctx.fillStyle = r === 0 ? PALETTE.reefDark : r === 1 ? '#083344' : '#052230';
      ctx.fill();
    }
  }

  drawOrbs(ctx, w) {
    for (const orb of w.orbs) {
      if (orb.taken) continue;
      const pulse = 0.75 + Math.sin(w.time * 3 + orb.phase) * 0.25;
      const g = ctx.createRadialGradient(orb.x, orb.y, 1, orb.x, orb.y, orb.r * 3.2);
      g.addColorStop(0, 'rgba(255, 209, 102, 0.9)');
      g.addColorStop(0.4, 'rgba(255, 209, 102, 0.25)');
      g.addColorStop(1, 'rgba(255, 209, 102, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(orb.x, orb.y, orb.r * 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.gold;
      ctx.beginPath();
      ctx.arc(orb.x, orb.y, orb.r * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath();
      ctx.arc(orb.x - orb.r * 0.3, orb.y - orb.r * 0.3, orb.r * 0.28, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawMines(ctx, w) {
    for (const mine of w.mines) {
      const pulse = 1 + Math.sin(w.time * 4 + mine.phase) * 0.08;
      ctx.save();
      ctx.translate(mine.x, mine.y);
      const g = ctx.createRadialGradient(0, 0, 1, 0, 0, mine.r * 2.6);
      g.addColorStop(0, 'rgba(255, 77, 77, 0.4)');
      g.addColorStop(1, 'rgba(255, 77, 77, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, mine.r * 2.6, 0, Math.PI * 2);
      ctx.fill();
      // Spikes.
      ctx.strokeStyle = PALETTE.danger;
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + mine.phase * 0.2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * mine.r * 0.7, Math.sin(a) * mine.r * 0.7);
        ctx.lineTo(Math.cos(a) * mine.r * 1.45 * pulse, Math.sin(a) * mine.r * 1.45 * pulse);
        ctx.stroke();
      }
      ctx.fillStyle = '#2a0d0d';
      ctx.beginPath();
      ctx.arc(0, 0, mine.r * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.danger;
      ctx.beginPath();
      ctx.arc(0, 0, mine.r * 0.55 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ctx.beginPath();
      ctx.arc(-mine.r * 0.25, -mine.r * 0.25, mine.r * 0.14, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  drawEels(ctx, w) {
    for (const eel of w.eels) {
      ctx.save();
      ctx.strokeStyle = '#b45cff';
      ctx.lineCap = 'round';
      ctx.shadowColor = '#b45cff';
      ctx.shadowBlur = 14;
      for (let s = 0; s <= 1.001; s += 0.08) {
        const ex = eel.x - eel.dir * s * eel.len;
        const ey = eel.y + Math.sin(w.time * 2.2 + eel.phase - s * 2.4) * eel.amp * 0.5;
        const px = eel.x - eel.dir * Math.max(0, s - 0.08) * eel.len;
        const py = eel.y + Math.sin(w.time * 2.2 + eel.phase - Math.max(0, s - 0.08) * 2.4) * eel.amp * 0.5;
        ctx.lineWidth = 13 * (1 - s * 0.55);
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(ex, ey);
        ctx.stroke();
      }
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#fff';
      const hx = eel.x;
      const hy = eel.y;
      ctx.beginPath();
      ctx.arc(hx + (eel.dir === 1 ? 4 : -4), hy - 3, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  drawParticles(ctx, w) {
    for (const p of w.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  drawManta(ctx, game) {
    const p = game.player;
    const blink = p.invulnUntil > game.world.time && Math.floor(game.world.time * 12) % 2 === 0;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    if (blink) ctx.globalAlpha = 0.35;
    ctx.shadowColor = PALETTE.mint;
    ctx.shadowBlur = 22;
    const flap = Math.sin(game.world.time * 9) * 6;
    ctx.fillStyle = PALETTE.mint;
    ctx.beginPath();
    ctx.moveTo(26, 0);
    ctx.quadraticCurveTo(6, -26 - flap, -22, -30 - flap);
    ctx.quadraticCurveTo(-10, -8, -14, 0);
    ctx.quadraticCurveTo(-10, 8, -22, 30 + flap);
    ctx.quadraticCurveTo(6, 26 + flap, 26, 0);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#0b3b34';
    ctx.beginPath();
    ctx.ellipse(4, 0, 15, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#06231f';
    ctx.beginPath();
    ctx.arc(14, -3.5, 2.6, 0, Math.PI * 2);
    ctx.arc(14, 3.5, 2.6, 0, Math.PI * 2);
    ctx.fill();
    // Dash trail.
    if (game.world.time < p.dashUntil) {
      ctx.globalAlpha = 0.5;
      ctx.strokeStyle = PALETTE.sky;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-14, -8);
      ctx.lineTo(-52, -8);
      ctx.moveTo(-14, 8);
      ctx.lineTo(-52, 8);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawHud(ctx, game) {
    const p = game.player;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    // Score, top centre.
    ctx.fillStyle = PALETTE.dim;
    ctx.font = '600 15px system-ui, sans-serif';
    ctx.fillText('S C O R E', VIEW_W / 2, 34);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = '800 44px system-ui, sans-serif';
    ctx.fillText(fmt(game.score), VIEW_W / 2, 76);
    // Combo under the score.
    if (game.combo > 1) {
      ctx.fillStyle = PALETTE.gold;
      ctx.font = '800 20px system-ui, sans-serif';
      ctx.fillText(`COMBO x${game.combo}`, VIEW_W / 2, 106);
      const frac = Math.max(0, game.comboTimer / 2600);
      ctx.fillStyle = 'rgba(255,209,102,0.35)';
      ctx.fillRect(VIEW_W / 2 - 60, 114, 120, 5);
      ctx.fillStyle = PALETTE.gold;
      ctx.fillRect(VIEW_W / 2 - 60, 114, 120 * frac, 5);
    }
    // Lives, top-left corner.
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.dim;
    ctx.font = '600 15px system-ui, sans-serif';
    ctx.fillText('LIVES', 28, 34);
    for (let i = 0; i < 3; i++) {
      heart(ctx, 44 + i * 34, 58, 26, i < game.lives ? PALETTE.coral : 'rgba(255,93,143,0.18)');
    }
    // Wave, top-right corner.
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.dim;
    ctx.font = '600 15px system-ui, sans-serif';
    ctx.fillText('WAVE', VIEW_W - 28, 34);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = '800 44px system-ui, sans-serif';
    ctx.fillText(String(game.wave).padStart(2, '0'), VIEW_W - 28, 76);
    ctx.fillStyle = PALETTE.dim;
    ctx.font = '600 15px system-ui, sans-serif';
    ctx.fillText(`ORBS ${game.world.orbsLeft()} / ${game.waveTotal}`, VIEW_W - 28, 100);
    // Best, bottom-left.
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.dim;
    ctx.font = '600 14px system-ui, sans-serif';
    ctx.fillText(`BEST ${fmt(game.best)}`, 28, VIEW_H - 24);
    // Dash cooldown, bottom centre.
    const cdFrac = game.dashReadyFrac();
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.dim;
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillText(cdFrac >= 1 ? 'DASH READY — SPACE / CLICK' : 'DASH CHARGING', VIEW_W / 2, VIEW_H - 44);
    ctx.fillStyle = 'rgba(127,231,255,0.3)';
    ctx.fillRect(VIEW_W / 2 - 70, VIEW_H - 36, 140, 5);
    ctx.fillStyle = cdFrac >= 1 ? PALETTE.sky : PALETTE.dim;
    ctx.fillRect(VIEW_W / 2 - 70, VIEW_H - 36, 140 * cdFrac, 5);
    ctx.restore();
  }

  drawBanner(ctx, game) {
    const a = Math.min(1, game.bannerT * 4) * Math.min(1, Math.max(0, (1.6 - game.bannerT)) * 2);
    if (a <= 0) return;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.ink;
    ctx.font = '800 64px system-ui, sans-serif';
    ctx.shadowColor = PALETTE.sky;
    ctx.shadowBlur = 30;
    ctx.fillText(game.banner, VIEW_W / 2, VIEW_H / 2 - 40);
    ctx.restore();
    if (game.bannerSub) {
      ctx.save();
      ctx.globalAlpha = a;
      ctx.textAlign = 'center';
      ctx.fillStyle = PALETTE.gold;
      ctx.font = '800 26px system-ui, sans-serif';
      ctx.fillText(game.bannerSub, VIEW_W / 2, VIEW_H / 2 + 6);
      ctx.restore();
    }
  }

  drawTitle(ctx, game) {
    ctx.save();
    ctx.fillStyle = 'rgba(2, 7, 15, 0.55)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.ink;
    ctx.font = '800 92px system-ui, sans-serif';
    ctx.shadowColor = PALETTE.mint;
    ctx.shadowBlur = 42;
    ctx.fillText('LUMEN REEF', VIEW_W / 2, 250);
    ctx.shadowBlur = 0;
    ctx.fillStyle = PALETTE.gold;
    ctx.font = '600 26px system-ui, sans-serif';
    ctx.fillText('a neon reef arcade dash', VIEW_W / 2, 296);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = '500 21px system-ui, sans-serif';
    ctx.fillText('Gobble the light orbs. Dodge the mines. Outswim the eels.', VIEW_W / 2, 380);
    ctx.fillText('Skim a mine for a risk bonus — chain orbs to raise your combo.', VIEW_W / 2, 412);
    ctx.fillStyle = PALETTE.dim;
    ctx.font = '600 19px system-ui, sans-serif';
    ctx.fillText('MOVE  WASD / ARROWS      DASH  SPACE / CLICK      PAUSE  P', VIEW_W / 2, 480);
    ctx.fillStyle = PALETTE.mint;
    ctx.font = '800 26px system-ui, sans-serif';
    const pulse = 0.7 + Math.sin(game.world.time * 4) * 0.3;
    ctx.globalAlpha = pulse;
    ctx.fillText('CLICK OR PRESS ENTER TO DIVE IN', VIEW_W / 2, 556);
    ctx.globalAlpha = 1;
    if (game.best > 0) {
      ctx.fillStyle = PALETTE.dim;
      ctx.font = '600 18px system-ui, sans-serif';
      ctx.fillText(`BEST ${fmt(game.best)}`, VIEW_W / 2, 600);
    }
    ctx.restore();
  }

  drawGameOver(ctx, game) {
    ctx.save();
    ctx.fillStyle = 'rgba(2, 7, 15, 0.72)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.danger;
    ctx.font = '800 84px system-ui, sans-serif';
    ctx.shadowColor = PALETTE.danger;
    ctx.shadowBlur = 36;
    ctx.fillText('GAME OVER', VIEW_W / 2, 260);
    ctx.shadowBlur = 0;
    ctx.fillStyle = PALETTE.dim;
    ctx.font = '600 20px system-ui, sans-serif';
    ctx.fillText('F I N A L   S C O R E', VIEW_W / 2, 330);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = '800 72px system-ui, sans-serif';
    ctx.fillText(fmt(game.score), VIEW_W / 2, 408);
    if (game.newBest) {
      ctx.fillStyle = PALETTE.gold;
      ctx.font = '800 26px system-ui, sans-serif';
      ctx.fillText('★ NEW BEST! ★', VIEW_W / 2, 456);
    } else {
      ctx.fillStyle = PALETTE.dim;
      ctx.font = '600 20px system-ui, sans-serif';
      ctx.fillText(`BEST ${fmt(game.best)}`, VIEW_W / 2, 452);
    }
    ctx.fillStyle = PALETTE.dim;
    ctx.font = '600 19px system-ui, sans-serif';
    ctx.fillText(`You reached WAVE ${game.wave} — the reef keeps the rest.`, VIEW_W / 2, 512);
    ctx.fillStyle = PALETTE.mint;
    ctx.font = '800 24px system-ui, sans-serif';
    const pulse = 0.7 + Math.sin(game.world.time * 4) * 0.3;
    ctx.globalAlpha = pulse;
    ctx.fillText('PRESS R OR CLICK TO DIVE AGAIN', VIEW_W / 2, 580);
    ctx.restore();
  }

  drawPaused(ctx) {
    ctx.save();
    ctx.fillStyle = 'rgba(2, 7, 15, 0.6)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.ink;
    ctx.font = '800 56px system-ui, sans-serif';
    ctx.fillText('PAUSED', VIEW_W / 2, VIEW_H / 2);
    ctx.fillStyle = PALETTE.dim;
    ctx.font = '600 20px system-ui, sans-serif';
    ctx.fillText('Press P to keep swimming', VIEW_W / 2, VIEW_H / 2 + 44);
    ctx.restore();
  }
}
