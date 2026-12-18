// Cross-platform PWA service worker registration, install prompt & Wake Lock

export class PwaManager {
  constructor(onInstallStateChange = () => {}) {
    this.deferredPrompt = null;
    this.wakeLock = null;
    this.onInstallStateChange = onInstallStateChange;

    this.isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      window.navigator.standalone === true;

    this.isIos = /iphone|ipad|ipod/i.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

    this.init();
  }

  init() {
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js').catch(() => {});
      });
    }

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      this.deferredPrompt = e;
      this.onInstallStateChange(this.getInstallStatus());
    });

    window.addEventListener('appinstalled', () => {
      this.deferredPrompt = null;
      this.isStandalone = true;
      this.onInstallStateChange(this.getInstallStatus());
    });

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && this.wantWakeLock) {
        this.requestWakeLock();
      }
    });
  }

  getInstallStatus() {
    if (this.isStandalone) return 'installed';
    if (this.deferredPrompt) return 'prompt';
    if (this.isIos) return 'ios-guide';
    return 'available';
  }

  async triggerInstall() {
    if (this.deferredPrompt) {
      this.deferredPrompt.prompt();
      const { outcome } = await this.deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        this.deferredPrompt = null;
      }
      this.onInstallStateChange(this.getInstallStatus());
      return outcome;
    }
    return this.isIos ? 'ios-guide' : 'manual';
  }

  async requestWakeLock() {
    this.wantWakeLock = true;
    try {
      if ('wakeLock' in navigator && !this.wakeLock) {
        this.wakeLock = await navigator.wakeLock.request('screen');
        this.wakeLock.addEventListener('release', () => {
          this.wakeLock = null;
        });
      }
    } catch {
      // Ignore unsupported or denied wake lock
    }
  }

  releaseWakeLock() {
    this.wantWakeLock = false;
    if (this.wakeLock) {
      this.wakeLock.release().catch(() => {});
      this.wakeLock = null;
    }
  }
}
