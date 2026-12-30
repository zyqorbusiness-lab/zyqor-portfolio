import * as THREE from '../vendor/three.module.min.js';
import { vertexShader, fragmentShader, PARTS, DROPS, STRANDS } from './shader.js';
import { FORMS } from './shapes.js';
import { tween, after, cancel, ease } from './tween.js';

const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const rgb = hex => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
const V4 = n => Array.from({ length: n }, () => new THREE.Vector4());

export class Jelly {
  constructor(canvas) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.fixed = +new URLSearchParams(location.search).get('q') || 0;
    this.quality = this.fixed || Math.min(devicePixelRatio, 1.25) * (innerWidth < 760 ? 0.62 : 0.85);
    this.wordCanvas = document.createElement('canvas');
    this.wordCanvas.width = 2048; this.wordCanvas.height = 512;
    this.wordTex = new THREE.CanvasTexture(this.wordCanvas);
    const u = this.u = {
      uRes: { value: new THREE.Vector2() }, uCenter: { value: new THREE.Vector2() },
      uSquash: { value: new THREE.Vector2(1, 1) }, uWipeAt: { value: new THREE.Vector2() },
      uPull: { value: new THREE.Vector2() }, uGrab: { value: new THREE.Vector2() },
      uBg: { value: new THREE.Vector3(1, 0.97, 0.95) }, uBgNext: { value: new THREE.Vector3(1, 0.97, 0.95) },
      uA: { value: V4(PARTS) }, uB: { value: V4(PARTS) }, uC: { value: V4(PARTS) },
      uD: { value: V4(DROPS) }, uDC: { value: Array.from({ length: DROPS }, () => new THREE.Vector3()) },
      uS: { value: V4(STRANDS) }, uFace: { value: new THREE.Vector4() }, uEye: { value: new THREE.Vector4(1, 0, 0, 0) },
      uWord: { value: this.wordTex }, uGaze: { value: new THREE.Vector2() }, uShape: { value: new Float32Array(STRANDS) }, uPoke: { value: new THREE.Vector3() },
    };
    for (const k of ['uTime', 'uScale', 'uK', 'uWob', 'uYaw', 'uPitch', 'uWipe', 'uStrandR', 'uBound', 'uWordA', 'uWordY', 'uWordScale', 'uHappy', 'uSad', 'uLove'])
      u[k] = { value: 0 };
    this.scene = new THREE.Scene();
    this.camera = new THREE.Camera();
    this.scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms: u })));

    // animated state
    this.s = { x: 0, y: 0, scale: 1, sx: 1, sy: 1, k: 0.14, wob: 0.25, face: 0, open: 1, mouth: 0, strand: 0, wordA: 0, wordY: 0, wordPop: 1, spin: 0, wipe: 0, happy: 0, sad: 0, love: 0, hop: 0, grow: 0 };
    this.parts = Array.from({ length: PARTS }, () => ({ x: 0, y: 0, z: 0, r: 0, bx: 0, by: 0, bz: 0, a: 0, cr: 1, cg: 0.18, cb: 0.43, ring: 0 }));
    this.drops = Array.from({ length: DROPS }, () => ({ x: 0, y: 0, z: 0, r: 0, vx: 0, vy: 0, life: 0, c: [1, 0.18, 0.43], scripted: false }));
    this.sats = this.drops.slice(0, STRANDS);
    this.sats.forEach(d => { d.scripted = true; d.shape = 0; });
    this.mouse = { x: 99, y: 99 };
    this.pull = { x: 0, y: 0, vx: 0, vy: 0 };
    this.grabbed = false;
    this.form = 'drop';
    this.word = '';
    this.blinkAt = 2;
    this.look = { x: 0, y: 0, vx: 0, vy: 0 };
    this.seen = -9; this.focus = null; this.glance = { x: 0, y: 0, until: 0 };
    this.slow = 0; this.fast = 0;
    this.partyFor = 0; this.partyClock = 0; this.dripAt = 4; this.busy = false;
    this.resize();
  }

  resize() {
    this.renderer.setPixelRatio(this.quality);
    this.renderer.setSize(innerWidth, innerHeight, false);
    this.renderer.getDrawingBufferSize(this.u.uRes.value);
    this.viewW = 10 * innerWidth / innerHeight;
  }

  toWorld(px, py) { return { x: (px / innerWidth - 0.5) * this.viewW, y: (0.5 - py / innerHeight) * 10 }; }

  target(name, i) {
    const f = FORMS[name], p = f.parts[i];
    const [cr, cg, cb] = rgb(p?.c || f.colour);
    if (!p) return { x: 0, y: 0, z: 0, r: 0, bx: 0, by: 0, bz: 0, a: 0, cr, cg, cb, ring: 0 };
    const [x, y, z, r, bx, by, bz, a] = p.v;
    return { x, y, z, r, bx, by, bz, a, cr, cg, cb, ring: p.ring };
  }

  set(name) {
    this.form = name;
    this.parts.forEach((p, i) => Object.assign(p, this.target(name, i)));
    const [x, y, size] = FORMS[name].face;
    this.face = { x, y, size };
  }

  /* melt into a blob, splash, then pop into the new form */
  morph(name, instant = false) {
    if (name === this.form && !instant) return;
    cancel('morph');
    this.form = name;
    const f = FORMS[name];
    if (instant || calm) { this.set(name); this.s.face = 1; return; }
    const [cr, cg, cb] = rgb(f.colour);
    this.parts.forEach((p, i) => tween(p, { x: 0, y: 0, z: 0, r: i ? 0 : 1.4, bx: 0, by: 0, bz: 0, a: 0, cr, cg, cb }, 0.26, ease.inOut));
    tween(this.s, { sx: 1.28, sy: 0.74, k: 0.55, wob: 1, face: 0.25 }, 0.24, ease.inOut);
    after(0.26, () => {
      this.parts.forEach((p, i) => tween(p, this.target(name, i), 0.9, ease.elastic));
      const [x, y, size] = f.face;
      this.face = { x, y, size };
      tween(this.s, { sx: 1, sy: 1 }, 1, ease.elastic);
      tween(this.s, { k: 0.14, wob: 0.22, face: 1 }, 0.8, ease.out);
      this.splash(this.s.x, this.s.y, 10, [cr, cg, cb]);
    }, 'morph');
  }

  /* a short burst of joy: arched eyes and a wobble */
  cheer(time = 1.1) {
    cancel('mood');
    tween(this.s, { happy: 1, sad: 0 }, 0.16);
    after(time, () => tween(this.s, { happy: 0 }, 0.3), 'mood');
  }

  /* he sags, turns bluish and cries for a while */
  sorrow(time = 1.8) {
    this.endParty();
    cancel('mood');
    const s = this.s;
    s.mouth = 0;
    tween(s, { sad: 1, happy: 0, sx: 1.16, sy: 0.82, hop: -0.3, wob: 0.08 }, 0.5, ease.inOut);
    after(time, () => {
      tween(s, { sad: 0, sx: 1, sy: 1, hop: 0 }, 0.7, ease.back);
    }, 'mood');
  }

  hopOnce(height = 1.4, time = 0.62) {
    if (calm) return;
    const s = this.s;
    tween(s, { sx: 1.2, sy: 0.78 }, 0.1, ease.out, () => {
      tween(s, { sx: 0.84, sy: 1.2 }, 0.14);
      tween(s, { hop: height }, time * 0.45, ease.out, () => tween(s, { hop: 0 }, time * 0.4, ease.in, () => this.squish(0.9)));
    });
  }

  /* the big celebration: jumps, a spin, a ring of little ones and a shower of jelly */
  party(time = 3.2) {
    cancel('mood');
    cancel('party');
    const s = this.s;
    tween(s, { happy: 1, sad: 0, mouth: 1 }, 0.15);
    if (calm) { after(time, () => tween(s, { happy: 0, mouth: 0 }, 0.3), 'mood'); return; }
    const colours = [[0.18, 0.48, 1], [0.1, 0.76, 0.49], [0.55, 0.27, 1], [1, 0.48, 0.1], [1, 0.76, 0], [1, 0.24, 0.5]];
    const burst = () => colours.forEach(c => this.splash(s.x, s.y + 0.4, 3, c));
    burst();
    this.hopOnce(1.7);
    after(0.8, () => { this.hopOnce(1.2); burst(); s.spin %= Math.PI * 2; tween(s, { spin: s.spin + Math.PI * 2 }, 0.7, ease.inOut, () => { s.spin = 0; }); }, 'party');
    after(1.6, () => { this.hopOnce(1.9); burst(); }, 'party');
    after(2.4, () => burst(), 'party');
    this.partyFor = this.busy ? 0 : time;
    this.partyClock = 0;
    if (this.partyFor) this.sats.forEach((d, i) => { d.c = colours[i]; d.tether = true; });
    after(time, () => tween(s, { happy: 0, mouth: 0 }, 0.4), 'mood');
  }

  endParty() {
    cancel('party');
    if (this.partyFor <= 0) return;
    this.partyFor = 0;
    this.sats.forEach(d => { d.r = 0; });
    this.s.spin = 0;
  }

  splash(x, y, count = 8, colour) {
    if (calm) return;
    const c = colour || rgb(FORMS[this.form].colour);
    let made = 0;
    for (const d of this.drops.slice(STRANDS)) {
      if (d.life > 0 || made >= count) continue;
      const a = Math.random() * 6.28, v = 3 + Math.random() * 6;
      Object.assign(d, { x: x + Math.cos(a) * 0.5, y: y + Math.sin(a) * 0.5, z: 0, vx: Math.cos(a) * v, vy: Math.sin(a) * v + 1.5,
        life: 0.6 + Math.random() * 0.5, max: 1.1, size: 0.09 + Math.random() * 0.22, c });
      made++;
    }
  }

  squish(power = 1) {
    this.s.sx = 1 + 0.35 * power; this.s.sy = 1 - 0.28 * power;
    tween(this.s, { sx: 1, sy: 1 }, 1.1, ease.elastic);
    this.s.wob = Math.min(1.4, power + 0.3);
    tween(this.s, { wob: 0.22 }, 1.2);
  }

  wipe(hex, x = 0, y = 0) {
    const next = new THREE.Vector3(...rgb(hex)), u = this.u;
    if (this.s.wipe > 0) u.uBg.value.copy(u.uBgNext.value);
    u.uBgNext.value.copy(next);
    u.uWipeAt.value.set(x, y);
    this.s.wipe = 0.01;
    tween(this.s, { wipe: Math.hypot(this.viewW, 10) * 1.25 }, calm ? 0.01 : 0.85, ease.inOut, () => { u.uBg.value.copy(next); this.s.wipe = 0; });
  }

  setWord(word, force = false) {
    if (word === this.word && !force) return;
    this.word = word;
    const g = this.wordCanvas.getContext('2d');
    g.clearRect(0, 0, 2048, 512);
    g.font = '420px "Lilita One", sans-serif';
    const size = Math.min(420, 420 * 1500 / Math.max(1, g.measureText(word).width));
    g.font = `${size}px "Lilita One", sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff';
    g.fillText(word, 1024, 270);
    this.wordTex.needsUpdate = true;
    this.s.wordPop = 0.45;
    tween(this.s, { wordPop: 1 }, 0.9, ease.elastic);
  }

  hit(x, y) { return Math.hypot(x - this.s.x, y - this.s.y) < 1.9 * this.s.scale; }
  grab(x, y) {
    this.grabbed = true;
    this.grabAt = { x, y };
    this.u.uGrab.value.set((x - this.s.x) / this.s.scale, (y - this.s.y) / this.s.scale);
    this.s.mouth = 1;
  }
  release() {
    if (!this.grabbed) return 0;
    this.grabbed = false;
    const power = Math.min(1, Math.hypot(this.pull.x, this.pull.y));
    this.squish(0.35 + power * 0.5);
    this.splash(this.s.x + this.pull.x, this.s.y + this.pull.y, 4 + Math.round(power * 8));
    tween(this.s, { mouth: 0 }, 0.6);
    return power;
  }

  render(dt, t) {
    const s = this.s, u = this.u, m = this.mouse;
    // elastic pull while dragging
    let tx = 0, ty = 0;
    if (this.grabbed) {
      tx = (m.x - this.grabAt.x) / s.scale; ty = (m.y - this.grabAt.y) / s.scale;
      const len = Math.hypot(tx, ty), max = 1.7;
      if (len > max) { tx *= max / len; ty *= max / len; }
    }
    const p = this.pull, h = Math.min(dt, 0.033);
    p.vx = (p.vx + (tx - p.x) * 190 * h) * Math.exp(-7 * h); p.vy = (p.vy + (ty - p.y) * 190 * h) * Math.exp(-7 * h);
    p.x += p.vx * h; p.y += p.vy * h;
    u.uPull.value.set(p.x, p.y);

    if (this.partyFor > 0) {
      this.partyClock += h;
      const k = this.partyClock, left = this.partyFor - k, out = ease.back(Math.min(1, k / 0.6)) * Math.min(1, left / 0.5);
      const rx = Math.min(this.viewW * 0.4, 4.2 * s.scale + 0.9), ry = 2.6 * s.scale + 0.6;
      this.sats.forEach((d, i) => {
        const a = k * 2.2 + i * Math.PI / 3, bounce = Math.abs(Math.sin(k * 7 + i * 1.3)) * 0.5;
        d.x = s.x + Math.cos(a) * rx * out; d.y = s.y + (Math.sin(a) * ry + bounce) * out;
        d.r = 0.55 * Math.max(0, Math.min(1, out));
      });
      if (left <= 0) this.endParty();
    }
    // now and then a drop of him drips off
    if (!calm && t > this.dripAt) {
      this.dripAt = t + 2.5 + Math.random() * 3;
      const d = this.drops.slice(STRANDS).find(o => o.life <= 0);
      if (d && !this.busy) Object.assign(d, { x: s.x + (Math.random() - 0.5) * s.scale, y: s.y - 1.35 * s.scale, z: 0, vx: 0, vy: 1.2,
        life: 1.1, max: 1.1, size: 0.24 * s.scale + 0.05, c: rgb(FORMS[this.form].colour) });
    }
    for (const d of this.drops) {
      if (d.scripted || d.life <= 0) { if (!d.scripted) d.r = 0; continue; }
      d.life -= h; d.vy -= 11 * h; d.x += d.vx * h; d.y += d.vy * h;
      d.r = d.size * Math.min(1, d.life * 3);
    }
    this.sats.forEach((d, i) => { u.uShape.value[i] = Math.max(0, Math.min(1.12, d.shape)); });
    this.drops.forEach((d, i) => { u.uD.value[i].set(d.x, d.y, d.z, Math.max(0, d.r)); u.uDC.value[i].set(...d.c); });
    this.sats.forEach((d, i) => u.uS.value[i].set(s.x, s.y, d.r > 0.05 && d.tether !== false ? d.x : s.x, d.r > 0.05 && d.tether !== false ? d.y : s.y));
    this.parts.forEach((q, i) => {
      u.uA.value[i].set(q.x, q.y, q.z, q.r);
      u.uB.value[i].set(q.bx, q.by, q.bz, q.a);
      u.uC.value[i].set(q.cr, q.cg, q.cb, q.ring);
    });

    // eyes: blink now and then, follow the pointer
    if (t > this.blinkAt && !this.asleep) {
      this.blinkAt = t + 2 + Math.random() * 3;
      tween(s, { open: 0.05 }, 0.08, ease.out, () => tween(s, { open: 1 }, 0.14));
    }
    // gaze: whatever asked for attention, else a recent pointer or finger, else idle glances
    let aim = this.focus;
    if (!aim && m.x < 90 && performance.now() / 1000 - this.seen < 4) aim = m;
    if (!aim) {
      if (t > this.glance.until) {
        const rest = Math.random() < 0.4;
        this.glance = { x: rest ? 0 : Math.random() * 1.6 - 0.8, y: rest ? 0 : Math.random() * 1.2 - 0.5, until: t + 0.7 + Math.random() * 1.8 };
      }
      aim = { x: s.x + this.glance.x * 3, y: s.y + this.glance.y * 3 };
    }
    const dx = aim.x - s.x, dy = aim.y - s.y, far = Math.hypot(dx, dy, 2.2);
    const g = this.look;
    // a soft spring, so the eyes dart and settle instead of sliding
    g.vx = (g.vx + (dx / far - g.x) * 170 * h) * Math.exp(-18 * h); g.vy = (g.vy + (dy / far - g.y) * 170 * h) * Math.exp(-18 * h);
    g.x += g.vx * h; g.y += g.vy * h;
    const e = u.uEye.value;
    e.set(s.open, g.x, g.y, s.mouth);
    const face = this.face || { x: 0, y: 0, size: 1 };
    u.uFace.value.set(face.x + g.x * 0.18 * face.size, face.y + g.y * 0.14 * face.size, face.size, s.face);

    const spin = FORMS[this.form].spin;
    const idle = calm ? 0 : 1;
    const yaw = (spin ? Math.sin(t * 0.8) * spin : Math.sin(t * 0.7) * 0.12 * idle) + e.y * 0.32 + s.spin;
    u.uYaw.value = yaw;
    u.uPitch.value = (spin ? 0.3 : 0) - e.z * 0.18;
    u.uCenter.value.set(s.x, s.y + s.hop + Math.sin(t * 1.7) * 0.07 * idle);
    const breathe = Math.sin(t * 2.3) * 0.015 * idle;
    u.uSquash.value.set(s.sx + breathe, s.sy - breathe);
    u.uScale.value = s.scale * (1 + s.grow); u.uK.value = s.k; u.uWob.value = calm ? 0 : s.wob; u.uTime.value = t;
    u.uStrandR.value = s.strand; u.uWipe.value = s.wipe;
    u.uGaze.value.set(aim.x, aim.y);
    u.uHappy.value = Math.max(0, Math.min(1, s.happy));
    u.uSad.value = Math.max(0, Math.min(1, s.sad));
    u.uLove.value = Math.max(0, Math.min(1, s.love));
    const poke = u.uPoke.value, here = m.x < 90;
    if (here) { poke.x += (m.x - poke.x) * Math.min(1, h * 12); poke.y += (m.y - poke.y) * Math.min(1, h * 12); }
    poke.z += ((here ? 1 : 0) - poke.z) * Math.min(1, h * 5);
    u.uWordA.value = s.wordA;
    u.uWordY.value = s.wordY;
    u.uWordScale.value = Math.min(1, this.viewW / 18.5) * s.wordPop;

    // only raymarch near the jelly
    let bound = 3.1 * s.scale * (1 + s.grow) + Math.hypot(p.x, p.y) * s.scale + Math.abs(s.hop);
    if (s.strand > 0.01) for (const d of this.sats) bound = Math.max(bound, Math.hypot(d.x - s.x, d.y - s.y) + d.r + 1.3);
    u.uBound.value = bound;
    this.renderer.render(this.scene, this.camera);
  }

  /* lower or raise resolution to keep it smooth */
  adapt(ms) {
    if (this.fixed) return;
    if (ms > 26) { this.slow++; this.fast = 0; } else if (ms < 17.5) { this.fast++; this.slow = 0; }
    if (this.slow > 30 && this.quality > 0.42) { this.quality *= 0.85; this.slow = 0; this.resize(); }
    if (this.fast > 240 && this.quality < Math.min(devicePixelRatio, 1.4)) { this.quality *= 1.1; this.fast = 0; this.resize(); }
  }
}
