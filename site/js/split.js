// He comes apart into six little ones, each looking where you point, and flows back together.
import { tween, after, cancel, ease } from './tween.js';

const COLOURS = [[0.18, 0.48, 1], [0.1, 0.76, 0.49], [0.55, 0.27, 1], [1, 0.48, 0.1], [1, 0.72, 0], [1, 0.3, 0.55]];

export function setupSplit(jelly, sound, changed) {
  const me = { on: false };
  let size = 1, clock = 0, hop = [];

  me.split = () => {
    if (me.on) return;
    me.on = true; clock = 0;
    cancel('split');
    const s = jelly.s;
    size = s.scale;
    hop = COLOURS.map(() => ({ x: 0, y: 0, born: 0 }));
    jelly.sats.forEach((d, i) => {
      Object.assign(d, { x: s.x, y: s.y, r: 0.2, c: COLOURS[i] });
      tween(hop[i], { born: 1 }, 0.7 + i * 0.05, ease.back);
    });
    tween(s, { scale: size * 0.66 }, 0.7, ease.elastic);
    tween(s, { strand: 0.2 }, 0.18, ease.out, () => tween(s, { strand: 0 }, 0.75));
    jelly.squish(1.3); jelly.splash(s.x, s.y, 10); jelly.cheer(0.9);
    sound.play('stretch'); sound.play('bong', { delay: 0.18 }); [0.22, 0.3, 0.38, 0.46].forEach((t, i) => sound.play('drop2', { delay: t, rate: 1 + i * 0.15, gap: 0 }));
    after(9, me.merge, 'split');
    changed(true);
  };

  me.merge = (instant = false) => {
    if (!me.on) return;
    me.on = false;
    cancel('split');
    const s = jelly.s;
    if (instant === true) { jelly.sats.forEach(d => { d.r = 0; }); tween(s, { strand: 0 }, 0.1); changed(false); return; }
    jelly.sats.forEach(d => tween(d, { x: s.x, y: s.y, r: 0 }, 0.5, ease.in));
    tween(s, { strand: 0.22 }, 0.15, ease.out, () => tween(s, { strand: 0 }, 0.55));
    tween(s, { scale: size }, 0.9, ease.elastic);
    after(0.48, () => { jelly.squish(1.2); jelly.cheer(0.8); sound.play('shrink'); sound.play('bong', { delay: 0.12 }); }, 'split');
    changed(false);
  };

  me.toggle = () => (me.on ? me.merge() : me.split());

  /* tap a little one and it jumps */
  me.poke = p => {
    const i = jelly.sats.findIndex(d => d.r > 0.2 && Math.hypot(p.x - d.x, p.y - d.y) < d.r * 1.4);
    if (i < 0) return false;
    const d = jelly.sats[i];
    hop[i].x += (d.x - p.x) * 2 + Math.random() - 0.5; hop[i].y += 1.6;
    jelly.splash(d.x, d.y, 4, d.c);
    sound.drip(1 + i * 0.12);
    return true;
  };

  me.frame = dt => {
    if (!me.on) return;
    clock += dt;
    const s = jelly.s, narrow = jelly.viewW < 9;
    const rx = narrow ? jelly.viewW * 0.34 : Math.min(5, jelly.viewW * 0.3), ry = narrow ? 2.1 : 1.9;
    const top = jelly.toWorld(0, document.querySelector('.heroCtas').getBoundingClientRect().bottom).y - 0.6;
    const floor = jelly.toWorld(0, document.getElementById('swap').getBoundingClientRect().top).y + 0.6;
    jelly.sats.forEach((d, i) => {
      const h = hop[i], a = i * Math.PI / 3 + clock * 0.35;
      const tx = s.x + Math.cos(a) * rx + h.x;
      const ty = Math.min(top + h.y, Math.max(floor, s.y + Math.sin(a) * ry + Math.sin(clock * 2.6 + i * 1.7) * 0.25 + h.y));
      h.x *= Math.exp(-3 * dt); h.y *= Math.exp(-4 * dt);
      const k = Math.min(1, dt * 7);
      d.x += (s.x + (tx - s.x) * h.born - d.x) * k;
      d.y += (s.y + (ty - s.y) * h.born - d.y) * k;
      d.r = (narrow ? 0.5 : 0.66) * Math.max(0.35, h.born);
    });
  };
  return me;
}
