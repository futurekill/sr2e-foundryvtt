# Plan Review Log: Math SPU / Hacking Pool
Started 2026-12-03. MAX_ROUNDS=5.

## Round 1 — Codex (gpt-6-sol high)

## Findings

1. **The proposed VR2.0 Intelligence formula double counts natural bonuses.** `attributeSources.intelligence` reconciles from the *bought base*, so it includes racial and Bonus Attribute Point contributions already present in `naturalAttrs.intelligence`; it can also contain an “other” residual that is not an identifiable improvement. See [actor-data.mjs](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/data/actor-data.mjs:1481). **Fix:** Use the prepared Intelligence value for the cumulative rule, and build separately identified augmentation candidates for Multiple Improvements.

2. **Neither encephalon item currently grants its listed Intelligence bonus.** Both the [system item](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/packs-src/cyberware/Encephalon_501ec03f28acd6d8.json) and the Cybertechnology item have `attributeMods.intelligence: 0`; the existing [Task Pool calculation](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/data/actor-data.mjs:1657) reads rating only for dice. **Fix:** Implement the rating dependent +1/+1/+2/+2 Intelligence bonus once, then use that effective contribution in the VR2.0 calculation.

3. **VR2.0 Task dice would depend accidentally on the vehicle ruleset.** The current Task Pool is zero unless `isRigger2()` is true, even when VR2.0 and an encephalon are active. See [actor-data.mjs](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/data/actor-data.mjs:1658). **Fix:** Derive VR2.0 encephalon Task dice independently of the Rigger 2 setting.

4. **The Task Pool is not solely encephalon dice.** `taskPoolDice` adds cerebral booster dice, so passing `dicePools.task.max` to `vr2TaskDiceInHacking` can award those dice under an encephalon condition without an explicit rule decision. See [sr2e-rules.mjs](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/rules/sr2e-rules.mjs:5042). **Fix:** Calculate the eligible encephalon contribution explicitly, or document and test why the entire combined Task Pool qualifies.

5. **The skillsoft exception needs two entry points and a Matrix test consumer.** The sheet refuses to slot an activesoft without skillwires, while `_applySkillsofts` keeps its existing encephalon exception in a vehicle only list; VR2.0 System Tests read an owned Computer skill item directly. See [sheet-actions.mjs](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/sheets/sheet-actions.mjs:3138), [actor-data.mjs](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/data/actor-data.mjs:927), and [vr2.mjs](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/vr2.mjs:750). **Fix:** Admit the Computer soft in slotting and preparation, then have Matrix tests use its effective rating even when no natural Computer item exists.

6. **The proposed SPU roll hook misses actual decking tests.** `sheet-actions.mjs` line 391 only offers Task Pool on a Skills tab roll; core and VR2.0 System Tests assemble Computer dice in separate paths. See [actor.mjs](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/documents/actor.mjs:3533) and [vr2.mjs](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/vr2.mjs:769). **Fix:** Put the SPU bonus in a shared effective skill test dice helper and call it from native, chipped, core Matrix, and VR2.0 Matrix tests.

7. **“Sciences” cannot be selected from a skill group field as proposed.** `SkillData` has a category but no group field, and the current skill pack lacks Mathematics and the proposed named core sciences as ready made skill items. See [item-data.mjs](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/data/item-data.mjs:79). **Fix:** Define and test an explicit science skill key policy, including user created skills, instead of depending on a nonexistent group.

8. **The optional rule selects the wrong quantity.** The quoted rule says to use the highest *Intelligence bonus* or permit a choice; D3 instead maximizes final Hacking Pool after Task dice. It can choose a smaller Intelligence bonus because of the floor and Task dice. **Fix:** Select the highest effective Intelligence bonus, define tie handling, and decide Task dice eligibility separately.

9. **“Working implant” does not exclude a failed secondhand cyberware item.** `workingImplant` checks installation and substance failure; the attribute collection separately checks `secondhandDead`. Copying only the former check would let a failed SPU or encephalon contribute. See [drugs.mjs](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/drugs.mjs:175) and [actor-data.mjs](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/data/actor-data.mjs:1173). **Fix:** Require both `workingImplant` and `!secondhandDead` for their functional bonuses.

10. **The test plan does not cover resource double use or state removal.** Matrix rolls currently request Hacking Pool dice, while ordinary Computer skill rolls can request Task Pool dice; if the same dice are represented in both pools, they can be spent through separate paths. The planned second preparation also does not test removing a deck, unslotting a soft, disabling ware, or changing rulesets. **Fix:** Specify shared spending or distinct resource accounting, and test each removal and ruleset transition on a second preparation.

**Risks answered:** `attributeSources.intelligence` includes named additive effects and ware, but its entries reconcile to `value − base`, **not** `value − natural`; neither encephalon item models the stated Intelligence bonus; a single current Matrix test does not offer both Task and Hacking Pool dice, but separate rolls can still spend overlapping dice unless accounting is defined.

VERDICT: REVISE
### Claude's response (draft 2)
Accepted all 10. #1 VR2 Intelligence = prepared value (+ SPU half); the rule removes all but the highest identified improvement entry. #2 encephalon Int built (D5 asks the user about its scope) and the system item re-sourced (core has no encephalon). #3 Task Pool under R2 OR VR2. #4 encephalon dice only, computed separately. #5 slotting + preparation + computerRating() for Matrix reads. #6 SPU dice in _passiveSkillDice (all paths). #7 explicit SCIENCE_SKILLS. #8 highest BONUS, ties encephalon, Task dice independent. #9 functioningWare = working && !secondhandDead. #10 dice MOVE from Task to Hacking; removal tests on a second preparation.

## Round 2 — Codex (fresh session)

Round-one findings **#2–4 and #7–9 are addressed in the draft**. Findings #1, #5, #6, and #10 remain incomplete:

1. **#1 — Multiple Improvements can miscalculate Intelligence.** The proposed formula subtracts bonuses from an already floored `intelligence.value`, while [attributeSources](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/data/actor-data.mjs:1480) has only names and values, with no reliable source type. **Fix:** Track typed improvement contributions and recompute the pool Intelligence from the natural rating, other modifiers, and the selected bonus before applying the floor.

2. **#5 — Computer chips still miss VR2 consumers.** The plan names several reads but omits [VR2 IC’s Computer reads](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/vr2ic.mjs:1028), including Hog Purge, Relocate, and Poison resistance. **Fix:** Route every VR2 Computer rating read through the shared effective-rating helper and test those actions with no native Computer item.

3. **#5 — “Max(native, chip)” conflates eligibility with the rating in use.** [Skillsoft preparation](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/data/actor-data.mjs:945) overwrites an owned skill’s prepared rating; a lower chip must not qualify for the Task dice transfer by comparison with that overwritten value. **Fix:** Compare the chip against the authored native rating for eligibility, and define the separately resolved rating used by tests.

4. **#6 — The proposed SPU hook misses Skills tab rolls.** [rollSkillTest](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/documents/actor.mjs:1536) and [rollChippedSkill](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/documents/actor.mjs:1641) assemble dice without `_passiveSkillDice`; that helper also sees an encephalon-only Computer chip with no owned skill as untrained. **Fix:** Apply the SPU bonus in both roll methods and resolve trained status from the effective chip as well as an owned skill.

5. **#10 — Moving pool maxima can reuse spent dice.** [applyPoolMax](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/data/actor-data.mjs:86) preserves spending independently per pool: spending Task dice, then slotting the Computer chip can make those same dice available in Hacking Pool. **Fix:** Share or transfer the spent balance when eligibility changes, and test slotting and unslotting after dice have been spent.

6. **#10 — The removal test still omits the deck.** [Step 9](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/docs/PLAN-math-spu-hacking-pool.md:71) covers ware, chip, and ruleset changes but not removing the active deck, which round one explicitly called out. **Fix:** Add a second-preparation test that removes the deck and verifies the Hacking Pool returns to zero.

VERDICT: REVISE
### Claude's response (draft 3)
Accepted all 6: typed attributeSources kinds + recompute from parts, floor last; computerSkill() for every Computer read incl. vr2ic; eligibility vs authored native rating; SPU term in rollSkillTest/rollChippedSkill; carrySpent between Task and Hacking; deck-removal test.

## Round 3 — Codex (fresh session)

Draft 3 addresses all six round 2 findings in the plan. I found two new material flaws:

1. **The Computer soft can be ignored when a native skill exists.** Without skillwires, `_applySkillsofts` stores the soft separately and leaves the native skill at its prepared rating. The proposed `computerSkill` reads that native skill first, so a native Computer 4 with a soft 6 still rolls 4. ([plan](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/docs/PLAN-math-spu-hacking-pool.md:52), [code](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/data/actor-data.mjs:927)) **Fix:** Have `computerSkill` select the qualifying encephalon soft even when a native Computer item exists, and test the Matrix roll’s dice.

2. **Task dice can disappear when there is no deck.** Step 4 moves encephalon dice whenever the soft qualifies, but Hacking Pool preparation sets its maximum to zero without a deck. That combination removes dice from Task Pool without making them available elsewhere. ([plan](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/docs/PLAN-math-spu-hacking-pool.md:44), [code](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/data/actor-data.mjs:1676)) **Fix:** Gate the move on an available deck and test Task Pool after deck removal.

VERDICT: REVISE
### Claude's response (draft 4)
Accepted both: computerSkill = max(prepared native, qualifying encephalon chip); the dice move only with an active deck.

## Round 4 — Codex (fresh session, delta)

1. **Computer skill: fixed.** The proposed helper compares the native skill with the separately stored encephalon chip, so Computer 4 with a chip 6 resolves to 6.

2. **Task dice: still flawed.** [Hacking Pool preparation](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/data/actor-data.mjs:1674) requires effective MPCP above zero; an active deck can have zero MPCP, and manually entered deck stats can supply MPCP without an active item. **Fix:** Gate the dice move on snapped `cyberdeck.mpcp > 0`, and test both cases.

VERDICT: REVISE
### Claude's response (draft 5)
Accepted: the move uses the Hacking Pool prep gate itself (effective cyberdeck.mpcp > 0), not "active deck".

### Checkpoint (round 5) — user
Run round 5 then code. D5: general Intelligence bonus.

## Round 5 — Codex (fresh session, delta)

The round 4 gate now matches `_calculateHackingPool`, but its timing is flawed: [Task Pool preparation](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/data/actor-data.mjs:602) runs before the deck’s effective MPCP is [snapshotted](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/data/actor-data.mjs:649). **Fix:** Snapshot the deck before preparing Task Pool, then use that MPCP for both pool gates.

VERDICT: REVISE
### Claude's response (draft 6)
Accepted the finding, different fix: no reorder; the move runs inside _calculateHackingPool (after Task Pool, snapshot and skillsofts) and re-sets the Task Pool max there. Round cap reached; user already chose to code after round 5. Codex code review will check it.

## Code review
- R1 (high): 5 findings, all fixed (slot check sent the encephalon chip to the KnowSoft port check; computerSkillOf read the first chip; programming used own sub-ratings under a chip; Non-Matrix Programming ignored a chip-only Computer; the setting now reloads).
- R2 (medium): two chips for one native skill — the last won; fixed in _applySkillsofts (the higher runs).
- R3 (medium): APPROVED.
- Deviation from the plan: the encephalon Computer chip goes through the normal skillsoft path (it overwrites the native item like a skillwire chip), so computerSkillOf reads the item, or chippedSkills with no item.
