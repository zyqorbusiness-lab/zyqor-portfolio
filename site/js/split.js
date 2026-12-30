// Split: he pinches off six little ones, one at a time, so each birth can be watched. A neck of
// jelly stretches, snaps, and the little one turns into something the studio makes. Putting him
// back swallows them one by one.
import { tween, after, cancel, ease } from './tween.js';

const KIDS = [
  ['Websites', 'I build websites', [0.18, 0.48, 1]], ['Apps', 'I build apps', [0.08, 0.74, 0.46]],
  ['3D', 'I make it 3D', [0.55, 0.27, 1]], ['Games', 'I make games', [1, 0.48, 0.1]],
  ['Brands', 'I design brands', [1, 0.7, 0]], ['Launches', 'I put it live', [1, 0.24, 0.3]]
];
const DEG = Math.PI / 180;
// clockwise around him: flat hexagon on wide screens, pointed on tall ones
const WIDE = [180, 120, 60, 0, -60, -120], TALL = [150, 90, 30, -30, -90, -150];

export function setupSplit(jelly, sound, changed) {
  const me = { on: false };
  let home = null, clock = 0, hop = [], out = [], busy = false, slots = [];
  const layer = document.createElement('div');
  layer.id = 'splitLabels'; layer.setAttribute('aria-hidden', 'true');
  layer.innerHTML = KIDS.map(([name, , c]) => `<span style="--c:rgb(${c.map(v => v * 215 | 0)})">${name}</span>`).join('');
  document.body.appendChild(layer);
  const tag = i => layer.children[i];
  const s = jelly.s, sats = jelly.sats;

  // the room between the menu and the buttons decides where the six stand
  function layout() {
    const tall = jelly.viewW < 9;
    const ceil = jelly.toWorld(0, document.querySelector('nav').getBoundingClientRect().bottom).y;
    const floor = jelly.toWorld(0, document.getElementById('swap').getBoundingClientRect().top).y;
    const half = Math.max(1.6, (ceil - floor) / 2), cy = (ceil + floor) / 2 + 0.08;
    const size = tall ? 0.5 : Math.min(0.72, half * 0.2);
    const rx = tall ? jelly.viewW * 0.31 : Math.min(5.4, jelly.viewW * 0.33), ry = Math.max(1.2, half - size * 1.72 - 0.15);
    const main = tall ? 0.46 : Math.min(0.62, half * 0.17);
    slots = (tall ? TALL : WIDE).map(a => ({ x: Math.cos(a * DEG) * rx, y: Math.sin(a * DEG) * ry }));
    return { cy, size, main };
  }

  function clear() {
    jelly.focus = null;
    sats.forEach(d => { d.r = 0; d.tether = true; tween(d, { shape: 0 }, 0.01); });
    [...layer.children].forEach((el, i) => { el.classList.remove('in'); el.textContent = KIDS[i][0]; });
    document.body.classList.remove('splitting');
  }

  me.split = () => {
    if (me.on) return;
    cancel('split');
    if (!busy) home = { x: s.x, y: s.y, scale: s.scale, wordA: s.wordA };
    me.on = busy = true; clock = 0;
    clear();
    document.body.classList.add('splitting');
    const { cy, main } = layout();
    hop = KIDS.map(() => ({ x: 0, y: 0 }));
    out = KIDS.map(() => ({ k: 0, size: 0 }));
    sats.forEach((d, i) => Object.assign(d, { x: 0, y: cy, r: 0, c: KIDS[i][2], tether: false }));
    tween(s, { x: 0, y: cy, scale: main * 1.65, wordA: home.wordA * 0.45, strand: 0 }, 0.45, ease.inOut);
    sound.play('grow', { gain: 0.7 });
    changed(true);

    KIDS.forEach((kid, i) => {
      const t = 0.5 + i * 0.72, at = (dt, fn) => after(t + dt, fn, 'split');
      // he turns to the empty place and gathers himself
      at(-0.2, () => {
        const p = slots[i], side = Math.abs(p.x) > Math.abs(p.y);
        jelly.focus = { x: s.x + p.x, y: s.y + p.y };
        tween(s, { sx: side ? 1.24 : 0.82, sy: side ? 0.82 : 1.24, mouth: 1 }, 0.2, ease.inOut);
      });
      // a little one is squeezed out, still joined by a neck of jelly
      at(0, () => {
        sats.forEach((d, n) => { d.tether = n === i; });
        s.strand = 0.36;
        tween(s, { strand: 0.015 }, 0.46, ease.in);
        tween(out[i], { k: 1 }, 0.7, ease.back);
        tween(out[i], { size: 1 }, 0.4, ease.out);
        tween(s, { sx: 1, sy: 1 }, 0.6, ease.elastic);
        sound.play('stretch', { rate: 1 + i * 0.06, gain: 0.55, gap: 0 });
      });
      // snap
      at(0.42, () => {
        const d = sats[i];
        d.tether = false; s.strand = 0;
        jelly.splash((s.x + d.x) / 2, (s.y + d.y) / 2, 4, kid[2]);
        jelly.squish(0.75);
        tween(s, { scale: main * (1.65 - 0.65 * (i + 1) / 6), mouth: 0 }, 0.5, ease.elastic);
        sound.play('plop', { rate: 0.9 + i * 0.11, gain: 0.8, gap: 0 });
      });
      // and becomes his own thing
      at(0.52, () => {
        tween(sats[i], { shape: 1 }, 0.45, ease.back);
        tag(i).classList.add('in');
        sound.play('drop1', { rate: 1 + i * 0.13, gain: 0.5, gap: 0 });
      });
    });
    after(0.5 + KIDS.length * 0.72 + 0.1, () => {
      jelly.focus = null; jelly.cheer(1.2); sound.play('chime', { gain: 0.6 });
    }, 'split');
    after(20, () => me.merge(), 'split');
  };

  me.merge = (instant = false) => {
    if (!busy || (!me.on && instant !== true)) return;
    const was = me.on;
    me.on = false;
    cancel('split');
    if (instant === true) {
      busy = false; clear();
      tween(s, { ...home, strand: 0, sx: 1, sy: 1, mouth: 0 }, 0.3, ease.out);
      if (was) changed(false);
      return;
    }
    changed(false);
    const born = KIDS.map((_, i) => i).filter(i => out[i].size > 0).reverse();
    const start = s.scale;
    born.forEach((i, n) => {
      const t = n * 0.34, at = (dt, fn) => after(t + dt, fn, 'split');
      at(0, () => {
        const d = sats[i];
        jelly.focus = { x: d.x, y: d.y };
        tag(i).classList.remove('in');
        tween(d, { shape: 0 }, 0.18);
        sats.forEach((o, k) => { o.tether = k === i; });
        s.strand = 0.04;
        tween(s, { strand: 0.3 }, 0.3, ease.out);
        tween(out[i], { k: 0 }, 0.36, ease.in);
      });
      // gulp
      at(0.36, () => {
        out[i].size = 0; sats[i].tether = false; s.strand = 0;
        jelly.squish(0.8);
        tween(s, { scale: start + (home.scale - start) * (n + 1) / born.length }, 0.4, ease.elastic);
        sound.play('drop2', { rate: 1.6 - n * 0.14, gain: 0.7, gap: 0 });
      });
    });
    after(born.length * 0.34 + 0.15, () => {
      busy = false; clear();
      tween(s, { ...home, sx: 1, sy: 1, mouth: 0 }, 0.7, ease.elastic);
      jelly.cheer(0.9); sound.play('bong', { gain: 0.7 });
    }, 'split');
  };

  me.toggle = () => (me.on ? me.merge() : me.split());

  /* tap a little one: it jumps and says what it does */
  me.poke = p => {
    const i = sats.findIndex(d => d.r > 0.2 && Math.hypot(p.x - d.x, p.y - d.y) < d.r * 1.7);
    if (i < 0) return false;
    const d = sats[i];
    hop[i].x += (d.x - p.x) * 1.2 + Math.random() * 0.6 - 0.3; hop[i].y += 1.2;
    jelly.splash(d.x, d.y, 5, d.c);
    tag(i).textContent = KIDS[i][1];
    after(1.6, () => { tag(i).textContent = KIDS[i][0]; }, 'split');
    sound.drip(1 + i * 0.12);
    return true;
  };

  me.frame = dt => {
    if (!busy) return;
    clock += dt;
    const { size } = layout();
    sats.forEach((d, i) => {
      const h = hop[i], o = out[i], p = slots[i];
      h.x *= Math.exp(-3 * dt); h.y *= Math.exp(-4 * dt);
      d.x = s.x + p.x * o.k + (Math.sin(clock * 1.7 + i * 2.1) * 0.08 + h.x) * o.k;
      d.y = s.y + p.y * o.k + (Math.sin(clock * 2.3 + i * 1.7) * 0.11 + h.y) * o.k;
      d.r = o.size > 0.01 ? size * (0.45 + 0.55 * o.size) : 0;
      if (d.r) tag(i).style.translate = `calc(${(d.x / jelly.viewW + 0.5) * innerWidth}px - 50%) ${(0.5 - (d.y - d.r * 1.45 - 0.05) / 10) * innerHeight}px`;
    });
  };
  return me;
}
