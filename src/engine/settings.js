const STORAGE_KEY = 'lf2_reborn_settings_v1';

export const DEFAULT_SETTINGS = {
  // Display & iPhone Duo
  smoothMotion: true,       // 60/120Hz ProMotion interpolation over 30Hz deterministic logic
  renderFilter: 'smooth',   // 'crisp' | 'smooth' | 'soft'
  shadows: true,
  screenShake: true,
  showFps: false,
  showHitboxes: false,
  duoLayoutMode: 'auto',    // 'auto' | 'standard' | 'unfolded' | 'tabletop' | 'portrait'
  highContrast: false,

  // Controls & Touch
  movePadStyle: 'stick',    // 'stick' | 'dpad'
  autoRunEdge: true,
  quickSkills: true,
  touchVisibility: 'auto',  // 'auto' | 'always' | 'hidden'
  touchOpacity: 0.82,
  touchScale: 1.0,
  leftHanded: false,
  haptics: true,

  // Audio
  masterVolume: 0.75,
  sfxVolume: 0.85,
  bgmVolume: 0.45,

  // Gameplay & i18n
  language: 'en',           // 'en' | 'zh'
  difficulty: 'normal',     // 'easy' | 'normal' | 'difficult' | 'crazy'
  unlockBosses: false,
};

export class SettingsManager {
  constructor() {
    this.data = { ...DEFAULT_SETTINGS };
    this.listeners = new Set();
    this.load();
  }

  load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        this.data = { ...DEFAULT_SETTINGS, ...parsed };
      } else {
        // Auto-detect Traditional Chinese locale if user prefers zh-HK / zh-TW
        const navLang = (navigator.language || '').toLowerCase();
        if (navLang.startsWith('zh')) {
          this.data.language = 'zh';
        }
      }
    } catch {
      this.data = { ...DEFAULT_SETTINGS };
    }
  }

  save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
    } catch {
      // Ignore storage quota / private mode failures
    }
  }

  get(key) {
    return this.data[key];
  }

  set(key, value) {
    if (this.data[key] === value) return;
    this.data[key] = value;
    this.save();
    this.emit(key, value);
  }

  update(patch) {
    Object.assign(this.data, patch);
    this.save();
    this.emit('*', this.data);
  }

  onChange(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit(key, value) {
    for (const fn of this.listeners) {
      fn(key, value, this.data);
    }
  }
}
