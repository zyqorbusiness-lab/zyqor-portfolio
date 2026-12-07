import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
const site = path.resolve(import.meta.dirname, "../site");
const rd = (p) => fs.readFileSync(path.join(site, p), "utf8");

test("both pages load the ink trail and the new loader markup", () => {
  assert.match(rd("index.html"), /<script src="ink\.js" defer><\/script>/);
  assert.match(rd("m/index.html"), /<script src="\.\.\/ink\.js" defer><\/script>/);
  for (const p of ["index.html", "m/index.html"]) {
    const h = rd(p);
    assert.match(h, /class="ld-big"/);
    assert.match(h, /class="ld-role"/);
    assert.doesNotMatch(h, /ld-bar/);
    assert.match(h, /<iframe[^>]*kairo\/embed\.html/);
  }
});

test("ink trail is pointer-transparent, honours reduced motion, supports touch", () => {
  const js = rd("ink.js");
  assert.match(js, /prefers-reduced-motion: reduce/);
  assert.match(js, /touchmove/);
  assert.match(rd("fx.css"), /\.ink-cv\{[^}]*pointer-events:none/);
});

test("ring cursor is switched off over the About portrait", () => {
  assert.match(rd("fx.js"), /cur-off.*\.portrait/s);
  assert.match(rd("fx.css"), /html\.cur-off \.cur,html\.cur-off \.cur-r\{opacity:0!important\}/);
});

test("live ZAYCOR scene in About, no stats/ticker/ring, 3D intro hook intact", () => {
  const e = rd("kairo/embed.html");
  assert.match(e, />ZAYCOR</);
  assert.doesNotMatch(e, /KAIRO|magnetic-cursor|marquee-footer/);
  assert.match(e, /id="patience-pct"/);
  assert.match(rd("kairo/embed.css"), /\.stats-column/);
  assert.match(rd("index.html"), /id="world"/);
});
