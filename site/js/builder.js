// "Build your jelly": pick what you need, the jelly takes that shape, and the brief goes to WhatsApp.
import { burst } from './fun.js';

const PHONE = '919547908593';
const KINDS = {
  'Website': ['website', '#8ec5ff'], 'Online shop': ['brand', '#ffe063'], '3D experience': ['cube', '#c3a3ff'],
  'App': ['app', '#7fe6b3'], 'Game': ['game', '#ffc078'], 'Launch page': ['rocket', '#ffa0a0']
};
const EXTRAS = ['Scroll story', '3D product', 'WhatsApp button', 'Booking form', 'Menu or catalogue', 'Google listing link'];

export function setupBuilder(sec, jelly, sound, paint, live) {
  const kinds = sec.querySelector('#kinds'), extras = sec.querySelector('#extras');
  const line = sec.querySelector('#brief'), send = sec.querySelector('#sendBrief'), name = sec.querySelector('#biz');
  let kind = 'Website';
  const chosen = new Set();
  const chip = (text, group) => `<button type="button" class="chip" data-${group}="${text}" aria-pressed="false">${text}</button>`;
  kinds.innerHTML = Object.keys(KINDS).map(k => chip(k, 'kind')).join('');
  extras.innerHTML = EXTRAS.map(k => chip(k, 'extra')).join('');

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
  sec.addEventListener('click', e => {
    const b = e.target.closest('.chip');
    if (!b) return;
    if (b.dataset.kind) { kind = b.dataset.kind; if (live()) shape(); sound.bloop(420); }
    else {
      const x = b.dataset.extra;
      if (!chosen.delete(x)) { chosen.add(x); jelly.splash(jelly.s.x, jelly.s.y, 8); burst(e.clientX, e.clientY, 14); }
      jelly.squish(0.8); sound.bloop(260 + chosen.size * 70);
    }
    write();
  });
  name.addEventListener('input', write);
  write();
  return { enter: shape };
}
