// Tiny timeline: everything runs on one clock, so animation can be paused or stepped.
export const ease = {
  out: t => 1 - Math.pow(1 - t, 3),
  inOut: t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,
  back: t => 1 + 2.7 * Math.pow(t - 1, 3) + 1.7 * Math.pow(t - 1, 2),
  elastic: t => t === 0 || t === 1 ? t : Math.pow(2, -9 * t) * Math.sin((t * 9 - 0.75) * 2.0944) + 1,
  in: t => t * t * t
};

let tweens = [], timers = [];
export let now = 0;

export function tween(obj, to, dur, fn = ease.out, done) {
  const keys = Object.keys(to);
  tweens = tweens.filter(t => t.obj !== obj || !t.keys.some(k => keys.includes(k)));
  tweens.push({ obj, keys, from: keys.map(k => obj[k]), to: keys.map(k => to[k]), start: now, dur, fn, done });
}
export const after = (delay, fn, group = 'main') => timers.push({ at: now + delay, fn, group });
export const cancel = group => { timers = timers.filter(t => t.group !== group); };

export function update(dt) {
  now += dt;
  const due = timers.filter(t => t.at <= now);
  timers = timers.filter(t => t.at > now);
  due.forEach(t => t.fn());
  for (const t of [...tweens]) {
    const p = Math.min(1, (now - t.start) / t.dur), e = t.fn(p);
    t.keys.forEach((k, i) => { t.obj[k] = t.from[i] + (t.to[i] - t.from[i]) * e; });
    if (p === 1) { tweens.splice(tweens.indexOf(t), 1); t.done?.(); }
  }
}
