// The jelly asks before anything is counted. Nothing is recorded unless the visitor taps Allow.
// He cares about the answer: a big party for yes, a few tears for no.
import { tween, after, cancel, ease } from './tween.js';

const KEY = 'z-an';
export function storedChoice() { try { return localStorage.getItem(KEY); } catch { return 'unavailable'; } }
export function loadStats() {
  if (document.getElementById('zan-script')) return;
  const s = document.createElement('script');
  s.id = 'zan-script'; s.src = 'assets/analytics.js';
  document.body.appendChild(s);
}

export function askConsent(jelly, sound, paint, done) {
  const box = document.getElementById('consent'), card = box.querySelector('.card'), wrap = box.querySelector('.wrap');
  const yes = document.getElementById('allow'), no = document.getElementById('deny');
  let closed = false;
  box.hidden = false;
  document.body.classList.add('asking');

  // where the jelly peeks from: over the top edge of the card, whatever the screen size
  let home = { x: 0, y: 0, scale: 1 };
  function sit() {
    const top = jelly.toWorld(innerWidth / 2, innerHeight - wrap.offsetHeight - parseFloat(getComputedStyle(wrap).marginBottom) - 20).y;
    const side = innerHeight < 500 && innerWidth > innerHeight;   // phone on its side
    const scale = Math.max(0.42, Math.min(1.15, (5 - top) / 3.5, jelly.viewW / 4.4));
    home = side ? { x: -jelly.viewW * 0.27, y: -0.4, scale: 1.5 } : { x: 0, y: top + 0.9 * scale, scale };
    jelly.s.face = 1; jelly.s.open = 1;
    tween(jelly.s, { ...home, wordY: side ? 3 : Math.min(3.4, top + 1.6) }, 0.6, ease.back);
  }
  jelly.morph('drop');
  paint('#7b5cff', 'Hello!');
  sit();
  after(0.5, () => { jelly.squish(1.2); jiggle(); }, 'consent');
  addEventListener('resize', sit);
  yes.focus({ preventScroll: true });

  function jiggle() {
    card.classList.remove('jiggle');
    void card.offsetWidth;
    card.classList.add('jiggle');
  }
  card.addEventListener('pointerdown', jiggle);

  // he reads which button you are thinking about
  const lookAt = el => {
    const r = el.getBoundingClientRect();
    jelly.focus = jelly.toWorld(r.x + r.width / 2, r.y + r.height / 2);
  };
  yes.onpointerenter = () => {
    if (closed) return;
    lookAt(yes); jelly.s.mouth = 1;
    tween(jelly.s, { happy: 1, sad: 0, sx: 0.93, sy: 1.1 }, 0.3, ease.back);
    jiggle(); sound.aww();
  };
  no.onpointerenter = () => {
    if (closed) return;
    lookAt(no); jelly.s.mouth = 0;
    tween(jelly.s, { sad: 0.85, happy: 0, sx: 1.09, sy: 0.9 }, 0.45, ease.inOut);
    sound.play('down', { rate: 0.75, gain: 0.45 });
  };
  const rest = () => {
    if (closed) return;
    jelly.focus = null; jelly.s.mouth = 0;
    tween(jelly.s, { happy: 0, sad: 0, sx: 1, sy: 1 }, 0.4, ease.back);
  };
  yes.onpointerleave = no.onpointerleave = rest;

  function close(value) {
    if (closed) return;
    closed = true;
    try { localStorage.setItem(KEY, value); } catch { /* private mode: ask again next time */ }
    cancel('consent');
    removeEventListener('resize', sit);
    removeEventListener('keydown', esc);
    jelly.focus = null;
    const r = card.getBoundingClientRect();
    const finish = () => {
      box.hidden = true; box.classList.remove('yay', 'aww');
      document.body.classList.remove('asking');
      loadStats(); done();
    };
    if (value === '1') {
      box.classList.add('yay');
      // the card bursts into jelly and he takes the middle of the screen
      for (let i = 0; i < 6; i++) {
        const p = jelly.toWorld(r.left + r.width * (i + 0.5) / 6, r.top + r.height * (i % 2 ? 0.35 : 0.65));
        jelly.splash(p.x, p.y, 3, [[1, 0.24, 0.5], [1, 0.76, 0], [0.1, 0.76, 0.49]][i % 3]);
      }
      tween(jelly.s, { x: 0, y: -0.7, scale: Math.min(1.15, jelly.viewW / 5), wordY: 2.6, sx: 1, sy: 1 }, 0.5, ease.back);
      paint('#ff4f9a', 'Yay!');
      jelly.party(3);
      sound.joy();
      after(1, () => paint('#19c37d', 'Thank you!'), 'consent');
      after(2, () => paint('#ffb020', 'Yay!'), 'consent');
      after(3.2, finish, 'consent');
    } else {
      box.classList.add('aww');
      if (!matchMedia('(prefers-reduced-motion:reduce)').matches)   // the card melts away, so he can come down
        tween(jelly.s, { y: home.y - 1.6, scale: Math.min(1.15, jelly.viewW / 5) }, 0.6, ease.inOut);
      paint('#6272a8', 'Oh no…');
      jelly.sorrow(1.7);
      sound.sad();
      // he gets over it: your choice, no hard feelings
      after(2, () => { paint('#8ec5ff', 'It’s okay'); jelly.cheer(0.7); jelly.hopOnce(0.8); sound.play('up', { gain: 0.5 }); }, 'consent');
      after(2.9, finish, 'consent');
    }
  }
  const esc = e => { if (e.key === 'Escape') close('0'); };
  addEventListener('keydown', esc);
  yes.onclick = () => close('1');
  no.onclick = () => close('0');
}
