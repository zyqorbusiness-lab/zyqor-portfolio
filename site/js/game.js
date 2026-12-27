// Twenty seconds: tap the falling jellies. The big one watches them and opens wide.
import { tween, ease } from './tween.js';

const COLOURS = ['#ff2f6d', '#2f7bff', '#19c37d', '#8b46ff', '#ff7a1a'];

export function setupGame(jelly, sound, paint, { open, close }) {
  const box = document.getElementById('game'), field = box.querySelector('.field');
  const scoreEl = document.getElementById('score'), timeEl = document.getElementById('time');
  const end = box.querySelector('.end'), result = document.getElementById('result');
  let raf = 0, drops = [], score = 0, left = 0, next = 0, last = 0, running = false;
  const best = () => { try { return +localStorage.getItem('z-best') || 0; } catch { return 0; } };

  function drop() {
    const gold = Math.random() < 0.12, size = gold ? 58 : 62 + Math.random() * 26;
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'blobby eyed' + (gold ? ' golden' : '');
    el.setAttribute('aria-label', gold ? 'Golden jelly' : 'Jelly');
    el.style.width = el.style.height = size + 'px';
    if (!gold) el.style.setProperty('--c', COLOURS[Math.random() * COLOURS.length | 0]);
    const d = { el, x: 8 + Math.random() * (innerWidth - size - 16), y: -size, v: (gold ? 1.5 : 1) * (150 + Math.random() * 130 + (20 - left) * 9), gold, size };
    el.style.transform = `translate(${d.x}px,${d.y}px)`;
    el.addEventListener('pointerdown', e => {
      e.preventDefault();
      score += d.gold ? 3 : 1;
      scoreEl.textContent = score;
      const p = jelly.toWorld(e.clientX, e.clientY);
      jelly.splash(p.x, p.y, d.gold ? 10 : 5, d.gold ? [1, 0.77, 0] : [1, 1, 1]);
      if (d.gold) jelly.cheer(0.8);
      sound.bloop(d.gold ? 760 : 300 + Math.min(score, 30) * 14, 0.18);
      jelly.squish(0.45);
      el.remove();
      drops = drops.filter(o => o !== d);
    });
    field.appendChild(el);
    drops.push(d);
  }

  function frame(t) {
    if (!running) return;
    const dt = Math.min(0.05, (t - last) / 1000 || 0);
    last = t; left -= dt; next -= dt;
    if (next <= 0) { drop(); next = 0.34 + Math.max(0, left) * 0.012; }
    let low = null;
    for (const d of drops) {
      d.y += d.v * dt;
      d.el.style.transform = `translate(${d.x}px,${d.y}px)`;
      if (d.y > innerHeight) d.el.remove();
      else if (!low || d.y > low.y) low = d;
    }
    drops = drops.filter(d => d.y <= innerHeight);
    if (low) jelly.focus = jelly.toWorld(low.x + low.size / 2, low.y + low.size / 2);
    jelly.s.mouth = low && low.y > innerHeight * 0.55 ? 1 : 0;
    timeEl.textContent = Math.max(0, Math.ceil(left));
    if (left <= 0) return finish();
    raf = requestAnimationFrame(frame);
  }

  function clear() {
    running = false;
    cancelAnimationFrame(raf);
    drops.forEach(d => d.el.remove());
    drops = [];
    jelly.focus = null; jelly.s.mouth = 0;
  }
  function finish() {
    clear();
    const record = score > best();
    if (record) { try { localStorage.setItem('z-best', score); } catch { /* keep playing */ } jelly.cheer(2); jelly.squish(1.3); }
    result.textContent = record ? `${score} points. That is your new best.` : `${score} points. Your best is ${best()}.`;
    end.hidden = false;
  }
  function start() {
    clear();
    open();
    box.hidden = false; end.hidden = true;
    score = 0; left = 20; next = 0; scoreEl.textContent = 0;
    jelly.morph('drop');
    paint('#2a1458', '');
    const narrow = jelly.viewW < 9;
    tween(jelly.s, { x: 0, y: narrow ? -3.4 : -3.1, scale: narrow ? 0.62 : 0.9, wordY: 0.6 }, 0.5, ease.back);
    running = true;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }
  function quit() { clear(); box.hidden = true; close(); }

  document.getElementById('playBtn').onclick = start;
  document.getElementById('again').onclick = start;
  box.querySelectorAll('[data-quit]').forEach(b => { b.onclick = quit; });
  addEventListener('keydown', e => { if (e.key === 'Escape' && !box.hidden) quit(); });
}
