import type { AudioSlot, GameSoundEvent } from './types';

class GameAudioEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private speechEnabled = true;
  private unlocked = false;
  private customClips: Partial<Record<AudioSlot, string>> = {};
  private activeAudioEl: HTMLAudioElement | null = null;
  private lastSpokenAt = 0;

  isMuted(): boolean {
    return this.muted;
  }

  setMuted(mute: boolean): void {
    this.muted = mute;
    if (mute && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore headless speech errors
      }
    }
    if (mute && this.activeAudioEl) {
      this.activeAudioEl.pause();
    }
  }

  toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  setCustomClip(slot: AudioSlot, url: string | null): void {
    if (this.customClips[slot] && this.customClips[slot]!.startsWith('blob:')) {
      URL.revokeObjectURL(this.customClips[slot]!);
    }
    if (url) {
      this.customClips[slot] = url;
    } else {
      delete this.customClips[slot];
    }
  }

  getCustomClips(): Partial<Record<AudioSlot, string>> {
    return { ...this.customClips };
  }

  unlock(): void {
    if (typeof window === 'undefined') return;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      if (!this.ctx) {
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      if (!this.unlocked) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        gain.gain.value = 0.0001;
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start();
        osc.stop(this.ctx.currentTime + 0.01);
        this.unlocked = true;
      }
    } catch {
      // AudioContext blocked or unavailable
    }
  }

  playSlotOrSpeak(slot: AudioSlot, line: string): void {
    if (this.muted || typeof window === 'undefined') return;
    const clipUrl = this.customClips[slot];
    if (clipUrl) {
      try {
        if (this.activeAudioEl) {
          this.activeAudioEl.pause();
        }
        const audio = new Audio(clipUrl);
        audio.volume = 0.9;
        this.activeAudioEl = audio;
        void audio.play().catch(() => {
          this.speak(line);
        });
        return;
      } catch {
        // Fallback to speechSynthesis
      }
    }
    this.speak(line);
  }

  speak(text: string): void {
    if (this.muted || !this.speechEnabled || typeof window === 'undefined') return;
    if (!('speechSynthesis' in window)) return;
    const now = performance.now();
    if (now - this.lastSpokenAt < 900) return;
    this.lastSpokenAt = now;

    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      const voices = window.speechSynthesis.getVoices();
      const preferred =
        voices.find((v) => v.lang.toLowerCase().includes('en-in')) ||
        voices.find((v) => v.lang.toLowerCase().includes('hi-in')) ||
        voices.find((v) => v.lang.toLowerCase().startsWith('en'));
      if (preferred) {
        utter.voice = preferred;
      }
      utter.pitch = 1.15;
      utter.rate = 1.08;
      utter.volume = 0.85;
      window.speechSynthesis.speak(utter);
    } catch {
      // Ignore speechSynthesis errors in restricted environments
    }
  }

  play(event: GameSoundEvent, combo = 1): void {
    if (this.muted || typeof window === 'undefined') return;
    this.unlock();
    const ctx = this.ctx;
    if (!ctx) return;

    const t = ctx.currentTime;
    const jitter = 0.94 + Math.random() * 0.12;

    switch (event) {
      case 'boing': {
        const osc = ctx.createOscillator();
        const sub = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        sub.type = 'triangle';
        const base = 175 * jitter;
        osc.frequency.setValueAtTime(base, t);
        osc.frequency.exponentialRampToValueAtTime(base * 2.15, t + 0.14);
        sub.frequency.setValueAtTime(base * 0.5, t);
        sub.frequency.exponentialRampToValueAtTime(base * 1.1, t + 0.12);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.22, t + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
        osc.connect(gain);
        sub.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        sub.start(t);
        osc.stop(t + 0.19);
        sub.stop(t + 0.19);
        break;
      }

      case 'jump': {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        const base = 240 * jitter;
        osc.frequency.setValueAtTime(base, t);
        osc.frequency.exponentialRampToValueAtTime(base * 2.6, t + 0.18);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.24, t + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.21);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.22);
        break;
      }

      case 'dash': {
        this.playNoiseBurst(t, 0.18, 2200, 500, 0.26);
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(320 * jitter, t);
        osc.frequency.exponentialRampToValueAtTime(95, t + 0.16);
        gain.gain.setValueAtTime(0.14, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.17);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.18);
        break;
      }

      case 'coin': {
        const pitchBoost = Math.min(1.45, 1 + (combo - 1) * 0.07);
        const f1 = 880 * pitchBoost * jitter;
        const f2 = f1 * 1.5;
        [f1, f2].forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          const start = t + idx * 0.045;
          osc.frequency.setValueAtTime(freq, start);
          gain.gain.setValueAtTime(0.001, start);
          gain.gain.linearRampToValueAtTime(0.16, start + 0.01);
          gain.gain.exponentialRampToValueAtTime(0.001, start + 0.19);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(start);
          osc.stop(start + 0.2);
        });
        break;
      }

      case 'powerup': {
        const notes = [523.25, 659.25, 783.99, 1046.5];
        notes.forEach((freq, i) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'triangle';
          const start = t + i * 0.055;
          osc.frequency.setValueAtTime(freq, start);
          gain.gain.setValueAtTime(0.001, start);
          gain.gain.linearRampToValueAtTime(0.18, start + 0.015);
          gain.gain.exponentialRampToValueAtTime(0.001, start + 0.22);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(start);
          osc.stop(start + 0.23);
        });
        break;
      }

      case 'cheer': {
        // Crowd cheer: warm bandpass noise swell + bright major triad
        this.playNoiseBurst(t, 0.55, 900, 1700, 0.14);
        [392, 493.88, 587.33, 783.99].forEach((freq, i) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'triangle';
          const start = t + i * 0.04;
          osc.frequency.setValueAtTime(freq, start);
          gain.gain.setValueAtTime(0.001, start);
          gain.gain.linearRampToValueAtTime(0.1, start + 0.04);
          gain.gain.exponentialRampToValueAtTime(0.001, start + 0.45);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(start);
          osc.stop(start + 0.46);
        });
        break;
      }

      case 'groan': {
        this.playNoiseBurst(t, 0.4, 520, 260, 0.13);
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(600, t);
        filter.frequency.exponentialRampToValueAtTime(220, t + 0.35);
        osc.frequency.setValueAtTime(220, t);
        osc.frequency.exponentialRampToValueAtTime(115, t + 0.35);
        gain.gain.setValueAtTime(0.16, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.39);
        break;
      }

      case 'mic_screech': {
        const osc = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc2.type = 'square';
        filter.type = 'bandpass';
        filter.Q.value = 14;
        filter.frequency.setValueAtTime(2450, t);
        filter.frequency.linearRampToValueAtTime(3100, t + 0.14);
        filter.frequency.linearRampToValueAtTime(2100, t + 0.34);
        osc.frequency.setValueAtTime(2420, t);
        osc.frequency.linearRampToValueAtTime(2980, t + 0.16);
        osc2.frequency.setValueAtTime(1210, t);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.22, t + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
        osc.connect(filter);
        osc2.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc2.start(t);
        osc.stop(t + 0.38);
        osc2.stop(t + 0.38);
        break;
      }

      case 'sad_trombone': {
        const notes = [
          { f1: 293.66, f2: 285, d: 0.28, start: 0 },
          { f1: 277.18, f2: 268, d: 0.28, start: 0.31 },
          { f1: 261.63, f2: 254, d: 0.28, start: 0.62 },
          { f1: 246.94, f2: 205, d: 0.72, start: 0.93 },
        ];
        notes.forEach((n) => {
          const osc = ctx.createOscillator();
          const filter = ctx.createBiquadFilter();
          const gain = ctx.createGain();
          osc.type = 'sawtooth';
          filter.type = 'lowpass';
          filter.frequency.setValueAtTime(950, t + n.start);
          filter.frequency.linearRampToValueAtTime(480, t + n.start + n.d);
          osc.frequency.setValueAtTime(n.f1, t + n.start);
          osc.frequency.linearRampToValueAtTime(n.f2, t + n.start + n.d);
          gain.gain.setValueAtTime(0.001, t + n.start);
          gain.gain.linearRampToValueAtTime(0.18, t + n.start + 0.03);
          gain.gain.exponentialRampToValueAtTime(0.001, t + n.start + n.d);
          osc.connect(filter);
          filter.connect(gain);
          gain.connect(ctx.destination);
          osc.start(t + n.start);
          osc.stop(t + n.start + n.d + 0.02);
        });
        break;
      }

      case 'boss_hit': {
        this.playNoiseBurst(t, 0.14, 1100, 300, 0.25);
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(160, t);
        osc.frequency.exponentialRampToValueAtTime(55, t + 0.16);
        gain.gain.setValueAtTime(0.22, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.17);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.18);
        break;
      }

      case 'door_slam': {
        this.playNoiseBurst(t, 0.12, 420, 120, 0.24);
        break;
      }

      case 'crumble': {
        this.playNoiseBurst(t, 0.2, 700, 220, 0.16);
        break;
      }

      case 'victory': {
        const fanfare = [523.25, 659.25, 783.99, 1046.5, 987.77, 1046.5];
        const offsets = [0, 0.1, 0.2, 0.32, 0.48, 0.6];
        fanfare.forEach((freq, i) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'triangle';
          const s = t + offsets[i];
          const dur = i === fanfare.length - 1 ? 0.55 : 0.16;
          osc.frequency.setValueAtTime(freq, s);
          gain.gain.setValueAtTime(0.001, s);
          gain.gain.linearRampToValueAtTime(0.2, s + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.001, s + dur);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(s);
          osc.stop(s + dur + 0.02);
        });
        break;
      }
    }
  }

  private playNoiseBurst(
    startTime: number,
    duration: number,
    startFreq: number,
    endFreq: number,
    volume: number
  ): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 1.4;
    filter.frequency.setValueAtTime(startFreq, startTime);
    filter.frequency.exponentialRampToValueAtTime(Math.max(60, endFreq), startTime + duration);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(startTime);
    noise.stop(startTime + duration);
  }
}

export const audioEngine = new GameAudioEngine();
