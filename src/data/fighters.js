import { CLASSIC_SPRITES } from './classicAssets.js';

// Authentic Little Fighter 2 v2.0a Character Roster, Official Movement Speeds & Accurate Special Moves
// (Note: html5-lf2's .txt files were from a "強化版" turbo mod, so movement speeds and movesets here
//  are carefully calibrated to authentic Marti Wong & Starsky Wong LF2 v2.0a values!)

const RAW_FIGHTERS = [
  // ==================== 10 ORIGINAL LF2 HEROES ====================
  {
    id: 'davis', name: 'Davis', nameZh: '戴維斯', title: 'Dragon Brawler', titleZh: '昇龍鬥士', category: 'hero',
    maxHp: 500, maxMp: 500, attackPower: 32, weight: 1.0, aura: '#38bdf8',
    walkSpeed: 3.4, walkSpeedZ: 1.8, runSpeed: 6.8, runSpeedZ: 1.4,
    jumpPower: 16.0, jumpDist: 4.8, jumpDistZ: 2.0, dashHeight: 10.8, dashDist: 8.2, dashDistZ: 2.3,
    specials: [
      { id: 'energy_blast', name: 'Energy Blast', nameZh: '氣功波', input: 'D→A', comboKey: 'dfA', mpCost: 40, type: 'projectile', damage: 46, knockbackX: 7.5, knockbackY: 4.5, speed: 10.5, radius: 18, element: 'energy', color: '#38bdf8', secondaryColor: '#e0f2fe' },
      { id: 'dragon_punch', name: 'Dragon Punch', nameZh: '昇龍霸', input: 'D↑A', comboKey: 'duA', mpCost: 225, type: 'uppercut', damage: 96, knockbackX: 5.5, knockbackY: 16.5, element: 'energy', color: '#60a5fa', secondaryColor: '#fef08a' },
      { id: 'shrafe', name: 'Shrafe', nameZh: '百烈拳', input: 'D↓A', comboKey: 'ddA', mpCost: 75, type: 'barrage', damage: 22, hits: 5, knockbackX: 8.5, knockbackY: 5.5, element: 'normal', color: '#f59e0b', secondaryColor: '#fef3c7' },
      { id: 'leap_attack', name: 'Leap Attack', nameZh: '纏龍腳', input: 'D↑J', comboKey: 'duJ', mpCost: 25, type: 'dashStrike', damage: 64, knockbackX: 9.5, knockbackY: 7.5, dashSpeed: 9.8, element: 'normal', color: '#38bdf8', secondaryColor: '#ffffff' },
    ],
  },
  {
    id: 'dennis', name: 'Dennis', nameZh: '丹尼斯', title: 'Chase Kick Master', titleZh: '追風腿王', category: 'hero',
    maxHp: 500, maxMp: 500, attackPower: 30, weight: 0.96, aura: '#38bdf8',
    walkSpeed: 3.6, walkSpeedZ: 1.9, runSpeed: 7.2, runSpeedZ: 1.5,
    jumpPower: 16.2, jumpDist: 5.0, jumpDistZ: 2.1, dashHeight: 11.0, dashDist: 8.6, dashDistZ: 2.4,
    specials: [
      { id: 'dennis_blast', name: 'Energy Blast', nameZh: '氣功波', input: 'D→A', comboKey: 'dfA', mpCost: 50, type: 'projectile', damage: 44, knockbackX: 7.0, knockbackY: 4.5, speed: 11.0, radius: 17, element: 'energy', color: '#38bdf8', secondaryColor: '#bae6fd' },
      { id: 'chasing_blast', name: 'Chasing Blast', nameZh: '追蹤波', input: 'D↑A', comboKey: 'duA', mpCost: 100, type: 'chase', damage: 68, knockbackX: 8.5, knockbackY: 6.5, speed: 6.4, radius: 21, element: 'energy', color: '#0ea5e9', secondaryColor: '#e0f2fe' },
      { id: 'dennis_shrafe', name: 'Shrafe', nameZh: '百烈腳', input: 'D↓A', comboKey: 'ddA', mpCost: 75, type: 'barrage', damage: 23, hits: 5, knockbackX: 9.0, knockbackY: 5.5, element: 'wind', color: '#38bdf8', secondaryColor: '#ffffff' },
      { id: 'whirlwind_kick', name: 'Whirlwind Kick', nameZh: '旋風腿', input: 'D→J', comboKey: 'dfJ', mpCost: 75, type: 'spinMove', damage: 28, hits: 5, knockbackX: 8.5, knockbackY: 7.0, dashSpeed: 6.2, element: 'wind', color: '#7dd3fc', secondaryColor: '#f8fafc' },
    ],
  },
  {
    id: 'woody', name: 'Woody', nameZh: '胡迪', title: 'Phantom Striker', titleZh: '瞬移武者', category: 'hero',
    maxHp: 500, maxMp: 500, attackPower: 31, weight: 0.95, aura: '#4ade80',
    walkSpeed: 3.8, walkSpeedZ: 2.0, runSpeed: 7.5, runSpeedZ: 1.5,
    jumpPower: 16.5, jumpDist: 5.2, jumpDistZ: 2.1, dashHeight: 11.2, dashDist: 9.0, dashDistZ: 2.5,
    specials: [
      { id: 'woody_blast', name: 'Energy Blast', nameZh: '氣功波', input: 'D→A', comboKey: 'dfA', mpCost: 125, type: 'multiProjectile', count: 2, spread: 0.32, damage: 46, knockbackX: 7.5, knockbackY: 5.0, speed: 10.8, radius: 17, element: 'energy', color: '#38bdf8', secondaryColor: '#e0f2fe' },
      { id: 'flip_kick', name: 'Flip Kick', nameZh: '腳刀', input: 'D↑A', comboKey: 'duA', mpCost: 0, type: 'uppercut', damage: 64, knockbackX: 5.5, knockbackY: 14.5, element: 'wind', color: '#4ade80', secondaryColor: '#f0fdf4' },
      { id: 'turning_kick', name: 'Turning Kick', nameZh: '鬼車腳', input: 'D↓A', comboKey: 'ddA', mpCost: 50, type: 'spinMove', damage: 24, hits: 4, knockbackX: 8.0, knockbackY: 6.5, dashSpeed: 5.8, element: 'wind', color: '#22c55e', secondaryColor: '#dcfce7' },
      { id: 'tiger_dash', name: 'Tiger Dash', nameZh: '虎翔霸', input: 'D→J', comboKey: 'dfJ', mpCost: 200, type: 'dashStrike', damage: 90, knockbackX: 12.0, knockbackY: 8.0, dashSpeed: 12.2, element: 'energy', color: '#4ade80', secondaryColor: '#dcfce7' },
      { id: 'teleport_enemy', name: 'Teleport', nameZh: '瞬間轉移', input: 'D↑J', comboKey: 'duJ', mpCost: 50, type: 'teleport', damage: 35, knockbackX: 5.5, knockbackY: 6.5, element: 'wind', color: '#4ade80', secondaryColor: '#ffffff' },
    ],
  },
  {
    id: 'firen', name: 'Firen', nameZh: '火人', title: 'Flame Pyromancer', titleZh: '烈焰術士', category: 'hero',
    maxHp: 500, maxMp: 500, attackPower: 31, weight: 0.98, aura: '#f97316',
    walkSpeed: 3.4, walkSpeedZ: 1.8, runSpeed: 6.8, runSpeedZ: 1.4,
    jumpPower: 16.0, jumpDist: 4.8, jumpDistZ: 2.0, dashHeight: 10.8, dashDist: 8.2, dashDistZ: 2.3,
    specials: [
      { id: 'fireball', name: 'Fire Ball', nameZh: '豪火球', input: 'D→A', comboKey: 'dfA', mpCost: 75, type: 'projectile', damage: 60, knockbackX: 8.5, knockbackY: 6.5, speed: 10.0, radius: 21, element: 'fire', color: '#f97316', secondaryColor: '#fef08a' },
      { id: 'explosion', name: 'Explosion', nameZh: '大轟炸', input: 'D↑J', comboKey: 'duJ', mpCost: 300, hpCost: 40, type: 'aoe', damage: 125, radius: 155, knockbackX: 13.5, knockbackY: 14.5, element: 'fire', color: '#ef4444', secondaryColor: '#fde047' },
      { id: 'inferno', name: 'Inferno', nameZh: '火焰噴射', input: 'D↓J', comboKey: 'ddJ', mpCost: 150, type: 'beam', damage: 28, hits: 4, range: 175, knockbackX: 8.5, knockbackY: 7.0, element: 'fire', color: '#fb923c', secondaryColor: '#fef08a' },
      { id: 'blaze', name: 'Blaze', nameZh: '烈火焚身', input: 'D→J', comboKey: 'dfJ', mpCost: 75, type: 'blazeRun', damage: 45, knockbackX: 7.5, knockbackY: 8.0, dashSpeed: 8.8, element: 'fire', color: '#ef4444', secondaryColor: '#fde047' },
    ],
  },
  {
    id: 'freeze', name: 'Freeze', nameZh: '冰人', title: 'Frost Sovereign', titleZh: '極冰術士', category: 'hero',
    maxHp: 500, maxMp: 500, attackPower: 30, weight: 0.98, aura: '#38bdf8',
    walkSpeed: 3.3, walkSpeedZ: 1.8, runSpeed: 6.6, runSpeedZ: 1.4,
    jumpPower: 16.0, jumpDist: 4.6, jumpDistZ: 2.0, dashHeight: 10.6, dashDist: 8.0, dashDistZ: 2.2,
    specials: [
      { id: 'ice_blast', name: 'Ice Blast', nameZh: '冷凍波', input: 'D→A', comboKey: 'dfA', mpCost: 100, type: 'projectile', damage: 52, knockbackX: 4.5, knockbackY: 4.0, speed: 6.4, radius: 21, convertsProjectiles: true, element: 'ice', color: '#38bdf8', secondaryColor: '#f0f9ff' },
      { id: 'whirlwind_ice', name: 'Whirlwind', nameZh: '白色龍捲風', input: 'D↑J', comboKey: 'duJ', mpCost: 300, type: 'chase', damage: 96, knockbackX: 7.5, knockbackY: 15.5, speed: 4.6, radius: 34, element: 'ice', color: '#bae6fd', secondaryColor: '#e0f2fe' },
      { id: 'summon_sword', name: 'Summon Sword', nameZh: '召喚冰劍', input: 'D↓J', comboKey: 'ddJ', mpCost: 150, type: 'summonWeapon', weaponId: 'ice_sword', element: 'ice', color: '#bae6fd', secondaryColor: '#ffffff' },
      { id: 'icicle', name: 'Icicle', nameZh: '冰柱', input: 'D→J', comboKey: 'dfJ', mpCost: 150, type: 'iceColumns', damage: 72, count: 3, knockbackX: 6.5, knockbackY: 11.5, element: 'ice', color: '#7dd3fc', secondaryColor: '#ffffff' },
    ],
  },
  {
    id: 'john', name: 'John', nameZh: '約翰', title: 'Aegis Mystic', titleZh: '聖盾法師', category: 'hero',
    maxHp: 500, maxMp: 500, attackPower: 29, weight: 1.0, aura: '#2dd4bf',
    walkSpeed: 3.2, walkSpeedZ: 1.7, runSpeed: 6.4, runSpeedZ: 1.3,
    jumpPower: 15.8, jumpDist: 4.5, jumpDistZ: 1.9, dashHeight: 10.5, dashDist: 7.8, dashDistZ: 2.2,
    specials: [
      { id: 'john_blast', name: 'Energy Blast', nameZh: '氣功波', input: 'D→A', comboKey: 'dfA', mpCost: 75, type: 'projectile', damage: 52, knockbackX: 8.0, knockbackY: 5.0, speed: 10.2, radius: 19, element: 'energy', color: '#a855f7', secondaryColor: '#f3e8ff' },
      { id: 'energy_disk', name: 'Energy Disk', nameZh: '追蹤飛盤', input: 'D↑A', comboKey: 'duA', mpCost: 250, type: 'chase', damage: 88, armorPierce: true, knockbackX: 8.5, knockbackY: 7.5, speed: 7.2, radius: 22, element: 'energy', color: '#2dd4bf', secondaryColor: '#f0fdfa' },
      { id: 'heal_self', name: 'Heal Self', nameZh: '治療自己', input: 'D↓J', comboKey: 'ddJ', mpCost: 350, type: 'heal', healSelfOnly: true, healAmount: 135, element: 'energy', color: '#4ade80', secondaryColor: '#dcfce7' },
      { id: 'energy_shield', name: 'Energy Shield', nameZh: '防護罩', input: 'D→J', comboKey: 'dfJ', mpCost: 100, type: 'shield', damage: 46, radius: 72, knockbackX: 10.5, knockbackY: 7.5, element: 'energy', color: '#2dd4bf', secondaryColor: '#ffffff' },
      { id: 'heal_others', name: 'Heal Allies', nameZh: '治療他人', input: 'D↑J', comboKey: 'duJ', mpCost: 350, type: 'heal', healAmount: 135, element: 'energy', color: '#4ade80', secondaryColor: '#dcfce7' },
    ],
  },
  {
    id: 'deep', name: 'Deep', nameZh: '迪普', title: 'Blade Vanguard', titleZh: '破空劍客', category: 'hero',
    maxHp: 500, maxMp: 500, attackPower: 36, weight: 1.05, aura: '#60a5fa',
    walkSpeed: 3.3, walkSpeedZ: 1.8, runSpeed: 6.5, runSpeedZ: 1.4,
    jumpPower: 16.0, jumpDist: 4.8, jumpDistZ: 2.0, dashHeight: 10.8, dashDist: 8.4, dashDistZ: 2.3,
    specials: [
      { id: 'energy_slash', name: 'Energy Blast', nameZh: '破空斬', input: 'D→A', comboKey: 'dfA', mpCost: 75, type: 'projectile', damage: 58, knockbackX: 8.5, knockbackY: 5.5, speed: 11.2, radius: 21, element: 'wind', color: '#60a5fa', secondaryColor: '#eff6ff' },
      { id: 'leap_slash', name: 'Leap Attack', nameZh: '屠龍斬', input: 'D↑J', comboKey: 'duJ', mpCost: 75, type: 'uppercut', damage: 82, knockbackX: 8.0, knockbackY: 13.5, element: 'wind', color: '#60a5fa', secondaryColor: '#dbeafe' },
      { id: 'strike_slash', name: 'Strike', nameZh: '霸王斬', input: 'D↓A', comboKey: 'ddA', mpCost: 75, type: 'uppercut', damage: 76, knockbackX: 5.5, knockbackY: 15.0, element: 'wind', color: '#38bdf8', secondaryColor: '#ffffff' },
      { id: 'dashing_strafe', name: 'Dashing Strafe', nameZh: '鬼哭斬', input: 'D→J', comboKey: 'dfJ', mpCost: 150, type: 'barrage', damage: 28, hits: 4, advanceSpeed: 5.2, knockbackX: 11.5, knockbackY: 8.5, element: 'wind', color: '#93c5fd', secondaryColor: '#ffffff' },
    ],
  },
  {
    id: 'henry', name: 'Henry', nameZh: '亨利', title: 'Wind Archer', titleZh: '疾風射手', category: 'hero',
    maxHp: 500, maxMp: 500, attackPower: 28, weight: 0.94, aura: '#fbbf24', rangedBow: true,
    walkSpeed: 3.5, walkSpeedZ: 1.8, runSpeed: 7.0, runSpeedZ: 1.4,
    jumpPower: 16.0, jumpDist: 4.8, jumpDistZ: 2.0, dashHeight: 10.8, dashDist: 8.4, dashDistZ: 2.3,
    specials: [
      { id: 'dragon_palm', name: 'Dragon Palm', nameZh: '降龍掌', input: 'D→A', comboKey: 'dfA', mpCost: 150, type: 'shockwave', damage: 64, knockbackX: 13.5, knockbackY: 7.5, speed: 10.2, radius: 26, element: 'wind', color: '#fbbf24', secondaryColor: '#fef9c3' },
      { id: 'sonata_death', name: 'Sonata of Death', nameZh: '魔王之樂章', input: 'D↑J', comboKey: 'duJ', mpCost: 350, type: 'flute', damage: 14, radius: 225, duration: 84, armorPierce: true, knockbackX: 11.5, knockbackY: 10.5, element: 'wind', color: '#fbbf24', secondaryColor: '#c084fc' },
      { id: 'multi_shot', name: 'Multiple Shot', nameZh: '五連矢', input: 'D↓A', comboKey: 'ddA', mpCost: 150, type: 'multiProjectile', count: 5, spread: 0.36, damage: 30, knockbackX: 6.5, knockbackY: 4.5, speed: 13.0, radius: 12, element: 'arrow', color: '#f59e0b', secondaryColor: '#fef3c7' },
      { id: 'critical_shot', name: 'Critical Shot', nameZh: '穿空矢', input: 'D→J', comboKey: 'dfJ', mpCost: 200, type: 'beam', damage: 92, hits: 1, range: 360, armorPierce: true, knockbackX: 13.0, knockbackY: 8.5, element: 'arrow', color: '#fde047', secondaryColor: '#ffffff' },
    ],
  },
  {
    id: 'rudolf', name: 'Rudolf', nameZh: '魯道夫', title: 'Shadow Ninja', titleZh: '影分身忍者', category: 'hero',
    maxHp: 500, maxMp: 500, attackPower: 30, weight: 0.9, aura: '#ef4444',
    walkSpeed: 4.0, walkSpeedZ: 2.1, runSpeed: 7.9, runSpeedZ: 1.6,
    jumpPower: 16.8, jumpDist: 5.4, jumpDistZ: 2.2, dashHeight: 11.4, dashDist: 9.2, dashDistZ: 2.5,
    specials: [
      { id: 'five_stars', name: '5-Star Dart', nameZh: '五連鏢', input: 'D→A', comboKey: 'dfA', mpCost: 100, type: 'multiProjectile', count: 5, spread: 0.28, damage: 28, knockbackX: 6.0, knockbackY: 4.0, speed: 13.5, radius: 11, element: 'shuriken', color: '#e2e8f0', secondaryColor: '#ef4444' },
      { id: 'hide_vanish', name: 'Hide', nameZh: '隱身術', input: 'D↑J', comboKey: 'duJ', mpCost: 350, type: 'invis', duration: 180, element: 'wind', color: '#94a3b8', secondaryColor: '#f8fafc' },
      { id: 'double_clone', name: 'Double', nameZh: '分身術', input: 'D↓J', comboKey: 'ddJ', mpCost: 350, type: 'clone', count: 2, element: 'normal', color: '#ef4444', secondaryColor: '#1e293b' },
      { id: 'ninja_leap', name: 'Leap Attack', nameZh: '刺虎', input: 'D→J', comboKey: 'dfJ', mpCost: 0, type: 'dashStrike', damage: 68, knockbackX: 9.5, knockbackY: 7.0, dashSpeed: 12.0, element: 'normal', color: '#f87171', secondaryColor: '#ffffff' },
    ],
  },
  {
    id: 'louis', name: 'Louis', nameZh: '路易斯', title: 'Armored Paladin', titleZh: '鋼鐵重鎧', category: 'hero',
    maxHp: 500, maxMp: 500, attackPower: 36, weight: 1.25, superArmor: true, aura: '#fbbf24',
    walkSpeed: 2.9, walkSpeedZ: 1.5, runSpeed: 6.0, runSpeedZ: 1.2,
    jumpPower: 15.5, jumpDist: 4.4, jumpDistZ: 1.8, dashHeight: 10.4, dashDist: 7.6, dashDistZ: 2.0,
    specials: [
      { id: 'phoenix_palm', name: 'Phoenix Palm', nameZh: '鳳凰展翅', input: 'D→A', comboKey: 'dfA', mpCost: 150, type: 'twinWave', damage: 72, knockbackX: 12.5, knockbackY: 8.5, speed: 9.2, radius: 24, element: 'energy', color: '#f59e0b', secondaryColor: '#fef08a' },
      { id: 'whirlwind_throw', name: 'Whirlwind Throw', nameZh: '旋風摔', input: 'D↑J', comboKey: 'duJ', mpCost: 75, type: 'grabSpin', damage: 88, knockbackX: 14.0, knockbackY: 11.5, element: 'normal', color: '#fde047', secondaryColor: '#ffffff' },
      { id: 'armor_transform', name: 'Break Armor (EX)', nameZh: '爆甲變身 (HP<35%)', input: 'D↓A', comboKey: 'ddA', mpCost: 0, type: 'transform', targetId: 'louisEX', hpThreshold: 0.45, damage: 92, radius: 145, knockbackX: 13.5, knockbackY: 11.0, element: 'energy', color: '#fbbf24', secondaryColor: '#ffffff' },
      { id: 'thunder_kick', name: 'Thunder Kick', nameZh: '無影腳', input: 'D→J', comboKey: 'dfJ', mpCost: 50, type: 'barrage', damage: 24, hits: 5, advanceSpeed: 6.2, knockbackX: 10.5, knockbackY: 7.5, element: 'energy', color: '#f59e0b', secondaryColor: '#fef3c7' },
    ],
  },

  // ==================== CLASSIC LF2 BOSSES & SPECIAL CHARACTERS ====================
  {
    id: 'firzen', name: 'Firzen', nameZh: '冰火人', title: 'Elemental Fusion', titleZh: '冰火合一', category: 'boss',
    maxHp: 500, maxMp: 500, attackPower: 38, weight: 1.06, aura: '#f97316',
    walkSpeed: 3.7, walkSpeedZ: 1.9, runSpeed: 7.5, runSpeedZ: 1.5,
    jumpPower: 16.4, jumpDist: 5.0, jumpDistZ: 2.0, dashHeight: 11.2, dashDist: 8.8, dashDistZ: 2.3,
    specials: [
      { id: 'firzen_cannon', name: 'Firzen Cannon', nameZh: '極地火山砲', input: 'D→J', comboKey: 'dfJ', mpCost: 110, type: 'beam', damage: 42, hits: 4, range: 350, knockbackX: 14.5, knockbackY: 10.0, element: 'fire', color: '#f97316', secondaryColor: '#38bdf8' },
      { id: 'overwhelming_disaster', name: 'Disaster Rain', nameZh: '天災降臨', input: 'D↑A', comboKey: 'duA', mpCost: 110, type: 'meteor', damage: 72, count: 6, knockbackX: 9.5, knockbackY: 11.0, element: 'ice', color: '#38bdf8', secondaryColor: '#f97316' },
      { id: 'arctic_volcano', name: 'Arctic Volcano', nameZh: '冰火大爆發', input: 'D↑J', comboKey: 'duJ', mpCost: 250, type: 'aoe', damage: 138, radius: 190, knockbackX: 15.0, knockbackY: 15.5, element: 'fire', color: '#f97316', secondaryColor: '#7dd3fc' },
    ],
  },
  {
    id: 'julian', name: 'Julian', nameZh: '邪鬼', title: 'Dark Overlord', titleZh: '黑暗魔尊', category: 'boss',
    maxHp: 600, maxMp: 600, attackPower: 42, weight: 1.25, superArmor: true, aura: '#ef4444',
    walkSpeed: 3.6, walkSpeedZ: 1.9, runSpeed: 7.4, runSpeedZ: 1.5,
    jumpPower: 16.2, jumpDist: 4.9, jumpDistZ: 2.0, dashHeight: 11.0, dashDist: 8.8, dashDistZ: 2.3,
    specials: [
      { id: 'skull_blast', name: 'Skull Blast', nameZh: '化骨連彈', input: 'D→A', comboKey: 'dfA', mpCost: 35, type: 'multiProjectile', count: 3, spread: 0.2, damage: 38, knockbackX: 8.0, knockbackY: 5.5, speed: 10.8, radius: 16, element: 'dark', color: '#ef4444', secondaryColor: '#fca5a5' },
      { id: 'dark_uppercut', name: 'Uppercut', nameZh: '邪鬼昇龍', input: 'D↑A', comboKey: 'duA', mpCost: 0, type: 'uppercut', damage: 96, knockbackX: 7.5, knockbackY: 16.8, element: 'dark', color: '#b91c1c', secondaryColor: '#fecaca' },
      { id: 'big_bang', name: 'Big Bang', nameZh: '邪鬼爆發', input: 'D↑J', comboKey: 'duJ', mpCost: 110, type: 'aoe', damage: 136, radius: 205, knockbackX: 15.5, knockbackY: 14.5, element: 'dark', color: '#991b1b', secondaryColor: '#f87171' },
      { id: 'soul_bomb', name: 'Soul Bomb', nameZh: '殘影巨砲', input: 'D→J', comboKey: 'dfJ', mpCost: 125, type: 'chase', damage: 108, knockbackX: 12.5, knockbackY: 11.5, speed: 7.4, radius: 32, element: 'dark', color: '#dc2626', secondaryColor: '#18181b' },
      { id: 'mirror_image', name: 'Mirror Image', nameZh: '分身術', input: 'D↓J', comboKey: 'ddJ', mpCost: 45, type: 'clone', count: 1, element: 'dark', color: '#dc2626', secondaryColor: '#18181b' },
    ],
  },
  {
    id: 'louisEX', name: 'LouisEX', nameZh: '真·路易斯', title: 'Phoenix Lance', titleZh: '鳳凰槍聖', category: 'boss',
    maxHp: 500, maxMp: 500, attackPower: 40, weight: 1.08, aura: '#fbbf24',
    walkSpeed: 4.1, walkSpeedZ: 2.1, runSpeed: 8.2, runSpeedZ: 1.6,
    jumpPower: 16.8, jumpDist: 5.4, jumpDistZ: 2.2, dashHeight: 11.4, dashDist: 9.4, dashDistZ: 2.5,
    specials: [
      { id: 'phoenix_palm_ex', name: 'Phoenix Palm', nameZh: '鳳凰連波', input: 'D→A', comboKey: 'dfA', mpCost: 100, type: 'shockwave', damage: 64, knockbackX: 11.5, knockbackY: 7.5, speed: 12.0, radius: 24, element: 'energy', color: '#fbbf24', secondaryColor: '#fef9c3' },
      { id: 'phoenix_dance', name: 'Phoenix Dance', nameZh: '鳳凰亂舞', input: 'D↓A', comboKey: 'ddA', mpCost: 0, type: 'spinMove', damage: 30, hits: 5, knockbackX: 10.5, knockbackY: 9.5, dashSpeed: 5.5, element: 'energy', color: '#f59e0b', secondaryColor: '#fef08a' },
      { id: 'thunder_punch_ex', name: 'Thunder Punch', nameZh: '衝光拳', input: 'D→J', comboKey: 'dfJ', mpCost: 40, type: 'dashStrike', damage: 94, knockbackX: 13.5, knockbackY: 9.0, dashSpeed: 13.0, element: 'energy', color: '#fbbf24', secondaryColor: '#ffffff' },
    ],
  },
  {
    id: 'bat', name: 'Bat', nameZh: '蝙蝠', title: 'Crimson Phantom', titleZh: '赤影蝙蝠', category: 'boss',
    maxHp: 500, maxMp: 500, attackPower: 35, weight: 0.96, aura: '#f43f5e',
    walkSpeed: 3.7, walkSpeedZ: 1.9, runSpeed: 7.4, runSpeedZ: 1.5,
    jumpPower: 16.4, jumpDist: 5.0, jumpDistZ: 2.1, dashHeight: 11.2, dashDist: 8.8, dashDistZ: 2.4,
    specials: [
      { id: 'eye_laser', name: 'Eye Laser', nameZh: '雷射眼', input: 'D→A', comboKey: 'dfA', mpCost: 125, type: 'beam', damage: 40, hits: 3, range: 310, knockbackX: 11.5, knockbackY: 8.0, element: 'dark', color: '#f43f5e', secondaryColor: '#ffe4e6' },
      { id: 'summon_bats', name: 'Summon Bats', nameZh: '召喚蝙蝠', input: 'D↑J', comboKey: 'duJ', mpCost: 200, type: 'swarm', count: 4, damage: 42, knockbackX: 7.0, knockbackY: 6.5, speed: 7.8, radius: 16, element: 'dark', color: '#e11d48', secondaryColor: '#1f2937' },
      { id: 'speed_punch', name: 'Speed Punch', nameZh: '超速拳', input: 'D→J', comboKey: 'dfJ', mpCost: 50, type: 'dashStrike', damage: 84, knockbackX: 12.5, knockbackY: 8.5, dashSpeed: 13.5, element: 'dark', color: '#fb7185', secondaryColor: '#ffffff' },
    ],
  },
  {
    id: 'knight', name: 'Knight', nameZh: '騎士', title: 'Iron Vanguard', titleZh: '重甲騎士', category: 'classic',
    maxHp: 540, maxMp: 300, attackPower: 38, weight: 1.32, superArmor: true, aura: '#94a3b8',
    walkSpeed: 3.0, walkSpeedZ: 1.6, runSpeed: 6.1, runSpeedZ: 1.2,
    jumpPower: 15.2, jumpDist: 4.3, jumpDistZ: 1.8, dashHeight: 10.2, dashDist: 7.4, dashDistZ: 2.0,
    specials: [], // Authentic LF2: Knight has no magic specials — relies on Heavy Armor + Sword & Shield!
  },
  {
    id: 'monk', name: 'Monk', nameZh: '和尚', title: 'Shaolin Palm', titleZh: '少林和尚', category: 'classic',
    maxHp: 480, maxMp: 450, attackPower: 34, weight: 1.05, aura: '#f59e0b',
    walkSpeed: 3.1, walkSpeedZ: 1.7, runSpeed: 6.2, runSpeedZ: 1.3,
    jumpPower: 15.6, jumpDist: 4.5, jumpDistZ: 1.9, dashHeight: 10.4, dashDist: 7.6, dashDistZ: 2.1,
    specials: [
      { id: 'shaolin_palm', name: 'Shaolin Palm', nameZh: '少林掌', input: 'D→A', comboKey: 'dfA', mpCost: 100, type: 'shockwave', damage: 64, knockbackX: 12.0, knockbackY: 7.0, speed: 9.6, radius: 24, element: 'energy', color: '#f59e0b', secondaryColor: '#fef3c7' },
    ],
  },
  {
    id: 'sorcerer', name: 'Sorcerer', nameZh: '魔導士', title: 'Twin Element Mage', titleZh: '冰火魔導士', category: 'classic',
    maxHp: 420, maxMp: 500, attackPower: 27, weight: 0.94, aura: '#38bdf8',
    walkSpeed: 3.1, walkSpeedZ: 1.7, runSpeed: 6.2, runSpeedZ: 1.3,
    jumpPower: 15.6, jumpDist: 4.5, jumpDistZ: 1.9, dashHeight: 10.4, dashDist: 7.6, dashDistZ: 2.1,
    specials: [
      { id: 'sorc_fire', name: 'Fire Ball', nameZh: '火球術', input: 'D→A', comboKey: 'dfA', mpCost: 75, type: 'projectile', damage: 56, knockbackX: 8.5, knockbackY: 6.0, speed: 9.8, radius: 20, element: 'fire', color: '#f97316', secondaryColor: '#fef08a' },
      { id: 'sorc_heal_allies', name: 'Heal Allies', nameZh: '治療他人', input: 'D↑J', comboKey: 'duJ', mpCost: 350, type: 'heal', healAmount: 120, element: 'energy', color: '#4ade80', secondaryColor: '#dcfce7' },
      { id: 'sorc_heal_self', name: 'Heal Self', nameZh: '治療自己', input: 'D↓J', comboKey: 'ddJ', mpCost: 350, type: 'heal', healSelfOnly: true, healAmount: 120, element: 'energy', color: '#4ade80', secondaryColor: '#dcfce7' },
      { id: 'sorc_ice', name: 'Ice Blast', nameZh: '冷凍波', input: 'D→J', comboKey: 'dfJ', mpCost: 75, type: 'projectile', damage: 48, knockbackX: 5.0, knockbackY: 4.0, speed: 6.8, radius: 19, element: 'ice', color: '#38bdf8', secondaryColor: '#e0f2fe' },
    ],
  },
  {
    id: 'jack', name: 'Jack', nameZh: '傑克', title: 'Flash Kicker', titleZh: '閃光腿傑克', category: 'classic',
    maxHp: 440, maxMp: 450, attackPower: 30, weight: 0.96, aura: '#f59e0b',
    walkSpeed: 3.4, walkSpeedZ: 1.8, runSpeed: 6.6, runSpeedZ: 1.4,
    jumpPower: 16.0, jumpDist: 4.7, jumpDistZ: 2.0, dashHeight: 10.6, dashDist: 8.0, dashDistZ: 2.2,
    specials: [
      { id: 'jack_blast', name: 'Energy Blast', nameZh: '氣功波', input: 'D→A', comboKey: 'dfA', mpCost: 50, type: 'projectile', damage: 48, knockbackX: 7.5, knockbackY: 5.0, speed: 10.5, radius: 18, element: 'energy', color: '#fbbf24', secondaryColor: '#fef9c3' },
      { id: 'jack_kick', name: 'Flash Kick', nameZh: '倒掛金鉤', input: 'D↑A', comboKey: 'duA', mpCost: 125, type: 'uppercut', damage: 78, knockbackX: 6.0, knockbackY: 15.0, element: 'wind', color: '#f59e0b', secondaryColor: '#ffffff' },
    ],
  },
  {
    id: 'mark', name: 'Mark', nameZh: '馬克', title: 'Crash Heavyweight', titleZh: '重拳馬克', category: 'classic',
    maxHp: 540, maxMp: 300, attackPower: 38, weight: 1.35, aura: '#fb923c',
    walkSpeed: 3.0, walkSpeedZ: 1.6, runSpeed: 6.0, runSpeedZ: 1.2,
    jumpPower: 14.2, jumpDist: 4.2, jumpDistZ: 1.7, dashHeight: 9.8, dashDist: 7.4, dashDistZ: 2.0,
    specials: [
      { id: 'mark_crash', name: 'Crash Punch', nameZh: '重拳衝擊', input: 'D→A', comboKey: 'dfA', mpCost: 0, type: 'barrage', damage: 34, hits: 2, advanceSpeed: 4.5, knockbackX: 12.5, knockbackY: 8.5, element: 'normal', color: '#fb923c', secondaryColor: '#ffedd5' },
      { id: 'mark_body', name: 'Body Attack', nameZh: '野牛衝撞', input: 'D→J', comboKey: 'dfJ', mpCost: 0, type: 'dashStrike', damage: 78, knockbackX: 13.5, knockbackY: 9.0, dashSpeed: 9.5, element: 'normal', color: '#f97316', secondaryColor: '#ffffff' },
    ],
  },
  {
    id: 'jan', name: 'Jan', nameZh: '珍', title: 'Angel Priestess', titleZh: '天使祭司', category: 'classic',
    maxHp: 460, maxMp: 500, attackPower: 27, weight: 0.92, aura: '#f472b6',
    walkSpeed: 3.3, walkSpeedZ: 1.8, runSpeed: 6.5, runSpeedZ: 1.3,
    jumpPower: 15.8, jumpDist: 4.6, jumpDistZ: 1.9, dashHeight: 10.6, dashDist: 7.8, dashDistZ: 2.2,
    specials: [
      { id: 'jan_devils', name: "Devil's Judgement", nameZh: '惡魔審判', input: 'D↑A', comboKey: 'duA', mpCost: 150, type: 'meteor', damage: 64, count: 5, knockbackX: 8.5, knockbackY: 10.0, element: 'dark', color: '#ec4899', secondaryColor: '#fce7f3' },
      { id: 'jan_blessing', name: "Angel's Blessing", nameZh: '天使祝福', input: 'D↑J', comboKey: 'duJ', mpCost: 200, type: 'heal', healAmount: 145, element: 'energy', color: '#4ade80', secondaryColor: '#dcfce7' },
    ],
  },
  {
    id: 'justin', name: 'Justin', nameZh: '賈斯汀', title: 'Dark Wolf', titleZh: '暗影賈斯汀', category: 'classic',
    maxHp: 480, maxMp: 500, attackPower: 33, weight: 0.98, aura: '#dc2626',
    walkSpeed: 3.5, walkSpeedZ: 1.8, runSpeed: 6.8, runSpeedZ: 1.4,
    jumpPower: 16.0, jumpDist: 4.8, jumpDistZ: 2.0, dashHeight: 10.8, dashDist: 8.2, dashDistZ: 2.3,
    specials: [
      { id: 'justin_blast', name: 'Energy Blast', nameZh: '氣功波', input: 'D→A', comboKey: 'dfA', mpCost: 75, type: 'projectile', damage: 56, knockbackX: 8.5, knockbackY: 5.5, speed: 10.5, radius: 19, element: 'dark', color: '#dc2626', secondaryColor: '#fca5a5' },
      { id: 'justin_punch', name: 'Wolf Punch', nameZh: '狂狼拳', input: 'D↓A', comboKey: 'ddA', mpCost: 75, type: 'barrage', damage: 25, hits: 4, advanceSpeed: 3.2, knockbackX: 10.0, knockbackY: 6.5, element: 'dark', color: '#ef4444', secondaryColor: '#ffffff' },
    ],
  },
  {
    id: 'hunter', name: 'Hunter', nameZh: '弓箭手', title: 'Forest Archer', titleZh: '森林弓箭手', category: 'classic',
    maxHp: 380, maxMp: 300, attackPower: 26, weight: 0.9, rangedBow: true, aura: '#84cc16',
    walkSpeed: 3.0, walkSpeedZ: 1.6, runSpeed: 5.9, runSpeedZ: 1.2,
    jumpPower: 15.5, jumpDist: 4.4, jumpDistZ: 1.8, dashHeight: 10.2, dashDist: 7.4, dashDistZ: 2.0,
    specials: [], // Authentic LF2: Hunter has no specials — normal Attack fires arrows!
  },
  {
    id: 'bandit', name: 'Bandit', nameZh: '山賊', title: 'Street Brawler', titleZh: '街頭山賊', category: 'classic',
    maxHp: 380, maxMp: 300, attackPower: 26, weight: 0.92, aura: '#d97706',
    walkSpeed: 3.1, walkSpeedZ: 1.6, runSpeed: 6.2, runSpeedZ: 1.3,
    jumpPower: 15.6, jumpDist: 4.5, jumpDistZ: 1.9, dashHeight: 10.4, dashDist: 7.6, dashDistZ: 2.1,
    specials: [], // Authentic LF2: Bandit has no specials — classic melee & weapons brawler!
  },
];

export const FIGHTERS = RAW_FIGHTERS.map((f) => {
  const sp = CLASSIC_SPRITES[f.id] || CLASSIC_SPRITES.davis;
  return {
    ...f,
    hidden: false,
    head: sp.head,
    spriteData: sp,
  };
});

export function getFighterById(id) {
  return FIGHTERS.find((f) => f.id === id) || FIGHTERS[0];
}
