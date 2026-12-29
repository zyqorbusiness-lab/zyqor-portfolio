// Recorded sounds: Google's Material Design sound set (CC BY 4.0) and Kenney's interface pack (CC0).
// Browsers only allow audio after the first tap, click or key press, so it wakes up then.
const KEY = 'z-sound';
const FILES = ['tap', 'hover', 'open', 'shut', 'hello', 'chime', 'up', 'down', 'whoosh', 'back', 'forward', 'party', 'sparkle', 'win', 'gold', 'no',
  'drop1', 'drop2', 'drop3', 'plop', 'bong', 'pluck', 'grow', 'stretch', 'shrink', 'glass'];
let ctx, out, on = true;
try { on = localStorage.getItem(KEY) !== '0'; } catch { /* private mode */ }
const data = new Map(), buffers = new Map(), last = new Map();

// fetch early, decode once there is a context
const fetched = Promise.all(FILES.map(n => fetch(`sounds/${n}.mp3`).then(r => r.ok ? r.arrayBuffer() : null).then(b => b && data.set(n, b)).catch(() => {})));
let decoding;
function decode() {
  decoding ??= fetched.then(() => Promise.all([...data].map(([n, b]) => ctx.decodeAudioData(b).then(a => buffers.set(n, a)).catch(() => {}))));
  return decoding;
}
function context() {
  if (ctx) return ctx;
  ctx = new AudioContext();
  out = ctx.createDynamicsCompressor();
  const master = ctx.createGain();
  master.gain.value = 0.8;
  out.connect(master).connect(ctx.destination);
  decode();
  return ctx;
}

export const sound = {
  get on() { return on; },
  get running() { return ctx?.state === 'running'; },
  // some browsers allow sound at once for sites you use often
  probe() { if (on) context(); return this.running; },
  // call from a real gesture
  unlock() {
    if (!on) return Promise.resolve();
    context();
    const awake = ctx.state === 'running' ? Promise.resolve() : ctx.resume().catch(() => {});
    return Promise.race([Promise.all([awake, decode()]), new Promise(r => setTimeout(r, 900))]);
  },
  toggle() {
    on = !on;
    try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* fine */ }
    if (on) this.unlock().then(() => this.play('up'));
    return on;
  },
  play(name, { rate = 1, gain = 0.6, delay = 0, gap = 0.03 } = {}) {
    if (!on || !ctx || !(ctx.state === 'running' || navigator.userActivation?.isActive)) return;
    const buffer = buffers.get(name);
    if (!buffer) return;
    const at = ctx.currentTime + delay;
    if (Math.abs(at - (last.get(name) ?? -9)) < gap) return;   // never pile the same sound on itself
    last.set(name, at);
    const src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = buffer;
    src.playbackRate.value = rate;
    g.gain.value = gain;
    src.connect(g).connect(out);
    src.start(at);
  },
  // a little wet drop, pitched a bit differently every time
  drip(rate = 1, gain = 0.45) { this.play(['drop1', 'drop2', 'drop3'][Math.random() * 3 | 0], { rate: rate * (0.9 + Math.random() * 0.2), gain }); },
  joy() {
    this.play('party', { gain: 0.75 });
    this.play('sparkle', { gain: 0.5, delay: 0.55 });
    [0.1, 0.32, 0.8, 1.05, 1.6, 1.85].forEach((t, i) => this.play(i % 2 ? 'plop' : 'drop2', { delay: t, rate: 0.9 + i * 0.12, gain: 0.45, gap: 0 }));
  },
  sad() {
    this.play('back', { rate: 0.72, gain: 0.7 });
    this.play('down', { rate: 0.7, gain: 0.55, delay: 0.3 });
    this.play('plop', { rate: 0.55, gain: 0.35, delay: 0.75 });
  },
  aww() {
    this.play('up', { rate: 1.18, gain: 0.45 });
    this.play('pluck', { rate: 0.8, gain: 0.25, delay: 0.12 });
  },
  giggle() { [0, 0.09, 0.18].forEach((t, i) => this.play('drop1', { rate: 1.1 + i * 0.22, gain: 0.35, delay: t, gap: 0 })); },
  hello() { this.play('hello', { gain: 0.5 }); }
};
