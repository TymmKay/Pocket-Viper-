class RetroSoundEngine {
  private ctx: AudioContext | null = null;
  private enabled: boolean = true;

  public setEnabled(enabled: boolean) {
    this.enabled = enabled;
  }

  private getContext(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'square',
    volume: number = 0.06,
    delay: number = 0,
    endFreq?: number
  ) {
    const ctx = this.getContext();
    if (!ctx) return;

    const startTime = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), startTime + duration);
    }

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(volume, startTime + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.01);
  }

  public playTurn() {
    this.playTone(210, 0.035, 'triangle', 0.03, 0, 260);
  }

  public playEat() {
    this.playTone(523.25, 0.06, 'square', 0.055, 0);
    this.playTone(698.46, 0.09, 'square', 0.055, 0.055);
  }

  public playBonus() {
    this.playTone(587.33, 0.055, 'square', 0.06, 0);
    this.playTone(783.99, 0.055, 'square', 0.06, 0.05);
    this.playTone(987.77, 0.055, 'square', 0.06, 0.1);
    this.playTone(1174.66, 0.14, 'square', 0.065, 0.15);
  }

  public playStart() {
    this.playTone(392.0, 0.06, 'square', 0.05, 0);
    this.playTone(523.25, 0.08, 'square', 0.05, 0.06);
  }

  public playPause() {
    this.playTone(440, 0.05, 'triangle', 0.05, 0);
    this.playTone(330, 0.07, 'triangle', 0.04, 0.05);
  }

  public playGameOver() {
    this.playTone(330, 0.11, 'sawtooth', 0.065, 0, 240);
    this.playTone(240, 0.12, 'sawtooth', 0.065, 0.11, 175);
    this.playTone(175, 0.24, 'square', 0.07, 0.23, 85);
  }
}

export const soundEngine = new RetroSoundEngine();
