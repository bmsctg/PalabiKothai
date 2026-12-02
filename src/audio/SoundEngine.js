/**
 * Procedural Web Audio API Sound & Music Engine for "Apa"
 * Zero external audio file dependencies — works reliably offline and on mobile.
 */
export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.musicGain = null;
    this.sfxGain = null;

    this.musicEnabled = true;
    this.sfxEnabled = true;
    this.isPlayingMusic = false;
    this._musicTimer = null;
    this._stepIndex = 0;
    this._tempoBpm = 136;
    this._noiseBuffer = null;
  }

  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.85;
      this.masterGain.connect(this.ctx.destination);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicEnabled ? 0.28 : 0;
      this.musicGain.connect(this.masterGain);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxEnabled ? 0.72 : 0;
      this.sfxGain.connect(this.masterGain);

      this._createNoiseBuffer();
    }

    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  _createNoiseBuffer() {
    const sampleRate = this.ctx.sampleRate;
    const length = sampleRate * 1.0;
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this._noiseBuffer = buffer;
  }

  setMusicEnabled(enabled) {
    this.musicEnabled = enabled;
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(enabled ? 0.28 : 0, this.ctx.currentTime, 0.05);
    }
    if (enabled && this.isPlayingMusic && !this._musicTimer) {
      this._scheduleNextBeat();
    }
  }

  setSfxEnabled(enabled) {
    this.sfxEnabled = enabled;
    if (!enabled) this.stopChant();
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(enabled ? 0.72 : 0, this.ctx.currentTime, 0.03);
    }
  }

  setSpeedFactor(factor) {
    // Slightly speed up music tempo as runner accelerates (136 -> 158 BPM)
    this._tempoBpm = Math.min(160, 136 + (factor - 1) * 26);
  }

  startMusic() {
    this.init();
    if (!this.ctx) return;
    if (this.isPlayingMusic) return;
    this.isPlayingMusic = true;
    this._stepIndex = 0;
    this._scheduleNextBeat();
  }

  stopMusic() {
    this.isPlayingMusic = false;
    if (this._musicTimer) {
      clearTimeout(this._musicTimer);
      this._musicTimer = null;
    }
  }

  _scheduleNextBeat() {
    if (!this.isPlayingMusic || !this.ctx) return;

    const sixteenthMs = (60 / this._tempoBpm / 4) * 1000;
    if (this.musicEnabled && this.ctx.state === 'running') {
      this._playMusicStep(this._stepIndex);
    }
    this._stepIndex = (this._stepIndex + 1) % 32;
    this._musicTimer = setTimeout(() => this._scheduleNextBeat(), sixteenthMs);
  }

  _playMusicStep(step) {
    const t = this.ctx.currentTime;

    // 1. Dholak / Tabla-style low drum on 0, 6, 8, 14, 16, 22, 24, 28
    if ([0, 6, 8, 14, 16, 22, 24, 28].includes(step)) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      const accent = step % 8 === 0 ? 115 : 95;
      osc.frequency.setValueAtTime(accent, t);
      osc.frequency.exponentialRampToValueAtTime(42, t + 0.13);

      gain.gain.setValueAtTime(step % 8 === 0 ? 0.55 : 0.38, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);

      osc.connect(gain);
      gain.connect(this.musicGain);
      osc.start(t);
      osc.stop(t + 0.17);
    }

    // 2. Crisp tabla "na / tin" rim tap on syncopated 16ths
    if ([2, 4, 10, 12, 18, 20, 26, 30, 31].includes(step)) {
      const src = this.ctx.createBufferSource();
      src.buffer = this._noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = step % 4 === 0 ? 2400 : 3400;
      filter.Q.value = 3.2;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(step === 31 ? 0.12 : 0.22, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.06);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.musicGain);
      src.start(t);
      src.stop(t + 0.07);
    }

    // 3. Driving bassline (D minor / Bhairav-flavored: D2, Eb2, F2, A2)
    const bassNotes = [
      73.42, 0, 73.42, 0, 87.31, 0, 77.78, 0,
      73.42, 0, 110.0, 0, 98.0, 0, 77.78, 0,
      73.42, 0, 73.42, 0, 87.31, 0, 110.0, 0,
      116.54, 0, 110.0, 0, 98.0, 0, 87.31, 0
    ];
    const bassFreq = bassNotes[step];
    if (bassFreq > 0) {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(bassFreq, t);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(420, t);

      gain.gain.setValueAtTime(0.24, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.musicGain);
      osc.start(t);
      osc.stop(t + 0.18);
    }

    // 4. Dotara / Plucked folk-chase lead motif
    const leadNotes = [
      293.66, 0, 349.23, 311.13, 293.66, 0, 440.0, 0,
      392.0, 0, 349.23, 311.13, 293.66, 0, 261.63, 0,
      293.66, 0, 349.23, 440.0, 466.16, 0, 440.0, 392.0,
      349.23, 0, 311.13, 293.66, 349.23, 0, 293.66, 0
    ];
    const leadFreq = leadNotes[step];
    if (leadFreq > 0) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(leadFreq, t);
      // Slight folk bend
      osc.frequency.exponentialRampToValueAtTime(leadFreq * 1.006, t + 0.04);

      gain.gain.setValueAtTime(0.18, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);

      osc.connect(gain);
      gain.connect(this.musicGain);
      osc.start(t);
      osc.stop(t + 0.15);
    }
  }

  /**
   * Crowd jeer: a swelling roar of voices plus the chant "Apa, go away!"
   * spoken through the browser's speech synthesis (when available).
   */
  playCrowdChant() {
    if (!this._canSfx() || !this._noiseBuffer) return;
    const t = this.ctx.currentTime;

    // Crowd roar: two band-passed noise layers with a swell
    [[520, 0.9], [1150, 1.6]].forEach(([freq, q], i) => {
      const src = this.ctx.createBufferSource();
      src.buffer = this._noiseBuffer;
      src.loop = true;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = freq;
      filter.Q.value = q;
      const gain = this.ctx.createGain();
      const peak = i === 0 ? 0.22 : 0.12;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(peak, t + 0.35);
      gain.gain.setValueAtTime(peak, t + 1.1);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 2.0);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxGain);
      src.start(t, Math.random() * 0.5);
      src.stop(t + 2.05);
    });

    // Rhythmic shout pulses: "A-pa | go a-way!"
    const beats = [0, 0.16, 0.42, 0.58, 0.74];
    beats.forEach((b, i) => {
      const osc = this.ctx.createOscillator();
      const formant = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      const base = 190 + (i % 2) * 30;
      osc.frequency.setValueAtTime(base, t + b);
      osc.frequency.linearRampToValueAtTime(base * 0.85, t + b + 0.14);
      formant.type = 'bandpass';
      formant.frequency.value = i === 0 || i === 3 ? 800 : 1100;
      formant.Q.value = 3;
      gain.gain.setValueAtTime(0.0001, t + b);
      gain.gain.exponentialRampToValueAtTime(0.09, t + b + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + b + 0.15);
      osc.connect(formant);
      formant.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t + b);
      osc.stop(t + b + 0.16);
    });

    // Spoken chant
    const synth = typeof window !== 'undefined' ? window.speechSynthesis : null;
    if (synth && typeof SpeechSynthesisUtterance !== 'undefined' && !synth.speaking) {
      const line = Math.random() < 0.5 ? 'Apa, go away!' : 'Go away, Apa!';
      const u = new SpeechSynthesisUtterance(line);
      u.rate = 1.15;
      u.pitch = 0.8 + Math.random() * 0.5;
      u.volume = 0.8;
      synth.speak(u);
    }
  }

  stopChant() {
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
  }

  _canSfx() {
    return this.sfxEnabled && this.ctx && this.ctx.state === 'running';
  }

  playClick() {
    this.init();
    if (!this._canSfx()) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(620, t);
    osc.frequency.exponentialRampToValueAtTime(920, t + 0.045);
    gain.gain.setValueAtTime(0.18, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.06);
  }

  playFootstep(onBridge = false) {
    if (!this._canSfx() || !this._noiseBuffer) return;
    const t = this.ctx.currentTime;

    if (onBridge) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(160 + Math.random() * 25, t);
      osc.frequency.exponentialRampToValueAtTime(65, t + 0.05);
      gain.gain.setValueAtTime(0.16, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.065);
      return;
    }

    const src = this.ctx.createBufferSource();
    src.buffer = this._noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 340 + Math.random() * 90;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.15, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.05);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(t);
    src.stop(t + 0.055);
  }

  playJump() {
    this.init();
    if (!this._canSfx()) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(210, t);
    osc.frequency.exponentialRampToValueAtTime(520, t + 0.16);

    gain.gain.setValueAtTime(0.28, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.19);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.2);
  }

  playSlide() {
    this.init();
    if (!this._canSfx() || !this._noiseBuffer) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this._noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1400, t);
    filter.frequency.exponentialRampToValueAtTime(380, t + 0.24);
    filter.Q.value = 1.6;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.32, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(t);
    src.stop(t + 0.26);
  }

  playLaneSwitch() {
    this.init();
    if (!this._canSfx()) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(280, t);
    osc.frequency.exponentialRampToValueAtTime(380, t + 0.06);
    gain.gain.setValueAtTime(0.12, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.08);
  }

  playTurn() {
    this.init();
    if (!this._canSfx() || !this._noiseBuffer) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this._noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(600, t);
    filter.frequency.exponentialRampToValueAtTime(1800, t + 0.14);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.26, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(t);
    src.stop(t + 0.16);
  }

  playCoin(combo = 0) {
    if (!this._canSfx()) return;
    const t = this.ctx.currentTime;
    const baseFreq = 880 * Math.pow(1.045, Math.min(combo, 12));

    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc1.type = 'sine';
    osc2.type = 'triangle';
    osc1.frequency.setValueAtTime(baseFreq, t);
    osc1.frequency.setValueAtTime(baseFreq * 1.33, t + 0.045);

    osc2.frequency.setValueAtTime(baseFreq * 2, t);
    osc2.frequency.setValueAtTime(baseFreq * 2.66, t + 0.045);

    gain.gain.setValueAtTime(0.24, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.17);

    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(this.sfxGain);

    osc1.start(t);
    osc2.start(t);
    osc1.stop(t + 0.18);
    osc2.stop(t + 0.18);
  }

  playPowerup() {
    if (!this._canSfx()) return;
    const t = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t + i * 0.055);
      gain.gain.setValueAtTime(0.24, t + i * 0.055);
      gain.gain.exponentialRampToValueAtTime(0.001, t + i * 0.055 + 0.2);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t + i * 0.055);
      osc.stop(t + i * 0.055 + 0.22);
    });
  }

  playShieldBreak() {
    if (!this._canSfx()) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(720, t);
    osc.frequency.exponentialRampToValueAtTime(160, t + 0.28);
    gain.gain.setValueAtTime(0.32, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.31);
  }

  playStumble() {
    if (!this._canSfx()) return;
    const t = this.ctx.currentTime;
    // Heavy thud
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(150, t);
    osc.frequency.exponentialRampToValueAtTime(48, t + 0.24);
    gain.gain.setValueAtTime(0.45, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.27);

    // Brief border whistle chirp
    const whistle = this.ctx.createOscillator();
    const wGain = this.ctx.createGain();
    whistle.type = 'sine';
    whistle.frequency.setValueAtTime(1650, t + 0.05);
    whistle.frequency.linearRampToValueAtTime(1950, t + 0.18);
    wGain.gain.setValueAtTime(0.14, t + 0.05);
    wGain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
    whistle.connect(wGain);
    wGain.connect(this.sfxGain);
    whistle.start(t + 0.05);
    whistle.stop(t + 0.25);
  }

  playGameOver() {
    if (!this._canSfx()) return;
    const t = this.ctx.currentTime;
    const freqs = [311.13, 277.18, 233.08, 146.83];
    freqs.forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, t + idx * 0.11);
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 950;
      gain.gain.setValueAtTime(0.28, t + idx * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.11 + 0.35);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t + idx * 0.11);
      osc.stop(t + idx * 0.11 + 0.36);
    });
  }
}
