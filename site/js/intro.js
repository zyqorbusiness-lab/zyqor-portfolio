// Opening film: a drop lands, wakes and looks around, bursts into six little ones that each turn
// into something the studio makes, then he pulls them all back in and the page pours out of him.
import { tween, after, cancel, ease } from './tween.js';

const SERVICES = [
  ['Websites', [0.18, 0.48, 1]], ['Apps', [0.08, 0.74, 0.46]], ['3D', [0.55, 0.27, 1]],
  ['Games', [1, 0.48, 0.1]], ['Brands', [1, 0.7, 0]], ['Launches', [1, 0.24, 0.3]]
];

export function playIntro(jelly, sound, finish) {
  const s = jelly.s, sats = jelly.sats, labels = document.getElementById('introLabels');
  const ring = { a: Math.PI / 2, size: 0 };
  const reach = sats.map(() => ({ r: 0 }));
  let done = false, running = true;
  // on tall screens he is smaller, so the six have room around him
  const fit = jelly.viewW < 9 ? 0.74 : 1;

  labels.innerHTML = SERVICES.map(([name, c]) => `<span style="--c:rgb(${c.map(v => v * 200 | 0)})">${name}</span>`).join('');
  jelly.set('drop');
  // he starts just above the screen, so the fall is seen from the first frames
  Object.assign(s, { x: 0, y: 6.5, scale: fit, sx: 0.7, sy: 1.45, face: 0, open: 0.05, wordA: 0 });
  sats.forEach(d => { d.shape = 0; d.r = 0; });

  const at = (t, fn) => after(t, fn, 'intro');
  const look = (x, y) => { jelly.focus = { x, y }; };

  // he falls, splats, and wakes
  at(0.02, () => { tween(s, { y: -0.3 }, 0.4, t => t * t); sound.play('whoosh', { gain: 0.8 }); });
  at(0.42, () => {
    jelly.squish(1.35); tween(s, { y: 0 }, 0.7, ease.elastic); jelly.splash(0, -1.2, 16);
    sound.play('bong', { rate: 0.8, gain: 0.8 }); sound.play('plop', { delay: 0.05, gain: 0.7 });
  });
  at(0.78, () => { s.face = 1; tween(s, { open: 1 }, 0.25, ease.back); sound.play('up', { gain: 0.5 }); });
  // who is there?
  at(0.98, () => { look(-7, 1); sound.play('pluck', { gain: 0.25 }); });
  at(1.28, () => { look(7, 1); sound.play('pluck', { gain: 0.25, rate: 1.25 }); });
  at(1.58, () => { jelly.focus = null; tween(s, { open: 0.05 }, 0.08, ease.out, () => tween(s, { open: 1 }, 0.12)); });
  // a deep breath
  at(1.66, () => { sound.play('grow', { gain: 0.65 }); tween(s, { sx: 1.3, sy: 0.72, mouth: 1 }, 0.2, ease.out, () => tween(s, { sx: 0.8, sy: 1.26, wob: 1 }, 0.2, ease.in)); });
  // burst
  at(2.06, () => {
    jelly.squish(1.1); sound.play('sparkle', { gain: 0.65 }); sound.play('bong', { gain: 0.7 });
    sats.forEach((d, i) => {
      d.c = SERVICES[i][1];
      reach[i].r = 0;
      tween(reach[i], { r: 1 }, 0.75 + i * 0.03, ease.back);
      sound.play('drop2', { delay: i * 0.05, rate: 0.85 + i * 0.13, gain: 0.5, gap: 0 });
    });
    tween(s, { scale: 0.7 * fit, strand: 0.19, mouth: 0 }, 0.6, ease.out);
    tween(ring, { size: 0.72 }, 0.5, ease.back);
    // stop where no one sits on top of him: flat hexagon on wide screens, pointed on tall ones
    tween(ring, { a: jelly.viewW < 9 ? Math.PI / 2 + Math.PI * 2 / 3 : Math.PI }, 1.7, ease.out);
  });
  at(2.56, () => tween(s, { strand: 0 }, 0.3, ease.inOut));
  // one after another they become what the studio makes, and he watches each one
  SERVICES.forEach((_, i) => at(2.66 + i * 0.17, () => {
    const d = sats[i];
    tween(d, { shape: 1 }, 0.5, ease.back);
    look(d.x, d.y);
    jelly.splash(d.x, d.y, 3, d.c);
    labels.children[i]?.classList.add('in');
    sound.play('plop', { rate: 0.9 + i * 0.11, gain: 0.55, gap: 0 }); sound.play('drop1', { rate: 1 + i * 0.12, gain: 0.35, gap: 0 });
  }));
  // everyone cheers
  at(3.91, () => { jelly.focus = null; tween(s, { happy: 1, mouth: 1 }, 0.15); jelly.hopOnce(0.8); sound.play('chime', { gain: 0.6 }); });
  // and back in they spiral
  at(4.43, () => {
    sound.play('shrink', { gain: 0.6 }); sound.play('whoosh', { gain: 0.7, rate: 1.2 });
    [...labels.children].forEach(el => el.classList.remove('in'));
    tween(s, { happy: 0, mouth: 0, strand: 0.2 }, 0.2);
    sats.forEach((d, i) => { tween(d, { shape: 0 }, 0.22); tween(reach[i], { r: 0 }, 0.55, ease.in); });
    tween(ring, { a: ring.a + 2.4 }, 0.55, ease.in);
    tween(ring, { size: 0.2 }, 0.34, ease.out);
  });
  at(4.98, () => {
    sats.forEach(d => { d.r = 0; }); running = false;
    tween(s, { strand: 0 }, 0.1);
    tween(s, { scale: 1.3 * fit }, 0.7, ease.elastic);
    jelly.squish(1.3);
    SERVICES.forEach(([, c]) => jelly.splash(0, 0, 3, c));
    sound.play('party', { gain: 0.65 }); sound.play('bong', { rate: 1.1 }); sound.play('plop', { delay: 0.08 });
  });
  at(5.38, () => end());

  function end() {
    if (done) return;
    done = true; running = false;
    cancel('intro');
    jelly.focus = null;
    // tweens replace whatever was still running, so a skip can't leave anything half way
    sats.forEach(d => { d.r = 0; tween(d, { shape: 0 }, 0.01); });
    labels.innerHTML = '';
    Object.assign(s, { face: 1, open: 1 });
    tween(s, { sx: 1, sy: 1, mouth: 0, strand: 0, happy: 0 }, 0.2);
    finish();
  }

  return {
    skip: end,
    // called every frame: place the six little ones around him
    frame() {
      if (!running) return;
      const narrow = jelly.viewW < 9;
      const rx = narrow ? jelly.viewW * 0.34 : 4.6, ry = narrow ? 3.75 : 3.2;
      const size = ring.size * (narrow ? 0.72 : 1);
      sats.forEach((d, i) => {
        const a = ring.a + i * Math.PI / 3, k = reach[i].r;
        d.x = s.x + Math.cos(a) * rx * k; d.y = s.y + Math.sin(a) * ry * k;
        d.r = k > 0.01 ? size : 0;
        const el = labels.children[i];
        // `translate`, not `transform`: the pop-in `scale` must not shrink the position too
        if (el && d.r > 0.01) el.style.translate = `calc(${(d.x / jelly.viewW + 0.5) * innerWidth}px - 50%) ${(0.5 - (d.y - d.r * 1.5 - 0.05) / 10) * innerHeight}px`;
      });
    }
  };
}
