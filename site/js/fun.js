// Confetti, the candy trail behind the cursor, and the phone menu.
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const COLOURS = ['#ff2f6d', '#2f7bff', '#19c37d', '#8b46ff', '#ff7a1a', '#ffc400'];
const pick = () => COLOURS[Math.random() * COLOURS.length | 0];

export function burst(x, y, count = 30) {
  if (calm) return;
  for (let i = 0; i < count; i++) {
    const bit = document.createElement('i');
    bit.className = 'bit';
    bit.style.cssText = `left:${x}px;top:${y}px;background:${pick()}`;
    document.body.appendChild(bit);
    const a = Math.random() * 6.283, v = 60 + Math.random() * 220, dx = Math.cos(a) * v, dy = Math.sin(a) * v - 80;
    bit.animate([
      { transform: 'translate(0,0) rotate(0) scale(1)', opacity: 1 },
      { transform: `translate(${dx}px,${dy}px) rotate(${Math.random() * 540}deg) scale(1)`, opacity: 1, offset: 0.55 },
      { transform: `translate(${dx * 1.25}px,${dy + 220}px) rotate(${Math.random() * 900}deg) scale(.3)`, opacity: 0 }
    ], { duration: 900 + Math.random() * 500, easing: 'cubic-bezier(.15,.7,.4,1)' }).onfinish = () => bit.remove();
  }
}

export function setupFun(sound) {
  if (!calm && matchMedia('(pointer:fine)').matches) {
    const dots = Array.from({ length: 16 }, (_, i) => {
      const d = document.createElement('i');
      d.className = 'trail'; d.style.background = COLOURS[i % COLOURS.length];
      document.body.appendChild(d);
      return d;
    });
    let n = 0, last = 0;
    addEventListener('pointermove', e => {
      if (e.timeStamp - last < 28) return;
      last = e.timeStamp;
      const d = dots[n++ % dots.length];
      d.animate([{ transform: `translate(${e.clientX}px,${e.clientY + 14}px) scale(1)`, opacity: .8 }, { transform: `translate(${e.clientX}px,${e.clientY + 46}px) scale(0)`, opacity: 0 }], { duration: 620, easing: 'ease-in', fill: 'forwards' });
    }, { passive: true });
  }
  addEventListener('click', e => { const t = e.target.closest('.cta'); if (t) burst(e.clientX, e.clientY, 22); });

  const menu = document.getElementById('menu'), open = document.getElementById('menuBtn');
  const set = on => { menu.hidden = !on; open.setAttribute('aria-expanded', on); open.textContent = on ? 'Close' : 'Menu'; document.body.classList.toggle('menuOpen', on); };
  open.onclick = () => { set(menu.hidden); sound.bloop(360, 0.12); };
  menu.addEventListener('click', e => { if (e.target.closest('a')) set(false); });
  addEventListener('keydown', e => { if (e.key === 'Escape') set(false); });
}
