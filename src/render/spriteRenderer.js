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

export const WEAPON_SPRITES = {
  bat: {
    src: './assets/sprite/sys/weapon0.png',
    w: 48, h: 48, row: 10,
    groundPic: 2, groundCx: 24, groundCy: 40,
    skyFrames: [0, 1, 2, 3, 4, 5, 6, 7],
    wp: {
      20: [24, 40], 21: [17, 41], 22: [12, 37], 23: [10, 33],
      24: [10, 29], 25: [12, 23], 31: [37, 19], 32: [37, 26], 35: [29, 40],
    },
  },
  rock: {
    src: './assets/sprite/sys/weapon1.png',
    w: 58, h: 58, row: 10,
    heavy: true,
    groundPic: 5, groundCx: 29, groundCy: 56,
    skyFrames: [0, 1, 2, 3, 4, 5],
  },
  knife: {
    src: './assets/sprite/sys/weapon4.png',
    w: 48, h: 48, row: 10,
    groundPic: 2, groundCx: 24, groundCy: 29,
    skyFrames: [0, 1, 2, 3, 4, 5, 6, 7],
    wp: {
      20: [24, 40], 21: [17, 41], 22: [12, 37], 23: [10, 33],
      24: [10, 29], 25: [12, 23], 31: [37, 19], 32: [37, 26], 35: [29, 40],
    },
  },
  milk: {
    src: './assets/sprite/sys/weapon6.png',
    w: 48, h: 48, row: 10,
    groundPic: 0, groundCx: 24, groundCy: 35,
    skyFrames: [0, 1, 2, 3, 4, 5, 6, 7],
    wp: {
      20: [24, 40], 21: [17, 41], 22: [12, 37], 23: [10, 33],
      24: [10, 29], 25: [12, 23], 31: [37, 19], 32: [37, 26], 35: [29, 40],
    },
  },
  ice_sword: {
    src: './assets/sprite/sys/weapon7.png',
    w: 69, h: 69, row: 10,
    groundPic: 2, groundCx: 36, groundCy: 56,
    skyFrames: [0, 1, 2, 3, 4, 5, 6, 7],
    wp: {
      20: [34, 66], 21: [26, 63], 22: [16, 57], 23: [12, 49],
      24: [8, 38], 25: [10, 29], 31: [61, 31], 32: [62, 38], 35: [47, 63],
    },
  },
  beer: {
    src: './assets/sprite/sys/weapon8.png',
    w: 48, h: 48, row: 10,
    groundPic: 0, groundCx: 24, groundCy: 35,
    skyFrames: [0, 1, 2, 3, 4, 5, 6, 7],
    wp: {
      20: [24, 40], 21: [17, 41], 22: [12, 37], 23: [10, 33],
      24: [12, 29], 25: [12, 24], 31: [33, 21], 32: [33, 25], 35: [26, 35],
    },
  },
  boomerang: {
    src: './assets/sprite/sys/weapon9.png',
    w: 48, h: 48, row: 10,
    groundPic: 17, groundCx: 25, groundCy: 33,
    skyFrames: [0, 1, 2, 3, 4, 5, 6, 7],
    wp: {
      20: [24, 40], 21: [17, 41], 22: [12, 37], 23: [10, 33],
      24: [10, 29], 25: [12, 23], 31: [37, 19], 32: [37, 26], 35: [29, 40],
    },
  },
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

          // Authentic LF2 held weapon / drink / heavy boulder sprite attached to fighter hand!
          if (f.heldItem) {
            drawHeldWeapon(ctx, f, f.heldItem);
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

function drawWeaponCell(ctx, spec, pic, dx, dy) {
  const img = getImage(spec.src);
  if (!img) return false;
  const cols = Math.max(1, spec.row);
  const sx = (pic % cols) * (spec.w + 1);
  const sy = Math.floor(pic / cols) * (spec.h + 1);
  if (sx + spec.w > img.naturalWidth + 1 || sy + spec.h > img.naturalHeight + 1) return false;
  ctx.drawImage(img, sx, sy, spec.w, spec.h, Math.round(dx), Math.round(dy), spec.w, spec.h);
  return true;
}

function drawHeldWeapon(ctx, f, item) {
  const spec = WEAPON_SPRITES[item.id];
  if (!spec) return;

  if (spec.heavy || item.heavy) {
    // Heavy boulder held overhead (authentic LF2 heavy_obj pose!)
    drawWeaponCell(ctx, spec, spec.groundPic, -spec.groundCx, -spec.groundCy - 46);
    return;
  }

  let weaponAct = 21;
  let hx = 10;
  let hy = -36;

  if (item.kind === 'drink') {
    if (f.state === 'drink') {
      weaponAct = 31;
      hx = 18;
      hy = -54;
    } else {
      weaponAct = 20;
      hx = 12;
      hy = -34;
    }
  } else if (f.state === 'attack' || f.state === 'dashAttack' || f.state === 'jumpAttack') {
    const el = f.stateElapsed || 0;
    if (el <= 2) {
      weaponAct = 32;
      hx = 2;
      hy = -56;
    } else if (el <= 5) {
      weaponAct = 23;
      hx = 22;
      hy = -34;
    } else if (el <= 8) {
      weaponAct = 24;
      hx = 26;
      hy = -28;
    } else {
      weaponAct = 25;
      hx = 22;
      hy = -22;
    }
  } else if (f.state === 'run') {
    weaponAct = 22;
    hx = 12;
    hy = -32;
  } else if (f.state === 'defend') {
    weaponAct = 21;
    hx = 11;
    hy = -36;
  } else {
    weaponAct = 21;
    hx = 10;
    hy = -36;
  }

  const grip = spec.wp?.[weaponAct] || [Math.floor(spec.w * 0.5), spec.h - 8];
  drawWeaponCell(ctx, spec, weaponAct, hx - grip[0], hy - grip[1]);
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

  const spec = WEAPON_SPRITES[item.def.id];
  if (spec) {
    if (item.thrownByTeam) {
      const frames = spec.skyFrames || [0];
      const pic = frames[Math.floor(tick / 2) % frames.length];
      if (item.vx < 0) ctx.scale(-1, 1);
      drawWeaponCell(ctx, spec, pic, -Math.floor(spec.w * 0.5), -Math.floor(spec.h * 0.5));
    } else {
      drawWeaponCell(ctx, spec, spec.groundPic, -spec.groundCx, -spec.groundCy + 4);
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
