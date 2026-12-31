/**
 * Nahtloser Loop über zwei sich kurz überblendende BufferSources.
 * Verdeckt Sample-Grenzen-Artefakte (OGG-Framing) und ermöglicht saubere
 * Gain-Übergänge zwischen Musik-/Ambience-/Engine-Zuständen.
 */
export class LoopVoice {
  readonly output: GainNode;
  private readonly ctx: AudioContext;
  private readonly buffer: AudioBuffer;
  private readonly xfade: number;
  private readonly duration: number;
  private running = false;
  private current: { src: AudioBufferSourceNode; gain: GainNode } | null = null;
  private timer: number | null = null;
  private nextSwap = 0;
  private target = 0;
  private rate = 1;

  constructor(ctx: AudioContext, destination: AudioNode, buffer: AudioBuffer, xfade = 0.03) {
    this.ctx = ctx;
    this.buffer = buffer;
    this.xfade = Math.min(xfade, buffer.duration * 0.25);
    this.duration = buffer.duration;
    this.output = ctx.createGain();
    this.output.gain.value = 0;
    this.output.connect(destination);
  }

  setGain(value: number, timeConstant = 0.25): void {
    if (Math.abs(value - this.target) < 0.008) return;
    this.target = value;
    this.output.gain.setTargetAtTime(value, this.ctx.currentTime, timeConstant);
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    const t0 = this.ctx.currentTime + 0.05;
    this.current = this.spawn(t0, 0.012);
    this.nextSwap = t0 + this.duration / this.rate - this.xfade;
    this.scheduleNext();
  }

  private spawn(when: number, fadeIn: number): { src: AudioBufferSourceNode; gain: GainNode } {
    const src = this.ctx.createBufferSource();
    src.buffer = this.buffer;
    src.playbackRate.value = this.rate;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0, when);
    gain.gain.linearRampToValueAtTime(1, when + Math.max(0.002, fadeIn));
    src.connect(gain);
    gain.connect(this.output);
    src.start(when);
    return { src, gain };
  }

  private scheduleNext(): void {
    const delayMs = Math.max(0, (this.nextSwap - this.ctx.currentTime - this.xfade - 0.18) * 1000);
    this.timer = window.setTimeout(() => {
      this.timer = null;
      if (!this.running) return;
      const at = Math.max(this.ctx.currentTime + 0.005, this.nextSwap);
      const old = this.current;
      const next = this.spawn(at, this.xfade);
      if (old) {
        old.gain.gain.setValueAtTime(1, at);
        old.gain.gain.linearRampToValueAtTime(0, at + this.xfade);
        old.src.stop(at + this.xfade + 0.03);
        const cleanupMs = Math.max(30, (at + this.xfade - this.ctx.currentTime + 0.1) * 1000);
        window.setTimeout(() => {
          try {
            old.src.disconnect();
            old.gain.disconnect();
          } catch {
            // bereits getrennt
          }
        }, cleanupMs);
      }
      this.current = next;
      this.nextSwap = at + this.duration / this.rate - this.xfade;
      this.scheduleNext();
    }, delayMs);
  }

  setPlaybackRate(rate: number): void {
    const next = Math.max(0.6, Math.min(1.6, rate));
    if (Math.abs(next - this.rate) < 0.004) return;
    this.rate = next;
    this.current?.src.playbackRate.setTargetAtTime(next, this.ctx.currentTime, 0.12);
  }

  dispose(): void {
    this.running = false;
    if (this.timer !== null) window.clearTimeout(this.timer);
    this.timer = null;
    try {
      this.current?.src.stop();
      this.current?.src.disconnect();
      this.current?.gain.disconnect();
    } catch {
      // ignore
    }
    this.output.disconnect();
  }
}

