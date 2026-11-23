/**
 * Monitor sound, synthesised with WebAudio (§17.2): no sound files.
 * - Pulse tone per heartbeat whose pitch falls with the saturation (about one semitone per %).
 * - Alarm patterns in three priorities: high = 3+2 pulses, medium = 3 pulses, low = 2 soft pulses.
 * - Ventilator breath, phone ring.
 * Browsers only allow audio after a user gesture; `enable()` is called from a button.
 */
import type { AlarmPriority } from '@dsim/physio-engine';

const PULSE_REF_HZ = 880; // pitch at 100 % SpO2 (convention, not a clinical value)
const SEMITONE = Math.pow(2, 1 / 12);

class MonitorAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private volume = 0.6;
  private lastAlarm: Record<AlarmPriority, number> = { high: -1e9, medium: -1e9, low: -1e9 };
  enabled = false;

  enable(): boolean {
    try {
      if (!this.ctx) {
        const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!Ctor) return false;
        this.ctx = new Ctor();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.volume;
        this.master.connect(this.ctx.destination);
      }
      void this.ctx.resume();
      this.enabled = true;
      return true;
    } catch {
      return false;
    }
  }

  disable() {
    this.enabled = false;
    void this.ctx?.suspend();
  }

  setVolume(v: number) {
    this.volume = v;
    if (this.master) this.master.gain.value = v;
  }

  private tone(freq: number, start: number, dur: number, gain: number, type: OscillatorType = 'sine') {
    if (!this.ctx || !this.master) return;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(0, start);
    g.gain.linearRampToValueAtTime(gain, start + 0.008);
    g.gain.setValueAtTime(gain, start + dur - 0.02);
    g.gain.linearRampToValueAtTime(0, start + dur);
    o.connect(g).connect(this.master);
    o.start(start);
    o.stop(start + dur + 0.02);
  }

  /** One pulse beep; pitch drops about a semitone per % below 100 (null = no reliable SpO2). */
  pulse(spo2: number | null) {
    if (!this.enabled || !this.ctx) return;
    const f = spo2 === null ? PULSE_REF_HZ * Math.pow(SEMITONE, -12) : PULSE_REF_HZ * Math.pow(SEMITONE, Math.max(-40, spo2 - 100));
    this.tone(f, this.ctx.currentTime, 0.07, 0.18, 'sine');
  }

  /** Alarm sound for the highest active priority; repeats with a priority-specific interval while active. */
  alarm(priority: AlarmPriority | null, muted: boolean) {
    if (!this.enabled || !this.ctx || !priority || muted) return;
    const now = this.ctx.currentTime;
    const interval = priority === 'high' ? 5 : priority === 'medium' ? 8 : 20;
    if (now - this.lastAlarm[priority] < interval) return;
    this.lastAlarm[priority] = now;
    if (priority === 'high') {
      const f = 988;
      [0, 0.18, 0.36, 0.84, 1.02].forEach((d) => this.tone(f, now + d, 0.14, 0.32, 'square'));
    } else if (priority === 'medium') {
      const f = 740;
      [0, 0.28, 0.56].forEach((d) => this.tone(f, now + d, 0.2, 0.26, 'triangle'));
    } else {
      [0, 0.4].forEach((d) => this.tone(523, now + d, 0.25, 0.16, 'sine'));
    }
  }

  /** Soft breath sound for the ventilator (filtered noise). */
  breath(durationS: number) {
    if (!this.enabled || !this.ctx || !this.master) return;
    const ctx = this.ctx;
    const len = Math.floor(ctx.sampleRate * durationS);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.sin((Math.PI * i) / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 500;
    const g = ctx.createGain();
    g.gain.value = 0.05;
    src.connect(filter).connect(g).connect(this.master);
    src.start();
  }

  /** Short double beep: a lab result or page arrives. */
  beeper() {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.tone(1320, now, 0.06, 0.12, 'sine');
    this.tone(1320, now + 0.12, 0.06, 0.12, 'sine');
  }

  phone() {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    for (let r = 0; r < 2; r++) {
      for (let i = 0; i < 8; i++) {
        this.tone(i % 2 ? 480 : 620, now + r * 1.2 + i * 0.05, 0.05, 0.12, 'sine');
      }
    }
  }
}

export const audio = new MonitorAudio();
