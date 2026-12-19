// Authentic LF2 original sprite-sheet metadata for projectiles, elemental hazards, beams, shields, heals & hit sparks.
// Verified pixel grids (cell w/h, cols per row, centerx/centery anchors, frame sequences) from classic LF2 data/*.txt.

export const CLASSIC_EFFECTS = {
  // === STARTER & CLASSIC PROJECTILES ===
  davis_ball: {
    src: './assets/sprite/sys/davis_ball.png',
    w: 81, h: 46, row: 4, cx: 56, cy: 24,
    loop: [0, 1, 2, 3],
    hit: [4, 5, 6, 7],
  },
  dennis_ball: {
    src: './assets/sprite/sys/dennis_ball.png',
    w: 81, h: 46, row: 4, cx: 56, cy: 24,
    loop: [0, 1, 2, 3],
    hit: [4, 5, 6, 7],
  },
  dennis_chase: {
    src: './assets/sprite/sys/dennis_chase.png',
    w: 81, h: 82, row: 4, cx: 41, cy: 41,
    loop: [0, 1, 9, 2, 10, 3],
    hit: [4, 5, 6, 7],
  },
  woody_ball: {
    src: './assets/sprite/sys/woody_ball.png',
    w: 81, h: 82, row: 4, cx: 40, cy: 41,
    loop: [0, 1, 2, 3],
    hit: [4, 5, 6, 7],
  },
  deep_ball: {
    src: './assets/sprite/sys/deep_ball.png',
    w: 81, h: 82, row: 4, cx: 40, cy: 41,
    loop: [0, 1, 2, 3],
    hit: [4, 5, 6],
  },
  john_ball: {
    src: './assets/sprite/sys/john_ball.png',
    w: 81, h: 82, row: 8, cx: 40, cy: 41,
    loop: [0, 1, 2, 3],
    hit: [4, 5, 6, 7],
  },
  john_biscuit: {
    src: './assets/sprite/sys/john_biscuit.png',
    w: 90, h: 20, row: 4, cx: 45, cy: 10,
    loop: [0, 1, 2, 3],
    hit: [8, 9, 10, 11],
  },
  john_shield: {
    src: './assets/sprite/sys/john_ball.png',
    w: 81, h: 82, row: 8, cx: 40, cy: 70,
    loop: [33, 34, 35],
    hit: [36, 37, 38, 39],
  },
  john_laser: {
    src: './assets/sprite/sys/john_ball2.png',
    w: 399, h: 39, row: 1, cx: 10, cy: 20,
    loop: [0, 1, 2, 3, 4, 5],
  },
  heal_aura: {
    src: './assets/sprite/sys/Heal.png',
    w: 199, h: 199, row: 7, cx: 72, cy: 112,
    loop: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
  },

  // === HENRY & RUDOLF ===
  henry_arrow1: {
    src: './assets/sprite/sys/henry_arrow1.png',
    w: 48, h: 48, row: 10, cx: 24, cy: 24,
    loop: [24, 25],
  },
  henry_arrow2: {
    src: './assets/sprite/sys/henry_arrow2.png',
    w: 48, h: 47, row: 6, cx: 19, cy: 24,
    loop: [0, 1, 2, 3, 4, 5],
    hit: [6, 7, 8, 9],
  },
  henry_wind: {
    src: './assets/sprite/sys/henry_wind.png',
    w: 81, h: 82, row: 4, cx: 36, cy: 64,
    loop: [4, 5, 6, 7],
  },
  rudolf_weapon: {
    src: './assets/sprite/sys/rudolf_weapon.png',
    w: 48, h: 48, row: 10, cx: 24, cy: 24,
    loop: [0, 1, 2, 3],
  },
  rudolf_smoke: {
    src: './assets/sprite/sys/rudolf_smoke.png',
    w: 79, h: 79, row: 6, cx: 39, cy: 74,
    loop: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
  },

  // === FIREN (FIRE) ===
  firen_ball: {
    src: './assets/sprite/sys/firen_ball.png',
    w: 81, h: 82, row: 4, cx: 51, cy: 41,
    loop: [0, 1, 2, 3, 4, 5],
    hit: [8, 9, 10, 11],
  },
  firen_flame: {
    src: './assets/sprite/sys/firen_flame.png',
    w: 59, h: 63, row: 6, cx: 12, cy: 48,
    loop: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
    hit: [10, 11, 12, 13, 14],
  },
  firen_grd: {
    src: './assets/sprite/sys/firen_grd.png',
    w: 35, h: 49, row: 4, cx: 17, cy: 46,
    loop: [0, 1, 2, 3, 4, 5, 6, 7],
    burn: [8, 9, 10, 11, 12, 13, 14, 15],
  },
  firen_exp: {
    src: './assets/sprite/sys/firen_exp.png',
    w: 159, h: 159, row: 5, cx: 79, cy: 146,
    loop: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
  },

  // === FREEZE (ICE) ===
  freeze_ball: {
    src: './assets/sprite/sys/freeze_ball.png',
    w: 81, h: 82, row: 4, cx: 40, cy: 41,
    loop: [0, 1, 2, 3, 8, 9],
    hit: [4, 5, 6, 7],
  },
  freeze_col_0: {
    src: './assets/sprite/sys/freeze_col.png',
    w: 109, h: 109, row: 7, cx: 52, cy: 106,
    loop: [0, 1, 2, 3, 4, 5],
  },
  freeze_col_1: {
    src: './assets/sprite/sys/freeze_col.png',
    w: 109, h: 109, row: 7, cx: 42, cy: 106,
    loop: [7, 8, 9, 10, 11, 12],
  },
  freeze_col_2: {
    src: './assets/sprite/sys/freeze_col.png',
    w: 109, h: 109, row: 7, cx: 36, cy: 106,
    loop: [14, 15, 16, 17, 18, 19],
  },
  freeze_ww: {
    src: './assets/sprite/sys/freeze_ww.png',
    w: 159, h: 159, row: 5, cx: 80, cy: 142,
    loop: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  },

  // === LOUIS / LOUISEX ===
  louis_ball: {
    src: './assets/sprite/sys/louis_ball.png',
    w: 81, h: 31, row: 6, cx: 56, cy: 16,
    loop: [0, 1],
    hit: [2, 3, 4, 5],
  },
  louisex_ball: {
    src: './assets/sprite/sys/louisEX_ball.png',
    w: 81, h: 41, row: 4, cx: 48, cy: 21,
    loop: [0, 1, 2, 3],
    hit: [4, 5, 6],
  },
  louis_ww: {
    src: './assets/sprite/sys/louisEX_ww.png',
    w: 320, h: 160, row: 1, cx: 160, cy: 132,
    loop: [0, 1, 2, 3, 4, 5, 6, 7, 8],
  },

  // === FIRZEN & JULIAN ===
  firzen_ball: {
    src: './assets/sprite/sys/firzen_ball.png',
    w: 129, h: 82, row: 4, cx: 88, cy: 41,
    loop: [0, 1, 2, 3],
    hit: [4, 5, 6, 7],
  },
  firzen_chasef: {
    src: './assets/sprite/sys/firzen_chasef.png',
    w: 81, h: 82, row: 4, cx: 44, cy: 41,
    loop: [0, 1, 2, 3],
    hit: [4, 5, 6, 7],
  },
  firzen_chasei: {
    src: './assets/sprite/sys/firzen_chasei.png',
    w: 81, h: 82, row: 4, cx: 41, cy: 43,
    loop: [0, 1, 2, 3],
    hit: [4, 5, 6, 7],
  },
  julian_ball: {
    src: './assets/sprite/sys/julian_ball.png',
    w: 81, h: 82, row: 4, cx: 40, cy: 41,
    loop: [0, 1, 2, 3],
    hit: [4, 5, 6],
  },
  julian_ball2: {
    src: './assets/sprite/sys/julian_ball2.png',
    w: 109, h: 99, row: 4, cx: 54, cy: 49,
    loop: [0, 1],
    hit: [4, 5, 6, 7],
  },
  julian_exp: {
    src: './assets/sprite/sys/julian_exp.png',
    w: 159, h: 159, row: 5, cx: 78, cy: 124,
    loop: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
  },

  // === BAT, JACK, JAN, JUSTIN, MONK ===
  bat_ball: {
    src: './assets/sprite/sys/bat_ball.png',
    w: 129, h: 34, row: 4, cx: 85, cy: 17,
    loop: [0, 1, 2],
    hit: [4, 5, 6, 7],
  },
  bat_chase2: {
    src: './assets/sprite/sys/bat_chase2.png',
    w: 81, h: 82, row: 4, cx: 43, cy: 39,
    loop: [0, 1, 2],
    hit: [4, 5, 6, 7],
  },
  jack_b: {
    src: './assets/sprite/sys/jack_b.png',
    w: 81, h: 82, row: 4, cx: 40, cy: 41,
    loop: [0, 1],
    hit: [4, 5, 6, 7],
  },
  jan_chaseh: {
    src: './assets/sprite/sys/jan_chaseh.png',
    w: 81, h: 82, row: 4, cx: 45, cy: 38,
    loop: [0, 1, 2, 3],
    hit: [4, 5, 6, 7],
  },
  jan_chase: {
    src: './assets/sprite/sys/jan_chase.png',
    w: 81, h: 82, row: 4, cx: 45, cy: 40,
    loop: [0, 1, 2, 3],
    hit: [4, 5, 6, 7],
  },
  jan_judgement: {
    src: './assets/sprite/sys/jan_ball2.png',
    w: 327, h: 331, row: 4, cx: 164, cy: 220,
    loop: [0, 1, 2, 3, 4, 5, 6, 7],
  },
  justin_ball: {
    src: './assets/sprite/sys/justin_ball.png',
    w: 81, h: 82, row: 4, cx: 40, cy: 41,
    loop: [0, 1],
    hit: [4, 5, 6],
  },
  monk_ball: {
    src: './assets/sprite/sys/monk_ball.png',
    w: 71, h: 99, row: 5, cx: 36, cy: 55,
    loop: [0, 1, 2, 3, 4],
  },

  // === HIT FLASHES & GUARD SPARKS ===
  sflash_light: {
    src: './assets/sprite/sys/sflash.png',
    w: 79, h: 79, row: 10, cx: 40, cy: 40,
    loop: [0, 1, 2, 3, 4, 5],
  },
  sflash_heavy: {
    src: './assets/sprite/sys/sflash.png',
    w: 79, h: 79, row: 10, cx: 40, cy: 40,
    loop: [6, 7, 8, 9, 10, 11, 13, 14, 15],
  },
  spark: {
    src: './assets/sprite/sys/spark.png',
    w: 99, h: 79, row: 5, cx: 50, cy: 40,
    loop: [0, 1, 2, 3, 4, 5, 6],
  },
};

export function resolveProjectileEffectKey(fighterId, specialId, element) {
  switch (specialId) {
    case 'dragon_palm': return 'henry_wind';
    case 'phoenix_palm': return 'louis_ball';
    case 'phoenix_palm_ex':
    case 'phoenix_dance': return 'louisex_ball';
    case 'shaolin_palm': return 'monk_ball';
    case 'multi_shot':
    case 'critical_shot': return 'henry_arrow2';
    case 'five_stars': return 'rudolf_weapon';
    case 'energy_disk': return 'john_biscuit';
    case 'whirlwind_ice': return 'freeze_ww';
    case 'overwhelming_disaster': return element === 'fire' ? 'firzen_chasef' : 'firzen_chasei';
    case 'jan_devils': return 'jan_chase';
    case 'soul_bomb': return 'julian_ball2';
    case 'skull_blast': return 'julian_ball';
    case 'summon_bats': return 'bat_chase2';
    case 'firzen_cannon': return 'firzen_ball';
    case 'eye_laser': return 'bat_ball';
    case 'inferno': return 'firen_flame';
    default: break;
  }

  switch (fighterId) {
    case 'davis': return 'davis_ball';
    case 'dennis': return specialId?.includes('chase') ? 'dennis_chase' : 'dennis_ball';
    case 'woody': return 'woody_ball';
    case 'firen': return element === 'fire' ? 'firen_ball' : 'firen_ball';
    case 'freeze': return 'freeze_ball';
    case 'john': return 'john_ball';
    case 'deep': return 'deep_ball';
    case 'henry':
    case 'hunter': return element === 'arrow' ? 'henry_arrow1' : 'henry_wind';
    case 'rudolf': return 'rudolf_weapon';
    case 'louis': return 'louis_ball';
    case 'louisEX': return 'louisex_ball';
    case 'firzen': return element === 'ice' ? 'freeze_ball' : 'firen_ball';
    case 'julian': return 'julian_ball';
    case 'bat': return element === 'dark' ? 'bat_chase2' : 'bat_ball';
    case 'jack': return 'jack_b';
    case 'jan': return element === 'energy' ? 'jan_chaseh' : 'jan_chase';
    case 'justin': return 'justin_ball';
    case 'monk': return 'monk_ball';
    case 'sorcerer': return element === 'ice' ? 'freeze_ball' : 'firen_ball';
    default:
      if (element === 'ice') return 'freeze_ball';
      if (element === 'fire') return 'firen_ball';
      if (element === 'arrow') return 'henry_arrow1';
      if (element === 'shuriken') return 'rudolf_weapon';
      if (element === 'dark') return 'julian_ball';
      return 'davis_ball';
  }
}
