// Every word on the page is a little piece of jelly: it leans to the pointer, swells,
// wobbles back, and ripples when you tap. Headline letters do it one by one.
const ROOTS = 'nav, #menu, main, #consent, #game, #win, #hunt, #wake, #skip';
const SKIP = 'script,style,svg,select,textarea,input,option,j-w,.w,#score,#time,#found,#floats,#buildLabels,#introLabels,#hearts,#enquiry button,#ticket,#status';
const REACH = 110;

export function setupJellyText(sound) {
  if (matchMedia('(prefers-reduced-motion:reduce)').matches) return { frame() {} };
  const seen = new Set(), live = new Map(), centre = new Map();
  let px = -999, py = -999, mouse = false, dirty = true, since = 0, nearest = null;

  const io = new IntersectionObserver(list => {
    for (const e of list) e.isIntersecting ? seen.add(e.target) : seen.delete(e.target);
    dirty = true;
  });

  // wrap the words of every text node; spaces stay as plain text so lines still break
  function wrap(root) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const nodes = [];
    for (let n = walker.nextNode(); n; n = walker.nextNode())
      if (n.nodeValue.trim() && !n.parentElement.closest(SKIP)) nodes.push(n);
    for (const node of nodes) {
      const parent = node.parentElement;
      const bits = document.createDocumentFragment();
      for (const part of node.nodeValue.split(/(\s+)/)) {
        if (!part) continue;
        if (!part.trim()) { bits.append(part); continue; }
        const w = document.createElement('j-w');
        w.textContent = part;
        bits.append(w);
        io.observe(w);
      }
      // flex and grid boxes would drop the spaces between words, so give them one box
      if (parent.tagName !== 'J-T' && /flex|grid/.test(getComputedStyle(parent).display)) {
        const t = document.createElement('j-t');
        t.append(bits);
        node.replaceWith(t);
      } else node.replaceWith(bits);
    }
    root.querySelectorAll?.('.l').forEach(l => io.observe(l));
  }

  // text that scripts rewrite later gets wrapped again
  const watch = new MutationObserver(list => {
    const again = new Set();
    for (const m of list) {
      const el = m.target.nodeType === 1 ? m.target : m.target.parentElement;
      if (el?.closest(ROOTS) && !el.closest(SKIP)) again.add(el);
    }
    if (!again.size) return;
    watch.disconnect();
    again.forEach(el => el.isConnected && wrap(el));
    observe();
    dirty = true;
  });
  const observe = () => watch.observe(document.body, { subtree: true, childList: true, characterData: true });
  document.querySelectorAll(ROOTS).forEach(wrap);
  observe();

  const state = el => {
    let s = live.get(el);
    // small reading text moves less than headlines, so lines stay easy to read
    if (!s) live.set(el, s = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, k: parseFloat(getComputedStyle(el).fontSize) > 26 ? 1 : 0.5 });
    return s;
  };
  const measure = () => {
    centre.clear();
    for (const el of seen) {
      if (!el.isConnected) { seen.delete(el); continue; }
      const r = el.getBoundingClientRect();
      if (!r.width) continue;
      const s = live.get(el);
      centre.set(el, [r.x + r.width / 2 - (s?.x || 0), r.y + r.height / 2 - (s?.y || 0)]);
    }
    dirty = false; since = 0;
  };

  // a tap sends a ring of wobble through the words around it
  function ripple(x, y) {
    measure();
    for (const [el, [cx, cy]] of centre) {
      const dx = cx - x, dy = cy - y, d = Math.hypot(dx, dy) || 1;
      if (d > 190) continue;
      const k = 1 - d / 190, s = state(el);
      s.vx += dx / d * 420 * k; s.vy += dy / d * 420 * k; s.vz += 5 * k;
    }
  }

  addEventListener('pointermove', e => { mouse = e.pointerType === 'mouse'; px = e.clientX; py = e.clientY; }, { passive: true });
  addEventListener('pointerdown', e => ripple(e.clientX, e.clientY), { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { px = py = -999; });
  addEventListener('scroll', () => { dirty = true; }, { passive: true });
  addEventListener('resize', () => { dirty = true; });

  return {
    frame(dt) {
      since += dt;
      if (dirty || since > 0.5) measure();
      let best = null, bestD = 34;
      if (mouse) for (const [el, [cx, cy]] of centre) {
        const d = Math.hypot(px - cx, py - cy);
        if (d < REACH) state(el);
        if (d < bestD) { bestD = d; best = el; }
      }
      if (best && best !== nearest) sound.play('drop1', { rate: 1.5 + Math.random() * 0.8, gain: 0.09, gap: 0.09 });
      nearest = best;
      const h = Math.min(dt, 0.033);
      for (const [el, s] of live) {
        let tx = 0, ty = 0, tz = 0;
        const c = centre.get(el);
        if (c && mouse) {
          const dx = px - c[0], dy = py - c[1], d = Math.hypot(dx, dy);
          if (d < REACH) {
            const pull = (1 - d / REACH) ** 2;
            tx = dx * 0.08 * pull * s.k; ty = dy * 0.34 * pull * s.k; tz = 0.14 * pull * s.k;
          }
        }
        // loose spring: it overshoots and jiggles before it settles
        for (const [p, v, t] of [['x', 'vx', tx], ['y', 'vy', ty], ['z', 'vz', tz]]) {
          s[v] = (s[v] + (t - s[p]) * 340 * h) * Math.exp(-11 * h);
          s[p] += s[v] * h;
        }
        const quiet = !tx && !ty && !tz && Math.abs(s.x) + Math.abs(s.y) < 0.15 && Math.abs(s.z) < 0.004 && Math.abs(s.vx) + Math.abs(s.vy) < 2;
        if (quiet || !el.isConnected) { el.style.translate = el.style.scale = ''; live.delete(el); continue; }
        const squash = Math.max(-0.16, Math.min(0.16, (Math.abs(s.vx) - Math.abs(s.vy)) / 900));
        el.style.translate = `${s.x.toFixed(1)}px ${s.y.toFixed(1)}px`;
        el.style.scale = `${(1 + s.z + squash).toFixed(3)} ${(1 + s.z - squash).toFixed(3)}`;
      }
    }
  };
}
