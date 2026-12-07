(() => {
  const state = {
    pokes: 0,
    pats: 0,
    breaks: 0,
    patience: 0,
    expr: "idle",
    isBroken: false,
    sfx: true,
    idleTimer: null,
    lastClickAt: 0,
    lastInteractAt: 0,
    lastShakeAt: 0,
    lastRenderedPct: 0,
    lineIndex: { hair: 0, eyes: 0, nose: 0, cheek: 0, collar: 0, stretch: 0, dizzy: 0 },
  };

  const LINES = {
    hair: [
      "Okay fine, headpats are... slightly acceptable.",
      "Hey—careful, that took twenty minutes to style.",
      "Stop ruffling it! You're messing up the bangs.",
      "One more pat and I'm charging rent.",
    ],
    eyes: [
      "Wink tax collected. You're welcome.",
      "Did you just try to poke my eyebrow?",
      "Staring contest? I never blink.",
      "Alright, that wink was strictly professional.",
    ],
    nose: [
      "Wait—did you just boop my nose?!",
      "Boop detected. Personal space: violated.",
      "Why is everyone obsessed with the nose boop?",
      "Okay that actually startled me.",
    ],
    cheek: [
      "I am NOT blushing. It's studio lighting.",
      "Stop squishing my cheeks!!",
      "Hmph. Keep poking and watch what happens.",
      "Seriously?! Hands off the face!",
    ],
    collar: [
      "Easy on the bomber jacket—it's vintage sage.",
      "Hey, hands off the collar!",
      "Trying to steal my jacket? Nice try.",
      "Okay okay, stop tugging!",
    ],
    stretch: [
      "HEY—my face is NOT mochi dough!!",
      "Wait why is my cheek huge right now?!",
      "Stop stretching me like that!!",
      "Careful! You're gonna pull my bangs off!",
    ],
    dizzy: [
      "Whoa—okay, room's spinning!!",
      "Stop shaking me, I had iced matcha!!",
      "Everything just turned into spirals...",
      "Put me down before I lose my balance!",
    ],
  };

  const EXPR_LABELS = {
    idle: "Idle Smile",
    happy: "Beaming Happy",
    wink: "Cheeky Wink",
    surprised: "Flustered Shock",
    grumpy: "Steamed Pout",
    dizzy: "Spiral Dizzy",
    break: "Ramen Break",
  };

  const MOOD_BY_EXPR = {
    idle: "Chill",
    happy: "Vibing",
    wink: "Playful",
    surprised: "Flustered",
    grumpy: "Steamed",
    dizzy: "Dizzy",
    break: "Ramen Break",
  };

  // DOM refs
  const root = document.documentElement;
  const poseLabel = document.getElementById("pose-label");
  const speechBubble = document.getElementById("speech-bubble");
  const speechText = document.getElementById("speech-text");
  const displayTitle = document.getElementById("display-title");
  const kairoRig = document.getElementById("kairo-rig");
  const kairoSprites = document.getElementById("kairo-sprites");
  const glCanvas = document.getElementById("kairo-gl-canvas");
  const spriteEls = Array.from(document.querySelectorAll(".kairo-sprite"));
  const cheekGlow = document.getElementById("cheek-glow");
  const angerMark = document.getElementById("anger-mark");
  const dizzyOrbit = document.getElementById("dizzy-orbit");
  const crimsonSun = document.getElementById("crimson-sun");
  const breakPanel = document.getElementById("break-panel");
  const bringBackBtn = document.getElementById("bring-back-btn");
  const patiencePct = document.getElementById("patience-pct");
  const segEls = Array.from(document.querySelectorAll("#patience-segments .seg"));

  const statPokes = document.getElementById("stat-pokes");
  const statPats = document.getElementById("stat-pats");
  const statMood = document.getElementById("stat-mood");
  const statBreaks = document.getElementById("stat-breaks");

  const sfxToggle = document.getElementById("sfx-toggle");
  const fxCanvas = document.getElementById("fx-canvas");
  const ctx = fxCanvas.getContext("2d");
  const fluidCanvas = document.getElementById("cursor-fluid-canvas");
  const fluidCtx = fluidCanvas.getContext("2d");
  const magneticCursor = document.getElementById("magnetic-cursor");

  // =========================================================================
  // 1. WebGL 28x28 Subdivided Elastic Mesh Deformer (Bablu Bhai grab/stretch)
  // =========================================================================
  const BLEED_SCALE = 0.724138; // matches 138.095% canvas size (-19.0476% inset)
  const MAX_SLOTS = 3;

  const grabSlots = Array.from({ length: MAX_SLOTS }, () => ({
    active: false,
    u: 0.5,
    v: 0.5,
    px: 0, py: 0, vx: 0, vy: 0, targetPx: 0, targetPy: 0,
    bulge: 0, vBulge: 0, targetBulge: 0,
    radius: 0.28,
  }));
  let nextReleaseSlot = 1;

  const meshMesh = {
    gl: null,
    program: null,
    textures: {},
    ready: false,
    prevExpr: "idle",
    currExpr: "idle",
    mix: 1.0,
    indexCount: 0,
    uniforms: {},
  };

  function initWebGLMesh() {
    if (!glCanvas) return;
    const gl = glCanvas.getContext("webgl", {
      alpha: true,
      premultipliedAlpha: true,
      antialias: true,
      powerPreference: "high-performance",
    });
    if (!gl) return;

    const vsSource = `
      attribute vec2 aUv;
      varying vec2 vUv;

      uniform float uTime;
      uniform float uHeat;
      uniform float uBleedScale;
      uniform vec2 uGrabOrigin[3];
      uniform vec2 uPull[3];
      uniform float uBulge[3];
      uniform float uRadius[3];

      void main() {
        vUv = aUv;

        // Map UV [0..1] into inner bleed-safe clip space [-uBleedScale..+uBleedScale]
        vec2 pos = (aUv * 2.0 - 1.0) * uBleedScale;

        // Subtle continuous breathing anchored at bottom collar/hem (aUv.y = 0)
        float torsoMask = smoothstep(0.05, 0.9, aUv.y);
        float breath = sin(uTime * (2.1 + uHeat * 1.4));
        pos.y += breath * 0.011 * torsoMask;
        pos.x *= 1.0 - breath * 0.006 * torsoMask;

        // Elastic Gaussian grab + pull + radial enlarge/bulge across 3 spring slots
        for (int i = 0; i < 3; i++) {
          vec2 delta = aUv - uGrabOrigin[i];
          float d = length(delta);
          float r = max(0.08, uRadius[i]);
          float w = exp(-(d * d) / (2.0 * r * r));

          // Pull stretched region toward drag vector
          pos += uPull[i] * w;

          // Bulge / enlarge ("pakad ke bada") radially around grab origin
          vec2 dir = d > 0.0001 ? (delta / d) : vec2(0.0);
          pos += dir * (d * uBulge[i] * w * 1.55);
        }

        gl_Position = vec4(pos, 0.0, 1.0);
      }
    `;

    const fsSource = `
      precision mediump float;
      varying vec2 vUv;
      uniform sampler2D uTexPrev;
      uniform sampler2D uTexNext;
      uniform float uMix;

      void main() {
        vec4 a = texture2D(uTexPrev, vUv);
        vec4 b = texture2D(uTexNext, vUv);
        vec4 pa = vec4(a.rgb * a.a, a.a);
        vec4 pb = vec4(b.rgb * b.a, b.a);
        gl_FragColor = mix(pa, pb, clamp(uMix, 0.0, 1.0));
      }
    `;

    function compile(type, src) {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        console.warn("Shader error:", gl.getShaderInfoLog(sh));
        return null;
      }
      return sh;
    }

    const vs = compile(gl.VERTEX_SHADER, vsSource);
    const fs = compile(gl.FRAGMENT_SHADER, fsSource);
    if (!vs || !fs) return;

    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;

    gl.useProgram(prog);

    // Build 28x28 subdivided triangle grid
    const N = 28;
    const uvs = [];
    const indices = [];
    for (let y = 0; y <= N; y++) {
      for (let x = 0; x <= N; x++) {
        uvs.push(x / N, y / N);
      }
    }
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const i0 = y * (N + 1) + x;
        const i1 = i0 + 1;
        const i2 = i0 + (N + 1);
        const i3 = i2 + 1;
        indices.push(i0, i1, i2, i1, i3, i2);
      }
    }

    const vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(uvs), gl.STATIC_DRAW);

    const aUv = gl.getAttribLocation(prog, "aUv");
    gl.enableVertexAttribArray(aUv);
    gl.vertexAttribPointer(aUv, 2, gl.FLOAT, false, 0, 0);

    const ibo = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);

    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    meshMesh.gl = gl;
    meshMesh.program = prog;
    meshMesh.indexCount = indices.length;
    meshMesh.uniforms = {
      uTime: gl.getUniformLocation(prog, "uTime"),
      uHeat: gl.getUniformLocation(prog, "uHeat"),
      uBleedScale: gl.getUniformLocation(prog, "uBleedScale"),
      uTexPrev: gl.getUniformLocation(prog, "uTexPrev"),
      uTexNext: gl.getUniformLocation(prog, "uTexNext"),
      uMix: gl.getUniformLocation(prog, "uMix"),
      uGrabOrigin: gl.getUniformLocation(prog, "uGrabOrigin"),
      uPull: gl.getUniformLocation(prog, "uPull"),
      uBulge: gl.getUniformLocation(prog, "uBulge"),
      uRadius: gl.getUniformLocation(prog, "uRadius"),
    };

    // Upload textures from existing preloaded/loading <img> elements
    function uploadTexture(expr, img) {
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      meshMesh.textures[expr] = tex;
      if (expr === "idle") {
        meshMesh.ready = true;
        kairoSprites.classList.add("has-webgl");
      }
    }

    spriteEls.forEach((img) => {
      const expr = img.dataset.expr;
      if (img.complete && img.naturalWidth > 0) {
        uploadTexture(expr, img);
      } else {
        img.addEventListener("load", () => uploadTexture(expr, img), { once: true });
      }
    });

    resizeGLCanvas();
  }

  function resizeGLCanvas() {
    if (!meshMesh.gl || !kairoSprites) return;
    const rect = kairoSprites.getBoundingClientRect();
    if (!rect.width) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const size = Math.min(1150, Math.max(400, Math.round(rect.width * 1.38095 * dpr)));
    if (glCanvas.width !== size || glCanvas.height !== size) {
      glCanvas.width = size;
      glCanvas.height = size;
    }
    meshMesh.gl.viewport(0, 0, glCanvas.width, glCanvas.height);
  }

  initWebGLMesh();
  window.addEventListener("resize", resizeGLCanvas);

  // =========================================================================
  // 2. Full-Viewport Buttermax-Style Fluid Liquid Ink & Magnetic Cursor
  // =========================================================================
  let vpW = window.innerWidth;
  let vpH = window.innerHeight;
  const fluidBlobs = [];
  const fluidRibbons = [];
  const fluidRipples = [];
  const cursorTrail = {
    x: vpW * 0.5,
    y: vpH * 0.5,
    lastX: null,
    lastY: null,
    smoothX: vpW * 0.5,
    smoothY: vpH * 0.5,
    visible: false,
  };

  function resizeFluidCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    vpW = window.innerWidth;
    vpH = window.innerHeight;
    fluidCanvas.width = Math.round(vpW * dpr);
    fluidCanvas.height = Math.round(vpH * dpr);
    fluidCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resizeFluidCanvas();
  window.addEventListener("resize", resizeFluidCanvas);

  const fluidSparkles = [];

  function addFluidStroke(x, y, isBurst = false) {
    if (cursorTrail.lastX === null || cursorTrail.lastY === null) {
      cursorTrail.lastX = x;
      cursorTrail.lastY = y;
    }
    const dx = x - cursorTrail.lastX;
    const dy = y - cursorTrail.lastY;
    const dist = Math.hypot(dx, dy);
    const angle = Math.atan2(dy, dx);
    const speed = Math.min(dist, 90);

    fluidRibbons.push({
      x, y,
      vx: dx * 0.09,
      vy: dy * 0.09,
      width: isBurst ? 34 : 14 + Math.min(26, speed * 0.45),
      life: 0,
      maxLife: isBurst ? 40 : 32,
    });
    if (fluidRibbons.length > 60) fluidRibbons.shift();

    const steps = isBurst ? 1 : Math.max(1, Math.min(5, Math.ceil(dist / 13)));
    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      const bx = cursorTrail.lastX + dx * t + (Math.random() - 0.5) * 7;
      const by = cursorTrail.lastY + dy * t + (Math.random() - 0.5) * 7;
      const r = (isBurst ? 22 : 12 + Math.min(20, speed * 0.36)) * (0.75 + Math.random() * 0.48);
      fluidBlobs.push({
        x: bx, y: by,
        vx: dx * 0.055 + (Math.random() - 0.5) * 1.2,
        vy: dy * 0.055 + (Math.random() - 0.5) * 1.2,
        r,
        stretch: 1.15 + Math.min(1.45, speed * 0.028),
        angle,
        swirl: (Math.random() - 0.5) * 0.08,
        life: 0,
        maxLife: 36 + Math.random() * 18,
        variant: fluidBlobs.length % 3,
      });
    }
    if (fluidBlobs.length > 150) fluidBlobs.splice(0, fluidBlobs.length - 150);

    // Delicate luminous anime star-sparkles & petals drifting smoothly behind cursor
    if (dist > 8 || isBurst) {
      const spCount = isBurst ? 7 : (Math.random() < 0.6 ? 1 : 0);
      for (let i = 0; i < spCount; i++) {
        fluidSparkles.push({
          x: x + (Math.random() - 0.5) * 16,
          y: y + (Math.random() - 0.5) * 16,
          vx: dx * 0.04 + (Math.random() - 0.5) * 1.8,
          vy: dy * 0.04 + (Math.random() - 0.5) * 1.8 - 0.55,
          size: (isBurst ? 7.5 : 4.2) + Math.random() * 4.5,
          rot: Math.random() * Math.PI,
          vrot: (Math.random() - 0.5) * 0.14,
          life: 0,
          maxLife: 32 + Math.random() * 18,
          kind: Math.random() < 0.38 ? "petal" : "star",
          color: i % 3 === 0 ? "#9EE3CF" : i % 3 === 1 ? "#F6E3B0" : "#EBC3A4",
        });
      }
      if (fluidSparkles.length > 110) fluidSparkles.splice(0, fluidSparkles.length - 110);
    }

    cursorTrail.lastX = x;
    cursorTrail.lastY = y;
  }

  function spawnFluidSplash(x, y) {
    addFluidStroke(x, y, true);
    fluidRipples.push(
      { x, y, r: 10, maxR: 135, alpha: 0.85, lw: 2.6, color: "#9EE3CF" },
      { x, y, r: 7, maxR: 88, alpha: 0.9, lw: 2.2, color: "#E9C98A" },
      { x, y, r: 4, maxR: 48, alpha: 0.8, lw: 1.6, color: "#F6E3B0" }
    );
    for (let i = 0; i < 18; i++) {
      const ang = (Math.PI * 2 * i) / 18 + (Math.random() - 0.5) * 0.28;
      const spd = 2.2 + Math.random() * 5.2;
      fluidBlobs.push({
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        r: 8 + Math.random() * 14,
        stretch: 1.65,
        angle: ang,
        swirl: (Math.random() - 0.5) * 0.1,
        life: 0,
        maxLife: 34 + Math.random() * 16,
        variant: i % 3,
      });
    }
  }

  // =========================================================================
  // 3. 60fps Rig Spring Solver & Stage Particle FX
  // =========================================================================
  const spring = {
    x: 0, vx: 0, targetX: 0,
    y: 0, vy: 0, targetY: 0,
    rot: 0, vRot: 0, targetRot: 0,
    sx: 1, vsx: 0, targetSx: 1,
    sy: 1, vsy: 0, targetSy: 1,
    tiltX: 0, vTiltX: 0, targetTiltX: 0,
    tiltY: 0, vTiltY: 0, targetTiltY: 0,
    sunScale: 1, vSunScale: 0, targetSunScale: 1,
    titleX: 0, titleY: 0, targetTitleX: 0, targetTitleY: 0,
  };

  function stepSpring(val, vel, target, stiffness, damping, dt) {
    const force = (target - val) * stiffness;
    vel = (vel + force * dt) * Math.exp(-damping * dt);
    val += vel * dt;
    return [val, vel];
  }

  // WebAudio Synth SFX
  let audioCtx = null;
  function playTone(kind) {
    if (!state.sfx) return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!audioCtx) audioCtx = new Ctx();
      if (audioCtx.state === "suspended") audioCtx.resume();

      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain);
      gain.connect(audioCtx.destination);

      if (kind === "pat" || kind === "happy") {
        osc.type = "sine";
        osc.frequency.setValueAtTime(520, now);
        osc.frequency.exponentialRampToValueAtTime(840, now + 0.11);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        osc.start(now);
        osc.stop(now + 0.17);
      } else if (kind === "wink") {
        osc.type = "triangle";
        osc.frequency.setValueAtTime(620, now);
        osc.frequency.exponentialRampToValueAtTime(920, now + 0.07);
        gain.gain.setValueAtTime(0.07, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
        osc.start(now);
        osc.stop(now + 0.12);
      } else if (kind === "boop" || kind === "stretch") {
        osc.type = "triangle";
        osc.frequency.setValueAtTime(320, now);
        osc.frequency.exponentialRampToValueAtTime(620, now + 0.09);
        gain.gain.setValueAtTime(0.1, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        osc.start(now);
        osc.stop(now + 0.15);
      } else if (kind === "grumpy") {
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(195, now);
        osc.frequency.exponentialRampToValueAtTime(125, now + 0.14);
        gain.gain.setValueAtTime(0.055, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        osc.start(now);
        osc.stop(now + 0.17);
      } else if (kind === "dizzy") {
        osc.type = "sine";
        osc.frequency.setValueAtTime(420, now);
        osc.frequency.linearRampToValueAtTime(590, now + 0.07);
        osc.frequency.linearRampToValueAtTime(360, now + 0.15);
        osc.frequency.linearRampToValueAtTime(510, now + 0.22);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
        osc.start(now);
        osc.stop(now + 0.26);
      } else if (kind === "break") {
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(290, now);
        osc.frequency.exponentialRampToValueAtTime(52, now + 0.44);
        gain.gain.setValueAtTime(0.15, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
        osc.start(now);
        osc.stop(now + 0.49);
      } else if (kind === "return") {
        osc.type = "sine";
        osc.frequency.setValueAtTime(440, now);
        osc.frequency.exponentialRampToValueAtTime(760, now + 0.16);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
        osc.start(now);
        osc.stop(now + 0.21);
      }
    } catch (_) {}
  }

  // Stage Particle Canvas
  const particles = [];
  const ripples = [];
  const embers = [];
  let stageW = 480;
  let stageH = 580;

  function resizeCanvas() {
    const rect = fxCanvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (rect.width > 0 && rect.height > 0) {
      stageW = rect.width;
      stageH = rect.height;
      fxCanvas.width = Math.round(rect.width * dpr);
      fxCanvas.height = Math.round(rect.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  }
  resizeCanvas();
  window.addEventListener("resize", resizeCanvas);

  for (let i = 0; i < 16; i++) {
    embers.push({
      x: 0.28 + Math.random() * 0.44,
      y: 0.25 + Math.random() * 0.55,
      vy: 0.04 + Math.random() * 0.05,
      r: 1.2 + Math.random() * 2.2,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.18 + Math.random() * 0.35,
    });
  }

  function spawnRipple(clientX, clientY, color = "#A9F2D0") {
    const rect = fxCanvas.getBoundingClientRect();
    if (!rect.width) return;
    const x = clientX ? clientX - rect.left : rect.width * 0.5;
    const y = clientY ? clientY - rect.top : rect.height * 0.42;
    ripples.push({ x, y, r: 8, maxR: 58, alpha: 0.85, color });
  }

  function spawnParticles(kind, normX = 0.5, normY = 0.4) {
    const w = stageW || 440;
    const h = stageH || 540;
    const cx = w * normX;
    const cy = h * normY;

    if (kind === "break") {
      const palette = ["#E8302A", "#FF483F", "#A9F2D0", "#F6F2EB", "#FFB36B"];
      for (let i = 0; i < 130; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 2.8 + Math.random() * 9.5;
        particles.push({
          x: cx, y: cy,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 3.0,
          size: 4 + Math.random() * 7,
          color: palette[i % palette.length],
          alpha: 1, life: 0, maxLife: 48 + Math.random() * 34,
          rot: Math.random() * Math.PI, vrot: (Math.random() - 0.5) * 0.24,
          shape: i % 3 === 0 ? "circle" : "petal", gravity: 0.16,
        });
      }
      return;
    }

    const count = kind === "steam" || kind === "dizzy" ? 11 : 10;
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const spd = 1.4 + Math.random() * 3.0;
      const color =
        kind === "sparkle" || kind === "happy" ? (i % 2 === 0 ? "#A9F2D0" : "#FFE17D")
        : kind === "sweat" ? "#9FE7FF"
        : kind === "dizzy" ? "#FFE17D"
        : "#FF847A";
      particles.push({
        x: cx + (Math.random() - 0.5) * 44,
        y: cy + (Math.random() - 0.5) * 28,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - (kind === "steam" ? 1.8 : 1.2),
        size: kind === "steam" ? 7 + Math.random() * 7 : 4.5 + Math.random() * 4,
        color, alpha: 0.96, life: 0, maxLife: 32 + Math.random() * 18,
        rot: Math.random() * Math.PI, vrot: (Math.random() - 0.5) * 0.16,
        shape:
          kind === "happy" && i % 3 === 0 ? "heart"
          : kind === "steam" ? "smoke"
          : kind === "sweat" ? "drop"
          : "star",
        gravity: kind === "steam" ? -0.03 : 0.05,
      });
    }
  }

  function drawStar(x, y, r, rot) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      ctx.lineTo(Math.cos(a + Math.PI / 4) * (r * 0.34), Math.sin(a + Math.PI / 4) * (r * 0.34));
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawHeart(x, y, r) {
    ctx.save();
    ctx.translate(x, y);
    ctx.beginPath();
    ctx.moveTo(0, r * 0.35);
    ctx.bezierCurveTo(-r, -r * 0.4, -r * 0.5, -r * 1.15, 0, -r * 0.45);
    ctx.bezierCurveTo(r * 0.5, -r * 1.15, r, -r * 0.4, 0, r * 0.35);
    ctx.fill();
    ctx.restore();
  }

  let lastTime = performance.now();
  let isGrabbing = false;

  function renderWebGLMesh(t, dt) {
    const gl = meshMesh.gl;
    if (!gl || !meshMesh.ready || state.isBroken) return;

    // Smooth crossfade
    meshMesh.mix = Math.min(1.0, meshMesh.mix + dt * 7.5);

    // Step all 3 elastic deformation springs (underdamped harmonic jiggle on release!)
    const origins = [];
    const pulls = [];
    const bulges = [];
    const radii = [];

    for (let i = 0; i < MAX_SLOTS; i++) {
      const slot = grabSlots[i];
      if (slot.active) {
        // Snappy responsive follow while held + steady swell ("pakad ke bada")
        slot.targetBulge = Math.min(0.95, slot.targetBulge + dt * 0.42);
        [slot.px, slot.vx] = stepSpring(slot.px, slot.vx, slot.targetPx, 360, 24, dt);
        [slot.py, slot.vy] = stepSpring(slot.py, slot.vy, slot.targetPy, 360, 24, dt);
        [slot.bulge, slot.vBulge] = stepSpring(slot.bulge, slot.vBulge, slot.targetBulge, 240, 18, dt);
      } else {
        // Released! Underdamped elastic jiggle back to zero ("chor diya to smooth se wapas")
        [slot.px, slot.vx] = stepSpring(slot.px, slot.vx, 0, 210, 7.6, dt);
        [slot.py, slot.vy] = stepSpring(slot.py, slot.vy, 0, 210, 7.6, dt);
        [slot.bulge, slot.vBulge] = stepSpring(slot.bulge, slot.vBulge, 0, 195, 7.2, dt);
      }
      origins.push(slot.u, slot.v);
      pulls.push(slot.px, slot.py);
      bulges.push(slot.bulge);
      radii.push(slot.radius);
    }

    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);

    const texPrev = meshMesh.textures[meshMesh.prevExpr] || meshMesh.textures.idle;
    const texNext = meshMesh.textures[meshMesh.currExpr] || texPrev;
    if (!texPrev || !texNext) return;

    const u = meshMesh.uniforms;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texPrev);
    gl.uniform1i(u.uTexPrev, 0);

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, texNext);
    gl.uniform1i(u.uTexNext, 1);

    gl.uniform1f(u.uTime, t);
    gl.uniform1f(u.uHeat, state.patience / 100);
    gl.uniform1f(u.uBleedScale, BLEED_SCALE);
    gl.uniform1f(u.uMix, meshMesh.mix);
    gl.uniform2fv(u.uGrabOrigin, new Float32Array(origins));
    gl.uniform2fv(u.uPull, new Float32Array(pulls));
    gl.uniform1fv(u.uBulge, new Float32Array(bulges));
    gl.uniform1fv(u.uRadius, new Float32Array(radii));

    gl.drawElements(gl.TRIANGLES, meshMesh.indexCount, gl.UNSIGNED_SHORT, 0);
  }

  function tick(now) {
    const dt = Math.min((now - lastTime) / 1000, 0.033);
    lastTime = now;
    const t = now * 0.001;

    // Gradual Patience cool-down when user pauses/stops bothering Kairo
    if (!state.isBroken && !isGrabbing && state.patience > 0 && (now - state.lastInteractAt) > 1800) {
      state.patience = Math.max(0, state.patience - dt * 4.5);
      const rounded = Math.round(state.patience);
      root.style.setProperty("--patience", (state.patience / 100).toFixed(3));
      if (rounded !== state.lastRenderedPct) {
        state.lastRenderedPct = rounded;
        updateUI();
      }
    }

    const heatSpeed = 1 + (state.patience / 100) * 0.85;
    const swayRot = state.isBroken ? 0 : Math.sin(t * 1.25) * 0.55;
    const dizzyWobble = state.expr === "dizzy" && !isGrabbing ? Math.sin(t * 14) * 3.2 : 0;

    // Step whole-rig subtle parallax & spring
    const posK = isGrabbing ? 240 : 185;
    const posD = isGrabbing ? 20 : 13;
    [spring.x, spring.vx] = stepSpring(spring.x, spring.vx, spring.targetX, posK, posD, dt);
    [spring.y, spring.vy] = stepSpring(spring.y, spring.vy, spring.targetY, posK, posD, dt);
    [spring.rot, spring.vRot] = stepSpring(spring.rot, spring.vRot, spring.targetRot, 180, 12.5, dt);
    [spring.sx, spring.vsx] = stepSpring(spring.sx, spring.vsx, spring.targetSx, 240, 13.5, dt);
    [spring.sy, spring.vsy] = stepSpring(spring.sy, spring.vsy, spring.targetSy, 240, 13.5, dt);
    [spring.tiltX, spring.vTiltX] = stepSpring(spring.tiltX, spring.vTiltX, spring.targetTiltX, 130, 15, dt);
    [spring.tiltY, spring.vTiltY] = stepSpring(spring.tiltY, spring.vTiltY, spring.targetTiltY, 130, 15, dt);
    [spring.sunScale, spring.vSunScale] = stepSpring(spring.sunScale, spring.vSunScale, spring.targetSunScale, 190, 14, dt);
    spring.titleX += (spring.targetTitleX - spring.titleX) * Math.min(1, dt * 8);
    spring.titleY += (spring.targetTitleY - spring.titleY) * Math.min(1, dt * 8);

    if (!state.isBroken) {
      kairoRig.style.transform =
        `perspective(920px) ` +
        `translate3d(${spring.x.toFixed(2)}px, ${spring.y.toFixed(2)}px, 0) ` +
        `rotateX(${spring.tiltX.toFixed(2)}deg) rotateY(${spring.tiltY.toFixed(2)}deg) ` +
        `rotateZ(${(spring.rot + swayRot + dizzyWobble).toFixed(2)}deg)`;
      kairoSprites.style.transform =
        `scale3d(${spring.sx.toFixed(4)}, ${spring.sy.toFixed(4)}, 1)`;
    } else {
      kairoRig.style.transform = `scale3d(0.45, 0.45, 1) rotateZ(-8deg)`;
    }

    renderWebGLMesh(t, dt);

    const sunPulse = 1 + Math.sin(t * 2.0 * heatSpeed) * 0.015;
    crimsonSun.style.transform =
      `translate3d(calc(-50% + ${(spring.x * 0.16).toFixed(2)}px), ${(spring.y * 0.16).toFixed(2)}px, 0) scale(${(spring.sunScale * sunPulse).toFixed(4)})`;

    if (displayTitle) {
      if (window.innerWidth > 960) {
        displayTitle.style.transform = `translate3d(calc(-50% + ${spring.titleX.toFixed(2)}px), ${spring.titleY.toFixed(2)}px, 0)`;
      } else {
        displayTitle.style.transform = "";
      }
    }

    // Draw Buttermax-style Fluid Liquid Ink Canvas
    fluidCtx.clearRect(0, 0, vpW, vpH);
    for (let i = fluidBlobs.length - 1; i >= 0; i--) {
      const b = fluidBlobs[i];
      b.life += dt * 60;
      const p = b.life / b.maxLife;
      if (p >= 1) { fluidBlobs.splice(i, 1); continue; }
      b.angle += b.swirl * (dt * 60);
      b.x += b.vx * (dt * 60);
      b.y += b.vy * (dt * 60);
      b.vx *= Math.pow(0.92, dt * 60);
      b.vy *= Math.pow(0.92, dt * 60);
      const fade = Math.sin((1 - p) * Math.PI * 0.5);
      const rad = Math.max(1, b.r * (1 - p * 0.45));

      fluidCtx.save();
      fluidCtx.translate(b.x, b.y);
      fluidCtx.rotate(b.angle);
      fluidCtx.scale(b.stretch, 1 / Math.sqrt(b.stretch));
      const grad = fluidCtx.createRadialGradient(-rad * 0.25, -rad * 0.25, rad * 0.08, 0, 0, rad);
      if (b.variant === 0) {
        grad.addColorStop(0, `rgba(128, 218, 196, ${(0.56 * fade).toFixed(3)})`);
        grad.addColorStop(0.5, `rgba(214, 170, 96, ${(0.44 * fade).toFixed(3)})`);
        grad.addColorStop(1, "rgba(214, 170, 96, 0)");
      } else if (b.variant === 1) {
        grad.addColorStop(0, `rgba(255, 236, 200, ${(0.55 * fade).toFixed(3)})`);
        grad.addColorStop(0.48, `rgba(236, 196, 128, ${(0.45 * fade).toFixed(3)})`);
        grad.addColorStop(1, "rgba(236, 196, 128, 0)");
      } else {
        grad.addColorStop(0, `rgba(255, 248, 236, ${(0.62 * fade).toFixed(3)})`);
        grad.addColorStop(0.45, `rgba(128, 218, 196, ${(0.58 * fade).toFixed(3)})`);
        grad.addColorStop(0.82, `rgba(214, 170, 96, ${(0.34 * fade).toFixed(3)})`);
        grad.addColorStop(1, "rgba(17, 15, 14, 0)");
      }
      fluidCtx.fillStyle = grad;
      fluidCtx.beginPath();
      fluidCtx.arc(0, 0, rad, 0, Math.PI * 2);
      fluidCtx.fill();
      fluidCtx.restore();
    }

    for (let i = fluidRibbons.length - 1; i >= 0; i--) {
      const r = fluidRibbons[i];
      r.life += dt * 60;
      r.x += r.vx * (dt * 60);
      r.y += r.vy * (dt * 60);
      r.vx *= Math.pow(0.9, dt * 60);
      r.vy *= Math.pow(0.9, dt * 60);
      if (r.life >= r.maxLife) fluidRibbons.splice(i, 1);
    }
    if (fluidRibbons.length > 2) {
      for (let i = 1; i < fluidRibbons.length; i++) {
        const a = fluidRibbons[i - 1];
        const b = fluidRibbons[i];
        const c = fluidRibbons[Math.min(i + 1, fluidRibbons.length - 1)];
        if (Math.hypot(b.x - a.x, b.y - a.y) > 145) continue;
        const mx1 = (a.x + b.x) * 0.5;
        const my1 = (a.y + b.y) * 0.5;
        const mx2 = (b.x + c.x) * 0.5;
        const my2 = (b.y + c.y) * 0.5;
        const p = 1 - b.life / b.maxLife;
        fluidCtx.save();
        fluidCtx.lineCap = "round";
        fluidCtx.lineJoin = "round";
        fluidCtx.shadowColor = "rgba(236, 196, 128, 0.55)";
        fluidCtx.shadowBlur = 16 * p;
        fluidCtx.strokeStyle = `rgba(236, 196, 128, ${(0.34 * p).toFixed(3)})`;
        fluidCtx.lineWidth = Math.max(1.5, b.width * p * 0.72);
        fluidCtx.beginPath(); fluidCtx.moveTo(mx1, my1); fluidCtx.quadraticCurveTo(b.x, b.y, mx2, my2); fluidCtx.stroke();

        fluidCtx.shadowColor = "rgba(128, 218, 196, 0.75)";
        fluidCtx.shadowBlur = 8 * p;
        fluidCtx.strokeStyle = `rgba(128, 218, 196, ${(0.5 * p).toFixed(3)})`;
        fluidCtx.lineWidth = Math.max(1.2, b.width * p * 0.28);
        fluidCtx.beginPath(); fluidCtx.moveTo(mx1, my1); fluidCtx.quadraticCurveTo(b.x, b.y, mx2, my2); fluidCtx.stroke();
        fluidCtx.restore();
      }
    }

    for (let i = fluidSparkles.length - 1; i >= 0; i--) {
      const sp = fluidSparkles[i];
      sp.life += dt * 60;
      const p = sp.life / sp.maxLife;
      if (p >= 1) { fluidSparkles.splice(i, 1); continue; }
      sp.x += sp.vx * (dt * 60);
      sp.y += sp.vy * (dt * 60);
      sp.rot += sp.vrot * (dt * 60);
      sp.vx *= Math.pow(0.94, dt * 60);
      sp.vy *= Math.pow(0.94, dt * 60);
      const sz = sp.size * Math.sin((1 - p) * Math.PI * 0.5);
      fluidCtx.save();
      fluidCtx.globalAlpha = 1 - p * p;
      fluidCtx.fillStyle = sp.color;
      fluidCtx.shadowColor = sp.color;
      fluidCtx.shadowBlur = 7;
      fluidCtx.translate(sp.x, sp.y);
      fluidCtx.rotate(sp.rot);
      if (sp.kind === "petal") {
        fluidCtx.beginPath();
        fluidCtx.ellipse(0, 0, sz * 0.9, sz * 0.4, 0, 0, Math.PI * 2);
        fluidCtx.fill();
      } else {
        fluidCtx.beginPath();
        for (let k = 0; k < 4; k++) {
          const a = (k * Math.PI) / 2;
          fluidCtx.lineTo(Math.cos(a) * sz, Math.sin(a) * sz);
          fluidCtx.lineTo(Math.cos(a + Math.PI / 4) * (sz * 0.28), Math.sin(a + Math.PI / 4) * (sz * 0.28));
        }
        fluidCtx.closePath();
        fluidCtx.fill();
      }
      fluidCtx.restore();
    }

    for (let i = fluidRipples.length - 1; i >= 0; i--) {
      const rp = fluidRipples[i];
      rp.r += (rp.maxR - rp.r) * Math.min(1, dt * 9.5);
      rp.alpha -= dt * 2.1;
      if (rp.alpha <= 0.02) { fluidRipples.splice(i, 1); continue; }
      fluidCtx.save();
      fluidCtx.globalAlpha = rp.alpha;
      fluidCtx.strokeStyle = rp.color;
      fluidCtx.lineWidth = rp.lw;
      fluidCtx.beginPath();
      fluidCtx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
      fluidCtx.stroke();
      fluidCtx.restore();
    }

    if (cursorTrail.visible && magneticCursor) {
      cursorTrail.smoothX += (cursorTrail.x - cursorTrail.smoothX) * Math.min(1, dt * 20);
      cursorTrail.smoothY += (cursorTrail.y - cursorTrail.smoothY) * Math.min(1, dt * 20);
      magneticCursor.style.transform = `translate3d(${cursorTrail.smoothX.toFixed(1)}px, ${cursorTrail.smoothY.toFixed(1)}px, 0) translate(-50%, -50%)`;
    }

    // Draw FX Canvas (embers + ripples + burst particles)
    ctx.clearRect(0, 0, stageW, stageH);
    for (let i = 0; i < embers.length; i++) {
      const e = embers[i];
      e.y -= e.vy * dt;
      if (e.y < 0.14) { e.y = 0.78; e.x = 0.25 + Math.random() * 0.5; }
      const ex = e.x * stageW + Math.sin(t * 1.4 + e.phase) * 10;
      const ey = e.y * stageH;
      const pulse = 0.5 + 0.5 * Math.sin(t * 2.4 + e.phase);
      ctx.save();
      ctx.globalAlpha = e.alpha * pulse * (0.65 + (state.patience / 100) * 0.5);
      ctx.fillStyle = state.patience > 60 ? "#FFB36B" : "#A9F2D0";
      ctx.beginPath();
      ctx.arc(ex, ey, e.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    for (let i = ripples.length - 1; i >= 0; i--) {
      const rp = ripples[i];
      rp.r += (rp.maxR - rp.r) * Math.min(1, dt * 11);
      rp.alpha -= dt * 2.6;
      if (rp.alpha <= 0.02) { ripples.splice(i, 1); continue; }
      ctx.save();
      ctx.globalAlpha = rp.alpha;
      ctx.strokeStyle = rp.color;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life += dt * 60;
      p.x += p.vx * (dt * 60);
      p.y += p.vy * (dt * 60);
      p.vy += p.gravity * (dt * 60);
      p.rot += p.vrot * (dt * 60);
      const tNorm = p.life / p.maxLife;
      const alpha = Math.max(0, 1 - tNorm) * p.alpha;
      if (tNorm >= 1) { particles.splice(i, 1); continue; }
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      if (p.shape === "star") drawStar(p.x, p.y, p.size, p.rot);
      else if (p.shape === "heart") drawHeart(p.x, p.y, p.size * 1.15);
      else if (p.shape === "smoke") { ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (0.8 + tNorm * 0.7), 0, Math.PI * 2); ctx.fill(); }
      else if (p.shape === "drop") { ctx.beginPath(); ctx.ellipse(p.x, p.y, p.size * 0.55, p.size * 0.9, 0.2, 0, Math.PI * 2); ctx.fill(); }
      else if (p.shape === "petal") { ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillRect(-p.size * 0.5, -p.size * 0.3, p.size, p.size * 0.6); }
      else { ctx.beginPath(); ctx.arc(p.x, p.y, p.size * 0.5, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
    }

    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);

  // =========================================================================
  // 4. Expression, Mood & State Updates
  // =========================================================================
  function setExpression(expr) {
    if (expr !== meshMesh.currExpr) {
      meshMesh.prevExpr = meshMesh.currExpr;
      meshMesh.currExpr = expr;
      meshMesh.mix = 0.0;
    }
    state.expr = expr;
    spriteEls.forEach((el) => {
      el.classList.toggle("is-active", el.dataset.expr === expr);
    });
    if (poseLabel) poseLabel.textContent = EXPR_LABELS[expr] || "Idle Smile";

    const showBlush = expr === "surprised" || expr === "grumpy" || expr === "happy" || expr === "dizzy" || state.patience >= 50;
    cheekGlow.classList.toggle("is-on", !state.isBroken && showBlush);
    angerMark.classList.toggle("is-on", !state.isBroken && (expr === "grumpy" || state.patience >= 75));
    dizzyOrbit.classList.toggle("is-on", !state.isBroken && expr === "dizzy");
  }

  function setSpeech(text) {
    speechText.textContent = text;
    speechBubble.classList.remove("pop");
    void speechBubble.offsetWidth;
    speechBubble.classList.add("pop");
  }

  function bumpStat(el) {
    el.classList.remove("bump");
    void el.offsetWidth;
    el.classList.add("bump");
    setTimeout(() => el.classList.remove("bump"), 170);
  }

  function computeMoodLabel() {
    if (state.isBroken) return "Ramen Break";
    if (state.expr === "grumpy" && state.patience >= 75) return "Fuming";
    if (state.expr === "happy" && state.patience >= 40) return "Cheered Up";
    return MOOD_BY_EXPR[state.expr] || "Chill";
  }

  function updateUI() {
    root.style.setProperty("--patience", (state.patience / 100).toFixed(3));
    patiencePct.textContent = `${Math.round(state.patience)}%`;

    const filledCount = Math.round(state.patience / 10);
    segEls.forEach((seg, idx) => {
      seg.classList.remove("is-filled", "is-warm", "is-hot");
      if (idx < filledCount) {
        if (state.patience >= 75) seg.classList.add("is-hot");
        else if (state.patience >= 40) seg.classList.add("is-warm");
        else seg.classList.add("is-filled");
      }
    });

    statPokes.textContent = String(state.pokes);
    statPats.textContent = String(state.pats);
    statBreaks.textContent = String(state.breaks);

    const mood = computeMoodLabel();
    if (statMood.textContent !== mood) {
      statMood.textContent = mood;
      bumpStat(statMood);
    }

    if (state.isBroken) statMood.style.color = "#FF483F";
    else if (state.patience >= 75) statMood.style.color = "#FF483F";
    else if (state.patience >= 40 || state.expr === "surprised" || state.expr === "dizzy") statMood.style.color = "#FFB36B";
    else statMood.style.color = "#A9F2D0";
  }

  function pickNextExpression(zone) {
    let pool;
    if (zone === "hair") {
      pool = state.patience >= 68 ? ["grumpy", "surprised", "happy"] : ["happy", "wink", "surprised"];
    } else if (zone === "eyes") {
      pool = ["wink", "surprised", "happy", "grumpy"];
    } else if (zone === "nose") {
      pool = ["surprised", "dizzy", "wink", "grumpy"];
    } else if (zone === "cheek") {
      pool = state.patience >= 55 ? ["grumpy", "surprised", "dizzy"] : ["surprised", "grumpy", "happy"];
    } else {
      pool = ["wink", "happy", "surprised", "grumpy"];
    }

    for (const candidate of pool) {
      if (candidate !== state.expr) return candidate;
    }
    const fallbackOrder = ["happy", "wink", "surprised", "grumpy", "dizzy"];
    for (const f of fallbackOrder) {
      if (f !== state.expr) return f;
    }
    return "wink";
  }

  function triggerBreak() {
    state.isBroken = true;
    state.breaks += 1;
    grabSlots.forEach((s) => { s.active = false; s.targetPx = 0; s.targetPy = 0; s.targetBulge = 0; });
    setExpression("break");
    setSpeech("That's it—I'm grabbing spicy miso ramen. Back in five.");
    kairoRig.classList.add("is-hidden");
    speechBubble.style.opacity = "0";
    breakPanel.hidden = false;
    spring.vSunScale += 3.2;
    spawnParticles("break", 0.5, 0.48);
    playTone("break");
    updateUI();
  }

  function bringBack() {
    state.isBroken = false;
    state.patience = 0;
    spring.x = 0; spring.y = 0; spring.vx = 0; spring.vy = -240;
    spring.sx = 0.85; spring.sy = 1.15;
    spring.vSunScale += 1.6;
    breakPanel.hidden = true;
    kairoRig.classList.remove("is-hidden");
    speechBubble.style.opacity = "1";
    setExpression("happy");
    setSpeech("Okay, I'm back. Had extra chashu. Don't push your luck.");
    spawnParticles("happy", 0.5, 0.38);
    playTone("return");
    updateUI();

    clearTimeout(state.idleTimer);
    state.idleTimer = setTimeout(() => {
      if (!state.isBroken && !isGrabbing) {
        setExpression("idle");
        updateUI();
      }
    }, 3200);
  }

  function clientToMeshUV(clientX, clientY) {
    const rect = kairoSprites.getBoundingClientRect();
    if (!rect.width || !rect.height) return { u: 0.5, v: 0.55, w: 420, h: 420 };
    const u = Math.max(0.05, Math.min(0.95, (clientX - rect.left) / rect.width));
    const v = Math.max(0.05, Math.min(0.95, 1.0 - (clientY - rect.top) / rect.height));
    return { u, v, w: rect.width, h: rect.height };
  }

  function popMeshAt(clientX, clientY, zone) {
    const { u, v } = clientToMeshUV(clientX, clientY);
    const slot = grabSlots[nextReleaseSlot];
    nextReleaseSlot = nextReleaseSlot === 1 ? 2 : 1;
    slot.active = false;
    slot.u = u;
    slot.v = v;
    slot.radius = zone === "nose" ? 0.20 : 0.27;
    slot.bulge = 0.38;
    slot.vBulge = 2.6;
    slot.px = 0;
    slot.py = zone === "hair" ? -0.05 : 0.02;
    slot.vx = (Math.random() - 0.5) * 0.9;
    slot.vy = zone === "hair" ? -1.4 : 0.9;
  }

  function applyZoneImpulse(zone, clientX) {
    const rect = kairoRig.getBoundingClientRect();
    const relX = clientX && rect.width ? ((clientX - rect.left) / rect.width) * 2 - 1 : 0;

    if (zone === "hair") {
      spring.vy += 150; spring.vsx += 2.0; spring.vsy -= 2.2; spring.vRot += relX * 32;
    } else if (zone === "nose") {
      spring.vy -= 120; spring.vsx += 2.4; spring.vsy -= 2.0;
    } else if (zone === "cheek") {
      spring.vx -= relX * 220; spring.vRot -= relX * 52; spring.vsx -= 1.8; spring.vsy += 2.0;
    } else {
      spring.vy += 100; spring.vx -= relX * 150; spring.vRot += relX * 38;
    }
    spring.vSunScale += 0.9;
  }

  function reactToZone(zone, clientX, clientY) {
    if (state.isBroken) return;
    state.lastClickAt = performance.now();
    state.lastInteractAt = state.lastClickAt;

    state.pokes += 1;
    bumpStat(statPokes);
    if (zone === "hair") {
      state.pats += 1;
      bumpStat(statPats);
    }

    const delta = zone === "hair" ? 8 : zone === "cheek" ? 16 : 13;
    state.patience = Math.min(100, state.patience + delta);

    const nextExpr = pickNextExpression(zone);
    setExpression(nextExpr);

    const lines = LINES[zone] || LINES.collar;
    const idx = (state.lineIndex[zone] || 0) % lines.length;
    state.lineIndex[zone] = idx + 1;
    setSpeech(lines[idx]);

    popMeshAt(clientX, clientY, zone);
    applyZoneImpulse(zone, clientX);

    const rippleColor =
      nextExpr === "grumpy" ? "#FF483F"
      : nextExpr === "surprised" ? "#FFB36B"
      : nextExpr === "dizzy" ? "#FFE17D"
      : "#A9F2D0";
    spawnRipple(clientX, clientY, rippleColor);

    const pNormY = zone === "hair" ? 0.24 : zone === "collar" ? 0.56 : 0.36;
    const fxKind =
      nextExpr === "grumpy" ? "steam"
      : nextExpr === "surprised" ? "sweat"
      : nextExpr === "dizzy" ? "dizzy"
      : nextExpr === "happy" ? "happy"
      : "sparkle";
    spawnParticles(fxKind, 0.5, pNormY);

    playTone(
      nextExpr === "grumpy" ? "grumpy"
      : nextExpr === "surprised" ? "boop"
      : nextExpr === "dizzy" ? "dizzy"
      : nextExpr === "wink" ? "wink"
      : "pat"
    );

    updateUI();

    if (state.patience >= 100) {
      setTimeout(() => {
        if (!state.isBroken && state.patience >= 100) triggerBreak();
      }, 200);
      return;
    }

    clearTimeout(state.idleTimer);
    state.idleTimer = setTimeout(() => {
      if (!state.isBroken && !isGrabbing) {
        setExpression(state.patience >= 75 ? "grumpy" : "idle");
        updateUI();
      }
    }, 3600);
  }

  function triggerDizzyFromShake(clientX, clientY) {
    const now = performance.now();
    if (state.isBroken || now - state.lastShakeAt < 950) return;
    state.lastShakeAt = now;
    state.lastInteractAt = now;
    state.pokes += 1;
    bumpStat(statPokes);
    state.patience = Math.min(100, state.patience + 7);
    setExpression("dizzy");
    const idx = state.lineIndex.dizzy % LINES.dizzy.length;
    state.lineIndex.dizzy = idx + 1;
    setSpeech(LINES.dizzy[idx]);
    spawnParticles("dizzy", 0.5, 0.25);
    spawnRipple(clientX, clientY, "#FFE17D");
    playTone("dizzy");
    updateUI();

    if (state.patience >= 100) {
      setTimeout(() => {
        if (!state.isBroken && state.patience >= 100) triggerBreak();
      }, 220);
    }
  }

  // =========================================================================
  // 5. Global Fluid Ink + Real-Time Face Grab/Stretch/Bulge Listeners
  // =========================================================================
  window.addEventListener("pointermove", (e) => {
    cursorTrail.x = e.clientX;
    cursorTrail.y = e.clientY;
    addFluidStroke(e.clientX, e.clientY, false);

    if (e.pointerType === "mouse" && magneticCursor) {
      if (!cursorTrail.visible) {
        cursorTrail.visible = true;
        cursorTrail.smoothX = e.clientX;
        cursorTrail.smoothY = e.clientY;
        magneticCursor.classList.add("is-visible");
      }
      const hotTarget = e.target && e.target.closest && e.target.closest(".hit-zone, .bring-back-btn, .pill-btn");
      magneticCursor.classList.toggle("is-hot", Boolean(hotTarget));
    }
  }, { passive: true });

  window.addEventListener("pointerdown", (e) => {
    cursorTrail.x = e.clientX;
    cursorTrail.y = e.clientY;
    cursorTrail.lastX = e.clientX;
    cursorTrail.lastY = e.clientY;
    spawnFluidSplash(e.clientX, e.clientY);
    if (magneticCursor && e.pointerType === "mouse") {
      magneticCursor.classList.add("is-pressed");
    }
  }, { passive: true });

  window.addEventListener("pointerup", () => {
    if (magneticCursor) magneticCursor.classList.remove("is-pressed");
  }, { passive: true });

  window.addEventListener("touchstart", (e) => {
    const t = e.touches && e.touches[0];
    if (!t) return;
    cursorTrail.lastX = t.clientX;
    cursorTrail.lastY = t.clientY;
    spawnFluidSplash(t.clientX, t.clientY);
  }, { passive: true });

  window.addEventListener("touchmove", (e) => {
    const t = e.touches && e.touches[0];
    if (!t) return;
    addFluidStroke(t.clientX, t.clientY, false);
  }, { passive: true });

  window.addEventListener("touchend", () => {
    cursorTrail.lastX = null;
    cursorTrail.lastY = null;
  }, { passive: true });

  document.addEventListener("mouseleave", () => {
    cursorTrail.lastX = null;
    cursorTrail.lastY = null;
    cursorTrail.visible = false;
    if (magneticCursor) magneticCursor.classList.remove("is-visible");
  });

  // Grab & Stretch directly on Kairo
  let pointerState = null;

  function resolveZoneFromTarget(target) {
    const hz = target && target.closest ? target.closest(".hit-zone") : null;
    return hz ? hz.dataset.zone : "collar";
  }

  kairoRig.addEventListener("pointerdown", (e) => {
    if (state.isBroken) return;
    if (e.button !== undefined && e.button !== 0 && e.pointerType === "mouse") return;

    const zone = resolveZoneFromTarget(e.target);
    const { u, v, w, h } = clientToMeshUV(e.clientX, e.clientY);

    // Latch active WebGL vertex grab slot 0 right at the finger/cursor coordinate!
    state.lastInteractAt = performance.now();
    const slot = grabSlots[0];
    slot.active = true;
    slot.u = u;
    slot.v = v;
    slot.radius = zone === "nose" ? 0.20 : zone === "cheek" ? 0.23 : 0.25;
    slot.targetPx = 0;
    slot.targetPy = 0;
    slot.targetBulge = 0.26; // Instant tactile swell on grab ("pakad ke bada")

    pointerState = {
      id: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastY: e.clientY,
      lastDx: 0,
      reversals: 0,
      travel: 0,
      w,
      h,
      zone,
      dragged: false,
      stretchNotified: false,
      startAt: performance.now(),
    };
    isGrabbing = true;
    kairoRig.classList.add("is-dragging");
  });

  window.addEventListener("pointermove", (e) => {
    if (pointerState && e.pointerId === pointerState.id && !state.isBroken) {
      const dxTotal = e.clientX - pointerState.startX;
      const dyTotal = e.clientY - pointerState.startY;
      const dist = Math.hypot(dxTotal, dyTotal);

      if (dist > 7) pointerState.dragged = true;

      if (pointerState.dragged) {
        // Convert pixel drag into bleed-safe WebGL clip displacement with juicy rubber-band curve
        const normDx = (dxTotal / (pointerState.w * 1.38095)) * 2.0;
        const normDy = -(dyTotal / (pointerState.h * 1.38095)) * 2.0;
        const maxPull = 0.56;
        const slot = grabSlots[0];
        slot.targetPx = Math.tanh(normDx * 1.35) * maxPull;
        slot.targetPy = Math.tanh(normDy * 1.35) * maxPull;
        slot.targetBulge = Math.min(0.95, 0.34 + Math.min(0.61, dist / 135));

        // Gentle secondary whole-rig lean
        spring.targetX = Math.tanh(dxTotal / 240) * 14;
        spring.targetY = Math.tanh(dyTotal / 180) * 18;
        spring.targetRot = Math.tanh(dxTotal / 160) * 7.5;

        if (!pointerState.stretchNotified && dist > 18) {
          pointerState.stretchNotified = true;
          const stretchExpr = pointerState.zone === "hair" ? "happy" : dist > 55 ? "grumpy" : "surprised";
          setExpression(stretchExpr);
          const idx = state.lineIndex.stretch % LINES.stretch.length;
          state.lineIndex.stretch = idx + 1;
          setSpeech(LINES.stretch[idx]);
          playTone("stretch");
          state.patience = Math.min(100, state.patience + 3);
          state.pokes += 1;
          bumpStat(statPokes);
          updateUI();
        } else if (dist > 72 && state.expr !== "grumpy" && state.expr !== "dizzy") {
          setExpression("grumpy");
          updateUI();
        }

        const stepDx = e.clientX - pointerState.lastX;
        const stepDy = e.clientY - pointerState.lastY;
        pointerState.travel += Math.hypot(stepDx, stepDy);
        if (Math.abs(stepDx) > 4 && pointerState.lastDx !== 0 && Math.sign(stepDx) !== Math.sign(pointerState.lastDx)) {
          pointerState.reversals += 1;
        }
        if (Math.abs(stepDx) > 4) pointerState.lastDx = stepDx;
        pointerState.lastX = e.clientX;
        pointerState.lastY = e.clientY;

        if (pointerState.reversals >= 3 && pointerState.travel > 130) {
          pointerState.reversals = 0;
          pointerState.travel = 0;
          triggerDizzyFromShake(e.clientX, e.clientY);
        }
      }
      return;
    }

    // Desktop cursor 3D parallax tilt
    if (e.pointerType === "mouse" && !state.isBroken) {
      const nx = (e.clientX / window.innerWidth) * 2 - 1;
      const ny = (e.clientY / window.innerHeight) * 2 - 1;
      spring.targetTiltY = nx * 6.5;
      spring.targetTiltX = -ny * 4.5;
      spring.targetX = nx * 8;
      spring.targetY = ny * 5;
      spring.targetTitleX = -nx * 14;
      spring.targetTitleY = -ny * 7;
    }
  });

  function finishPointer(e) {
    if (!pointerState || e.pointerId !== pointerState.id) return;
    const ps = pointerState;
    pointerState = null;
    isGrabbing = false;
    kairoRig.classList.remove("is-dragging");

    // Hand off the active grab slot into underdamped spring rebound!
    const slot = grabSlots[0];
    const rebound = grabSlots[nextReleaseSlot];
    nextReleaseSlot = nextReleaseSlot === 1 ? 2 : 1;
    rebound.active = false;
    rebound.u = slot.u;
    rebound.v = slot.v;
    rebound.radius = slot.radius;
    rebound.px = slot.px;
    rebound.py = slot.py;
    rebound.vx = slot.vx;
    rebound.vy = slot.vy;
    rebound.bulge = slot.bulge;
    rebound.vBulge = slot.vBulge;

    slot.active = false;
    slot.px = 0; slot.py = 0; slot.vx = 0; slot.vy = 0;
    slot.bulge = 0; slot.vBulge = 0;
    slot.targetPx = 0; slot.targetPy = 0; slot.targetBulge = 0;

    spring.targetX = 0;
    spring.targetY = 0;
    spring.targetRot = 0;
    spring.targetSx = 1;
    spring.targetSy = 1;

    if (!ps.dragged) {
      reactToZone(ps.zone, e.clientX, e.clientY);
    } else {
      spring.vSunScale += 1.2;
      if (state.patience >= 100 && !state.isBroken) {
        setTimeout(() => {
          if (!state.isBroken && state.patience >= 100) triggerBreak();
        }, 200);
        return;
      }
      clearTimeout(state.idleTimer);
      state.idleTimer = setTimeout(() => {
        if (!state.isBroken && !isGrabbing) {
          setExpression(state.patience >= 75 ? "grumpy" : "idle");
          updateUI();
        }
      }, 3400);
    }
  }

  window.addEventListener("pointerup", finishPointer);
  window.addEventListener("pointercancel", finishPointer);

  // Keyboard accessibility for hit-zone buttons
  document.querySelectorAll(".hit-zone").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      if (e.detail === 0) {
        const rect = btn.getBoundingClientRect();
        reactToZone(btn.dataset.zone, rect.left + rect.width * 0.5, rect.top + rect.height * 0.5);
      }
    });
  });

  // Gentle desktop hover sparkle when idle (never blocks click expression cycling)
  let lastHoverAt = 0;
  document.querySelectorAll(".hit-zone").forEach((btn) => {
    btn.addEventListener("pointerenter", (e) => {
      if (e.pointerType !== "mouse" || state.isBroken || isGrabbing) return;
      const now = performance.now();
      if (now - lastHoverAt < 650 || now - state.lastClickAt < 1100) return;
      lastHoverAt = now;
      const zone = btn.dataset.zone;
      if (state.expr === "idle") {
        const peek = zone === "hair" ? "happy" : zone === "eyes" ? "wink" : zone === "nose" ? "surprised" : "grumpy";
        setExpression(peek);
        setSpeech(LINES[zone][0]);
        updateUI();
      }
      spawnParticles(zone === "cheek" ? "steam" : "sparkle", 0.5, 0.34);
    });
  });

  // Bring Back button (only button in main experience)
  bringBackBtn.addEventListener("click", bringBack);

  // Discreet SFX Toggle
  sfxToggle.addEventListener("click", () => {
    state.sfx = !state.sfx;
    sfxToggle.textContent = state.sfx ? "SFX: On" : "SFX: Off";
    sfxToggle.setAttribute("aria-pressed", String(state.sfx));
    if (state.sfx) playTone("pat");
  });

  updateUI();
})();
