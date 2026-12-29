// The enquiry is a little game: feed him what you want, say who it is for, then hold the button to
// launch it. It ends in WhatsApp with the message written (or in the Java server, when that runs).
import { tween, ease } from './tween.js';
const PHONE = '919547908593';

export function setupContact(jelly, sound) {
  const form = document.getElementById('enquiry'), status = document.getElementById('status');
  const $ = s => form.querySelector(s), $$ = s => [...form.querySelectorAll(s)];
  const steps = $$('.q'), beads = $$('#beads i'), back = $('#qBack'), next = $('#qNext');
  const launch = $('#launch'), launchText = $('#launch span');
  const biz = $('[name=biz]'), who = $('[name=name]'), more = $('[name=message]');
  let at = 0, kind = 'a website', server = false, downAt = 0;
  fetch('api/health').then(r => r.ok && r.json()).then(j => { server = !!j?.ok; }).catch(() => {});

  const message = () => `Hi Sujon, I am ${who.value.trim() || '...'}. I want ${kind} for my ${biz.value.trim() || 'business'}.`
    + (more.value.trim() ? ` ${more.value.trim()}` : '');

  function go(n) {
    at = n;
    steps.forEach((q, i) => { q.hidden = i !== n; });
    beads.forEach((b, i) => b.classList.toggle('on', i < n));
    back.hidden = !n;
    next.hidden = n !== 1 && n !== 2;
    status.textContent = '';
    if (n === 3) $('#ticket').textContent = message();
  }

  // a blob of what you picked flies into him
  function feed(button, then) {
    const r = button.getBoundingClientRect(), blob = document.createElement('span');
    blob.className = 'flyer';
    blob.style.setProperty('--c', button.style.getPropertyValue('--c'));
    document.body.appendChild(blob);
    const x = (jelly.s.x / jelly.viewW + 0.5) * innerWidth, y = (0.5 - jelly.s.y / 10) * innerHeight;
    const x0 = r.x + r.width / 2, y0 = r.y + r.height / 2;
    sound.play('whoosh', { gain: 0.5, rate: 1.4 });
    blob.animate([
      { transform: `translate(${x0}px,${y0}px) scale(.8)` },
      { transform: `translate(${(x0 + x) / 2}px,${Math.min(y0, y) - 90}px) scale(1.6)` },
      { transform: `translate(${x}px,${y}px) scale(.7)` }
    ], { duration: 460, easing: 'cubic-bezier(.45,0,.6,1)' }).onfinish = () => {
      blob.remove();
      jelly.squish(0.9); jelly.cheer(0.9); jelly.hopOnce(0.8);
      sound.play('plop', { gain: 0.6, rate: 0.9 + at * 0.12 });
      then?.();
    };
  }

  function forward() {
    const field = at === 1 ? biz : who;
    if (!field.value.trim()) {
      status.textContent = at === 1 ? 'Tap one, or type it.' : 'I need a name.';
      jelly.sorrow(1); sound.play('no', { gain: 0.5 });
      return;
    }
    sound.play('up', { rate: 1 + at * 0.08 });
    go(at + 1);
  }

  form.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.make) {
      kind = b.dataset.make;
      feed(b, () => jelly.morph(b.dataset.form));
      go(1);
    } else if (b.dataset.biz) {
      const other = b.dataset.biz === 'Something else';
      biz.value = other ? '' : b.dataset.biz.toLowerCase();
      if (other) return biz.focus();
      feed(b);
      go(2);
    } else if (b === back) { sound.play('down'); go(at - 1); }
    else if (b === next) forward();
    else if (b === launch && e.detail === 0) fire();   // keyboard and screen readers: no holding needed
  });
  form.addEventListener('keydown', e => {
    if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); forward(); }
  });
  form.addEventListener('submit', e => e.preventDefault());
  more.addEventListener('input', () => { $('#ticket').textContent = message(); });

  /* hold to launch: he squashes down like a spring, let go when the bar is full */
  const HOLD = 900;
  let timer;
  const letGo = () => {
    launch.classList.remove('down', 'full');
    clearTimeout(timer);
    tween(jelly.s, { sx: 1, sy: 1 }, 0.7, ease.elastic);
  };
  launch.addEventListener('pointerdown', e => {
    if (e.button) return;
    downAt = performance.now();
    status.textContent = '';
    launch.classList.add('down');
    launchText.textContent = 'Keep holding…';
    tween(jelly.s, { sx: 1.35, sy: 0.65 }, HOLD / 1000, ease.inOut);
    sound.play('grow', { gain: 0.7, rate: 0.8 });
    timer = setTimeout(() => { launch.classList.add('full'); launchText.textContent = 'Let go!'; sound.play('up', { rate: 1.4 }); }, HOLD);
  });
  launch.addEventListener('pointerup', () => {
    if (!downAt) return;
    const full = performance.now() - downAt >= HOLD;
    downAt = 0;
    letGo();
    launchText.textContent = 'Hold to launch 🚀';
    if (full) fire();
    else { status.textContent = 'Hold a little longer.'; sound.play('shrink', { gain: 0.5 }); }
  });
  launch.addEventListener('pointercancel', () => { downAt = 0; letGo(); launchText.textContent = 'Hold to launch 🚀'; });
  launch.addEventListener('contextmenu', e => e.preventDefault());

  async function fire() {
    const text = message(), link = `https://wa.me/${PHONE}?text=${encodeURIComponent(text)}`;
    if (!server) window.open(link, '_blank', 'noopener');   // must happen inside the gesture
    jelly.morph('rocket'); jelly.party(3.4); sound.joy(); sound.play('whoosh', { gain: 0.8, rate: 0.8 });
    beads.forEach(b => b.classList.add('on'));

    let saved = false;
    if (server) {
      status.textContent = 'Sending…';
      try {
        const data = new URLSearchParams({ name: who.value.trim(), reply: 'WhatsApp', kind, message: text });
        const res = await fetch('api/inquiry', { method: 'POST', body: data });
        saved = res.ok && (await res.json()).saved === true;
      } catch { /* the WhatsApp button below still works */ }
    }
    const a = document.createElement('a');
    a.className = 'wa';
    a.href = link; a.target = '_blank'; a.rel = 'noopener';
    a.textContent = server ? 'Send it on WhatsApp too' : 'Open WhatsApp again';
    status.textContent = saved ? 'Liftoff. Saved.' : server ? 'Not saved. Use WhatsApp:' : 'Liftoff. Now press send in WhatsApp.';
    status.append(a);
  }
  go(0);
}
