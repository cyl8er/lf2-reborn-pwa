import { CLASSIC_SPRITES } from './classicAssets.js';

const RAW_FIGHTERS = [
  // ==================== 10 ORIGINAL LF2 HEROES ====================
  {
    id: 'davis', name: 'Davis', nameZh: '戴維斯', title: 'Dragon Brawler', titleZh: '昇龍鬥士', category: 'hero',
    maxHp: 500, maxMp: 500, attackPower: 34, weight: 1.0, aura: '#38bdf8',
    specials: [
      { id: 'energy_blast', name: 'Energy Blast', nameZh: '風車波', input: 'D→A', comboKey: 'dfA', mpCost: 70, type: 'projectile', damage: 58, knockbackX: 8.5, knockbackY: 5.5, speed: 12.5, radius: 20, element: 'energy', color: '#38bdf8', secondaryColor: '#e0f2fe' },
      { id: 'dragon_punch', name: 'Dragon Punch', nameZh: '昇龍霸', input: 'D↑A', comboKey: 'duA', mpCost: 105, type: 'uppercut', damage: 92, knockbackX: 5.5, knockbackY: 16.5, element: 'energy', color: '#60a5fa', secondaryColor: '#fef08a' },
      { id: 'hundred_fists', name: 'Fury Barrage', nameZh: '百烈拳', input: 'D↓A', comboKey: 'ddA', mpCost: 85, type: 'barrage', damage: 24, hits: 5, knockbackX: 9, knockbackY: 6, element: 'normal', color: '#f59e0b', secondaryColor: '#fef3c7' },
      { id: 'leap_attack', name: 'Leap Attack', nameZh: '纏龍腳', input: 'D↑J', comboKey: 'duJ', mpCost: 85, type: 'dashStrike', damage: 78, knockbackX: 11.5, knockbackY: 8.5, dashSpeed: 13.5, element: 'energy', color: '#38bdf8', secondaryColor: '#ffffff' },
    ],
  },
  {
    id: 'dennis', name: 'Dennis', nameZh: '丹尼斯', title: 'Chase Kick Master', titleZh: '追風腿王', category: 'hero',
    maxHp: 490, maxMp: 500, attackPower: 32, weight: 0.96, aura: '#38bdf8',
    specials: [
      { id: 'dennis_blast', name: 'Energy Blast', nameZh: '氣功波', input: 'D→A', comboKey: 'dfA', mpCost: 65, type: 'projectile', damage: 52, knockbackX: 7.5, knockbackY: 5, speed: 13.5, radius: 18, element: 'energy', color: '#38bdf8', secondaryColor: '#bae6fd' },
      { id: 'chase_ball', name: 'Chase Orb', nameZh: '追蹤波', input: 'D↑A', comboKey: 'duA', mpCost: 110, type: 'chase', damage: 74, knockbackX: 9, knockbackY: 7.5, speed: 7.8, radius: 22, element: 'energy', color: '#0ea5e9', secondaryColor: '#e0f2fe' },
      { id: 'whirlwind_kick', name: 'Whirlwind Kick', nameZh: '旋風腿', input: 'D↓A', comboKey: 'ddA', mpCost: 90, type: 'spinMove', damage: 30, hits: 4, knockbackX: 8.5, knockbackY: 7, dashSpeed: 7.5, element: 'wind', color: '#7dd3fc', secondaryColor: '#f8fafc' },
      { id: 'hundred_kicks', name: 'Rapid Kick', nameZh: '百烈腳', input: 'D→J', comboKey: 'dfJ', mpCost: 80, type: 'barrage', damage: 25, hits: 5, knockbackX: 10, knockbackY: 6, element: 'wind', color: '#38bdf8', secondaryColor: '#ffffff' },
    ],
  },
  {
    id: 'woody', name: 'Woody', nameZh: '胡迪', title: 'Phantom Striker', titleZh: '瞬移武者', category: 'hero',
    maxHp: 500, maxMp: 500, attackPower: 33, weight: 0.95, aura: '#4ade80',
    specials: [
      { id: 'tiger_dash', name: 'Tiger Dash', nameZh: '虎翔霸', input: 'D→A', comboKey: 'dfA', mpCost: 85, type: 'dashStrike', damage: 84, knockbackX: 12.5, knockbackY: 8.5, dashSpeed: 15, element: 'energy', color: '#4ade80', secondaryColor: '#dcfce7' },
      { id: 'flip_kick', name: 'Flip Kick', nameZh: '腳刀', input: 'D↑A', comboKey: 'duA', mpCost: 80, type: 'uppercut', damage: 78, knockbackX: 6, knockbackY: 16, element: 'wind', color: '#22c55e', secondaryColor: '#f0fdf4' },
      { id: 'twin_blades', name: 'Energy Blades', nameZh: '氣功波', input: 'D↓A', comboKey: 'ddA', mpCost: 90, type: 'multiProjectile', count: 2, spread: 0.22, damage: 48, knockbackX: 8, knockbackY: 5.5, speed: 13, radius: 17, element: 'energy', color: '#34d399', secondaryColor: '#ecfdf5' },
      { id: 'teleport_enemy', name: 'Blink Warp', nameZh: '瞬間轉移', input: 'D↑J', comboKey: 'duJ', mpCost: 70, type: 'teleport', damage: 42, knockbackX: 6, knockbackY: 7, element: 'wind', color: '#4ade80', secondaryColor: '#ffffff' },
    ],
  },
  {
    id: 'firen', name: 'Firen', nameZh: '火人', title: 'Flame Pyromancer', titleZh: '烈焰術士', category: 'hero',
    maxHp: 485, maxMp: 520, attackPower: 33, weight: 0.98, aura: '#f97316',
    specials: [
      { id: 'fireball', name: 'Fireball', nameZh: '豪火球', input: 'D→A', comboKey: 'dfA', mpCost: 70, type: 'projectile', damage: 66, knockbackX: 9.5, knockbackY: 7, speed: 12.2, radius: 22, element: 'fire', color: '#f97316', secondaryColor: '#fef08a' },
      { id: 'explosion', name: 'Explosion', nameZh: '大轟炸', input: 'D↑J', comboKey: 'duJ', mpCost: 145, type: 'aoe', damage: 118, radius: 155, knockbackX: 13.5, knockbackY: 14, element: 'fire', color: '#ef4444', secondaryColor: '#fde047' },
      { id: 'inferno', name: 'Inferno', nameZh: '火焰噴射', input: 'D↓J', comboKey: 'ddJ', mpCost: 95, type: 'beam', damage: 34, hits: 3, range: 195, knockbackX: 10, knockbackY: 7.5, element: 'fire', color: '#fb923c', secondaryColor: '#fef08a' },
      { id: 'blaze_run', name: 'Blaze Dash', nameZh: '烈火焚身', input: 'D→J', comboKey: 'dfJ', mpCost: 105, type: 'blazeRun', damage: 54, knockbackX: 8, knockbackY: 8.5, dashSpeed: 13.5, element: 'fire', color: '#ef4444', secondaryColor: '#fde047' },
    ],
  },
  {
    id: 'freeze', name: 'Freeze', nameZh: '冰人', title: 'Frost Sovereign', titleZh: '極冰術士', category: 'hero',
    maxHp: 485, maxMp: 520, attackPower: 32, weight: 0.98, aura: '#38bdf8',
    specials: [
      { id: 'ice_blast', name: 'Ice Blast', nameZh: '冷凍波', input: 'D→A', comboKey: 'dfA', mpCost: 75, type: 'projectile', damage: 58, knockbackX: 5.5, knockbackY: 4.5, speed: 11.8, radius: 21, element: 'ice', color: '#38bdf8', secondaryColor: '#f0f9ff' },
      { id: 'ice_column', name: 'Ice Spikes', nameZh: '冰柱突襲', input: 'D↑A', comboKey: 'duA', mpCost: 110, type: 'aoe', damage: 94, radius: 145, knockbackX: 8, knockbackY: 13.5, element: 'ice', color: '#7dd3fc', secondaryColor: '#ffffff' },
      { id: 'summon_sword', name: 'Ice Sword', nameZh: '召喚冰劍', input: 'D↓J', comboKey: 'ddJ', mpCost: 115, type: 'summonWeapon', weaponId: 'ice_sword', element: 'ice', color: '#bae6fd', secondaryColor: '#ffffff' },
      { id: 'whirlwind_ice', name: 'Whirlwind', nameZh: '白色龍捲風', input: 'D↑J', comboKey: 'duJ', mpCost: 140, type: 'chase', damage: 102, knockbackX: 9, knockbackY: 15, speed: 6.2, radius: 34, element: 'ice', color: '#bae6fd', secondaryColor: '#e0f2fe' },
    ],
  },
  {
    id: 'john', name: 'John', nameZh: '約翰', title: 'Aegis Mystic', titleZh: '聖盾法師', category: 'hero',
    maxHp: 500, maxMp: 560, attackPower: 30, weight: 1.0, aura: '#2dd4bf',
    specials: [
      { id: 'john_blast', name: 'Energy Blast', nameZh: '氣功波', input: 'D→A', comboKey: 'dfA', mpCost: 65, type: 'projectile', damage: 56, knockbackX: 8.5, knockbackY: 5.5, speed: 12.2, radius: 20, element: 'energy', color: '#2dd4bf', secondaryColor: '#ccfbf1' },
      { id: 'energy_disk', name: 'Energy Disk', nameZh: '追蹤飛盤', input: 'D↑A', comboKey: 'duA', mpCost: 110, type: 'chase', damage: 80, knockbackX: 9, knockbackY: 7, speed: 8.4, radius: 23, element: 'energy', color: '#14b8a6', secondaryColor: '#f0fdfa' },
      { id: 'energy_shield', name: 'Energy Shield', nameZh: '防護罩', input: 'D→J', comboKey: 'dfJ', mpCost: 80, type: 'shield', damage: 46, radius: 75, knockbackX: 11, knockbackY: 7.5, element: 'energy', color: '#2dd4bf', secondaryColor: '#ffffff' },
      { id: 'heal_self', name: 'Heal Aura', nameZh: '治療自己', input: 'D↑J', comboKey: 'duJ', mpCost: 165, type: 'heal', healAmount: 135, element: 'energy', color: '#4ade80', secondaryColor: '#dcfce7' },
    ],
  },
  {
    id: 'deep', name: 'Deep', nameZh: '迪普', title: 'Blade Vanguard', titleZh: '破空劍客', category: 'hero',
    maxHp: 520, maxMp: 480, attackPower: 38, weight: 1.05, aura: '#60a5fa',
    specials: [
      { id: 'energy_slash', name: 'Energy Slash', nameZh: '破空斬', input: 'D→A', comboKey: 'dfA', mpCost: 70, type: 'projectile', damage: 64, knockbackX: 9.5, knockbackY: 6, speed: 13.5, radius: 22, element: 'wind', color: '#60a5fa', secondaryColor: '#eff6ff' },
      { id: 'strike_slash', name: 'Strike Slash', nameZh: '霸王斬', input: 'D↓A', comboKey: 'ddA', mpCost: 85, type: 'uppercut', damage: 88, knockbackX: 8, knockbackY: 15.5, element: 'wind', color: '#38bdf8', secondaryColor: '#ffffff' },
      { id: 'leap_slash', name: 'Whirlwind Cut', nameZh: '屠龍斬', input: 'D↑J', comboKey: 'duJ', mpCost: 105, type: 'spinMove', damage: 34, hits: 4, knockbackX: 10, knockbackY: 10, dashSpeed: 8.5, element: 'wind', color: '#60a5fa', secondaryColor: '#dbeafe' },
      { id: 'dashing_strafe', name: 'Dashing Strafe', nameZh: '鬼哭斬', input: 'D→J', comboKey: 'dfJ', mpCost: 100, type: 'dashStrike', damage: 94, knockbackX: 12, knockbackY: 8.5, dashSpeed: 14.5, element: 'wind', color: '#93c5fd', secondaryColor: '#ffffff' },
    ],
  },
  {
    id: 'henry', name: 'Henry', nameZh: '亨利', title: 'Wind Archer', titleZh: '疾風射手', category: 'hero',
    maxHp: 470, maxMp: 530, attackPower: 31, weight: 0.94, aura: '#fbbf24',
    specials: [
      { id: 'dragon_palm', name: 'Dragon Palm', nameZh: '降龍掌', input: 'D→A', comboKey: 'dfA', mpCost: 70, type: 'projectile', damage: 62, knockbackX: 12, knockbackY: 7, speed: 12, radius: 24, element: 'wind', color: '#fbbf24', secondaryColor: '#fef9c3' },
      { id: 'sonata_death', name: 'Sonata Death', nameZh: '魔王樂章', input: 'D↑J', comboKey: 'duJ', mpCost: 160, type: 'aoe', damage: 112, radius: 195, knockbackX: 7, knockbackY: 16.5, element: 'wind', color: '#fbbf24', secondaryColor: '#fef08a' },
      { id: 'critical_shot', name: 'Critical Shot', nameZh: '穿空矢', input: 'D↓J', comboKey: 'ddJ', mpCost: 105, type: 'beam', damage: 86, hits: 1, range: 320, knockbackX: 13.5, knockbackY: 8.5, element: 'arrow', color: '#fde047', secondaryColor: '#ffffff' },
      { id: 'multi_shot', name: 'Multi Shot', nameZh: '五連矢', input: 'D→J', comboKey: 'dfJ', mpCost: 95, type: 'multiProjectile', count: 5, spread: 0.34, damage: 32, knockbackX: 7, knockbackY: 5, speed: 15.5, radius: 12, element: 'arrow', color: '#f59e0b', secondaryColor: '#fef3c7' },
    ],
  },
  {
    id: 'rudolf', name: 'Rudolf', nameZh: '魯道夫', title: 'Shadow Ninja', titleZh: '影分身忍者', category: 'hero',
    maxHp: 475, maxMp: 510, attackPower: 31, weight: 0.9, aura: '#ef4444',
    specials: [
      { id: 'five_stars', name: '5-Star Dart', nameZh: '五連鏢', input: 'D→A', comboKey: 'dfA', mpCost: 70, type: 'multiProjectile', count: 4, spread: 0.25, damage: 34, knockbackX: 6.5, knockbackY: 4.5, speed: 16, radius: 11, element: 'shuriken', color: '#e2e8f0', secondaryColor: '#ef4444' },
      { id: 'vanish', name: 'Hide / Vanish', nameZh: '隱身術', input: 'D↑J', comboKey: 'duJ', mpCost: 105, type: 'invis', duration: 150, element: 'wind', color: '#94a3b8', secondaryColor: '#f8fafc' },
      { id: 'double_clone', name: 'Double Clone', nameZh: '分身術', input: 'D↓J', comboKey: 'ddJ', mpCost: 180, type: 'clone', element: 'normal', color: '#ef4444', secondaryColor: '#1e293b' },
      { id: 'ninja_leap', name: 'Leap Attack', nameZh: '刺虎', input: 'D→J', comboKey: 'dfJ', mpCost: 80, type: 'dashStrike', damage: 80, knockbackX: 11, knockbackY: 7.5, dashSpeed: 16, element: 'normal', color: '#f87171', secondaryColor: '#ffffff' },
    ],
  },
  {
    id: 'louis', name: 'Louis', nameZh: '路易斯', title: 'Armored Paladin', titleZh: '鋼鐵重鎧', category: 'hero',
    maxHp: 580, maxMp: 460, attackPower: 40, weight: 1.25, aura: '#fbbf24',
    specials: [
      { id: 'thunder_punch', name: 'Thunder Punch', nameZh: '衝光拳', input: 'D→A', comboKey: 'dfA', mpCost: 80, type: 'dashStrike', damage: 94, knockbackX: 14, knockbackY: 9.5, dashSpeed: 14.5, element: 'energy', color: '#fbbf24', secondaryColor: '#ffffff' },
      { id: 'whirlwind_throw', name: 'Armor Surge', nameZh: '爆甲衝擊', input: 'D↑J', comboKey: 'duJ', mpCost: 125, type: 'uppercut', damage: 105, knockbackX: 10, knockbackY: 16.5, element: 'energy', color: '#fde047', secondaryColor: '#ffffff' },
      { id: 'phoenix_palm', name: 'Phoenix Palm', nameZh: '鳳凰展翅', input: 'D↓A', comboKey: 'ddA', mpCost: 110, type: 'aoe', damage: 96, radius: 135, knockbackX: 13, knockbackY: 11.5, element: 'energy', color: '#f59e0b', secondaryColor: '#fef08a' },
      { id: 'thunder_kick', name: 'Thunder Kick', nameZh: '無影腳', input: 'D→J', comboKey: 'dfJ', mpCost: 85, type: 'spinMove', damage: 32, hits: 4, knockbackX: 11, knockbackY: 8, dashSpeed: 10.5, element: 'energy', color: '#f59e0b', secondaryColor: '#fef3c7' },
    ],
  },

  // ==================== CLASSIC LF2 BOSSES & SPECIAL CHARACTERS ====================
  {
    id: 'firzen', name: 'Firzen', nameZh: '冰火人', title: 'Elemental Fusion', titleZh: '冰火合一', category: 'boss',
    maxHp: 620, maxMp: 600, attackPower: 42, weight: 1.08, aura: '#f97316',
    specials: [
      { id: 'firzen_cannon', name: 'Firzen Cannon', nameZh: '極地火山砲', input: 'D→J', comboKey: 'dfJ', mpCost: 130, type: 'beam', damage: 44, hits: 4, range: 340, knockbackX: 15, knockbackY: 10, element: 'fire', color: '#f97316', secondaryColor: '#38bdf8' },
      { id: 'overwhelming_disaster', name: 'Cataclysm', nameZh: '天災降臨', input: 'D↑A', comboKey: 'duA', mpCost: 160, type: 'meteor', damage: 78, count: 6, knockbackX: 10, knockbackY: 11.5, element: 'ice', color: '#38bdf8', secondaryColor: '#f97316' },
      { id: 'arctic_volcano', name: 'Arctic Volcano', nameZh: '冰火爆發', input: 'D↑J', comboKey: 'duJ', mpCost: 170, type: 'aoe', damage: 140, radius: 195, knockbackX: 15, knockbackY: 15.5, element: 'fire', color: '#f97316', secondaryColor: '#7dd3fc' },
      { id: 'fusion_orbs', name: 'Fusion Orbs', nameZh: '冰火雙球', input: 'D→A', comboKey: 'dfA', mpCost: 90, type: 'multiProjectile', count: 2, spread: 0.16, damage: 62, knockbackX: 10, knockbackY: 7, speed: 13.2, radius: 22, element: 'fire', color: '#fb923c', secondaryColor: '#38bdf8' },
    ],
  },
  {
    id: 'julian', name: 'Julian', nameZh: '邪鬼', title: 'Dark Overlord', titleZh: '黑暗魔尊', category: 'boss',
    maxHp: 680, maxMp: 640, attackPower: 46, weight: 1.25, aura: '#ef4444',
    specials: [
      { id: 'soul_bomb', name: 'Soul Bomb', nameZh: '殘影巨砲', input: 'D→A', comboKey: 'dfA', mpCost: 130, type: 'chase', damage: 112, knockbackX: 13, knockbackY: 11.5, speed: 8.6, radius: 34, element: 'dark', color: '#dc2626', secondaryColor: '#18181b' },
      { id: 'dark_uppercut', name: 'Uppercut', nameZh: '邪鬼昇龍', input: 'D↑A', comboKey: 'duA', mpCost: 100, type: 'uppercut', damage: 115, knockbackX: 8, knockbackY: 17.5, element: 'dark', color: '#b91c1c', secondaryColor: '#fecaca' },
      { id: 'skull_barrage', name: 'Skull Blast', nameZh: '化骨連彈', input: 'D↓A', comboKey: 'ddA', mpCost: 105, type: 'multiProjectile', count: 4, spread: 0.24, damage: 45, knockbackX: 9, knockbackY: 6, speed: 13, radius: 17, element: 'dark', color: '#ef4444', secondaryColor: '#fca5a5' },
      { id: 'big_bang', name: 'Big Bang', nameZh: '邪鬼爆發', input: 'D↑J', comboKey: 'duJ', mpCost: 170, type: 'aoe', damage: 145, radius: 210, knockbackX: 16, knockbackY: 15, element: 'dark', color: '#991b1b', secondaryColor: '#f87171' },
    ],
  },
  {
    id: 'louisEX', name: 'LouisEX', nameZh: '真·路易斯', title: 'Phoenix Lance', titleZh: '鳳凰槍聖', category: 'boss',
    maxHp: 600, maxMp: 580, attackPower: 44, weight: 1.12, aura: '#fbbf24',
    specials: [
      { id: 'phoenix_dance', name: 'Phoenix Dance', nameZh: '鳳凰亂舞', input: 'D→A', comboKey: 'dfA', mpCost: 95, type: 'dashStrike', damage: 104, knockbackX: 14, knockbackY: 9.5, dashSpeed: 16.5, element: 'energy', color: '#fbbf24', secondaryColor: '#ffffff' },
      { id: 'phoenix_upper', name: 'Lance Rise', nameZh: '衝天槍', input: 'D↑A', comboKey: 'duA', mpCost: 105, type: 'uppercut', damage: 110, knockbackX: 9, knockbackY: 17, element: 'energy', color: '#f59e0b', secondaryColor: '#fef08a' },
      { id: 'phoenix_waves', name: 'Phoenix Waves', nameZh: '鳳凰連波', input: 'D↓A', comboKey: 'ddA', mpCost: 100, type: 'multiProjectile', count: 3, spread: 0.22, damage: 52, knockbackX: 10, knockbackY: 6.5, speed: 14, radius: 19, element: 'energy', color: '#fbbf24', secondaryColor: '#fef9c3' },
      { id: 'phoenix_nova', name: 'Golden Nova', nameZh: '鳳凰烈破', input: 'D↑J', comboKey: 'duJ', mpCost: 150, type: 'aoe', damage: 128, radius: 175, knockbackX: 14, knockbackY: 13.5, element: 'energy', color: '#f59e0b', secondaryColor: '#ffffff' },
    ],
  },
  {
    id: 'bat', name: 'Bat', nameZh: '蝙蝠', title: 'Crimson Phantom', titleZh: '赤影蝙蝠', category: 'boss',
    maxHp: 560, maxMp: 560, attackPower: 38, weight: 0.96, aura: '#f43f5e',
    specials: [
      { id: 'laser_eye', name: 'Eye Laser', nameZh: '雷射眼', input: 'D→A', comboKey: 'dfA', mpCost: 90, type: 'beam', damage: 42, hits: 3, range: 310, knockbackX: 12, knockbackY: 8, element: 'dark', color: '#f43f5e', secondaryColor: '#ffe4e6' },
      { id: 'summon_bats', name: 'Summon Bats', nameZh: '召喚蝙蝠', input: 'D↑J', comboKey: 'duJ', mpCost: 125, type: 'chase', damage: 78, knockbackX: 8, knockbackY: 8, speed: 9.2, radius: 26, element: 'dark', color: '#e11d48', secondaryColor: '#1f2937' },
      { id: 'crimson_surge', name: 'Crimson Burst', nameZh: '血影衝擊', input: 'D↓A', comboKey: 'ddA', mpCost: 110, type: 'aoe', damage: 102, radius: 150, knockbackX: 12, knockbackY: 11.5, element: 'dark', color: '#e11d48', secondaryColor: '#fda4af' },
      { id: 'speed_punch', name: 'Speed Punch', nameZh: '超速拳', input: 'D→J', comboKey: 'dfJ', mpCost: 85, type: 'dashStrike', damage: 96, knockbackX: 14, knockbackY: 9, dashSpeed: 17.5, element: 'dark', color: '#fb7185', secondaryColor: '#ffffff' },
    ],
  },
  {
    id: 'knight', name: 'Knight', nameZh: '騎士', title: 'Iron Vanguard', titleZh: '重甲騎士', category: 'classic',
    maxHp: 540, maxMp: 380, attackPower: 37, weight: 1.28, aura: '#94a3b8',
    specials: [
      { id: 'knight_slash', name: 'Shield Charge', nameZh: '盾牌衝鋒', input: 'D→A', comboKey: 'dfA', mpCost: 75, type: 'dashStrike', damage: 76, knockbackX: 12.5, knockbackY: 8, dashSpeed: 12.5, element: 'normal', color: '#cbd5e1', secondaryColor: '#ffffff' },
      { id: 'knight_guard', name: 'Iron Aegis', nameZh: '鐵壁防禦', input: 'D↑J', comboKey: 'duJ', mpCost: 80, type: 'shield', damage: 44, radius: 78, knockbackX: 11, knockbackY: 7, element: 'normal', color: '#94a3b8', secondaryColor: '#ffffff' },
      { id: 'knight_cleave', name: 'Heavy Cleave', nameZh: '重劍斬', input: 'D↓A', comboKey: 'ddA', mpCost: 85, type: 'uppercut', damage: 84, knockbackX: 9, knockbackY: 14, element: 'normal', color: '#cbd5e1', secondaryColor: '#f8fafc' },
      { id: 'knight_spin', name: 'Steel Spin', nameZh: '旋風斬', input: 'D→J', comboKey: 'dfJ', mpCost: 90, type: 'spinMove', damage: 30, hits: 4, knockbackX: 10, knockbackY: 8, dashSpeed: 8, element: 'normal', color: '#cbd5e1', secondaryColor: '#ffffff' },
    ],
  },
  {
    id: 'monk', name: 'Monk', nameZh: '和尚', title: 'Shaolin Palm', titleZh: '少林掌門', category: 'classic',
    maxHp: 490, maxMp: 440, attackPower: 35, weight: 1.05, aura: '#f59e0b',
    specials: [
      { id: 'monk_palm', name: 'Buddha Palm', nameZh: '密宗大手印', input: 'D→A', comboKey: 'dfA', mpCost: 75, type: 'projectile', damage: 64, knockbackX: 12, knockbackY: 7, speed: 11.5, radius: 24, element: 'energy', color: '#f59e0b', secondaryColor: '#fef3c7' },
      { id: 'monk_wave', name: 'Chi Shockwave', nameZh: '氣震波', input: 'D↑A', comboKey: 'duA', mpCost: 100, type: 'aoe', damage: 86, radius: 135, knockbackX: 11, knockbackY: 12, element: 'energy', color: '#fbbf24', secondaryColor: '#ffffff' },
      { id: 'monk_barrage', name: 'Palm Flurry', nameZh: '連環掌', input: 'D↓A', comboKey: 'ddA', mpCost: 85, type: 'barrage', damage: 24, hits: 5, knockbackX: 9, knockbackY: 6.5, element: 'normal', color: '#f59e0b', secondaryColor: '#fef3c7' },
      { id: 'monk_dash', name: 'Zen Strike', nameZh: '伏虎突擊', input: 'D→J', comboKey: 'dfJ', mpCost: 80, type: 'dashStrike', damage: 78, knockbackX: 11.5, knockbackY: 8, dashSpeed: 13.5, element: 'energy', color: '#fbbf24', secondaryColor: '#ffffff' },
    ],
  },
  {
    id: 'sorcerer', name: 'Sorcerer', nameZh: '魔導士', title: 'Twin Element Mage', titleZh: '冰火魔導士', category: 'classic',
    maxHp: 430, maxMp: 560, attackPower: 28, weight: 0.94, aura: '#38bdf8',
    specials: [
      { id: 'sorc_ice', name: 'Ice Bolt', nameZh: '冰凍球', input: 'D→A', comboKey: 'dfA', mpCost: 70, type: 'projectile', damage: 52, knockbackX: 6.5, knockbackY: 5, speed: 11.5, radius: 19, element: 'ice', color: '#38bdf8', secondaryColor: '#e0f2fe' },
      { id: 'sorc_fire', name: 'Fire Bolt', nameZh: '火球術', input: 'D↑A', comboKey: 'duA', mpCost: 70, type: 'projectile', damage: 58, knockbackX: 9, knockbackY: 6.5, speed: 12, radius: 20, element: 'fire', color: '#f97316', secondaryColor: '#fef08a' },
      { id: 'sorc_heal', name: 'Heal Allies', nameZh: '群體治療', input: 'D↓J', comboKey: 'ddJ', mpCost: 150, type: 'heal', healAmount: 115, element: 'energy', color: '#4ade80', secondaryColor: '#dcfce7' },
      { id: 'sorc_nova', name: 'Arcane Burst', nameZh: '元素衝擊', input: 'D↑J', comboKey: 'duJ', mpCost: 115, type: 'aoe', damage: 88, radius: 140, knockbackX: 10, knockbackY: 11, element: 'ice', color: '#38bdf8', secondaryColor: '#f97316' },
    ],
  },
  {
    id: 'jack', name: 'Jack', nameZh: '傑克', title: 'Flash Kicker', titleZh: '閃光腿傑克', category: 'classic',
    maxHp: 440, maxMp: 450, attackPower: 31, weight: 0.96, aura: '#f59e0b',
    specials: [
      { id: 'jack_blast', name: 'Energy Blast', nameZh: '能量波', input: 'D→A', comboKey: 'dfA', mpCost: 65, type: 'projectile', damage: 52, knockbackX: 8, knockbackY: 5, speed: 12.5, radius: 18, element: 'energy', color: '#fbbf24', secondaryColor: '#fef9c3' },
      { id: 'jack_kick', name: 'Flash Kick', nameZh: '倒掛金鉤', input: 'D↑A', comboKey: 'duA', mpCost: 80, type: 'uppercut', damage: 80, knockbackX: 6.5, knockbackY: 15.5, element: 'wind', color: '#f59e0b', secondaryColor: '#ffffff' },
      { id: 'jack_spin', name: 'Spin Kick', nameZh: '迴旋踢', input: 'D↓A', comboKey: 'ddA', mpCost: 85, type: 'spinMove', damage: 26, hits: 4, knockbackX: 8.5, knockbackY: 6.5, dashSpeed: 8.5, element: 'wind', color: '#fbbf24', secondaryColor: '#ffffff' },
      { id: 'jack_dash', name: 'Jack Dash', nameZh: '飛身衝刺', input: 'D→J', comboKey: 'dfJ', mpCost: 75, type: 'dashStrike', damage: 72, knockbackX: 10.5, knockbackY: 7, dashSpeed: 14, element: 'normal', color: '#fbbf24', secondaryColor: '#ffffff' },
    ],
  },
  {
    id: 'mark', name: 'Mark', nameZh: '馬克', title: 'Crash Heavyweight', titleZh: '重拳馬克', category: 'classic',
    maxHp: 560, maxMp: 380, attackPower: 40, weight: 1.35, aura: '#fb923c',
    specials: [
      { id: 'mark_crash', name: 'Crash Punch', nameZh: '野牛衝撞', input: 'D→A', comboKey: 'dfA', mpCost: 80, type: 'dashStrike', damage: 90, knockbackX: 14, knockbackY: 9, dashSpeed: 13.5, element: 'normal', color: '#fb923c', secondaryColor: '#ffedd5' },
      { id: 'mark_upper', name: 'Body Slam', nameZh: '重磅升龍', input: 'D↑A', comboKey: 'duA', mpCost: 90, type: 'uppercut', damage: 92, knockbackX: 8, knockbackY: 15, element: 'normal', color: '#f97316', secondaryColor: '#ffffff' },
      { id: 'mark_quake', name: 'Ground Pound', nameZh: '震地猛擊', input: 'D↓A', comboKey: 'ddA', mpCost: 100, type: 'aoe', damage: 94, radius: 135, knockbackX: 12, knockbackY: 12, element: 'normal', color: '#fb923c', secondaryColor: '#fef3c7' },
      { id: 'mark_fists', name: 'Heavy Flurry', nameZh: '重拳連打', input: 'D→J', comboKey: 'dfJ', mpCost: 85, type: 'barrage', damage: 28, hits: 4, knockbackX: 10, knockbackY: 7, element: 'normal', color: '#f97316', secondaryColor: '#ffffff' },
    ],
  },
  {
    id: 'jan', name: 'Jan', nameZh: '珍', title: 'Angel Priestess', titleZh: '天使祭司', category: 'classic',
    maxHp: 460, maxMp: 560, attackPower: 28, weight: 0.92, aura: '#f472b6',
    specials: [
      { id: 'jan_devils', name: "Devil's Judgment", nameZh: '惡魔審判', input: 'D↑A', comboKey: 'duA', mpCost: 125, type: 'meteor', damage: 64, count: 5, knockbackX: 9, knockbackY: 10, element: 'energy', color: '#f472b6', secondaryColor: '#fce7f3' },
      { id: 'jan_blessing', name: "Angel's Blessing", nameZh: '天使祝福', input: 'D↑J', comboKey: 'duJ', mpCost: 155, type: 'heal', healAmount: 145, element: 'energy', color: '#4ade80', secondaryColor: '#dcfce7' },
      { id: 'jan_orb', name: 'Light Orb', nameZh: '聖光波', input: 'D→A', comboKey: 'dfA', mpCost: 65, type: 'chase', damage: 56, knockbackX: 7.5, knockbackY: 5.5, speed: 8.5, radius: 19, element: 'energy', color: '#f472b6', secondaryColor: '#ffffff' },
      { id: 'jan_shield', name: 'Holy Barrier', nameZh: '聖光護盾', input: 'D→J', comboKey: 'dfJ', mpCost: 85, type: 'shield', damage: 42, radius: 80, knockbackX: 10, knockbackY: 6.5, element: 'energy', color: '#f9a8d4', secondaryColor: '#ffffff' },
    ],
  },
  {
    id: 'justin', name: 'Justin', nameZh: '賈斯汀', title: 'Dark Wolf', titleZh: '暗影賈斯汀', category: 'classic',
    maxHp: 480, maxMp: 500, attackPower: 34, weight: 0.98, aura: '#dc2626',
    specials: [
      { id: 'justin_blast', name: 'Wolf Blast', nameZh: '暗狼波', input: 'D→A', comboKey: 'dfA', mpCost: 70, type: 'projectile', damage: 60, knockbackX: 9, knockbackY: 6, speed: 12.5, radius: 20, element: 'dark', color: '#dc2626', secondaryColor: '#fca5a5' },
      { id: 'justin_punch', name: 'Wolf Punch', nameZh: '狂狼拳', input: 'D↓A', comboKey: 'ddA', mpCost: 85, type: 'barrage', damage: 26, hits: 5, knockbackX: 10, knockbackY: 6.5, element: 'dark', color: '#ef4444', secondaryColor: '#ffffff' },
      { id: 'justin_dash', name: 'Dark Lunge', nameZh: '暗影突刺', input: 'D→J', comboKey: 'dfJ', mpCost: 85, type: 'dashStrike', damage: 82, knockbackX: 11.5, knockbackY: 8, dashSpeed: 14.5, element: 'dark', color: '#dc2626', secondaryColor: '#ffffff' },
      { id: 'justin_burst', name: 'Shadow Burst', nameZh: '暗黑衝擊', input: 'D↑J', comboKey: 'duJ', mpCost: 115, type: 'aoe', damage: 95, radius: 145, knockbackX: 12, knockbackY: 11, element: 'dark', color: '#b91c1c', secondaryColor: '#f87171' },
    ],
  },
  {
    id: 'hunter', name: 'Hunter', nameZh: '弓箭手', title: 'Forest Archer', titleZh: '森林獵手', category: 'classic',
    maxHp: 390, maxMp: 420, attackPower: 26, weight: 0.9, aura: '#84cc16',
    specials: [
      { id: 'hunter_arrow', name: 'Arrow Shot', nameZh: '疾箭射擊', input: 'D→A', comboKey: 'dfA', mpCost: 50, type: 'projectile', damage: 46, knockbackX: 7.5, knockbackY: 4.5, speed: 14.5, radius: 12, element: 'arrow', color: '#a3e635', secondaryColor: '#fef9c3' },
      { id: 'hunter_fan', name: 'Triple Arrow', nameZh: '三連矢', input: 'D→J', comboKey: 'dfJ', mpCost: 85, type: 'multiProjectile', count: 3, spread: 0.28, damage: 32, knockbackX: 6.5, knockbackY: 4.5, speed: 15, radius: 11, element: 'arrow', color: '#84cc16', secondaryColor: '#ffffff' },
      { id: 'hunter_pierce', name: 'Snipe Shot', nameZh: '狙擊箭', input: 'D↓A', comboKey: 'ddA', mpCost: 95, type: 'beam', damage: 72, hits: 1, range: 290, knockbackX: 11, knockbackY: 6.5, element: 'arrow', color: '#bef264', secondaryColor: '#ffffff' },
      { id: 'hunter_roll', name: 'Quick Leap', nameZh: '獵手飛踢', input: 'D↑A', comboKey: 'duA', mpCost: 70, type: 'dashStrike', damage: 64, knockbackX: 9.5, knockbackY: 7, dashSpeed: 13.5, element: 'normal', color: '#a3e635', secondaryColor: '#ffffff' },
    ],
  },
  {
    id: 'bandit', name: 'Bandit', nameZh: '山賊', title: 'Street Brawler', titleZh: '街頭山賊', category: 'classic',
    maxHp: 380, maxMp: 350, attackPower: 28, weight: 0.92, aura: '#d97706',
    specials: [
      { id: 'bandit_rush', name: 'Wild Rush', nameZh: '蠻橫衝撞', input: 'D→A', comboKey: 'dfA', mpCost: 65, type: 'dashStrike', damage: 64, knockbackX: 10.5, knockbackY: 7, dashSpeed: 13, element: 'normal', color: '#d97706', secondaryColor: '#fef3c7' },
      { id: 'bandit_upper', name: 'Street Upper', nameZh: '街頭重鉤', input: 'D↑A', comboKey: 'duA', mpCost: 75, type: 'uppercut', damage: 72, knockbackX: 6.5, knockbackY: 14, element: 'normal', color: '#f59e0b', secondaryColor: '#ffffff' },
      { id: 'bandit_flurry', name: 'Brawl Flurry', nameZh: '亂拳猛打', input: 'D↓A', comboKey: 'ddA', mpCost: 75, type: 'barrage', damage: 20, hits: 5, knockbackX: 8, knockbackY: 5.5, element: 'normal', color: '#d97706', secondaryColor: '#ffffff' },
      { id: 'bandit_spin', name: 'Spin Tackle', nameZh: '旋轉猛衝', input: 'D→J', comboKey: 'dfJ', mpCost: 80, type: 'spinMove', damage: 24, hits: 4, knockbackX: 9, knockbackY: 6.5, dashSpeed: 8.5, element: 'normal', color: '#f59e0b', secondaryColor: '#ffffff' },
    ],
  },
];

// Merge real classic LF2 sprite sheets, portraits, and physics stats into every fighter!
export const FIGHTERS = RAW_FIGHTERS.map((f) => {
  const sp = CLASSIC_SPRITES[f.id] || CLASSIC_SPRITES.davis;
  const p = sp.physics;
  return {
    ...f,
    hidden: false, // All 23 classic characters playable out of the box!
    head: sp.head,
    spriteData: sp,
    // Authentic LF2 scaled speeds (original .txt walking_speed=7 -> ~4.8 px/tick, running_speed=13 -> ~9.0 px/tick)
    walkSpeed: Math.max(3.4, Math.min(6.0, p.walkSpeed * 0.68)),
    walkSpeedZ: Math.max(2.0, Math.min(4.0, p.walkSpeedZ * 0.85)),
    runSpeed: Math.max(6.8, Math.min(11.2, p.runSpeed * 0.7)),
    runSpeedZ: Math.max(1.8, Math.min(3.5, p.runSpeedZ * 0.9)),
    // Authentic LF2 jump & dash-jump physics! (GRAVITY = 1.7)
    jumpPower: Math.max(14.5, Math.min(18.5, p.jumpHeight || 16.5)),
    jumpDist: Math.max(5.0, Math.min(9.2, (p.jumpDist || 16) * 0.44)),
    jumpDistZ: Math.max(2.0, Math.min(4.5, (p.jumpDistZ || 4) * 0.65)),
    dashHeight: Math.max(9.5, Math.min(13.0, p.dashHeight || 11.0)),
    dashDist: Math.max(9.0, Math.min(14.5, (p.dashDist || 19) * 0.62)),
    dashDistZ: Math.max(2.2, Math.min(4.8, (p.dashDistZ || 6) * 0.52)),
  };
});

export function getFighterById(id) {
  return FIGHTERS.find((f) => f.id === id) || FIGHTERS[0];
}
