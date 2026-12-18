import { distXZ } from './physics.js';

const DIFF_CONFIG = {
  easy: { reactionRate: 0.22, blockChance: 0.14, specialChance: 0.08, aggressiveness: 0.42, thinkDelay: 12 },
  normal: { reactionRate: 0.46, blockChance: 0.34, specialChance: 0.22, aggressiveness: 0.65, thinkDelay: 7 },
  difficult: { reactionRate: 0.72, blockChance: 0.56, specialChance: 0.36, aggressiveness: 0.82, thinkDelay: 4 },
  crazy: { reactionRate: 0.92, blockChance: 0.76, specialChance: 0.52, aggressiveness: 0.95, thinkDelay: 2 },
};

export function computeAiInput(fighter, engine, difficulty = 'normal') {
  const cfg = DIFF_CONFIG[difficulty] || DIFF_CONFIG.normal;
  const out = {
    left: false,
    right: false,
    up: false,
    down: false,
    attack: false,
    jump: false,
    defend: false,
    run: false,
    quickSkill: -1,
  };

  if (fighter.state === 'dead' || fighter.state === 'lying' || fighter.state === 'fall') {
    return out;
  }

  // Throttle AI decisions slightly for natural human-like pacing
  fighter.aiCooldown = (fighter.aiCooldown || 0) - 1;
  if (fighter.aiCooldown > 0 && fighter.aiLastOut) {
    // Keep movement smooth between decision frames, clear one-shot triggers
    return {
      ...fighter.aiLastOut,
      attack: false,
      jump: false,
      quickSkill: -1,
    };
  }
  fighter.aiCooldown = cfg.thinkDelay;

  // 1. Check for incoming projectile threat -> defend or dodge on Z-axis
  for (const proj of engine.projectiles) {
    if (proj.team === fighter.team) continue;
    const dx = proj.x - fighter.x;
    const dz = Math.abs(proj.z - fighter.z);
    const approaching = (dx > 0 && proj.vx < 0) || (dx < 0 && proj.vx > 0);
    if (approaching && Math.abs(dx) < 155 && dz < 36) {
      if (Math.random() < cfg.blockChance) {
        out.defend = true;
        out.left = dx < 0;
        out.right = dx > 0;
        fighter.aiLastOut = out;
        return out;
      } else if (Math.random() < cfg.reactionRate) {
        out.up = fighter.z > (engine.stage.zMin + engine.stage.zMax) * 0.5;
        out.down = !out.up;
        fighter.aiLastOut = out;
        return out;
      }
    }
  }

  // 2. Check for nearby Milk (if low HP) or Beer (if low MP) or Weapon
  const wantMilk = fighter.hp < fighter.maxHp * 0.62;
  const wantBeer = fighter.mp < fighter.maxMp * 0.35;
  let targetItem = null;
  let bestItemDist = 260;

  for (const item of engine.items) {
    if (item.ownerId) continue;
    const isGoodDrink =
      (item.def.id === 'milk' && wantMilk) ||
      (item.def.id === 'beer' && wantBeer);
    const isGoodWeapon = item.def.kind === 'weapon' && !fighter.heldItem && Math.random() < 0.35;
    if (!isGoodDrink && !isGoodWeapon) continue;
    const d = distXZ(fighter, item);
    if (d < bestItemDist) {
      bestItemDist = d;
      targetItem = item;
    }
  }

  if (targetItem) {
    const dx = targetItem.x - fighter.x;
    const dz = targetItem.z - fighter.z;
    if (Math.abs(dx) < 30 && Math.abs(dz) < 22) {
      out.attack = true;
    } else {
      if (dx < -14) out.left = true;
      if (dx > 14) out.right = true;
      if (dz < -10) out.up = true;
      if (dz > 10) out.down = true;
      out.run = Math.abs(dx) > 120;
    }
    fighter.aiLastOut = out;
    return out;
  }

  // Use held drink immediately if safe-ish
  if (fighter.heldItem && fighter.heldItem.kind === 'drink') {
    out.attack = true;
    fighter.aiLastOut = out;
    return out;
  }

  // 3. Find nearest living opponent (ignore vanished ninjas unless very close)
  let target = null;
  let minDist = Infinity;
  for (const other of engine.fighters) {
    if (other.id === fighter.id || other.team === fighter.team || other.state === 'dead') continue;
    if (other.invisTimer > 0 && distXZ(fighter, other) > 95) continue;
    const d = distXZ(fighter, other);
    if (d < minDist) {
      minDist = d;
      target = other;
    }
  }

  if (!target) {
    fighter.aiLastOut = out;
    return out;
  }

  const dx = target.x - fighter.x;
  const absDx = Math.abs(dx);
  const dz = target.z - fighter.z;
  const absDz = Math.abs(dz);

  // Defensive check if opponent is swinging right in front of us
  if (
    absDx < 85 &&
    absDz < 30 &&
    (target.state === 'attack' || target.state === 'special' || target.state === 'dashAttack') &&
    Math.random() < cfg.blockChance
  ) {
    out.defend = true;
    fighter.facing = dx >= 0 ? 1 : -1;
    fighter.aiLastOut = out;
    return out;
  }

  // Support heal check (John)
  const healIdx = fighter.def.specials.findIndex((s) => s.type === 'heal');
  if (healIdx >= 0 && fighter.hp < fighter.maxHp * 0.55 && fighter.mp >= fighter.def.specials[healIdx].mpCost && absDx > 160) {
    out.quickSkill = healIdx;
    fighter.aiLastOut = out;
    return out;
  }

  // 4. Special moves decision
  if (fighter.def.specials.length > 0 && absDz < 36 && Math.random() < cfg.specialChance) {
    const affordable = fighter.def.specials
      .map((sp, idx) => ({ sp, idx }))
      .filter(({ sp }) => fighter.mp >= sp.mpCost && sp.type !== 'heal');

    if (affordable.length > 0) {
      const suited = affordable.filter(({ sp }) => {
        if (sp.type === 'projectile' || sp.type === 'multiProjectile' || sp.type === 'chase' || sp.type === 'beam') {
          return absDx > 110 && absDx < 460;
        }
        if (sp.type === 'dashStrike' || sp.type === 'blazeRun' || sp.type === 'spinMove') {
          return absDx > 70 && absDx < 250;
        }
        if (sp.type === 'aoe' || sp.type === 'uppercut' || sp.type === 'barrage' || sp.type === 'shield') {
          return absDx < 125;
        }
        if (sp.type === 'teleport' || sp.type === 'meteor' || sp.type === 'clone' || sp.type === 'invis') {
          return absDx > 120;
        }
        if (sp.type === 'summonWeapon') {
          return !fighter.heldItem && absDx > 130;
        }
        return true;
      });

      if (suited.length > 0) {
        const pick = suited[Math.floor(Math.random() * suited.length)];
        fighter.facing = dx >= 0 ? 1 : -1;
        out.quickSkill = pick.idx;
        fighter.aiLastOut = out;
        return out;
      }
    }
  }

  // 5. Positioning & Melee combat
  const meleeRange = fighter.heldItem ? (fighter.heldItem.range || 68) : 64;

  // Align Z-axis first
  if (absDz > 18) {
    out.up = dz < 0;
    out.down = dz > 0;
  }

  if (absDx > meleeRange) {
    out.left = dx < 0;
    out.right = dx > 0;
    if (absDx > 180 && Math.random() < cfg.aggressiveness) {
      out.run = true;
    }
  } else if (absDz <= 26) {
    fighter.facing = dx >= 0 ? 1 : -1;
    if (Math.random() < cfg.aggressiveness) {
      out.attack = true;
      if (Math.random() < 0.14 && fighter.y === 0) {
        out.jump = true;
      }
    } else {
      // Slight strafe / retreat spacing
      out.left = dx > 0;
      out.right = dx < 0;
    }
  }

  fighter.aiLastOut = out;
  return out;
}
