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
import { OnlineManager, normalizeRoomCode, packInput, unpackInput } from './net/onlineManager.js';

class Lf2RebornApp {
  constructor() {
    this.settings = new SettingsManager();
    this.sound = new SoundEngine(this.settings);

    this.inBattle = false;
    this.lastBattleConfig = null;
    this.championship = null;

    // Online P2P Multiplayer State
    this.onlineBattleActive = false;
    this.onlineResultHandled = false;
    this.onlineLobby = {
      role: null, // 'host' | 'guest' | null
      netState: 'idle', // 'idle' | 'hosting' | 'joining' | 'connected' | 'error'
      statusDetail: '',
      roomCode: '',
      pingMs: null,
      hostFighterId: 'davis',
      guestFighterId: 'firen',
      stageId: 'hkc',
      format: '1v1', // '1v1' | 'coop' | '2v2'
      guestReady: false,
    };
    this.remoteInputMask = 0;
    this.pendingGuestEdgeBits = 0;
    this.pendingGuestQuickSkill = -1;
    this.lastConsumedGuestQSeq = 0;
    this.lastConsumedGuestESeq = 0;
    this.guestQuickSeq = 0;
    this.guestEdgeSeq = 0;
    this.guestLastSentMask = -1;
    this.guestInputTick = 0;
    this.guestLastSnapTs = performance.now();
    this.lastAppliedNetTick = -1;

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

    this.online = new OnlineManager({
      onStatus: (state, detail) => this.handleOnlineStatus(state, detail),
      onConnected: (role, roomCode) => this.handleOnlineConnected(role, roomCode),
      onPing: (ms) => this.handleOnlinePing(ms),
      onMessage: (msg) => this.handleOnlineMessage(msg),
      onDisconnected: () => this.handleOnlineDisconnected(false),
    });

    this.ui = new UiManager(this.settings, {
      onClickSfx: () => {
        this.unlockAudio();
        this.sound.play('uiClick');
      },
      onStartBattle: (cfg) => this.launchBattle(cfg),
      onRestartBattle: () => this.handleRestartBattle(),
      onTogglePause: () => this.togglePause(),
      onQuitToTitle: () => this.returnToTitle(),
      onInstallClick: () => this.handleInstallClick(),
      onResultPrimary: () => this.handleResultPrimary(),
      onResultReturnOnlineLobby: () => this.requestReturnToOnlineLobby(),
      onTrainingAction: (act) => this.handleTrainingAction(act),
      onSecretUnlocked: () => this.ui.showBanner('BOSSES UNLOCKED!', 1800),

      // Online Battle Lobby Callbacks
      onOpenOnline: () => this.openOnlineLobby(),
      onOnlineBack: () => this.leaveOnlineToTitle(),
      onOnlineCreate: () => this.createOnlineRoom(),
      onOnlineJoin: (code) => this.joinOnlineRoom(code),
      onOnlineCopyLink: () => this.copyOnlineInviteLink(),
      onOnlineShare: () => this.shareOnlineInviteLink(),
      onOnlineLeave: () => this.leaveOnlineRoomOnly(),
      onOnlinePrimaryAction: () => this.handleOnlinePrimaryAction(),
      onOnlineFormatChange: (fmt) => this.setOnlineFormat(fmt),
      onOnlinePickFighter: (fid) => this.pickOnlineFighter(fid),
      onOnlinePickStage: (sid) => this.pickOnlineStage(sid),
      onOnlineManualOffer: () => this.handleManualOffer(),
      onOnlineManualAccept: (token) => this.handleManualAccept(token),
      onOnlineManualFinish: (token) => this.handleManualFinish(token),
      onOnlineRefreshUi: () => this.refreshOnlineLobbyUi(),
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

    // Auto-join friend's room if opened via ?join=CODE invite link!
    this.checkUrlInviteJoin();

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

  checkUrlInviteJoin() {
    try {
      const params = new URLSearchParams(window.location.search);
      const joinCode = normalizeRoomCode(params.get('join') || '');
      if (joinCode.length >= 4) {
        this.openOnlineLobby();
        if (this.ui.el.onlineCodeInput) {
          this.ui.el.onlineCodeInput.value = joinCode;
        }
        this.joinOnlineRoom(joinCode);
      }
    } catch {
      // ignore malformed URL
    }
  }

  clearUrlJoinParam() {
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.has('join')) {
        url.searchParams.delete('join');
        window.history.replaceState({}, '', url.toString());
      }
    } catch {
      // ignore
    }
  }

  startTitleBackdropDemo() {
    this.inBattle = false;
    this.onlineBattleActive = false;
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

  // =========================================================================
  // ONLINE P2P MULTIPLAYER LOBBY & BATTLE FLOW (100% STATIC WEBRTC)
  // =========================================================================

  openOnlineLobby() {
    this.inBattle = false;
    this.onlineBattleActive = false;
    this.ui.openOnlineLobby(this.onlineLobby);
  }

  refreshOnlineLobbyUi() {
    if (this.ui.el.onlineScreen && !this.ui.el.onlineScreen.hidden) {
      this.ui.renderOnlineLobby(this.onlineLobby);
    }
  }

  createOnlineRoom() {
    this.unlockAudio();
    this.onlineLobby.guestReady = false;
    this.online.hostRoom();
    this.refreshOnlineLobbyUi();
  }

  joinOnlineRoom(rawCode) {
    this.unlockAudio();
    this.onlineLobby.guestReady = false;
    this.online.joinRoom(rawCode);
    this.refreshOnlineLobbyUi();
  }

  leaveOnlineRoomOnly() {
    this.onlineBattleActive = false;
    this.online.disconnect(false);
    this.clearUrlJoinParam();
    this.onlineLobby.role = null;
    this.onlineLobby.netState = 'idle';
    this.onlineLobby.roomCode = '';
    this.onlineLobby.pingMs = null;
    this.onlineLobby.guestReady = false;
    this.onlineLobby.statusDetail = '';
    this.refreshOnlineLobbyUi();
  }

  leaveOnlineToTitle() {
    this.leaveOnlineRoomOnly();
    this.returnToTitle();
  }

  async copyTextSafe(text) {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {
      // fallback below
    }
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      return true;
    } catch {
      return false;
    }
  }

  async copyOnlineInviteLink() {
    const url = this.online.getInviteUrl();
    const ok = await this.copyTextSafe(url);
    const lang = this.settings.get('language');
    if (ok) {
      this.onlineLobby.statusDetail = `${t(lang, 'onlineCopied')} (${this.online.roomCode})`;
      this.refreshOnlineLobbyUi();
    }
  }

  async shareOnlineInviteLink() {
    const url = this.online.getInviteUrl();
    const code = this.online.roomCode;
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'LF2 Reborn — Online Battle',
          text: `Join my LF2 Reborn battle! Room Code: ${code}`,
          url,
        });
        return;
      } catch {
        // user canceled or unsupported, fallback to copy
      }
    }
    await this.copyOnlineInviteLink();
  }

  async handleManualOffer() {
    this.unlockAudio();
    const token = await this.online.createManualOffer();
    if (token && this.ui.el.onlineManualSdp) {
      this.ui.el.onlineManualSdp.value = token;
      await this.copyTextSafe(token);
      this.onlineLobby.statusDetail = 'Direct Offer Code copied! Send to friend, then paste their Answer Code.';
      this.refreshOnlineLobbyUi();
    }
  }

  async handleManualAccept(rawToken) {
    this.unlockAudio();
    const answerToken = await this.online.acceptManualOffer(rawToken);
    if (answerToken && this.ui.el.onlineManualSdp) {
      this.ui.el.onlineManualSdp.value = answerToken;
      await this.copyTextSafe(answerToken);
      this.onlineLobby.statusDetail = 'Direct Answer Code copied! Send it back to Host to connect.';
      this.refreshOnlineLobbyUi();
    }
  }

  async handleManualFinish(rawToken) {
    this.unlockAudio();
    await this.online.applyManualAnswer(rawToken);
  }

  setOnlineFormat(fmt) {
    if (!['1v1', 'coop', '2v2'].includes(fmt)) return;
    if (this.online.role === 'guest' && this.online.isConnected) return;
    this.onlineLobby.format = fmt;
    this.sendHostLobbySync();
    this.refreshOnlineLobbyUi();
  }

  pickOnlineFighter(fid) {
    if (this.online.role === 'guest') {
      this.onlineLobby.guestFighterId = fid;
      this.onlineLobby.guestReady = false;
      this.sendGuestStateSync();
    } else {
      this.onlineLobby.hostFighterId = fid;
      this.sendHostLobbySync();
    }
    this.refreshOnlineLobbyUi();
  }

  pickOnlineStage(sid) {
    if (this.online.role === 'guest' && this.online.isConnected) return;
    this.onlineLobby.stageId = sid;
    this.sendHostLobbySync();
    this.refreshOnlineLobbyUi();
  }

  handleOnlinePrimaryAction() {
    if (!this.online.isConnected) return;
    if (this.online.role === 'host') {
      this.launchOnlineBattle();
    } else {
      this.onlineLobby.guestReady = !this.onlineLobby.guestReady;
      this.sendGuestStateSync();
      this.refreshOnlineLobbyUi();
    }
  }

  sendHostLobbySync() {
    if (this.online.role === 'host' && this.online.isConnected) {
      this.online.sendReliable({
        t: 'lobby',
        hostFighterId: this.onlineLobby.hostFighterId,
        stageId: this.onlineLobby.stageId,
        format: this.onlineLobby.format,
      });
    }
  }

  sendGuestStateSync() {
    if (this.online.role === 'guest' && this.online.isConnected) {
      this.online.sendReliable({
        t: 'guestState',
        fighterId: this.onlineLobby.guestFighterId,
        ready: this.onlineLobby.guestReady,
      });
    }
  }

  handleOnlineStatus(state, detail) {
    this.onlineLobby.role = this.online.role;
    this.onlineLobby.netState = state;
    this.onlineLobby.statusDetail = detail || '';
    this.onlineLobby.roomCode = this.online.roomCode || '';
    if (state !== 'connected') {
      this.onlineLobby.pingMs = null;
      this.onlineLobby.guestReady = false;
      this.ui.updateOnlinePing(null, false);
    }
    this.refreshOnlineLobbyUi();
  }

  handleOnlineConnected(role, roomCode) {
    this.onlineLobby.role = role;
    this.onlineLobby.roomCode = roomCode;
    this.onlineLobby.netState = 'connected';
    this.onlineLobby.guestReady = false;
    this.sound.play('pickup');
    if (role === 'host') {
      this.sendHostLobbySync();
    } else {
      this.sendGuestStateSync();
    }
    this.refreshOnlineLobbyUi();
  }

  handleOnlinePing(ms) {
    this.onlineLobby.pingMs = ms;
    this.ui.updateOnlinePing(ms, this.online.isConnected);
  }

  handleOnlineMessage(msg) {
    switch (msg.t) {
      case 'lobby':
        if (this.online.role === 'guest') {
          if (msg.hostFighterId) this.onlineLobby.hostFighterId = msg.hostFighterId;
          if (msg.stageId) this.onlineLobby.stageId = msg.stageId;
          if (msg.format) this.onlineLobby.format = msg.format;
          this.refreshOnlineLobbyUi();
        }
        break;

      case 'guestState':
        if (this.online.role === 'host') {
          if (msg.fighterId) this.onlineLobby.guestFighterId = msg.fighterId;
          this.onlineLobby.guestReady = Boolean(msg.ready);
          this.refreshOnlineLobbyUi();
        }
        break;

      case 'start':
        if (this.online.role === 'guest' && msg.cfg) {
          this.enterGuestOnlineBattle(msg.cfg);
        }
        break;

      case 'snap':
        if (this.onlineBattleActive && this.online.role === 'guest' && msg.s) {
          if (typeof msg.s.tk === 'number' && msg.s.tk <= this.lastAppliedNetTick) return;
          this.lastAppliedNetTick = msg.s.tk;
          this.engine.applyNetworkSnapshot(msg.s);
          this.guestLastSnapTs = performance.now();
        }
        break;

      case 'in':
        if (this.onlineBattleActive && this.online.role === 'host') {
          if (typeof msg.m === 'number') {
            this.remoteInputMask = msg.m | 0;
          }
          if (typeof msg.e === 'number' && msg.e > 0 && (msg.es || 0) > this.lastConsumedGuestESeq) {
            this.lastConsumedGuestESeq = msg.es;
            this.pendingGuestEdgeBits |= msg.e;
          }
          if (typeof msg.q === 'number' && msg.q >= 0 && (msg.qs || 0) > this.lastConsumedGuestQSeq) {
            this.lastConsumedGuestQSeq = msg.qs;
            this.pendingGuestQuickSkill = msg.q;
          }
        }
        break;

      case 'matchEnd':
        if (this.onlineBattleActive && this.online.role === 'guest' && msg.r) {
          this.handleMatchEnd(msg.r);
        }
        break;

      case 'toLobby':
        this.returnToOnlineLobby(false);
        break;

      case 'rematchReq':
        if (this.online.role === 'host' && this.onlineBattleActive) {
          if (this.engine.matchOver) {
            this.launchOnlineBattle();
          } else {
            this.ui.showBanner('FRIEND REQUESTED REMATCH!', 1500);
          }
        }
        break;

      case 'leave':
        this.handleOnlineDisconnected(true);
        break;

      default:
        break;
    }
  }

  handleOnlineDisconnected(fromPeerLeave) {
    const wasInBattle = this.onlineBattleActive;
    const lang = this.settings.get('language');
    this.onlineBattleActive = false;
    this.remoteInputMask = 0;
    this.pendingGuestEdgeBits = 0;
    this.pendingGuestQuickSkill = -1;

    if (fromPeerLeave) {
      this.online.cleanupTransport();
      this.online.role = null;
      this.online.roomCode = '';
      this.online.setStatus('idle', t(lang, 'onlineFriendLeft'));
    }

    this.onlineLobby.role = null;
    this.onlineLobby.netState = 'idle';
    this.onlineLobby.roomCode = '';
    this.onlineLobby.pingMs = null;
    this.onlineLobby.guestReady = false;
    this.onlineLobby.statusDetail = t(lang, 'onlineFriendLeft');
    this.ui.updateOnlinePing(null, false);

    if (wasInBattle) {
      this.inBattle = false;
      this.engine.paused = false;
      this.ui.hidePause();
      this.ui.openOnlineLobby(this.onlineLobby);
      this.ui.showBanner(t(lang, 'onlineFriendLeft'), 2200);
      this.startTitleBackdropDemo();
    } else {
      this.refreshOnlineLobbyUi();
    }
  }

  launchOnlineBattle() {
    if (this.online.role !== 'host' || !this.online.isConnected) return;
    this.unlockAudio();

    const unlocked = this.settings.get('unlockBosses');
    const pool = FIGHTERS.filter((f) => !f.hidden || unlocked).map((f) => f.id);
    const pickOther = (exclude) => {
      const choices = pool.filter((id) => !exclude.includes(id));
      return choices[Math.floor(Math.random() * choices.length)] || 'dennis';
    };

    const hostId = this.onlineLobby.hostFighterId || 'davis';
    const guestId = this.onlineLobby.guestFighterId || 'firen';
    const stageId = this.onlineLobby.stageId || 'hkc';
    const format = this.onlineLobby.format || '1v1';
    const used = [hostId, guestId];
    const roster = [];

    if (format === 'coop') {
      roster.push({ fighterId: hostId, team: 1, control: 'p1', label: 'HOST' });
      roster.push({ fighterId: guestId, team: 1, control: 'p2', label: 'FRIEND' });
      const cpu1 = pickOther(used);
      used.push(cpu1);
      const cpu2 = pickOther(used);
      roster.push({ fighterId: cpu1, team: 2, control: 'ai', label: 'CPU 1' });
      roster.push({ fighterId: cpu2, team: 2, control: 'ai', label: 'CPU 2' });
    } else if (format === '2v2') {
      const ally1 = pickOther(used);
      used.push(ally1);
      const ally2 = pickOther(used);
      roster.push({ fighterId: hostId, team: 1, control: 'p1', label: 'HOST' });
      roster.push({ fighterId: ally1, team: 1, control: 'ai', label: 'ALLY' });
      roster.push({ fighterId: guestId, team: 2, control: 'p2', label: 'FRIEND' });
      roster.push({ fighterId: ally2, team: 2, control: 'ai', label: 'CPU' });
    } else {
      roster.push({ fighterId: hostId, team: 1, control: 'p1', label: 'HOST' });
      roster.push({ fighterId: guestId, team: 2, control: 'p2', label: 'FRIEND' });
    }

    this.onlineBattleActive = true;
    this.onlineResultHandled = false;
    this.inBattle = true;
    this.engine.paused = false;
    this.remoteInputMask = 0;
    this.pendingGuestEdgeBits = 0;
    this.pendingGuestQuickSkill = -1;
    this.lastConsumedGuestQSeq = 0;
    this.lastConsumedGuestESeq = 0;
    this.pwa.requestWakeLock();

    this.engine.startMatch({ mode: 'online', stageId, roster });
    this.online.sendReliable({
      t: 'start',
      cfg: { stageId, format, hostFighterId: hostId, guestFighterId: guestId, roster },
    });
    // Send frame-0 snapshot reliably so Guest sees fighters immediately
    this.online.sendReliable({ t: 'snap', s: this.engine.exportNetworkSnapshot() });

    this.ui.enterBattleView('online');
    this.ui.updateOnlinePing(this.online.pingMs, true);
    this.ui.showBanner('ONLINE FIGHT!', 1300);
  }

  enterGuestOnlineBattle(cfg) {
    this.unlockAudio();
    this.onlineLobby.stageId = cfg.stageId || this.onlineLobby.stageId;
    this.onlineLobby.format = cfg.format || this.onlineLobby.format;
    this.onlineLobby.hostFighterId = cfg.hostFighterId || this.onlineLobby.hostFighterId;
    this.onlineLobby.guestFighterId = cfg.guestFighterId || this.onlineLobby.guestFighterId;

    this.onlineBattleActive = true;
    this.onlineResultHandled = false;
    this.inBattle = true;
    this.engine.paused = false;
    this.lastAppliedNetTick = -1;
    this.guestQuickSeq = 0;
    this.guestEdgeSeq = 0;
    this.guestLastSentMask = -1;
    this.guestInputTick = 0;
    this.guestLastSnapTs = performance.now();
    this.pwa.requestWakeLock();

    // Seed local engine with stage + roster so sprites preload immediately before first Host snapshot
    this.engine.startMatch({
      mode: 'online',
      stageId: cfg.stageId || 'hkc',
      roster: cfg.roster || [
        { fighterId: this.onlineLobby.hostFighterId, team: 1, control: 'p1', label: 'HOST' },
        { fighterId: this.onlineLobby.guestFighterId, team: 2, control: 'p2', label: 'FRIEND' },
      ],
    });

    this.ui.enterBattleView('online');
    this.ui.updateOnlinePing(this.online.pingMs, true);
    this.ui.showBanner('ONLINE FIGHT!', 1300);
  }

  requestReturnToOnlineLobby() {
    if (this.online.isConnected) {
      this.online.sendReliable({ t: 'toLobby' });
    }
    this.returnToOnlineLobby(false);
  }

  returnToOnlineLobby() {
    this.onlineBattleActive = false;
    this.inBattle = false;
    this.engine.paused = false;
    this.onlineLobby.guestReady = false;
    this.ui.hidePause();
    this.ui.openOnlineLobby(this.onlineLobby);
    this.startTitleBackdropDemo();
    if (this.online.role === 'host') {
      this.sendHostLobbySync();
    } else if (this.online.role === 'guest') {
      this.sendGuestStateSync();
    }
  }

  // =========================================================================
  // OFFLINE & CLASSIC BATTLE LAUNCH
  // =========================================================================

  launchBattle(cfg) {
    this.unlockAudio();
    this.onlineBattleActive = false;
    this.lastBattleConfig = { ...cfg };
    this.inBattle = true;
    this.engine.paused = false;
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

    if (this.onlineBattleActive) {
      if (this.onlineResultHandled) return;
      this.onlineResultHandled = true;
      if (this.online.role === 'host' && this.online.isConnected) {
        this.online.sendReliable({ t: 'snap', s: this.engine.exportNetworkSnapshot() });
        this.online.sendReliable({ t: 'matchEnd', r: result });
      }

      const localTeam = this.onlineLobby.format === 'coop' ? 1 : this.online.role === 'guest' ? 2 : 1;
      const won = result.winnerTeam === localTeam;

      this.ui.showBanner(t(lang, 'ko'), 1200);
      setTimeout(() => {
        if (!this.inBattle || !this.onlineBattleActive) return;
        this.ui.showResult({
          subtitle: `ONLINE · ${result.timeSeconds}s`,
          title: won ? t(lang, 'victory') : t(lang, 'defeat'),
          details:
            lang === 'zh'
              ? won
                ? '精彩對決！要立即再戰或回大廳換人嗎？'
                : '差一點點！按再戰或回大廳換角色再來一局！'
              : won
                ? 'GG! Hit Play Again for an instant rematch or return to Lobby to swap fighters.'
                : 'Close match! Request a rematch or return to Lobby to switch fighters.',
          primaryLabel: t(lang, 'playAgain'),
          primaryDisabled: !this.online.isConnected,
          showLobbyBtn: this.online.isConnected,
        });
      }, 1100);
      return;
    }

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

  handleRestartBattle() {
    if (this.onlineBattleActive) {
      if (this.online.role === 'host') {
        this.launchOnlineBattle();
      } else if (this.online.isConnected) {
        this.online.sendReliable({ t: 'rematchReq' });
        this.ui.showBanner('REMATCH REQUESTED...', 1400);
      }
      return;
    }
    if (this.lastBattleConfig) this.launchBattle(this.lastBattleConfig);
  }

  handleResultPrimary() {
    if (this.onlineBattleActive) {
      if (!this.online.isConnected) {
        this.returnToOnlineLobby();
        return;
      }
      if (this.online.role === 'host') {
        this.launchOnlineBattle();
      } else {
        this.online.sendReliable({ t: 'rematchReq' });
        this.ui.showBanner('REMATCH REQUESTED...', 1600);
      }
      return;
    }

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
    const localControl = this.onlineBattleActive && this.online.role === 'guest' ? 'p2' : 'p1';
    const localFighter = this.engine.fighters.find((f) => f.control === localControl) || this.engine.fighters[0];

    if (this.onlineBattleActive) {
      // Keep live P2P simulation running so neither peer stalls or desyncs
      if (this.ui.el.modalPause.hidden) {
        this.ui.showPause(localFighter);
      } else {
        this.ui.hidePause();
      }
      return;
    }

    this.engine.paused = !this.engine.paused;
    if (this.engine.paused) {
      this.ui.showPause(localFighter);
    } else {
      this.ui.hidePause();
    }
  }

  returnToTitle() {
    if (this.online.role || this.online.state !== 'idle') {
      this.online.disconnect(false);
    }
    this.onlineBattleActive = false;
    this.onlineLobby.role = null;
    this.onlineLobby.netState = 'idle';
    this.onlineLobby.roomCode = '';
    this.onlineLobby.pingMs = null;
    this.onlineLobby.guestReady = false;
    this.onlineLobby.statusDetail = '';
    this.clearUrlJoinParam();

    this.inBattle = false;
    this.engine.paused = false;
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

    const isOnlineGuest = this.onlineBattleActive && this.online.role === 'guest';
    const isOnlineHost = this.onlineBattleActive && this.online.role === 'host';
    const localControl = isOnlineGuest ? 'p2' : 'p1';

    if (isOnlineGuest) {
      // Guest polls local inputs (touch / keyboard / gamepad) at 30Hz and streams compact bitmask + reliable edges to Host
      this.accumulator += dt;
      while (this.accumulator >= LOGIC_DT) {
        this.accumulator -= LOGIC_DT;
        if (this.online.isConnected) {
          const local = this.input.pollP1();
          const m = packInput(local);
          const prevMask = this.guestLastSentMask >= 0 ? this.guestLastSentMask : 0;
          const edge = (m & 112) & ~(prevMask & 112); // rising edge of attack(16)/jump(32)/defend(64)
          this.guestInputTick++;

          const hasQuick = local.quickSkill >= 0;
          if (hasQuick) this.guestQuickSeq++;
          if (edge !== 0) this.guestEdgeSeq++;

          if (m !== this.guestLastSentMask || hasQuick || edge !== 0 || this.guestInputTick % 3 === 0) {
            const pkt = { t: 'in', m };
            if (hasQuick) {
              pkt.q = local.quickSkill;
              pkt.qs = this.guestQuickSeq;
            }
            if (edge !== 0) {
              pkt.e = edge;
              pkt.es = this.guestEdgeSeq;
            }
            this.online.sendFast(pkt);
            if (hasQuick || edge !== 0) {
              this.online.sendReliable(pkt);
            }
            this.guestLastSentMask = m;
          }
        }
      }

      const guestAlpha = Math.max(0, Math.min(1, (now - this.guestLastSnapTs) / (LOGIC_DT * 1000)));
      this.renderer.render(this.engine, guestAlpha, localControl);
    } else {
      if (!this.engine.paused) {
        this.accumulator += dt;
        while (this.accumulator >= LOGIC_DT) {
          let p1;
          let p2;
          if (isOnlineHost) {
            p1 = this.input.pollP1();
            p2 = unpackInput(this.remoteInputMask | this.pendingGuestEdgeBits, this.pendingGuestQuickSkill);
            this.pendingGuestEdgeBits = 0;
            this.pendingGuestQuickSkill = -1;
          } else {
            p1 = this.inBattle ? this.input.pollP1() : this.engine.emptyInput();
            p2 = this.inBattle ? this.input.pollP2() : this.engine.emptyInput();
          }

          this.engine.step(p1, p2);

          if (isOnlineHost && this.online.isConnected) {
            this.online.sendFast({ t: 'snap', s: this.engine.exportNetworkSnapshot() });
          }

          this.accumulator -= LOGIC_DT;
        }
      }

      const alpha = Math.max(0, Math.min(1, this.accumulator / LOGIC_DT));
      this.renderer.render(this.engine, alpha, localControl);
    }

    if (this.inBattle) {
      this.ui.syncBattleHud(this.engine);
      const localFighter = this.engine.fighters.find((f) => f.control === localControl);
      if (localFighter) {
        this.touch.renderQuickSkills(localFighter, this.settings.get('language'));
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
