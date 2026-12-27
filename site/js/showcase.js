// Project galleries, the spinning Lab ring, the golden drop hunt and the cursor blob.
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const narrow = () => innerWidth <= 900;

/* ---------- galleries ---------- */
export function setupGallery(section, show, sound) {
  const track = section.querySelector('.track'), cards = [...track.children];
  let index = -1, active = false;

  const videos = card => [...card.querySelectorAll('video')];
  const stop = card => videos(card).forEach(v => v.pause());
  const play = card => videos(card).forEach(v => {
    if (calm) return;
    if (!v.src) v.src = v.dataset.src;
    v.addEventListener('playing', () => v.classList.add('playing'), { once: true });
    v.play().catch(() => {});
  });

  function select(i) {
    if (i === index || !active) return;
    index = i;
    cards.forEach((c, k) => { c.classList.toggle('on', k === i); if (k !== i) stop(c); });
    const c = cards[i];
    play(c);
    show(c.dataset.form, c.dataset.bg, c.dataset.word);
    sound.bloop(300 + i * 70);
  }
  // phones swipe the track instead of scrolling the page
  let ticking = false;
  track.addEventListener('scroll', () => {
    if (!narrow() || ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      const mid = innerWidth / 2;
      let best = 0, dist = 1e9;
      cards.forEach((c, i) => { const r = c.getBoundingClientRect(), d = Math.abs(r.left + r.width / 2 - mid); if (d < dist) { dist = d; best = i; } });
      select(best);
    });
  }, { passive: true });

  // tabbing to a card brings it into view
  cards.forEach((c, i) => c.addEventListener('focusin', () => {
    if (narrow() || i === index || !c.matches(':focus-within') || !document.activeElement.matches(':focus-visible')) return;
    const top = section.offsetTop + (section.offsetHeight - innerHeight) * (i / (cards.length - 1));
    scrollTo({ top, behavior: 'smooth' });
  }));

  return {
    enter() { active = true; index = -1; select(narrow() ? 0 : Math.max(0, index)); },
    leave() { if (!active) return; active = false; index = -1; cards.forEach(stop); },
    scroll(p) {
      if (narrow()) { track.style.transform = ''; return; }
      const x = p * (cards.length - 1);
      // linger on each card, then slide quickly to the next
      const base = Math.floor(x), f = x - base, eased = base + Math.min(1, Math.max(0, (f - 0.2) / 0.6));
      const stepWidth = cards[1].offsetLeft - cards[0].offsetLeft;
      track.style.transform = `translateX(${-eased * stepWidth}px)`;
      select(Math.round(eased));
    }
  };
}

/* ---------- lab ring ---------- */
export function setupRing(section, onFront) {
  const ring = section.querySelector('#ring'), spin = section.querySelector('#spin');
  const tiles = [...spin.children], step = 360 / tiles.length;
  let angle = 0, target = 0, velocity = 0, front = -1, radius = 600;
  let drag = null, moved = 0, idle = 0, visible = false, last = performance.now();

  function layout() {
    radius = tiles[0].offsetWidth / 2 / Math.tan(Math.PI / tiles.length) * 1.06;
    tiles.forEach((t, i) => { t.style.transform = `rotateY(${i * step}deg) translateZ(${radius}px)`; });
  }
  function announce(i) {
    const t = tiles[i];
    section.querySelector('#labName').textContent = t.dataset.name;
    section.querySelector('#labText').textContent = t.dataset.text;
    section.querySelector('#labLink').href = t.href;
    onFront(t.dataset.bg, t.dataset.name, i);
  }
  const wrap = i => ((i % tiles.length) + tiles.length) % tiles.length;
  const turn = dir => { target = (Math.round(target / step) - dir) * step; idle = 0; };

  ring.addEventListener('pointerdown', e => { drag = { x: e.clientX }; moved = 0; velocity = 0; idle = 0; });
  addEventListener('pointermove', e => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    drag.x = e.clientX;
    moved += Math.abs(dx);
    target += dx * 0.22; angle = target; velocity = dx * 0.22;
  });
  const end = () => { if (!drag) return; drag = null; target += velocity * 9; target = Math.round(target / step) * step; };
  addEventListener('pointerup', end);
  addEventListener('pointercancel', end);
  // a drag must not open a site, and a side tile turns to the front first
  tiles.forEach((t, i) => t.addEventListener('click', e => {
    if (moved > 6) { e.preventDefault(); return; }
    if (i !== front) {
      e.preventDefault();
      let diff = wrap(i - front);
      if (diff > tiles.length / 2) diff -= tiles.length;
      turn(diff);
    }
  }));
  section.querySelector('#ringPrev').onclick = () => turn(-1);
  section.querySelector('#ringNext').onclick = () => turn(1);
  addEventListener('resize', layout);
  layout();

  new IntersectionObserver(([en]) => { visible = en.isIntersecting; }, { threshold: 0.2 }).observe(section);
  (function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!visible) return;
    idle += dt;
    // left alone, it moves on by itself
    if (idle > 4.5 && !calm && !drag && !section.matches(':focus-within')) { turn(1); }
    angle += (target - angle) * Math.min(1, dt * 7);
    spin.style.transform = `translateZ(${-radius}px) rotateY(${angle}deg)`;
    tiles.forEach((t, i) => {
      const c = Math.cos((i * step + angle) * Math.PI / 180);
      t.style.opacity = c > 0 ? 0.15 + 0.85 * c * c * c : 0;
      t.style.pointerEvents = c > 0.5 ? '' : 'none';
      t.tabIndex = c > 0.8 ? 0 : -1;
    });
    const now_ = wrap(Math.round(-angle / step));
    if (now_ !== front) { front = now_; announce(front); }
  })(last);

  return { turn, enter() { layout(); front = -1; idle = 0; } };
}

/* ---------- golden drops ---------- */
export function setupHunt(jelly, sound, paint) {
  const drops = [...document.querySelectorAll('.gold')], hud = document.getElementById('hunt');
  const win = document.getElementById('win'), total = drops.length;
  let found = [];
  try { found = JSON.parse(localStorage.getItem('zyqor-gold')) || []; } catch { /* storage blocked */ }
  const save = () => { try { localStorage.setItem('zyqor-gold', JSON.stringify(found)); } catch { /* storage blocked */ } };
  const refresh = () => {
    drops.forEach(d => { d.hidden = found.includes(d.dataset.gold); });
    document.getElementById('found').textContent = drops.filter(d => d.hidden).length;
  };

  function party() {
    const colours = ['#ffe063', '#8ec5ff', '#7fe6b3', '#c3a3ff', '#ffc078', '#ff86ab'];
    const forms = ['brand', 'rocket', 'game', 'cube', 'app', 'heart'];
    forms.forEach((form, i) => setTimeout(() => {
      jelly.morph(form); paint(colours[i], '');
      jelly.splash(jelly.s.x, jelly.s.y, 12);
      sound.bloop(300 + i * 90);
    }, i * 650));
    setTimeout(() => { win.hidden = false; document.getElementById('closeWin').focus(); }, forms.length * 650);
  }

  drops.forEach(d => d.addEventListener('click', e => {
    found.push(d.dataset.gold); save(); refresh();
    const p = jelly.toWorld(e.clientX || innerWidth / 2, e.clientY || innerHeight / 2);
    jelly.splash(p.x, p.y, 10, [1, 0.75, 0.05]);
    jelly.squish(0.8);
    sound.bloop(500 + found.length * 90, 0.3);
    hud.classList.remove('ping'); void hud.offsetWidth; hud.classList.add('ping');
    if (drops.every(x => x.hidden)) party();
  }));
  document.getElementById('closeWin').onclick = () => { win.hidden = true; };
  document.getElementById('again').onclick = () => { found = []; save(); refresh(); win.hidden = true; };
  addEventListener('keydown', e => { if (e.key === 'Escape') win.hidden = true; });
  refresh();
}

/* ---------- a soft drop that trails the mouse ---------- */
export function setupBlob() {
  const blob = document.getElementById('blob');
  if (calm || !matchMedia('(pointer:fine)').matches) return;
  let x = 0, y = 0, tx = 0, ty = 0, vx = 0, vy = 0;
  addEventListener('pointermove', e => {
    tx = e.clientX; ty = e.clientY;
    if (!blob.classList.contains('on')) { x = tx; y = ty; blob.classList.add('on'); }
    blob.classList.toggle('big', !!e.target.closest('a,button,summary,#ring'));
  });
  document.documentElement.addEventListener('pointerleave', () => blob.classList.remove('on'));
  (function loop() {
    vx = (vx + (tx - x) * 0.16) * 0.68; vy = (vy + (ty - y) * 0.16) * 0.68;
    x += vx; y += vy;
    const speed = Math.min(0.45, Math.hypot(vx, vy) / 60), a = Math.atan2(vy, vx);
    blob.style.transform = `translate(${x}px,${y}px) rotate(${a}rad) scale(${1 + speed},${1 - speed * 0.6})`;
    requestAnimationFrame(loop);
  })();
}
