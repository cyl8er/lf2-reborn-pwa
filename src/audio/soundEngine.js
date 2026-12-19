// Authentic Original Little Fighter 2 Audio Engine
// Decodes original LF2 .m4a SFX via Web Audio API for zero-latency polyphonic playback on iOS & Android,
// plus streams the original LF2 main.m4a BGM theme with live Master/SFX/BGM volume control.

const SFX_MAP = {
  // Core melee & movement
  hit: ['./assets/music/001.m4a'],
  heavyHit: ['./assets/music/006.m4a'],
  bladeHit: ['./assets/music/032.m4a', './assets/music/033.m4a'],
  swing: ['./assets/music/007.m4a'],
  weaponSwing: ['./assets/music/008.m4a'],
  step1: ['./assets/music/003.m4a'],
  step2: ['./assets/music/004.m4a'],
  jump: ['./assets/music/017.m4a'],
  whoosh: ['./assets/music/017.m4a'],
  land: ['./assets/music/012.m4a'],
  thud: ['./assets/music/012.m4a'],
  block: ['./assets/music/011.m4a'],
  guardBreak: ['./assets/music/020.m4a'],
  pickup: ['./assets/music/009.m4a'],
  drink: ['./assets/music/042.m4a'],

  // Authentic character & elemental special SFX
  special: ['./assets/music/018.m4a', './assets/music/019.m4a'],
  energy: ['./assets/music/048.m4a'],
  woodyBlast: ['./assets/music/047.m4a'],
  dashSpecial: ['./assets/music/045.m4a'],
  slashWave: ['./assets/music/043.m4a'],
  fire: ['./assets/music/067.m4a'],
  fireHit: ['./assets/music/070.m4a', './assets/music/071.m4a'],
  explosion: ['./assets/music/071.m4a', './assets/music/020.m4a'],
  ice: ['./assets/music/064.m4a'],
  iceHit: ['./assets/music/065.m4a', './assets/music/066.m4a'],
  iceSword: ['./assets/music/074.m4a'],
  whirlwind: ['./assets/music/005.m4a'],
  arrow: ['./assets/music/024.m4a'],
  shuriken: ['./assets/music/028.m4a', './assets/music/029.m4a'],
  flute: ['./assets/music/101.m4a'],
  flute2: ['./assets/music/057.m4a'],
  flute3: ['./assets/music/058.m4a'],
  shockwave: ['./assets/music/044.m4a', './assets/music/045.m4a'],
  shield: ['./assets/music/052.m4a'],
  heal: ['./assets/music/049.m4a'],
  vanish: ['./assets/music/061.m4a'],
  clone: ['./assets/music/062.m4a'],
  darkOrb: ['./assets/music/091.m4a'],
  laser: ['./assets/music/086.m4a'],

  // Match & UI chimes
  ko: ['./assets/music/006.m4a'],
  go: ['./assets/music/m_pass.m4a'],
  victory: ['./assets/music/m_end.m4a'],
  uiClick: ['./assets/music/m_ok.m4a'],
  uiBack: ['./assets/music/m_cancel.m4a'],
  uiJoin: ['./assets/music/m_join.m4a'],
};

const CORE_PRELOAD = [
  'hit', 'heavyHit', 'swing', 'weaponSwing', 'block', 'jump', 'land',
  'pickup', 'drink', 'fire', 'ice', 'iceHit', 'explosion', 'energy',
  'special', 'heal', 'uiClick', 'victory', 'go',
];

export class SoundEngine {
  constructor(settings) {
    this.settings = settings;
    this.ctx = null;
    this.buffers = new Map();     // url -> AudioBuffer
    this.loading = new Map();     // url -> Promise
    this.preloaded = false;
    this.bgmAudio = null;
    this.bgmStarted = false;

    this.settings.onChange((key) => {
      if (key === 'masterVolume' || key === 'bgmVolume' || key === '*') {
        this.syncBgmVolume();
      }
    });
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.preloaded && this.ctx) {
      this.preloaded = true;
      this.preloadCoreSfx();
    }
  }

  preloadCoreSfx() {
    const urls = new Set();
    for (const key of CORE_PRELOAD) {
      for (const u of SFX_MAP[key] || []) urls.add(u);
    }
    // Load sequentially in small batches so mobile / proxy connections stay smooth
    const list = [...urls];
    let idx = 0;
    const worker = async () => {
      while (idx < list.length) {
        const u = list[idx++];
        await this.loadBuffer(u);
      }
    };
    for (let i = 0; i < 3; i++) worker();
  }

  async loadBuffer(url) {
    if (!this.ctx) return null;
    if (this.buffers.has(url)) return this.buffers.get(url);
    if (this.loading.has(url)) return this.loading.get(url);

    const p = fetch(url)
      .then((r) => (r.ok ? r.arrayBuffer() : null))
      .then((ab) => (ab && this.ctx ? this.ctx.decodeAudioData(ab.slice(0)) : null))
      .then((buf) => {
        if (buf) this.buffers.set(url, buf);
        this.loading.delete(url);
        return buf;
      })
      .catch(() => {
        this.loading.delete(url);
        return null;
      });

    this.loading.set(url, p);
    return p;
  }

  getSfxGain() {
    return (this.settings.get('masterVolume') ?? 0.75) * (this.settings.get('sfxVolume') ?? 0.85);
  }

  getBgmGain() {
    return (this.settings.get('masterVolume') ?? 0.75) * (this.settings.get('bgmVolume') ?? 0.45);
  }

  play(name) {
    if (!this.ctx) return;
    const vol = this.getSfxGain();
    if (vol <= 0.01) return;

    const candidates = SFX_MAP[name];
    if (candidates && candidates.length > 0) {
      const url = candidates[Math.floor(Math.random() * candidates.length)];
      const buf = this.buffers.get(url);
      if (buf) {
        this.playBuffer(buf, vol);
        return;
      }
      // Queue async decode so next call is 0ms instant, and play tiny fallback now
      this.loadBuffer(url).then((decoded) => {
        if (decoded && (name === 'victory' || name === 'go' || name === 'uiClick')) {
          this.playBuffer(decoded, this.getSfxGain());
        }
      });
    }

    this.playSynthFallback(name, vol);
  }

  playBuffer(buf, vol) {
    if (!this.ctx || !buf) return;
    try {
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const gain = this.ctx.createGain();
      gain.gain.value = Math.min(1.0, vol);
      src.connect(gain);
      gain.connect(this.ctx.destination);
      src.start(0);
    } catch {
      // Ignore audio node errors when tab is backgrounded
    }
  }

  startBgm() {
    if (!this.bgmAudio) {
      this.bgmAudio = new Audio('./assets/music/bgm/main.m4a');
      this.bgmAudio.loop = true;
      this.bgmAudio.preload = 'auto';
    }
    this.syncBgmVolume();
    if (this.bgmAudio.paused && this.getBgmGain() > 0.01) {
      this.bgmAudio.play().then(() => {
        this.bgmStarted = true;
      }).catch(() => {});
    }
  }

  syncBgmVolume() {
    if (!this.bgmAudio) return;
    const v = Math.max(0, Math.min(1, this.getBgmGain()));
    this.bgmAudio.volume = v;
    if (v <= 0.01 && !this.bgmAudio.paused) {
      this.bgmAudio.pause();
    } else if (v > 0.01 && this.bgmStarted && this.bgmAudio.paused) {
      this.bgmAudio.play().catch(() => {});
    }
  }

  stopBgm() {
    if (this.bgmAudio && !this.bgmAudio.paused) {
      this.bgmAudio.pause();
    }
  }

  playSynthFallback(name, vol) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const tone = (f0, f1, dur, type, g) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(f0, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), now + dur);
      gain.gain.setValueAtTime(Math.max(0.0001, g), now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    };
    if (name === 'hit' || name === 'heavyHit') tone(160, 55, 0.09, 'square', vol * 0.2);
    else if (name === 'jump' || name === 'whoosh') tone(240, 480, 0.08, 'sine', vol * 0.14);
    else if (name === 'uiClick') tone(620, 760, 0.04, 'sine', vol * 0.1);
  }
}
