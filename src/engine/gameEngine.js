import { getFighterById } from '../data/fighters.js';
import { getStageById } from '../data/stages.js';
import { ITEMS, RANDOM_ITEM_POOL } from '../data/items.js';
import { LOGIC_HZ, GRAVITY, Z_HIT_DEPTH, ARENA_VIEW_W, clamp, boxesOverlap3D, distXZ } from './physics.js';
import { computeAiInput } from './ai.js';
import { preloadImages } from '../render/assetLoader.js';

let NEXT_UID = 1;

export class GameEngine {
  constructor(settings, callbacks = {}) {
    this.settings = settings;
    this.onSfx = callbacks.onSfx || (() => {});
    this.onHaptic = callbacks.onHaptic || (() => {});
    this.onMatchEnd = callbacks.onMatchEnd || (() => {});
    this.onBanner = callbacks.onBanner || (() => {});

    this.mode = 'vs';
    this.stage = getStageById('hkc');
    this.fighters = [];
    this.projectiles = [];
    this.items = [];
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
    const urls = [];
    if (stage.shadow) urls.push(stage.shadow);
    for (const l of stage.layers || []) {
      if (!l.rectColor && l.src) urls.push(l.src);
    }
    for (const fid of new Set(fighterIds)) {
      const def = getFighterById(fid);
      if (def.head) urls.push(def.head);
      for (const s of def.spriteData?.sheets || []) {
        urls.push(s.src);
      }
    }
    preloadImages(urls);
  }

  startMatch(config) {
    this.mode = config.mode || 'vs';
    this.stage = getStageById(config.stageId || 'hkc');
    this.fighters = [];
    this.projectiles = [];
    this.items = [];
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
      mp: opts.mp ?? Math.round(def.maxMp * 0.65),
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
      specialArmTimer: 0, // Sequential one-thumb D -> Dir -> A/J window!

      guardHp: 100,
      invulnTimer: 0,
      frozenTimer: 0,
      burnTimer: 0,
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
    this.updateItems();
    this.updateParticlesAndEffects();

    if (this.mode === 'training') {
      for (const f of this.fighters) {
        if (f.state !== 'hurt' && f.state !== 'fall') {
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

    // Timers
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
      if (f.hp < f.darkHp && f.state !== 'hurt' && f.state !== 'burning') {
        f.hp = Math.min(f.darkHp, f.hp + 0.16);
      }
      const hpRatio = f.hp / f.maxHp;
      const mpRegen = 0.72 + (1 - hpRatio) * 0.95;
      f.mp = Math.min(f.maxMp, f.mp + mpRegen);
    }

    // Edge-triggered inputs
    const prev = f.prevInput;
    const attackPressed = inp.attack && !prev.attack;
    const jumpPressed = inp.jump && !prev.jump;
    const defendPressed = inp.defend && !prev.defend;
    const leftPressed = inp.left && !prev.left;
    const rightPressed = inp.right && !prev.right;

    // Double-tap Left/Right to Run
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

    // One-thumb-friendly sequential D-arm window (tap D, then direction + A or J within 0.6s!)
    if (defendPressed) {
      f.specialArmTimer = 18;
    }

    // Special move resolution:
    // 1) Direct quickSkill (from Radial Flick SP Wheel, Quick-Skill Ribbon, Keyboard 1-4, or Gamepad L2/R2)
    // 2) Classic D + Dir + A/J (works BOTH holding D simultaneously AND sequentially tapping D then Dir+A/J!)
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

    // Frozen status
    if (f.state === 'frozen') {
      f.frozenTimer--;
      f.vx *= 0.85;
      f.vz = 0;
      if (f.frozenTimer <= 0) {
        this.setState(f, 'idle');
        this.spawnBurst(f.x, f.y + 34, f.z, '#bae6fd', 10);
      }
      this.applyFighterPhysics(f);
      return;
    }

    if (f.burnTimer > 0) {
      f.burnTimer--;
      if (this.tickCount % 3 === 0) {
        this.spawnParticle(f.x + (Math.random() - 0.5) * 20, f.y + 28 + Math.random() * 20, f.z, '#f97316', 5, 14, 0, 1.8);
      }
    }

    if (f.state === 'dead') {
      f.vx *= 0.82;
      f.vz = 0;
      this.applyFighterPhysics(f);
      return;
    }

    // Crouch landing recovery (authentic LF2 frame 215 — 3 ticks grounded feel!)
    if (f.state === 'crouch') {
      f.stateTimer--;
      f.vx *= 0.45;
      f.vz = 0;
      if (f.stateTimer <= 0) {
        this.setState(f, 'idle');
      }
      this.applyFighterPhysics(f);
      return;
    }

    if (f.state === 'hurt') {
      f.stateTimer--;
      f.vx *= 0.82;
      f.vz *= 0.8;
      if (f.stateTimer <= 0) {
        this.setState(f, f.y > 0 ? 'jump' : 'idle');
      }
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
      this.startSpecial(f, triggeredSpecial);
      this.applyFighterPhysics(f);
      return;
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

    // 3. Defend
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
        // Authentic LF2 Dash Jump: fast horizontal leap, lower vertical height!
        f.isDashJump = true;
        f.vy = f.def.dashHeight || 11.2;
        f.vx = f.facing * (f.def.dashDist || 11.5);
        f.vz = moveZ * (f.def.dashDistZ || 3.0);
        this.onSfx('whoosh');
        this.spawnDust(f.x, f.z, 6);
      } else {
        // Authentic LF2 Standing / Walking Jump: crisp grounded arc (~0.6s)!
        f.isDashJump = false;
        const heavyMod = f.heldItem?.heavy ? 0.72 : 1.0;
        f.vy = (f.def.jumpPower || 16.5) * heavyMod;
        f.vx = moveX !== 0 ? moveX * (f.def.jumpDist || 6.8) * heavyMod : 0;
        f.vz = moveZ * (f.def.jumpDistZ || 2.6) * heavyMod;
        this.onSfx('jump');
        this.spawnDust(f.x, f.z, 4);
      }
      this.setState(f, 'jump');
      this.applyFighterPhysics(f);
      return;
    }

    // 5. Attack / Pick Up / Drink / Throw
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

      // Airborne Attack (Jump Attack or Dash Jump Attack!)
      if (f.y > 0) {
        this.setState(f, f.isDashJump ? 'dashAttack' : 'jumpAttack', 11);
        f.attackHitIds.clear();
        this.onSfx('swing');
        this.applyFighterPhysics(f);
        return;
      }

      // Ground Run Attack
      if (f.state === 'run') {
        this.setState(f, 'dashAttack', 13);
        f.vx = f.facing * (f.def.runSpeed * 1.08);
        f.attackHitIds.clear();
        this.onSfx('swing');
        this.applyFighterPhysics(f);
        return;
      }

      // Standard 3-hit LF2 melee combo chain
      f.comboStep = (f.comboStep % 3) + 1;
      f.comboResetTimer = 22;
      this.setState(f, 'attack', f.comboStep === 3 ? 13 : 10);
      f.vx = f.facing * (f.comboStep === 3 ? 4.2 : 2.1);
      f.attackHitIds.clear();
      this.onSfx('swing');
      this.applyFighterPhysics(f);
      return;
    }

    // 6. Airborne ballistic lock (authentic LF2: NO flying or steering mid-air!)
    if (f.y > 0) {
      this.setState(f, 'jump');
      this.applyFighterPhysics(f);
      return;
    }

    // 7. Ground Movement (Walk / Run / Idle)
    if (moveX !== 0) f.facing = moveX;

    const isRunning =
      moveX !== 0 &&
      (inp.run || doubleTapRun || (f.state === 'run' && moveX === f.facing));

    if (isRunning) {
      this.setState(f, 'run');
      const speedMod = f.heldItem?.heavy ? 0.65 : 1.0;
      f.vx = moveX * f.def.runSpeed * speedMod;
      f.vz = moveZ * (f.def.runSpeedZ || 2.4) * speedMod;
      if (this.tickCount % 7 === 0) {
        this.spawnDust(f.x - f.facing * 12, f.z, 2);
        if (f.control === 'p1') this.onSfx(Math.floor(this.tickCount / 7) % 2 === 0 ? 'step1' : 'step2');
      }
    } else if (moveX !== 0 || moveZ !== 0) {
      this.setState(f, 'walk');
      const speedMod = f.heldItem?.heavy ? 0.68 : 1.0;
      f.vx = moveX * f.def.walkSpeed * speedMod;
      f.vz = moveZ * (f.def.walkSpeedZ || 2.8) * speedMod;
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
            this.setState(f, 'crouch', 3); // Snappy grounded landing frame!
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
    f.activeSpecial = sp;
    f.specialPhase = 0;
    f.attackHitIds.clear();
    f.isDashJump = false;

    let dur = 16;
    switch (sp.type) {
      case 'projectile':
      case 'multiProjectile':
      case 'chase':
        dur = 16;
        f.vx *= 0.3;
        f.vz = 0;
        break;
      case 'dashStrike':
      case 'blazeRun':
        dur = sp.type === 'blazeRun' ? 28 : 18;
        f.vx = f.facing * (sp.dashSpeed || 13.5);
        f.vz = 0;
        break;
      case 'uppercut':
        dur = 18;
        f.vx = f.facing * 4.5;
        f.vy = 16.5;
        break;
      case 'barrage':
      case 'spinMove':
        dur = 26;
        f.vx = sp.type === 'spinMove' ? f.facing * (sp.dashSpeed || 8) : f.facing * 1.5;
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
        f.shieldTimer = 90;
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
        f.invisTimer = sp.duration || 150;
        this.spawnBurst(f.x, f.y + 34, f.z, '#cbd5e1', 14);
        this.onSfx('whoosh');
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
      sp.id === 'sonata_death' ? 'flute'
        : sp.id === 'laser_eye' ? 'laser'
          : sp.type === 'shield' ? 'shield'
            : sp.type === 'summonWeapon' ? 'iceSword'
              : sp.type === 'clone' ? 'clone'
                : sp.type === 'invis' ? 'vanish'
                  : sp.type === 'dashStrike' ? 'dashSpecial'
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
    } else if (sp.type === 'dashStrike') {
      f.vx = f.facing * (sp.dashSpeed || 13.5);
      if (this.tickCount % 2 === 0) {
        this.spawnParticle(f.x - f.facing * 18, f.y + 28, f.z, sp.color, 7, 10, -f.facing * 2, 0.5);
      }
      this.performSpecialHitbox(f, sp, 72, 66);
    } else if (sp.type === 'blazeRun') {
      f.vx = f.facing * (sp.dashSpeed || 13);
      if (this.tickCount % 3 === 0) {
        this.spawnParticle(f.x, 8, f.z, '#f97316', 11, 28, 0, 1.5);
        this.spawnParticle(f.x, 12, f.z, '#fde047', 6, 20, 0, 2.2);
      }
      this.performSpecialHitbox(f, sp, 66, 62, true);
    } else if (sp.type === 'uppercut') {
      if (this.tickCount % 2 === 0) {
        this.spawnParticle(f.x + f.facing * 12, f.y + 36, f.z, sp.color, 8, 12, 0, 2.5);
      }
      this.performSpecialHitbox(f, sp, 68, 76);
    } else if (sp.type === 'barrage' || sp.type === 'spinMove') {
      if (sp.type === 'spinMove') f.vx = f.facing * (sp.dashSpeed || 7.5);
      if (f.specialPhase % 5 === 0) {
        f.attackHitIds.clear();
        this.onSfx('swing');
        this.performSpecialHitbox(f, sp, 78, 62);
        this.spawnParticle(f.x + f.facing * 26, f.y + 32, f.z, sp.color, 9, 8, f.facing * 3, 0);
      }
    } else if (sp.type === 'beam') {
      if (f.specialPhase === 7) {
        this.beams.push({
          x: f.x + f.facing * 24,
          y: f.y + 34,
          z: f.z,
          facing: f.facing,
          range: sp.range || 240,
          color: sp.color,
          secondaryColor: sp.secondaryColor,
          life: 16,
          maxLife: 16,
        });
        this.triggerShake(9, 7);
        this.onSfx('explosion');
      }
      if (f.specialPhase >= 7 && f.specialPhase <= 18 && f.specialPhase % 4 === 0) {
        f.attackHitIds.clear();
        this.performBeamHitCheck(f, sp);
      }
    } else if (sp.type === 'aoe' && f.specialPhase === 8) {
      const r = sp.radius || 150;
      this.aoeRings.push({
        x: f.x, y: f.y + 24, z: f.z, radius: 10, maxRadius: r,
        color: sp.color, secondaryColor: sp.secondaryColor, life: 18, maxLife: 18,
      });
      this.spawnBurst(f.x, f.y + 28, f.z, sp.color, 26);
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
        const dropX = clamp(f.x + f.facing * (70 + i * 72), 60, this.stage.width - 60);
        const dropZ = clamp(f.z + ((i % 3) - 1) * 38, this.stage.zMin + 10, this.stage.zMax - 10);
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
          element: i % 2 === 0 ? 'fire' : 'ice',
          color: i % 2 === 0 ? '#f97316' : '#38bdf8',
          secondaryColor: '#ffffff',
          chase: false,
          meteor: true,
          life: 60,
        });
      }
      this.triggerShake(8, 6);
    } else if (sp.type === 'shield' && f.specialPhase === 6) {
      this.aoeRings.push({
        x: f.x, y: f.y + 32, z: f.z, radius: 16, maxRadius: sp.radius || 78,
        color: sp.color, secondaryColor: '#ffffff', life: 14, maxLife: 14,
      });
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
      for (const ally of this.fighters) {
        if (ally.team === f.team && ally.state !== 'dead' && distXZ(f, ally) < 150) {
          ally.darkHp = Math.min(ally.maxHp, ally.darkHp + amt * 0.7);
          ally.hp = Math.min(ally.darkHp, ally.hp + amt);
          this.spawnBurst(ally.x, ally.y + 34, ally.z, '#4ade80', 14);
          this.spawnFloatingText(ally.x, ally.y + 66, ally.z, `+${amt} HP`, '#4ade80');
        }
      }
      this.onSfx('heal');
    } else if (sp.type === 'teleport' && f.specialPhase === 5) {
      this.spawnBurst(f.x, f.y + 32, f.z, sp.color, 12);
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
      this.spawnBurst(f.x, f.y + 32, f.z, sp.color, 12);
      this.onSfx('whoosh');
    } else if (sp.type === 'summonWeapon' && f.specialPhase === 8) {
      const weaponDef = ITEMS[sp.weaponId || 'ice_sword'];
      f.heldItem = { ...weaponDef, uses: weaponDef.uses };
      this.spawnBurst(f.x + f.facing * 20, f.y + 34, f.z, '#bae6fd', 14);
      this.onSfx('heal');
    } else if (sp.type === 'clone' && f.specialPhase === 9) {
      const existingClones = this.fighters.filter((c) => c.isClone && c.team === f.team).length;
      if (existingClones < 2) {
        const clone = this.spawnFighter(f.id, {
          team: f.team,
          control: 'ai',
          x: clamp(f.x + f.facing * 48, 50, this.stage.width - 50),
          z: clamp(f.z + 18, this.stage.zMin + 10, this.stage.zMax - 10),
          facing: f.facing,
          hp: Math.round(f.maxHp * 0.4),
          mp: 120,
          isClone: true,
          label: 'CLONE',
        });
        this.spawnBurst(clone.x, 34, clone.z, '#ef4444', 14);
      }
    }

    if (f.stateTimer <= 0) {
      f.activeSpecial = null;
      this.setState(f, f.y > 0 ? 'jump' : 'idle');
    }
  }

  spawnProjectile(f, sp, angleOffset = 0, chase = false) {
    const speed = sp.speed || 12;
    const vx = Math.cos(angleOffset) * speed * f.facing;
    const vz = Math.sin(angleOffset) * speed * 0.55;
    this.projectiles.push({
      uid: NEXT_UID++,
      ownerId: f.uid,
      team: f.team,
      x: f.x + f.facing * 30,
      y: f.y + 34,
      z: f.z,
      prevX: f.x + f.facing * 30,
      prevY: f.y + 34,
      prevZ: f.z,
      vx,
      vy: 0,
      vz,
      radius: sp.radius || 18,
      damage: sp.damage || 55,
      knockbackX: sp.knockbackX || 8,
      knockbackY: sp.knockbackY || 6,
      element: sp.element || 'energy',
      color: sp.color || '#38bdf8',
      secondaryColor: sp.secondaryColor || '#ffffff',
      chase,
      life: chase ? 135 : 85,
    });
    this.onSfx('fire');
  }

  performMeleeHitCheck(f) {
    const weapon = f.heldItem && f.heldItem.kind === 'weapon' ? f.heldItem : null;
    const reach = weapon ? (weapon.range || 70) : (f.state === 'dashAttack' ? 68 : 58);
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
          knockbackX: f.facing * (weapon ? weapon.knockbackX : isHeavy ? 10.5 : 3.2),
          knockbackY: weapon ? weapon.knockbackY * 1.25 : isHeavy ? 11.2 : 0,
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
    if (target.shieldTimer > 0) {
      this.spawnBurst(target.x, target.y + 34, target.z, '#2dd4bf', 8);
      this.onSfx('block');
      return;
    }

    if (target.state === 'defend' && hitFromFront && target.guardHp > 0) {
      const chip = Math.max(4, Math.round(hit.damage * 0.16));
      target.hp = Math.max(1, target.hp - chip);
      target.guardHp -= hit.heavy ? 36 : 18;
      target.vx = Math.sign(hit.knockbackX || 1) * 3.5;
      this.spawnBurst(target.x + target.facing * 18, target.y + 34, target.z, '#94a3b8', 7);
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
      this.spawnBurst(target.x, target.y + 34, target.z, '#7dd3fc', 16);
      this.spawnFloatingText(target.x, target.y + 70, target.z, 'FROZEN!', '#38bdf8');
      this.onSfx('iceHit');
    } else if (hit.element === 'fire') {
      target.burnTimer = 45;
      this.spawnBurst(target.x, target.y + 34, target.z, '#f97316', 16);
      this.onSfx('fireHit');
    } else if (hit.element === 'arrow' || hit.element === 'shuriken' || attacker?.def?.id === 'deep' || attacker?.heldItem?.id === 'knife') {
      this.spawnBurst(target.x, target.y + 34, target.z, '#e2e8f0', hit.heavy ? 12 : 7);
      this.onSfx('bladeHit');
    } else {
      this.spawnBurst(target.x, target.y + 34, target.z, hit.heavy ? '#f59e0b' : '#fef08a', hit.heavy ? 12 : 7);
      this.onSfx(hit.heavy ? 'heavyHit' : 'hit');
    }

    this.spawnFloatingText(target.x, target.y + 56, target.z, `-${dmg}`, hit.heavy ? '#f87171' : '#fef08a');

    if (hit.heavy && target.heldItem && target.heldItem.heavy) {
      this.spawnItem(target.heldItem.id, target.x, target.z);
      target.heldItem = null;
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

  updateProjectiles() {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life--;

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
          const speed = Math.hypot(p.vx, p.vz) || 7.5;
          p.vx = p.vx * 0.88 + (dx / len) * speed * 0.14;
          p.vz = p.vz * 0.88 + (dz / len) * speed * 0.14;
          p.vy = p.vy * 0.88 + (dy / len) * speed * 0.12;
        }
      }

      p.x += p.vx;
      p.y += p.vy;
      p.z = clamp(p.z + p.vz, this.stage.zMin, this.stage.zMax);

      if (this.tickCount % 2 === 0) {
        this.spawnParticle(p.x, p.y, p.z, p.color, p.radius * 0.35, 10, -p.vx * 0.15, (Math.random() - 0.5) * 1.2);
      }

      if (p.meteor && p.y <= 10) {
        this.spawnBurst(p.x, 14, p.z, p.color, 16);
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

      let collided = false;
      for (let j = i - 1; j >= 0; j--) {
        const q = this.projectiles[j];
        if (q.team === p.team) continue;
        if (Math.abs(p.x - q.x) < p.radius + q.radius && Math.abs(p.z - q.z) < 26 && Math.abs(p.y - q.y) < p.radius + q.radius) {
          this.spawnBurst((p.x + q.x) * 0.5, (p.y + q.y) * 0.5, p.z, '#fef08a', 14);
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
        if (boxesOverlap3D(pBox, this.getHurtBox(f), Z_HIT_DEPTH)) {
          this.applyHit(owner, f, {
            damage: p.damage,
            knockbackX: Math.sign(p.vx || 1) * p.knockbackX,
            knockbackY: p.knockbackY,
            element: p.element,
            heavy: p.radius >= 20,
          });
          hitSomeone = true;
          break;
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
      vx: f.facing * (def.heavy ? 11 : 15),
      vy: def.heavy ? 6.5 : 3.5,
      vz: 0,
      uses: def.uses,
      ownerId: f.uid,
      thrownByTeam: f.team,
      returning: false,
      life: 1600,
    });
    this.onSfx('swing');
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
      this.spawnParticle(x + (Math.random() - 0.5) * 18, 4, z, 'rgba(226,232,240,0.65)', 5 + Math.random() * 4, 12, (Math.random() - 0.5) * 2.2, 0.8 + Math.random());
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
}
