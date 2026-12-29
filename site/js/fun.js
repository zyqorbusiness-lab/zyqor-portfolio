// The phone menu.
export function setupMenu(sound) {
  const menu = document.getElementById('menu'), open = document.getElementById('menuBtn');
  const set = on => { menu.hidden = !on; open.setAttribute('aria-expanded', on); open.textContent = on ? 'Close' : 'Menu'; document.body.classList.toggle('menuOpen', on); };
  open.onclick = () => { set(menu.hidden); sound.play(menu.hidden ? 'shut' : 'open'); };
  menu.addEventListener('click', e => { if (e.target.closest('a')) set(false); });
  addEventListener('keydown', e => { if (e.key === 'Escape') set(false); });
}
