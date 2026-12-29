// "Build your jelly": pick a shape, feed him extras, and the message writes itself.
// Each extra stays beside him as a little jelly of its own.
import { tween, ease } from './tween.js';

const PHONE = '919547908593';
const KINDS = {
  'Website': ['website', '#8ec5ff', '#2f7bff'], 'Online shop': ['brand', '#ffe063', '#ffb400'], '3D experience': ['cube', '#c3a3ff', '#8b46ff'],
  'App': ['app', '#7fe6b3', '#19c37d'], 'Game': ['game', '#ffc078', '#ff7a1a'], 'Launch page': ['rocket', '#ffa0a0', '#ff3d5e']
};
const EXTRAS = {
  'Scroll story': [0.18, 0.48, 1], '3D product': [0.55, 0.27, 1], 'WhatsApp button': [0.1, 0.76, 0.49],
  'Booking form': [1, 0.48, 0.1], 'Menu or catalogue': [1, 0.74, 0], 'Google listing link': [1, 0.24, 0.5]
};
const css = c => `rgb(${c.map(v => v * 255 | 0)})`;

export function setupBuilder(sec, jelly, sound, paint, live) {
  const kinds = sec.querySelector('#kinds'), extras = sec.querySelector('#extras');
  const line = sec.querySelector('#brief'), send = sec.querySelector('#sendBrief'), name = sec.querySelector('#biz');
  const stage = sec.querySelector('.stage'), labels = sec.querySelector('#buildLabels');
  const names = Object.keys(EXTRAS);
  let kind = 'Website', clock = 0, shown = false;
  const chosen = new Set();
  const born = names.map(() => ({ v: 0 }));

  kinds.innerHTML = Object.entries(KINDS).map(([k, v]) =>
    `<button type="button" class="orb" data-kind="${k}" aria-pressed="false" style="--c:${v[2]}"><span class="ball eyed"></span><span>${k}</span></button>`).join('');
  extras.innerHTML = names.map(k =>
    `<button type="button" class="pour" data-extra="${k}" aria-pressed="false" style="--c:${css(EXTRAS[k])}"><i></i><span>${k}</span></button>`).join('');
  labels.innerHTML = names.map(k => `<span>${k}</span>`).join('');

  function write() {
    const list = [...chosen];
    const who = name.value.trim() ? ` for ${name.value.trim()}` : '';
    const text = `Hi Sujon, I want this${who}: ${kind}${list.length ? ' with ' + list.join(', ') : ''}. What would it cost?`;
    line.textContent = text;
    send.href = `https://wa.me/${PHONE}?text=${encodeURIComponent(text)}`;
    kinds.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.kind === kind));
    extras.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', chosen.has(b.dataset.extra)));
  }
  function shape() {
    const [form, bg] = KINDS[kind];
    jelly.morph(form);
    paint(bg, '');
  }

  // the space between the columns, measured as if the section fills the screen
  function area() {
    const a = sec.getBoundingClientRect(), b = stage.getBoundingClientRect();
    return { cx: b.left + b.width / 2, cy: b.top - a.top + b.height / 2, w: b.width, h: b.height };
  }
  function spot() {
    const a = area(), p = jelly.toWorld(a.cx, a.cy);
    const px = Math.min(a.h * 0.6, a.w * 0.44);
    return { x: p.x, y: p.y, scale: Math.max(0.4, px / (3.6 * innerHeight / 10)), wordY: p.y };
  }

  // a blob of the new extra flies from the button into him (or back)
  function fly(button, colour, back, landed) {
    const r = button.getBoundingClientRect();
    const from = [r.left + 22, r.top + r.height / 2];
    const to = [(jelly.s.x / jelly.viewW + 0.5) * innerWidth, (0.5 - jelly.s.y / 10) * innerHeight];
    const [a, b] = back ? [to, from] : [from, to];
    const blob = document.createElement('span');
    blob.className = 'flyer';
    blob.style.setProperty('--c', css(colour));
    document.body.appendChild(blob);
    const turn = Math.atan2(b[1] - a[1], b[0] - a[0]);
    const at = (k, lift, sx) => ({ transform: `translate(${a[0] + (b[0] - a[0]) * k}px,${a[1] + (b[1] - a[1]) * k - lift}px) rotate(${turn}rad) scale(${sx},${1.7 - sx * 0.7})` });
    blob.animate([at(0, 0, 0.6), at(0.45, 90, 1.7), at(1, 0, 0.9)], { duration: 480, easing: 'cubic-bezier(.45,0,.6,1)' })
      .onfinish = () => { blob.remove(); landed?.(); };
  }

  sec.addEventListener('click', e => {
    const b = e.target.closest('.orb,.pour');
    if (!b) return;
    if (b.dataset.kind) {
      kind = b.dataset.kind;
      if (live()) { shape(); jelly.cheer(1.1); jelly.hopOnce(0.9); }
      sound.play('stretch', { gain: 0.5 }); sound.play('plop', { delay: 0.2, gain: 0.45 });
    } else {
      const x = b.dataset.extra, i = names.indexOf(x);
      if (chosen.delete(x)) {
        const d = jelly.sats[i];
        if (jelly.partyFor <= 0) { jelly.splash(d.x, d.y, 5, EXTRAS[x]); d.r = 0; }
        born[i].v = 0;
        fly(b, EXTRAS[x], true);
        jelly.sorrow(1.4); sound.sad();
      } else {
        chosen.add(x);
        sound.play('whoosh', { gain: 0.6, rate: 1.3 }); sound.drip(1);
        fly(b, EXTRAS[x], false, () => {
          if (!chosen.has(x)) return;
          born[i].v = 0;
          tween(born[i], { v: 1 }, 0.7, ease.back);
          jelly.splash(jelly.s.x, jelly.s.y, 8, EXTRAS[x]);
          jelly.squish(0.9); jelly.cheer(0.9);
          sound.play('plop', { rate: 0.9 + chosen.size * 0.08, gain: 0.6 }); sound.play('up', { rate: 0.95 + chosen.size * 0.06, gain: 0.4 });
        });
      }
      tween(jelly.s, { grow: chosen.size * 0.028 }, 0.7, ease.elastic);
    }
    write();
  });
  name.addEventListener('input', () => { write(); jelly.s.mouth = 1; tween(jelly.s, { mouth: 0 }, 0.5); });
  send.addEventListener('click', () => { jelly.party(3.2); sound.joy(); });
  write();

  function leave() {
    if (!shown) return;
    shown = false;
    jelly.sats.forEach(d => { d.r = 0; });
    [...labels.children].forEach(l => { l.style.opacity = 0; });
    tween(jelly.s, { grow: 0 }, 0.3);
  }

  return {
    spot,
    leave,
    enter() {
      shown = true;
      shape();
      tween(jelly.s, { grow: chosen.size * 0.028 }, 0.7, ease.elastic);
      chosen.forEach(x => { const v = born[names.indexOf(x)]; v.v = 0; tween(v, { v: 1 }, 0.9, ease.back); });
    },
    frame(dt) {
      if (!shown) return;
      const partying = jelly.partyFor > 0;
      const box = sec.getBoundingClientRect(), a = area(), unit = innerHeight / 10;
      const narrow = innerWidth < 900;
      const rx = Math.min(a.w * 0.4, narrow ? a.w * 0.38 : 290) / unit, ry = a.h * (narrow ? 0.36 : 0.34) / unit;
      clock += dt;
      names.forEach((x, i) => {
        const d = jelly.sats[i], label = labels.children[i], v = born[i].v;
        const on = chosen.has(x) && v > 0.01 && !partying;
        label.style.opacity = on ? Math.min(1, v) : 0;
        if (partying) return;
        if (!on) { d.r = 0; return; }
        const ang = i * Math.PI / 3 + 0.0 + Math.sin(clock * 0.5) * 0.14;
        d.c = EXTRAS[x];
        d.x = jelly.s.x + Math.cos(ang) * rx * v;
        d.y = jelly.s.y + Math.sin(ang) * ry * v + Math.sin(clock * 2.4 + i * 1.9) * 0.14;
        d.r = (narrow ? 0.34 : 0.45) * Math.max(0, v);
        const px = (d.x / jelly.viewW + 0.5) * innerWidth, py = (0.5 - (d.y - d.r) / 10) * innerHeight;
        label.style.transform = `translate(${px - box.left}px,${py - Math.max(0, box.top) + 4}px) translateX(-50%)`;
      });
    }
  };
}
