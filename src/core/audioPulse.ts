import type { AudioProfile, HeartRateZone } from './types';

/**
 * Pure Web Audio API procedural heartbeat sound synthesizer.
 * Muted by default and uses zero external audio files.
 */
export class AudioPulseSynthesizer {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private muted = true;
  private profile: AudioProfile = 'lubdub';

  public isMuted(): boolean {
    return this.muted;
  }

  public getProfile(): AudioProfile {
    return this.profile;
  }

  public setProfile(profile: AudioProfile): void {
    this.profile = profile;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (!muted) {
      this.unlock();
    }
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        muted ? 0 : 0.28,
        this.ctx.currentTime,
        0.02
      );
    }
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      const compressor = this.ctx.createDynamicsCompressor();
      compressor.threshold.value = -16;
      compressor.ratio.value = 6;
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.28;
      this.masterGain.connect(compressor);
      compressor.connect(this.ctx.destination);
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
  }

  public triggerBeat(
    bpm: number,
    zone: HeartRateZone,
    intensity: number,
    overrideProfile?: AudioProfile
  ): void {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') {
      return;
    }

    const profile = overrideProfile ?? this.profile;
    const now = this.ctx.currentTime;
    const beatPeriod = 60 / Math.max(35, bpm);

    switch (profile) {
      case 'lubdub':
        this.playLubDub(now, beatPeriod, intensity);
        break;
      case 'chiptune':
        this.playChiptune(now, zone, intensity);
        break;
      case 'cyber':
        this.playCyber(now, zone, intensity);
        break;
      case 'alarm':
        this.playAlarm(now, zone, intensity);
        break;
      case 'comic':
        this.playComic(now, zone, intensity);
        break;
      case 'rpg':
        this.playRpg(now, zone, intensity);
        break;
    }
  }

  private playLubDub(now: number, beatPeriod: number, intensity: number): void {
    const ctx = this.ctx!;
    const out = this.masterGain!;

    const makeThump = (start: number, freqStart: number, freqEnd: number, amp: number, dur: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freqStart, start);
      osc.frequency.exponentialRampToValueAtTime(freqEnd, start + dur);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(amp, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
      osc.connect(gain);
      gain.connect(out);
      osc.start(start);
      osc.stop(start + dur + 0.01);
    };

    const gainScale = 0.72 + intensity * 0.28;
    const dubDelay = Math.min(0.2, beatPeriod * 0.24);
    makeThump(now, 74 + intensity * 12, 34, 0.9 * gainScale, 0.13);
    makeThump(now + dubDelay, 60 + intensity * 10, 30, 0.55 * gainScale, 0.1);
  }

  private playChiptune(now: number, zone: HeartRateZone, intensity: number): void {
    const ctx = this.ctx!;
    const out = this.masterGain!;

    const baseNotes: Record<HeartRateZone, number> = {
      rest: 261.63,
      normal: 329.63,
      elevated: 392.0,
      high: 523.25,
      critical: 659.25,
    };

    const freq = baseNotes[zone];
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.setValueAtTime(freq * 1.25, now + 0.035);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.24 + intensity * 0.12, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  private playCyber(now: number, zone: HeartRateZone, intensity: number): void {
    const ctx = this.ctx!;
    const out = this.masterGain!;

    // Sub impact
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'triangle';
    sub.frequency.setValueAtTime(125, now);
    sub.frequency.exponentialRampToValueAtTime(42, now + 0.11);
    subGain.gain.setValueAtTime(0.55, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    sub.connect(subGain);
    subGain.connect(out);
    sub.start(now);
    sub.stop(now + 0.13);

    // Filtered synth blip
    const blip = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const blipGain = ctx.createGain();
    blip.type = 'sawtooth';
    const pingFreq = zone === 'critical' ? 1320 : 620 + intensity * 460;
    blip.frequency.setValueAtTime(pingFreq, now);
    blip.frequency.exponentialRampToValueAtTime(pingFreq * 0.65, now + 0.07);
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1600, now);
    filter.Q.setValueAtTime(4, now);
    blipGain.gain.setValueAtTime(0.22, now);
    blipGain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    blip.connect(filter);
    filter.connect(blipGain);
    blipGain.connect(out);
    blip.start(now);
    blip.stop(now + 0.09);
  }

  private playAlarm(now: number, zone: HeartRateZone, intensity: number): void {
    const ctx = this.ctx!;
    const out = this.masterGain!;

    const playPip = (start: number, freq: number, dur: number, amp: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(amp, start + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
      osc.connect(gain);
      gain.connect(out);
      osc.start(start);
      osc.stop(start + dur + 0.01);
    };

    const freq = 720 + intensity * 480;
    playPip(now, freq, 0.075, 0.34);
    if (zone === 'critical' || zone === 'high') {
      playPip(now + 0.085, freq * 1.18, 0.065, 0.24);
    }
  }

  private playComic(now: number, zone: HeartRateZone, intensity: number): void {
    const ctx = this.ctx!;
    const out = this.masterGain!;

    // Punchy bass kick
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(160 + intensity * 60, now);
    osc.frequency.exponentialRampToValueAtTime(45, now + 0.1);
    gain.gain.setValueAtTime(0.7, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.12);

    // Accent metallic overtone in high stress
    if (zone === 'high' || zone === 'critical') {
      const accent = ctx.createOscillator();
      const accentGain = ctx.createGain();
      accent.type = 'sawtooth';
      accent.frequency.setValueAtTime(440, now);
      accent.frequency.exponentialRampToValueAtTime(220, now + 0.06);
      accentGain.gain.setValueAtTime(0.18, now);
      accentGain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
      accent.connect(accentGain);
      accentGain.connect(out);
      accent.start(now);
      accent.stop(now + 0.07);
    }
  }

  private playRpg(now: number, zone: HeartRateZone, intensity: number): void {
    const ctx = this.ctx!;
    const out = this.masterGain!;

    const rootMap: Record<HeartRateZone, number> = {
      rest: 392.0,
      normal: 440.0,
      elevated: 523.25,
      high: 587.33,
      critical: 659.25,
    };

    const root = rootMap[zone];
    const playTone = (freq: number, delay: number, amp: number, dur: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + delay);
      gain.gain.setValueAtTime(0.001, now + delay);
      gain.gain.linearRampToValueAtTime(amp, now + delay + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.001, now + delay + dur);
      osc.connect(gain);
      gain.connect(out);
      osc.start(now + delay);
      osc.stop(now + delay + dur + 0.01);
    };

    playTone(root * 0.5, 0, 0.36, 0.14);
    playTone(root, 0.01, 0.22 + intensity * 0.08, 0.12);
    if (zone === 'high' || zone === 'critical') {
      playTone(root * 1.5, 0.04, 0.16, 0.1);
    }
  }

  public dispose(): void {
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
      this.masterGain = null;
    }
  }
}
