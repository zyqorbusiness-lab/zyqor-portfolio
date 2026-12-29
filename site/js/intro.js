// Opening film: a drop falls, wakes up, bursts into six services, pulls them back and floods the page.
import { tween, after, cancel, ease } from './tween.js';

const SERVICES = [
  ['Websites', [0.18, 0.48, 1]], ['Apps', [0.1, 0.76, 0.49]], ['3D', [0.55, 0.27, 1]],
  ['Games', [1, 0.48, 0.1]], ['Brands', [1, 0.7, 0]], ['Launch', [1, 0.24, 0.24]]
];

export function playIntro(jelly, sound, finish) {
  const s = jelly.s, sats = jelly.sats, labels = document.getElementById('introLabels');
  const orbit = { r: 0, a: 0.5, size: 0 };
  let done = false, running = true;

  labels.innerHTML = SERVICES.map(([name]) => `<span>${name}</span>`).join('');
  jelly.set('drop');
  Object.assign(s, { x: 0, y: 8, scale: 1, sx: 0.7, sy: 1.45, face: 0, open: 0.05, wordA: 0 });

  const at = (t, fn) => after(t, fn, 'intro');
  at(0.35, () => { tween(s, { y: -0.2 }, 0.55, ease.in); sound.play('whoosh', { gain: 0.8 }); });
  at(0.9, () => { jelly.squish(1.25); tween(s, { y: 0 }, 0.7, ease.elastic); jelly.splash(0, -1.2, 12); sound.play('bong', { rate: 0.8, gain: 0.8 }); sound.play('plop', { delay: 0.05, gain: 0.7 }); });
  at(1.45, () => { s.face = 1; tween(s, { open: 1 }, 0.25, ease.back); sound.play('up', { gain: 0.6 }); });
  at(1.95, () => { sound.play('pluck', { gain: 0.3 }); tween(s, { open: 0.05 }, 0.09, ease.out, () => tween(s, { open: 1 }, 0.14)); });
  at(2.35, () => { sound.play('grow', { gain: 0.6 }); tween(s, { sx: 0.82, sy: 1.22, mouth: 1, wob: 1 }, 0.3, ease.inOut); });
  at(2.7, () => {
    jelly.squish(1); sound.play('sparkle', { gain: 0.6 }); sound.play('bong', { gain: 0.6 });
    [0.04, 0.12, 0.2, 0.28, 0.36, 0.44].forEach((t, i) => sound.play('drop2', { delay: t, rate: 0.85 + i * 0.13, gain: 0.5, gap: 0 }));
    sats.forEach((d, i) => { d.c = SERVICES[i][1]; });
    tween(s, { scale: 0.68, strand: 0.17, mouth: 0 }, 0.7, ease.out);
    tween(orbit, { r: 1, size: 0.66 }, 0.95, ease.back);
    tween(orbit, { a: 2.3 }, 2.5, ease.inOut);
    labels.classList.add('on');
  });
  at(3.45, () => tween(s, { strand: 0 }, 0.45, ease.inOut));
  at(4.7, () => {
    sound.play('shrink', { gain: 0.6 }); sound.play('whoosh', { gain: 0.6, rate: 1.2 });
    labels.classList.remove('on');
    tween(s, { strand: 0.2 }, 0.2);
    tween(orbit, { r: 0 }, 0.5, ease.in);
  });
  at(5.22, () => {
    sats.forEach(d => { d.r = 0; }); orbit.size = 0; running = false;
    tween(s, { strand: 0 }, 0.1);
    tween(s, { scale: 1.2 }, 0.8, ease.elastic);
    jelly.squish(1.2); jelly.splash(0, 0, 12); sound.play('party', { gain: 0.65 }); sound.play('bong', { rate: 1.1 }); sound.play('plop', { delay: 0.08 });
  });
  at(5.65, () => end());

  function end() {
    if (done) return;
    done = true; running = false;
    cancel('intro');
    sats.forEach(d => { d.r = 0; });
    labels.classList.remove('on');
    Object.assign(s, { face: 1, open: 1, mouth: 0, strand: 0 });
    finish();
  }

  return {
    skip: end,
    // called every frame: place the six satellites on their ring
    frame() {
      if (!running) return;
      const narrow = jelly.viewW < 9;
      const rx = (narrow ? jelly.viewW * 0.34 : 4.6) * orbit.r, ry = 3.3 * orbit.r;
      sats.forEach((d, i) => {
        const a = orbit.a + i * Math.PI / 3;
        d.x = s.x + Math.cos(a) * rx; d.y = s.y + Math.sin(a) * ry;
        d.r = orbit.size * (narrow ? 0.72 : 1);
        const el = labels.children[i];
        el.style.transform = `translate(-50%,0) translate(${(d.x / jelly.viewW + 0.5) * innerWidth}px,${(0.5 - (d.y - d.r - 0.12) / 10) * innerHeight}px)`;
      });
    }
  };
}
