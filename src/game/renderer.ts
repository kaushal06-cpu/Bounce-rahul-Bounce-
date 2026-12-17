import { POWERUP_INFO } from './comedy';
import type { BounceGameEngine } from './engine';
import type { Coin, Obstacle, Platform, PowerUpPickup, PowerUpType } from './types';

export function renderGame(
  ctx: CanvasRenderingContext2D,
  engine: BounceGameEngine,
  canvasWidth: number,
  canvasHeight: number
): void {
  const scale = canvasWidth / engine.viewW;

  ctx.save();
  ctx.scale(scale, scale);

  // Camera shake from trauma^2
  const shakeAmt = engine.shakeTrauma * engine.shakeTrauma * 14;
  const shakeX = shakeAmt > 0.1 ? (Math.random() - 0.5) * 2 * shakeAmt : 0;
  const shakeY = shakeAmt > 0.1 ? (Math.random() - 0.5) * 2 * shakeAmt : 0;

  // 1. Background Sky & Parallax World
  drawParallaxBackground(ctx, engine);

  ctx.save();
  ctx.translate(-engine.cameraX + shakeX, shakeY);

  // 2. Platforms
  for (const plat of engine.platforms) {
    if (!plat.crumbled && plat.x + plat.w > engine.cameraX - 60 && plat.x < engine.cameraX + engine.viewW + 60) {
      drawPlatform(ctx, plat, engine.realTime);
    }
  }

  // 3. Collectibles (Mohabbat ki Dukaan Coins & Power-Ups)
  for (const coin of engine.coins) {
    if (!coin.collected && coin.x + 30 > engine.cameraX && coin.x - 30 < engine.cameraX + engine.viewW) {
      drawCoin(ctx, coin);
    }
  }

  for (const pu of engine.powerUps) {
    if (!pu.collected && pu.x + 40 > engine.cameraX && pu.x - 40 < engine.cameraX + engine.viewW) {
      drawPowerUp(ctx, pu);
    }
  }

  // 4. Boss (Level 5)
  if (engine.boss.active) {
    drawEvmBoss(ctx, engine);
  }

  // 5. Obstacles & Telegraphs
  for (const obs of engine.obstacles) {
    if (obs.x + obs.w > engine.cameraX - 160 && obs.x < engine.cameraX + engine.viewW + 220) {
      drawObstacle(ctx, obs, engine.realTime);
    }
  }

  // 6. Player (Rahul Caricature)
  drawPlayer(ctx, engine);

  // 7. Pooled Particles
  for (const pt of engine.particles) {
    if (!pt.active) continue;
    ctx.save();
    ctx.globalAlpha = pt.alpha;
    ctx.fillStyle = pt.color;
    ctx.strokeStyle = pt.color;
    ctx.translate(pt.x, pt.y);
    ctx.rotate(pt.rot);
    if (pt.shape === 'circle') {
      ctx.beginPath();
      ctx.arc(0, 0, pt.size * 0.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (pt.shape === 'rect') {
      ctx.fillRect(-pt.size * 0.5, -pt.size * 0.35, pt.size, pt.size * 0.7);
    } else if (pt.shape === 'ring') {
      ctx.lineWidth = 3;
      const r = pt.size + (pt.life / pt.maxLife) * 75;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      // star
      ctx.beginPath();
      for (let i = 0; i < 4; i++) {
        const angle = (i * Math.PI) / 2;
        ctx.lineTo(Math.cos(angle) * pt.size, Math.sin(angle) * pt.size);
        ctx.lineTo(Math.cos(angle + Math.PI / 4) * (pt.size * 0.4), Math.sin(angle + Math.PI / 4) * (pt.size * 0.4));
      }
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // 8. Pooled Floating Texts
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const ft of engine.floatingTexts) {
    if (!ft.active) continue;
    const alpha = Math.max(0, 1 - ft.life / ft.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = '800 15px "Bricolage Grotesque", sans-serif';
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#0d0a14';
    ctx.strokeText(ft.text, ft.x, ft.y);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y);
    ctx.restore();
  }

  ctx.restore(); // end camera transform

  // 9. Slow-mo Replay Frame Overlay during Oops moments
  if (engine.slowMoTimer > 0) {
    ctx.save();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.72)';
    ctx.lineWidth = 6;
    ctx.strokeRect(6, 6, engine.viewW - 12, engine.viewH - 12);

    ctx.fillStyle = 'rgba(13, 10, 20, 0.78)';
    ctx.fillRect(16, 78, 126, 28);
    ctx.fillStyle = '#fbbf24';
    ctx.font = '800 12px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('SLOW-MO REPLAY', 26, 92);
    ctx.restore();
  }

  ctx.restore();
}

let cachedSkyKey = '';
let cachedSkyGrad: CanvasGradient | null = null;

function drawParallaxBackground(ctx: CanvasRenderingContext2D, engine: BounceGameEngine): void {
  const w = engine.viewW;
  const h = engine.viewH;
  const cam = engine.cameraX;
  const gy = engine.groundY;

  // Deep dark purple sky (#0d0a14 base), cached per viewport/level
  const skyKey = `${Math.round(w)}:${Math.round(h)}:${engine.level}`;
  if (!cachedSkyGrad || cachedSkyKey !== skyKey) {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#0d0a14');
    if (engine.level === 2) {
      grad.addColorStop(0.75, '#131b24');
    } else if (engine.level === 3) {
      grad.addColorStop(0.75, '#14132b');
    } else if (engine.level === 4) {
      grad.addColorStop(0.75, '#22102c');
    } else if (engine.level === 5) {
      grad.addColorStop(0.75, '#1d1233');
    } else {
      grad.addColorStop(0.75, '#1b142e');
    }
    grad.addColorStop(1, '#0d0a14');
    cachedSkyGrad = grad;
    cachedSkyKey = skyKey;
  }
  ctx.fillStyle = cachedSkyGrad;
  ctx.fillRect(0, 0, w, h);

  // Subtle stars (0.1x parallax)
  ctx.fillStyle = 'rgba(233, 213, 255, 0.45)';
  for (let i = 0; i < 28; i++) {
    const sx = ((i * 173 - cam * 0.1) % (w + 80) + (w + 80)) % (w + 80) - 40;
    const sy = 36 + ((i * 97) % Math.max(120, gy - 140));
    const r = (i % 3) === 0 ? 2 : 1.2;
    ctx.fillRect(sx, sy, r, r);
  }

  // Level-specific parallax silhouettes (0.28x - 0.55x)
  if (engine.level === 1) {
    // Padyatra Run: distant twilight hills + highway lamp posts + festive bunting
    ctx.fillStyle = '#181128';
    ctx.beginPath();
    ctx.moveTo(0, gy);
    for (let x = 0; x <= w + 60; x += 60) {
      const worldX = x + cam * 0.22;
      const hillY = gy - 65 - Math.sin(worldX * 0.008) * 32 - Math.cos(worldX * 0.015) * 18;
      ctx.lineTo(x, hillY);
    }
    ctx.lineTo(w, gy);
    ctx.closePath();
    ctx.fill();

    // Streetlights & milestone arches (0.45x)
    const spacing = 220;
    const startIdx = Math.floor((cam * 0.45) / spacing) - 1;
    for (let i = startIdx; i < startIdx + Math.ceil(w / spacing) + 3; i++) {
      const lx = i * spacing - cam * 0.45;
      ctx.fillStyle = '#271e40';
      ctx.fillRect(lx, gy - 135, 6, 135);
      ctx.fillStyle = 'rgba(251, 191, 36, 0.22)';
      ctx.beginPath();
      ctx.arc(lx + 3, gy - 135, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(lx - 4, gy - 140, 14, 6);
    }
  } else if (engine.level === 2) {
    // Parliament Hall: grand arched colonnades & dome ribs
    const colSpacing = 150;
    const startIdx = Math.floor((cam * 0.3) / colSpacing) - 1;
    for (let i = startIdx; i < startIdx + Math.ceil(w / colSpacing) + 3; i++) {
      const px = i * colSpacing - cam * 0.3;
      ctx.fillStyle = '#1b2832';
      ctx.fillRect(px, 60, 26, gy - 60);
      ctx.fillStyle = 'rgba(52, 211, 153, 0.14)';
      ctx.fillRect(px + 6, 70, 14, gy - 80);
      // Arch top
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.22)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(px + colSpacing * 0.5 + 13, 120, colSpacing * 0.42, Math.PI, 0);
      ctx.stroke();
    }
  } else if (engine.level === 3) {
    // Press Conference: camera tripods & flashing strobe bokeh
    const camSpacing = 180;
    const startIdx = Math.floor((cam * 0.35) / camSpacing) - 1;
    for (let i = startIdx; i < startIdx + Math.ceil(w / camSpacing) + 3; i++) {
      const cx = i * camSpacing - cam * 0.35;
      const flash = Math.sin(engine.realTime * 5 + i * 2.1) > 0.85;
      ctx.fillStyle = '#1d1b38';
      ctx.fillRect(cx + 12, gy - 90, 28, 22);
      ctx.beginPath();
      ctx.moveTo(cx + 26, gy - 68);
      ctx.lineTo(cx + 8, gy);
      ctx.moveTo(cx + 26, gy - 68);
      ctx.lineTo(cx + 44, gy);
      ctx.strokeStyle = '#2b274d';
      ctx.lineWidth = 4;
      ctx.stroke();
      if (flash) {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
        ctx.beginPath();
        ctx.arc(cx + 26, gy - 82, 34, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (engine.level === 4) {
    // Alliance Bridge: deep abyss glow + suspension bridge towers & cables
    const towerSpacing = 320;
    const startIdx = Math.floor((cam * 0.32) / towerSpacing) - 1;
    ctx.strokeStyle = 'rgba(244, 114, 182, 0.25)';
    ctx.lineWidth = 2;
    for (let i = startIdx; i < startIdx + Math.ceil(w / towerSpacing) + 3; i++) {
      const tx = i * towerSpacing - cam * 0.32;
      ctx.fillStyle = '#261436';
      ctx.fillRect(tx, 50, 24, h - 50);
      // Suspension cable curve to next tower
      ctx.beginPath();
      ctx.moveTo(tx + 12, 65);
      ctx.quadraticCurveTo(tx + towerSpacing * 0.5, gy - 40, tx + towerSpacing + 12, 65);
      ctx.stroke();
    }
    // Abyss bottom mist
    const mist = ctx.createLinearGradient(0, gy + 20, 0, h);
    mist.addColorStop(0, 'rgba(244, 114, 182, 0)');
    mist.addColorStop(1, 'rgba(244, 114, 182, 0.18)');
    ctx.fillStyle = mist;
    ctx.fillRect(0, gy + 20, w, h - gy);
  } else {
    // Level 5 Boss: Counting Studio bar-chart pillars & dramatic spotlight beams
    for (let i = 0; i < 9; i++) {
      const bx = (i / 9) * w + 12;
      const bh = 90 + Math.sin(engine.realTime * 2 + i) * 45;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(167, 139, 250, 0.12)' : 'rgba(56, 189, 248, 0.1)';
      ctx.fillRect(bx, gy - bh, w / 12, bh);
    }
  }
}

function drawPlatform(ctx: CanvasRenderingContext2D, plat: Platform, realTime: number): void {
  ctx.save();
  const shakeOffset = plat.wobble > 0 ? Math.sin(realTime * 48) * 3.5 * plat.wobble : 0;
  ctx.translate(shakeOffset, 0);

  if (plat.kind === 'ground') {
    ctx.fillStyle = '#1b142c';
    ctx.fillRect(plat.x, plat.y, plat.w, plat.h);
    // Crisp top neon/accent curb
    ctx.fillStyle = '#3b2c63';
    ctx.fillRect(plat.x, plat.y, plat.w, 8);
    ctx.fillStyle = '#7c3aed';
    ctx.fillRect(plat.x, plat.y, plat.w, 3);
    // Road dashes
    ctx.fillStyle = 'rgba(245, 242, 255, 0.14)';
    for (let dx = Math.floor(plat.x / 64) * 64; dx < plat.x + plat.w; dx += 64) {
      ctx.fillRect(dx, plat.y + 24, 30, 4);
    }
  } else if (plat.kind === 'bench') {
    // Parliament green/wood bench
    ctx.fillStyle = '#065f46';
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 2;
    roundRect(ctx, plat.x, plat.y, plat.w, plat.h, 6);
    ctx.fill();
    ctx.stroke();
  } else if (plat.kind === 'alliance') {
    // Wobbly Alliance Bridge plank with joke label & crumble stress indicator
    const stress = Math.min(1, plat.standTime / plat.maxStandTime);
    ctx.fillStyle = stress > 0.55 ? '#831843' : '#311a47';
    ctx.strokeStyle = stress > 0.55 ? '#fb7185' : '#f472b6';
    ctx.lineWidth = 2.5;
    roundRect(ctx, plat.x, plat.y, plat.w, plat.h, 7);
    ctx.fill();
    ctx.stroke();

    if (plat.label) {
      ctx.fillStyle = '#fdf2f8';
      ctx.font = '700 11px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(plat.label, plat.x + plat.w * 0.5, plat.y + plat.h * 0.5 + 0.5);
    }
  } else {
    // Podium / Highway Milestone
    ctx.fillStyle = '#2d214a';
    ctx.strokeStyle = '#a78bfa';
    ctx.lineWidth = 2;
    roundRect(ctx, plat.x, plat.y, plat.w, plat.h, 6);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

function drawCoin(ctx: CanvasRenderingContext2D, coin: Coin): void {
  const bobY = coin.y + Math.sin(coin.bobPhase) * 4;
  ctx.save();
  ctx.translate(coin.x, bobY);

  // Outer glow ring
  ctx.fillStyle = 'rgba(251, 191, 36, 0.22)';
  ctx.beginPath();
  ctx.arc(0, 0, coin.r + 4, 0, Math.PI * 2);
  ctx.fill();

  // Golden coin disc
  ctx.fillStyle = '#fbbf24';
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, coin.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Mohabbat ki Dukaan heart emblem inside
  ctx.fillStyle = '#e11d48';
  ctx.beginPath();
  ctx.moveTo(0, 5);
  ctx.bezierCurveTo(-7, -1, -6, -7, 0, -3);
  ctx.bezierCurveTo(6, -7, 7, -1, 0, 5);
  ctx.fill();

  ctx.restore();
}

function drawPowerUp(ctx: CanvasRenderingContext2D, pu: PowerUpPickup): void {
  const bobY = pu.y + Math.sin(pu.bobPhase) * 5;
  const info = POWERUP_INFO[pu.type];
  ctx.save();
  ctx.translate(pu.x, bobY);

  // Outer aura
  ctx.fillStyle = `${info.color}33`;
  ctx.beginPath();
  ctx.arc(0, 0, pu.r + 6, 0, Math.PI * 2);
  ctx.fill();

  // Orb base
  ctx.fillStyle = '#1b142c';
  ctx.strokeStyle = info.color;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, pu.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  drawPowerUpIcon(ctx, pu.type);
  ctx.restore();
}

function drawPowerUpIcon(ctx: CanvasRenderingContext2D, type: PowerUpType): void {
  ctx.save();
  if (type === 'white_tshirt') {
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(-6, -8);
    ctx.lineTo(-11, -3);
    ctx.lineTo(-8, 1);
    ctx.lineTo(-5, -1);
    ctx.lineTo(-5, 9);
    ctx.lineTo(5, 9);
    ctx.lineTo(5, -1);
    ctx.lineTo(8, 1);
    ctx.lineTo(11, -3);
    ctx.lineTo(6, -8);
    ctx.quadraticCurveTo(0, -5, -6, -8);
    ctx.fill();
  } else if (type === 'chai') {
    // Steaming kulhad chai
    ctx.fillStyle = '#fb923c';
    ctx.beginPath();
    ctx.moveTo(-7, -3);
    ctx.lineTo(7, -3);
    ctx.lineTo(5, 9);
    ctx.lineTo(-5, 9);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#fed7aa';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-2, -6);
    ctx.quadraticCurveTo(-4, -9, -1, -11);
    ctx.moveTo(3, -6);
    ctx.quadraticCurveTo(1, -9, 4, -11);
    ctx.stroke();
  } else if (type === 'jiu_jitsu') {
    // Martial arts belt knot
    ctx.fillStyle = '#f43f5e';
    ctx.fillRect(-10, -3, 20, 5);
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(-5, 2, 3, 8);
    ctx.fillRect(2, 2, 3, 8);
  } else {
    // Laptop shield
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(-8, -7, 16, 10);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-6, -5, 12, 6);
    ctx.fillStyle = '#bae6fd';
    ctx.fillRect(-10, 4, 20, 3);
  }
  ctx.restore();
}

function drawObstacle(ctx: CanvasRenderingContext2D, obs: Obstacle, realTime: number): void {
  ctx.save();
  if (obs.broken) {
    ctx.translate(obs.x + obs.w * 0.5, obs.y + obs.h * 0.5);
    ctx.rotate(obs.koRot);
    ctx.globalAlpha = Math.max(0, 1 - obs.koTimer * 1.1);
    ctx.translate(-obs.w * 0.5, -obs.h * 0.5);
  } else {
    ctx.translate(obs.x, obs.y);
  }

  switch (obs.kind) {
    case 'selfie_crowd': {
      // Cartoon selfie-seeker with glowing phone!
      const hop = Math.abs(Math.sin(obs.phase)) * 5;
      ctx.translate(0, -hop);
      // Body
      ctx.fillStyle = '#312e81';
      roundRect(ctx, 8, 18, 28, 34, 8);
      ctx.fill();
      // Head
      ctx.fillStyle = '#e0ac8b';
      ctx.beginPath();
      ctx.arc(22, 12, 11, 0, Math.PI * 2);
      ctx.fill();
      // Hair
      ctx.fillStyle = '#1e1b4b';
      ctx.beginPath();
      ctx.arc(22, 9, 11, Math.PI, 0);
      ctx.fill();
      // Raised selfie arm + glowing smartphone
      ctx.strokeStyle = '#e0ac8b';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(12, 24);
      ctx.lineTo(2, 10);
      ctx.stroke();
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(-3, 2, 10, 14);
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(-1, 4, 6, 10);
      // Mini tag
      if (!obs.broken) {
        ctx.fillStyle = '#fef08a';
        ctx.font = '800 10px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('SELFIE!', 22, -6);
      }
      break;
    }

    case 'walkout_door': {
      // Door frame
      ctx.strokeStyle = obs.telegraphTimer > 0 ? '#fbbf24' : '#475569';
      ctx.lineWidth = 4;
      ctx.strokeRect(0, 0, obs.w, obs.h);
      // Telegraph warning bar
      if (obs.telegraphTimer > 0) {
        ctx.fillStyle = 'rgba(251, 191, 36, 0.25)';
        ctx.fillRect(2, 2, obs.w - 4, obs.h - 4);
      }
      // Slamming door panel
      const h = obs.h * obs.closedAmount;
      if (h > 2) {
        ctx.fillStyle = '#7c2d12';
        ctx.fillRect(2, 0, obs.w - 4, h);
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 2;
        ctx.strokeRect(6, 4, obs.w - 12, Math.max(4, h - 8));
        if (h > 36) {
          ctx.fillStyle = '#fef3c7';
          ctx.font = '800 9px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.fillText('WALKOUT', obs.w * 0.5, h - 14);
        }
      }
      break;
    }

    case 'mic_shockwave': {
      // Podium microphone
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(obs.w * 0.5 - 2, 14, 4, obs.h - 14);
      ctx.fillStyle = obs.telegraphTimer > 0 ? '#fbbf24' : '#f43f5e';
      ctx.beginPath();
      ctx.arc(obs.w * 0.5, 10, 8, 0, Math.PI * 2);
      ctx.fill();

      if (obs.telegraphTimer > 0) {
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.7)';
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.arc(obs.w * 0.5, 10, 26 + Math.sin(realTime * 16) * 4, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      } else {
        ctx.strokeStyle = '#fb7185';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(obs.w * 0.5, 10, obs.radius, 0, Math.PI * 2);
        ctx.stroke();
      }
      break;
    }

    case 'flying_mic': {
      if (obs.telegraphTimer > 0) {
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.moveTo(-220, obs.h * 0.5);
        ctx.lineTo(obs.w, obs.h * 0.5);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      // Boom arm + fuzzy mic
      ctx.fillStyle = '#334155';
      ctx.fillRect(16, 9, obs.w - 16, 6);
      ctx.fillStyle = '#ef4444';
      roundRect(ctx, 0, 3, 20, 18, 8);
      ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(22, 6, 8, 12);
      break;
    }

    case 'gotcha_bubble': {
      ctx.fillStyle = '#fef08a';
      ctx.strokeStyle = '#0d0a14';
      ctx.lineWidth = 2.5;
      roundRect(ctx, 0, 0, obs.w, obs.h, 12);
      ctx.fill();
      ctx.stroke();
      // Speech tail
      ctx.beginPath();
      ctx.moveTo(18, obs.h - 1);
      ctx.lineTo(10, obs.h + 10);
      ctx.lineTo(28, obs.h - 1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#0d0a14';
      ctx.font = '800 11px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(obs.label || 'Gotcha!', obs.w * 0.5, obs.h * 0.5);
      break;
    }

    case 'evm_number': {
      ctx.fillStyle = '#1e1b4b';
      ctx.strokeStyle = '#a78bfa';
      ctx.lineWidth = 2.5;
      roundRect(ctx, 0, 0, obs.w, obs.h, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f43f5e';
      ctx.font = '800 12px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(obs.label || '272', obs.w * 0.5, obs.h * 0.5);
      break;
    }
  }

  ctx.restore();
}

function drawEvmBoss(ctx: CanvasRenderingContext2D, engine: BounceGameEngine): void {
  const b = engine.boss;
  ctx.save();
  ctx.translate(b.x, b.y);

  if (b.defeated) {
    ctx.globalAlpha = Math.max(0.25, 1 - b.defeatTimer * 0.7);
    ctx.translate(0, b.defeatTimer * 25);
  }

  const isFlashing = b.hitFlash > 0;

  // Top "RESET / RECOUNT" Weak-Spot Button with bounce arrow
  const btnBounce = Math.sin(engine.realTime * 7) * 4;
  ctx.fillStyle = isFlashing ? '#ffffff' : '#f43f5e';
  ctx.strokeStyle = '#fef08a';
  ctx.lineWidth = 2;
  roundRect(ctx, 22, -16, b.w - 44, 18, 6);
  ctx.fill();
  ctx.stroke();

  if (!b.defeated) {
    ctx.fillStyle = '#fef08a';
    ctx.font = '800 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('STOMP / DASH', b.w * 0.5, -24 + btnBounce);
  }

  // Main EVM Slot Machine Chassis
  ctx.fillStyle = isFlashing ? '#ffffff' : '#241942';
  ctx.strokeStyle = b.telegraphTimer > 0 ? '#fbbf24' : '#a78bfa';
  ctx.lineWidth = 4;
  roundRect(ctx, 0, 0, b.w, b.h, 14);
  ctx.fill();
  ctx.stroke();

  // Header sign
  ctx.fillStyle = '#140e26';
  roundRect(ctx, 10, 10, b.w - 20, 26, 6);
  ctx.fill();
  ctx.fillStyle = b.telegraphTimer > 0 ? '#fbbf24' : '#34d399';
  ctx.font = '800 12px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('EVM SLOT 3000', b.w * 0.5, 23);

  // 3 Slot Machine Reels
  const reelW = (b.w - 28) / 3;
  for (let i = 0; i < 3; i++) {
    const rx = 10 + i * (reelW + 4);
    ctx.fillStyle = '#f8fafc';
    roundRect(ctx, rx, 46, reelW, 44, 5);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.font = '800 11px "JetBrains Mono", monospace';
    ctx.fillText(b.reelValues[i], rx + reelW * 0.5, 68);
  }

  // Ballot LEDs row
  for (let i = 0; i < 4; i++) {
    const lit = Math.floor(engine.realTime * 8) % 4 === i;
    ctx.fillStyle = lit ? '#fbbf24' : '#4c1d95';
    ctx.beginPath();
    ctx.arc(22 + i * 26, 108, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Dispenser chute mouth
  ctx.fillStyle = '#0d0a14';
  roundRect(ctx, 18, 122, b.w - 36, 20, 6);
  ctx.fill();

  ctx.restore();
}

function drawPlayer(ctx: CanvasRenderingContext2D, engine: BounceGameEngine): void {
  const p = engine.player;

  // Blink gently during post-hit invulnerability
  if (p.invulnTimer > 0 && Math.floor(engine.realTime * 18) % 2 === 0) {
    ctx.save();
    ctx.globalAlpha = 0.55;
    drawPlayerSprite(ctx, engine);
    ctx.restore();
    return;
  }
  drawPlayerSprite(ctx, engine);
}

function drawPlayerSprite(ctx: CanvasRenderingContext2D, engine: BounceGameEngine): void {
  const p = engine.player;
  const cx = p.x + p.w * 0.5;
  const bottomY = p.y + p.h;

  ctx.save();
  ctx.translate(cx, bottomY);

  // Tumble spin during shoelace/confetti oops
  if (p.tumbleTimer > 0) {
    ctx.translate(0, -p.h * 0.5);
    ctx.rotate(p.tumbleTimer * 12 * p.facing);
    ctx.translate(0, p.h * 0.5);
  }

  // Active Power-Up Auras behind character
  if (p.activePowers.white_tshirt > 0) {
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.72)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, -p.h * 0.5, 30, 38, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (p.activePowers.jiu_jitsu > 0) {
    ctx.strokeStyle = 'rgba(244, 63, 94, 0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, -p.h * 0.5, 33, 40, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Squash-and-stretch + facing
  ctx.scale(p.squashX * p.facing, p.squashY);

  const isFlashing = p.hitFlash > 0;
  const legSwing = Math.sin(engine.realTime * 12) * (Math.abs(p.vx) > 20 ? 6 : 2);

  // Legs & Sneakers
  ctx.fillStyle = '#334155';
  roundRect(ctx, -11, -18, 9, 13, 4);
  ctx.fill();
  roundRect(ctx, 2, -18, 9, 13, 4);
  ctx.fill();

  ctx.fillStyle = '#e2e8f0';
  roundRect(ctx, -13, -7 + legSwing * 0.3, 12, 7, 3);
  ctx.fill();
  roundRect(ctx, 1, -7 - legSwing * 0.3, 12, 7, 3);
  ctx.fill();

  // Untied shoelace visual during shoelace Oops!
  if (p.tumbleTimer > 0) {
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(8, -4);
    ctx.quadraticCurveTo(18, 4, 22, -4);
    ctx.stroke();
  }

  // White T-Shirt / Kurta Torso
  ctx.fillStyle = isFlashing ? '#fecdd3' : '#f8fafc';
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1.5;
  roundRect(ctx, -14, -40, 28, 25, 8);
  ctx.fill();
  ctx.stroke();

  // Subtle collar V-neck
  ctx.strokeStyle = '#94a3b8';
  ctx.beginPath();
  ctx.moveTo(-5, -39);
  ctx.lineTo(0, -33);
  ctx.lineTo(5, -39);
  ctx.stroke();

  // Waving Arms
  const armWave = p.vy < -100 ? -10 : Math.sin(engine.realTime * 10) * 4;
  ctx.strokeStyle = '#e0a984';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-13, -34);
  ctx.lineTo(-20, -22 + armWave);
  ctx.moveTo(13, -34);
  ctx.lineTo(20, -24 - armWave);
  ctx.stroke();

  // Short white sleeves
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(-13, -34);
  ctx.lineTo(-17, -28);
  ctx.moveTo(13, -34);
  ctx.lineTo(17, -28);
  ctx.stroke();

  // Head (friendly cartoon caricature proportions with clear forehead)
  ctx.fillStyle = isFlashing ? '#fecdd3' : '#e0a984';
  ctx.beginPath();
  ctx.ellipse(0, -53, 14, 15.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Salt-and-pepper neatly trimmed beard along jawline
  ctx.fillStyle = '#334155';
  ctx.beginPath();
  ctx.arc(0, -49.5, 13.4, 0.14 * Math.PI, 0.86 * Math.PI);
  ctx.fill();
  // Subtle salt flecks in beard
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(-6, -42, 2, 2);
  ctx.fillRect(4, -41, 2, 2);
  ctx.fillRect(-1, -39, 2, 2);

  // Wavy dark hair with raised hairline & side-swept tuft
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.arc(0, -59.5, 13.2, Math.PI * 1.02, Math.PI * 1.98);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(-3, -67, 8, 4.5, -0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(6, -65, 5, 3.2, 0.3, 0, Math.PI * 2);
  ctx.fill();

  // Jiu-Jitsu Headband when active
  if (p.activePowers.jiu_jitsu > 0) {
    ctx.fillStyle = '#f43f5e';
    ctx.fillRect(-13.5, -62, 27, 4.5);
    ctx.beginPath();
    ctx.moveTo(-13.5, -60);
    ctx.lineTo(-24, -65);
    ctx.lineTo(-21, -57);
    ctx.closePath();
    ctx.fill();
  }

  // Expressive Eyebrows
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-7, -57.5);
  ctx.lineTo(-2, -58.5);
  ctx.moveTo(3, -58.5);
  ctx.lineTo(8, -57.5);
  ctx.stroke();

  // Expressive Eyes
  ctx.fillStyle = '#0f172a';
  if (p.expression === 'oops') {
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(-4, -53.5, 2.4, 0, Math.PI * 2);
    ctx.arc(5.5, -53.5, 2.4, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(-4, -53.5, 2.1, 0, Math.PI * 2);
    ctx.arc(5.5, -53.5, 2.1, 0, Math.PI * 2);
    ctx.fill();
    // Eye highlights
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-4.6, -55, 1.3, 1.3);
    ctx.fillRect(4.9, -55, 1.3, 1.3);
  }

  // Subtle cartoon nose
  ctx.strokeStyle = '#b97c56';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(1.5, -53);
  ctx.lineTo(3, -49.5);
  ctx.lineTo(1, -49);
  ctx.stroke();

  // Big warm cartoon smile (or "O" face on oops)
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.3;
  if (p.expression === 'oops') {
    ctx.fillStyle = '#7f1d1d';
    ctx.beginPath();
    ctx.arc(1.5, -45, 3, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.arc(1.5, -47, 5.5, 0.05 * Math.PI, 0.95 * Math.PI);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();

  // Orbiting Laptop Shield visual (drawn unflipped in world space)
  if (p.hasLaptopShield) {
    const angle = engine.realTime * 4;
    const lx = cx + Math.cos(angle) * 36;
    const ly = p.y + p.h * 0.45 + Math.sin(angle) * 14;
    ctx.save();
    ctx.translate(lx, ly);
    ctx.fillStyle = '#38bdf8';
    ctx.strokeStyle = '#0d0a14';
    ctx.lineWidth = 1.5;
    roundRect(ctx, -9, -7, 18, 12, 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-6, -5, 12, 7);
    ctx.restore();
  }

  // Wrong Signboard indicator above head
  if (p.invertControlsTimer > 0) {
    ctx.save();
    ctx.translate(cx, p.y - 22);
    ctx.fillStyle = '#0284c7';
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 2;
    roundRect(ctx, -26, -11, 52, 20, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('L <-> R', 0, -1);
    ctx.restore();
  }
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}
