// How he feels about you: pleased when the pointer is on him, giggly when rubbed,
// heart-eyed when petted for long, and he has a few things to say.
import { tween, after, cancel, ease } from './tween.js';

const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const HELLO = ['Aww!', 'Hi there!', 'Hehe', 'Ooh, hello', 'Boop me'];
const LINES = {
  home: 'Pull me!', services: 'Pick a shape!', work: 'Go on, open one.', real: 'These really work.', lab: 'Spin the ring!',
  build: 'Feed me extras!', about: 'That’s my human.', pricing: 'Ask for a quote!', contact: 'Write to me!'
};
const FIELDS = { biz: 'What do you do?', name: 'Your name?', reply: 'Where do I reply?', kind: 'What shall we make?', message: 'Tell me everything!' };

export function setupMood(jelly, sound, busy) {
  const bubble = document.getElementById('say');
  let over = false, petted = 0, said = new Set(), hideAt = 0, clock = 0, lastAww = -9;
  const screen = () => [(jelly.s.x / jelly.viewW + 0.5) * innerWidth, (0.5 - (jelly.s.y + jelly.s.hop) / 10) * innerHeight];
  const radius = () => 1.6 * jelly.s.scale * innerHeight / 10;

  function say(text, time = 1.8) {
    bubble.textContent = text;
    bubble.classList.remove('pop'); void bubble.offsetWidth; bubble.classList.add('pop');
    bubble.hidden = false;
    hideAt = clock + time;
  }
  function hearts(n) {
    if (calm) return;
    const [x, y] = screen(), r = radius();
    for (let i = 0; i < n; i++) {
      const h = document.createElement('i');
      h.className = 'heart';
      document.body.appendChild(h);
      const sx = x + (Math.random() - 0.5) * r * 2, sy = y - r * (0.2 + Math.random() * 0.7), size = 0.6 + Math.random() * 0.8;
      h.animate([
        { transform: `translate(${sx}px,${sy}px) scale(0)`, opacity: 1 },
        { transform: `translate(${sx + (Math.random() - 0.5) * 50}px,${sy - 60}px) scale(${size * 1.25})`, opacity: 1, offset: 0.4 },
        { transform: `translate(${sx + (Math.random() - 0.5) * 90}px,${sy - 150}px) scale(${size})`, opacity: 0 }
      ], { duration: 900 + Math.random() * 500, delay: i * 70, easing: 'ease-out', fill: 'backwards' }).onfinish = () => h.remove();
    }
  }
  function love() {
    cancel('love');
    tween(jelly.s, { love: 1, happy: 0 }, 0.2);
    after(2.2, () => tween(jelly.s, { love: 0, happy: over ? 1 : 0 }, 0.35), 'love');
    say('I love this!'); hearts(14); sound.aww(); jelly.hopOnce(0.9);
  }

  return {
    say,
    hearts,
    // called on every mouse move with whether the pointer is on him, and how far it travelled on him
    touch(on, travel) {
      if (on !== over) {
        over = on;
        cancel('hover');
        if (on) {
          tween(jelly.s, { happy: 1, sad: 0, grow: 0.08, mouth: 0 }, 0.35, ease.back);
          jelly.squish(0.3);
          if (clock - lastAww > 2.5) { lastAww = clock; sound.aww(); say(HELLO[Math.random() * HELLO.length | 0], 1.3); hearts(4); }
        } else after(0.25, () => tween(jelly.s, { happy: 0, grow: 0 }, 0.5, ease.back), 'hover');
      }
      if (!on) { petted = Math.max(0, petted - 1); return; }
      const before = petted;
      petted += travel;
      if (before < 9 && petted >= 9) { jelly.squish(0.45); sound.giggle(); say('Hehe, that tickles!', 1.4); hearts(3); }
      if (petted >= 26) { petted = 0; love(); }
    },
    reset() { over = false; petted = 0; bubble.hidden = true; tween(jelly.s, { love: 0 }, 0.2); },
    enter(id) {
      bubble.hidden = true;
      cancel('line');   // a line for the section you just left must not show up here
      if (said.has(id) || !LINES[id]) return;
      said.add(id);
      after(id === 'home' ? 1.6 : 0.7, () => { if (!busy()) say(LINES[id], 2.2); }, 'line');
    },
    frame(dt) {
      clock += dt;
      if (bubble.hidden) return;
      // on a phone a small jelly sits among the text, so he stays quiet there
      if (clock > hideAt || busy() || (innerWidth < 700 && jelly.s.scale < 0.6)) { bubble.hidden = true; return; }
      const [x, y] = screen(), r = radius(), w = bubble.offsetWidth;
      // beside his head, on whichever side has room
      const left = x + r * 0.55 + w > innerWidth - 10;
      bubble.classList.toggle('left', left);
      bubble.style.translate = `${Math.max(8, left ? x - r * 0.55 - w : x + r * 0.55)}px ${Math.max(84, y - r - 30)}px`;
    },
    /* he watches what you write, and what you are about to open */
    watch(form, cards) {
      const look = el => { const r = el.getBoundingClientRect(); jelly.focus = jelly.toWorld(r.x + r.width / 2, r.y + r.height / 2); };
      form.addEventListener('focusin', e => {
        if (!FIELDS[e.target.name]) return;
        look(e.target); say(FIELDS[e.target.name], 2); sound.play('hover', { gain: 0.35 });
      });
      form.addEventListener('focusout', () => { jelly.focus = null; });
      form.addEventListener('input', e => {
        look(e.target);
        jelly.s.mouth = 0.6; tween(jelly.s, { mouth: 0 }, 0.4);
        jelly.s.sy = 1.06; jelly.s.sx = 0.96; tween(jelly.s, { sx: 1, sy: 1 }, 0.5, ease.elastic);
        sound.drip(1.6, 0.14);
      });
      for (const card of cards) {
        const name = card.querySelector('h3')?.textContent.trim();
        card.addEventListener('pointerenter', () => { say(`Ooh, ${name}!`, 1.6); jelly.cheer(1); jelly.squish(0.4); sound.aww(); });
      }
    }
  };
}
