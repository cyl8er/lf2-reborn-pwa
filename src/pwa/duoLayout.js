// iPhone Duo, Foldable, iOS & Android adaptive layout intelligence

export class DuoLayoutManager {
  constructor(settings, onLayoutChange = () => {}) {
    this.settings = settings;
    this.onLayoutChange = onLayoutChange;
    this.currentLayout = 'standard';
    this.deviceBadge = 'Desktop';

    this.boundUpdate = () => this.evaluate();
    window.addEventListener('resize', this.boundUpdate);
    window.addEventListener('orientationchange', this.boundUpdate);

    if (navigator.devicePosture && navigator.devicePosture.addEventListener) {
      navigator.devicePosture.addEventListener('change', this.boundUpdate);
    }

    this.settings.onChange((key) => {
      if (key === 'duoLayoutMode' || key === 'leftHanded' || key === 'touchVisibility' || key === 'touchOpacity' || key === 'touchScale' || key === '*') {
        this.evaluate();
      }
    });

    this.evaluate();
    this.installZoomGuard();
  }

  // Prevents iOS Safari / iPhone Duo / Android double-tap zoom & stuck pinch-zoom everywhere
  installZoomGuard() {
    if (window.__lf2ZoomGuardInstalled) return;
    window.__lf2ZoomGuardInstalled = true;

    const block = (e) => {
      if (e.cancelable) e.preventDefault();
    };

    // 1. Block iOS WebKit native pinch/rotate gestures
    document.addEventListener('gesturestart', block, { passive: false });
    document.addEventListener('gesturechange', block, { passive: false });
    document.addEventListener('gestureend', block, { passive: false });

    // 2. Block browser double-click zoom
    document.addEventListener('dblclick', block, { passive: false });

    // 3. Block multi-finger pinch zoom outside the touch gamepad (where multi-touch is handled by Pointer Events)
    document.addEventListener(
      'touchstart',
      (e) => {
        if (e.touches.length > 1 && !e.target.closest('#touch-layer')) {
          block(e);
        }
      },
      { passive: false }
    );
    document.addEventListener(
      'touchmove',
      (e) => {
        if (e.touches.length > 1 || (e.scale !== undefined && e.scale !== 1)) {
          block(e);
        }
      },
      { passive: false }
    );

    // 4. Block iOS Safari rapid double-tap-to-zoom anywhere while preserving crisp button taps!
    let lastTouchEnd = 0;
    let touchStartPos = { x: 0, y: 0 };
    document.addEventListener(
      'touchstart',
      (e) => {
        if (e.touches.length === 1) {
          touchStartPos = { x: e.touches[0].clientX, y: e.touches[0].clientY };
        }
      },
      { passive: true }
    );

    document.addEventListener(
      'touchend',
      (e) => {
        const now = performance.now();
        const dt = now - lastTouchEnd;
        lastTouchEnd = now;

        // Ignore native form controls so typing/sliders stay normal
        const target = e.target;
        if (!target || target.closest('input, select, textarea')) return;

        // Always prevent browser double-tap zoom on rapid consecutive taps (< 380ms)
        if (dt > 0 && dt <= 380) {
          block(e);
          // If the user rapidly tapped a non-gameplay UI button, forward click so menus never feel unresponsive
          const t0 = e.changedTouches?.[0];
          const moved = t0 ? Math.hypot(t0.clientX - touchStartPos.x, t0.clientY - touchStartPos.y) : 0;
          if (moved < 14 && !target.closest('#touch-layer')) {
            const btn = target.closest('button, a, label');
            if (btn && typeof btn.click === 'function') {
              btn.click();
            }
          }
        }
      },
      { passive: false }
    );

    // 5. Block desktop Ctrl+Wheel accidental zoom
    document.addEventListener(
      'wheel',
      (e) => {
        if (e.ctrlKey) block(e);
      },
      { passive: false }
    );
  }

  isTouchCapable() {
    return (
      'ontouchstart' in window ||
      navigator.maxTouchPoints > 0 ||
      window.matchMedia('(pointer: coarse)').matches
    );
  }

  detectHardwarePosture() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const minDim = Math.min(w, h);
    const maxDim = Math.max(w, h);
    const ratio = w / Math.max(1, h);
    const isPortrait = h > w;

    // 1. Native Foldable / Viewport Segments API (iPhone Duo tabletop / dual-screen fold)
    const verticalSegments = window.matchMedia?.('(vertical-viewport-segments: 2)')?.matches;
    const horizontalSegments = window.matchMedia?.('(horizontal-viewport-segments: 2)')?.matches;
    const postureFolded = navigator.devicePosture?.type === 'folded';

    if (verticalSegments || (postureFolded && isPortrait)) {
      return { layout: 'duo-tabletop', badge: 'iPhone Duo Tabletop' };
    }
    if (horizontalSegments || postureFolded) {
      return { layout: 'duo-unfolded', badge: 'iPhone Duo Dual' };
    }

    // 2. iPhone Duo Unfolded inner 7.6" display (~890x626 CSS px landscape / ~626x890 portrait, ~14.2:10)
    const isDuoUnfoldedAspect =
      minDim >= 560 && minDim <= 760 && maxDim >= 800 && maxDim <= 1024 && Math.abs(maxDim / minDim - 1.42) < 0.2;
    if (isDuoUnfoldedAspect) {
      if (isPortrait) {
        return { layout: 'duo-tabletop', badge: 'iPhone Duo 7.6" Split' };
      }
      return { layout: 'duo-unfolded', badge: 'iPhone Duo 7.6" Wide' };
    }

    // 3. iPhone Duo Folded outer 5.4" (~466x678) or standard phone Portrait -> Split Deck (no thumb occlusion!)
    if (isPortrait && w <= 760) {
      const isDuoFolded = w >= 430 && w <= 490 && h >= 620 && h <= 730;
      return {
        layout: 'portrait-deck',
        badge: isDuoFolded ? 'iPhone Duo 5.4" Folded' : 'Mobile Portrait Deck',
      };
    }

    // 4. Landscape phone / tablet / desktop
    if (this.isTouchCapable() && maxDim <= 1024) {
      return { layout: 'standard', badge: 'Mobile Landscape' };
    }

    return { layout: 'standard', badge: 'Desktop / Wide' };
  }

  evaluate() {
    const mode = this.settings.get('duoLayoutMode') || 'auto';
    let layout = 'standard';
    let badge = 'Desktop';

    if (mode === 'auto') {
      const detected = this.detectHardwarePosture();
      layout = detected.layout;
      badge = detected.badge;
    } else if (mode === 'unfolded') {
      layout = 'duo-unfolded';
      badge = 'iPhone Duo Wide';
    } else if (mode === 'tabletop') {
      layout = 'duo-tabletop';
      badge = 'iPhone Duo Tabletop';
    } else if (mode === 'portrait') {
      layout = 'portrait-deck';
      badge = 'Split Deck';
    } else {
      layout = 'standard';
      badge = 'Full Screen';
    }

    const root = document.documentElement;
    root.dataset.layout = layout;
    root.dataset.handed = this.settings.get('leftHanded') ? 'left' : 'right';

    // Touch control visibility logic
    const touchVis = this.settings.get('touchVisibility') || 'auto';
    const isDeckLayout = layout === 'duo-tabletop' || layout === 'portrait-deck';
    const showTouch =
      touchVis === 'always' ||
      isDeckLayout ||
      (touchVis === 'auto' && this.isTouchCapable());
    root.dataset.touchVisible = showTouch ? 'true' : 'false';

    // CSS custom properties for user touch preferences
    root.style.setProperty('--touch-opacity', String(this.settings.get('touchOpacity') ?? 0.82));
    root.style.setProperty('--touch-scale', String(this.settings.get('touchScale') ?? 1.0));

    const changed = layout !== this.currentLayout || badge !== this.deviceBadge;
    this.currentLayout = layout;
    this.deviceBadge = badge;

    if (changed) {
      this.onLayoutChange(layout, badge);
    }
  }
}
