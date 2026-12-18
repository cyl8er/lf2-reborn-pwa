// Unified Keyboard (P1 & P2), Bluetooth/USB Gamepad, Touch, and Classic Secret Code Input Manager

export class InputManager {
  constructor(settings, callbacks = {}) {
    this.settings = settings;
    this.onPauseToggle = callbacks.onPauseToggle || (() => {});
    this.onSecretUnlock = callbacks.onSecretUnlock || (() => {});
    this.onGamepadChange = callbacks.onGamepadChange || (() => {});

    this.keys = new Set();
    this.touchState = this.emptyState();
    this.pendingQuickSkill = -1;
    this.secretBuffer = '';
    this.gamepadConnected = false;
    this.prevPadPause = false;

    this.bindEvents();
  }

  emptyState() {
    return {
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
  }

  bindEvents() {
    window.addEventListener('keydown', (e) => {
      // Ignore typing inside input fields
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;

      const code = e.code;
      this.keys.add(code);

      if (code === 'Escape' || code === 'KeyP') {
        this.onPauseToggle();
      }

      // Quick-special hotkeys 1-4 on keyboard for P1
      if (code === 'Digit1') this.pendingQuickSkill = 0;
      if (code === 'Digit2') this.pendingQuickSkill = 1;
      if (code === 'Digit3') this.pendingQuickSkill = 2;
      if (code === 'Digit4') this.pendingQuickSkill = 3;

      // Classic LF2 secret code detector ("lf2.net")
      if (e.key && e.key.length === 1) {
        this.secretBuffer = (this.secretBuffer + e.key.toLowerCase()).slice(-12);
        if (this.secretBuffer.endsWith('lf2.net')) {
          this.secretBuffer = '';
          this.onSecretUnlock();
        }
      }

      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
        e.preventDefault();
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    window.addEventListener('blur', () => {
      this.keys.clear();
    });

    window.addEventListener('gamepadconnected', (e) => {
      this.gamepadConnected = true;
      this.onGamepadChange(true, e.gamepad?.id || 'Controller');
    });

    window.addEventListener('gamepaddisconnected', () => {
      const pads = navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean) : [];
      this.gamepadConnected = pads.length > 0;
      this.onGamepadChange(this.gamepadConnected, pads[0]?.id || '');
    });
  }

  triggerQuickSkill(index) {
    this.pendingQuickSkill = index;
  }

  vibrate(style = 'light') {
    if (!this.settings.get('haptics')) return;
    if (navigator.vibrate) {
      const ms = style === 'heavy' ? 36 : style === 'medium' ? 18 : 8;
      navigator.vibrate(ms);
    }
    // Also rumble connected gamepad if supported
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const pad = pads && pads[0];
    if (pad?.vibrationActuator?.playEffect) {
      const strong = style === 'heavy' ? 0.65 : style === 'medium' ? 0.35 : 0.14;
      const dur = style === 'heavy' ? 120 : style === 'medium' ? 70 : 35;
      pad.vibrationActuator.playEffect('dual-rumble', {
        duration: dur,
        strongMagnitude: strong,
        weakMagnitude: strong * 0.6,
      }).catch(() => {});
    }
  }

  pollP1() {
    const k = this.keys;
    const t = this.touchState;
    const state = {
      left: k.has('KeyA') || k.has('ArrowLeft') || t.left,
      right: k.has('KeyD') || k.has('ArrowRight') || t.right,
      up: k.has('KeyW') || k.has('ArrowUp') || t.up,
      down: k.has('KeyS') || k.has('ArrowDown') || t.down,
      attack: k.has('KeyF') || k.has('KeyJ') || k.has('KeyZ') || t.attack,
      jump: k.has('KeyG') || k.has('KeyK') || k.has('Space') || k.has('KeyX') || t.jump,
      defend: k.has('KeyH') || k.has('KeyL') || k.has('KeyC') || t.defend,
      run: k.has('ShiftLeft') || k.has('ShiftRight') || t.run,
      quickSkill: this.pendingQuickSkill,
    };
    this.pendingQuickSkill = -1;

    // Merge Gamepad 0 (Xbox / DualSense / Backbone / MFi)
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const pad = pads && pads[0];
    if (pad) {
      const ax = pad.axes[0] || 0;
      const ay = pad.axes[1] || 0;
      const b = pad.buttons;

      if (ax < -0.28 || b[14]?.pressed) state.left = true;
      if (ax > 0.28 || b[15]?.pressed) state.right = true;
      if (ay < -0.28 || b[12]?.pressed) state.up = true;
      if (ay > 0.28 || b[13]?.pressed) state.down = true;
      if (Math.hypot(ax, ay) > 0.85) state.run = true;

      if (b[0]?.pressed || b[2]?.pressed) state.attack = true; // A / X / Square / Cross
      if (b[1]?.pressed) state.jump = true;                    // B / Circle
      if (b[3]?.pressed || b[4]?.pressed) state.defend = true; // Y / Triangle / L1
      if (b[5]?.pressed) state.run = true;                     // R1 Sprint

      // Triggers & Shoulder quick skills
      if (b[6]?.pressed) state.quickSkill = 0;
      if (b[7]?.pressed) state.quickSkill = 1;

      const pauseNow = Boolean(b[9]?.pressed);
      if (pauseNow && !this.prevPadPause) {
        this.onPauseToggle();
      }
      this.prevPadPause = pauseNow;
    }

    return state;
  }

  pollP2() {
    const k = this.keys;
    const state = {
      left: k.has('ArrowLeft'),
      right: k.has('ArrowRight'),
      up: k.has('ArrowUp'),
      down: k.has('ArrowDown'),
      attack: k.has('Numpad1') || k.has('KeyU'),
      jump: k.has('Numpad2') || k.has('KeyI'),
      defend: k.has('Numpad3') || k.has('KeyO'),
      run: k.has('Numpad0'),
      quickSkill: -1,
    };

    // Merge Gamepad 1 if a second controller is paired
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const pad = pads && pads[1];
    if (pad) {
      const ax = pad.axes[0] || 0;
      const ay = pad.axes[1] || 0;
      const b = pad.buttons;
      if (ax < -0.28 || b[14]?.pressed) state.left = true;
      if (ax > 0.28 || b[15]?.pressed) state.right = true;
      if (ay < -0.28 || b[12]?.pressed) state.up = true;
      if (ay > 0.28 || b[13]?.pressed) state.down = true;
      if (b[0]?.pressed || b[2]?.pressed) state.attack = true;
      if (b[1]?.pressed) state.jump = true;
      if (b[3]?.pressed || b[4]?.pressed) state.defend = true;
      if (b[5]?.pressed) state.run = true;
    }
    return state;
  }
}
