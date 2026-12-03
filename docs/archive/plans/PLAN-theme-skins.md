# Plan: full theme skins (fonts, sidebar, chat cards)
_Draft 2, 2026-12-03 (revised after Codex r1, docs/PLAN-theme-skins-REVIEW-LOG.md). Samples approved by the user 2026-12-03 (https://claude.ai/artifact/5FRLoeojQmjPmbHfqSeSGp):
"I like all those samples … I don't want to lose what we currently have." Answer to "how do they sit next to the
current themes": a SECOND client setting, not more Theme entries._

## Goal
Each of the five palette themes (Default Neon Noir, Street Samurai, Decker, Mage, Rigger) gets an optional full skin:
its own fonts, Foundry's right sidebar and chat log, the SR2E chat cards (dice, Karma buttons) and the SR2E sheets'
type and tab marks, as in the approved samples. Today's look stays available and stays the default: `css/sr2e-main.css` is not edited at all (one narrow a11y
exception, step 6), so colours-only renders exactly as today.
Terminal is not changed (it is already a full skin).

## Approach
1. **Setting.** `game.settings.register("sr2e", "themeStyle", { scope: "client", config: true, type: String,
   choices: { colours: "Colours only (today's look)", skin: "Full skin (fonts, sidebar, chat cards)" },
   default: "colours", onChange: () => applyTheme(...) })`, registered right after `theme`. Each player picks.
2. **Pure class helper** `module/theme-classes.mjs`: `themeClasses(theme, style)` → the body classes to add.
   `colours` → today's list exactly (`sr2e-theme-<name>`, plus `sr2e-terminal-theme` for terminal, none for default).
   `skin` → the same plus `sr2e-skin` — except for terminal, which ignores the style. `applyTheme` removes
   `SR2E_THEME_CLASSES` + `sr2e-skin`, then adds `themeClasses(...)`. The theme `onChange` and the startup call read
   both settings. Unit-tested (Vitest). **Also fixes the legacy migration (r1 #9):** after moving `terminalTheme: true`
   to `theme: "terminal"`, set `terminalTheme` to false, so a client who later picks Default is not switched back.
3. **Fonts** in `assets/fonts/<family>/` with each family's `OFL.txt`, declared in the new stylesheet under
   SR2E-prefixed family names (`"SR2E Bruno Ace SC"`, `"SR2E Amiri"`, `"SR2E Signika"`, `"SR2E Signika Negative"`,
   `"SR2E Noto Sans Mono"`, `"SR2E Source Sans 3"`), `font-display: swap`, latin subset woff2 only (~300 KB total).
   Sources: Foundry's `public/fonts` (Bruno Ace SC, Amiri 400/700, Signika 400/600, Signika Negative 600 — all
   SIL OFL 1.1, licence files copied) and @fontsource (Noto Sans Mono 400/500, Source Sans 3 400/600 — OFL).
   **Files are shipped UNMODIFIED** (no subsetting or conversion by us; the @fontsource files are that project's own
   latin subsets, distributed under OFL). `assets/fonts/FONTS.md` records, per file: source path/package+version,
   SHA-256, copyright line, licence, Reserved Font Names (Signika reserves "Signika" — fine for unmodified files;
   the CSS family alias does not modify the font). (r1 #8)
   **Modesto Condensed is NOT OFL** (Fontspring EULA; Foundry may serve it, we may not copy it): Street Samurai names
   Foundry's own `"Modesto Condensed"` first and falls back to `"SR2E Signika Negative"` uppercase. Loaded only when
   a skin names them (browsers fetch a face on first use), so colours-only clients download nothing new.
4. **New stylesheet `css/sr2e-skins.css`**, listed in `system.json` `styles` after `sr2e-main.css`. Every rule is
   under `body.sr2e-skin:not(.sr2e-companion)` (r1 #6: the phone companion keeps its own look), so with the setting
   off it matches nothing. **Roots, not the body (r1 #3, #4):** Foundry design-variable overrides are set on the
   sidebar root (`#sidebar`) and the chat popout (`.chat-popout`, an app of its own in v13) only — never on `body` —
   so dialogs and other windows keep Foundry's look; sheet typography is set on the SR2E sheet roots
   (`.sr2e.sheet` / the system's sheet classes, confirmed from the live DOM). Selectors are taken from the LIVE v13
   DOM (inspected before writing), not copied from Terminal. **No blanket descendant rule (r1 #5):** Terminal's
   `.message-content * { color: inherit; background: transparent }` is NOT reused; the skin styles named Foundry text
   elements and named SR2E card elements only, so dice, Karma buttons and roll-mode cues keep their own styling.
   Two layers:
   - **(a) One shared skin layer** driven by skin variables: `--sr2e-skin-head`, `--sr2e-skin-body`,
     `--sr2e-skin-num`, `--sr2e-skin-label`, heading weight/case/tracking, and die/button/message colours
     (`--sr2e-skin-die-*`, `--sr2e-skin-msg-*`, `--sr2e-skin-btn-*`). It covers: Foundry v13 design variables
     (`--color-bg`, `--sidebar-background`, `--color-text-*` … the set Terminal overrides at source), `#sidebar` shell,
     the tab strip (`#sidebar nav.tabs` / `#sidebar-tabs`, active tab), every sidebar panel's background and text,
     `#chat-log` and `.chat-message` (header, sender, timestamp, whisper, roll-mode tint), the chat input, scrollbars,
     `::selection`, `:focus-visible`; the SR2E cards `.sr2e-roll-message`, `.sr2e-item-card`, `.sr2e-power-card`
     (header, info, `.sr2e-die` with `.success` / `.exploded`, result, `.sr2e-karma-btn`); and the SR2E sheets'
     fonts through the existing `--sr2e-font` / `--sr2e-font-header` variables plus tab marks and pool numbers.
   - **(b) Five theme blocks** that set those variables (Default = `body.sr2e-skin:not([class*="sr2e-theme-"])`)
     and add each sample's signature: Neon's top gradient line, Samurai's steel title plate + cut corner,
     Decker's static 24 px grid behind the chat + bracket corners + prompt mark, Mage's double rule + centred title
     between fading rules + round dice, Rigger's hazard stripe + LED underline on hits.
   Colours stay each theme's current `--sr2e-*` palette; the sample's few new tints are skin-only variables.
5. **Purple leaks, fixed for skins only — in the NEW file (r1 #1, #2).** The sheet and card CSS hard-codes Neon Noir
   colours (`#1a0830`, `#0d0618`, `#12062a`, `rgba(26,8,58,.5)` on the failure die, magenta/cyan tints…) that show
   through the other palettes (the Street Samurai tab bar is purple). `sr2e-main.css` is NOT edited: for each leaking
   selector the skin file adds `body.sr2e-skin … <same selector>` with the theme-palette value (higher specificity,
   later file). Audit (r1 #2) by every colour/background/border/shadow declaration in `sr2e-main.css` outside the
   theme blocks, not by a fixed literal list, cross-checked live: with each palette theme + skin, walk every sheet
   tab (character, NPC, vehicle, spirit, item sheets) and chat card type and read computed colours for any value
   from the Neon Noir set. Each override listed in the review log.
6. **No NEW motion (r1 #10).** Every skin is static; the Decker grid is a fixed CSS gradient. The one existing
   animation, `.sr2e-critical-glitch` (`glitch-flash 0.5s infinite`), gets `@media (prefers-reduced-motion: reduce)
   { animation: none }` — added to `sr2e-main.css` because it is an a11y fix for every style (the only edit there;
   reduced-motion users only).
7. **Contrast test** (Vitest) `test/theme-skin-contrast.test.mjs`: parses the five theme blocks' colour variables
   from `css/sr2e-skins.css` and asserts WCAG AA (4.5:1) for body/muted/label/button text on every message and panel
   background, and die ink on die background for every state `renderDie` emits (r1 #7): `.failure`, `.success`, and
   each with `.exploded` (plus any reroll class it adds — read from actor.mjs `renderDie`). Fails when a future edit
   breaks it.
8. **Live check** in local Foundry v13 (passwordless Claude GM): for each of the five themes × both styles,
   screenshot the sidebar with a real roll card, an item card, a whisper and a sheet; colours-only must match today:
   screenshots AND computed styles of a fixed element list captured before the change are compared after it (r1 #1).
   Plus: a chat popout with a skin; the phone companion with a skin on (must look as today). Run `sr2e.**` Quench once.
9. **Docs:** CHANGELOG (Added), wiki GM-Tools-and-Settings (Theme style), How-To guide line + `npm run gen-guides`,
   a screenshot per skin on the wiki, QA-PLAN section "Theme skins", font credits in README (OFL). Release 0.179.0.

## Key decisions & tradeoffs
- **Second setting vs more Theme entries** — the user's choice; keeps the dropdown at six and today's look default.
- **Separate stylesheet under one body class** — colours-only can't be affected by a skin rule; the leak fixes
  (step 5) also live in `sr2e-skins.css`, so `sr2e-main.css` gains only the reduced-motion rule (step 6).
- **Ship our own font copies** instead of leaning on Foundry's `public/fonts` — Foundry's set and weights differ by
  version (no Signika semibold, no Signika Negative declared). Modesto Condensed is the one exception (licence).
- **Terminal untouched** — it already reaches the sidebar; the style setting is ignored for it.
- **Not skinned:** Foundry's own windows and dialogs (settings, journal, compendium browser), the canvas HUD, the
  scene controls, cards that carry inline `style=` colours (some vehicle-play and Workshop cards). They keep Foundry's
  or their own look. Listed in QA-PLAN so nobody reports them as bugs.

## Risks / open questions
- Foundry sidebar DOM: selectors come from the live v13 DOM for both the sidebar and the chat popout (step 4), not
  from Terminal; v14 may rename sidebar classes, so the v14 check (when a v14 build is available) covers both.
- `!important` wars: use `!important` only on live-DOM selectors where Foundry's own rule is more specific and
  a plain rule loses (checked in the browser), never as a blanket.
- Font loading flash (FOUT) on first open of a skin: acceptable (`swap`).
- Modesto Condensed may vanish from a future Foundry; the fallback keeps the skin readable.

## Out of scope
New themes; changing any colours-only look (except nothing — it must not change); Terminal changes; skinning
Foundry's own apps beyond the sidebar; per-user custom fonts; a light-mode skin.
