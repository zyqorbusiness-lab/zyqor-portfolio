import { Jelly } from './jelly.js';
import { FORMS } from './shapes.js';
import { playIntro } from './intro.js';
import { update, tween, ease, now } from './tween.js';
import { sound } from './audio.js';
import { setupContact } from './contact.js';
import { setupGallery, setupRing, setupHunt } from './showcase.js';
import { askConsent, storedChoice, loadStats } from './consent.js';
import { setupBuilder } from './builder.js';
import { setupGame } from './game.js';
import { setupMenu } from './fun.js';
import { setupSplit } from './split.js';
import { setupEyes } from './eyes.js';

const $ = (q, el = document) => el.querySelector(q);
const $$ = (q, el = document) => [...el.querySelectorAll(q)];
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;

/* what the hero can become: form, label, background, giant word */
const HERO = [
  ['drop', 'a surprise', '#ff86ab', 'Zyqor'], ['website', 'a website', '#8ec5ff', 'Website'],
  ['app', 'an app', '#7fe6b3', 'App'], ['cube', 'a 3D scene', '#c3a3ff', '3D'],
  ['game', 'a game', '#ffc078', 'Game'], ['brand', 'a brand', '#ffe063', 'Brand'], ['rocket', 'a launch', '#ffa0a0', 'Launch']
];

/* headline letters bounce in one by one */
$$('[data-split]').forEach(el => {
  let i = 0;
  el.setAttribute('aria-label', el.textContent);
  el.innerHTML = el.textContent.split(' ').map(w =>
    `<span class="w" aria-hidden="true">${[...w].map(c => `<span class="l" style="--i:${i++}">${c}</span>`).join('')}</span>`).join(' ');
});

let jelly;
try { jelly = new Jelly($('#gl')); }
catch (err) {
  document.body.classList.add('nogl', 'ready');
  document.body.classList.remove('intro');
  throw err;
}

let section = null, heroIndex = 0, serviceIndex = 0, stepIndex = -1, intro = null, ready = false, paused = false;
const sections = $$('main > section');

/* where the jelly sits for each layout */
function place(where, dur = 1.1) {
  const w = jelly.viewW, narrow = w < 9;
  const spots = {
    hero: { x: 0, y: narrow ? -1.7 : -2.35, scale: narrow ? 0.68 : 0.86, wordY: narrow ? 0.55 : -0.15 },
    services: { x: 0, y: narrow ? 0.3 : -0.15, scale: narrow ? 0.85 : 1.1, wordY: narrow ? 2.0 : 0.6 },
    right: { x: narrow ? 0 : w * 0.23, y: narrow ? 2.1 : -0.2, scale: narrow ? 0.7 : 1.15, wordY: narrow ? 2.1 : -0.2 },
    left: { x: narrow ? 0 : -w * 0.26, y: narrow ? 2.4 : -0.3, scale: narrow ? 0.6 : 1.05, wordY: 0 },
    corner: { x: w * 0.5 - (narrow ? 0.9 : 1.6), y: -3.7, scale: narrow ? 0.38 : 0.55, wordY: 0 },
    build: { x: narrow ? 0 : w * 0.25, y: narrow ? 2.45 : -0.3, scale: narrow ? 0.55 : 1.1, wordY: 0 },
    gallery: { x: w * 0.5 - (narrow ? 0.8 : 1.3), y: narrow ? -4.1 : -3.8, scale: narrow ? 0.35 : 0.55, wordY: narrow ? 2.6 : -0.4 },
    lab: { x: w * 0.5 - (narrow ? 0.8 : 1.5), y: narrow ? -4.55 : -3.6, scale: narrow ? 0.28 : 0.6, wordY: narrow ? 0 : 0.1 }
  };
  if (where === 'hero' && innerHeight < 500) spots.hero = { x: w * 0.38, y: -1.2, scale: 0.8, wordY: -1.6 };
  tween(jelly.s, spots[where], calm ? 0.01 : dur, ease.inOut);
}

function paint(hex, word, at, wordAlpha = 0.92) {
  jelly.wipe(hex, at?.x ?? jelly.s.x, at?.y ?? jelly.s.y);
  if (word) jelly.setWord(word);
  tween(jelly.s, { wordA: word ? wordAlpha : 0 }, 0.5);
  document.documentElement.style.setProperty('--bg', hex);
  $('meta[name="theme-color"]').content = hex;
}

function hero(i, at) {
  heroIndex = (i + HERO.length) % HERO.length;
  const [form, , bg, word] = HERO[heroIndex];
  jelly.morph(form);
  paint(bg, word, at);
  sound.bloop(240 + heroIndex * 55);
}

function service(i) {
  const cards = $$('#serviceList article');
  serviceIndex = (i + cards.length) % cards.length;
  cards.forEach((c, k) => c.classList.toggle('on', k === serviceIndex));
  const c = cards[serviceIndex];
  jelly.morph(c.dataset.form);
  paint(c.dataset.bg, c.dataset.word);
  sound.bloop(280 + serviceIndex * 60);
}

function step(i) {
  if (i === stepIndex) return;
  stepIndex = i;
  const el = $$('#process .step')[i];
  $$('#process .step').forEach(s => s.classList.toggle('on', s === el));
  jelly.morph(el.dataset.form);
  paint(el.dataset.bg, '');
}

function activate(sec) {
  const id = sec.id;
  if (section === sec) return;
  splitter?.merge(true);
  section = sec;
  sec.classList.add('seen');
  stepIndex = -1;
  $$('nav a').forEach(a => a.classList.toggle('on', a.hash === '#' + id));
  document.body.dataset.section = id;
  if (id === 'home') { place('hero'); hero(heroIndex); }
  if (id === 'services') { place('services'); service(serviceIndex); }
  if (id === 'process') { place('right'); onSteps(); }
  if (id === 'work' || id === 'real') { place('gallery'); galleries[id].enter(); }
  if (id === 'lab') { place('lab'); ring.enter(); }
  if (id === 'build') { place('build'); builder.enter(); }
  if (id === 'about') { place('corner'); jelly.morph('drop'); paint('#ffd9b8', 'Sujon', null, 0.6); }
  if (id === 'pricing') { place('left'); jelly.morph('cube'); paint('#b9a1ff', ''); }
  if (id !== 'work') galleries.work.leave();
  if (id !== 'real') galleries.real.leave();
  if (id === 'contact') { place('left'); jelly.morph('heart'); paint('#ff86ab', ''); }
}

/* progress inside the long sections */
function onSteps() {
  if (!section) return;
  const r = section.getBoundingClientRect();
  const p = Math.min(0.999, Math.max(0, -r.top / Math.max(1, r.height - innerHeight)));
  if (section.id === 'process') step(Math.floor(p * 3));
  galleries[section.id]?.scroll(p);
}

let lastY = scrollY;
function onScroll() {
  if (!ready || paused) return;
  const moved = Math.abs(scrollY - lastY); lastY = scrollY;
  noticed();
  if (moved > 45 && !calm) { const k = Math.min(0.16, moved / 700); jelly.s.sy = 1 + k; jelly.s.sx = 1 - k * 0.6; tween(jelly.s, { sx: 1, sy: 1 }, 0.8, ease.elastic); }
  const mid = innerHeight * 0.5;
  const hit = sections.find(s => { const r = s.getBoundingClientRect(); return r.top <= mid && r.bottom > mid; });
  if (hit) activate(hit);
  onSteps();
  $('#progress').style.scale = `${scrollY / Math.max(1, document.body.scrollHeight - innerHeight)} 1`;
}

function start() {
  ready = true;
  document.body.classList.remove('intro');
  document.body.classList.add('ready');
  if (storedChoice() === null) { paused = true; askConsent(jelly, sound, paint, resume); }
  else { if (storedChoice() !== 'unavailable') loadStats(); onScroll(); }
}
/* after an overlay closes, put the jelly back where the page is */
function resume() { paused = false; section = null; onScroll(); }

/* ---------- input ---------- */
const interactive = '.blobby,a,button,input,select,textarea,summary,label,nav,article,footer,#ring,.panel,.lg,#win,#consent,#game,#menu';
let lastInput = performance.now(), lastTap = 0, tickle = 0;
const noticed = () => {
  jelly.seen = performance.now() / 1000; lastInput = performance.now();
  if (jelly.asleep) wake();
};
function doze() {
  jelly.asleep = true;
  tween(jelly.s, { open: 0.1, sy: 0.9, sx: 1.08 }, 1.2, ease.inOut);
  document.body.classList.add('dozing');
}
function wake() {
  jelly.asleep = false;
  document.body.classList.remove('dozing');
  jelly.s.mouth = 1;
  tween(jelly.s, { open: 1 }, 0.2, ease.back);
  tween(jelly.s, { mouth: 0 }, 0.6);
  jelly.squish(1); sound.bloop(640);
}
for (const type of ['touchstart', 'touchmove']) addEventListener(type, e => { const f = e.touches[0]; Object.assign(jelly.mouse, jelly.toWorld(f.clientX, f.clientY)); noticed(); }, { passive: true });
addEventListener('pointermove', e => {
  noticed();
  const before = { ...jelly.mouse };
  Object.assign(jelly.mouse, jelly.toWorld(e.clientX, e.clientY));
  // rubbing him tickles
  if (ready && !jelly.grabbed && before.x < 90 && jelly.hit(jelly.mouse.x, jelly.mouse.y)) {
    tickle += Math.hypot(jelly.mouse.x - before.x, jelly.mouse.y - before.y);
    if (tickle > 9) { tickle = 0; jelly.cheer(1.2); jelly.squish(0.45); sound.bloop(700, 0.12); }
  }
  document.body.classList.toggle('grabbable', ready && jelly.hit(jelly.mouse.x, jelly.mouse.y) && !e.target.closest(interactive));
});
addEventListener('pointerdown', e => {
  if (!ready || e.button || e.target.closest(interactive)) return;
  const p = jelly.toWorld(e.clientX, e.clientY);
  Object.assign(jelly.mouse, p);
  noticed();
  if (splitter.on && splitter.poke(p)) return;
  if (jelly.hit(p.x, p.y)) {
    if (section?.id === 'home' && e.timeStamp - lastTap < 340) { lastTap = 0; splitter.toggle(); return; }
    lastTap = e.timeStamp;
    jelly.grab(p.x, p.y); sound.bloop(200);
  }
  else { jelly.splash(p.x, p.y, 6); sound.bloop(480 + Math.random() * 200, 0.14); }
});
addEventListener('pointerup', () => {
  const power = jelly.release();
  if (power > 0.4) sound.bloop(150, 0.4);
  if (power > 0.85 && section?.id === 'home') splitter.split();   // pull hard enough and he comes apart
});
addEventListener('pointercancel', () => jelly.release());
document.documentElement.addEventListener('pointerleave', () => { jelly.mouse.x = jelly.mouse.y = 99; });
addEventListener('keydown', e => {
  if (!ready) { if (e.key === 'Escape') intro?.skip(); return; }
  if (e.target.closest('input,textarea,select')) return;
  const dir = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
  if (dir && section.id === 'home') hero(heroIndex + dir);
  if (dir && section.id === 'services') service(serviceIndex + dir);
  if (dir && section.id === 'lab') ring.turn(dir);
});

$('#shapeBtn').onclick = () => { splitter.merge(true); hero(heroIndex + 1, jelly.toWorld(innerWidth / 2, innerHeight * 0.9)); jelly.cheer(0.8); };
$('#prev').onclick = () => service(serviceIndex - 1);
$('#next').onclick = () => service(serviceIndex + 1);
$('#sound').onclick = e => { const on = sound.toggle(); e.currentTarget.textContent = on ? 'Sound on' : 'Sound off'; e.currentTarget.setAttribute('aria-pressed', on); };
$('#skip').onclick = () => intro?.skip();
$('#replay').onclick = () => { history.replaceState(null, '', location.pathname + location.search); scrollTo({ top: 0, behavior: 'instant' }); location.reload(); };
$('#copy').onclick = async e => {
  const b = e.currentTarget;
  try { await navigator.clipboard.writeText('zyqorbusiness@gmail.com'); b.textContent = 'Copied'; } catch { b.textContent = 'Press and hold the address'; }
};

const show = (form, bg, word) => { jelly.morph(form); paint(bg, word); };
const galleries = { work: setupGallery($('#work'), show, sound), real: setupGallery($('#real'), show, sound) };
const ring = setupRing($('#lab'), (bg, name, i) => {
  if (section?.id !== 'lab') return;
  jelly.morph(['cube', 'brand', 'heart', 'rocket', 'drop', 'game'][i % 6]);
  paint(bg, name.split(' ')[0], null, 0.8);
  sound.bloop(260 + i * 30, 0.14);
});
setupHunt(jelly, sound, paint);
setupMenu(sound);
setupEyes(jelly);
const splitter = setupSplit(jelly, sound, on => {
  $('#splitBtn').textContent = on ? 'Put him back' : 'Split him';
  $('#splitBtn').setAttribute('aria-pressed', on);
});
$('#splitBtn').onclick = () => splitter.toggle();
const builder = setupBuilder($('#build'), jelly, sound, paint, () => section?.id === 'build');
setupGame(jelly, sound, paint, {
  open() { paused = true; document.body.classList.add('playing'); },
  close() { document.body.classList.remove('playing'); resume(); }
});
$('#stats').onclick = () => { loadStats(); document.getElementById('zan-ctl')?.click(); };

/* buttons lean toward the cursor, project cards tilt */
if (matchMedia('(pointer:fine)').matches && !calm) {
  $$('.magnet').forEach(b => {
    b.addEventListener('pointermove', e => { const r = b.getBoundingClientRect(); b.style.translate = `${(e.clientX - r.x - r.width / 2) * 0.22}px ${(e.clientY - r.y - r.height / 2) * 0.35}px`; });
    b.addEventListener('pointerleave', () => { b.style.translate = ''; });
  });
}

setupContact(jelly, sound);
addEventListener('scroll', onScroll, { passive: true });
let resizing;
addEventListener('resize', () => {
  jelly.resize();
  clearTimeout(resizing);
  resizing = setTimeout(() => { if (ready && !paused && section) { const s = section; section = null; activate(s); } }, 200);
});

/* ---------- loop ---------- */
let last = performance.now(), manual = false;
function tick(dt) {
  update(dt); intro?.frame(); splitter.frame(dt);
  if (ready && !paused && !calm && !splitter.on && !jelly.asleep && section?.id === 'home' && performance.now() - lastInput > 14000) doze();
  jelly.render(dt, now);
}
function loop(t) {
  const ms = t - last; last = t;
  if (!manual) { tick(Math.min(0.05, ms / 1000)); jelly.adapt(ms); }
  requestAnimationFrame(loop);
}
// lets automated screenshots move time forward exactly
window.zq = { step(sec) { manual = true; for (let i = 0; i < Math.round(sec * 30); i++) tick(1 / 30); } };

await Promise.race([document.fonts.load('100px "Lilita One"'), new Promise(r => setTimeout(r, 2000))]);
const skipIntro = calm || scrollY > 100 || location.hash.length > 1 || new URLSearchParams(location.search).has('nointro');
if (skipIntro) { jelly.set('drop'); jelly.s.face = 1; place('hero', 0.01); start(); }
else {
  intro = playIntro(jelly, sound, () => { intro = null; start(); });
}
window.zq.ready = true;
requestAnimationFrame(loop);
