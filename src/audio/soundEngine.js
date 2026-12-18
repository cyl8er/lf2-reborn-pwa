// Zero-dependency Web Audio API retro-modern arcade SFX + martial BGM synthesizer

export class SoundEngine {
  constructor(settings) {
    this.settings = settings;
    this.ctx = null;
    this.bgmTimer = null;
    this.bgmStep = 0;
    this.bgmPlaying = false;
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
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

    const now = this.ctx.currentTime;
    switch (name) {
      case 'hit':
        this.tone(180, 65, 0.09, 'square', vol * 0.28, now);
        this.noise(0.06, vol * 0.25, now, 900);
        break;
      case 'heavyHit':
        this.tone(140, 42, 0.16, 'sawtooth', vol * 0.36, now);
        this.noise(0.12, vol * 0.38, now, 650);
        break;
      case 'swing':
        this.noise(0.07, vol * 0.16, now, 1800);
        break;
      case 'block':
        this.tone(720, 420, 0.08, 'triangle', vol * 0.3, now);
        break;
      case 'jump':
        this.tone(240, 520, 0.11, 'sine', vol * 0.18, now);
        break;
      case 'thud':
        this.tone(110, 38, 0.11, 'sine', vol * 0.28, now);
        break;
      case 'whoosh':
        this.noise(0.11, vol * 0.2, now, 2200);
        break;
      case 'fire':
        this.tone(540, 220, 0.16, 'sawtooth', vol * 0.22, now);
        this.noise(0.12, vol * 0.16, now, 1400);
        break;
      case 'ice':
        this.tone(1200, 1800, 0.15, 'sine', vol * 0.22, now);
        this.tone(860, 1420, 0.14, 'triangle', vol * 0.18, now + 0.04);
        break;
      case 'explosion':
        this.tone(130, 34, 0.28, 'sawtooth', vol * 0.34, now);
        this.noise(0.24, vol * 0.35, now, 420);
        break;
      case 'special':
        this.tone(330, 660, 0.14, 'triangle', vol * 0.22, now);
        this.tone(660, 990, 0.12, 'sine', vol * 0.16, now + 0.06);
        break;
      case 'pickup':
        this.tone(480, 720, 0.09, 'sine', vol * 0.2, now);
        break;
      case 'heal':
        this.tone(523, 659, 0.1, 'sine', vol * 0.22, now);
        this.tone(659, 784, 0.12, 'sine', vol * 0.22, now + 0.09);
        this.tone(784, 1046, 0.16, 'sine', vol * 0.22, now + 0.18);
        break;
      case 'ko':
        this.tone(240, 62, 0.45, 'sawtooth', vol * 0.32, now);
        this.noise(0.32, vol * 0.28, now, 500);
        break;
      case 'go':
        this.tone(587, 880, 0.12, 'square', vol * 0.18, now);
        this.tone(880, 1175, 0.18, 'square', vol * 0.18, now + 0.11);
        break;
      case 'victory':
        [523, 659, 784, 1046].forEach((freq, idx) => {
          this.tone(freq, freq, 0.18, 'triangle', vol * 0.24, now + idx * 0.11);
        });
        break;
      case 'uiClick':
        this.tone(620, 760, 0.045, 'sine', vol * 0.14, now);
        break;
    }
  }

  tone(startFreq, endFreq, dur, type, gainPeak, startTime) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, startTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), startTime + dur);

    gain.gain.setValueAtTime(Math.max(0.0001, gainPeak), startTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + dur + 0.02);
  }

  noise(dur, gainPeak, startTime, cutoff = 1200) {
    const bufferSize = Math.floor(this.ctx.sampleRate * dur);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff, startTime);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(Math.max(0.0001, gainPeak), startTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(startTime);
    src.stop(startTime + dur + 0.02);
  }

  startBgm() {
    if (this.bgmPlaying) return;
    this.bgmPlaying = true;
    // Driving Hong Kong martial-arcade pentatonic loop (132 BPM -> 16th-note groove)
    const bass = [110, 110, 146.8, 110, 130.8, 130.8, 164.8, 146.8];
    const lead = [440, 0, 523.2, 587.3, 659.2, 587.3, 523.2, 440, 392, 0, 440, 523.2, 587.3, 0, 659.2, 784];
    this.bgmTimer = window.setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running') return;
      const vol = this.getBgmGain();
      if (vol <= 0.01) return;
      const now = this.ctx.currentTime;
      const bFreq = bass[this.bgmStep % bass.length];
      this.tone(bFreq, bFreq * 0.98, 0.14, 'triangle', vol * 0.14, now);
      const lFreq = lead[this.bgmStep % lead.length];
      if (lFreq > 0) {
        this.tone(lFreq, lFreq, 0.12, 'square', vol * 0.06, now);
      }
      this.bgmStep++;
    }, 220);
  }

  stopBgm() {
    this.bgmPlaying = false;
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }
}
