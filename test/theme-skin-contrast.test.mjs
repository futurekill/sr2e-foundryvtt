// WCAG AA (4.5:1) for every text/background pair the full skins set (css/sr2e-skins.css), including every die
// state renderDie emits (actor.mjs): .failure, .success, .success.exploded (.failure.exploded and .rerolled keep the
// base die colours; .rerolled only adds an outline). Gradient backgrounds are checked at every colour stop.
import { readFileSync } from "node:fs";
import { describe, it, expect } from "vitest";

const css = readFileSync(new URL("../css/sr2e-skins.css", import.meta.url), "utf8");
const block = (sel) => {
  const i = css.indexOf(sel + " {");
  if (i < 0) throw new Error(`no block ${sel}`);
  const body = css.slice(i, css.indexOf("\n}", i));
  return Object.fromEntries([...body.matchAll(/(--sk-[\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
};
const base = block("body.sr2e-skin:not(.sr2e-companion)");
const THEMES = {
  neon: base,
  chrome: { ...base, ...block("body.sr2e-skin.sr2e-theme-chrome:not(.sr2e-companion)") },
  matrix: { ...base, ...block("body.sr2e-skin.sr2e-theme-matrix:not(.sr2e-companion)") },
  arcane: { ...base, ...block("body.sr2e-skin.sr2e-theme-arcane:not(.sr2e-companion)") },
  rigger: { ...base, ...block("body.sr2e-skin.sr2e-theme-rigger:not(.sr2e-companion)") },
};

const colours = (v) => [...v.matchAll(/#[0-9a-f]{6}\b|rgba?\([^)]+\)|transparent/gi)].map((m) => m[0]);
const rgba = (c) => {
  if (c === "transparent") return [0, 0, 0, 0];
  if (c.startsWith("#")) return [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)).concat(1);
  const n = c.match(/[\d.]+/g).map(Number);
  return [n[0], n[1], n[2], n[3] ?? 1];
};
const over = (top, under) => { const a = top[3]; return [0, 1, 2].map((i) => top[i] * a + under[i] * (1 - a)).concat(1); };
const lum = ([r, g, b]) => [r, g, b].map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; })
  .reduce((s, x, i) => s + x * [0.2126, 0.7152, 0.0722][i], 0);
const ratio = (a, b) => { const [h, l] = [lum(a), lum(b)].sort((x, y) => y - x); return (h + 0.05) / (l + 0.05); };

/** Worst ratio of `ink` on every stop of `bg`, each stop composited over `under` (an opaque colour string). */
function worst(v, ink, bg, under) {
  const page = rgba(colours(v[under] ?? under)[0]);
  const inks = colours(v[ink]); const stops = colours(v[bg] ?? bg);
  expect(inks.length, ink).toBeGreaterThan(0); expect(stops.length, bg).toBeGreaterThan(0);
  return Math.min(...inks.flatMap((i) => stops.map((s) => {
    const b = over(rgba(s), page);
    return ratio(over(rgba(i), b), b);
  })));
}

describe("theme skins meet WCAG AA", () => {
  for (const [name, v] of Object.entries(THEMES)) {
    const msg = ["--sk-msg-bg", "--sk-bg"]; // a message sits on the sidebar background
    const pairs = [
      ["text on panel", "--sk-text", "--sk-bg", "--sk-bg"],
      ["muted on panel", "--sk-muted", "--sk-bg", "--sk-bg"],
      ["text on message", "--sk-text", ...msg],
      ["muted on message", "--sk-muted", ...msg],
      ["sender on message", "--sk-who", ...msg],
      ["muted on whisper", "--sk-muted", "--sk-whisper-bg", "--sk-bg"],
      ["text on emote", "--sk-text", "--sk-panel", "--sk-bg"],
      ["card title", "--sk-card-head", v["--sk-card-head-bg"] ? "--sk-card-head-bg" : "--sk-msg-bg", "--sk-bg"],
      ["result", "--sk-result", ...msg],
      ["Karma button", "--sk-btn-ink", v["--sk-btn-bg"] === "transparent" ? "--sk-msg-bg" : "--sk-btn-bg", "--sk-bg"],
      ["Karma button hover", "--sk-btn-ink", "--sk-btn-hover", "--sk-bg"],
      ["active tab", "--sk-nav-on", "--sk-nav-on-bg", "--sk-nav"],
      ["die .failure", "--sk-die-ink", v["--sk-die-bg"] === "transparent" ? "--sk-msg-bg" : "--sk-die-bg", "--sk-bg"],
      ["die .success", "--sk-hit-ink", "--sk-hit-bg", "--sk-bg"],
      ["die .success.exploded", "--sk-boom-ink", "--sk-boom-bg", "--sk-bg"],
    ];
    for (const [label, ink, bg, under] of pairs) {
      it(`${name}: ${label}`, () => {
        expect(worst(v, ink, bg, under)).toBeGreaterThanOrEqual(4.5);
      });
    }
  }
});
