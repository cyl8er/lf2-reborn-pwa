import { getFighterById } from '../data/fighters.js';
import { getStageById } from '../data/stages.js';
import { ITEMS, RANDOM_ITEM_POOL } from '../data/items.js';
import { CLASSIC_EFFECTS, resolveProjectileEffectKey } from '../data/classicEffects.js';
import { LOGIC_HZ, GRAVITY, Z_HIT_DEPTH, ARENA_VIEW_W, clamp, boxesOverlap3D, distXZ } from './physics.js';
import { computeAiInput } from './ai.js';
import { preloadImages } from '../render/assetLoader.js';
import { WEAPON_SPRITES } from '../render/spriteRenderer.js';

let NEXT_UID = 1;

export class GameEngine {
  constructor(settings, callbacks = {}) {
    this.settings = settings;
    this.rawOnSfx = callbacks.onSfx || (() => {});
    this.netSfxQueue = [];
    this.onSfx = (name) => {
      this.rawOnSfx(name);
      if (this.netSfxQueue.length < 8 && !this.netSfxQueue.includes(name)) {
        this.netSfxQueue.push(name);
      }
    };
    this.onHaptic = callbacks.onHaptic || (() => {});
    this.onMatchEnd = callbacks.onMatchEnd || (() => {});
    this.onBanner = callbacks.onBanner || (() => {});

    this.mode = 'vs';
    this.stage = getStageById('hkc');
    this.fighters = [];
    this.projectiles = [];
    this.items = [];
    this.hazards = []; // Persistent ground flames (Firen Blaze) & rising ice pillars (Freeze Icicle)
    this.effects = []; // Authentic one-shot LF2 sprite animations (explosions, hits, heals, sparks)
    this.particles = [];
    this.floatingTexts = [];
    this.beams = [];
    this.aoeRings = [];

    this.tickCount = 0;
    this.matchTimeTicks = 0;
    this.paused = false;
    this.matchOver = false;
    this.winnerTeam = null;
    this.hitstopTicks = 0;
    this.shakeTime = 0;
    this.shakeMag = 0;

    this.cameraX = 0;
    this.prevCameraX = 0;
    this.cameraLockMaxX = 794;

    this.waveIndex = 0;
    this.waveSpawned = false;
    this.showGoArrow = false;
    this.itemDropTimer = 240;

    this.trainingDummyActive = false;
    this.champState = null;
  }

  preloadStageAndFighters(stage, fighterIds) {
    if (typeof Image === 'undefined') return;
    const urls = [];
    if (stage.shadow) urls.push(stage.shadow);
    for (const l of stage.layers || []) {
      if (!l.rectColor && l.src) urls.push(l.src);
    }
    const expanded = new Set(fighterIds);
    // Preload LouisEX sheets whenever Louis is in the match (for seamless Armor-Break transformation!)
    if (expanded.has('louis')) expanded.add('louisEX');

    for (const fid of expanded) {
      const def = getFighterById(fid);
      if (def.head) urls.push(def.head);
      for (const s of def.spriteData?.sheets || []) {
        urls.push(s.src);
      }
    }
    for (const w of Object.values(WEAPON_SPRITES)) {
      if (w.src) urls.push(w.src);
    }
    for (const ef of Object.values(CLASSIC_EFFECTS)) {
      if (ef.src) urls.push(ef.src);
    }
    preloadImages(urls);
  }

  startMatch(config) {
    this.mode = config.mode || 'vs';
    this.stage = getStageById(config.stageId || 'hkc');
    this.fighters = [];
    this.projectiles = [];
    this.items = [];
    this.hazards = [];
    this.effects = [];
    this.particles = [];
    this.floatingTexts = [];
    this.beams = [];
    this.aoeRings = [];

    this.tickCount = 0;
    this.matchTimeTicks = 0;
    this.paused = false;
    this.matchOver = false;
    this.winnerTeam = null;
    this.hitstopTicks = 0;
    this.shakeTime = 0;
    this.shakeMag = 0;

    this.waveIndex = 0;
    this.waveSpawned = false;
    this.showGoArrow = false;
    this.itemDropTimer = 270;
    this.cameraLockMaxX = this.mode === 'stage' ? Math.min(this.stage.width, 794) : this.stage.width;

    const midZ = (this.stage.zMin + this.stage.zMax) * 0.5;
    const centerX = Math.max(ARENA_VIEW_W * 0.5, this.stage.width * 0.5);

    if (this.mode === 'stage') {
      const p1Id = config.p1Id || 'davis';
      this.spawnFighter(p1Id, {
        team: 1,
        control: 'p1',
        x: 150,
        z: midZ,
        facing: 1,
        label: 'P1',
      });
      if (config.allyId) {
        this.spawnFighter(config.allyId, {
          team: 1,
          control: config.p2Human ? 'p2' : 'ai',
          x: 100,
          z: clamp(midZ + 38, this.stage.zMin + 10, this.stage.zMax - 10),
          facing: 1,
          label: config.p2Human ? 'P2' : 'ALLY',
        });
      }
      this.cameraX = 0;
      this.prevCameraX = 0;
      this.spawnStageWave(0);
    } else if (this.mode === 'training') {
      this.trainingDummyActive = false;
      this.spawnFighter(config.p1Id || 'davis', {
        team: 1,
        control: 'p1',
        x: clamp(centerX - 130, 80, this.stage.width - 80),
        z: midZ,
        facing: 1,
        label: 'P1',
      });
      this.spawnFighter(config.cpuId || 'freeze', {
        team: 2,
        control: 'dummy',
        x: clamp(centerX + 130, 80, this.stage.width - 80),
        z: midZ,
        facing: -1,
        label: 'DUMMY',
      });
      this.spawnItem('bat', centerX, midZ + 36);
      this.spawnItem('milk', centerX - 180, midZ - 32);
      this.cameraX = clamp(centerX - ARENA_VIEW_W * 0.5, 0, Math.max(0, this.stage.width - ARENA_VIEW_W));
      this.prevCameraX = this.cameraX;
    } else {
      const roster = config.roster || [
        { fighterId: 'davis', team: 1, control: 'p1', label: 'P1' },
        { fighterId: 'firen', team: 2, control: 'ai', label: 'CPU 1' },
      ];

      const team1Count = roster.filter((r) => r.team === 1).length;
      const team2Count = roster.filter((r) => r.team !== 1).length;
      let t1Idx = 0;
      let t2Idx = 0;

      for (const entry of roster) {
        const isLeft = entry.team === 1;
        const idx = isLeft ? t1Idx++ : t2Idx++;
        const count = isLeft ? team1Count : team2Count;
        const zSpan = Math.min(90, (this.stage.zMax - this.stage.zMin) * 0.7);
        const zSpread = count > 1 ? ((idx / (count - 1)) - 0.5) * zSpan : 0;
        const baseX = isLeft ? centerX - 170 - idx * 34 : centerX + 170 + idx * 34;
        this.spawnFighter(entry.fighterId, {
          team: entry.team,
          control: entry.control,
          x: clamp(baseX, 65, this.stage.width - 65),
          z: clamp(midZ + zSpread, this.stage.zMin + 10, this.stage.zMax - 10),
          facing: isLeft ? 1 : -1,
          label: entry.label,
        });
      }

      if (this.mode === 'vs' || this.mode === 'demo') {
        this.spawnItem('bat', centerX, midZ - 36);
        this.spawnItem('milk', centerX, midZ + 36);
      }

      this.cameraX = clamp(centerX - ARENA_VIEW_W * 0.5, 0, Math.max(0, this.stage.width - ARENA_VIEW_W));
      this.prevCameraX = this.cameraX;
    }

    const waveEnemyIds = this.mode === 'stage' ? this.stage.waves.flatMap((w) => w.enemies) : [];
    this.preloadStageAndFighters(this.stage, [
      ...this.fighters.map((f) => f.id),
      ...waveEnemyIds,
    ]);
  }

  setState(f, nextState, timer = 0) {
    if (f.state !== nextState) {
      f.state = nextState;
      f.stateElapsed = 0;
    }
    f.stateTimer = timer;
  }

  spawnFighter(fighterId, opts = {}) {
    const def = getFighterById(fighterId);
    const f = {
      uid: NEXT_UID++,
      id: def.id,
      def,
      team: opts.team ?? 1,
      control: opts.control ?? 'ai',
      label: opts.label || def.name,
      isClone: Boolean(opts.isClone),
      cloneLife: opts.isClone ? 360 : 0,

      x: opts.x ?? 300,
      y: opts.y ?? 0,
      z: opts.z ?? 320,
      prevX: opts.x ?? 300,
      prevY: opts.y ?? 0,
      prevZ: opts.z ?? 320,

      vx: 0,
      vy: 0,
      vz: 0,
      facing: opts.facing ?? 1,

      hp: opts.hp ?? def.maxHp,
      darkHp: opts.hp ?? def.maxHp,
      maxHp: def.maxHp,
      mp: opts.mp ?? Math.round(def.maxMp * 0.72),
      maxMp: def.maxMp,

      state: 'idle',
      stateTimer: 0,
      stateElapsed: 0,
      isDashJump: false,
      animFrame: 0,
      comboStep: 0,
      comboResetTimer: 0,
      attackHitIds: new Set(),

      activeSpecial: null,
      specialPhase: 0,
      specialArmTimer: 0,
      grabTargetUid: null,

      guardHp: 100,
      invulnTimer: 0,
      frozenTimer: 0,
      burnTimer: 0,
      levitateTimer: 0,
      invisTimer: 0,
      shieldTimer: 0,
      hitFlashTimer: 0,

      heldItem: null,
      comboCount: 0,
      comboDisplayTimer: 0,

      prevInput: {},
      lastTapDir: 0,
      lastTapTimer: 0,
      comboBuffer: [],
      aiCooldown: 0,
      aiLastOut: null,
    };
    this.fighters.push(f);
    return f;
  }

  spawnItem(itemId, x, z) {
    const def = ITEMS[itemId] || ITEMS.milk;
    const item = {
      uid: NEXT_UID++,
      id: def.id,
      def,
      x: clamp(x, 55, this.stage.width - 55),
      y: 130,
      z: clamp(z, this.stage.zMin + 8, this.stage.zMax - 8),
      prevX: x,
      prevY: 130,
      prevZ: z,
      vx: 0,
      vy: 0,
      vz: 0,
      uses: def.uses,
      ownerId: null,
      thrownByTeam: null,
      returnTargetId: null,
      life: 1800,
    };
    this.items.push(item);
    return item;
  }

  spawnStageWave(index) {
    const wave = this.stage.waves[index];
    if (!wave) return;
    this.waveIndex = index;
    this.waveSpawned = true;
    this.showGoArrow = false;
    this.cameraLockMaxX = Math.min(this.stage.width, Math.max(ARENA_VIEW_W, wave.triggerX + ARENA_VIEW_W - 100));

    const midZ = (this.stage.zMin + this.stage.zMax) * 0.5;
    const spawnBaseX = Math.min(this.stage.width - 60, this.cameraX + ARENA_VIEW_W - 30);

    wave.enemies.forEach((enemyId, i) => {
      const zOff = ((i % 3) - 1) * 38;
      this.spawnFighter(enemyId, {
        team: 2,
        control: 'ai',
        x: clamp(spawnBaseX - (i % 2) * 45, 80, this.stage.width - 50),
        z: clamp(midZ + zOff, this.stage.zMin + 12, this.stage.zMax - 12),
        facing: -1,
        label: enemyId === wave.boss ? 'BOSS' : 'FOE',
      });
    });

    if (wave.items) {
      wave.items.forEach((itemId, i) => {
        this.spawnItem(itemId, this.cameraX + 300 + i * 150, midZ + (i % 2 ? 32 : -32));
      });
    }

    this.onBanner({
      type: 'wave',
      waveNum: index + 1,
      totalWaves: this.stage.waves.length,
      isBoss: Boolean(wave.boss),
    });
  }

  step(p1Input, p2Input) {
    if (this.paused) return;

    this.prevCameraX = this.cameraX;
    for (const f of this.fighters) {
      f.prevX = f.x;
      f.prevY = f.y;
      f.prevZ = f.z;
    }
    for (const p of this.projectiles) {
      p.prevX = p.x;
      p.prevY = p.y;
      p.prevZ = p.z;
    }
    for (const it of this.items) {
      it.prevX = it.x;
      it.prevY = it.y;
      it.prevZ = it.z;
    }

    if (this.shakeTime > 0) this.shakeTime--;

    if (this.hitstopTicks > 0) {
      this.hitstopTicks--;
      this.updateParticlesAndEffects();
      return;
    }

    this.tickCount++;
    if (!this.matchOver) {
      this.matchTimeTicks++;
    }

    const difficulty = this.settings.get('difficulty') || 'normal';

    for (const f of this.fighters) {
      let input;
      if (f.control === 'p1') {
        input = p1Input;
      } else if (f.control === 'p2') {
        input = p2Input;
      } else if (f.control === 'dummy') {
        input = this.trainingDummyActive ? computeAiInput(f, this, difficulty) : this.emptyInput();
      } else {
        input = computeAiInput(f, this, difficulty);
      }
      this.updateFighter(f, input);
    }

    this.fighters = this.fighters.filter((f) => !(f.isClone && (f.cloneLife <= 0 || f.state === 'dead')));

    this.updateProjectiles();
    this.updateHazards();
    this.updateItems();
    this.updateParticlesAndEffects();

    if (this.mode === 'training') {
      for (const f of this.fighters) {
        if (f.state !== 'hurt' && f.state !== 'fall' && f.state !== 'levitated') {
          f.hp = Math.min(f.maxHp, f.hp + 1.8);
          f.darkHp = f.maxHp;
          f.mp = Math.min(f.maxMp, f.mp + 3.5);
        }
        if (f.hp <= 15) {
          f.hp = f.maxHp;
          f.darkHp = f.maxHp;
        }
      }
    }

    if ((this.mode === 'vs' || this.mode === 'demo') && !this.matchOver) {
      this.itemDropTimer--;
      if (this.itemDropTimer <= 0 && this.items.length < 4) {
        this.itemDropTimer = 330 + Math.floor(Math.random() * 180);
        const randId = RANDOM_ITEM_POOL[Math.floor(Math.random() * RANDOM_ITEM_POOL.length)];
        const dropX = clamp(this.cameraX + 140 + Math.random() * (ARENA_VIEW_W - 280), 80, this.stage.width - 80);
        const dropZ = this.stage.zMin + 16 + Math.random() * Math.max(20, this.stage.zMax - this.stage.zMin - 32);
        this.spawnItem(randId, dropX, dropZ);
      }
    }

    this.updateCamera();

    if (!this.matchOver) {
      this.checkMatchRules();
    }
  }

  emptyInput() {
    return { left: false, right: false, up: false, down: false, attack: false, jump: false, defend: false, run: false, quickSkill: -1 };
  }

  updateFighter(f, inp) {
    f.stateElapsed = (f.stateElapsed || 0) + 1;
    if (f.isClone) f.cloneLife--;

    if (f.invulnTimer > 0) f.invulnTimer--;
    if (f.invisTimer > 0) f.invisTimer--;
    if (f.shieldTimer > 0) f.shieldTimer--;
    if (f.hitFlashTimer > 0) f.hitFlashTimer--;
    if (f.specialArmTimer > 0) f.specialArmTimer--;
    if (f.comboResetTimer > 0) f.comboResetTimer--;
    else f.comboStep = 0;
    if (f.comboDisplayTimer > 0) {
      f.comboDisplayTimer--;
      if (f.comboDisplayTimer === 0) f.comboCount = 0;
    }
    if (f.lastTapTimer > 0) f.lastTapTimer--;

    if (f.state !== 'defend' && f.guardHp < 100) {
      f.guardHp = Math.min(100, f.guardHp + 0.55);
    }

    // Authentic LF2 HP/MP regeneration
    if (f.state !== 'dead') {
      if (f.hp < f.darkHp && f.state !== 'hurt' && f.state !== 'burning' && f.state !== 'levitated') {
        f.hp = Math.min(f.darkHp, f.hp + 0.16);
      }
      const hpRatio = f.hp / f.maxHp;
      const mpRegen = 0.75 + (1 - hpRatio) * 1.0;
      f.mp = Math.min(f.maxMp, f.mp + mpRegen);
    }

    const prev = f.prevInput;
    const attackPressed = inp.attack && !prev.attack;
    const jumpPressed = inp.jump && !prev.jump;
    const defendPressed = inp.defend && !prev.defend;
    const leftPressed = inp.left && !prev.left;
    const rightPressed = inp.right && !prev.right;

    let doubleTapRun = false;
    if (leftPressed) {
      if (f.lastTapDir === -1 && f.lastTapTimer > 0) doubleTapRun = true;
      f.lastTapDir = -1;
      f.lastTapTimer = 10;
    } else if (rightPressed) {
      if (f.lastTapDir === 1 && f.lastTapTimer > 0) doubleTapRun = true;
      f.lastTapDir = 1;
      f.lastTapTimer = 10;
    }

    if (defendPressed) {
      f.specialArmTimer = 18;
    }

    // Special Move Resolution
    let triggeredSpecial = null;
    if (inp.quickSkill >= 0 && inp.quickSkill < f.def.specials.length) {
      triggeredSpecial = f.def.specials[inp.quickSkill];
      if (inp.left) f.facing = -1;
      else if (inp.right) f.facing = 1;
    } else {
      const defendArmed = inp.defend || f.specialArmTimer > 0;
      if (defendArmed && (attackPressed || jumpPressed)) {
        const suffix = attackPressed ? 'A' : 'J';
        let comboKey = null;
        if (inp.up) comboKey = `du${suffix}`;
        else if (inp.down) comboKey = `dd${suffix}`;
        else if (inp.left || inp.right) {
          if (inp.left) f.facing = -1;
          if (inp.right) f.facing = 1;
          comboKey = `df${suffix}`;
        }
        if (comboKey) {
          triggeredSpecial = f.def.specials.find((s) => s.comboKey === comboKey) || null;
          if (triggeredSpecial) f.specialArmTimer = 0;
        }
      }
    }

    f.prevInput = { ...inp };

    // === LEVITATED STATE (Caught inside Henry's Sonata of the Death 魔王之樂章!) ===
    if (f.state === 'levitated') {
      f.levitateTimer--;
      f.vx *= 0.82;
      f.vz = 0;
      // Float smoothly up to ~110px altitude and hover-bob helplessly!
      const targetY = 105 + Math.sin(this.tickCount * 0.25 + f.uid) * 14;
      f.y += (targetY - f.y) * 0.12;
      f.vy = 0;
      if (f.levitateTimer <= 0) {
        // Flute ended or interrupted -> drop hard into fall!
        this.setState(f, 'fall', 24);
        f.vy = -2;
      }
      f.x = clamp(f.x + f.vx, 36, this.stage.width - 36);
      return;
    }

    // Frozen status
    if (f.state === 'frozen') {
      f.frozenTimer--;
      f.vx *= 0.85;
      f.vz = 0;
      if (f.frozenTimer <= 0) {
        this.setState(f, 'idle');
        this.spawnEffect('freeze_ball', f.x, f.y + 34, f.z, 1, 'hit', 2);
      }
      this.applyFighterPhysics(f);
      return;
    }

    if (f.burnTimer > 0) {
      f.burnTimer--;
    }

    if (f.state === 'dead') {
      f.vx *= 0.82;
      f.vz = 0;
      this.applyFighterPhysics(f);
      return;
    }

    if (f.state === 'crouch') {
      f.stateTimer--;
      f.vx *= 0.45;
      f.vz = 0;
      if (f.stateTimer <= 0) this.setState(f, 'idle');
      this.applyFighterPhysics(f);
      return;
    }

    if (f.state === 'hurt') {
      f.stateTimer--;
      f.vx *= 0.82;
      f.vz *= 0.8;
      if (f.stateTimer <= 0) this.setState(f, f.y > 0 ? 'jump' : 'idle');
      this.applyFighterPhysics(f);
      return;
    }

    if (f.state === 'fall') {
      f.stateTimer--;
      if (f.y <= 0 && f.vy <= 0) {
        if (Math.abs(f.vx) > 6.2 && f.stateTimer > 12) {
          f.vy = 7.4;
          f.vx *= 0.55;
          this.onSfx('thud');
          this.spawnDust(f.x, f.z, 6);
        } else {
          f.y = 0;
          f.vy = 0;
          f.vx *= 0.35;
          f.vz = 0;
          if (f.hp <= 0) {
            this.setState(f, 'dead');
            this.onSfx('ko');
          } else {
            this.setState(f, 'lying', 24);
            this.onSfx('thud');
            this.spawnDust(f.x, f.z, 8);
          }
        }
      }
      this.applyFighterPhysics(f);
      return;
    }

    if (f.state === 'lying') {
      f.stateTimer--;
      f.vx *= 0.7;
      f.vz = 0;
      if (f.stateTimer <= 0) {
        this.setState(f, 'idle');
        f.invulnTimer = 22;
      }
      this.applyFighterPhysics(f);
      return;
    }

    if (f.state === 'roll') {
      f.stateTimer--;
      f.vx = f.facing * (f.def.runSpeed * 1.15);
      f.vz = 0;
      if (f.stateTimer <= 0) {
        this.setState(f, 'idle');
        f.vx *= 0.4;
      }
      this.applyFighterPhysics(f);
      return;
    }

    if (f.state === 'drink') {
      f.stateTimer--;
      f.vx *= 0.7;
      f.vz = 0;
      if (f.stateTimer === 16) this.onSfx('drink');
      if (f.stateTimer === 10 && f.heldItem) {
        const it = f.heldItem;
        if (it.hpRestore > 0) {
          f.darkHp = Math.min(f.maxHp, f.darkHp + it.darkHpRestore);
          f.hp = Math.min(f.darkHp, f.hp + it.hpRestore);
          this.spawnFloatingText(f.x, f.y + 62, f.z, `+${it.hpRestore} HP`, '#4ade80');
        }
        if (it.mpRestore > 0) {
          f.mp = Math.min(f.maxMp, f.mp + it.mpRestore);
          this.spawnFloatingText(f.x, f.y + 62, f.z, `+${it.mpRestore} MP`, '#38bdf8');
        }
        this.spawnEffect('heal_aura', f.x, f.y + 4, f.z, 1, 'loop', 2);
        this.onSfx('heal');
        f.heldItem.uses--;
        if (f.heldItem.uses <= 0) f.heldItem = null;
      }
      if (f.stateTimer <= 0) this.setState(f, 'idle');
      this.applyFighterPhysics(f);
      return;
    }

    if (f.state === 'special') {
      this.updateActiveSpecial(f);
      this.applyFighterPhysics(f);
      return;
    }

    if (f.state === 'attack' || f.state === 'dashAttack' || f.state === 'jumpAttack') {
      f.stateTimer--;
      if (f.state === 'attack') {
        f.vx *= 0.75;
        f.vz *= 0.75;
      } else if (f.state === 'dashAttack' && f.y === 0) {
        f.vx *= 0.9;
      }
      if (f.stateTimer >= 3 && f.stateTimer <= 8) {
        this.performMeleeHitCheck(f);
      }
      if (f.stateTimer <= 0) {
        this.setState(f, f.y > 0 ? 'jump' : 'idle');
      }
      this.applyFighterPhysics(f);
      return;
    }

    // === ACTIONABLE STATES ===

    // 1. Special Move
    if (triggeredSpecial && f.mp >= triggeredSpecial.mpCost && f.state !== 'roll') {
      // Louis Armor Break requires low HP (except in Training Dojo!)
      if (triggeredSpecial.type === 'transform' && this.mode !== 'training' && f.hp > f.maxHp * (triggeredSpecial.hpThreshold || 0.45)) {
        this.spawnFloatingText(f.x, f.y + 72, f.z, 'NEED HP < 45%', '#fbbf24');
      } else {
        this.startSpecial(f, triggeredSpecial);
        this.applyFighterPhysics(f);
        return;
      }
    }

    // 2. Roll (Defend while running)
    if (f.state === 'run' && defendPressed && f.y === 0) {
      this.setState(f, 'roll', 14);
      f.invulnTimer = 14;
      this.onSfx('whoosh');
      this.spawnDust(f.x, f.z, 5);
      this.applyFighterPhysics(f);
      return;
    }

    // 3. Defend (Firzen creates brief ice-shield visual while defending!)
    if (inp.defend && f.y === 0) {
      this.setState(f, 'defend');
      f.vx *= 0.6;
      f.vz = 0;
      if (inp.left) f.facing = -1;
      if (inp.right) f.facing = 1;
      this.applyFighterPhysics(f);
      return;
    }

    const moveX = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
    const moveZ = (inp.down ? 1 : 0) - (inp.up ? 1 : 0);

    // 4. AUTHENTIC LF2 JUMP & DASH-JUMP (Locked ballistic arc — NO mid-air flying!)
    if (jumpPressed && f.y === 0) {
      const wasRunning = f.state === 'run' || (inp.run && moveX !== 0);
      if (moveX !== 0) f.facing = moveX;

      if (wasRunning && !f.heldItem?.heavy) {
        f.isDashJump = true;
        f.vy = f.def.dashHeight || 10.8;
        f.vx = f.facing * (f.def.dashDist || 8.4);
        f.vz = moveZ * (f.def.dashDistZ || 2.3);
        this.onSfx('whoosh');
        this.spawnDust(f.x, f.z, 6);
      } else {
        f.isDashJump = false;
        const heavyMod = f.heldItem?.heavy ? 0.72 : 1.0;
        f.vy = (f.def.jumpPower || 16.0) * heavyMod;
        f.vx = moveX !== 0 ? moveX * (f.def.jumpDist || 4.8) * heavyMod : 0;
        f.vz = moveZ * (f.def.jumpDistZ || 2.0) * heavyMod;
        this.onSfx('jump');
        this.spawnDust(f.x, f.z, 4);
      }
      this.setState(f, 'jump');
      this.applyFighterPhysics(f);
      return;
    }

    // 5. Attack / Bow Shot / Pick Up / Drink / Throw
    if (attackPressed) {
      if (f.y === 0 && !f.heldItem) {
        const nearby = this.findNearbyItem(f);
        if (nearby) {
          this.pickupItem(f, nearby);
          this.applyFighterPhysics(f);
          return;
        }
      }

      if (f.y === 0 && f.heldItem && f.heldItem.kind === 'drink') {
        this.setState(f, 'drink', 18);
        this.applyFighterPhysics(f);
        return;
      }

      if (f.heldItem && (f.heldItem.heavy || (f.state === 'run' && f.heldItem.throwable))) {
        this.throwHeldItem(f);
        this.setState(f, 'attack', 10);
        f.attackHitIds.clear();
        this.applyFighterPhysics(f);
        return;
      }

      // Authentic LF2 Bow Fighters (Henry & Hunter): shoot arrows on Attack when not point-blank!
      if (f.def.rangedBow && !f.heldItem && f.state !== 'run') {
        const nearEnemy = this.findNearestEnemy(f);
        const pointBlank = nearEnemy && distXZ(f, nearEnemy) < 56;
        if (!pointBlank) {
          this.setState(f, f.y > 0 ? 'jumpAttack' : 'attack', 12);
          f.attackHitIds.clear();
          this.projectiles.push({
            uid: NEXT_UID++,
            ownerId: f.uid,
            team: f.team,
            x: f.x + f.facing * 24,
            y: f.y + 38,
            z: f.z,
            prevX: f.x + f.facing * 24,
            prevY: f.y + 38,
            prevZ: f.z,
            vx: f.facing * 12.5,
            vy: 0,
            vz: 0,
            radius: 10,
            damage: f.def.id === 'henry' ? 32 : 26,
            knockbackX: 5.5,
            knockbackY: 3.5,
            element: 'arrow',
            effectKey: 'henry_arrow1',
            age: 0,
            color: f.def.aura || '#fbbf24',
            secondaryColor: '#ffffff',
            chase: false,
            life: 75,
          });
          this.onSfx('arrow');
          this.applyFighterPhysics(f);
          return;
        }
      }

      if (f.y > 0) {
        this.setState(f, f.isDashJump ? 'dashAttack' : 'jumpAttack', 11);
        f.attackHitIds.clear();
        this.onSfx(f.heldItem ? 'weaponSwing' : 'swing');
        this.applyFighterPhysics(f);
        return;
      }

      if (f.state === 'run') {
        this.setState(f, 'dashAttack', 13);
        f.vx = f.facing * (f.def.runSpeed * 1.08);
        f.attackHitIds.clear();
        this.onSfx(f.heldItem ? 'weaponSwing' : 'swing');
        this.applyFighterPhysics(f);
        return;
      }

      f.comboStep = (f.comboStep % 3) + 1;
      f.comboResetTimer = 22;
      this.setState(f, 'attack', f.comboStep === 3 ? 13 : 10);
      f.vx = f.facing * (f.comboStep === 3 ? 3.4 : 1.6);
      f.attackHitIds.clear();
      this.onSfx(f.heldItem ? 'weaponSwing' : 'swing');
      this.applyFighterPhysics(f);
      return;
    }

    // 6. Airborne ballistic lock
    if (f.y > 0) {
      this.setState(f, 'jump');
      this.applyFighterPhysics(f);
      return;
    }

    // 7. Ground Movement (Authentic LF2 v2.0a pace!)
    if (moveX !== 0) f.facing = moveX;

    const isRunning =
      moveX !== 0 &&
      (inp.run || doubleTapRun || (f.state === 'run' && moveX === f.facing));

    if (isRunning) {
      this.setState(f, 'run');
      const speedMod = f.heldItem?.heavy ? 0.65 : 1.0;
      f.vx = moveX * f.def.runSpeed * speedMod;
      f.vz = moveZ * (f.def.runSpeedZ || 1.4) * speedMod;
      if (this.tickCount % 8 === 0) {
        this.spawnDust(f.x - f.facing * 12, f.z, 2);
        if (f.control === 'p1') this.onSfx(Math.floor(this.tickCount / 8) % 2 === 0 ? 'step1' : 'step2');
      }
    } else if (moveX !== 0 || moveZ !== 0) {
      this.setState(f, 'walk');
      const speedMod = f.heldItem?.heavy ? 0.68 : 1.0;
      f.vx = moveX * f.def.walkSpeed * speedMod;
      f.vz = moveZ * (f.def.walkSpeedZ || 1.8) * speedMod;
    } else {
      this.setState(f, 'idle');
      f.vx *= 0.55;
      f.vz = 0;
    }

    f.animFrame++;
    this.applyFighterPhysics(f);
  }

  applyFighterPhysics(f) {
    f.x += f.vx;
    f.z += f.vz;

    if (f.y > 0 || f.vy !== 0) {
      f.y += f.vy;
      f.vy -= GRAVITY;
      if (f.y <= 0) {
        f.y = 0;
        if (f.state !== 'fall') {
          f.vy = 0;
          if (f.state === 'jump' || f.state === 'jumpAttack' || (f.state === 'dashAttack' && f.isDashJump)) {
            f.isDashJump = false;
            this.setState(f, 'crouch', 3);
            this.onSfx('land');
            this.spawnDust(f.x, f.z, 4);
          }
        }
      }
    }

    const minX = this.mode === 'stage' ? Math.max(36, this.cameraX + 28) : 36;
    const maxX = Math.min(this.stage.width - 36, this.cameraLockMaxX - 24);
    f.x = clamp(f.x, minX, maxX);
    f.z = clamp(f.z, this.stage.zMin, this.stage.zMax);
  }

  startSpecial(f, sp) {
    f.mp = Math.max(0, f.mp - sp.mpCost);
    if (sp.hpCost && f.hp > 1) {
      f.hp = Math.max(1, f.hp - sp.hpCost);
    }
    f.activeSpecial = sp;
    f.specialPhase = 0;
    f.attackHitIds.clear();
    f.grabTargetUid = null;
    f.isDashJump = false;

    let dur = 16;
    switch (sp.type) {
      case 'projectile':
      case 'multiProjectile':
      case 'chase':
      case 'shockwave':
      case 'twinWave':
      case 'swarm':
        dur = 16;
        f.vx *= 0.3;
        f.vz = 0;
        break;
      case 'flute':
        // Authentic Henry Sonata of the Death: sustained flute channel!
        dur = sp.duration || 84;
        f.vx = 0;
        f.vz = 0;
        break;
      case 'iceColumns':
        dur = 22;
        f.vx = 0;
        f.vz = 0;
        break;
      case 'grabSpin':
        dur = 26;
        f.vx = f.facing * 7.5;
        f.vz = 0;
        break;
      case 'transform':
        dur = 22;
        f.vx = 0;
        f.vz = 0;
        f.invulnTimer = 24;
        break;
      case 'dashStrike':
      case 'blazeRun':
        dur = sp.type === 'blazeRun' ? 32 : 18;
        f.vx = f.facing * (sp.dashSpeed || 10.5);
        f.vz = 0;
        break;
      case 'uppercut':
        dur = 18;
        f.vx = f.facing * 4.0;
        f.vy = 16.0;
        break;
      case 'barrage':
      case 'spinMove':
        dur = 26;
        f.vx = sp.type === 'spinMove'
          ? f.facing * (sp.dashSpeed || 6.0)
          : f.facing * (sp.advanceSpeed || 1.2);
        break;
      case 'beam':
        dur = 24;
        f.vx = 0;
        f.vz = 0;
        break;
      case 'aoe':
      case 'meteor':
        dur = 22;
        f.vx = 0;
        f.vz = 0;
        break;
      case 'shield':
        dur = 16;
        f.shieldTimer = 95;
        f.vx = 0;
        break;
      case 'heal':
        dur = 20;
        f.vx = 0;
        break;
      case 'teleport':
        dur = 14;
        f.invulnTimer = 12;
        break;
      case 'invis':
        dur = 12;
        f.invisTimer = sp.duration || 180;
        this.spawnEffect('rudolf_smoke', f.x, f.y, f.z, f.facing, 'loop', 2);
        break;
      case 'summonWeapon':
        dur = 16;
        f.vx = 0;
        break;
      case 'clone':
        dur = 18;
        f.vx = 0;
        break;
    }

    this.setState(f, 'special', dur);
    const lang = this.settings.get('language');
    const skillLabel = lang === 'zh' ? sp.nameZh : sp.name;
    this.spawnFloatingText(f.x, f.y + 76, f.z, skillLabel, sp.color || '#f59e0b');
    const spSfx =
      sp.type === 'flute' ? 'flute'
        : sp.id === 'eye_laser' ? 'laser'
          : sp.type === 'shield' ? 'shield'
            : sp.type === 'summonWeapon' ? 'iceSword'
              : sp.type === 'clone' ? 'clone'
                : sp.type === 'invis' ? 'vanish'
                  : sp.type === 'shockwave' || sp.type === 'twinWave' ? 'shockwave'
                    : sp.type === 'dashStrike' ? 'dashSpecial'
                      : sp.type === 'iceColumns' ? 'ice'
                        : sp.type === 'transform' ? 'explosion'
                          : sp.element === 'fire' ? 'fire'
                            : sp.element === 'ice' ? 'ice'
                              : sp.element === 'arrow' ? 'arrow'
                                : sp.element === 'shuriken' ? 'shuriken'
                                  : sp.element === 'dark' ? 'darkOrb'
                                    : sp.element === 'wind' ? 'slashWave'
                                      : 'special';
    this.onSfx(spSfx);
    if (f.control === 'p1') this.onHaptic('medium');
  }

  updateActiveSpecial(f) {
    const sp = f.activeSpecial;
    if (!sp) {
      this.setState(f, 'idle');
      return;
    }
    f.stateTimer--;
    f.specialPhase++;

    if (sp.type === 'projectile' && f.specialPhase === 6) {
      this.spawnProjectile(f, sp, 0);
    } else if (sp.type === 'multiProjectile' && f.specialPhase === 6) {
      const count = sp.count || 3;
      const spread = sp.spread || 0.25;
      for (let i = 0; i < count; i++) {
        const angle = ((i - (count - 1) * 0.5) / Math.max(1, count - 1)) * spread;
        this.spawnProjectile(f, sp, angle);
      }
    } else if (sp.type === 'chase' && f.specialPhase === 7) {
      this.spawnProjectile(f, sp, 0, true);
    } else if (sp.type === 'shockwave' && f.specialPhase === 6) {
      this.spawnShockwave(f, sp, f.facing);
    } else if (sp.type === 'twinWave' && f.specialPhase === 6) {
      // Authentic LF2 Louis Phoenix Palm: shockwaves shoot BOTH left AND right simultaneously!
      this.spawnShockwave(f, sp, 1);
      this.spawnShockwave(f, sp, -1);
    } else if (sp.type === 'swarm' && f.specialPhase === 7) {
      // Authentic LF2 Bat Summon Bats: 4 homing bats fanning outward!
      const count = sp.count || 4;
      for (let i = 0; i < count; i++) {
        const angle = ((i - (count - 1) * 0.5) / Math.max(1, count - 1)) * 0.65;
        this.projectiles.push({
          uid: NEXT_UID++,
          ownerId: f.uid,
          team: f.team,
          x: f.x + f.facing * 20,
          y: f.y + 38 + (i % 2) * 16,
          z: f.z + (i - 1.5) * 10,
          prevX: f.x + f.facing * 20,
          prevY: f.y + 38,
          prevZ: f.z,
          vx: Math.cos(angle) * (sp.speed || 7.8) * f.facing,
          vy: (i % 2 ? 1.4 : -0.6),
          vz: Math.sin(angle) * 3.5,
          radius: 14,
          damage: sp.damage || 42,
          knockbackX: sp.knockbackX || 7,
          knockbackY: sp.knockbackY || 6.5,
          element: 'bat',
          effectKey: 'bat_chase2',
          age: 0,
          color: sp.color,
          secondaryColor: sp.secondaryColor,
          chase: true,
          life: 145,
        });
      }
      this.onSfx('whoosh');
    } else if (sp.type === 'flute') {
      // === AUTHENTIC HENRY SONATA OF THE DEATH (魔王之樂章) ===
      // Plays 3-note flute melody continuously, levitating ALL nearby enemies into mid-air!
      f.vx = 0;
      f.vz = 0;
      const r = sp.radius || 225;

      // Play authentic 3-note melody progression
      if (f.specialPhase === 16 || f.specialPhase === 48) this.onSfx('flute2');
      else if (f.specialPhase === 32 || f.specialPhase === 64) this.onSfx('flute3');

      // Musical notes & thin acoustic ring wave (no heavy gradient blob)
      if (f.specialPhase % 8 === 0) {
        const note = f.specialPhase % 16 === 0 ? '♫' : '♪';
        const nx = f.x + (Math.random() - 0.5) * 140;
        const nz = clamp(f.z + (Math.random() - 0.5) * 70, this.stage.zMin, this.stage.zMax);
        this.spawnFloatingText(nx, 55 + Math.random() * 45, nz, note, f.specialPhase % 16 === 0 ? '#fbbf24' : '#c084fc');
      }
      if (f.specialPhase % 16 === 0) {
        this.aoeRings.push({
          x: f.x, y: f.y + 4, z: f.z, radius: 18, maxRadius: r,
          color: 'rgba(192, 132, 252, 0.72)', life: 16, maxLife: 16, subtleOnly: true,
        });
      }

      // Levitate all enemies inside range & deal rhythmic tick damage!
      for (const other of this.fighters) {
        if (other.team === f.team || other.state === 'dead') continue;
        if (distXZ(f, other) <= r) {
          if (other.state !== 'levitated') {
            this.setState(other, 'levitated');
            other.y = Math.max(other.y, 18);
          }
          other.levitateTimer = 10;
          other.vx = Math.sign(f.x - other.x) * 0.4;

          if (f.specialPhase % 14 === 0 && f.stateTimer > 6) {
            const tickDmg = sp.damage || 14;
            other.hp = Math.max(1, other.hp - tickDmg);
            other.darkHp = Math.max(other.hp, other.darkHp - Math.round(tickDmg * 0.5));
            other.hitFlashTimer = 4;
            this.spawnFloatingText(other.x, other.y + 62, other.z, `-${tickDmg}`, '#e879f9');
            this.spawnEffect('sflash_light', other.x, other.y + 34, other.z, 1, 'loop', 1);
          }
        }
      }

      // Climax finale burst blasts all levitated victims outward & slams them down!
      if (f.stateTimer === 2) {
        this.triggerShake(10, 7);
        this.onSfx('explosion');
        this.spawnEffect('louis_ww', f.x, f.y + 8, f.z, 1, 'loop', 2);
        for (const other of this.fighters) {
          if (other.team === f.team || other.state === 'dead') continue;
          if (other.state === 'levitated' || distXZ(f, other) <= r) {
            other.levitateTimer = 0;
            const dir = other.x >= f.x ? 1 : -1;
            this.applyHit(f, other, {
              damage: 46,
              knockbackX: dir * (sp.knockbackX || 11.5),
              knockbackY: sp.knockbackY || 10.5,
              element: 'wind',
              armorPierce: true,
              heavy: true,
            });
          }
        }
      }
    } else if (sp.type === 'iceColumns') {
      // === AUTHENTIC FREEZE ICICLE (冰柱): 3 rising ice pillars marching forward! ===
      const idx = f.specialPhase === 5 ? 0 : f.specialPhase === 10 ? 1 : f.specialPhase === 15 ? 2 : -1;
      if (idx >= 0) {
        const px = clamp(f.x + f.facing * (72 + idx * 68), 45, this.stage.width - 45);
        this.hazards.push({
          uid: NEXT_UID++,
          kind: 'icePillar',
          effectKey: `freeze_col_${idx}`,
          ownerId: f.uid,
          team: f.team,
          x: px,
          z: f.z,
          radius: 34,
          height: 92,
          damage: sp.damage || 72,
          knockbackX: f.facing * (sp.knockbackX || 6.5),
          knockbackY: sp.knockbackY || 11.5,
          life: 36,
          maxLife: 36,
          hitIds: new Set(),
        });
        this.onSfx('ice');
      }
    } else if (sp.type === 'blazeRun') {
      // === AUTHENTIC FIREN BLAZE (烈火焚身): leaves burning ground fire patches behind him! ===
      f.vx = f.facing * (sp.dashSpeed || 8.8);
      if (f.specialPhase % 5 === 0) {
        this.hazards.push({
          uid: NEXT_UID++,
          kind: 'firePatch',
          effectKey: 'firen_grd',
          ownerId: f.uid,
          team: f.team,
          x: f.x - f.facing * 14,
          z: f.z,
          radius: 28,
          height: 36,
          damage: 28,
          knockbackX: f.facing * 5.5,
          knockbackY: 8.5,
          life: 85,
          maxLife: 85,
          hitCooldown: new Map(),
        });
      }
      this.performSpecialHitbox(f, sp, 60, 58, true);
    } else if (sp.type === 'grabSpin') {
      // === AUTHENTIC LOUIS WHIRLWIND THROW (旋風摔) ===
      if (f.specialPhase <= 6 && !f.grabTargetUid) {
        f.vx = f.facing * 7.5;
        const near = this.findNearestEnemy(f);
        if (near && distXZ(f, near) < 76) {
          f.grabTargetUid = near.uid;
          f.vx = 0;
          this.onSfx('pickup');
        }
      } else if (f.grabTargetUid) {
        f.vx = 0;
        const victim = this.fighters.find((o) => o.uid === f.grabTargetUid && o.state !== 'dead');
        if (victim) {
          const angle = f.specialPhase * 0.7;
          victim.x = clamp(f.x + Math.cos(angle) * 38, 40, this.stage.width - 40);
          victim.z = f.z;
          victim.y = 26;
          this.setState(victim, 'hurt', 6);
          if (f.specialPhase % 6 === 0) {
            this.onSfx('whoosh');
            for (const bystander of this.fighters) {
              if (bystander.team === f.team || bystander.uid === victim.uid || bystander.state === 'dead') continue;
              if (distXZ(f, bystander) < 72) {
                this.applyHit(f, bystander, {
                  damage: 24,
                  knockbackX: Math.sign(bystander.x - f.x || 1) * 9,
                  knockbackY: 8,
                  element: 'normal',
                  heavy: true,
                });
              }
            }
          }
          if (f.stateTimer === 2) {
            this.applyHit(f, victim, {
              damage: sp.damage || 88,
              knockbackX: f.facing * (sp.knockbackX || 14),
              knockbackY: sp.knockbackY || 11.5,
              element: 'normal',
              armorPierce: true,
              heavy: true,
            });
            f.grabTargetUid = null;
          }
        }
      } else {
        f.vx *= 0.85;
      }
    } else if (sp.type === 'transform' && f.specialPhase === 10) {
      // === AUTHENTIC LOUIS ARMOR BREAK -> LOUISEX! ===
      const nextDef = getFighterById(sp.targetId || 'louisEX');
      const r = sp.radius || 145;
      this.spawnEffect('louis_ww', f.x, f.y + 8, f.z, 1, 'loop', 2);
      this.triggerShake(12, 9);
      for (const other of this.fighters) {
        if (other.team === f.team || other.state === 'dead') continue;
        if (distXZ(f, other) <= r) {
          const dir = other.x >= f.x ? 1 : -1;
          this.applyHit(f, other, {
            damage: sp.damage || 92,
            knockbackX: dir * 13.5,
            knockbackY: 11,
            element: 'energy',
            heavy: true,
          });
        }
      }
      f.id = nextDef.id;
      f.def = nextDef;
      f.maxHp = nextDef.maxHp;
      f.hp = Math.min(nextDef.maxHp, f.hp + 90);
      f.darkHp = Math.min(nextDef.maxHp, Math.max(f.hp, f.darkHp + 90));
      this.spawnFloatingText(f.x, f.y + 82, f.z, 'LOUIS EX!', '#fbbf24');
    } else if (sp.type === 'dashStrike') {
      f.vx = f.facing * (sp.dashSpeed || 11.0);
      this.performSpecialHitbox(f, sp, 70, 64);
    } else if (sp.type === 'uppercut') {
      this.performSpecialHitbox(f, sp, 66, 76);
    } else if (sp.type === 'barrage' || sp.type === 'spinMove') {
      if (sp.type === 'spinMove') f.vx = f.facing * (sp.dashSpeed || 6.0);
      else if (sp.advanceSpeed) f.vx = f.facing * sp.advanceSpeed;
      // LouisEX Phoenix Dance releases golden phoenix feather slashes mid-spin!
      if (sp.id === 'phoenix_dance' && f.specialPhase === 10) {
        this.spawnProjectile(f, { ...sp, speed: 11.5, damage: 26, radius: 18 }, 0);
      }
      if (f.specialPhase % 5 === 0) {
        f.attackHitIds.clear();
        this.onSfx('swing');
        this.performSpecialHitbox(f, sp, 76, 62);
      }
    } else if (sp.type === 'beam') {
      if (f.specialPhase === 7) {
        const beamEffectKey =
          sp.id === 'inferno' ? 'firen_flame'
            : sp.id === 'firzen_cannon' ? 'firzen_ball'
              : sp.id === 'eye_laser' ? 'bat_ball'
                : sp.id === 'critical_shot' ? 'henry_arrow2'
                  : 'firen_flame';
        this.beams.push({
          x: f.x + f.facing * 24,
          y: f.y + 34,
          z: f.z,
          facing: f.facing,
          range: sp.range || 240,
          effectKey: beamEffectKey,
          color: sp.color,
          secondaryColor: sp.secondaryColor,
          life: 16,
          maxLife: 16,
        });
        if (sp.id === 'inferno') {
          this.hazards.push({
            uid: NEXT_UID++,
            kind: 'firePatch',
            effectKey: 'firen_grd',
            ownerId: f.uid,
            team: f.team,
            x: clamp(f.x + f.facing * 95, 45, this.stage.width - 45),
            z: f.z,
            radius: 30,
            height: 36,
            damage: 24,
            knockbackX: f.facing * 5.5,
            knockbackY: 8.0,
            life: 70,
            maxLife: 70,
            hitCooldown: new Map(),
          });
        }
        this.triggerShake(9, 7);
        this.onSfx(sp.element === 'arrow' ? 'arrow' : 'explosion');
      }
      if (f.specialPhase >= 7 && f.specialPhase <= 18 && f.specialPhase % 4 === 0) {
        f.attackHitIds.clear();
        this.performBeamHitCheck(f, sp);
      }
    } else if (sp.type === 'aoe' && f.specialPhase === 8) {
      const r = sp.radius || 150;
      if (sp.id === 'big_bang') {
        this.spawnEffect('julian_exp', f.x, f.y + 4, f.z, f.facing, 'loop', 2);
      } else if (sp.id === 'arctic_volcano') {
        this.spawnEffect('firen_exp', f.x, f.y + 4, f.z, f.facing, 'loop', 2);
        this.spawnEffect('freeze_ww', f.x, f.y + 4, f.z, -f.facing, 'loop', 2);
      } else {
        this.spawnEffect('firen_exp', f.x, f.y + 4, f.z, f.facing, 'loop', 2);
      }
      this.triggerShake(12, 9);
      this.onSfx('explosion');
      for (const other of this.fighters) {
        if (other.team === f.team || other.state === 'dead') continue;
        if (distXZ(f, other) <= r) {
          const dir = other.x >= f.x ? 1 : -1;
          this.applyHit(f, other, {
            damage: sp.damage,
            knockbackX: dir * (sp.knockbackX || 12),
            knockbackY: sp.knockbackY || 13,
            element: sp.element,
            heavy: true,
          });
        }
      }
    } else if (sp.type === 'meteor' && f.specialPhase === 8) {
      const count = sp.count || 6;
      for (let i = 0; i < count; i++) {
        const dropX = clamp(f.x + f.facing * (70 + i * 68), 60, this.stage.width - 60);
        const dropZ = clamp(f.z + ((i % 3) - 1) * 36, this.stage.zMin + 10, this.stage.zMax - 10);
        const elem = sp.id === 'jan_devils' ? 'dark' : (i % 2 === 0 ? 'fire' : 'ice');
        const efKey = sp.id === 'jan_devils' ? 'jan_chase' : (elem === 'fire' ? 'firzen_chasef' : 'firzen_chasei');
        this.projectiles.push({
          uid: NEXT_UID++,
          ownerId: f.uid,
          team: f.team,
          x: dropX - f.facing * 45,
          y: 260 + i * 34,
          z: dropZ,
          prevX: dropX - f.facing * 45,
          prevY: 260 + i * 34,
          prevZ: dropZ,
          vx: f.facing * 3.5,
          vy: -14,
          vz: 0,
          radius: 22,
          damage: sp.damage,
          knockbackX: sp.knockbackX,
          knockbackY: sp.knockbackY,
          element: elem,
          effectKey: efKey,
          age: 0,
          color: sp.id === 'jan_devils' ? '#ec4899' : (i % 2 === 0 ? '#f97316' : '#38bdf8'),
          secondaryColor: '#ffffff',
          chase: false,
          meteor: true,
          life: 60,
        });
      }
      this.triggerShake(8, 6);
    } else if (sp.type === 'shield' && f.specialPhase === 6) {
      this.spawnEffect('john_shield', f.x, f.y, f.z, f.facing, 'loop', 2);
      for (const proj of this.projectiles) {
        if (proj.team !== f.team && distXZ(f, proj) < 110) {
          proj.team = f.team;
          proj.ownerId = f.uid;
          proj.vx = -proj.vx * 1.15;
          this.spawnFloatingText(proj.x, proj.y + 30, proj.z, 'REFLECT!', '#2dd4bf');
        }
      }
      for (const other of this.fighters) {
        if (other.team !== f.team && other.state !== 'dead' && distXZ(f, other) < (sp.radius || 78)) {
          const dir = other.x >= f.x ? 1 : -1;
          this.applyHit(f, other, {
            damage: sp.damage,
            knockbackX: dir * 11,
            knockbackY: 8.5,
            element: 'energy',
            heavy: true,
          });
        }
      }
    } else if (sp.type === 'heal' && f.specialPhase === 10) {
      const amt = sp.healAmount || 130;
      const targets = sp.healSelfOnly
        ? [f]
        : this.fighters.filter((ally) => ally.team === f.team && ally.state !== 'dead' && distXZ(f, ally) < 175);
      for (const ally of targets) {
        ally.darkHp = Math.min(ally.maxHp, ally.darkHp + amt * 0.7);
        ally.hp = Math.min(ally.darkHp, ally.hp + amt);
        this.spawnEffect('heal_aura', ally.x, ally.y + 4, ally.z, 1, 'loop', 2);
        this.spawnFloatingText(ally.x, ally.y + 66, ally.z, `+${amt} HP`, '#4ade80');
      }
      this.onSfx('heal');
    } else if (sp.type === 'teleport' && f.specialPhase === 5) {
      this.spawnEffect('rudolf_smoke', f.x, f.y, f.z, f.facing, 'loop', 2);
      const target = this.findNearestEnemy(f);
      if (target) {
        f.x = clamp(target.x - target.facing * 52, 50, this.stage.width - 50);
        f.z = target.z;
        f.facing = target.x >= f.x ? 1 : -1;
        this.applyHit(f, target, {
          damage: sp.damage,
          knockbackX: f.facing * 7,
          knockbackY: 8,
          element: sp.element,
        });
      } else {
        f.x = clamp(f.x + f.facing * 180, 50, this.stage.width - 50);
      }
      f.prevX = f.x;
      f.prevZ = f.z;
      this.spawnEffect('rudolf_smoke', f.x, f.y, f.z, f.facing, 'loop', 2);
      this.onSfx('whoosh');
    } else if (sp.type === 'summonWeapon' && f.specialPhase === 8) {
      const weaponDef = ITEMS[sp.weaponId || 'ice_sword'];
      f.heldItem = { ...weaponDef, uses: weaponDef.uses };
      this.spawnEffect('freeze_ball', f.x + f.facing * 20, f.y + 34, f.z, f.facing, 'hit', 2);
    } else if (sp.type === 'clone' && f.specialPhase === 9) {
      const maxClones = sp.count || 2;
      const existingClones = this.fighters.filter((c) => c.isClone && c.team === f.team).length;
      const toSpawn = Math.max(0, maxClones - existingClones);
      for (let i = 0; i < toSpawn; i++) {
        const clone = this.spawnFighter(f.id, {
          team: f.team,
          control: 'ai',
          x: clamp(f.x + f.facing * (44 + i * 34), 50, this.stage.width - 50),
          z: clamp(f.z + (i === 0 ? 18 : -18), this.stage.zMin + 10, this.stage.zMax - 10),
          facing: f.facing,
          hp: Math.round(f.maxHp * 0.36),
          mp: 120,
          isClone: true,
          label: 'CLONE',
        });
        this.spawnEffect('rudolf_smoke', clone.x, 4, clone.z, f.facing, 'loop', 2);
      }
    }

    if (f.stateTimer <= 0) {
      f.activeSpecial = null;
      f.grabTargetUid = null;
      this.setState(f, f.y > 0 ? 'jump' : 'idle');
    }
  }

  spawnShockwave(f, sp, dir) {
    this.projectiles.push({
      uid: NEXT_UID++,
      ownerId: f.uid,
      team: f.team,
      x: f.x + dir * 28,
      y: 12,
      z: f.z,
      prevX: f.x + dir * 28,
      prevY: 12,
      prevZ: f.z,
      vx: dir * (sp.speed || 9.8),
      vy: 0,
      vz: 0,
      radius: sp.radius || 24,
      damage: sp.damage || 64,
      knockbackX: sp.knockbackX || 12,
      knockbackY: sp.knockbackY || 7.5,
      element: sp.element || 'wind',
      effectKey: resolveProjectileEffectKey(f.id, sp.id, sp.element),
      age: 0,
      color: sp.color || '#fbbf24',
      secondaryColor: sp.secondaryColor || '#ffffff',
      groundWave: true,
      piercing: true,
      hitIds: new Set(),
      life: 48,
    });
  }

  spawnProjectile(f, sp, angleOffset = 0, chase = false) {
    const speed = sp.speed || 10.5;
    const vx = Math.cos(angleOffset) * speed * f.facing;
    const vz = Math.sin(angleOffset) * speed * 0.55;
    const isWhirlwind = sp.id === 'whirlwind_ice';
    this.projectiles.push({
      uid: NEXT_UID++,
      ownerId: f.uid,
      team: f.team,
      x: f.x + f.facing * 28,
      y: isWhirlwind ? 6 : f.y + 34,
      z: f.z,
      prevX: f.x + f.facing * 28,
      prevY: isWhirlwind ? 6 : f.y + 34,
      prevZ: f.z,
      vx,
      vy: 0,
      vz,
      radius: sp.radius || 18,
      damage: sp.damage || 50,
      knockbackX: sp.knockbackX || 8,
      knockbackY: sp.knockbackY || 5.5,
      element: sp.element || 'energy',
      effectKey: resolveProjectileEffectKey(f.id, sp.id, sp.element),
      specialId: sp.id,
      age: 0,
      color: sp.color || '#38bdf8',
      secondaryColor: sp.secondaryColor || '#ffffff',
      convertsProjectiles: Boolean(sp.convertsProjectiles),
      armorPierce: Boolean(sp.armorPierce),
      chase,
      life: chase ? 135 : 85,
    });
    if (sp.element === 'energy') this.onSfx('energy');
  }

  performMeleeHitCheck(f) {
    const weapon = f.heldItem && f.heldItem.kind === 'weapon' ? f.heldItem : null;
    const reach = weapon ? (weapon.range || 70) : (f.state === 'dashAttack' ? 66 : 56);
    const hitBox = {
      x: f.facing === 1 ? f.x + 4 : f.x - reach - 4,
      y: f.y + 8,
      w: reach,
      h: 54,
      z: f.z,
    };

    const isHeavy = f.comboStep === 3 || f.state === 'dashAttack' || f.state === 'jumpAttack';
    const baseDmg = weapon ? weapon.damage : f.def.attackPower * (isHeavy ? 1.38 : 0.92);

    for (const other of this.fighters) {
      if (other.uid === f.uid || other.team === f.team || other.state === 'dead') continue;
      if (f.attackHitIds.has(other.uid)) continue;

      const hurtBox = this.getHurtBox(other);
      if (boxesOverlap3D(hitBox, hurtBox, Z_HIT_DEPTH)) {
        f.attackHitIds.add(other.uid);
        this.applyHit(f, other, {
          damage: Math.round(baseDmg),
          knockbackX: f.facing * (weapon ? weapon.knockbackX : isHeavy ? 10.0 : 3.0),
          knockbackY: weapon ? weapon.knockbackY * 1.25 : isHeavy ? 11.0 : 0,
          element: weapon ? weapon.element : 'normal',
          heavy: isHeavy,
        });
        if (weapon) {
          weapon.uses--;
          if (weapon.uses <= 0) {
            this.spawnBurst(f.x + f.facing * 30, f.y + 34, f.z, weapon.color, 10);
            f.heldItem = null;
          }
        }
      }
    }
  }

  performSpecialHitbox(f, sp, reach, height, allowRepeat = false) {
    const hitBox = {
      x: f.facing === 1 ? f.x - 10 : f.x - reach + 10,
      y: f.y + 4,
      w: reach,
      h: height,
      z: f.z,
    };
    for (const other of this.fighters) {
      if (other.uid === f.uid || other.team === f.team || other.state === 'dead') continue;
      if (!allowRepeat && f.attackHitIds.has(other.uid)) continue;
      if (allowRepeat && this.tickCount % 6 !== 0) continue;

      if (boxesOverlap3D(hitBox, this.getHurtBox(other), Z_HIT_DEPTH + 6)) {
        f.attackHitIds.add(other.uid);
        this.applyHit(f, other, {
          damage: sp.damage,
          knockbackX: f.facing * (sp.knockbackX || 10),
          knockbackY: sp.knockbackY || 10,
          element: sp.element,
          armorPierce: Boolean(sp.armorPierce),
          heavy: sp.type !== 'barrage',
        });
      }
    }
  }

  performBeamHitCheck(f, sp) {
    const range = sp.range || 240;
    const hitBox = {
      x: f.facing === 1 ? f.x + 12 : f.x - range - 12,
      y: f.y + 10,
      w: range,
      h: 52,
      z: f.z,
    };
    for (const other of this.fighters) {
      if (other.uid === f.uid || other.team === f.team || other.state === 'dead') continue;
      if (f.attackHitIds.has(other.uid)) continue;
      if (boxesOverlap3D(hitBox, this.getHurtBox(other), Z_HIT_DEPTH + 10)) {
        f.attackHitIds.add(other.uid);
        this.applyHit(f, other, {
          damage: sp.damage,
          knockbackX: f.facing * (sp.knockbackX || 11),
          knockbackY: sp.knockbackY || 10,
          element: sp.element,
          armorPierce: Boolean(sp.armorPierce),
          heavy: true,
        });
      }
    }
  }

  getHurtBox(f) {
    return {
      x: f.x - 20,
      y: f.y,
      w: 40,
      h: f.state === 'lying' ? 18 : 64,
      z: f.z,
    };
  }

  applyHit(attacker, target, hit) {
    if (target.invulnTimer > 0 || target.state === 'lying' || target.state === 'dead') return;

    const hitFromFront = (hit.knockbackX >= 0 && target.facing === -1) || (hit.knockbackX <= 0 && target.facing === 1);
    if (target.shieldTimer > 0 && !hit.armorPierce) {
      this.spawnEffect('spark', target.x, target.y + 38, target.z, target.facing, 'loop', 1);
      this.onSfx('block');
      return;
    }

    if (target.state === 'defend' && hitFromFront && target.guardHp > 0 && !hit.armorPierce) {
      const chip = Math.max(4, Math.round(hit.damage * 0.16));
      target.hp = Math.max(1, target.hp - chip);
      target.guardHp -= hit.heavy ? 36 : 18;
      target.vx = Math.sign(hit.knockbackX || 1) * 3.5;
      this.spawnEffect('spark', target.x + target.facing * 16, target.y + 38, target.z, target.facing, 'loop', 1);
      this.onSfx('block');
      if (target.guardHp <= 0) {
        target.guardHp = 0;
        this.setState(target, 'hurt', 24);
        this.spawnFloatingText(target.x, target.y + 72, target.z, 'GUARD BREAK!', '#ef4444');
        this.onSfx('guardBreak');
        this.triggerShake(7, 5);
      }
      return;
    }

    const dmg = Math.max(5, Math.round(hit.damage));
    target.hp = Math.max(0, target.hp - dmg);
    target.darkHp = Math.max(target.hp, target.darkHp - Math.round(dmg * 0.55));
    target.hitFlashTimer = 6;
    target.invisTimer = 0;
    target.isDashJump = false;

    if (attacker) {
      attacker.comboCount++;
      attacker.comboDisplayTimer = 65;
    }

    if (hit.element === 'ice' && target.hp > 0) {
      this.setState(target, 'frozen');
      target.frozenTimer = 46;
      target.vx = (hit.knockbackX || 0) * 0.35;
      this.spawnEffect('freeze_ball', target.x, target.y + 36, target.z, attacker?.facing || 1, 'hit', 2);
      this.spawnFloatingText(target.x, target.y + 70, target.z, 'FROZEN!', '#38bdf8');
      this.onSfx('iceHit');
    } else if (hit.element === 'fire') {
      target.burnTimer = 45;
      this.spawnEffect('firen_grd', target.x, target.y + 8, target.z, 1, 'burn', 2);
      this.onSfx('fireHit');
    } else if (hit.element === 'arrow' || hit.element === 'shuriken' || attacker?.def?.id === 'deep' || attacker?.heldItem?.id === 'knife') {
      this.spawnEffect(hit.heavy ? 'sflash_heavy' : 'sflash_light', target.x, target.y + 38, target.z, attacker?.facing || 1, 'loop', 1);
      this.onSfx('bladeHit');
    } else {
      this.spawnEffect(hit.heavy ? 'sflash_heavy' : 'sflash_light', target.x, target.y + 38, target.z, attacker?.facing || 1, 'loop', 1);
      this.onSfx(hit.heavy ? 'heavyHit' : 'hit');
    }

    this.spawnFloatingText(target.x, target.y + 56, target.z, `-${dmg}`, hit.heavy ? '#f87171' : '#fef08a');

    if (hit.heavy && target.heldItem && target.heldItem.heavy) {
      this.spawnItem(target.heldItem.id, target.x, target.z);
      target.heldItem = null;
    }

    // Authentic LF2 Heavy Armor (Knight, Louis, Julian): light non-piercing jabs don't flinch them!
    if (target.def.superArmor && !hit.heavy && !hit.armorPierce && target.hp > 0 && target.state !== 'frozen') {
      return;
    }

    if (target.hp <= 0) {
      this.setState(target, 'fall', 30);
      target.vx = (hit.knockbackX || (attacker ? attacker.facing * 9 : 9)) / target.def.weight;
      target.vy = Math.max(12.5, (hit.knockbackY || 11.5) / target.def.weight);
      this.hitstopTicks = 4;
      this.triggerShake(11, 8);
      if (target.control === 'p1' || attacker?.control === 'p1') this.onHaptic('heavy');
    } else if (target.state !== 'frozen') {
      if (hit.heavy || target.y > 0) {
        this.setState(target, 'fall', 26);
        target.vx = (hit.knockbackX || 8) / target.def.weight;
        target.vy = Math.max(9.5, (hit.knockbackY || 10.5) / target.def.weight);
        this.hitstopTicks = 3;
        this.triggerShake(7, 5);
        if (target.control === 'p1' || attacker?.control === 'p1') this.onHaptic('medium');
      } else {
        this.setState(target, 'hurt', 11);
        target.vx = (hit.knockbackX || 3) / target.def.weight;
        this.hitstopTicks = 1;
        if (attacker?.control === 'p1') this.onHaptic('light');
      }
    }
  }

  updateHazards() {
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const h = this.hazards[i];
      h.life--;

      if (h.kind === 'firePatch') {
        const owner = this.fighters.find((f) => f.uid === h.ownerId) || null;
        for (const f of this.fighters) {
          if (f.team === h.team || f.state === 'dead' || f.y > 22) continue;
          if (Math.abs(f.x - h.x) < h.radius && Math.abs(f.z - h.z) < 22) {
            const last = h.hitCooldown.get(f.uid) || 0;
            if (this.tickCount - last > 18) {
              h.hitCooldown.set(f.uid, this.tickCount);
              this.applyHit(owner, f, {
                damage: h.damage,
                knockbackX: h.knockbackX,
                knockbackY: h.knockbackY,
                element: 'fire',
                heavy: true,
              });
            }
          }
        }
      } else if (h.kind === 'icePillar') {
        // Active hit window as the pillar erupts upward
        if (h.life > h.maxLife - 14) {
          const owner = this.fighters.find((f) => f.uid === h.ownerId) || null;
          for (const f of this.fighters) {
            if (f.team === h.team || f.state === 'dead' || h.hitIds.has(f.uid)) continue;
            if (Math.abs(f.x - h.x) < h.radius && Math.abs(f.z - h.z) < 26 && f.y < h.height) {
              h.hitIds.add(f.uid);
              this.applyHit(owner, f, {
                damage: h.damage,
                knockbackX: h.knockbackX,
                knockbackY: h.knockbackY,
                element: 'ice',
                heavy: true,
              });
            }
          }
        }
      }

      if (h.life <= 0) {
        if (h.kind === 'icePillar') this.spawnEffect('freeze_ball', h.x, 32, h.z, 1, 'hit', 2);
        this.hazards.splice(i, 1);
      }
    }
  }

  updateProjectiles() {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life--;
      p.age = (p.age || 0) + 1;

      if (p.chase) {
        let nearest = null;
        let minD = Infinity;
        for (const f of this.fighters) {
          if (f.team === p.team || f.state === 'dead') continue;
          const d = distXZ(p, f);
          if (d < minD) {
            minD = d;
            nearest = f;
          }
        }
        if (nearest) {
          const dx = nearest.x - p.x;
          const dz = nearest.z - p.z;
          const dy = (nearest.y + 34) - p.y;
          const len = Math.hypot(dx, dz, dy) || 1;
          const speed = Math.hypot(p.vx, p.vz) || 7.2;
          p.vx = p.vx * 0.88 + (dx / len) * speed * 0.14;
          p.vz = p.vz * 0.88 + (dz / len) * speed * 0.14;
          p.vy = p.vy * 0.88 + (dy / len) * speed * 0.12;
        }
      }

      p.x += p.vx;
      p.y += p.vy;
      p.z = clamp(p.z + p.vz, this.stage.zMin, this.stage.zMax);

      if (p.meteor && p.y <= 10) {
        const expKey = p.element === 'dark' ? 'julian_exp' : (p.element === 'ice' ? 'freeze_ball' : 'firen_exp');
        const expMode = p.element === 'ice' ? 'hit' : 'loop';
        this.spawnEffect(expKey, p.x, 8, p.z, Math.sign(p.vx) || 1, expMode, 2);
        this.onSfx('explosion');
        for (const f of this.fighters) {
          if (f.team !== p.team && f.state !== 'dead' && distXZ(p, f) < 64) {
            this.applyHit(null, f, {
              damage: p.damage,
              knockbackX: Math.sign(f.x - p.x || 1) * p.knockbackX,
              knockbackY: p.knockbackY,
              element: p.element,
              heavy: true,
            });
          }
        }
        this.projectiles.splice(i, 1);
        continue;
      }

      // Projectile vs Projectile clash (Freeze's Ice Blast converts enemy energy balls!)
      let collided = false;
      for (let j = i - 1; j >= 0; j--) {
        const q = this.projectiles[j];
        if (q.team === p.team || p.groundWave || q.groundWave) continue;
        if (Math.abs(p.x - q.x) < p.radius + q.radius && Math.abs(p.z - q.z) < 26 && Math.abs(p.y - q.y) < p.radius + q.radius) {
          if (p.convertsProjectiles && q.element !== 'fire') {
            q.team = p.team;
            q.ownerId = p.ownerId;
            q.vx = Math.sign(p.vx || 1) * 6.4;
            q.element = 'ice';
            q.effectKey = 'freeze_ball';
            q.color = '#38bdf8';
            this.onSfx('ice');
            break;
          } else if (q.convertsProjectiles && p.element !== 'fire') {
            p.team = q.team;
            p.ownerId = q.ownerId;
            p.vx = Math.sign(q.vx || 1) * 6.4;
            p.element = 'ice';
            p.effectKey = 'freeze_ball';
            p.color = '#38bdf8';
            this.onSfx('ice');
            break;
          }
          this.spawnEffect('spark', (p.x + q.x) * 0.5, (p.y + q.y) * 0.5, p.z, 1, 'loop', 1);
          this.onSfx('block');
          this.projectiles.splice(i, 1);
          this.projectiles.splice(j, 1);
          i--;
          collided = true;
          break;
        }
      }
      if (collided) continue;

      const pBox = { x: p.x - p.radius, y: p.y - p.radius, w: p.radius * 2, h: p.radius * 2, z: p.z };
      let hitSomeone = false;
      const owner = this.fighters.find((f) => f.uid === p.ownerId) || null;
      for (const f of this.fighters) {
        if (f.team === p.team || f.state === 'dead') continue;
        if (p.piercing && p.hitIds?.has(f.uid)) continue;
        // Ground-crawling shockwaves only hit grounded / low targets!
        if (p.groundWave && f.y > 32) continue;
        if (boxesOverlap3D(pBox, this.getHurtBox(f), Z_HIT_DEPTH)) {
          if (p.piercing) p.hitIds?.add(f.uid);
          this.applyHit(owner, f, {
            damage: p.damage,
            knockbackX: Math.sign(p.vx || 1) * p.knockbackX,
            knockbackY: p.knockbackY,
            element: p.element,
            armorPierce: Boolean(p.armorPierce),
            heavy: p.radius >= 20 || Boolean(p.groundWave),
          });
          if (!p.piercing) {
            hitSomeone = true;
            if (p.effectKey === 'julian_ball2') {
              this.spawnEffect('julian_exp', p.x, Math.max(8, p.y - 20), p.z, Math.sign(p.vx) || 1, 'loop', 2);
            } else if (CLASSIC_EFFECTS[p.effectKey]?.hit) {
              this.spawnEffect(p.effectKey, p.x, p.y, p.z, Math.sign(p.vx) || 1, 'hit', 2);
            }
            break;
          }
        }
      }

      if (hitSomeone || p.life <= 0 || p.x < -60 || p.x > this.stage.width + 60) {
        this.projectiles.splice(i, 1);
      }
    }
  }

  findNearbyItem(f) {
    let best = null;
    let bestD = 42;
    for (const item of this.items) {
      if (item.thrownByTeam || item.y > 16) continue;
      const d = distXZ(f, item);
      if (d < bestD) {
        bestD = d;
        best = item;
      }
    }
    return best;
  }

  pickupItem(f, item) {
    f.heldItem = { ...item.def, uses: item.uses };
    this.items = this.items.filter((it) => it.uid !== item.uid);
    this.onSfx('pickup');
    const lang = this.settings.get('language');
    this.spawnFloatingText(f.x, f.y + 62, f.z, lang === 'zh' ? item.def.nameZh : item.def.name, '#fbbf24');
  }

  throwHeldItem(f) {
    const def = f.heldItem;
    f.heldItem = null;
    this.items.push({
      uid: NEXT_UID++,
      id: def.id,
      def,
      x: f.x + f.facing * 24,
      y: f.y + 38,
      z: f.z,
      prevX: f.x + f.facing * 24,
      prevY: f.y + 38,
      prevZ: f.z,
      vx: f.facing * (def.heavy ? 9.5 : 13.5),
      vy: def.heavy ? 6.5 : 3.5,
      vz: 0,
      uses: def.uses,
      ownerId: f.uid,
      thrownByTeam: f.team,
      returning: false,
      life: 1600,
    });
    this.onSfx('weaponSwing');
  }

  updateItems() {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      it.life--;

      if (it.thrownByTeam) {
        if (it.def.returns && !it.returning && Math.abs(it.vx) < 2) it.returning = true;
        if (it.def.returns) {
          it.vx -= Math.sign(it.vx || 1) * 0.45;
          if (it.returning) {
            const owner = this.fighters.find((f) => f.uid === it.ownerId);
            if (owner) {
              it.vx += Math.sign(owner.x - it.x) * 0.85;
              it.vz = clamp((owner.z - it.z) * 0.08, -3, 3);
            }
          }
        } else {
          it.vy -= GRAVITY * 0.65;
        }

        it.x += it.vx;
        it.y += it.vy;
        it.z = clamp(it.z + it.vz, this.stage.zMin, this.stage.zMax);

        const iBox = { x: it.x - 18, y: it.y - 16, w: 36, h: 32, z: it.z };
        for (const f of this.fighters) {
          if (f.team === it.thrownByTeam || f.state === 'dead') continue;
          if (boxesOverlap3D(iBox, this.getHurtBox(f), Z_HIT_DEPTH)) {
            const owner = this.fighters.find((o) => o.uid === it.ownerId) || null;
            this.applyHit(owner, f, {
              damage: it.def.damage,
              knockbackX: Math.sign(it.vx || 1) * it.def.knockbackX,
              knockbackY: it.def.knockbackY * 1.25,
              element: it.def.element,
              heavy: true,
            });
            it.uses--;
            if (!it.def.returns) {
              it.thrownByTeam = null;
              it.vx = -it.vx * 0.25;
              it.vy = 5;
            }
            break;
          }
        }

        if (it.y <= 0) {
          it.y = 0;
          it.vy = 0;
          it.vx *= 0.4;
          it.thrownByTeam = null;
          this.onSfx('thud');
        }
      } else {
        if (it.y > 0 || it.vy !== 0) {
          it.y += it.vy;
          it.vy -= GRAVITY * 0.6;
          if (it.y <= 0) {
            it.y = 0;
            it.vy = 0;
            it.vx = 0;
          }
        }
        it.x = clamp(it.x + it.vx, 45, this.stage.width - 45);
        it.vx *= 0.85;
      }

      if (it.uses <= 0 || it.life <= 0) {
        this.items.splice(i, 1);
      }
    }
  }

  updateParticlesAndEffects() {
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const ef = this.effects[i];
      ef.age++;
      if (ef.age >= ef.maxAge) this.effects.splice(i, 1);
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.life--;
      if (p.life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.y += 0.9;
      ft.life--;
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }
    for (let i = this.beams.length - 1; i >= 0; i--) {
      this.beams[i].life--;
      if (this.beams[i].life <= 0) this.beams.splice(i, 1);
    }
    for (let i = this.aoeRings.length - 1; i >= 0; i--) {
      const r = this.aoeRings[i];
      r.life--;
      r.radius += (r.maxRadius - r.radius) * 0.28;
      if (r.life <= 0) this.aoeRings.splice(i, 1);
    }
  }

  updateCamera() {
    const alive = this.fighters.filter((f) => f.state !== 'dead');
    if (alive.length === 0) return;

    let focusX;
    if (this.mode === 'stage') {
      const humans = alive.filter((f) => f.control === 'p1' || f.control === 'p2');
      const pool = humans.length > 0 ? humans : alive;
      focusX = pool.reduce((sum, f) => sum + f.x, 0) / pool.length;
    } else {
      const minX = Math.min(...alive.map((f) => f.x));
      const maxX = Math.max(...alive.map((f) => f.x));
      focusX = (minX + maxX) * 0.5;
    }

    const maxCam = Math.max(0, Math.min(this.stage.width, this.cameraLockMaxX) - ARENA_VIEW_W);
    const targetCam = clamp(focusX - ARENA_VIEW_W * 0.5, 0, maxCam);
    this.cameraX += (targetCam - this.cameraX) * 0.14;
  }

  checkMatchRules() {
    if (this.mode === 'training') return;

    const team1Alive = this.fighters.some((f) => f.team === 1 && f.state !== 'dead');
    const team2Alive = this.fighters.some((f) => f.team !== 1 && f.state !== 'dead');

    if (this.mode === 'stage') {
      if (!team1Alive) {
        this.finishMatch(2);
        return;
      }
      if (!team2Alive) {
        if (this.waveIndex < this.stage.waves.length - 1) {
          const nextWave = this.stage.waves[this.waveIndex + 1];
          this.cameraLockMaxX = this.stage.width;
          if (!this.showGoArrow) {
            this.showGoArrow = true;
            this.onSfx('go');
          }
          const p1 = this.fighters.find((f) => f.control === 'p1' && f.state !== 'dead') || this.fighters.find((f) => f.team === 1 && f.state !== 'dead');
          if (p1 && p1.x >= nextWave.triggerX) {
            this.spawnStageWave(this.waveIndex + 1);
          }
        } else {
          this.finishMatch(1);
        }
      }
      return;
    }

    const livingTeams = new Set(this.fighters.filter((f) => f.state !== 'dead').map((f) => f.team));
    if (livingTeams.size <= 1) {
      const winner = livingTeams.size === 1 ? [...livingTeams][0] : 0;
      this.finishMatch(winner);
    }
  }

  finishMatch(winnerTeam) {
    this.matchOver = true;
    this.winnerTeam = winnerTeam;
    this.onSfx('victory');
    this.onMatchEnd({
      mode: this.mode,
      winnerTeam,
      timeSeconds: Math.round(this.matchTimeTicks / LOGIC_HZ),
      stageId: this.stage.id,
    });
  }

  findNearestEnemy(f) {
    let best = null;
    let bestD = Infinity;
    for (const o of this.fighters) {
      if (o.team === f.team || o.state === 'dead') continue;
      const d = distXZ(f, o);
      if (d < bestD) {
        bestD = d;
        best = o;
      }
    }
    return best;
  }

  spawnEffect(effectKey, x, y, z, facing = 1, mode = 'loop', ticksPerFrame = 2, fade = false) {
    const ef = CLASSIC_EFFECTS[effectKey];
    if (!ef) return;
    const frames = ef[mode] || ef.loop;
    if (!frames || frames.length === 0) return;
    if (this.effects.length > 90) this.effects.shift();
    this.effects.push({
      uid: NEXT_UID++,
      effectKey,
      mode,
      x,
      y,
      z,
      facing,
      age: 0,
      ticksPerFrame,
      maxAge: frames.length * ticksPerFrame,
      fade,
    });
  }

  spawnParticle(x, y, z, color, size, life, vx = 0, vy = 0) {
    if (this.particles.length > 180) return;
    this.particles.push({ x, y, z, color, size, life, maxLife: life, vx, vy });
  }

  spawnBurst(x, y, z, color, count = 10) {
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const spd = 2 + Math.random() * 5;
      this.spawnParticle(x, y, z, color, 3 + Math.random() * 4, 10 + Math.floor(Math.random() * 10), Math.cos(a) * spd, Math.sin(a) * spd);
    }
  }

  spawnDust(x, z, count = 4) {
    for (let i = 0; i < count; i++) {
      this.spawnParticle(x + (Math.random() - 0.5) * 18, 4, z, 'rgba(226,232,240,0.48)', 4 + Math.random() * 3, 10, (Math.random() - 0.5) * 2.0, 0.7 + Math.random());
    }
  }

  spawnFloatingText(x, y, z, text, color = '#ffffff') {
    this.floatingTexts.push({ x, y, z, text, color, life: 36, maxLife: 36 });
  }

  triggerShake(time, mag) {
    if (!this.settings.get('screenShake')) return;
    this.shakeTime = Math.max(this.shakeTime, time);
    this.shakeMag = Math.max(this.shakeMag, mag);
  }

  // === HOST-AUTHORITATIVE ONLINE SNAPSHOT EXPORT (compact ~650B per 30Hz tick) ===
  exportNetworkSnapshot() {
    const r = (n) => Math.round((n || 0) * 10) / 10;
    const sfx = this.netSfxQueue.length > 0 ? this.netSfxQueue.splice(0) : null;

    return {
      tk: this.tickCount,
      mt: this.matchTimeTicks,
      st: this.stage.id,
      cx: r(this.cameraX),
      sh: this.shakeTime > 0 ? [this.shakeTime, r(this.shakeMag)] : 0,
      go: this.showGoArrow ? 1 : 0,
      mo: this.matchOver ? 1 : 0,
      wt: this.winnerTeam,
      f: this.fighters.map((f) => [
        f.uid,
        f.id,
        f.team,
        f.control,
        f.label,
        f.isClone ? 1 : 0,
        r(f.x),
        r(f.y),
        r(f.z),
        r(f.vy),
        f.facing,
        Math.round(f.hp),
        Math.round(f.darkHp),
        f.maxHp,
        Math.round(f.mp),
        f.maxMp,
        f.state,
        f.stateElapsed || 0,
        f.comboStep || 0,
        f.comboCount || 0,
        f.comboDisplayTimer || 0,
        f.isDashJump ? 1 : 0,
        f.hitFlashTimer || 0,
        f.invulnTimer || 0,
        f.invisTimer || 0,
        f.shieldTimer || 0,
        f.burnTimer || 0,
        f.specialArmTimer || 0,
        f.activeSpecial ? f.activeSpecial.comboKey : '',
        f.heldItem ? f.heldItem.id : '',
      ]),
      p: this.projectiles.map((p) => [
        p.uid, r(p.x), r(p.y), r(p.z), r(p.vx), p.radius, p.element, p.effectKey || '', p.age || 0, p.color || '',
      ]),
      it: this.items.map((it) => [
        it.uid, it.id, r(it.x), r(it.y), r(it.z), r(it.vx), it.thrownByTeam || 0,
      ]),
      h: this.hazards.map((h) => [
        h.uid, h.kind, h.effectKey || '', r(h.x), r(h.z), h.life, h.maxLife,
      ]),
      ef: this.effects.map((e) => [
        e.uid, e.effectKey, e.mode, r(e.x), r(e.y), r(e.z), e.facing, e.age, e.ticksPerFrame, e.maxAge, e.fade ? 1 : 0,
      ]),
      bm: this.beams.map((b) => [
        r(b.x), r(b.y), r(b.z), b.facing, b.range, b.effectKey || '', b.life, b.maxLife,
      ]),
      rg: this.aoeRings.filter((x) => x.subtleOnly).map((x) => [
        r(x.x), r(x.y), r(x.z), r(x.radius), x.color, x.life, x.maxLife,
      ]),
      ft: this.floatingTexts.slice(-16).map((t) => [
        r(t.x), r(t.y), r(t.z), t.text, t.color, t.life, t.maxLife,
      ]),
      pt: this.particles.slice(-28).map((pt) => [
        r(pt.x), r(pt.y), r(pt.z), pt.color, Math.round(pt.size), pt.life, pt.maxLife,
      ]),
      sfx,
    };
  }

  // === GUEST INTERPOLATED SNAPSHOT APPLY ===
  applyNetworkSnapshot(snap) {
    if (!snap) return;

    if (snap.st && this.stage?.id !== snap.st) {
      this.stage = getStageById(snap.st);
      this.preloadStageAndFighters(this.stage, (snap.f || []).map((a) => a[1]));
    }

    this.prevCameraX = this.cameraX;
    this.cameraX = snap.cx ?? this.cameraX;
    this.tickCount = snap.tk ?? this.tickCount;
    this.matchTimeTicks = snap.mt ?? this.matchTimeTicks;
    if (Array.isArray(snap.sh)) {
      this.shakeTime = snap.sh[0];
      this.shakeMag = snap.sh[1];
    } else {
      this.shakeTime = 0;
      this.shakeMag = 0;
    }
    this.showGoArrow = Boolean(snap.go);
    this.matchOver = Boolean(snap.mo);
    this.winnerTeam = snap.wt;

    const prevFighters = new Map(this.fighters.map((f) => [f.uid, f]));
    const newFighterIds = [];
    this.fighters = (snap.f || []).map((a) => {
      const uid = a[0];
      const id = a[1];
      const existing = prevFighters.get(uid);
      if (!existing || existing.id !== id) {
        newFighterIds.push(id);
      }
      const def = existing && existing.id === id ? existing.def : getFighterById(id);
      const prevX = existing ? existing.x : a[6];
      const prevY = existing ? existing.y : a[7];
      const prevZ = existing ? existing.z : a[8];
      return {
        uid,
        id,
        def,
        team: a[2],
        control: a[3],
        label: a[4],
        isClone: Boolean(a[5]),
        x: a[6],
        y: a[7],
        z: a[8],
        prevX,
        prevY,
        prevZ,
        vy: a[9],
        facing: a[10],
        hp: a[11],
        darkHp: a[12],
        maxHp: a[13],
        mp: a[14],
        maxMp: a[15],
        state: a[16],
        stateElapsed: a[17],
        comboStep: a[18],
        comboCount: a[19],
        comboDisplayTimer: a[20],
        isDashJump: Boolean(a[21]),
        hitFlashTimer: a[22],
        invulnTimer: a[23],
        invisTimer: a[24],
        shieldTimer: a[25],
        burnTimer: a[26],
        specialArmTimer: a[27],
        activeSpecial: a[28] ? { comboKey: a[28] } : null,
        heldItem: a[29] && ITEMS[a[29]] ? ITEMS[a[29]] : null,
      };
    });
    if (newFighterIds.length > 0 && this.stage) {
      this.preloadStageAndFighters(this.stage, newFighterIds);
    }

    const prevProjs = new Map(this.projectiles.map((p) => [p.uid, p]));
    this.projectiles = (snap.p || []).map((a) => {
      const ex = prevProjs.get(a[0]);
      return {
        uid: a[0],
        x: a[1], y: a[2], z: a[3],
        prevX: ex ? ex.x : a[1],
        prevY: ex ? ex.y : a[2],
        prevZ: ex ? ex.z : a[3],
        vx: a[4],
        radius: a[5],
        element: a[6],
        effectKey: a[7],
        age: a[8],
        color: a[9],
      };
    });

    const prevItems = new Map(this.items.map((it) => [it.uid, it]));
    this.items = (snap.it || []).map((a) => {
      const ex = prevItems.get(a[0]);
      const def = ITEMS[a[1]] || ITEMS.bat;
      return {
        uid: a[0],
        id: a[1],
        def,
        x: a[2], y: a[3], z: a[4],
        prevX: ex ? ex.x : a[2],
        prevY: ex ? ex.y : a[3],
        prevZ: ex ? ex.z : a[4],
        vx: a[5],
        thrownByTeam: a[6] || null,
      };
    });

    this.hazards = (snap.h || []).map((a) => ({
      uid: a[0], kind: a[1], effectKey: a[2], x: a[3], z: a[4], life: a[5], maxLife: a[6],
    }));

    this.effects = (snap.ef || []).map((a) => ({
      uid: a[0], effectKey: a[1], mode: a[2], x: a[3], y: a[4], z: a[5],
      facing: a[6], age: a[7], ticksPerFrame: a[8], maxAge: a[9], fade: Boolean(a[10]),
    }));

    this.beams = (snap.bm || []).map((a) => ({
      x: a[0], y: a[1], z: a[2], facing: a[3], range: a[4], effectKey: a[5], life: a[6], maxLife: a[7],
    }));

    this.aoeRings = (snap.rg || []).map((a) => ({
      x: a[0], y: a[1], z: a[2], radius: a[3], color: a[4], life: a[5], maxLife: a[6], subtleOnly: true,
    }));

    this.floatingTexts = (snap.ft || []).map((a) => ({
      x: a[0], y: a[1], z: a[2], text: a[3], color: a[4], life: a[5], maxLife: a[6],
    }));

    this.particles = (snap.pt || []).map((a) => ({
      x: a[0], y: a[1], z: a[2], color: a[3], size: a[4], life: a[5], maxLife: a[6],
    }));

    if (Array.isArray(snap.sfx)) {
      for (const name of snap.sfx) {
        this.rawOnSfx(name);
      }
    }
  }
}
