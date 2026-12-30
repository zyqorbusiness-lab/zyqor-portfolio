// "PC view" for phones: the desktop layout, turned sideways so you hold the phone like a screen.
// It is the site itself in a 1200px-wide frame, so it really gets the desktop layout, and it is
// turned with CSS, so it works even with auto-rotate off (and on iPhone, which can't be locked).
const framed = new URLSearchParams(location.search).has('pc');
const touch = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 820;
const WIDE = 1200;

if (touch && !framed) {
  const button = document.createElement('button');
  button.id = 'pcview'; button.type = 'button'; button.textContent = '⟳ PC view';
  document.body.append(button);
  let view = null;

  const fit = () => {
    const [box, frame] = [view.firstChild, view.querySelector('iframe')];
    const long = Math.max(innerWidth, innerHeight), short = Math.min(innerWidth, innerHeight);
    box.style.width = `${long}px`; box.style.height = `${short}px`;
    // held upright: turn the picture. already sideways: leave it
    box.style.transform = innerHeight > innerWidth ? `translateX(${innerWidth}px) rotate(90deg)` : 'none';
    frame.style.width = `${WIDE}px`; frame.style.height = `${Math.round(WIDE * short / long)}px`;
    frame.style.transform = `scale(${long / WIDE})`;
  };
  const close = () => {
    if (!view) return;
    removeEventListener('resize', fit);
    view.remove(); view = null;
    window.zqOff = false;
    screen.orientation?.unlock?.();
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  };
  // every way out goes through history, so the phone's back button works too
  const leave = () => history.state?.pcview ? history.back() : close();
  const open = () => {
    view = document.createElement('div');
    view.id = 'pcframe';
    view.innerHTML = `<div><iframe title="Desktop view of this site" src="./?pc&nointro${location.hash}"></iframe><button type="button">✕ Exit PC view</button></div>`;
    view.querySelector('button').onclick = leave;
    document.body.append(view);
    window.zqOff = true;                 // rest the page underneath
    fit();
    addEventListener('resize', fit);
    history.pushState({ pcview: true }, '');
    // hides the browser bars where the phone allows it
    document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).catch(() => {});
  };

  button.addEventListener('click', open);
  // the floating button stays on the first screen only, so the menu carries it everywhere else
  const link = document.createElement('a');
  link.href = '#pc'; link.textContent = '⟳ PC view'; link.style.setProperty('--i', 7);
  link.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); document.getElementById('menuBtn').click(); open(); });
  document.getElementById('menu').append(link);
  addEventListener('popstate', close);
}

/* Inside the turned frame some phones won't scroll by themselves, so there we scroll for them */
if (touch && framed && window !== parent) {
  const root = document.documentElement;
  const turned = () => root.classList.toggle('pcturned', parent.innerHeight > parent.innerWidth);
  turned();
  addEventListener('resize', turned);
  let last = null, speed = 0, glide = 0, box = null;
  // the nearest thing under the finger that scrolls (a menu, a panel), else the page
  const scroller = el => {
    for (; el && el !== document.body && el !== root; el = el.parentElement) {
      if (el.scrollHeight > el.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(el).overflowY)) return el;
    }
    return document.scrollingElement;
  };
  const by = dy => box.scrollBy({ top: dy, behavior: 'instant' });
  addEventListener('touchstart', e => {
    cancelAnimationFrame(glide);
    last = null; speed = 0;
    // dragging him, the catch game and hold-to-launch keep the finger for themselves
    if (!root.classList.contains('pcturned') || e.touches.length > 1 || window.zq?.jelly.grabbed || e.target.closest?.('#game, #launch')) return;
    last = e.touches[0].clientY; box = scroller(e.target);
  }, { passive: true });
  addEventListener('touchmove', e => {
    if (last === null) return;
    const y = e.touches[0].clientY;
    speed = last - y; last = y;
    by(speed);
  }, { passive: true });
  const fling = () => {
    speed *= 0.94;
    if (Math.abs(speed) < 0.5) return;
    by(speed);
    glide = requestAnimationFrame(fling);
  };
  addEventListener('touchend', () => { if (last !== null) glide = requestAnimationFrame(fling); last = null; }, { passive: true });
}
