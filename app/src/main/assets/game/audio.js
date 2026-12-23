// Ashfall Procedural Web Audio Engine — Weapon Signatures, Reloads, Footsteps, Rain & Echo
(function (global) {
  'use strict';

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.reverb = null;
      this.reverbGain = null;
      this.noiseBuf = null;
      this.rainGain = null;
      this.rainSource = null;
      this.muted = false;
      this.volume = 0.85;
      this.unlocked = false;
    }

    init() {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
        return;
      }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : this.volume;

      // Subtle compressor for crisp punchy gunshot dynamics without clipping
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -10;
      comp.knee.value = 12;
      comp.ratio.value = 5;
      comp.attack.value = 0.002;
      comp.release.value = 0.14;
      this.master.connect(comp);
      comp.connect(this.ctx.destination);

      // Urban canyon impulse response for realistic gunfire echo
      this.reverb = this.ctx.createConvolver();
      this.reverb.buffer = this.createUrbanIR(1.9, 2.8);
      this.reverbGain = this.ctx.createGain();
      this.reverbGain.gain.value = 0.42;
      this.reverb.connect(this.reverbGain);
      this.reverbGain.connect(this.master);

      // Shared white noise buffer
      this.noiseBuf = this.createNoiseBuffer(2.0);
      this.unlocked = true;
    }

    setVolume(v) {
      this.volume = Math.max(0, Math.min(1, v));
      if (this.master && !this.muted) {
        this.master.gain.value = this.volume;
      }
    }

    setMuted(m) {
      this.muted = m;
      if (this.master) {
        this.master.gain.value = m ? 0 : this.volume;
      }
    }

    createNoiseBuffer(seconds) {
      const len = Math.floor(this.ctx.sampleRate * seconds);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      return buf;
    }

    createUrbanIR(duration, decay) {
      const len = Math.floor(this.ctx.sampleRate * duration);
      const buf = this.ctx.createBuffer(2, len, this.ctx.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const d = buf.getChannelData(ch);
        for (let i = 0; i < len; i++) {
          const t = i / len;
          // Early wall slap echoes
          const slap = (i === Math.floor(len * 0.08) || i === Math.floor(len * 0.19) || i === Math.floor(len * 0.31)) ? 1.8 : 1.0;
          d[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, decay) * slap;
        }
      }
      return buf;
    }

    _playNoise(duration, filterType, freq, q, gainVal, startDelay, sendEcho) {
      if (!this.ctx || !this.noiseBuf) return;
      const now = this.ctx.currentTime + (startDelay || 0);
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const filter = this.ctx.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.setValueAtTime(freq, now);
      filter.Q.setValueAtTime(q || 1, now);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(Math.max(0.001, gainVal), now + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      src.connect(filter);
      filter.connect(g);
      g.connect(this.master);
      if (sendEcho && this.reverb) g.connect(this.reverb);
      src.start(now);
      src.stop(now + duration + 0.02);
    }

    _playOsc(type, fStart, fEnd, duration, gainVal, startDelay, sendEcho) {
      if (!this.ctx) return;
      const now = this.ctx.currentTime + (startDelay || 0);
      const osc = this.ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(fStart, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, fEnd), now + duration);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(Math.max(0.001, gainVal), now + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(g);
      g.connect(this.master);
      if (sendEcho && this.reverb) g.connect(this.reverb);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    playGunshot(weaponId, distance) {
      if (!this.ctx || this.muted) return;
      const d = distance || 0;
      const att = Math.max(0.08, 1 / (1 + d * 0.048));
      const echo = att > 0.14;
      const pitchJitter = 0.94 + Math.random() * 0.12;

      switch (weaponId) {
        case 'm4':
          this._playNoise(0.11, 'bandpass', 1800 * pitchJitter, 1.1, 0.72 * att, 0, echo);
          this._playNoise(0.16, 'lowpass', 720, 0.8, 0.58 * att, 0, echo);
          this._playOsc('triangle', 185 * pitchJitter, 52, 0.09, 0.55 * att, 0, false);
          this._playNoise(0.05, 'highpass', 3400, 1.4, 0.25 * att, 0.025, false);
          break;
        case 'ak':
          this._playNoise(0.15, 'bandpass', 1100 * pitchJitter, 0.95, 0.85 * att, 0, echo);
          this._playNoise(0.22, 'lowpass', 520, 0.9, 0.75 * att, 0, echo);
          this._playOsc('sawtooth', 148 * pitchJitter, 42, 0.13, 0.62 * att, 0, echo);
          this._playNoise(0.06, 'highpass', 2600, 1.2, 0.28 * att, 0.03, false);
          break;
        case 'bullpup':
          this._playNoise(0.1, 'bandpass', 2100 * pitchJitter, 1.35, 0.68 * att, 0, echo);
          this._playNoise(0.14, 'lowpass', 880, 0.8, 0.54 * att, 0, echo);
          this._playOsc('triangle', 220 * pitchJitter, 64, 0.08, 0.48 * att, 0, false);
          break;
        case 'smg':
          this._playNoise(0.075, 'bandpass', 2650 * pitchJitter, 1.6, 0.52 * att, 0, echo);
          this._playOsc('triangle', 290 * pitchJitter, 95, 0.055, 0.36 * att, 0, false);
          this._playNoise(0.04, 'highpass', 4200, 1.5, 0.18 * att, 0.018, false);
          break;
        case 'sniper':
          this._playNoise(0.32, 'lowpass', 1400 * pitchJitter, 0.65, 1.1 * att, 0, true);
          this._playNoise(0.18, 'bandpass', 2800 * pitchJitter, 1.1, 0.82 * att, 0, true);
          this._playOsc('sawtooth', 128 * pitchJitter, 28, 0.26, 0.88 * att, 0, true);
          // Bolt clack shortly after if player
          if (d < 1.5) {
            this._playOsc('square', 920, 420, 0.045, 0.12, 0.42, false);
            this._playOsc('square', 650, 1180, 0.05, 0.11, 0.56, false);
          }
          break;
        case 'pump':
          this._playNoise(0.28, 'lowpass', 920 * pitchJitter, 0.7, 1.0 * att, 0, true);
          this._playNoise(0.19, 'bandpass', 1650 * pitchJitter, 0.85, 0.8 * att, 0, true);
          this._playOsc('sine', 135 * pitchJitter, 34, 0.22, 0.85 * att, 0, false);
          // Pump rack ka-chk
          if (d < 2.0) {
            this._playNoise(0.055, 'bandpass', 1400, 3.0, 0.22 * att, 0.32, false);
            this._playNoise(0.06, 'bandpass', 1900, 3.2, 0.24 * att, 0.44, false);
          }
          break;
        case 'sawedoff':
          this._playNoise(0.34, 'lowpass', 1050 * pitchJitter, 0.6, 1.15 * att, 0, true);
          this._playNoise(0.22, 'bandpass', 2100 * pitchJitter, 0.75, 0.9 * att, 0, true);
          this._playOsc('sawtooth', 110 * pitchJitter, 26, 0.24, 0.95 * att, 0, true);
          break;
        case 'revolver':
          this._playNoise(0.22, 'bandpass', 1550 * pitchJitter, 0.85, 0.95 * att, 0, true);
          this._playNoise(0.26, 'lowpass', 640, 0.75, 0.78 * att, 0, true);
          this._playOsc('triangle', 165 * pitchJitter, 40, 0.18, 0.75 * att, 0, true);
          break;
        case 'pistol':
          this._playNoise(0.095, 'bandpass', 2250 * pitchJitter, 1.3, 0.6 * att, 0, echo);
          this._playOsc('triangle', 260 * pitchJitter, 78, 0.065, 0.44 * att, 0, false);
          break;
        case 'knife':
          this._playNoise(0.11, 'bandpass', 1600, 2.2, 0.26 * att, 0, false);
          break;
      }

      // Metallic brass casing bounce on ground (for nearby player shots)
      if (d < 1.5 && weaponId !== 'knife' && weaponId !== 'revolver' && weaponId !== 'sawedoff') {
        const isShell = weaponId === 'pump';
        const delay = 0.28 + Math.random() * 0.16;
        const f = isShell ? 1400 : 4800 + Math.random() * 1400;
        this._playOsc('sine', f, f * 0.82, isShell ? 0.06 : 0.035, isShell ? 0.05 : 0.045, delay, false);
        this._playOsc('sine', f * 1.05, f * 0.88, 0.025, 0.025, delay + 0.09, false);
      }
    }

    playReload(weaponId) {
      if (!this.ctx || this.muted) return;
      if (weaponId === 'knife') return;
      if (weaponId === 'pump' || weaponId === 'sawedoff') {
        this._playNoise(0.05, 'bandpass', 950, 3.0, 0.2, 0.05, false);
        this._playOsc('square', 420, 240, 0.05, 0.08, 0.18, false);
        this._playOsc('square', 520, 320, 0.05, 0.09, 0.36, false);
        this._playNoise(0.065, 'bandpass', 1800, 3.4, 0.25, 0.56, false);
      } else if (weaponId === 'revolver') {
        this._playOsc('square', 720, 380, 0.04, 0.08, 0.06, false);
        this._playOsc('triangle', 1200, 900, 0.04, 0.06, 0.26, false);
        this._playOsc('square', 560, 880, 0.045, 0.1, 0.55, false);
      } else {
        // Mag out
        this._playNoise(0.06, 'bandpass', 1200, 2.5, 0.18, 0.08, false);
        // Mag in
        this._playOsc('square', 380, 180, 0.045, 0.1, 0.42, false);
        this._playNoise(0.055, 'bandpass', 1700, 2.8, 0.2, 0.44, false);
        // Charging handle / slide rack
        this._playNoise(0.07, 'bandpass', 2400, 2.4, 0.24, 0.72, false);
      }
    }

    playFootstep(isWet, isSprint) {
      if (!this.ctx || this.muted) return;
      const v = isSprint ? 0.16 : 0.09;
      const pitch = 0.85 + Math.random() * 0.3;
      this._playNoise(0.07, 'lowpass', (isWet ? 950 : 520) * pitch, 1.4, v, 0, false);
      if (isWet) {
        this._playNoise(0.09, 'bandpass', 2600 * pitch, 1.8, v * 0.65, 0.01, false);
      }
    }

    playHitMarker(isHeadshot) {
      if (!this.ctx || this.muted) return;
      if (isHeadshot) {
        this._playOsc('sine', 1650, 2300, 0.075, 0.26, 0, false);
        this._playOsc('triangle', 980, 1480, 0.06, 0.14, 0.035, false);
      } else {
        this._playOsc('triangle', 1200, 620, 0.042, 0.18, 0, false);
      }
    }

    playBodyFall(distance) {
      if (!this.ctx || this.muted) return;
      const att = Math.max(0.06, 1 / (1 + (distance || 0) * 0.07));
      this._playOsc('sine', 92, 32, 0.18, 0.34 * att, 0, false);
      this._playNoise(0.14, 'lowpass', 380, 0.9, 0.22 * att, 0, false);
    }

    playPickup() {
      if (!this.ctx || this.muted) return;
      this._playOsc('square', 680, 960, 0.045, 0.11, 0, false);
      this._playNoise(0.05, 'bandpass', 2200, 2.5, 0.14, 0.04, false);
    }

    playPlayerHurt() {
      if (!this.ctx || this.muted) return;
      this._playOsc('sine', 110, 48, 0.16, 0.38, 0, false);
      this._playNoise(0.08, 'lowpass', 620, 1.1, 0.22, 0, false);
    }

    playDryFire() {
      if (!this.ctx || this.muted) return;
      this._playOsc('square', 1150, 520, 0.025, 0.1, 0, false);
    }

    playThunder() {
      if (!this.ctx || this.muted) return;
      this._playNoise(2.6, 'lowpass', 180, 0.7, 0.42, 0, true);
      this._playOsc('sine', 58, 28, 1.4, 0.22, 0.1, true);
    }

    playClick() {
      if (!this.ctx || this.muted) return;
      this._playOsc('triangle', 920, 540, 0.032, 0.08, 0, false);
    }

    setRainIntensity(amount) {
      if (!this.ctx) return;
      const target = Math.max(0, Math.min(1, amount));
      if (target > 0.01 && !this.rainSource) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuf;
        src.loop = true;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 1750;
        filter.Q.value = 0.55;
        this.rainGain = this.ctx.createGain();
        this.rainGain.gain.value = 0.0001;
        src.connect(filter);
        filter.connect(this.rainGain);
        this.rainGain.connect(this.master);
        src.start();
        this.rainSource = src;
      }
      if (this.rainGain) {
        this.rainGain.gain.setTargetAtTime(target * 0.17, this.ctx.currentTime, 0.45);
      }
    }
  }

  global.AshfallAudio = new SoundEngine();
})(window);
