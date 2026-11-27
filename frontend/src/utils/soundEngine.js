// Hybrid Cinematic Sound Engine:
// - Real recorded fireworks audio (/sounds/fireworks.ogg or custom user MP3/WAV)
// - Crisp Web Audio API ceremonial countdown ticks & triumphant reveal fanfare

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.fireworksAudio = null;
    this.customAudioUrl = null;
    this.isFireworksPlaying = false;
    this.audioUnlocked = false;
  }

  // Called on any user gesture on the tech-room laptop so remote Wi-Fi triggers
  // can play audio with 100% guarantee (bypasses browser autoplay restrictions).
  unlockAudio() {
    const ctx = this.ensureContext();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    const audio = this.ensureFireworksAudio();
    if (audio && !this.audioUnlocked) {
      const prevMuted = audio.muted;
      audio.muted = true;
      audio
        .play()
        .then(() => {
          audio.pause();
          try {
            audio.currentTime = 0;
          } catch {
            // Ignore
          }
          audio.muted = prevMuted;
          this.audioUnlocked = true;
        })
        .catch(() => {
          audio.muted = prevMuted;
        });
    } else if (ctx && ctx.state === 'running') {
      this.audioUnlocked = true;
    }
    return this.audioUnlocked;
  }

  ensureContext() {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.setValueAtTime(-14, this.ctx.currentTime);
      comp.knee.setValueAtTime(18, this.ctx.currentTime);
      comp.ratio.setValueAtTime(6, this.ctx.currentTime);
      comp.attack.setValueAtTime(0.004, this.ctx.currentTime);
      comp.release.setValueAtTime(0.18, this.ctx.currentTime);
      comp.connect(this.ctx.destination);
      this.master = comp;
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  ensureFireworksAudio() {
    if (typeof window === 'undefined') return null;
    if (!this.fireworksAudio) {
      const audio = new Audio(this.customAudioUrl || '/sounds/fireworks.ogg');
      audio.loop = true;
      audio.preload = 'auto';
      audio.volume = 0.92;
      this.fireworksAudio = audio;
    }
    return this.fireworksAudio;
  }

  preloadFireworks() {
    const audio = this.ensureFireworksAudio();
    if (audio) {
      audio.load();
    }
  }

  setCustomFireworksFile(file) {
    if (!file) return;
    if (this.customAudioUrl) {
      URL.revokeObjectURL(this.customAudioUrl);
    }
    this.customAudioUrl = URL.createObjectURL(file);
    this.stopFireworks();
    this.fireworksAudio = null;
    this.preloadFireworks();
  }

  resetFireworksAudio() {
    if (this.customAudioUrl) {
      URL.revokeObjectURL(this.customAudioUrl);
      this.customAudioUrl = null;
    }
    this.stopFireworks();
    this.fireworksAudio = null;
    this.preloadFireworks();
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.fireworksAudio) {
      this.fireworksAudio.muted = this.muted;
    }
  }

  startFireworks(volume = 0.95) {
    const audio = this.ensureFireworksAudio();
    if (!audio) return;
    audio.muted = this.muted;
    audio.volume = Math.max(0, Math.min(1, volume));
    if (audio.paused) {
      // Jump 2 seconds in to hit the lively fireworks immediately
      try {
        if (audio.currentTime < 1 && !this.customAudioUrl) {
          audio.currentTime = 2;
        }
      } catch {
        // Ignore seek error before metadata loads
      }
      audio
        .play()
        .then(() => {
          this.isFireworksPlaying = true;
        })
        .catch(() => {
          this.isFireworksPlaying = false;
        });
    }
  }

  setFireworksVolume(volume) {
    if (this.fireworksAudio) {
      this.fireworksAudio.volume = Math.max(0, Math.min(1, volume));
    }
  }

  stopFireworks() {
    if (this.fireworksAudio) {
      this.fireworksAudio.pause();
      try {
        this.fireworksAudio.currentTime = 0;
      } catch {
        // Ignore
      }
    }
    this.isFireworksPlaying = false;
  }

  testFireworksPreview() {
    if (this.muted) return;
    this.startFireworks(0.9);
    setTimeout(() => {
      this.stopFireworks();
    }, 3200);
  }

  // Ceremonial activation chime when the Pastor presses the Launch button
  playLaunchStart() {
    this.preloadFireworks();
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const dest = this.master || ctx.destination;
    const notes = [261.63, 329.63, 392.0, 523.25]; // C4, E4, G4, C5

    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = i === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.06);

      gain.gain.setValueAtTime(0.0001, now + i * 0.06);
      gain.gain.exponentialRampToValueAtTime(0.14, now + i * 0.06 + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.06 + 1.1);

      osc.connect(gain);
      gain.connect(dest);

      osc.start(now + i * 0.06);
      osc.stop(now + i * 0.06 + 1.15);
    });
  }

  // Dramatic countdown tick + cinematic bass pulse
  playCountdownTick(secondsLeft) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const dest = this.master || ctx.destination;
    const isFinalThree = secondsLeft <= 3;

    // 1. Deep orchestral sub-bass / timpani thump
    const bassOsc = ctx.createOscillator();
    const bassGain = ctx.createGain();
    bassOsc.type = 'sine';
    const startFreq = isFinalThree ? 115 : 88;
    bassOsc.frequency.setValueAtTime(startFreq, now);
    bassOsc.frequency.exponentialRampToValueAtTime(36, now + 0.35);

    bassGain.gain.setValueAtTime(0.001, now);
    bassGain.gain.exponentialRampToValueAtTime(isFinalThree ? 0.38 : 0.25, now + 0.015);
    bassGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);

    bassOsc.connect(bassGain);
    bassGain.connect(dest);
    bassOsc.start(now);
    bassOsc.stop(now + 0.48);

    // 2. Resonant golden bell / chime tick
    const chimeOsc = ctx.createOscillator();
    const chimeGain = ctx.createGain();
    chimeOsc.type = 'triangle';
    const chimeFreq = isFinalThree
      ? 587.33 + (4 - secondsLeft) * 85
      : 440;
    chimeOsc.frequency.setValueAtTime(chimeFreq, now);

    chimeGain.gain.setValueAtTime(0.001, now);
    chimeGain.gain.exponentialRampToValueAtTime(isFinalThree ? 0.22 : 0.13, now + 0.012);
    chimeGain.gain.exponentialRampToValueAtTime(0.0001, now + (isFinalThree ? 0.55 : 0.35));

    chimeOsc.connect(chimeGain);
    chimeGain.connect(dest);
    chimeOsc.start(now);
    chimeOsc.stop(now + 0.6);

    if (isFinalThree) {
      const shimmerOsc = ctx.createOscillator();
      const shimmerGain = ctx.createGain();
      shimmerOsc.type = 'sine';
      shimmerOsc.frequency.setValueAtTime(chimeFreq * 2, now);

      shimmerGain.gain.setValueAtTime(0.001, now);
      shimmerGain.gain.exponentialRampToValueAtTime(0.09, now + 0.02);
      shimmerGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.5);

      shimmerOsc.connect(shimmerGain);
      shimmerGain.connect(dest);
      shimmerOsc.start(now);
      shimmerOsc.stop(now + 0.52);
    }
  }

  // BOLD, EPIC, MOTIVATIONAL cinematic orchestral brass/strings anthem for "BEHOLD THE NEW BEGINNING!"
  playBeholdSwell() {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const dest = this.master || ctx.destination;

    // 1. Deep cinematic bass / epic "BRAAAM" foundation (C2 + G2 + C3)
    const bassNotes = [65.41, 98.0, 130.81];
    bassNotes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      osc.detune.setValueAtTime(idx === 1 ? 5 : -4, now);

      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(160, now);
      lp.frequency.exponentialRampToValueAtTime(520, now + 2.6);
      lp.frequency.exponentialRampToValueAtTime(1100, now + 4.9);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(idx === 0 ? 0.22 : 0.14, now + 0.6);
      gain.gain.linearRampToValueAtTime(idx === 0 ? 0.3 : 0.2, now + 4.7);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 5.3);

      osc.connect(lp);
      lp.connect(gain);
      gain.connect(dest);
      osc.start(now);
      osc.stop(now + 5.35);
    });

    // 2. Bold Heroic Brass & Motivational Strings Swell (soaring G -> C power voicing)
    const brassFilter = ctx.createBiquadFilter();
    brassFilter.type = 'lowpass';
    brassFilter.frequency.setValueAtTime(500, now);
    brassFilter.frequency.exponentialRampToValueAtTime(3800, now + 4.8);
    brassFilter.Q.setValueAtTime(1.2, now);
    brassFilter.connect(dest);

    const anthemNotes = [196.0, 261.63, 329.63, 392.0, 523.25, 659.25]; // Heroic C/G major power chord
    anthemNotes.forEach((freq, i) => {
      [-6, 6].forEach((detune) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = i < 3 ? 'sawtooth' : 'triangle';
        osc.frequency.setValueAtTime(freq, now);
        osc.detune.setValueAtTime(detune, now);

        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(0.045, now + 0.8);
        gain.gain.linearRampToValueAtTime(0.085, now + 4.7);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 5.3);

        osc.connect(gain);
        gain.connect(brassFilter);
        osc.start(now);
        osc.stop(now + 5.35);
      });
    });

    // 3. Motivational Rising Heroic Melody stretched across 5.2s
    const melody = [
      { f: 392.0, t: 0.1 },
      { f: 440.0, t: 0.8 },
      { f: 493.88, t: 1.5 },
      { f: 523.25, t: 2.2 },
      { f: 587.33, t: 2.95 },
      { f: 659.25, t: 3.7 },
      { f: 783.99, t: 4.35 },
    ];

    melody.forEach(({ f, t }) => {
      const start = now + t;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.16, start + 0.06);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 1.2);

      osc.connect(gain);
      gain.connect(dest);
      osc.start(start);
      osc.stop(start + 1.25);
    });

    // 4. Driving Epic Taiko / Timpani Motivational Drum Beats
    const drumTimes = [0.0, 1.0, 2.0, 3.0, 3.75, 4.3, 4.75];
    drumTimes.forEach((dt, idx) => {
      const start = now + dt;
      const drumOsc = ctx.createOscillator();
      const drumGain = ctx.createGain();
      drumOsc.type = 'sine';
      drumOsc.frequency.setValueAtTime(115 + idx * 8, start);
      drumOsc.frequency.exponentialRampToValueAtTime(34, start + 0.34);

      const vol = 0.32 + idx * 0.04;
      drumGain.gain.setValueAtTime(0.001, start);
      drumGain.gain.linearRampToValueAtTime(Math.min(0.55, vol), start + 0.012);
      drumGain.gain.exponentialRampToValueAtTime(0.0001, start + 0.42);

      drumOsc.connect(drumGain);
      drumGain.connect(dest);
      drumOsc.start(start);
      drumOsc.stop(start + 0.45);
    });
  }

  // Grand triumphant fanfare chord + REAL recorded fireworks audio
  playGrandReveal() {
    this.startFireworks(0.95);
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const dest = this.master || ctx.destination;

    // Warm orchestral cathedral brass/pad swell (C major 9)
    const chord = [130.81, 196.0, 261.63, 329.63, 392.0, 523.25];
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, now);
    filter.frequency.exponentialRampToValueAtTime(2600, now + 0.7);
    filter.frequency.exponentialRampToValueAtTime(1000, now + 3.6);
    filter.connect(dest);

    chord.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx < 2 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      osc.detune.setValueAtTime((idx % 2 === 0 ? 1 : -1) * 4, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.065, now + 0.25);
      gain.gain.setValueAtTime(0.055, now + 1.5);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 3.8);

      osc.connect(gain);
      gain.connect(filter);
      osc.start(now);
      osc.stop(now + 3.9);
    });
  }

  // Real fireworks audio handles the continuous aerial explosions;
  // these remain no-ops while real audio is active.
  playRocketLaunch() {}
  playFireworkBurst() {}
}

export const soundEngine = new SoundEngine();
