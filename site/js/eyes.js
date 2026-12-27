// Every little character on the page (not just the big one) watches the pointer or finger.
export function setupEyes(jelly) {
  let x = 0, y = 0, seen = -9;
  const at = (px, py) => { x = px; y = py; seen = performance.now(); };
  addEventListener('pointermove', e => at(e.clientX, e.clientY), { passive: true });
  addEventListener('pointerdown', e => at(e.clientX, e.clientY), { passive: true });
  addEventListener('touchmove', e => at(e.touches[0].clientX, e.touches[0].clientY), { passive: true });
  const all = document.getElementsByClassName('eyed');
  (function loop() {
    let tx = x, ty = y;
    if (performance.now() - seen > 4000) {   // nobody about: they look at the big jelly
      tx = (jelly.s.x / jelly.viewW + 0.5) * innerWidth; ty = (0.5 - jelly.s.y / 10) * innerHeight;
    }
    for (const el of all) {
      const r = el.getBoundingClientRect();
      if (!r.width || r.bottom < 0 || r.top > innerHeight) continue;
      const dx = tx - r.x - r.width / 2, dy = ty - r.y - r.height / 2, far = Math.hypot(dx, dy, 90);
      el.style.setProperty('--ex', `${(dx / far * r.width * 0.13).toFixed(1)}px`);
      el.style.setProperty('--ey', `${(dy / far * r.width * 0.13).toFixed(1)}px`);
    }
    requestAnimationFrame(loop);
  })();
}
