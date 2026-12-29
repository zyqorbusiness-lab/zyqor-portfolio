// Catch!: move the big jelly and let the falling little ones melt into him. Dodge the black goo.
import { tween, ease } from './tween.js';

const GOOD = [[0.18, 0.48, 1], [0.1, 0.76, 0.49], [1, 0.48, 0.1], [1, 0.24, 0.5], [0.55, 0.45, 1], [0.1, 0.75, 0.85]];
const GOLD = [1, 0.78, 0], BAD = [0.12, 0.08, 0.15];
const TIME = 30, BASE = 0.72;

export function setupGame(jelly, sound, paint, { open, close }) {
  const box = document.getElementById('game'), floats = document.getElementById('floats');
  const scoreEl = document.getElementById('score'), timeEl = document.getElementById('time');
  const juice = document.getElementById('juice'), hearts = document.getElementById('hearts');
  const end = box.querySelector('.end'), result = document.getElementById('result'), verdict = document.getElementById('verdict');
  let items = [], score = 0, combo = 0, lives = 3, left = 0, next = 0, running = false, aim = 0, keys = 0, vx = 0;
  const best = () => { try { return +localStorage.getItem('z-best') || 0; } catch { return 0; } };
  const screen = (x, y) => [(x / jelly.viewW + 0.5) * innerWidth, (0.5 - y / 10) * innerHeight];

  function say(text, x, y, bad) {
    const el = document.createElement('b');
    el.textContent = text;
    if (bad) el.className = 'bad';
    const [px, py] = screen(x, y);
    el.style.left = px + 'px'; el.style.top = py + 'px';
    floats.appendChild(el);
    setTimeout(() => el.remove(), 800);
  }
  const drawHearts = () => { hearts.innerHTML = [0, 1, 2].map(i => `<i class="${i < lives ? '' : 'gone'}"></i>`).join(''); hearts.setAttribute('aria-label', `${lives} lives left`); };

  function drop() {
    const used = new Set(items.map(o => o.i));
    const i = [0, 1, 2, 3, 4, 5].find(n => !used.has(n));
    if (i === undefined) return;
    const roll = Math.random(), kind = roll < 0.22 ? 'bad' : roll < 0.32 ? 'gold' : 'good';
    const half = jelly.viewW / 2 - 0.9;
    items.push({
      i, kind, eaten: 0,
      x: Math.random() * half * 2 - half, y: 5.8,
      v: (kind === 'gold' ? 3.9 : 2.7) + (TIME - left) * 0.07 + Math.random() * 0.8,
      r: kind === 'bad' ? 0.48 : kind === 'gold' ? 0.42 : 0.52,
      c: kind === 'bad' ? BAD : kind === 'gold' ? GOLD : GOOD[Math.random() * GOOD.length | 0]
    });
  }

  function eat(o) {
    const s = jelly.s;
    if (o.kind === 'bad') {
      lives--; combo = 0; drawHearts();
      jelly.sorrow(0.9); jelly.splash(o.x, o.y, 6, BAD);
      sound.play('no', { gain: 0.6 }); sound.play('bong', { rate: 0.55, gain: 0.7 });
      say('Yuck!', o.x, o.y + 0.8, true);
      jelly.setWord('Ouch');
      return;
    }
    combo++;
    const gain = (o.kind === 'gold' ? 5 : 1) * (combo >= 10 ? 3 : combo >= 5 ? 2 : 1);
    score += gain; scoreEl.textContent = score;
    jelly.squish(0.55); jelly.cheer(0.45);
    s.mouth = 1; tween(s, { mouth: 0 }, 0.35);
    tween(s, { grow: Math.min(0.28, score * 0.006) }, 0.5, ease.elastic);
    jelly.splash(s.x, s.y + 1.2 * s.scale, o.kind === 'gold' ? 10 : 4, o.c);
    if (o.kind === 'gold') { sound.play('gold', { gain: 0.7 }); sound.play('glass', { delay: 0.06, gain: 0.4 }); }
    else { sound.play('drop2', { rate: 0.85 + Math.min(combo, 14) * 0.07, gain: 0.55 }); if (combo % 5 === 0) sound.play('up', { rate: 1.1, gain: 0.4 }); }
    say(`+${gain}`, o.x, s.y + 2.2 * s.scale);
    jelly.setWord(combo >= 3 ? `x${combo}` : 'Yum');
  }

  function frame(dt) {
    if (!running) return;
    const s = jelly.s, half = jelly.viewW / 2 - 1.3;
    left -= dt; next -= dt;
    if (next <= 0) { drop(); next = 0.5 + Math.max(0, left) * 0.008; }

    // he slides after the pointer, stretching as he goes
    if (keys) aim += keys * 14 * dt;
    else if (jelly.mouse.x < 90) aim = jelly.mouse.x;
    aim = Math.max(-half, Math.min(half, aim));
    const before = s.x;
    s.x += (aim - s.x) * Math.min(1, dt * 11);
    vx = (s.x - before) / dt;
    const stretch = Math.min(0.2, Math.abs(vx) * 0.012);
    s.sx += (1 + stretch - s.sx) * Math.min(1, dt * 10);
    s.sy += (1 - stretch * 0.7 - s.sy) * Math.min(1, dt * 10);

    const r = 1.55 * s.scale * (1 + s.grow);
    let low = null;
    for (const o of items) {
      if (o.eaten) {
        o.eaten += dt * 6;
        o.x += (s.x - o.x) * Math.min(1, dt * 16); o.y += (s.y + s.hop - o.y) * Math.min(1, dt * 16);
      } else {
        o.y -= o.v * dt;
        if (Math.hypot(o.x - s.x, (o.y - s.y) * 0.9) < r + o.r * 0.55) { o.eaten = 0.001; eat(o); }
        else if (o.y < -5.4) {
          o.gone = true;
          if (o.kind !== 'bad') { combo = 0; jelly.sorrow(0.45); jelly.splash(o.x, -4.8, 5, o.c); sound.play('back', { rate: 0.85, gain: 0.45 }); say('Missed', o.x, -3.8, true); }
        }
        if (!low || o.y < low.y) low = o;
      }
      if (o.eaten >= 1) o.gone = true;
      const d = jelly.sats[o.i];
      d.c = o.c; d.x = o.x; d.y = o.y; d.r = o.gone ? 0 : o.r * (1 - (o.eaten || 0) * 0.7);
    }
    items = items.filter(o => !o.gone);
    jelly.focus = low ? { x: low.x, y: low.y } : null;
    timeEl.textContent = Math.max(0, Math.ceil(left));
    juice.style.scale = `${Math.max(0, left / TIME)} 1`;
    if (left <= 0 || lives <= 0) finish();
  }

  function clear() {
    running = false;
    items = [];
    jelly.sats.forEach(d => { d.r = 0; });
    jelly.focus = null; jelly.s.mouth = 0;
    floats.textContent = '';
  }
  function finish() {
    clear();
    const record = score > best();
    if (record) { try { localStorage.setItem('z-best', score); } catch { /* keep playing */ } }
    const happy = record && lives > 0 || record && score > 9;
    const narrow = jelly.viewW < 9;
    jelly.busy = false;
    tween(jelly.s, { x: 0, y: -2.7, scale: narrow ? 0.62 : 0.85, sx: 1, sy: 1 }, 0.5, ease.back);
    if (happy) { paint('#ff4f9a', 'Wow!'); jelly.party(3); sound.joy(); sound.play('win', { delay: 0.2, gain: 0.6 }); verdict.textContent = 'New best!'; }
    else if (lives <= 0 || score === 0) { paint('#4a5585', 'Oh no…'); jelly.sorrow(3); sound.sad(); verdict.textContent = 'Splat.'; }
    else { paint('#7b5cff', 'Nice!'); jelly.cheer(1.6); jelly.hopOnce(1); sound.play('party', { gain: 0.6 }); verdict.textContent = 'Nice catching!'; }
    result.textContent = record ? `${score} points. That is your best so far.` : `${score} points. Your best is ${best()}.`;
    end.hidden = false;
  }
  function start() {
    clear();
    open();
    box.hidden = false; end.hidden = true;
    score = 0; combo = 0; lives = 3; left = TIME; next = 0.6; aim = 0; keys = 0;
    scoreEl.textContent = 0; drawHearts();
    jelly.busy = true;
    jelly.morph('drop');
    paint('#2a1458', 'Catch!');
    const narrow = jelly.viewW < 9;
    tween(jelly.s, { x: 0, y: -3.25, scale: narrow ? 0.6 : BASE, sx: 1, sy: 1, grow: 0, hop: 0, sad: 0, wordY: 0.6, wordA: 0.16 }, 0.5, ease.back);
    running = true;
  }
  function quit() {
    clear(); box.hidden = true;
    jelly.busy = false;
    tween(jelly.s, { grow: 0 }, 0.3);
    close();
  }

  document.getElementById('playBtn').onclick = start;
  document.getElementById('again').onclick = start;
  box.querySelectorAll('[data-quit]').forEach(b => { b.onclick = quit; });
  addEventListener('keydown', e => {
    if (box.hidden) return;
    if (e.key === 'Escape') quit();
    if (e.key === 'ArrowLeft') keys = -1;
    if (e.key === 'ArrowRight') keys = 1;
  });
  addEventListener('keyup', e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') keys = 0; });
  addEventListener('pointermove', () => { keys = 0; });
  return { frame };
}
