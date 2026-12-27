import { Jelly } from './jelly.js';
import { FORMS } from './shapes.js';
import { playIntro } from './intro.js';
import { update, tween, ease, now } from './tween.js';
import { sound } from './audio.js';
import { setupContact } from './contact.js';
import { setupGallery, setupRing, setupHunt, setupBlob } from './showcase.js';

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

let section = null, heroIndex = 0, serviceIndex = 0, stepIndex = -1, splitStage = -1, intro = null, ready = false;
const sections = $$('main > section');

/* where the jelly sits for each layout */
function place(where, dur = 1.1) {
  const w = jelly.viewW, narrow = w < 9;
  const spots = {
    hero: { x: 0, y: narrow ? -0.9 : -1.15, scale: narrow ? 0.8 : 1.1, wordY: narrow ? 0.7 : -0.9 },
    services: { x: 0, y: narrow ? 0.3 : -0.15, scale: narrow ? 0.85 : 1.1, wordY: narrow ? 2.0 : 0.6 },
    right: { x: narrow ? 0 : w * 0.23, y: narrow ? 2.1 : -0.2, scale: narrow ? 0.7 : 1.15, wordY: narrow ? 2.1 : -0.2 },
    left: { x: narrow ? 0 : -w * 0.26, y: narrow ? 2.4 : -0.3, scale: narrow ? 0.6 : 1.05, wordY: 0 },
    corner: { x: w * 0.5 - (narrow ? 0.9 : 1.6), y: -3.7, scale: narrow ? 0.38 : 0.55, wordY: 0 },
    split: { x: narrow ? 0 : w * 0.2, y: narrow ? 1.8 : -0.2, scale: narrow ? 0.55 : 0.95, wordY: 0 },
    gallery: { x: w * 0.5 - (narrow ? 0.8 : 1.3), y: narrow ? -4.1 : -3.8, scale: narrow ? 0.35 : 0.55, wordY: narrow ? 2.6 : -0.4 },
    lab: { x: w * 0.5 - (narrow ? 0.8 : 1.5), y: narrow ? -4.0 : -3.6, scale: narrow ? 0.35 : 0.6, wordY: narrow ? 0 : 0.1 }
  };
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
  $('#heroPick').value = heroIndex;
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

/* split: one body becomes three helpers and melts back */
function split(stage) {
  if (stage === splitStage) return;
  splitStage = stage;
  $$('#splitSteps li').forEach((li, k) => li.classList.toggle('on', k === stage));
  const s = jelly.s, narrow = jelly.viewW < 9, reach = narrow ? 1.9 : 2.8;
  const colours = [[0.55, 0.27, 1], [0.1, 0.76, 0.49], [1, 0.48, 0.1]];
  jelly.sats.slice(0, 3).forEach((d, i) => {
    const a = Math.PI / 2 + i * 2.094;
    d.c = colours[i];
    if (stage === 1) {
      tween(d, { x: s.x, y: s.y, r: 0.1 }, 0.01);
      const nx = narrow ? 0 : jelly.viewW * 0.2, ny = narrow ? 1.8 : -0.2;
      tween(d, { x: nx + Math.cos(a) * reach, y: ny + Math.sin(a) * reach * 0.85, r: narrow ? 0.55 : 0.82 }, 0.9, ease.back);
    } else {
      tween(d, { x: s.x, y: s.y, r: 0 }, 0.55, ease.in);
    }
  });
  if (stage === 1) { jelly.squish(1); tween(s, { strand: 0.18 }, 0.25, ease.out, () => tween(s, { strand: 0 }, 0.8)); sound.bloop(180); }
  if (stage === 2) { tween(s, { strand: 0.22 }, 0.2, ease.out, () => tween(s, { strand: 0 }, 0.6)); setTimeout(() => { jelly.squish(1.1); sound.bloop(520); }, 450); }
}

function activate(sec) {
  const id = sec.id;
  if (section === sec) return;
  if (section?.id === 'split') { split(0); splitStage = -1; }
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
  if (id === 'split') { place('split'); jelly.morph('drop'); paint('#f4efff', ''); onSteps(); }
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
  if (section.id === 'split') split(Math.floor(p * 3));
  galleries[section.id]?.scroll(p);
}

function onScroll() {
  if (!ready) return;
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
  onScroll();
}

/* ---------- input ---------- */
const interactive = 'a,button,input,select,textarea,summary,label,nav,article,footer,#ring,.panel,.lg,#win';
addEventListener('pointermove', e => {
  Object.assign(jelly.mouse, jelly.toWorld(e.clientX, e.clientY));
  document.body.classList.toggle('grabbable', ready && jelly.hit(jelly.mouse.x, jelly.mouse.y) && !e.target.closest(interactive));
});
addEventListener('pointerdown', e => {
  if (!ready || e.button || e.target.closest(interactive)) return;
  const p = jelly.toWorld(e.clientX, e.clientY);
  Object.assign(jelly.mouse, p);
  if (jelly.hit(p.x, p.y)) { jelly.grab(p.x, p.y); sound.bloop(200); }
  else { jelly.splash(p.x, p.y, 6); sound.bloop(480 + Math.random() * 200, 0.14); }
});
addEventListener('pointerup', () => { if (jelly.release() > 0.4) sound.bloop(150, 0.4); });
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

$('#heroPick').innerHTML = HERO.map((h, i) => `<option value="${i}">${h[1]}</option>`).join('');
$('#swap').addEventListener('submit', e => { e.preventDefault(); hero(heroIndex + 1, jelly.toWorld(innerWidth / 2, innerHeight * 0.9)); });
$('#heroPick').addEventListener('change', e => hero(+e.target.value, jelly.toWorld(innerWidth / 2, innerHeight * 0.9)));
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
setupBlob();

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
  resizing = setTimeout(() => { if (ready) { const s = section; section = null; splitStage = -1; activate(s); } }, 200);
});

/* ---------- loop ---------- */
let last = performance.now(), manual = false;
function tick(dt) { update(dt); intro?.frame(); jelly.render(dt, now); }
function loop(t) {
  const ms = t - last; last = t;
  if (!manual) { tick(Math.min(0.05, ms / 1000)); jelly.adapt(ms); }
  requestAnimationFrame(loop);
}
// lets automated screenshots move time forward exactly
window.zq = { step(sec) { manual = true; for (let i = 0; i < Math.round(sec * 30); i++) { update(1 / 30); intro?.frame(); } jelly.render(1 / 30, now); } };

await Promise.race([document.fonts.load('100px "Lilita One"'), new Promise(r => setTimeout(r, 2000))]);
const skipIntro = calm || scrollY > 100 || location.hash.length > 1 || new URLSearchParams(location.search).has('nointro');
if (skipIntro) { jelly.set('drop'); jelly.s.face = 1; place('hero', 0.01); start(); }
else {
  intro = playIntro(jelly, sound, () => { intro = null; start(); });
}
window.zq.ready = true;
requestAnimationFrame(loop);
