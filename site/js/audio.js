// All sounds are synthesised, so there are no audio files to load.
let ctx, on = false;

export const sound = {
  toggle() {
    ctx ??= new AudioContext();
    ctx.resume();
    on = !on;
    this.bloop(360);
    return on;
  },
  bloop(freq = 300, len = 0.22) {
    if (!on) return;
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
    o.type = 'sine';
    o.frequency.setValueAtTime(freq * 1.8, t);
    o.frequency.exponentialRampToValueAtTime(freq * 0.55, t + len * 0.45);
    o.frequency.exponentialRampToValueAtTime(freq * 1.25, t + len);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.18, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(ctx.destination);
    o.start(t); o.stop(t + len);
  }
};
