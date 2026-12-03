# Plan: Math SPU, the encephalon (Intelligence, Task Pool, Computer soft), Multiple Improvements
_Draft 6 — Claude, after Codex round 5 (1 finding, timing; log in -REVIEW-LOG.md). BUILT in 0.177.0 (code review: 3 rounds, approved)._

## Goal
Build the decking rules that are noted in the code but not built, and fix the encephalon, which today gives no
Intelligence at all. Book text read from page renders (2026-12-03):

- **Shadowtech p.49, Encephalon** (PDF p.51): it gives "bonuses to the owner's Intelligence for certain Technical,
  Knowledge, and B/R Skills (Intelligence raised in this fashion can increase the character's Reaction Rating)"; table:
  Level 1 +1 Int, —; 2 +1 Int, 1 Task die; 3 +2 Int, 2 dice; 4 +2 Int, 3 dice; Essence .50/.75/1.50/1.75; 15,000/
  40,000/75,000/115,000¥. "The encephalon does not boost magical ability." Cybertechnology p.94 reprints the costs only.
- **Shadowtech p.52, SPU (Math)** (PDF p.54): its rating is a bonus to the Mathematics Skill ("temporarily adding to the
  number of dice rolled for any Success Test"); for Technical, Technical (B/R) and Sciences it adds half its level,
  rounded down — "this does mean that it increases the Hacking Pool by one-half its level".
- **VR2.0 p.18**: Hacking Pool = ⌊(Intelligence + MPCP) ÷ 3⌋; cyberware and magic Intelligence increases count, and
  are cumulative unless the GM uses the optional Multiple Improvements rule.
- **VR2.0 p.19**, *Cyberware and the Pool*: encephalon Intelligence counts; "If the decker has slotted a Computer
  skillsoft with a rating equal to or greater than his own skill, or if he only uses the skill granted by the
  skillsoft, the Task Pool dice also go into the Hacking Pool." Skillwires are not needed for a Computer activesoft
  used for decking with an encephalon. "A Math SPU increases a character's Intelligence by half its rating for
  purposes of decking." *Optional Rule: Multiple Improvements*: only ONE Intelligence bonus applies to the Hacking
  Pool — "Use the highest bonus or allow the player to choose".

## Approach
0. **Content fix (r1 #2).** The system's "Encephalon" (packs-src/cyberware/Encephalon_501ec03f28acd6d8.json) cites
   "SR2E p.248" and promises Initiative dice; the core book has no encephalon (full-text search). Re-source it to
   Shadowtech p.49 / Cybertechnology p.94: four levels with the printed Essence and prices (the Cybertechnology item
   already has them), notes from the book, no Initiative. Its Intelligence comes from step 2, not `attributeMods`
   (a rating-dependent bonus; `attributeMods` is flat).
1. **Identity and "working" (r1 #9).** `WARE_SOURCES` gains `math-spu` (Shadowtech `st-cyberware` 8aabf37b13bfa4c5).
   One helper `functioningWare(actor, item)` = `workingImplant(actor, item) && !secondhandDead(item)`; the encephalon,
   Math SPU and the existing Task Pool loop (actor-data.mjs ~1658, which today skips the secondhand check) all use it.
   Highest rating of each kind counts (no stacking two of one kind).
2. **Encephalon Intelligence (r1 #2).** `encephalonIntelligence(level)` = 1/1/2/2 (pure, Vitest from the table), added
   in `_collectItemModifiers` as an Intelligence item source named after the item — so it reaches `intelligence.value`,
   Reaction (Shadowtech says it may), the Hacking Pool, and shows in the attribute tooltip. **D5 (genuine ambiguity,
   for the user):** Shadowtech says "for certain Technical, Knowledge, and B/R Skills", but in SR2 skill tests don't
   roll Intelligence; the only places it would matter are Reaction, the Hacking Pool and Intelligence tests
   (Perception, defaults). **User ruling 2026-12-03: a general Intelligence bonus** (the book's Reaction clause and VR2.0 both
   treat it as Intelligence).
3. **Task Pool availability (r1 #3).** The Task Pool exists when `isRigger2() || isVR2()` (both books use it; 5a.0
   gated it on Rigger 2 only). The encephalon's dice and the cerebral booster's are computed separately:
   `taskPoolParts({ encephalon, cerebralBooster })` → `{ encephalon, booster }`; `taskPoolDice` stays their sum.
4. **Encephalon dice into the Hacking Pool (VR2.0 only; r1 #4, #10).** When a slotted, working Computer activesoft has
   rating ≥ the native Computer rating (native 0 counts), the ENCEPHALON's Task dice (not the booster's — the paragraph
   is about encephalons) MOVE: Hacking Pool + n, Task Pool − n — only when the Hacking Pool exists, i.e. the same test its preparation uses (r4: effective
   `cyberdeck.mpcp > 0`, which covers a deck item and hand-entered deck stats; MPCP 0 or no deck → the dice stay in the
   Task Pool; tested both ways and by removing the deck). **Where (r5):** the Task Pool is prepared
   in `_calculateDicePools` (~602) before the deck snapshot (~649) and `_applySkillsofts` (~656), so the move runs
   inside `_calculateHackingPool` (~1674, after all three): it reads the encephalon part kept from Task Pool prep
   (assigned every prepare, 0 when none — never left over), re-sets the Task Pool max with `applyPoolMax`, sets the
   Hacking Pool, then `carrySpent`. No reordering of preparation. Moving, not copying, so the same dice can't be spent
   twice (Task Pool on a Computer roll, Hacking Pool on a Matrix test). Spent dice follow the move (r2 #5):
   `applyPoolMax` keeps each pool's spent count, so when the move flips mid-turn, the spent dice above the shrunk pool's
   new maximum are carried as spent into the other pool (both directions, one helper `carrySpent(from, to)` run after
   both maxima are set). Tested: spend 2 Task dice, slot the chip → the Hacking Pool gains n with those 2 already
   spent; unslot → back.
5. **Computer activesoft with an encephalon (r1 #5).** Under VR2.0, slotting (`sheet-actions.mjs` ~3138) and preparation
   (`_applySkillsofts` ~927) admit a Computer activesoft without skillwires when an encephalon is working — the existing
   `_viaEncephalon` path, widened from "vehicle skills under Rigger 2" to "+ Computer under VR2.0". The chip then
   supplies the Computer rating the Matrix tests read. EVERY Computer read (r2 #2: `vr2.mjs`, `vr2ic.mjs` — Hog Purge,
   Relocate, Poison resistance —, `actor.mjs` rollSystemOperation, programming, EW; found by grepping `"computer"`
   skill lookups, ~40 sites) goes through one `computerSkill(actor)` → `{ rating, trained, viaChip }`: the prepared
   skill's rating or the qualifying encephalon chip's rating, whichever is higher (r3 #1: without skillwires,
   `_applySkillsofts` stores the chip apart and leaves a native item at its own rating — so the helper must read the
   chip itself; native Computer 4 + chip 6 → 6, tested on a Matrix roll's dice). Each
   caller keeps its own defaulting. **Eligibility for step 4** (r2 #3) compares the chip's rating with the AUTHORED
   native rating (`_source.system.rating`, 0 when no item) — never the prepared one a chip has overwritten.
6. **Math SPU skill dice (r1 #6, #7, r2 #4).** One place: `_passiveSkillDice(name)` (actor.mjs ~1325), which every
   Matrix, programming, EW and treatment path already calls; `rollSkillTest` (~1536) and `rollChippedSkill` (~1641)
   assemble their dice without it today and gain the SPU term (not the whole helper, so nothing else changes on those
   rolls). "Trained" reads `computerSkill`'s / the effective skill's rating, so a chip-only Computer counts. Adds `mathSpuSkillDice(rating, key)`:
   full rating for `mathematics`; ⌊rating ÷ 2⌋ for Technical (`TECHNICAL_SKILLS`), B/R (`category === "build_repair"`)
   and Sciences = an explicit key set `SCIENCE_SKILLS` = biology, physical sciences, psychology, sociology (the core
   book's science Knowledge skills, p.80–81; a GM-made skill whose key is one of these counts; its Physical Sciences
   concentrations roll through it). Trained only, like Improved Ability (a bonus "to the skill").
7. **Hacking Pool.**
   - Core Matrix: Computer (via `computerRating`) + Reaction + `⌊spu ÷ 2⌋` (Shadowtech's own sentence; the pool reads
     the skill's rating, so the skill dice of step 6 don't reach it). The rig cut stays last.
   - VR2.0 (r1 #1): Intelligence for the pool = `intelligence.value` (prepared, every increase) + `⌊spu ÷ 2⌋`. With
     Multiple Improvements on (r2 #1): every `attributeSources` entry gets a `kind` where it is built — `race`, `edge`,
     `form`, `loss`, `ware` (item mods: cyberware, bioware, the encephalon), `effect` (additive Active Effects: spells,
     powers, drugs), `other` (the residual). Pool Intelligence = `max(1, base + Σ non-improvement entries + the largest
     improvement)`, improvements = positive `ware`/`effect` entries plus the SPU half; recomputed from the parts, floored
     last. The `other` residual is not an identifiable improvement and stays as it is. Ties: the encephalon wins (VR2.0's "best
     choice"). Task dice are not an Intelligence bonus: the rule doesn't remove them (D3).
   - The pool's tooltip lists: Intelligence used (and, with the rule, which bonus), MPCP, SPU, encephalon dice moved.
8. **Setting**: `vr2MultipleImprovements` (world, Boolean, default false; hint cites VR2.0 p.19; read only under VR2.0).
9. **Tests.** Vitest: the tables (encephalon Int and dice, SPU skill dice incl. Mathematics/science/other), the
   VR2.0 Intelligence with and without the rule (racial + edge + two ware bonuses + a spell → only the highest), the
   move of encephalon dice (booster dice stay). Quench: an actor with encephalon 3, Computer 4 native + a Computer soft
   6 (no skillwires), Math SPU 4, Cerebral Booster 2: Task/Hacking pools under core and VR2.0, setting on/off; then a
   SECOND preparation after each removal (unslot the soft, uninstall the SPU, mark the encephalon secondhand-dead,
   switch the Matrix ruleset, remove the active deck → Hacking Pool 0) returns every pool to its no-ware value (CLAUDE.md "Derived state must be cleared").
10. **Docs**: CHANGELOG, wiki (Matrix: Hacking Pool parts; Cyberware: encephalon, Math SPU), Rulings D1–D5, QA-PLAN,
    How-To if a new step appears (none expected).

## Key decisions & tradeoffs
- **D1** Core-Matrix SPU adds ⌊rating÷2⌋ to the Hacking Pool explicitly (the pool reads the skill's stored rating).
- **D2** Sciences = biology, physical sciences, psychology, sociology; Mathematics (a GM-made knowledge skill) gets the
  full rating.
- **D3** Multiple Improvements picks the highest Intelligence BONUS (not the biggest pool); ties → encephalon; Task
  dice unaffected; no player-choice field (the book allows "highest").
- **D4** One bonus = one source entry (one implant, one spell).
- **D5** Encephalon Intelligence is a general Intelligence bonus (user ruling 2026-12-03).
- **D6** The encephalon's Task dice move into the Hacking Pool (never counted in both).

## Risks / open questions
- Widening `_viaEncephalon` to Computer must not let a Computer chip count outside VR2.0 or for anything but the
  Computer skill.
- `computerRating` replaces several direct reads; each caller keeps its own defaulting (untrained → Intelligence +4).

## Out of scope
- Math SPU timepiece/background-math flavour; a player-choice selector for Multiple Improvements.
