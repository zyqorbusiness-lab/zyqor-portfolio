/* ==========================================================================
   Zyqor Studio portfolio V5 — v5-springs.js
   V4 spring engine (Framer-Motion semantics: stiffness / damping / mass,
   semi-implicit Euler, shared rAF ticker that parks at rest) merged onto
   his site for UI gestures only. His scroll engines (scrub-engine lerps,
   Worlds exponential smoothing, GSAP tweens) are untouched.

   Motion inventory (trigger → what moves):
   - hover/press → pill/button press scale (press {420,34}, via CSS `scale`
                   so GSAP magnetic x/y transforms still compose)
   - enter view  → [data-reveal] entrance translate (entrance {170,24},
                   60ms sibling stagger, via CSS `translate`)
   - scroll      → section rail indicator (railSnap {340,32})
   - enter view  → U3 fan chips fan + settle (entrance + gentle)
   - enter view  → U4 price odometer counts (gentle spring to real numbers)
   - tap         → U1 scent switch press + way highlight (CSS state)
   - load        → U6 loader mark settle (gentle)
   prefers-reduced-motion: every spring snaps to its end state.
   No-JS: this file never runs; all content stays visible (CSS defaults).
   ========================================================================== */
(function () {
  "use strict";
  document.documentElement.classList.add("js");
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  var motionOK = !reduceMotion;
  if (motionOK) document.documentElement.classList.add("js-motion");

  /* ---------------- spring engine (from V4 main.js, same params) ---------------- */
  var SPRINGS = {
    gentle: { stiffness: 120, damping: 20, mass: 1 },
    snappy: { stiffness: 300, damping: 30, mass: 1 },
    press: { stiffness: 420, damping: 34, mass: 1 },
    scrub: { stiffness: 110, damping: 23, mass: 1 },
    parallax: { stiffness: 70, damping: 20, mass: 1 },
    entrance: { stiffness: 170, damping: 24, mass: 1 },
    orbitSnap: { stiffness: 180, damping: 26, mass: 1 },
    railSnap: { stiffness: 340, damping: 32, mass: 1 }
  };
  function Spring(from, to, cfg) {
    this.value = from; this.target = to; this.velocity = 0;
    this.stiffness = cfg.stiffness; this.damping = cfg.damping; this.mass = cfg.mass || 1;
  }
  Spring.prototype.setTarget = function (t) { this.target = t; };
  Spring.prototype.jump = function (v) { this.value = v; this.target = v; this.velocity = 0; };
  Spring.prototype.isAtRest = function () {
    return Math.abs(this.velocity) < 0.001 && Math.abs(this.value - this.target) < 0.001;
  };
  Spring.prototype.step = function (dt) {
    var steps = Math.max(1, Math.ceil(dt / (1 / 240)));
    var h = dt / steps;
    for (var i = 0; i < steps; i++) {
      var force = -this.stiffness * (this.value - this.target) - this.damping * this.velocity;
      this.velocity += (force / this.mass) * h;
      this.value += this.velocity * h;
    }
    return this.isAtRest();
  };
  var active = new Set();
  var ticking = false, lastTime = 0;
  function ensureTicker() {
    if (ticking) return;
    ticking = true; lastTime = performance.now();
    requestAnimationFrame(tick);
  }
  function tick(now) {
    var dt = Math.min((now - lastTime) / 1000, 0.064);
    lastTime = now;
    var moving = false;
    active.forEach(function (entry) {
      var done = entry.spring.step(dt);
      entry.onUpdate(entry.spring.value);
      if (done) {
        entry.spring.value = entry.spring.target;
        entry.onUpdate(entry.spring.value);
        if (!entry.keepAlive) { active.delete(entry); if (entry.onComplete) entry.onComplete(); }
      } else { moving = true; }
    });
    if (moving) requestAnimationFrame(tick); else ticking = false;
  }
  function animateValue(from, to, cfg, onUpdate, onComplete, delay) {
    if (reduceMotion) { onUpdate(to); if (onComplete) onComplete(); return null; }
    var entry = { spring: new Spring(from, to, cfg), onUpdate: onUpdate, onComplete: onComplete };
    if (delay) {
      var holder = { spring: entry.spring };
      setTimeout(function () { active.add(entry); ensureTicker(); }, delay);
      return holder.spring;
    }
    active.add(entry); ensureTicker();
    return entry.spring;
  }
  function springValue(initial, cfg, onUpdate) {
    var entry = { spring: new Spring(initial, initial, cfg), onUpdate: onUpdate, keepAlive: true };
    if (motionOK) { active.add(entry); ensureTicker(); }
    return {
      setTarget: function (t) {
        if (reduceMotion) { onUpdate(t); return; }
        entry.spring.setTarget(t); ensureTicker();
      },
      jump: function (v) { entry.spring.jump(v); onUpdate(v); }
    };
  }
  function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }

  /* ---------------- press springs (hover / focus / tap) ----------------
     Uses the CSS `scale` property so it composes with GSAP magnetic
     transforms (fx.js quickTo x/y) instead of overwriting them. */
  function addPress(el, hoverScale, tapScale) {
    if (reduceMotion) return;
    var spr = null, current = 1;
    function drive(to) {
      if (spr) { spr.setTarget(to); ensureTicker(); return; }
      spr = animateValue(current, to, SPRINGS.press, function (v) {
        var s = clamp(v, 0.9, 1.12); current = s;
        el.style.scale = s.toFixed(4);
      }, function () { spr = null; el.style.scale = ""; current = 1; });
    }
    if (finePointer) {
      el.addEventListener("pointerenter", function () { drive(hoverScale); });
      el.addEventListener("pointerleave", function () { drive(1); });
    }
    el.addEventListener("focus", function () { drive(hoverScale); });
    el.addEventListener("blur", function () { drive(1); });
    el.addEventListener("pointerdown", function () { drive(tapScale); });
    el.addEventListener("pointerup", function () { drive(finePointer ? hoverScale : 1); });
    el.addEventListener("pointercancel", function () { drive(1); });
  }
  document.querySelectorAll(".btn, .sw-btn, .sw-tour__btn").forEach(function (el) { addPress(el, 1.02, 0.97); });
  document.querySelectorAll(".wd-sw button, .wd-rail button").forEach(function (el) { addPress(el, 1.06, 0.94); });
  document.querySelectorAll(".wd-dots button, .v5-scent button, .v5-fan a").forEach(function (el) { addPress(el, 1.03, 0.96); });
  document.querySelectorAll(".v5-rail a").forEach(function (el) { addPress(el, 1.06, 0.94); });

  /* ---------------- entrance springs for [data-reveal] ----------------
     app.js owns opacity (.is-in). V5 adds the spring translate on top
     (V4 A39: entrance {170,24}, 60ms stagger). Reduced motion: no offset. */
  if (motionOK && "IntersectionObserver" in window) {
    var revealIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var el = entry.target;
        revealIO.unobserve(el);
        var siblings = Array.prototype.slice.call(el.parentElement.querySelectorAll("[data-reveal]"));
        var delay = Math.max(0, siblings.indexOf(el)) * 60;
        animateValue(22, 0, SPRINGS.entrance, function (v) {
          el.style.translate = "0 " + v.toFixed(2) + "px";
        }, function () { el.style.translate = ""; }, delay);
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
    document.querySelectorAll("[data-reveal]").forEach(function (el) { revealIO.observe(el); });
  }

  /* ---------------- U6: loader mark settle ---------------- */
  var ldMark = document.querySelector(".ld-mark");
  if (ldMark && motionOK) {
    animateValue(0.92, 1, SPRINGS.gentle, function (v) {
      ldMark.style.scale = v.toFixed(4);
    }, function () { ldMark.style.scale = ""; });
  }

  /* ---------------- intro focus parity ----------------
     scrub-engine sets pointer-events from copy opacity; V5 mirrors it into
     inert + aria-hidden so faded intro copy never keeps tab stops.
     rAF runs only while the intro intersects (parked otherwise). */
  var intro = document.getElementById("world");
  var introCopies = [];
  var introRaf = 0, introVisible = false;
  function syncIntroInert() {
    introRaf = 0;
    if (!introVisible) return;
    if (!introCopies.length) introCopies = Array.prototype.slice.call(document.querySelectorAll(".sw-copy"));
    introCopies.forEach(function (c) {
      var op = parseFloat(c.style.opacity || "0");
      var on = op > 0.5;
      if ("inert" in c) c.inert = !on;
      if (on) c.removeAttribute("aria-hidden"); else c.setAttribute("aria-hidden", "true");
    });
    introRaf = requestAnimationFrame(syncIntroInert);
  }
  if (intro && "IntersectionObserver" in window) {
    new IntersectionObserver(function (es) {
      introVisible = es[0].isIntersecting;
      if (introVisible && !introRaf) introRaf = requestAnimationFrame(syncIntroInert);
    }).observe(intro);
  }

  /* ---------------- section rail (01)–(06) ---------------- */
  var rail = document.querySelector(".v5-rail");
  var railBtns = rail ? Array.prototype.slice.call(rail.querySelectorAll("a")) : [];
  var railInd = rail ? rail.querySelector(".v5-rail-ind") : null;
  var worldsEl = document.getElementById("worlds");
  var railPos = { x: 0, y: 0 };
  var railX = springValue(0, SPRINGS.railSnap, function (v) { railPos.x = v; if (railInd) railInd.style.transform = "translate(" + railPos.x.toFixed(1) + "px," + railPos.y.toFixed(1) + "px)"; });
  var railY = springValue(0, SPRINGS.railSnap, function (v) { railPos.y = v; if (railInd) railInd.style.transform = "translate(" + railPos.x.toFixed(1) + "px," + railPos.y.toFixed(1) + "px)"; });
  function setRail(id) {
    var activeBtn = null;
    railBtns.forEach(function (b) {
      var on = b.getAttribute("data-rail") === id;
      if (on) { b.setAttribute("aria-current", "true"); activeBtn = b; }
      else b.removeAttribute("aria-current");
    });
    if (!railInd || !activeBtn) return;
    var dx = activeBtn.offsetLeft - railInd.offsetLeft;
    var dy = activeBtn.offsetTop - railInd.offsetTop;
    if (reduceMotion) { railInd.style.transform = "translate(" + dx + "px," + dy + "px)"; railPos = { x: dx, y: dy }; return; }
    railX.setTarget(dx); railY.setTarget(dy);
  }
  if (rail && "IntersectionObserver" in window) {
    var railIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) setRail(e.target.id); });
    }, { rootMargin: "-40% 0px -55% 0px" });
    ["work", "real", "lab", "about", "pricing", "contact"].forEach(function (id) {
      var s = document.getElementById(id);
      if (s) railIO.observe(s);
    });
    /* show the section rail only after Worlds (his Worlds rail owns that stretch) */
    if (worldsEl) {
      new IntersectionObserver(function (es) {
        var past = !es[0].isIntersecting && es[0].boundingClientRect.bottom < 0;
        rail.classList.toggle("is-on", past);
        if (past) setRail(document.querySelector(".v5-rail a[aria-current='true']") ? document.querySelector(".v5-rail a[aria-current='true']").getAttribute("data-rail") : "work");
      }).observe(worldsEl);
    }
  }

  /* ---------------- U2: paper-tear reveal ---------------- */
  var tear = document.querySelector(".v5-tear");
  if (tear && "IntersectionObserver" in window) {
    new IntersectionObserver(function (es, o) {
      es.forEach(function (e) { if (e.isIntersecting) { tear.classList.add("is-in"); o.disconnect(); } });
    }, { threshold: 0.01 }).observe(tear);
  } else if (tear) { tear.classList.add("is-in"); }

  /* ---------------- U3 light: fan chips fan + settle ---------------- */
  var fan = document.querySelector(".v5-fan");
  if (fan) {
    var chips = Array.prototype.slice.call(fan.querySelectorAll("a"));
    function fanIn() {
      fan.classList.add("is-in");
      if (reduceMotion) return;
      chips.forEach(function (chip, i) {
        var mid = (chips.length - 1) / 2;
        var rot = (i - mid) * 2.2;
        var lift = Math.abs(i - mid) * 3;
        animateValue(1, 0, SPRINGS.entrance, function (v) {
          chip.style.transform = "rotate(" + (rot * v).toFixed(2) + "deg) translateY(" + (lift * v + 18 * v).toFixed(1) + "px)";
        }, function () { chip.style.transform = ""; }, i * 45);
      });
    }
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (es, o) {
        es.forEach(function (e) { if (e.isIntersecting) { fanIn(); o.disconnect(); } });
      }, { threshold: 0.25 }).observe(fan);
    } else { fanIn(); }
  }

  /* ---------------- U4: price odometer (real numbers only) ---------------- */
  function fmtMoney(n, finalText) {
    if (finalText.indexOf("k") >= 0 && n >= 10000) return "$10k";
    return "$" + Math.round(n).toLocaleString("en-US");
  }
  document.querySelectorAll(".v5-odo").forEach(function (el) {
    var target = parseFloat(el.getAttribute("data-odo") || "0");
    var finalText = el.getAttribute("data-odo-final") || el.textContent.trim();
    var numEl = el.querySelector(".v5-odo-num") || el;
    function show(v) { numEl.textContent = fmtMoney(v, finalText); }
    if (reduceMotion || !("IntersectionObserver" in window)) { show(target); return; }
    show(0);
    var done = false;
    new IntersectionObserver(function (es, o) {
      es.forEach(function (e) {
        if (!e.isIntersecting || done) return;
        done = true; o.disconnect();
        animateValue(0, target, SPRINGS.gentle, show, function () { numEl.textContent = finalText; });
      });
    }, { threshold: 0.4 }).observe(el);
  });

  /* ---------------- U1: scent switch (WhatsApp / Email / Instagram) ---------------- */
  var contact = document.querySelector(".contact.fin");
  var scentBtns = Array.prototype.slice.call(document.querySelectorAll(".v5-scent button"));
  if (contact && scentBtns.length) {
    scentBtns.forEach(function (b) {
      b.addEventListener("click", function () {
        var key = b.getAttribute("data-scent") || "";
        var already = contact.getAttribute("data-scent") === key;
        scentBtns.forEach(function (x) { x.setAttribute("aria-pressed", "false"); });
        if (already) { contact.removeAttribute("data-scent"); }
        else { b.setAttribute("aria-pressed", "true"); contact.setAttribute("data-scent", key); }
      });
    });
  }
})();
