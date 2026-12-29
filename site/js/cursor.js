// A water-drop cursor for mouse users: a bead at the point, a glass lens that trails it,
// stretches with speed and pours itself over whatever can be clicked.
export function setupCursor() {
  if (!matchMedia('(pointer:fine)').matches || matchMedia('(prefers-reduced-motion:reduce)').matches) return { frame() {} };
  const lens = document.createElement('div'), bead = document.createElement('div');
  lens.className = 'cur-lens'; bead.className = 'cur-bead';
  lens.setAttribute('aria-hidden', 'true'); bead.setAttribute('aria-hidden', 'true');
  document.body.append(lens, bead);
  const root = document.documentElement;
  const at = { x: -100, y: -100 }, p = { x: -100, y: -100, w: 42, h: 42, vx: 0, vy: 0 };
  let down = false, seen = false;

  addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    if (!seen) { seen = true; p.x = e.clientX; p.y = e.clientY; root.classList.add('jcur'); }
    at.x = e.clientX; at.y = e.clientY;
    bead.style.translate = `${at.x}px ${at.y}px`;
    root.classList.remove('jcur-out');
  }, { passive: true });
  root.addEventListener('pointerleave', () => root.classList.add('jcur-out'));
  addEventListener('pointerdown', e => {
    if (e.pointerType !== 'mouse') return;
    down = true;
    const ring = document.createElement('div');
    ring.className = 'cur-ring';
    ring.style.translate = `${e.clientX}px ${e.clientY}px`;
    document.body.appendChild(ring);
    ring.animate([{ scale: 0.2, opacity: 1 }, { scale: 1.6, opacity: 0 }], { duration: 520, easing: 'cubic-bezier(.2,.7,.3,1)' }).onfinish = () => ring.remove();
  });
  addEventListener('pointerup', () => { down = false; });

  return {
    frame(dt) {
      if (!seen) return;
      let tx = at.x, ty = at.y, tw = 42, th = 42, radius = '50%', hug = false;
      // look again every frame: the page moves under a still pointer
      const over = document.elementFromPoint(at.x, at.y)?.closest('a,button,summary,select,input,textarea');
      const typing = over?.matches('input,textarea,select');
      if (over && !typing) {
        const r = over.getBoundingClientRect();
        if (r.width < 420 && r.height < 130) {
          hug = true;
          tx = r.x + r.width / 2 + (at.x - r.x - r.width / 2) * 0.12; ty = r.y + r.height / 2 + (at.y - r.y - r.height / 2) * 0.18;
          tw = r.width + 12; th = r.height + 12;
          const br = parseFloat(getComputedStyle(over).borderTopLeftRadius) || 0;
          radius = `${Math.min(th / 2, br + 6)}px`;
        } else tw = th = 64;
      } else if (document.body.classList.contains('grabbable')) tw = th = 58;
      if (down) { tw *= 0.86; th *= 0.86; }
      // a damped spring, so it lands with a little wobble
      const h = Math.min(dt, 0.033);
      p.vx = (p.vx + (tx - p.x) * 320 * h) * Math.exp(-22 * h); p.vy = (p.vy + (ty - p.y) * 320 * h) * Math.exp(-22 * h);
      p.x += p.vx * h; p.y += p.vy * h;
      const k = Math.min(1, h * 16);
      p.w += (tw - p.w) * k; p.h += (th - p.h) * k;
      const speed = hug ? 0 : Math.min(0.28, Math.hypot(p.vx, p.vy) / 4200), turn = Math.atan2(p.vy, p.vx);
      lens.style.width = p.w + 'px'; lens.style.height = p.h + 'px';
      lens.style.borderRadius = radius;
      lens.style.transform = `translate(${p.x - p.w / 2}px,${p.y - p.h / 2}px) rotate(${turn}rad) scale(${1 + speed},${1 - speed * 0.55}) rotate(${-turn}rad)`;
      lens.classList.toggle('hug', hug);
      lens.style.opacity = typing ? 0 : 1;
      bead.style.opacity = hug || typing ? 0 : 1;
    }
  };
}
