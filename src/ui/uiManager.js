import { FIGHTERS, getFighterById } from '../data/fighters.js';
import { STAGES } from '../data/stages.js';
import { STAGE_THUMBS } from '../data/classicThumbs.js';
import { t } from '../data/i18n.js';
import { getPortraitUrl } from '../render/spriteRenderer.js';

export class UiManager {
  constructor(settings, callbacks = {}) {
    this.settings = settings;
    this.cb = callbacks;

    this.selectedMode = 'vs';
    this.selectedFighterId = 'davis';
    this.selectedStageId = 'hkc';
    this.selectedFormat = '1v1';
    this.bannerTimer = null;

    this.cacheElements();
    this.bindEvents();
    this.applyTranslations();
    this.syncSettingsControls();
  }

  cacheElements() {
    this.el = {
      titleScreen: document.getElementById('screen-title'),
      setupScreen: document.getElementById('screen-setup'),
      onlineScreen: document.getElementById('screen-online'),
      battleHud: document.getElementById('battle-hud'),
      touchLayer: document.getElementById('touch-layer'),
      hudLeft: document.getElementById('hud-team-left'),
      hudRight: document.getElementById('hud-team-right'),
      hudModeTag: document.getElementById('hud-mode-tag'),
      hudTimer: document.getElementById('hud-timer'),
      hudPingBadge: document.getElementById('hud-ping-badge'),
      fpsBadge: document.getElementById('fps-badge'),
      trainingToolbar: document.getElementById('training-toolbar'),
      arenaBanner: document.getElementById('arena-banner'),

      posturePill: document.getElementById('device-posture-pill'),
      duoRailBadge: document.getElementById('duo-rail-badge'),

      setupHeading: document.getElementById('setup-heading'),
      fighterGrid: document.getElementById('fighter-grid'),
      rosterCountHint: document.getElementById('roster-count-hint'),
      fighterPreview: document.getElementById('fighter-preview-card'),
      stageGrid: document.getElementById('stage-grid'),
      formatGroup: document.getElementById('format-group'),

      onlineStatusPill: document.getElementById('online-status-pill'),
      onlineStatusText: document.getElementById('online-status-text'),
      onlineActionBtn: document.getElementById('btn-online-action'),
      onlineEntryControls: document.getElementById('online-entry-controls'),
      onlineActiveRoom: document.getElementById('online-active-room'),
      onlineRoomCodeDisplay: document.getElementById('online-room-code-display'),
      onlineCodeInput: document.getElementById('input-online-code'),
      onlineManualSdp: document.getElementById('input-manual-sdp'),
      onlineVsStrip: document.getElementById('online-vs-strip'),
      onlineFighterGrid: document.getElementById('online-fighter-grid'),
      onlineRosterHint: document.getElementById('online-roster-hint'),
      onlineStageHeading: document.getElementById('online-stage-heading'),
      onlineStageGrid: document.getElementById('online-stage-grid'),

      modalPause: document.getElementById('modal-pause'),
      pauseMovelist: document.getElementById('pause-movelist'),
      modalResult: document.getElementById('modal-result'),
      resultSubtitle: document.getElementById('result-subtitle'),
      resultTitle: document.getElementById('result-title'),
      resultDetails: document.getElementById('result-details'),
      resultBracket: document.getElementById('result-bracket'),
      btnResultPrimary: document.getElementById('btn-result-primary'),
      btnResultLobby: document.getElementById('btn-result-lobby'),

      modalSettings: document.getElementById('modal-settings'),
      modalIos: document.getElementById('modal-ios-install'),
      btnInstall: document.getElementById('btn-install-pwa'),
      btnLangToggle: document.getElementById('btn-lang-toggle'),
      gamepadStatus: document.getElementById('gamepad-status-text'),
      secretFeedback: document.getElementById('secret-feedback'),
    };
  }

  getPortrait(fighterDef) {
    return getPortraitUrl(fighterDef);
  }

  bindEvents() {
    // Title Mode Buttons
    document.querySelectorAll('.mode-card[data-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.cb.onClickSfx?.();
        const mode = btn.dataset.mode;
        if (mode === 'demo') {
          this.cb.onStartBattle?.({ mode: 'demo', stageId: STAGES[Math.floor(Math.random() * STAGES.length)].id });
        } else if (mode === 'online') {
          this.cb.onOpenOnline?.();
        } else {
          this.openSetup(mode);
        }
      });
    });

    // Online Lobby Navigation & Controls
    document.getElementById('btn-online-back')?.addEventListener('click', () => {
      this.cb.onClickSfx?.();
      this.cb.onOnlineBack?.();
    });
    document.getElementById('btn-online-create')?.addEventListener('click', () => {
      this.cb.onClickSfx?.();
      this.cb.onOnlineCreate?.();
    });
    document.getElementById('btn-online-join')?.addEventListener('click', () => {
      this.cb.onClickSfx?.();
      this.cb.onOnlineJoin?.(this.el.onlineCodeInput?.value || '');
    });
    this.el.onlineCodeInput?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        this.cb.onOnlineJoin?.(this.el.onlineCodeInput?.value || '');
      }
    });
    document.getElementById('btn-online-copy-link')?.addEventListener('click', () => {
      this.cb.onClickSfx?.();
      this.cb.onOnlineCopyLink?.();
    });
    document.getElementById('btn-online-share')?.addEventListener('click', () => {
      this.cb.onClickSfx?.();
      this.cb.onOnlineShare?.();
    });
    document.getElementById('btn-online-leave')?.addEventListener('click', () => {
      this.cb.onClickSfx?.();
      this.cb.onOnlineLeave?.();
    });
    this.el.onlineActionBtn?.addEventListener('click', () => {
      this.cb.onClickSfx?.();
      this.cb.onOnlinePrimaryAction?.();
    });
    document.querySelectorAll('#online-format-pills .seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.cb.onClickSfx?.();
        this.cb.onOnlineFormatChange?.(btn.dataset.oformat);
      });
    });
    document.getElementById('btn-manual-offer')?.addEventListener('click', () => {
      this.cb.onClickSfx?.();
      this.cb.onOnlineManualOffer?.();
    });
    document.getElementById('btn-manual-accept')?.addEventListener('click', () => {
      this.cb.onClickSfx?.();
      this.cb.onOnlineManualAccept?.(this.el.onlineManualSdp?.value || '');
    });
    document.getElementById('btn-manual-finish')?.addEventListener('click', () => {
      this.cb.onClickSfx?.();
      this.cb.onOnlineManualFinish?.(this.el.onlineManualSdp?.value || '');
    });

    // Top actions
    this.el.btnLangToggle?.addEventListener('click', () => {
      this.cb.onClickSfx?.();
      const next = this.settings.get('language') === 'zh' ? 'en' : 'zh';
      this.settings.set('language', next);
    });

    this.el.btnInstall?.addEventListener('click', () => {
      this.cb.onClickSfx?.();
      this.cb.onInstallClick?.();
    });

    document.getElementById('btn-title-settings')?.addEventListener('click', () => {
      this.cb.onClickSfx?.();
      this.openSettings();
    });

    // Setup navigation
    document.getElementById('btn-setup-back')?.addEventListener('click', () => {
      this.cb.onClickSfx?.();
      this.showTitle();
    });

    document.getElementById('btn-setup-start')?.addEventListener('click', () => {
      this.cb.onClickSfx?.();
      this.cb.onStartBattle?.({
        mode: this.selectedMode,
        fighterId: this.selectedFighterId,
        stageId: this.selectedStageId,
        format: this.selectedFormat,
      });
    });

    // Format & Difficulty segmented buttons
    document.querySelectorAll('#format-pills .seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.cb.onClickSfx?.();
        this.selectedFormat = btn.dataset.format;
        document.querySelectorAll('#format-pills .seg-btn').forEach((b) => b.classList.toggle('active', b === btn));
      });
    });

    document.querySelectorAll('#difficulty-pills .seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.cb.onClickSfx?.();
        this.settings.set('difficulty', btn.dataset.diff);
      });
    });

    // HUD & Duo Rail quick buttons
    document.getElementById('btn-hud-pause')?.addEventListener('click', () => this.cb.onTogglePause?.());
    document.getElementById('btn-rail-pause')?.addEventListener('click', () => this.cb.onTogglePause?.());
    document.getElementById('btn-rail-moves')?.addEventListener('click', () => this.cb.onTogglePause?.());

    const cycleDuoLayout = () => {
      this.cb.onClickSfx?.();
      const order = ['auto', 'standard', 'unfolded', 'tabletop'];
      const cur = this.settings.get('duoLayoutMode') || 'auto';
      const next = order[(order.indexOf(cur) + 1) % order.length];
      this.settings.set('duoLayoutMode', next);
      this.showBanner(`LAYOUT: ${next.toUpperCase()}`, 1400);
    };
    document.getElementById('btn-hud-duo')?.addEventListener('click', cycleDuoLayout);
    document.getElementById('btn-rail-layout')?.addEventListener('click', cycleDuoLayout);

    // Pause Modal
    document.getElementById('btn-pause-resume')?.addEventListener('click', () => this.cb.onTogglePause?.());
    document.getElementById('btn-pause-restart')?.addEventListener('click', () => {
      this.hidePause();
      this.cb.onRestartBattle?.();
    });
    document.getElementById('btn-pause-settings')?.addEventListener('click', () => this.openSettings());
    document.getElementById('btn-pause-quit')?.addEventListener('click', () => {
      this.hidePause();
      this.cb.onQuitToTitle?.();
    });

    document.querySelectorAll('#pause-layout-pills .seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.cb.onClickSfx?.();
        this.settings.set('duoLayoutMode', btn.dataset.layoutPick);
        this.syncPauseLayoutPills();
      });
    });

    // Result Modal
    this.el.btnResultPrimary?.addEventListener('click', () => {
      this.el.modalResult.hidden = true;
      this.cb.onResultPrimary?.();
    });
    this.el.btnResultLobby?.addEventListener('click', () => {
      this.el.modalResult.hidden = true;
      this.cb.onResultReturnOnlineLobby?.();
    });
    document.getElementById('btn-result-menu')?.addEventListener('click', () => {
      this.el.modalResult.hidden = true;
      this.cb.onQuitToTitle?.();
    });

    // Training Toolbar
    document.getElementById('btn-train-heal')?.addEventListener('click', () => this.cb.onTrainingAction?.('heal'));
    document.getElementById('btn-train-item')?.addEventListener('click', () => this.cb.onTrainingAction?.('item'));
    document.getElementById('btn-train-dummy')?.addEventListener('click', (e) => {
      const on = this.cb.onTrainingAction?.('dummy');
      e.currentTarget.classList.toggle('active', Boolean(on));
      e.currentTarget.textContent = `AI Active: ${on ? 'ON' : 'OFF'}`;
    });
    document.getElementById('btn-train-hitbox')?.addEventListener('click', (e) => {
      const next = !this.settings.get('showHitboxes');
      this.settings.set('showHitboxes', next);
      e.currentTarget.classList.toggle('active', next);
    });

    // Settings Modal tabs & inputs
    document.getElementById('btn-settings-close')?.addEventListener('click', () => {
      this.cb.onClickSfx?.();
      this.el.modalSettings.hidden = true;
    });

    document.querySelectorAll('.settings-tabs .tab-btn').forEach((tab) => {
      tab.addEventListener('click', () => {
        this.cb.onClickSfx?.();
        const target = tab.dataset.tab;
        document.querySelectorAll('.settings-tabs .tab-btn').forEach((b) => b.classList.toggle('active', b === tab));
        document.querySelectorAll('.settings-pane').forEach((p) => (p.hidden = p.dataset.pane !== target));
      });
    });

    this.bindSettingInputs();

    // Secret Code Apply
    document.getElementById('btn-apply-secret')?.addEventListener('click', () => {
      const inp = document.getElementById('input-secret-code');
      const code = (inp?.value || '').trim().toLowerCase();
      const lang = this.settings.get('language');
      if (code === 'lf2.net') {
        this.settings.set('unlockBosses', true);
        if (this.el.secretFeedback) {
          this.el.secretFeedback.textContent = t(lang, 'codeUnlocked');
          this.el.secretFeedback.style.color = '#4ade80';
        }
        this.cb.onSecretUnlocked?.();
      } else {
        if (this.el.secretFeedback) {
          this.el.secretFeedback.textContent = t(lang, 'codeInvalid');
          this.el.secretFeedback.style.color = '#f87171';
        }
      }
    });

    // iOS Install modal
    document.getElementById('btn-ios-close')?.addEventListener('click', () => {
      this.el.modalIos.hidden = true;
    });

    // React to settings updates globally
    this.settings.onChange((key) => {
      this.syncSettingsControls();
      if (key === 'language' || key === '*') {
        this.applyTranslations();
        if (!this.el.setupScreen.hidden) this.renderSetupGrids();
        if (this.el.onlineScreen && !this.el.onlineScreen.hidden) this.cb.onOnlineRefreshUi?.();
      }
      if (key === 'unlockBosses') {
        if (!this.el.setupScreen.hidden) this.renderSetupGrids();
        if (this.el.onlineScreen && !this.el.onlineScreen.hidden) this.cb.onOnlineRefreshUi?.();
      }
      if (key === 'showFps') {
        this.el.fpsBadge.hidden = !this.settings.get('showFps');
      }
    });
  }

  bindSettingInputs() {
    const checkboxes = ['smoothMotion', 'shadows', 'screenShake', 'highContrast', 'showFps', 'showHitboxes', 'autoRunEdge', 'quickSkills', 'leftHanded', 'haptics', 'unlockBosses'];
    checkboxes.forEach((key) => {
      const el = document.getElementById(`set-${key}`);
      el?.addEventListener('change', () => this.settings.set(key, el.checked));
    });

    const selects = ['duoLayoutMode', 'renderFilter', 'touchVisibility', 'movePadStyle', 'language', 'difficulty'];
    selects.forEach((key) => {
      const el = document.getElementById(`set-${key}`);
      el?.addEventListener('change', () => this.settings.set(key, el.value));
    });

    const ranges = ['touchOpacity', 'touchScale', 'masterVolume', 'sfxVolume', 'bgmVolume'];
    ranges.forEach((key) => {
      const el = document.getElementById(`set-${key}`);
      el?.addEventListener('input', () => {
        const val = parseFloat(el.value);
        this.settings.set(key, val);
        const label = document.getElementById(`val-${key}`);
        if (label) label.textContent = `${Math.round(val * 100)}%`;
      });
    });
  }

  syncSettingsControls() {
    const data = this.settings.data;
    Object.keys(data).forEach((key) => {
      const el = document.getElementById(`set-${key}`);
      if (!el) return;
      if (el.type === 'checkbox') el.checked = Boolean(data[key]);
      else el.value = String(data[key]);
      const valLabel = document.getElementById(`val-${key}`);
      if (valLabel && el.type === 'range') {
        valLabel.textContent = `${Math.round(Number(data[key]) * 100)}%`;
      }
    });

    // Sync difficulty pills on setup screen
    document.querySelectorAll('#difficulty-pills .seg-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.diff === data.difficulty);
    });
    this.syncPauseLayoutPills();
  }

  syncPauseLayoutPills() {
    const cur = this.settings.get('duoLayoutMode') || 'auto';
    document.querySelectorAll('#pause-layout-pills .seg-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.layoutPick === cur);
    });
  }

  applyTranslations() {
    const lang = this.settings.get('language');
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.dataset.i18n;
      el.textContent = t(lang, key);
    });
    if (this.el.btnLangToggle) {
      this.el.btnLangToggle.textContent = lang === 'zh' ? 'English' : '繁體中文';
    }
  }

  updatePostureBadge(badge) {
    if (this.el.posturePill) this.el.posturePill.textContent = badge;
    if (this.el.duoRailBadge) this.el.duoRailBadge.textContent = badge;
  }

  updateInstallButton(status) {
    if (!this.el.btnInstall) return;
    this.el.btnInstall.hidden = status === 'installed';
  }

  updateGamepadStatus(connected, name) {
    if (!this.el.gamepadStatus) return;
    const lang = this.settings.get('language');
    this.el.gamepadStatus.textContent = connected
      ? `${t(lang, 'gamepadConnected')}: ${name.slice(0, 34)}`
      : t(lang, 'noGamepad');
  }

  showTitle() {
    this.el.titleScreen.hidden = false;
    this.el.setupScreen.hidden = true;
    if (this.el.onlineScreen) this.el.onlineScreen.hidden = true;
    this.el.battleHud.hidden = true;
    this.el.touchLayer.hidden = true;
    this.el.trainingToolbar.hidden = true;
    this.el.fpsBadge.hidden = true;
    if (this.el.hudPingBadge) this.el.hudPingBadge.hidden = true;
  }

  openOnlineLobby(lobbyState) {
    this.el.titleScreen.hidden = true;
    this.el.setupScreen.hidden = true;
    this.el.battleHud.hidden = true;
    this.el.touchLayer.hidden = true;
    this.el.modalResult.hidden = true;
    this.el.modalPause.hidden = true;
    if (this.el.onlineScreen) this.el.onlineScreen.hidden = false;
    if (lobbyState) this.renderOnlineLobby(lobbyState);
  }

  openSetup(mode) {
    this.selectedMode = mode;
    const lang = this.settings.get('language');
    const titleKey =
      mode === 'stage' ? 'stageMode' : mode === 'championship' ? 'championship' : mode === 'training' ? 'training' : 'vsMode';
    this.el.setupHeading.textContent = t(lang, titleKey);
    this.el.formatGroup.hidden = mode !== 'vs';

    this.el.titleScreen.hidden = true;
    if (this.el.onlineScreen) this.el.onlineScreen.hidden = true;
    this.el.setupScreen.hidden = false;
    this.renderSetupGrids();
  }

  renderSetupGrids() {
    const lang = this.settings.get('language');
    const unlocked = this.settings.get('unlockBosses');
    const available = FIGHTERS.filter((f) => !f.hidden || unlocked);

    if (!available.some((f) => f.id === this.selectedFighterId)) {
      this.selectedFighterId = available[0].id;
    }

    this.el.rosterCountHint.textContent = `${available.length} / ${FIGHTERS.length}`;
    this.el.fighterGrid.innerHTML = available
      .map(
        (f) => `
        <button type="button" class="fighter-tile ${f.id === this.selectedFighterId ? 'selected' : ''} ${f.category === 'boss' ? 'boss-tile' : ''}" data-fid="${f.id}">
          <img src="${this.getPortrait(f)}" alt="${f.name}" />
          <strong>${lang === 'zh' ? f.nameZh : f.name}</strong>
        </button>`
      )
      .join('');

    this.el.fighterGrid.querySelectorAll('.fighter-tile').forEach((tile) => {
      tile.addEventListener('click', () => {
        this.cb.onClickSfx?.();
        this.selectedFighterId = tile.dataset.fid;
        this.renderSetupGrids();
      });
    });

    // Selected fighter preview card
    const sel = getFighterById(this.selectedFighterId);
    this.el.fighterPreview.innerHTML = `
      <div class="preview-header">
        <img class="preview-portrait" src="${this.getPortrait(sel)}" alt="${sel.name}" />
        <div class="preview-title">
          <h4>${lang === 'zh' ? sel.nameZh : sel.name}</h4>
          <p>${lang === 'zh' ? sel.titleZh : sel.title}</p>
        </div>
      </div>
      <div class="stat-bars">
        <div class="stat-chip"><span>HP</span><strong>${sel.maxHp}</strong></div>
        <div class="stat-chip"><span>ATK</span><strong>${sel.attackPower}</strong></div>
        <div class="stat-chip"><span>SPD</span><strong>${sel.runSpeed.toFixed(1)}</strong></div>
      </div>
      <div class="special-list">
        ${sel.specials.length > 0
          ? sel.specials
              .map(
                (sp) => `
            <div class="special-pill" style="--sp-color:${sp.color}">
              <span>${lang === 'zh' ? sp.nameZh : sp.name}</span>
              <code>${sp.input}</code>
            </div>`
              )
              .join('')
          : `<div class="special-pill" style="grid-column: 1 / -1; --sp-color:${sel.aura}">
              <span>${
                sel.rangedBow
                  ? (lang === 'zh' ? '原版弓箭手：普通攻擊直接射箭（無耗魔招式）' : 'Classic Archer: Normal Attack fires arrows (no MP specials)')
                  : sel.superArmor
                    ? (lang === 'zh' ? '原版重甲騎士：內建霸體硬直抗性（無耗魔招式）' : 'Classic Heavy Armor: Super Armor poise (no MP specials)')
                    : (lang === 'zh' ? '原版純格鬥角色：擅長近戰與武器投擲（無耗魔招式）' : 'Classic Brawler: Pure melee & weapons (no MP specials)')
              }</span>
            </div>`}
      </div>
    `;

    // Stage grid with real classic LF2 stage preview thumbnails
    this.el.stageGrid.innerHTML = STAGES.map(
      (st) => `
      <button type="button" class="stage-card ${st.id === this.selectedStageId ? 'selected' : ''}" data-sid="${st.id}">
        <img class="stage-thumb" src="${STAGE_THUMBS[st.id] || ''}" alt="${st.name}" />
        <span class="stage-name">${lang === 'zh' ? st.nameZh : st.name}</span>
      </button>`
    ).join('');

    this.el.stageGrid.querySelectorAll('.stage-card').forEach((card) => {
      card.addEventListener('click', () => {
        this.cb.onClickSfx?.();
        this.selectedStageId = card.dataset.sid;
        this.renderSetupGrids();
      });
    });
  }

  enterBattleView(mode) {
    this.el.titleScreen.hidden = true;
    this.el.setupScreen.hidden = true;
    if (this.el.onlineScreen) this.el.onlineScreen.hidden = true;
    this.el.modalResult.hidden = true;
    this.el.modalPause.hidden = true;
    this.el.battleHud.hidden = false;
    this.el.touchLayer.hidden = mode === 'demo';
    this.el.trainingToolbar.hidden = mode !== 'training';
    this.el.fpsBadge.hidden = !this.settings.get('showFps');
    if (this.el.hudPingBadge) this.el.hudPingBadge.hidden = mode !== 'online';

    const modeLabels = { vs: 'VS', online: 'ONLINE', stage: 'STAGE', championship: 'CHAMP', training: 'DOJO', demo: 'DEMO' };
    this.el.hudModeTag.textContent = modeLabels[mode] || 'VS';
  }

  syncBattleHud(engine) {
    const lang = this.settings.get('language');
    const secs = Math.floor(engine.matchTimeTicks / 30);
    const mm = String(Math.floor(secs / 60)).padStart(2, '0');
    const ss = String(secs % 60).padStart(2, '0');
    this.el.hudTimer.textContent = `${mm}:${ss}`;

    const leftFighters = engine.fighters.filter((f) => f.team === 1 && !f.isClone).slice(0, 4);
    const rightFighters = engine.fighters.filter((f) => f.team !== 1 && !f.isClone).slice(0, 4);

    this.renderHudWing(this.el.hudLeft, leftFighters, lang);
    this.renderHudWing(this.el.hudRight, rightFighters, lang);
  }

  renderHudWing(container, fighters, lang) {
    const key = fighters.map((f) => `${f.uid}:${f.id}`).join(',');
    if (container.dataset.key !== key) {
      container.dataset.key = key;
      container.innerHTML = fighters
        .map(
          (f) => `
          <div class="hud-fighter-card" data-uid="${f.uid}">
            <img class="hud-avatar" src="${this.getPortrait(f.def)}" alt="${f.def.name}" />
            <div class="hud-bars">
              <div class="hud-name-row">
                <span class="hud-name">${lang === 'zh' ? f.def.nameZh : f.def.name}</span>
                <span class="hud-item-tag" data-item></span>
              </div>
              <div class="bar-track">
                <div class="bar-dark-hp" data-darkhp style="width:100%"></div>
                <div class="bar-hp" data-hp style="width:100%"></div>
              </div>
              <div class="bar-track mp-track">
                <div class="bar-mp" data-mp style="width:60%"></div>
              </div>
            </div>
          </div>`
        )
        .join('');
    }

    fighters.forEach((f) => {
      const card = container.querySelector(`[data-uid="${f.uid}"]`);
      if (!card) return;
      card.classList.toggle('ko', f.state === 'dead');
      const hpPct = Math.max(0, Math.min(100, (f.hp / f.maxHp) * 100));
      const darkPct = Math.max(0, Math.min(100, (f.darkHp / f.maxHp) * 100));
      const mpPct = Math.max(0, Math.min(100, (f.mp / f.maxMp) * 100));
      card.querySelector('[data-hp]').style.width = `${hpPct.toFixed(1)}%`;
      card.querySelector('[data-darkhp]').style.width = `${darkPct.toFixed(1)}%`;
      card.querySelector('[data-mp]').style.width = `${mpPct.toFixed(1)}%`;
      const itemTag = card.querySelector('[data-item]');
      if (itemTag) {
        itemTag.textContent = f.heldItem ? (lang === 'zh' ? f.heldItem.nameZh : f.heldItem.name) : '';
      }
    });
  }

  showPause(p1Fighter) {
    const lang = this.settings.get('language');
    this.syncPauseLayoutPills();
    if (p1Fighter && this.el.pauseMovelist) {
      this.el.pauseMovelist.innerHTML = `
        <span class="muted-meta">${lang === 'zh' ? p1Fighter.def.nameZh : p1Fighter.def.name} — ${t(lang, 'moveList')}</span>
        <div class="special-list">
          ${p1Fighter.def.specials
            .map(
              (sp) => `
            <div class="special-pill" style="--sp-color:${sp.color}">
              <span>${lang === 'zh' ? sp.nameZh : sp.name}</span>
              <code>${sp.input} (${sp.mpCost} MP)</code>
            </div>`
            )
            .join('')}
        </div>
      `;
    }
    this.el.modalPause.hidden = false;
  }

  hidePause() {
    this.el.modalPause.hidden = true;
  }

  openSettings() {
    this.syncSettingsControls();
    this.el.modalSettings.hidden = false;
  }

  openIosInstallGuide() {
    this.el.modalIos.hidden = false;
  }

  showBanner(text, durationMs = 1700) {
    if (!this.el.arenaBanner) return;
    this.el.arenaBanner.textContent = text;
    this.el.arenaBanner.hidden = false;
    clearTimeout(this.bannerTimer);
    this.bannerTimer = setTimeout(() => {
      this.el.arenaBanner.hidden = true;
    }, durationMs);
  }

  showResult({ subtitle, title, details, primaryLabel, primaryDisabled = false, showLobbyBtn = false, bracketHtml }) {
    this.el.resultSubtitle.textContent = subtitle;
    this.el.resultTitle.textContent = title;
    this.el.resultDetails.textContent = details;
    this.el.btnResultPrimary.textContent = primaryLabel;
    this.el.btnResultPrimary.disabled = Boolean(primaryDisabled);
    if (this.el.btnResultLobby) {
      this.el.btnResultLobby.hidden = !showLobbyBtn;
    }
    if (bracketHtml) {
      this.el.resultBracket.innerHTML = bracketHtml;
      this.el.resultBracket.hidden = false;
    } else {
      this.el.resultBracket.hidden = true;
    }
    this.el.modalResult.hidden = false;
  }

  updateOnlinePing(ms, isConnected = false) {
    if (this.el.hudPingBadge) {
      if (ms === null || ms === undefined) {
        this.el.hudPingBadge.textContent = '--ms';
        this.el.hudPingBadge.className = 'hud-ping-badge';
      } else {
        this.el.hudPingBadge.textContent = `${ms}ms`;
        this.el.hudPingBadge.className = `hud-ping-badge${ms > 160 ? ' bad' : ms > 85 ? ' warn' : ''}`;
      }
    }
    if (isConnected && this.el.onlineStatusPill && this.el.onlineScreen && !this.el.onlineScreen.hidden) {
      const lang = this.settings.get('language');
      this.el.onlineStatusPill.textContent = `${t(lang, 'onlineConnected').toUpperCase()}${ms != null ? ` · ${ms}ms` : ''}`;
    }
  }

  renderOnlineLobby(lobby) {
    const lang = this.settings.get('language');
    const isHost = lobby.role !== 'guest';
    const connected = lobby.netState === 'connected';
    const inRoom = lobby.netState === 'hosting' || lobby.netState === 'joining' || connected;

    // 1. Status pill & text
    if (this.el.onlineStatusPill) {
      const pillText =
        connected
          ? `${t(lang, 'onlineConnected').toUpperCase()}${lobby.pingMs != null ? ` · ${lobby.pingMs}ms` : ''}`
          : lobby.netState === 'hosting'
            ? `HOST · ${lobby.roomCode}`
            : lobby.netState === 'joining'
              ? `JOIN · ${lobby.roomCode}`
              : lobby.netState === 'error'
                ? 'ERROR'
                : 'OFFLINE';
      this.el.onlineStatusPill.textContent = pillText;
      this.el.onlineStatusPill.className = `online-status-pill ${lobby.netState || ''}`;
    }

    if (this.el.onlineStatusText) {
      this.el.onlineStatusText.textContent = lobby.statusDetail || '';
    }

    // 2. Entry vs Active room panel
    if (this.el.onlineEntryControls) this.el.onlineEntryControls.hidden = inRoom;
    if (this.el.onlineActiveRoom) this.el.onlineActiveRoom.hidden = !inRoom;
    if (this.el.onlineRoomCodeDisplay) {
      this.el.onlineRoomCodeDisplay.textContent = lobby.roomCode || '----';
    }

    // 3. Header Primary Action Button (Host: Start Fight / Guest: Ready!)
    if (this.el.onlineActionBtn) {
      if (!connected) {
        this.el.onlineActionBtn.hidden = true;
      } else {
        this.el.onlineActionBtn.hidden = false;
        if (isHost) {
          this.el.onlineActionBtn.textContent = t(lang, 'onlineStartMatch');
          this.el.onlineActionBtn.disabled = false;
        } else {
          this.el.onlineActionBtn.textContent = lobby.guestReady ? t(lang, 'onlineReadyDone') : t(lang, 'onlineReady');
          this.el.onlineActionBtn.disabled = false;
        }
      }
    }

    // 4. Live Versus Matchup Strip
    if (this.el.onlineVsStrip) {
      const hostDef = getFighterById(lobby.hostFighterId || 'davis');
      const guestDef = getFighterById(lobby.guestFighterId || 'firen');
      const hostBadge = connected ? (isHost ? 'YOU · READY' : 'HOST') : (isHost ? 'YOU' : 'HOST');
      const guestBadge = connected
        ? (lobby.guestReady ? t(lang, 'onlineReadyDone') : (!isHost ? 'YOU' : 'CONNECTED'))
        : t(lang, 'onlineWaiting');

      this.el.onlineVsStrip.innerHTML = `
        <div class="online-player-slot ready">
          <img class="online-slot-avatar" src="${this.getPortrait(hostDef)}" alt="${hostDef.name}" />
          <div class="online-slot-info">
            <span class="online-slot-role">${t(lang, 'onlineHostLabel')}</span>
            <strong class="online-slot-name">${lang === 'zh' ? hostDef.nameZh : hostDef.name}</strong>
            <span class="online-slot-badge ok">${hostBadge}</span>
          </div>
        </div>
        <div class="online-vs-badge">${lobby.format === 'coop' ? 'CO-OP' : 'VS'}</div>
        <div class="online-player-slot ${connected ? (lobby.guestReady ? 'ready' : '') : 'waiting'}">
          <img class="online-slot-avatar" src="${this.getPortrait(guestDef)}" alt="${guestDef.name}" />
          <div class="online-slot-info">
            <span class="online-slot-role">${t(lang, 'onlineGuestLabel')}</span>
            <strong class="online-slot-name">${connected ? (lang === 'zh' ? guestDef.nameZh : guestDef.name) : '---'}</strong>
            <span class="online-slot-badge ${connected && lobby.guestReady ? 'ok' : ''}">${guestBadge}</span>
          </div>
        </div>
      `;
    }

    // 5. Match Format pills (Host controls, Guest views live)
    document.querySelectorAll('#online-format-pills .seg-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.oformat === lobby.format);
      btn.disabled = !isHost && connected;
    });

    // 6. Local Fighter Picker Grid
    const unlocked = this.settings.get('unlockBosses');
    const available = FIGHTERS.filter((f) => !f.hidden || unlocked);
    const myFighterId = isHost ? lobby.hostFighterId : lobby.guestFighterId;
    if (this.el.onlineRosterHint) {
      this.el.onlineRosterHint.textContent = `${available.length} / ${FIGHTERS.length}`;
    }
    if (this.el.onlineFighterGrid) {
      this.el.onlineFighterGrid.innerHTML = available
        .map(
          (f) => `
          <button type="button" class="fighter-tile ${f.id === myFighterId ? 'selected' : ''} ${f.category === 'boss' ? 'boss-tile' : ''}" data-ofid="${f.id}">
            <img src="${this.getPortrait(f)}" alt="${f.name}" />
            <strong>${lang === 'zh' ? f.nameZh : f.name}</strong>
          </button>`
        )
        .join('');

      this.el.onlineFighterGrid.querySelectorAll('.fighter-tile').forEach((tile) => {
        tile.addEventListener('click', () => {
          this.cb.onClickSfx?.();
          this.cb.onOnlinePickFighter?.(tile.dataset.ofid);
        });
      });
    }

    // 7. Stage Picker Grid (Host picks, Guest sees live highlight)
    if (this.el.onlineStageHeading) {
      this.el.onlineStageHeading.textContent = !isHost && connected ? t(lang, 'onlineStageHostOnly') : t(lang, 'selectStage');
    }
    if (this.el.onlineStageGrid) {
      this.el.onlineStageGrid.classList.toggle('readonly', !isHost && connected);
      this.el.onlineStageGrid.innerHTML = STAGES.map(
        (st) => `
        <button type="button" class="stage-card ${st.id === lobby.stageId ? 'selected' : ''}" data-osid="${st.id}">
          <img class="stage-thumb" src="${STAGE_THUMBS[st.id] || ''}" alt="${st.name}" />
          <span class="stage-name">${lang === 'zh' ? st.nameZh : st.name}</span>
        </button>`
      ).join('');

      if (isHost || !connected) {
        this.el.onlineStageGrid.querySelectorAll('.stage-card').forEach((card) => {
          card.addEventListener('click', () => {
            this.cb.onClickSfx?.();
            this.cb.onOnlinePickStage?.(card.dataset.osid);
          });
        });
      }
    }
  }
}
