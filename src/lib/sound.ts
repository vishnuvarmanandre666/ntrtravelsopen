/**
 * Pure Web Audio API celebration sound synthesizer for the launch ceremony.
 * Zero external audio files required — works offline and in single-file deployments.
 */
class LaunchSoundEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;
  private timers: number[] = [];

  private ensureContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setEnabled(enabled: boolean) {
    this.enabled = enabled;
    if (!enabled) this.stopAll();
  }

  public stopAll() {
    for (const id of this.timers) {
      window.clearTimeout(id);
    }
    this.timers = [];
  }

  private schedule(ms: number, fn: () => void) {
    const id = window.setTimeout(() => {
      if (this.enabled) fn();
    }, ms);
    this.timers.push(id);
  }

  /** Soft tick for 3-2-1 countdown */
  public playCountdownTick(finalTick = false) {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(finalTick ? 880 : 520, now);
    osc.frequency.exponentialRampToValueAtTime(finalTick ? 1174.66 : 440, now + 0.14);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(finalTick ? 0.18 : 0.11, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  /** Click chime + swoosh + rising shimmer + firework bursts synced to the 192-frame sequence */
  public playCeremony(durationMs: number) {
    this.stopAll();
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    // 1. Crisp button confirmation chime (frame 1)
    this.playChime(ctx, 523.25, 0.12, 0.45);
    this.playChime(ctx, 659.25, 0.08, 0.55, 0.06);

    // 2. Balloon rise / anticipation swell (~16% of sequence)
    this.schedule(durationMs * 0.16, () => {
      if (!this.ctx) return;
      this.playWhoosh(this.ctx, 0.9, 0.07);
    });

    // 3. Ribbon bow unveil shimmer (~40% of sequence)
    this.schedule(durationMs * 0.42, () => {
      if (!this.ctx) return;
      this.playChime(this.ctx, 783.99, 0.09, 0.9);
      this.playChime(this.ctx, 1046.5, 0.08, 1.1, 0.08);
      this.playChime(this.ctx, 1318.5, 0.07, 1.2, 0.16);
    });

    // 4. Golden swirl sparkle (~62% of sequence)
    this.schedule(durationMs * 0.62, () => {
      if (!this.ctx) return;
      this.playSparkleRun(this.ctx);
    });

    // 5. Center firework burst (~80% of sequence)
    this.schedule(durationMs * 0.80, () => {
      if (!this.ctx) return;
      this.playFirework(this.ctx, 0.16);
    });

    // 6. Grand finale double firework + triumph chord (~92% of sequence)
    this.schedule(durationMs * 0.92, () => {
      if (!this.ctx) return;
      this.playFirework(this.ctx, 0.19);
      this.playTriumphChord(this.ctx);
    });
  }

  private playChime(ctx: AudioContext, freq: number, peak: number, duration: number, delay = 0) {
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, start);

    gain.gain.setValueAtTime(0.001, start);
    gain.gain.linearRampToValueAtTime(peak, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0008, start + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + duration + 0.05);
  }

  private playWhoosh(ctx: AudioContext, duration: number, peak: number) {
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(280, ctx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(1600, ctx.currentTime + duration * 0.7);
    filter.Q.value = 1.4;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(peak, ctx.currentTime + duration * 0.45);
    gain.gain.exponentialRampToValueAtTime(0.0008, ctx.currentTime + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start();
    noise.stop(ctx.currentTime + duration + 0.05);
  }

  private playSparkleRun(ctx: AudioContext) {
    const notes = [880, 1046.5, 1174.66, 1318.5, 1567.98, 1760];
    notes.forEach((freq, i) => {
      this.playChime(ctx, freq, 0.045, 0.5, i * 0.07);
    });
  }

  private playFirework(ctx: AudioContext, peak: number) {
    const now = ctx.currentTime;
    // Soft low pop
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.32);
    oscGain.gain.setValueAtTime(peak, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    osc.connect(oscGain);
    oscGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.38);

    // Filtered crackle tail
    const duration = 0.85;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const env = Math.pow(1 - i / bufferSize, 1.8);
      data[i] = (Math.random() * 2 - 1) * env * (Math.random() > 0.72 ? 1.4 : 0.45);
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.value = 1400;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(peak * 0.65, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
  }

  private playTriumphChord(ctx: AudioContext) {
    const chord = [261.63, 329.63, 392.0, 523.25, 659.25];
    chord.forEach((freq, i) => {
      const start = ctx.currentTime + i * 0.03;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = i < 2 ? "triangle" : "sine";
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.042, start + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.0008, start + 2.2);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 2.3);
    });
  }
}

export const soundEngine = new LaunchSoundEngine();
