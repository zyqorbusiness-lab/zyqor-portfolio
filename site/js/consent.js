// The jelly asks before anything is counted, on a slab of liquid glass the shader draws behind this card.
// Nothing is recorded unless the visitor taps Yes.
import { tween, after, cancel, ease } from './tween.js';

const KEY = 'z-an';
const MINIS = [[0.18, 0.55, 1], [0.1, 0.82, 0.55], [1, 0.72, 0], [1, 0.5, 0.12], [0.62, 0.35, 1], [0.1, 0.8, 0.85]];
export function storedChoice() { try { return localStorage.getItem(KEY); } catch { return 'unavailable'; } }
export function loadStats() {
  if (document.getElementById('zan-script')) return;
  const s = document.createElement('script');
  s.id = 'zan-script'; s.src = 'assets/analytics.js';
  document.body.appendChild(s);
}

export function askConsent(jelly, sound, paint, done) {
  const box = document.getElementById('consent'), card = box.querySelector('.card');
  const title = document.getElementById('consentTitle');
  const yes = document.getElementById('allow'), no = document.getElementById('deny');
  let closed = false, raf = 0, clock = 0, last = performance.now(), gather = false;
  let px = 0, py = 0, tiltX = 0, tiltY = 0;
  box.hidden = false;
  document.body.classList.add('asking');
  yes.disabled = no.disabled = false;

  const side = () => innerHeight < 500 && innerWidth > innerHeight;
  function seat() {
    // where the big one sits: on top of the card, or beside it on a phone held sideways
    const top = jelly.toWorld(0, card.offsetTop).y;
    if (side()) return { x: -jelly.viewW * 0.27, y: -0.4, scale: 1.4 };
    const scale = Math.max(0.4, Math.min(1.05, (4.9 - top) / 3.3, jelly.viewW / 4.6));
    return { x: 0, y: top + 1.22 * scale, scale };
  }
  const sit = (time = 0.6, fn = ease.back) => tween(jelly.s, { ...seat(), wordY: 0 }, time, fn);

  cancel('consent');
  jelly.morph('drop');
  paint('#3a1466', '');
  Object.assign(jelly.s, { face: 1, open: 1 });
  jelly.sats.forEach((d, i) => Object.assign(d, { c: MINIS[i], r: 0, x: 0, y: -6 }));

  // the big one drops onto the glass, the glass gives, the little ones come out to look
  Object.assign(jelly.s, { ...seat(), y: 8 });
  sit(0.55, ease.in);
  card.animate([{ transform: 'scale(.3, .2)', opacity: 0 }, { transform: 'scale(1.06, .95)', opacity: 1, offset: .6 }, { transform: 'scale(.98, 1.02)', offset: .8 }, { transform: 'none' }], { duration: 750, easing: 'ease-out' });
  tween(jelly.s, { pane: 1 }, 0.35);
  after(0.56, () => {
    jelly.squish(1.3); jelly.cheer(0.7); sound.bloop(150);
    tween(jelly.s, { paneWob: 1 }, 0.05, ease.out, () => tween(jelly.s, { paneWob: 0 }, 1.1));
    card.animate([{ translate: '0 0' }, { translate: '0 14px' }, { translate: '0 -6px' }, { translate: '0 0' }], { duration: 560, easing: 'ease-out' });
  }, 'consent');

  const born = MINIS.map(() => ({ v: 0 }));
  born.forEach((b, i) => after(0.7 + i * 0.09, () => tween(b, { v: 1 }, 0.8, ease.back), 'consent'));

  function frame(t) {
    const dt = Math.min(0.05, (t - last) / 1000 || 0);
    last = t; clock += dt;
    const r = card.getBoundingClientRect();
    jelly.glass(r, 44);
    // the card leans a little after the pointer
    tiltX += (px - tiltX) * Math.min(1, dt * 6); tiltY += (py - tiltY) * Math.min(1, dt * 6);
    card.style.rotate = `${-tiltY} ${tiltX} 0 ${Math.hypot(tiltX, tiltY) * 5}deg`;
    if (!gather) {
      const mid = jelly.toWorld(r.x + r.width / 2, r.y + r.height / 2);
      const hw = r.width / 2 / innerHeight * 10, hh = r.height / 2 / innerHeight * 10;
      jelly.sats.forEach((d, i) => {
        // they wander around the rim, half behind the glass
        const a = i * Math.PI / 3 + 0.5 + clock * (0.22 + (i % 2) * 0.08);
        const tx = mid.x + Math.cos(a) * Math.min(hw * 1.02, jelly.viewW / 2 - 0.5);
        const ty = mid.y + Math.sin(a) * hh * 0.92 + Math.sin(clock * 2 + i) * 0.2;
        const k = born[i].v;
        d.x = mid.x + (tx - mid.x) * k; d.y = mid.y + (ty - mid.y) * k;
        d.r = (jelly.viewW < 9 ? 0.46 : 0.6) * k;
      });
    }
    raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);

  const lean = e => { px = (e.clientX / innerWidth - 0.5) * 2; py = (e.clientY / innerHeight - 0.5) * 2; };
  const resize = () => sit(0.3, ease.out);
  addEventListener('pointermove', lean, { passive: true });
  addEventListener('resize', resize);
  yes.focus({ preventScroll: true });

  yes.onpointerenter = () => { jelly.cheer(60); jelly.s.mouth = 1; };
  yes.onpointerleave = () => { if (!closed) { jelly.cheer(0); jelly.s.mouth = 0; } };

  function leave() {
    tween(jelly.s, { pane: 0 }, 0.35);
    card.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(40vh) scale(.5, .7)', opacity: 0 }], { duration: 380, easing: 'ease-in', fill: 'forwards' });
    after(0.4, () => {
      cancelAnimationFrame(raf);
      removeEventListener('pointermove', lean);
      removeEventListener('resize', resize);
      jelly.sats.forEach(d => { d.r = 0; });
      jelly.s.strand = 0;
      box.hidden = true;
      card.getAnimations().forEach(a => a.cancel());
      card.style.rotate = '';
      document.body.classList.remove('asking');
      loadStats();
      done();
    }, 'consent');
  }

  function close(value) {
    if (closed) return;
    closed = true;
    yes.disabled = no.disabled = true;
    try { localStorage.setItem(KEY, value); } catch { /* private mode: ask again next time */ }
    removeEventListener('keydown', esc);
    jelly.s.mouth = 0;
    if (value === '1') {
      title.textContent = 'Counted. Thank you!';
      gather = true;
      tween(jelly.s, { strand: 0.16 }, 0.2);
      // one by one they jump back into him
      jelly.sats.forEach((d, i) => after(0.08 * i, () => tween(d, { x: jelly.s.x, y: jelly.s.y, r: 0.05 }, 0.34, ease.in, () => {
        d.r = 0; jelly.squish(0.55); jelly.splash(jelly.s.x, jelly.s.y, 3, d.c); sound.bloop(360 + i * 80, 0.12);
      }), 'consent'));
      after(0.85, () => { jelly.cheer(1.2); jelly.squish(1.3); tween(jelly.s, { paneWob: 0.8 }, 0.05, ease.out, () => tween(jelly.s, { paneWob: 0 }, 0.6)); }, 'consent');
      after(1.45, leave, 'consent');
    } else {
      title.textContent = 'Okay, not counting.';
      jelly.cheer(0);
      // a little head shake, no sulking
      tween(jelly.s, { spin: 0.5 }, 0.16, ease.inOut, () => tween(jelly.s, { spin: -0.5 }, 0.24, ease.inOut, () => tween(jelly.s, { spin: 0 }, 0.3, ease.back)));
      sound.bloop(300);
      after(0.9, leave, 'consent');
    }
  }
  const esc = e => { if (e.key === 'Escape') close('0'); };
  addEventListener('keydown', esc);
  yes.onclick = () => close('1');
  no.onclick = () => close('0');
}
