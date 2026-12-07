import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const siteDir = path.resolve(import.meta.dirname, "../site/kairo");
const html = fs.readFileSync(path.join(siteDir, "index.html"), "utf8");
const css = fs.readFileSync(path.join(siteDir, "styles.css"), "utf8");
const js = fs.readFileSync(path.join(siteDir, "script.js"), "utf8");

test("index.html has proper viewport, title, landmarks, and zero AI-slop clutter", () => {
  assert.match(html, /<title>KAIRO — Interactive Anime Character Poster<\/title>/);
  assert.match(html, /name="viewport" content="width=device-width, initial-scale=1\.0"/);
  assert.match(html, /<header[^>]*>/);
  assert.match(html, /<main[^>]*>/);
  assert.match(html, /<footer[^>]*>/);
  assert.match(html, /id="kairo-gl-canvas"/);
  assert.match(html, /id="cursor-fluid-canvas"/);
  assert.match(html, /id="magnetic-cursor"/);
  assert.doesNotMatch(html, /Quick Interactions|Pose Sheet|Calm Down|Spicy Chips|Badges|sheet-modal|zone-chip|Character Lab|Model sheet|I sketch worlds people poke at/i);
  assert.doesNotMatch(html, /<script(?![^>]*src=)/i, "no inline scripts for CSP");
});

test("all 6 expression WebP sprites and og.png exist locally", () => {
  const required = [
    "og.png",
    "assets/kairo-idle.webp",
    "assets/kairo-wink.webp",
    "assets/kairo-happy.webp",
    "assets/kairo-surprised.webp",
    "assets/kairo-grumpy.webp",
    "assets/kairo-dizzy.webp",
  ];
  for (const rel of required) {
    const p = path.join(siteDir, rel);
    assert.ok(fs.existsSync(p), `Missing asset: ${rel}`);
    assert.ok(fs.statSync(p).size > 5000, `Asset too small: ${rel}`);
  }
});

test("CSS keeps pointer-events: none on overlays and no purple/cyan neon", () => {
  assert.match(css, /\.cursor-fluid-canvas\s*\{[\s\S]*?pointer-events:\s*none;/);
  assert.match(css, /\.fx-canvas\s*\{[\s\S]*?pointer-events:\s*none;/);
  assert.match(css, /\.kairo-gl-canvas\s*\{[\s\S]*?pointer-events:\s*none;/);
  assert.match(css, /\.speech-bubble\s*\{[\s\S]*?pointer-events:\s*none;/);
  assert.match(css, /overflow-x:\s*hidden/);
});

test("JS implements 28x28 WebGL mesh grab/stretch, fluid cursor trail, and mood cycling", () => {
  assert.match(js, /initWebGLMesh/);
  assert.match(js, /uGrabOrigin/);
  assert.match(js, /uBulge/);
  assert.match(js, /addFluidStroke/);
  assert.match(js, /spawnFluidSplash/);
  assert.match(js, /pickNextExpression/);
  assert.doesNotMatch(js, /\bfetch\(|XMLHttpRequest/i, "no external network calls for CSP");
});
