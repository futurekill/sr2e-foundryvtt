# Plan review log: theme skins

## Round 1 — Codex (gpt-6-sol high) — REVISE
1. "Byte for byte" impossible if sr2e-main.css is edited → ACCEPTED: leak fixes move to the new file; main.css untouched except the r1 #10 a11y rule; verification = screenshots + computed styles.
2. Leak audit too narrow (#12062a, rgba(26,8,58,.5)) → ACCEPTED: audit every colour declaration + live computed check per sheet/card.
3. Body-level Foundry vars leak into dialogs → ACCEPTED: vars on #sidebar and .chat-popout only; typography on SR2E sheet roots.
4. Terminal selectors also hit popouts/companion → ACCEPTED: selectors from the live DOM; popout supported explicitly.
5. Terminal's blanket descendant rule would erase card styling → ACCEPTED: not reused.
6. Companion → ACCEPTED: `:not(.sr2e-companion)` + live check.
7. Contrast test misses .failure and combinations → ACCEPTED.
8. Font redistribution record → ACCEPTED: unmodified files, FONTS.md with source/SHA/licence/RFN.
9. Legacy terminalTheme migration recurs → ACCEPTED: clear the flag after migrating.
10. "No motion" inaccurate (critical-glitch animates) → ACCEPTED: reduced-motion rule for it.

## Round 2 — Codex (delta) — REVISE
1. Tradeoffs line still said leak fixes touch sr2e-main.css → FIXED.
2. Risks line still said selectors copied from Terminal → FIXED (live DOM, sidebar + popout).

## Round 3 — Codex (delta) — REVISE
1. Risks still said `!important` only where "Terminal proved" → FIXED (live-DOM selectors that lose to Foundry's
   more specific rule, checked in the browser). Remaining finding was wording only; plan treated as approved after
   this fix (cost rule: no further round for a one-line wording fix).

## Code round 1 — Codex (gpt-6-sol, high) — VERDICT: REVISE
1. Item/power card titles are an inline `<strong>`, not `h3` → **accepted, changed:** the leading `<strong>` gets the label face + text colour (no plate: it sits inside a sentence, "✋ Name (Level 2, …)").
2. `::selection` reached Foundry dialogs → **accepted:** scoped to `#sidebar`, the chat popout and SR2E sheets.
3. `#sidebar` shell keeps Foundry's background/border → **rejected:** checked live, `#sidebar` computes a transparent background and no border; the tab strip and panels cover it.
4. Spirit header kept the violet gradient → **accepted:** `.sr2e-spirit-sheet .spirit-header` added to the header override (my leak scan missed it: a gradient is a background-image, scan read only rgb values of colour properties).
5. No contrast pair for `--sk-panel` (emote background) → **accepted:** "text on emote" pair added (78 tests).

## Code round 2 — Codex (gpt-6-sol, medium, fix-only) — VERDICT: APPROVED
