import { ARENA_VIEW_W, ARENA_VIEW_H, lerp } from '../engine/physics.js';
import { drawStageBackground } from './stageRenderer.js';
import { drawFighter, drawGroundItem } from './spriteRenderer.js';
import { getImage } from './assetLoader.js';

export class CanvasRenderer {
  constructor(canvas, settings) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.settings = settings;
    this.dpr = 1;
    this.resize();
  }

  resize() {
    const rect = this.canvas.parentElement?.getBoundingClientRect();
    const cssW = Math.max(320, rect?.width || window.innerWidth);
    const cssH = Math.max(180, rect?.height || window.innerHeight);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    this.canvas.width = Math.round(cssW * this.dpr);
    this.canvas.height = Math.round(cssH * this.dpr);
    this.cssW = cssW;
    this.cssH = cssH;
  }

  render(engine, alpha = 1) {
    const ctx = this.ctx;
    const smooth = this.settings.get('smoothMotion');
    const a = smooth ? alpha : 1;
    const filter = this.settings.get('renderFilter');
    const showShadows = this.settings.get('shadows');
    const showHitboxes = this.settings.get('showHitboxes');
    const highContrast = this.settings.get('highContrast');

    ctx.save();
    ctx.imageSmoothingEnabled = filter !== 'crisp';

    // Fill letterbox bars with OLED obsidian black
    ctx.fillStyle = '#0b0e14';
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

    // Preserve classic 794x422 aspect ratio cleanly across Desktop, Phones & iPhone Duo
    const scaleX = this.canvas.width / ARENA_VIEW_W;
    const scaleY = this.canvas.height / ARENA_VIEW_H;
    const scale = Math.min(scaleX, scaleY);
    const offsetX = Math.floor((this.canvas.width - ARENA_VIEW_W * scale) * 0.5);
    const offsetY = Math.floor((this.canvas.height - ARENA_VIEW_H * scale) * 0.5);

    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);

    ctx.beginPath();
    ctx.rect(0, 0, ARENA_VIEW_W, ARENA_VIEW_H);
    ctx.clip();

    // Screen shake offset
    if (engine.shakeTime > 0) {
      const shakeX = (Math.random() - 0.5) * engine.shakeMag * 2;
      const shakeY = (Math.random() - 0.5) * engine.shakeMag * 2;
      ctx.translate(shakeX, shakeY);
    }

    const camX = lerp(engine.prevCameraX, engine.cameraX, a);

    // 1. Classic LF2 multi-layer parallax stage
    drawStageBackground(ctx, engine.stage, camX, engine.tickCount);

    // 2. Z-depth sorted render list
    const drawList = [];

    for (const f of engine.fighters) {
      const fx = lerp(f.prevX, f.x, a) - camX;
      const fy = lerp(f.prevY, f.y, a);
      const fz = lerp(f.prevZ, f.z, a);
      drawList.push({ kind: 'fighter', z: fz, ref: f, x: fx, y: fy });
    }

    for (const it of engine.items) {
      const ix = lerp(it.prevX, it.x, a) - camX;
      const iy = lerp(it.prevY, it.y, a);
      const iz = lerp(it.prevZ, it.z, a);
      drawList.push({ kind: 'item', z: iz, ref: it, x: ix, y: iy });
    }

    for (const p of engine.projectiles) {
      const px = lerp(p.prevX, p.x, a) - camX;
      const py = lerp(p.prevY, p.y, a);
      const pz = lerp(p.prevZ, p.z, a);
      drawList.push({ kind: 'projectile', z: pz + 1, ref: p, x: px, y: py });
    }

    for (const h of engine.hazards || []) {
      drawList.push({ kind: 'hazard', z: h.z + 0.5, ref: h, x: h.x - camX, y: 0 });
    }

    drawList.sort((u, v) => u.z - v.z);

    // 3. Classic LF2 ground shadows (uses stage's s.png shadow sprite or crisp oval!)
    if (showShadows) {
      const shadowImg = engine.stage.shadow ? getImage(engine.stage.shadow) : null;
      ctx.save();
      for (const entry of drawList) {
        if (entry.kind === 'fighter') {
          if (entry.ref.invisTimer > 0 && entry.ref.control !== 'p1') continue;
          const heightScale = Math.max(0.42, 1 - entry.y / 190);
          if (shadowImg) {
            const sw = 42 * heightScale;
            const sh = 11 * heightScale;
            ctx.globalAlpha = 0.72;
            ctx.drawImage(shadowImg, entry.x - sw * 0.5, entry.z - sh * 0.5, sw, sh);
          } else {
            ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
            ctx.beginPath();
            ctx.ellipse(entry.x, entry.z, 21 * heightScale, 6.5 * heightScale, 0, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (entry.kind === 'projectile') {
          ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
          ctx.beginPath();
          ctx.ellipse(entry.x, entry.z, entry.ref.radius * 0.7, 4.5, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    // 4. Entities & Stage Hazards
    for (const entry of drawList) {
      if (entry.kind === 'fighter') {
        drawFighter(ctx, entry.ref, entry.x, entry.y, entry.z, engine.tickCount, highContrast);
      } else if (entry.kind === 'item') {
        drawGroundItem(ctx, entry.ref, entry.x, entry.y, entry.z, engine.tickCount);
      } else if (entry.kind === 'projectile') {
        drawProjectile(ctx, entry.ref, entry.x, entry.y, entry.z, engine.tickCount);
      } else if (entry.kind === 'hazard') {
        drawHazard(ctx, entry.ref, entry.x, entry.z, engine.tickCount);
      }
    }

    // 5. Beams & AoE Shockwaves
    for (const b of engine.beams) {
      const bx = b.x - camX;
      const by = b.z - b.y;
      const ratio = b.life / b.maxLife;
      ctx.save();
      ctx.globalAlpha = Math.min(1, ratio * 1.4);
      const beamH = 34 * ratio + 10;
      const startX = bx;
      const endX = bx + b.facing * b.range;
      const grad = ctx.createLinearGradient(startX, by - beamH * 0.5, startX, by + beamH * 0.5);
      grad.addColorStop(0, b.color);
      grad.addColorStop(0.5, b.secondaryColor || '#ffffff');
      grad.addColorStop(1, b.color);
      ctx.fillStyle = grad;
      ctx.fillRect(Math.min(startX, endX), by - beamH * 0.5, Math.abs(endX - startX), beamH);
      ctx.restore();
    }

    for (const r of engine.aoeRings) {
      const rx = r.x - camX;
      const ry = r.z - r.y;
      const ratio = r.life / r.maxLife;
      ctx.save();
      ctx.globalAlpha = ratio * 0.85;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 6 * ratio + 2;
      ctx.beginPath();
      ctx.ellipse(rx, ry + 18, r.radius, r.radius * 0.42, 0, 0, Math.PI * 2);
      ctx.stroke();

      const fillGrad = ctx.createRadialGradient(rx, ry, 4, rx, ry, r.radius);
      fillGrad.addColorStop(0, r.secondaryColor + '55');
      fillGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = fillGrad;
      ctx.beginPath();
      ctx.arc(rx, ry, r.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 6. Particles
    for (const p of engine.particles) {
      const px = p.x - camX;
      const py = p.z - p.y;
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(px, py, p.size * (0.4 + 0.6 * (p.life / p.maxLife)), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 7. Hitbox / Hurtbox Inspector Overlay
    if (showHitboxes) {
      ctx.save();
      ctx.lineWidth = 1.6;
      for (const f of engine.fighters) {
        if (f.state === 'dead') continue;
        const hb = engine.getHurtBox(f);
        ctx.strokeStyle = '#4ade80';
        ctx.strokeRect(hb.x - camX, hb.z - hb.y - hb.h, hb.w, hb.h);
        if (f.state === 'attack' || f.state === 'dashAttack' || f.state === 'jumpAttack') {
          const reach = f.heldItem?.range || 62;
          const ax = (f.facing === 1 ? f.x + 4 : f.x - reach - 4) - camX;
          ctx.strokeStyle = '#ef4444';
          ctx.strokeRect(ax, f.z - f.y - 62, reach, 54);
        }
      }
      ctx.restore();
    }

    // 8. Floating Combat Callouts
    ctx.save();
    ctx.textAlign = 'center';
    for (const ft of engine.floatingTexts) {
      const tx = ft.x - camX;
      const ty = ft.z - ft.y;
      ctx.globalAlpha = Math.min(1, (ft.life / ft.maxLife) * 1.5);
      ctx.font = '800 13px system-ui, -apple-system, sans-serif';
      ctx.strokeStyle = 'rgba(9, 11, 16, 0.9)';
      ctx.lineWidth = 3.5;
      ctx.strokeText(ft.text, tx, ty);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, tx, ty);
    }
    ctx.restore();

    // 9. Stage Mode blinking "GO →" Advance Arrow
    if (engine.showGoArrow && Math.floor(engine.tickCount / 10) % 2 === 0) {
      ctx.save();
      ctx.fillStyle = 'rgba(11, 14, 20, 0.82)';
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(ARENA_VIEW_W - 128, 108, 106, 42, 10);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f59e0b';
      ctx.font = '900 22px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('GO →', ARENA_VIEW_W - 75, 137);
      ctx.restore();
    }

    // 10. Player Combo Counter
    const p1 = engine.fighters.find((f) => f.control === 'p1');
    if (p1 && p1.comboCount >= 2 && p1.comboDisplayTimer > 0) {
      ctx.save();
      const pulse = 1 + Math.min(0.22, p1.comboCount * 0.03);
      ctx.translate(48, 138);
      ctx.scale(pulse, pulse);
      ctx.textAlign = 'left';
      ctx.font = '900 26px system-ui, -apple-system, sans-serif';
      ctx.strokeStyle = '#090b10';
      ctx.lineWidth = 5;
      ctx.strokeText(`${p1.comboCount} HIT!`, 0, 0);
      ctx.fillStyle = '#f59e0b';
      ctx.fillText(`${p1.comboCount} HIT!`, 0, 0);
      ctx.restore();
    }

    ctx.restore();
  }
}

function drawProjectile(ctx, p, x, y, z, tick) {
  const sx = x;
  const sy = z - y;
  ctx.save();
  ctx.translate(sx, sy);

  if (p.element === 'arrow') {
    ctx.scale(Math.sign(p.vx || 1), 1);
    ctx.strokeStyle = p.color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-16, 0);
    ctx.lineTo(14, 0);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.lineTo(8, -4);
    ctx.lineTo(8, 4);
    ctx.closePath();
    ctx.fill();
  } else if (p.element === 'shuriken') {
    ctx.rotate((tick * 0.7) % (Math.PI * 2));
    ctx.fillStyle = p.color;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI * 0.5);
      ctx.beginPath();
      ctx.moveTo(0, -3);
      ctx.lineTo(12, 0);
      ctx.lineTo(0, 3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  } else if (p.element === 'bat') {
    // Flapping crimson bat swarm silhouette!
    const flap = Math.sin(tick * 0.9 + p.uid) * 7;
    ctx.fillStyle = '#18181b';
    ctx.strokeStyle = '#f43f5e';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-10, -10 + flap, -16, -2 + flap);
    ctx.lineTo(-6, 4);
    ctx.lineTo(0, 2);
    ctx.lineTo(6, 4);
    ctx.lineTo(16, -2 + flap);
    ctx.quadraticCurveTo(10, -10 + flap, 0, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (p.groundWave) {
    // Ground-crawling shockwave crest (Henry Dragon Palm, Louis Phoenix Palm, Monk Shaolin Palm)
    ctx.scale(Math.sign(p.vx || 1), 1);
    const grad = ctx.createLinearGradient(-22, 0, 24, -26);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(0.55, p.color);
    grad.addColorStop(1, p.secondaryColor || '#ffffff');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-24, 6);
    ctx.quadraticCurveTo(6, -30, 26, -18);
    ctx.quadraticCurveTo(16, 4, 24, 6);
    ctx.closePath();
    ctx.fill();
  } else {
    const grad = ctx.createRadialGradient(0, 0, p.radius * 0.15, 0, 0, p.radius * 1.45);
    grad.addColorStop(0, p.secondaryColor || '#ffffff');
    grad.addColorStop(0.45, p.color);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, p.radius * 1.45, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = p.secondaryColor || '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, p.radius * 0.45, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawHazard(ctx, h, x, z, tick) {
  ctx.save();
  ctx.translate(Math.round(x), Math.round(z));
  const ratio = Math.max(0, h.life / h.maxLife);

  if (h.kind === 'icePillar') {
    // Rising crystalline ice spire!
    const grow = Math.min(1, (h.maxLife - h.life) / 5);
    const ph = h.height * grow;
    ctx.globalAlpha = Math.min(0.92, ratio * 2.2);
    const grad = ctx.createLinearGradient(0, -ph, 0, 0);
    grad.addColorStop(0, '#f0f9ff');
    grad.addColorStop(0.5, '#7dd3fc');
    grad.addColorStop(1, '#0284c7');
    ctx.fillStyle = grad;
    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-20, 4);
    ctx.lineTo(-14, -ph * 0.72);
    ctx.lineTo(0, -ph);
    ctx.lineTo(15, -ph * 0.68);
    ctx.lineTo(20, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (h.kind === 'firePatch') {
    // Flickering ground blaze flame!
    const flick = Math.sin(tick * 0.65 + h.uid) * 6;
    ctx.globalAlpha = Math.min(0.95, ratio * 2.5);
    const fh = 32 + flick;
    const grad = ctx.createRadialGradient(0, -10, 3, 0, -12, 28);
    grad.addColorStop(0, '#fef08a');
    grad.addColorStop(0.45, '#f97316');
    grad.addColorStop(1, 'rgba(239,68,68,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-22, 4);
    ctx.quadraticCurveTo(-14, -fh * 0.8, 0, -fh);
    ctx.quadraticCurveTo(14, -fh * 0.75, 22, 4);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}
