import { ARENA_VIEW_W, ARENA_VIEW_H, lerp } from '../engine/physics.js';
import { drawStageBackground } from './stageRenderer.js';
import { drawFighter, drawGroundItem, drawEffectFrame } from './spriteRenderer.js';
import { getImage } from './assetLoader.js';
import { CLASSIC_EFFECTS } from '../data/classicEffects.js';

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

  render(engine, alpha = 1, localControl = 'p1') {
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
    const freeH = this.canvas.height - ARENA_VIEW_H * scale;
    const layout = typeof document !== 'undefined' ? (document.documentElement.dataset.layout || 'standard') : 'standard';
    const touchActive = typeof document !== 'undefined'
      && document.documentElement.dataset.touchVisible === 'true'
      && (layout === 'standard' || layout === 'duo-unfolded');

    let offsetY = Math.floor(freeH * 0.5);
    if (touchActive && freeH > 18 * this.dpr) {
      // Shift fighting arena slightly upward below top HUD so bottom controls never overlap fighters
      offsetY = Math.min(Math.floor(freeH * 0.24), Math.floor(48 * this.dpr));
    }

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

    for (const ef of engine.effects || []) {
      drawList.push({ kind: 'effect', z: ef.z + 1.5, ref: ef, x: ef.x - camX, y: ef.y });
    }

    drawList.sort((u, v) => u.z - v.z);

    // 3. Classic LF2 ground shadows (uses stage's s.png shadow sprite or crisp oval)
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
          ctx.ellipse(entry.x, entry.z, Math.min(20, entry.ref.radius * 0.65), 4.5, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    // 4. Entities, Projectiles, Hazards & Pixel-Art Effects
    for (const entry of drawList) {
      if (entry.kind === 'fighter') {
        drawFighter(ctx, entry.ref, entry.x, entry.y, entry.z, engine.tickCount, highContrast);
      } else if (entry.kind === 'item') {
        drawGroundItem(ctx, entry.ref, entry.x, entry.y, entry.z, engine.tickCount);
      } else if (entry.kind === 'projectile') {
        drawProjectile(ctx, entry.ref, entry.x, entry.y, entry.z, engine.tickCount);
      } else if (entry.kind === 'hazard') {
        drawHazard(ctx, entry.ref, entry.x, entry.z, engine.tickCount);
      } else if (entry.kind === 'effect') {
        drawOneShotEffect(ctx, entry.ref, entry.x, entry.y, entry.ref.z);
      }
    }

    // 5. Authentic LF2 Sprite Beams (Firen Inferno flames, Firzen Cannon, Bat Eye Laser, Critical Arrow)
    for (const b of engine.beams) {
      drawBeamEffect(ctx, b, b.x - camX, b.z - b.y, engine.tickCount);
    }

    // Subtle thin acoustic ground pulse only (e.g. Henry Sonata rings — no filled gradient blobs)
    for (const r of engine.aoeRings) {
      if (!r.subtleOnly) continue;
      const rx = r.x - camX;
      const ry = r.z - r.y;
      const ratio = r.life / r.maxLife;
      ctx.save();
      ctx.globalAlpha = ratio * 0.65;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(rx, ry + 18, r.radius, r.radius * 0.4, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 6. Ground Dust Pips (subtle pixelated dust quads)
    for (const p of engine.particles) {
      const px = p.x - camX;
      const py = p.z - p.y;
      const sz = Math.max(2, Math.round(p.size * (0.4 + 0.6 * (p.life / p.maxLife))));
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife) * 0.7;
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(px - sz * 0.5), Math.round(py - sz * 0.5), sz, sz);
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

    // 10. Local Player Combo Counter
    const localFighter = engine.fighters.find((f) => f.control === localControl);
    if (localFighter && localFighter.comboCount >= 2 && localFighter.comboDisplayTimer > 0) {
      ctx.save();
      const pulse = 1 + Math.min(0.22, localFighter.comboCount * 0.03);
      ctx.translate(48, 138);
      ctx.scale(pulse, pulse);
      ctx.textAlign = 'left';
      ctx.font = '900 26px system-ui, -apple-system, sans-serif';
      ctx.strokeStyle = '#090b10';
      ctx.lineWidth = 5;
      ctx.strokeText(`${localFighter.comboCount} HIT!`, 0, 0);
      ctx.fillStyle = '#f59e0b';
      ctx.fillText(`${localFighter.comboCount} HIT!`, 0, 0);
      ctx.restore();
    }

    ctx.restore();
  }
}

function drawProjectile(ctx, p, x, y, z, tick) {
  const sx = x;
  const sy = z - y;
  const dir = Math.sign(p.vx) || 1;
  const effectKey = p.effectKey || (
    p.element === 'arrow' ? 'henry_arrow1'
      : p.element === 'shuriken' ? 'rudolf_weapon'
        : p.element === 'bat' ? 'bat_chase2'
          : p.element === 'ice' ? 'freeze_ball'
            : p.element === 'fire' ? 'firen_ball'
              : p.element === 'dark' ? 'julian_ball'
                : 'davis_ball'
  );
  const age = p.age || tick + p.uid;
  const frameIdx = Math.floor(age / 2);

  if (drawEffectFrame(ctx, effectKey, frameIdx, sx, sy, dir, 'loop')) {
    return;
  }

  // Fallback crisp pixel dot only while PNG loads on very first frame
  ctx.save();
  ctx.fillStyle = p.color || '#ffffff';
  ctx.fillRect(Math.round(sx - 4), Math.round(sy - 4), 8, 8);
  ctx.restore();
}

function drawHazard(ctx, h, x, z, tick) {
  const ratio = Math.max(0, h.life / h.maxLife);

  if (h.kind === 'icePillar') {
    const key = h.effectKey || 'freeze_col_0';
    const age = h.maxLife - h.life;
    const frameIdx = h.life <= 5 ? Math.max(0, h.life - 1) : Math.min(5, Math.floor(age / 2));
    drawEffectFrame(ctx, key, frameIdx, x, z, 1, 'loop', Math.min(1, ratio * 2.5), false);
  } else if (h.kind === 'firePatch') {
    const frameIdx = Math.floor((tick + h.uid) / 2);
    drawEffectFrame(ctx, 'firen_grd', frameIdx, x, z, 1, 'loop', Math.min(1, ratio * 2.6), true);
  }
}

function drawOneShotEffect(ctx, ef, x, y, z) {
  const frameIdx = Math.floor(ef.age / (ef.ticksPerFrame || 2));
  const sy = z - y;
  const fade = ef.fade ? Math.max(0, 1 - ef.age / Math.max(1, ef.maxAge)) : 1;
  drawEffectFrame(ctx, ef.effectKey, frameIdx, x, sy, ef.facing || 1, ef.mode || 'loop', fade, false);
}

function drawBeamEffect(ctx, b, bx, by, tick) {
  const effectKey = b.effectKey || 'firen_flame';
  const ef = CLASSIC_EFFECTS[effectKey];
  if (!ef) return;

  const dir = b.facing || 1;
  const age = b.maxLife - b.life;
  const minX = dir === 1 ? bx - 10 : bx - b.range - 10;

  ctx.save();
  ctx.beginPath();
  ctx.rect(minX, by - 75, b.range + 24, 150);
  ctx.clip();

  if (effectKey === 'firen_flame') {
    const step = 36;
    const count = Math.ceil(b.range / step) + 1;
    for (let i = 0; i < count; i++) {
      const dist = i * step + (age * 3) % step;
      if (dist > b.range) continue;
      const sx = bx + dir * dist;
      const frame = Math.min(14, Math.floor(age * 0.7) + i);
      drawEffectFrame(ctx, 'firen_flame', frame, sx, by + 16, dir, 'loop', Math.min(1, (b.life / b.maxLife) * 1.8), true);
    }
  } else {
    const step = Math.max(40, Math.round(ef.w * 0.65));
    const count = Math.ceil(b.range / step) + 1;
    const baseFrame = Math.floor(tick / 2);
    for (let i = 0; i < count; i++) {
      const sx = bx + dir * (i * step + 28);
      drawEffectFrame(ctx, effectKey, baseFrame + i, sx, by, dir, 'loop', Math.min(1, (b.life / b.maxLife) * 1.6), true);
    }
  }

  ctx.restore();
}

