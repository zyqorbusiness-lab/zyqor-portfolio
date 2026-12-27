// The jelly asks before anything is counted. Nothing is recorded unless the visitor taps Allow.
import { burst } from './fun.js';
import { tween, ease } from './tween.js';

const KEY = 'z-an';
export function storedChoice() { try { return localStorage.getItem(KEY); } catch { return 'unavailable'; } }
export function loadStats() {
  if (document.getElementById('zan-script')) return;
  const s = document.createElement('script');
  s.id = 'zan-script'; s.src = 'assets/analytics.js';
  document.body.appendChild(s);
}

export function askConsent(jelly, sound, paint, done) {
  const box = document.getElementById('consent'), card = box.querySelector('.card');
  const yes = document.getElementById('allow'), no = document.getElementById('deny');
  let closed = false;
  box.hidden = false;
  document.body.classList.add('asking');

  function sit() {
    // the jelly peeks over the top edge of the card, whatever the screen size
    const r = card.getBoundingClientRect();
    const top = jelly.toWorld(innerWidth / 2, r.top).y;
    const scale = Math.max(0.42, Math.min(1.15, (5 - top) / 3.5, jelly.viewW / 4.4));
    jelly.s.face = 1; jelly.s.open = 1;
    // a phone on its side: jelly on the left, card on the right
    const side = innerHeight < 500 && innerWidth > innerHeight;
    tween(jelly.s, side ? { x: -jelly.viewW * 0.27, y: -0.4, scale: 1.5, wordY: 3 }
      : { x: 0, y: top + 0.9 * scale, scale, wordY: Math.min(3.4, top + 1.6) }, 0.6, ease.back);
  }
  jelly.morph('drop');
  paint('#7b5cff', 'Hello!');
  sit();
  const again = setTimeout(() => { sit(); jelly.squish(1.2); }, 450);
  addEventListener('resize', sit);
  yes.focus({ preventScroll: true });

  const watch = el => () => {
    const r = el.getBoundingClientRect();
    jelly.focus = jelly.toWorld(r.x + r.width / 2, r.y + r.height / 2);
    jelly.s.mouth = el === yes ? 1 : 0;
    if (el === yes) jelly.squish(0.5);
  };
  const rest = () => { jelly.focus = null; jelly.s.mouth = 0; };
  for (const b of [yes, no]) { b.onpointerenter = watch(b); b.onpointerleave = rest; }

  function close(value) {
    if (closed) return;
    closed = true;
    try { localStorage.setItem(KEY, value); } catch { /* private mode: ask again next time */ }
    clearTimeout(again);
    removeEventListener('resize', sit);
    removeEventListener('keydown', esc);
    rest();
    if (value === '1') { jelly.squish(1.4); jelly.splash(jelly.s.x, jelly.s.y, 14); sound.bloop(620); burst(innerWidth / 2, innerHeight * 0.45, 70); }
    else { jelly.squish(0.4); sound.bloop(300); }
    box.classList.add('bye');
    setTimeout(() => { box.hidden = true; box.classList.remove('bye'); document.body.classList.remove('asking'); loadStats(); done(); }, value === '1' ? 700 : 300);
  }
  const esc = e => { if (e.key === 'Escape') close('0'); };
  addEventListener('keydown', esc);
  yes.onclick = () => close('1');
  no.onclick = () => close('0');
}
