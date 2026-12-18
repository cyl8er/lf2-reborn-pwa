import { FIGHTERS, getFighterById } from './data/fighters.js';
import { STAGES } from './data/stages.js';
import { t } from './data/i18n.js';
import { SettingsManager } from './engine/settings.js';
import { LOGIC_DT } from './engine/physics.js';
import { GameEngine } from './engine/gameEngine.js';
import { CanvasRenderer } from './render/canvasRenderer.js';
import { SoundEngine } from './audio/soundEngine.js';
import { InputManager } from './input/inputManager.js';
import { TouchController } from './input/touchController.js';
import { DuoLayoutManager } from './pwa/duoLayout.js';
import { PwaManager } from './pwa/pwaManager.js';
import { UiManager } from './ui/uiManager.js';

class Lf2RebornApp {
  constructor() {
    this.settings = new SettingsManager();
    this.sound = new SoundEngine(this.settings);

    this.inBattle = false;
    this.lastBattleConfig = null;
    this.championship = null;

    this.engine = new GameEngine(this.settings, {
      onSfx: (name) => this.sound.play(name),
      onHaptic: (style) => this.input?.vibrate(style),
      onBanner: (info) => this.handleEngineBanner(info),
      onMatchEnd: (result) => this.handleMatchEnd(result),
    });

    const canvas = document.getElementById('game-canvas');
    this.renderer = new CanvasRenderer(canvas, this.settings);

    this.input = new InputManager(this.settings, {
      onPauseToggle: () => {
        if (this.inBattle && !this.engine.matchOver) this.togglePause();
      },
      onSecretUnlock: () => this.unlockBossesSecret(),
      onGamepadChange: (connected, name) => this.ui.updateGamepadStatus(connected, name),
    });

    this.touch = new TouchController(
      document.getElementById('touch-layer'),
      this.input,
      this.settings,
      () => this.unlockAudio()
    );

    this.ui = new UiManager(this.settings, {
      onClickSfx: () => {
        this.unlockAudio();
        this.sound.play('uiClick');
      },
      onStartBattle: (cfg) => this.launchBattle(cfg),
      onRestartBattle: () => {
        if (this.lastBattleConfig) this.launchBattle(this.lastBattleConfig);
      },
      onTogglePause: () => this.togglePause(),
      onQuitToTitle: () => this.returnToTitle(),
      onInstallClick: () => this.handleInstallClick(),
      onResultPrimary: () => this.handleResultPrimary(),
      onTrainingAction: (act) => this.handleTrainingAction(act),
      onSecretUnlocked: () => this.ui.showBanner('BOSSES UNLOCKED!', 1800),
    });

    this.duoLayout = new DuoLayoutManager(this.settings, (_layout, badge) => {
      this.ui.updatePostureBadge(badge);
      requestAnimationFrame(() => this.renderer.resize());
    });
    this.ui.updatePostureBadge(this.duoLayout.deviceBadge);

    this.pwa = new PwaManager((status) => this.ui.updateInstallButton(status));
    this.ui.updateInstallButton(this.pwa.getInstallStatus());

    // ResizeObserver keeps Canvas crisp across iPhone Duo fold/unfold transitions!
    const arenaEl = document.getElementById('arena-container');
    if (window.ResizeObserver && arenaEl) {
      new ResizeObserver(() => this.renderer.resize()).observe(arenaEl);
    }
    window.addEventListener('resize', () => this.renderer.resize());

    // Unlock audio smoothly on first user gesture
    const onceUnlock = () => {
      this.unlockAudio();
      window.removeEventListener('pointerdown', onceUnlock);
      window.removeEventListener('keydown', onceUnlock);
    };
    window.addEventListener('pointerdown', onceUnlock, { passive: true });
    window.addEventListener('keydown', onceUnlock, { passive: true });

    // Start live attract-mode demo fight behind the Title Menu!
    this.startTitleBackdropDemo();

    // Fixed-timestep 30Hz logic + Native 60/120Hz ProMotion Render Loop
    this.lastTs = performance.now();
    this.accumulator = 0;
    this.fpsFrames = 0;
    this.fpsLastCheck = performance.now();
    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);
  }

  unlockAudio() {
    this.sound.unlock();
    this.sound.startBgm();
  }

  startTitleBackdropDemo() {
    this.inBattle = false;
    this.pwa.releaseWakeLock();
    this.engine.startMatch({
      mode: 'demo',
      stageId: 'hkc',
      roster: [
        { fighterId: 'davis', team: 1, control: 'ai', label: 'CPU' },
        { fighterId: 'freeze', team: 1, control: 'ai', label: 'CPU' },
        { fighterId: 'firen', team: 2, control: 'ai', label: 'CPU' },
        { fighterId: 'dennis', team: 2, control: 'ai', label: 'CPU' },
      ],
    });
  }

  launchBattle(cfg) {
    this.unlockAudio();
    this.lastBattleConfig = { ...cfg };
    this.inBattle = true;
    this.pwa.requestWakeLock();

    const unlocked = this.settings.get('unlockBosses');
    const pool = FIGHTERS.filter((f) => !f.hidden || unlocked).map((f) => f.id);
    const pickOther = (exclude) => {
      const choices = pool.filter((id) => !exclude.includes(id));
      return choices[Math.floor(Math.random() * choices.length)] || 'firen';
    };

    if (cfg.mode === 'championship') {
      if (!cfg.continueTournament) {
        this.initChampionship(cfg.fighterId || 'davis', cfg.stageId || 'hkc', pool);
      }
      const oppId = this.championship.opponents[this.championship.round];
      this.engine.startMatch({
        mode: 'championship',
        stageId: STAGES[this.championship.round % STAGES.length].id,
        roster: [
          { fighterId: this.championship.playerId, team: 1, control: 'p1', label: 'P1' },
          { fighterId: oppId, team: 2, control: 'ai', label: 'RIVAL' },
        ],
      });
      this.ui.enterBattleView('championship');
      const lang = this.settings.get('language');
      const roundKey = this.championship.round === 0 ? 'quarterfinals' : this.championship.round === 1 ? 'semifinals' : 'finals';
      this.ui.showBanner(t(lang, roundKey), 1800);
      return;
    }

    if (cfg.mode === 'stage') {
      this.engine.startMatch({
        mode: 'stage',
        stageId: cfg.stageId || 'hkc',
        p1Id: cfg.fighterId || 'davis',
      });
      this.ui.enterBattleView('stage');
      return;
    }

    if (cfg.mode === 'training') {
      const p1 = cfg.fighterId || 'davis';
      this.engine.startMatch({
        mode: 'training',
        stageId: cfg.stageId || 'hkc',
        p1Id: p1,
        cpuId: pickOther([p1]),
      });
      this.ui.enterBattleView('training');
      this.ui.showBanner('TRAINING DOJO', 1400);
      return;
    }

    if (cfg.mode === 'demo') {
      const f1 = pool[Math.floor(Math.random() * pool.length)];
      const f2 = pickOther([f1]);
      const f3 = pickOther([f1, f2]);
      const f4 = pickOther([f1, f2, f3]);
      this.engine.startMatch({
        mode: 'demo',
        stageId: cfg.stageId || 'hkc',
        roster: [
          { fighterId: f1, team: 1, control: 'ai', label: 'CPU 1' },
          { fighterId: f2, team: 1, control: 'ai', label: 'CPU 2' },
          { fighterId: f3, team: 2, control: 'ai', label: 'CPU 3' },
          { fighterId: f4, team: 2, control: 'ai', label: 'CPU 4' },
        ],
      });
      this.ui.enterBattleView('demo');
      this.ui.showBanner('DEMO BATTLE', 1400);
      return;
    }

    // VS Mode (1v1, 2v2, 3v3, 1v3, 4P FFA)
    const p1 = cfg.fighterId || 'davis';
    const format = cfg.format || '1v1';
    const used = [p1];
    const roster = [{ fighterId: p1, team: 1, control: 'p1', label: 'P1' }];

    const addFighter = (team, label) => {
      const fid = pickOther(used);
      used.push(fid);
      roster.push({ fighterId: fid, team, control: 'ai', label });
    };

    if (format === '1v1') {
      addFighter(2, 'CPU 1');
    } else if (format === '2v2') {
      addFighter(1, 'ALLY');
      addFighter(2, 'CPU 1');
      addFighter(2, 'CPU 2');
    } else if (format === '3v3') {
      addFighter(1, 'ALLY 1');
      addFighter(1, 'ALLY 2');
      addFighter(2, 'CPU 1');
      addFighter(2, 'CPU 2');
      addFighter(2, 'CPU 3');
    } else if (format === '1v3') {
      addFighter(2, 'CPU 1');
      addFighter(2, 'CPU 2');
      addFighter(2, 'CPU 3');
    } else if (format === 'ffa') {
      addFighter(2, 'CPU 1');
      addFighter(3, 'CPU 2');
      addFighter(4, 'CPU 3');
    }

    this.engine.startMatch({
      mode: 'vs',
      stageId: cfg.stageId || 'hkc',
      roster,
    });
    this.ui.enterBattleView('vs');
    this.ui.showBanner('FIGHT!', 1200);
  }

  initChampionship(playerId, stageId, pool) {
    const shuffled = pool.filter((id) => id !== playerId).sort(() => Math.random() - 0.5);
    this.championship = {
      playerId,
      stageId,
      round: 0,
      opponents: [shuffled[0] || 'dennis', shuffled[1] || 'firen', shuffled[2] || 'louis'],
      history: [],
    };
  }

  handleEngineBanner(info) {
    if (!this.inBattle) return;
    if (info.type === 'wave') {
      const tag = info.isBoss ? `BOSS WAVE ${info.waveNum}/${info.totalWaves}` : `WAVE ${info.waveNum} / ${info.totalWaves}`;
      this.ui.showBanner(tag, 1700);
    }
  }

  handleMatchEnd(result) {
    // Title screen backdrop demo automatically loops cleanly!
    if (!this.inBattle) {
      setTimeout(() => {
        if (!this.inBattle) this.startTitleBackdropDemo();
      }, 2200);
      return;
    }

    const lang = this.settings.get('language');
    const won = result.winnerTeam === 1;

    this.ui.showBanner(t(lang, 'ko'), 1200);

    setTimeout(() => {
      if (!this.inBattle) return;

      if (result.mode === 'championship' && this.championship) {
        const opp = getFighterById(this.championship.opponents[this.championship.round]);
        this.championship.history.push({ round: this.championship.round, oppName: opp.name, won });

        const bracketHtml = this.championship.opponents
          .map((oid, idx) => {
            const f = getFighterById(oid);
            const rec = this.championship.history[idx];
            const status = rec ? (rec.won ? 'WIN' : 'LOSS') : idx === this.championship.round ? 'NOW' : 'NEXT';
            return `<div class="bracket-slot ${rec?.won ? 'winner' : ''}"><span>R${idx + 1}: vs ${f.name}</span><span>${status}</span></div>`;
          })
          .join('');

        if (won && this.championship.round < 2) {
          this.championship.round++;
          this.ui.showResult({
            subtitle: `${t(lang, 'championship')} · ${result.timeSeconds}s`,
            title: t(lang, 'victory'),
            details: `Next opponent: ${getFighterById(this.championship.opponents[this.championship.round]).name}`,
            primaryLabel: t(lang, 'nextRound'),
            bracketHtml,
          });
          return;
        }

        if (won && this.championship.round >= 2) {
          this.ui.showResult({
            subtitle: `${t(lang, 'championship')} · ${result.timeSeconds}s`,
            title: t(lang, 'champion'),
            details: 'You conquered all tournament challengers!',
            primaryLabel: t(lang, 'playAgain'),
            bracketHtml,
          });
          this.championship = null;
          return;
        }

        this.ui.showResult({
          subtitle: `${t(lang, 'championship')} · ${result.timeSeconds}s`,
          title: t(lang, 'defeat'),
          details: `Eliminated by ${opp.name}`,
          primaryLabel: t(lang, 'playAgain'),
          bracketHtml,
        });
        this.championship = null;
        return;
      }

      const title =
        result.mode === 'stage' && won
          ? t(lang, 'stageClear')
          : result.mode === 'demo'
            ? `TEAM ${result.winnerTeam} WINS`
            : won
              ? t(lang, 'victory')
              : t(lang, 'defeat');

      this.ui.showResult({
        subtitle: `${result.mode.toUpperCase()} · ${result.timeSeconds}s`,
        title,
        details: won ? 'Well fought! Ready for another round?' : 'Regroup and try a new fighter or combo.',
        primaryLabel: t(lang, 'playAgain'),
      });
    }, 1100);
  }

  handleResultPrimary() {
    if (this.championship && this.lastBattleConfig?.mode === 'championship') {
      this.launchBattle({ ...this.lastBattleConfig, continueTournament: true });
    } else if (this.lastBattleConfig) {
      this.launchBattle({ ...this.lastBattleConfig, continueTournament: false });
    }
  }

  handleTrainingAction(action) {
    const p1 = this.engine.fighters.find((f) => f.control === 'p1');
    if (action === 'heal') {
      this.engine.fighters.forEach((f) => {
        f.hp = f.maxHp;
        f.darkHp = f.maxHp;
        f.mp = f.maxMp;
      });
      this.sound.play('heal');
    } else if (action === 'item') {
      const ids = ['bat', 'knife', 'boomerang', 'rock', 'ice_sword', 'milk', 'beer'];
      const pick = ids[Math.floor(Math.random() * ids.length)];
      this.engine.spawnItem(pick, (p1?.x || 480) + 75, p1?.z || 350);
      this.sound.play('pickup');
    } else if (action === 'dummy') {
      this.engine.trainingDummyActive = !this.engine.trainingDummyActive;
      return this.engine.trainingDummyActive;
    }
  }

  togglePause() {
    if (!this.inBattle) return;
    this.engine.paused = !this.engine.paused;
    if (this.engine.paused) {
      const p1 = this.engine.fighters.find((f) => f.control === 'p1') || this.engine.fighters[0];
      this.ui.showPause(p1);
    } else {
      this.ui.hidePause();
    }
  }

  returnToTitle() {
    this.inBattle = false;
    this.championship = null;
    this.ui.showTitle();
    this.startTitleBackdropDemo();
  }

  unlockBossesSecret() {
    if (this.settings.get('unlockBosses')) return;
    this.settings.set('unlockBosses', true);
    this.sound.play('victory');
    this.ui.showBanner('LF2.NET — BOSSES UNLOCKED!', 2200);
  }

  async handleInstallClick() {
    const res = await this.pwa.triggerInstall();
    if (res === 'ios-guide' || res === 'manual') {
      this.ui.openIosInstallGuide();
    }
  }

  loop(now) {
    const dt = Math.min(0.1, (now - this.lastTs) / 1000);
    this.lastTs = now;

    if (!this.engine.paused) {
      this.accumulator += dt;
      while (this.accumulator >= LOGIC_DT) {
        const p1 = this.inBattle ? this.input.pollP1() : this.engine.emptyInput();
        const p2 = this.inBattle ? this.input.pollP2() : this.engine.emptyInput();
        this.engine.step(p1, p2);
        this.accumulator -= LOGIC_DT;
      }
    }

    const alpha = Math.max(0, Math.min(1, this.accumulator / LOGIC_DT));
    this.renderer.render(this.engine, alpha);

    if (this.inBattle) {
      this.ui.syncBattleHud(this.engine);
      const p1Fighter = this.engine.fighters.find((f) => f.control === 'p1');
      if (p1Fighter) {
        this.touch.renderQuickSkills(p1Fighter, this.settings.get('language'));
      }
    }

    // FPS Counter
    this.fpsFrames++;
    if (now - this.fpsLastCheck >= 500) {
      const fps = Math.round((this.fpsFrames * 1000) / (now - this.fpsLastCheck));
      this.fpsFrames = 0;
      this.fpsLastCheck = now;
      if (this.settings.get('showFps')) {
        this.ui.el.fpsBadge.textContent = `${fps} FPS · 30Hz Logic`;
      }
    }

    requestAnimationFrame(this.loop);
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.__lf2App = new Lf2RebornApp();
});
