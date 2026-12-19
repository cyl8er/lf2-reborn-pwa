import { getImage } from './assetLoader.js';
import { FIGHTER_THUMBS } from '../data/classicThumbs.js';
import { CLASSIC_EFFECTS } from '../data/classicEffects.js';

export function drawEffectFrame(ctx, effectKey, frameIdx, x, y, facing = 1, mode = 'loop', alpha = 1, loopWrap = true) {
  const ef = CLASSIC_EFFECTS[effectKey];
  if (!ef) return false;
  const frames = ef[mode] || ef.loop;
  if (!frames || frames.length === 0) return false;
  const img = getImage(ef.src);
  if (!img) return false;

  const idx = loopWrap
    ? ((frameIdx % frames.length) + frames.length) % frames.length
    : Math.max(0, Math.min(frames.length - 1, frameIdx));
  const pic = frames[idx];
  const colsPerRow = Math.max(1, ef.row);
  const colIdx = pic % colsPerRow;
  const rowIdx = Math.floor(pic / colsPerRow);
  const sx = colIdx * (ef.w + 1);
  const sy = rowIdx * (ef.h + 1);
  if (sx + ef.w > img.naturalWidth + 1 || sy + ef.h > img.naturalHeight + 1) return false;

  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  if (facing === -1) ctx.scale(-1, 1);
  if (alpha < 1) ctx.globalAlpha *= alpha;
  ctx.drawImage(img, sx, sy, ef.w, ef.h, -ef.cx, -ef.cy, ef.w, ef.h);
  ctx.restore();
  return true;
}

const WEAPON_IMG_MAP = {
  bat: './assets/sprite/sys/weapon0.png',
  knife: './assets/sprite/sys/weapon1.png',
  rock: './assets/sprite/sys/weapon2.png',
  boomerang: './assets/sprite/sys/weapon3.png',
  milk: './assets/sprite/sys/weapon6.png',
  beer: './assets/sprite/sys/weapon8.png',
  ice_sword: './assets/sprite/sys/weapon9.png',
};

function selectAnimKey(f) {
  switch (f.state) {
    case 'walk':
      return 'walk';
    case 'run':
      return 'run';
    case 'jump':
      return f.isDashJump ? 'dash' : 'jump';
    case 'crouch':
      return 'crouch';
    case 'roll':
      return 'roll';
    case 'defend':
      return 'defend';
    case 'attack':
      return f.comboStep === 3 ? 'attack3' : f.comboStep === 2 ? 'attack2' : 'attack1';
    case 'dashAttack':
      return f.isDashJump ? 'dashAttack' : 'runAttack';
    case 'jumpAttack':
      return 'jumpAttack';
    case 'hurt':
      return 'hurt';
    case 'levitated':
    case 'fall':
      return f.burnTimer > 0 ? 'burn' : 'fall';
    case 'lying':
    case 'dead':
      return 'lying';
    case 'frozen':
      return 'frozen';
    case 'drink':
      return 'drink';
    case 'special': {
      const ck = f.activeSpecial?.comboKey || '';
      if (ck.startsWith('du')) return 'specialU';
      if (ck.startsWith('dd')) return 'specialD';
      return 'specialF';
    }
    default:
      return 'idle';
  }
}

function getFrameInfo(f, tick) {
  const sp = f.def.spriteData;
  if (!sp || !sp.anims) return null;
  const key = selectAnimKey(f);
  const seq = sp.anims[key] && sp.anims[key].length > 0 ? sp.anims[key] : sp.anims.idle;
  if (!seq || seq.length === 0) return null;

  let idx = 0;
  if (key === 'idle') {
    idx = Math.floor(tick / 6) % seq.length;
  } else if (key === 'walk') {
    idx = Math.floor(tick / 4) % seq.length;
  } else if (key === 'run') {
    idx = Math.floor(tick / 3) % seq.length;
  } else if (key === 'jump') {
    idx = f.vy > 4 ? 0 : f.vy > -4 ? Math.min(1, seq.length - 1) : seq.length - 1;
  } else if (key === 'lying' || key === 'defend' || key === 'crouch' || key === 'frozen') {
    idx = Math.min(seq.length - 1, Math.floor(tick / 8) % seq.length);
  } else {
    // Action animation progresses smoothly across state duration
    idx = Math.min(seq.length - 1, Math.floor((f.stateElapsed || 0) / 3) % seq.length);
  }
  return seq[idx] || seq[0];
}

function findSheetForPic(sheets, pic) {
  for (const s of sheets) {
    if (pic >= s.start && pic <= s.end) return s;
  }
  return sheets[0] || null;
}

export function drawFighter(ctx, f, x, y, z, tick, highContrast = false) {
  const sp = f.def.spriteData;
  const screenX = Math.round(x);
  const screenY = Math.round(z - y);

  ctx.save();
  ctx.translate(screenX, screenY);

  // Rudolf vanish / wake-up invulnerability blink
  if (f.invisTimer > 0) {
    ctx.globalAlpha = f.control === 'p1' ? 0.35 : 0.14;
  }
  if (f.invulnTimer > 0 && Math.floor(tick / 2) % 2 === 0 && f.state !== 'roll') {
    ctx.globalAlpha *= 0.58;
  }

  // Authentic John reflective forcefield sprite
  if (f.shieldTimer > 0) {
    drawEffectFrame(ctx, 'john_shield', Math.floor(tick / 3), 0, 0, f.facing, 'loop', 0.9);
  }

  // Draw authentic classic LF2 sprite frame!
  let drewSprite = false;
  if (sp && sp.sheets) {
    const frameTuple = getFrameInfo(f, tick);
    if (frameTuple) {
      const [pic, cx, cy] = frameTuple;
      const sheet = findSheetForPic(sp.sheets, pic);
      const img = sheet ? getImage(sheet.src) : null;
      if (sheet && img) {
        const localIdx = pic - sheet.start;
        const colsPerRow = Math.max(1, sheet.row);
        const colIdx = localIdx % colsPerRow;
        const rowIdx = Math.floor(localIdx / colsPerRow);
        const sx = colIdx * (sheet.w + 1);
        const sy = rowIdx * (sheet.h + 1);

        if (sx + sheet.w <= img.naturalWidth + 1 && sy + sheet.h <= img.naturalHeight + 1) {
          ctx.save();
          if (f.facing === -1) {
            ctx.scale(-1, 1);
          }

          if (highContrast) {
            ctx.shadowColor = f.team === 1 ? '#38bdf8' : '#ef4444';
            ctx.shadowBlur = 4;
          }

          // Align classic centerx / centery to feet origin (0, 0)
          ctx.drawImage(
            img,
            sx,
            sy,
            sheet.w,
            sheet.h,
            -cx,
            -cy,
            sheet.w,
            sheet.h
          );

          // Hit impact flash tint
          if (f.hitFlashTimer > 0 && f.hitFlashTimer % 2 === 0) {
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = 0.45;
            ctx.drawImage(img, sx, sy, sheet.w, sheet.h, -cx, -cy, sheet.w, sheet.h);
          }

          // Held item visual next to hand / overhead
          if (f.heldItem) {
            drawHeldItemBadge(ctx, f.heldItem);
          }

          ctx.restore();
          drewSprite = true;
        }
      }
    }
  }

  // Ultra-brief fallback silhouette while PNG sheet loads on first frame
  if (!drewSprite) {
    ctx.fillStyle = f.def.aura || '#f59e0b';
    ctx.globalAlpha *= 0.6;
    ctx.beginPath();
    ctx.ellipse(0, -34, 16, 30, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Authentic LF2 burning body flames when set on fire
  if (f.burnTimer > 0 && f.state !== 'dead') {
    drawEffectFrame(ctx, 'firen_grd', Math.floor(tick / 2), 0, -6, 1, 'burn', 0.92);
  }

  ctx.restore();

  // Upright indicator tag + enemy mini HP bar
  if (f.state !== 'dead' && f.invisTimer === 0) {
    ctx.save();
    const tagY = screenY - 82;
    const isP1 = f.control === 'p1';
    const isP2 = f.control === 'p2';
    if (isP1 || isP2 || f.label === 'BOSS') {
      const badgeColor = isP1 ? '#f59e0b' : isP2 ? '#38bdf8' : '#ef4444';
      ctx.fillStyle = 'rgba(11, 14, 20, 0.84)';
      roundRect(ctx, screenX - 18, tagY - 11, 36, 14, 4);
      ctx.fill();
      ctx.strokeStyle = badgeColor;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = badgeColor;
      ctx.font = '700 9px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(f.label, screenX, tagY - 1);
    }

    // Mini overhead HP bar for non-P1 fighters
    if (f.control !== 'p1') {
      const bw = 38;
      const bx = screenX - bw * 0.5;
      const by = screenY - 78;
      ctx.fillStyle = 'rgba(9, 11, 16, 0.82)';
      ctx.fillRect(bx - 1, by - 1, bw + 2, 6);
      ctx.fillStyle = '#7f1d1d';
      ctx.fillRect(bx, by, bw * Math.max(0, f.darkHp / f.maxHp), 4);
      ctx.fillStyle = f.team === 1 ? '#38bdf8' : '#ef4444';
      ctx.fillRect(bx, by, bw * Math.max(0, f.hp / f.maxHp), 4);
    }
    ctx.restore();
  }
}

function drawHeldItemBadge(ctx, item) {
  ctx.save();
  if (item.heavy) {
    ctx.translate(0, -76);
    ctx.fillStyle = item.color;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (item.kind === 'drink') {
    ctx.translate(18, -36);
    ctx.fillStyle = item.color;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.3;
    roundRect(ctx, -4, -9, 9, 15, 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = item.accent;
    ctx.fillRect(-4, -4, 9, 4);
  } else {
    ctx.translate(18, -34);
    ctx.rotate(-0.45);
    ctx.fillStyle = item.color;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.3;
    roundRect(ctx, 0, -3, 28, 6, 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

export function drawGroundItem(ctx, item, x, y, z, tick) {
  const screenX = Math.round(x);
  const screenY = Math.round(z - y);
  ctx.save();
  ctx.translate(screenX, screenY);

  // Ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.38)';
  ctx.beginPath();
  ctx.ellipse(0, y, item.def.heavy ? 18 : 13, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  if (item.thrownByTeam) {
    ctx.rotate((tick * 0.45) % (Math.PI * 2));
  }

  // Render classic LF2 weapon sprite cell if loaded, otherwise crisp fallback
  const imgSrc = WEAPON_IMG_MAP[item.def.id];
  const img = imgSrc ? getImage(imgSrc) : null;
  if (img && img.naturalWidth >= 48) {
    const cellW = item.def.id === 'milk' || item.def.id === 'beer' ? 32 : 47;
    const cellH = item.def.id === 'milk' || item.def.id === 'beer' ? 36 : 47;
    const drawW = Math.min(cellW, img.naturalWidth);
    const drawH = Math.min(cellH, img.naturalHeight);
    ctx.drawImage(img, 0, 0, drawW, drawH, -drawW * 0.5, -drawH + 6, drawW, drawH);
  } else {
    const d = item.def;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.6;
    if (d.id === 'milk' || d.id === 'beer') {
      ctx.fillStyle = d.color;
      roundRect(ctx, -6, -18, 12, 18, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = d.accent;
      ctx.fillRect(-6, -11, 12, 6);
    } else if (d.id === 'rock') {
      ctx.fillStyle = d.color;
      ctx.beginPath();
      ctx.arc(0, -14, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillStyle = d.color;
      roundRect(ctx, -15, -7, 30, 6, 3);
      ctx.fill();
      ctx.stroke();
    }
  }

  ctx.restore();
}

export function getPortraitUrl(fighterDef) {
  return FIGHTER_THUMBS[fighterDef.id] || fighterDef.head || './assets/sprite/sys/davis_f.png';
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}
