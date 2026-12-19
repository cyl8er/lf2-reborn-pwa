// Multi-touch Pointer Events controller with:
// - Floating Mushroom Analog Stick (dynamic touchdown origin + auto-sprint outer ring)
// - Classic 8-Way D-Pad
// - Radial 4-Way Flick "SP" Special Wheel (effortless one-thumb special moves!)
// - Sequential Tap-D Armed Ring indicator on A & J
// - Optional One-Tap Quick-Special Ribbon

const WHEEL_DIRS = [
  { key: 'right', idx: 0, arrow: '→' },
  { key: 'up', idx: 1, arrow: '↑' },
  { key: 'down', idx: 2, arrow: '↓' },
  { key: 'left', idx: 3, arrow: '←' },
];

export class TouchController {
  constructor(rootEl, inputManager, settings, onInteract = () => {}) {
    this.root = rootEl;
    this.input = inputManager;
    this.settings = settings;
    this.onInteract = onInteract;

    this.stickPointerId = null;
    this.stickOrigin = { x: 0, y: 0 };
    this.dpadPointerId = null;
    this.spPointerId = null;
    this.spOrigin = { x: 0, y: 0 };
    this.spSelectedIdx = 0;
    this.spDragged = false;
    this.activeFighter = null;

    this.activeButtonPointers = new Map();

    this.stickZone = rootEl.querySelector('#touch-stick-zone');
    this.stickBase = rootEl.querySelector('#touch-stick-base');
    this.stickKnob = rootEl.querySelector('#touch-stick-knob');
    this.dpadZone = rootEl.querySelector('#touch-dpad-zone');
    this.quickBar = rootEl.querySelector('#touch-quick-skills');
    this.spBtn = rootEl.querySelector('#btn-touch-sp');
    this.spWheel = rootEl.querySelector('#sp-radial-wheel');
    this.atkBtn = rootEl.querySelector('.btn-attack');
    this.jmpBtn = rootEl.querySelector('.btn-jump');

    this.bindStick();
    this.bindDpad();
    this.bindActionButtons();
    this.bindRadialSpecial();
    this.syncStyle();

    this.settings.onChange((key) => {
      if (key === 'movePadStyle' || key === 'quickSkills' || key === '*') {
        this.syncStyle();
      }
    });
  }

  syncStyle() {
    const padStyle = this.settings.get('movePadStyle') || 'stick';
    const showQuick = this.settings.get('quickSkills') !== false;
    if (this.stickZone) this.stickZone.hidden = padStyle !== 'stick';
    if (this.dpadZone) this.dpadZone.hidden = padStyle !== 'dpad';
    if (this.quickBar) this.quickBar.hidden = !showQuick;
  }

  bindStick() {
    if (!this.stickZone) return;

    const resetStick = () => {
      this.stickPointerId = null;
      this.input.touchState.left = false;
      this.input.touchState.right = false;
      this.input.touchState.up = false;
      this.input.touchState.down = false;
      this.input.touchState.run = false;
      if (this.stickKnob) {
        this.stickKnob.style.transform = 'translate3d(0px, 0px, 0)';
      }
      if (this.stickBase) {
        this.stickBase.style.transform = 'translate3d(0px, 0px, 0)';
        this.stickBase.classList.remove('active', 'sprinting');
      }
    };

    const updateStick = (clientX, clientY) => {
      const dx = clientX - this.stickOrigin.x;
      const dy = clientY - this.stickOrigin.y;
      const maxR = 46;
      const dist = Math.hypot(dx, dy);
      const clampedDist = Math.min(dist, maxR);
      const angle = Math.atan2(dy, dx);
      const nx = dist > 0 ? Math.cos(angle) * clampedDist : 0;
      const ny = dist > 0 ? Math.sin(angle) * clampedDist : 0;

      if (this.stickKnob) {
        this.stickKnob.style.transform = `translate3d(${nx.toFixed(1)}px, ${ny.toFixed(1)}px, 0)`;
      }

      const dead = 10;
      this.input.touchState.left = dx < -dead;
      this.input.touchState.right = dx > dead;
      this.input.touchState.up = dy < -dead * 1.15;
      this.input.touchState.down = dy > dead * 1.15;

      const autoRun = this.settings.get('autoRunEdge') !== false;
      const sprinting = autoRun && Math.abs(dx) > maxR * 0.72;
      this.input.touchState.run = sprinting;
      this.stickBase?.classList.toggle('sprinting', sprinting);
    };

    this.stickZone.addEventListener('pointerdown', (e) => {
      if (this.stickPointerId !== null) return;
      e.preventDefault();
      this.onInteract();
      this.stickPointerId = e.pointerId;
      this.stickZone.setPointerCapture(e.pointerId);

      // Dynamic floating origin: gently recenter base toward where thumb lands (clamped ±24px)
      const zoneRect = this.stickZone.getBoundingClientRect();
      const centerX = zoneRect.left + zoneRect.width * 0.5;
      const centerY = zoneRect.top + zoneRect.height * 0.5;
      const shiftX = Math.max(-24, Math.min(24, e.clientX - centerX));
      const shiftY = Math.max(-24, Math.min(24, e.clientY - centerY));

      if (this.stickBase) {
        this.stickBase.style.transform = `translate3d(${shiftX.toFixed(1)}px, ${shiftY.toFixed(1)}px, 0)`;
        this.stickBase.classList.add('active');
      }
      this.stickOrigin = { x: centerX + shiftX, y: centerY + shiftY };
      updateStick(e.clientX, e.clientY);
    });

    this.stickZone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.stickPointerId) return;
      e.preventDefault();
      updateStick(e.clientX, e.clientY);
    });

    this.stickZone.addEventListener('pointerup', (e) => {
      if (e.pointerId !== this.stickPointerId) return;
      resetStick();
    });
    this.stickZone.addEventListener('pointercancel', (e) => {
      if (e.pointerId !== this.stickPointerId) return;
      resetStick();
    });
  }

  bindDpad() {
    if (!this.dpadZone) return;

    const resetDpad = () => {
      this.dpadPointerId = null;
      this.input.touchState.left = false;
      this.input.touchState.right = false;
      this.input.touchState.up = false;
      this.input.touchState.down = false;
      this.dpadZone.querySelectorAll('.dpad-arm').forEach((el) => el.classList.remove('pressed'));
    };

    const updateDpad = (clientX, clientY) => {
      const rect = this.dpadZone.getBoundingClientRect();
      const cx = rect.left + rect.width * 0.5;
      const cy = rect.top + rect.height * 0.5;
      const dx = clientX - cx;
      const dy = clientY - cy;
      const dead = 14;

      const left = dx < -dead;
      const right = dx > dead;
      const up = dy < -dead;
      const down = dy > dead;

      this.input.touchState.left = left;
      this.input.touchState.right = right;
      this.input.touchState.up = up;
      this.input.touchState.down = down;

      this.dpadZone.querySelector('[data-dir="left"]')?.classList.toggle('pressed', left);
      this.dpadZone.querySelector('[data-dir="right"]')?.classList.toggle('pressed', right);
      this.dpadZone.querySelector('[data-dir="up"]')?.classList.toggle('pressed', up);
      this.dpadZone.querySelector('[data-dir="down"]')?.classList.toggle('pressed', down);
    };

    this.dpadZone.addEventListener('pointerdown', (e) => {
      if (this.dpadPointerId !== null) return;
      e.preventDefault();
      this.onInteract();
      this.dpadPointerId = e.pointerId;
      this.dpadZone.setPointerCapture(e.pointerId);
      updateDpad(e.clientX, e.clientY);
      this.input.vibrate('light');
    });

    this.dpadZone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.dpadPointerId) return;
      e.preventDefault();
      updateDpad(e.clientX, e.clientY);
    });

    this.dpadZone.addEventListener('pointerup', (e) => {
      if (e.pointerId !== this.dpadPointerId) return;
      resetDpad();
    });
    this.dpadZone.addEventListener('pointercancel', (e) => {
      if (e.pointerId !== this.dpadPointerId) return;
      resetDpad();
    });
  }

  bindActionButtons() {
    const buttons = this.root.querySelectorAll('[data-touch-action]');
    const syncActionFlags = () => {
      const held = new Set(this.activeButtonPointers.values());
      this.input.touchState.attack = held.has('attack');
      this.input.touchState.jump = held.has('jump');
      this.input.touchState.defend = held.has('defend');
      if (held.has('run')) this.input.touchState.run = true;
      else if (this.stickPointerId === null) this.input.touchState.run = false;
    };

    buttons.forEach((btn) => {
      const action = btn.dataset.touchAction;
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.onInteract();
        btn.setPointerCapture(e.pointerId);
        btn.classList.add('pressed');
        this.activeButtonPointers.set(e.pointerId, action);
        syncActionFlags();
        this.input.vibrate('light');
      });

      const release = (e) => {
        if (!this.activeButtonPointers.has(e.pointerId)) return;
        this.activeButtonPointers.delete(e.pointerId);
        btn.classList.remove('pressed');
        syncActionFlags();
      };

      btn.addEventListener('pointerup', release);
      btn.addEventListener('pointercancel', release);
    });
  }

  // === EFFORTLESS 4-WAY RADIAL FLICK "SP" SPECIAL WHEEL ===
  // Tap SP -> Primary Special (idx 0)
  // Hold & Flick SP Right / Up / Down / Left -> Instant cast of any of the 4 Hero Specials!
  bindRadialSpecial() {
    if (!this.spBtn || !this.spWheel) return;

    const highlightSlice = (idx) => {
      if (this.spSelectedIdx !== idx) {
        this.spSelectedIdx = idx;
        this.input.vibrate('light');
      }
      this.spWheel.querySelectorAll('.sp-slice').forEach((el) => {
        el.classList.toggle('active', Number(el.dataset.sliceIdx) === idx);
      });
    };

    const closeWheel = (fire) => {
      this.spPointerId = null;
      this.spBtn.classList.remove('pressed', 'wheel-open');
      this.spWheel.hidden = true;
      if (fire && this.spSelectedIdx >= 0) {
        this.input.triggerQuickSkill(this.spSelectedIdx);
        this.input.vibrate('medium');
      }
    };

    this.spBtn.addEventListener('pointerdown', (e) => {
      if (this.spPointerId !== null) return;
      e.preventDefault();
      this.onInteract();
      this.spPointerId = e.pointerId;
      this.spBtn.setPointerCapture(e.pointerId);
      this.spOrigin = { x: e.clientX, y: e.clientY };
      this.spDragged = false;
      this.spSelectedIdx = 0;

      this.spBtn.classList.add('pressed', 'wheel-open');
      this.spWheel.hidden = false;
      highlightSlice(0);
    });

    this.spBtn.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.spPointerId) return;
      e.preventDefault();
      const dx = e.clientX - this.spOrigin.x;
      const dy = e.clientY - this.spOrigin.y;
      const dist = Math.hypot(dx, dy);

      if (dist >= 12) {
        this.spDragged = true;
        // Pick cardinal flick direction (Right=0, Up=1, Down=2, Left=3)
        if (Math.abs(dx) >= Math.abs(dy)) {
          highlightSlice(dx >= 0 ? 0 : 3);
        } else {
          highlightSlice(dy < 0 ? 1 : 2);
        }
      } else {
        highlightSlice(0);
      }
    });

    this.spBtn.addEventListener('pointerup', (e) => {
      if (e.pointerId !== this.spPointerId) return;
      closeWheel(true);
    });

    this.spBtn.addEventListener('pointercancel', (e) => {
      if (e.pointerId !== this.spPointerId) return;
      closeWheel(false);
    });
  }

  renderQuickSkills(fighter, lang) {
    if (!fighter) return;
    this.activeFighter = fighter;
    const specials = fighter.def.specials || [];
    const layout = document.documentElement.dataset.layout || 'standard';
    const isSplitDeck = layout === 'portrait-deck' || layout === 'duo-tabletop';

    // 1. Update sequential D-Armed golden ring on A & J buttons
    const armed = fighter.specialArmTimer > 0;
    this.atkBtn?.classList.toggle('sp-armed', armed);
    this.jmpBtn?.classList.toggle('sp-armed', armed);

    // 2. Update Bottom-Edge SP Flick Strip & readiness
    if (this.spBtn) {
      this.spBtn.hidden = specials.length === 0;
    }
    if (this.spWheel && specials.length > 0) {
      if (this.spWheel.dataset.fighterId !== fighter.id || this.spWheel.dataset.lang !== lang) {
        this.spWheel.dataset.fighterId = fighter.id;
        this.spWheel.dataset.lang = lang;
        this.spWheel.innerHTML = WHEEL_DIRS.map((dir) => {
          const sp = specials[dir.idx];
          if (!sp) return '';
          const label = lang === 'zh' ? sp.nameZh : sp.name;
          return `
            <div class="sp-slice sp-dir-${dir.key}" data-slice-idx="${dir.idx}" style="--slice-color:${sp.color}">
              <span class="sp-slice-arrow">${dir.arrow}</span>
              <span class="sp-slice-name">${label}</span>
              <span class="sp-slice-mp">${sp.mpCost}</span>
            </div>`;
        }).join('');
      }
      const anyReady = specials.some((sp) => fighter.mp >= sp.mpCost);
      this.spBtn?.classList.toggle('ready', anyReady);
      this.spWheel.querySelectorAll('.sp-slice').forEach((el) => {
        const idx = Number(el.dataset.sliceIdx);
        const sp = specials[idx];
        if (sp) el.classList.toggle('ready', fighter.mp >= sp.mpCost);
      });
    }

    // 3. Quick-Special Ribbon ONLY in Split Deck (portrait-deck / duo-tabletop) so overlay battle view is 100% unobstructed!
    if (this.quickBar) {
      const showQuick = isSplitDeck && this.settings.get('quickSkills') !== false && specials.length > 0;
      this.quickBar.hidden = !showQuick;
      if (showQuick) {
        if (this.quickBar.dataset.fighterId !== fighter.id || this.quickBar.dataset.lang !== lang) {
          this.quickBar.dataset.fighterId = fighter.id;
          this.quickBar.dataset.lang = lang;
          this.quickBar.style.gridTemplateColumns = `repeat(${Math.min(5, specials.length)}, minmax(0, 1fr))`;
          this.quickBar.innerHTML = specials
            .map(
              (sp, idx) => `
              <button class="quick-skill-btn" type="button" data-skill-idx="${idx}" style="--skill-color:${sp.color}">
                <span class="qs-name">${lang === 'zh' ? sp.nameZh : sp.name}</span>
                <span class="qs-meta">${sp.input} · ${sp.mpCost}</span>
              </button>`
            )
            .join('');

          this.quickBar.querySelectorAll('.quick-skill-btn').forEach((btn) => {
            btn.addEventListener('pointerdown', (e) => {
              e.preventDefault();
              this.onInteract();
              const idx = Number(btn.dataset.skillIdx);
              this.input.triggerQuickSkill(idx);
              btn.classList.add('pressed');
              setTimeout(() => btn.classList.remove('pressed'), 140);
            });
          });
        }

        const btns = this.quickBar.querySelectorAll('.quick-skill-btn');
        specials.forEach((sp, idx) => {
          const btn = btns[idx];
          if (!btn) return;
          const ready = fighter.mp >= sp.mpCost;
          btn.classList.toggle('ready', ready);
          btn.disabled = !ready;
        });
      }
    }
  }
}
