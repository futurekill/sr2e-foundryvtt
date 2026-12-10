# Plan Review Log: spell category foci
Started 2026-12-10. Fresh Codex session each round (gpt-6-sol; r1–r2 high, r3–r4 medium).

## Round 1 — Codex

1. **The resistance commit is not atomic.** [Step 7](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/docs/PLAN-spell-category-foci.md) proposes `actor.update({items: [...]})` as one commit with pool spends and the receipt. A [prior live probe](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/docs/archive/plans/PLAN-addiction.md) found that an item failure still wrote the actor flag and added an item. Foundry v13 also documents [embedded updates as a separate operation](https://foundryvtt.com/api/v13/classes/foundry.documents.Actor.html).
   **Fix:** Remove the parent-update path; commit each focus spend with a durable resistance-key receipt on that item, then write the actor pool spend and record through a recoverable sequence.

2. **The proposed fallback can falsely report dice as spent.** Writing the actor record’s `foci` field first leaves “Mark resolved” reporting a spend even if the subsequent item update fails; the [current recovery view](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/combat-spells.mjs:514) trusts the actor record.
   **Fix:** Make recovery read item spend receipts and actual pool balances, and report any incomplete step explicitly.

3. **Resistance’s queue does not protect the shared focus budget.** [Resistance and refresh](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/documents/actor.mjs:771) use `defenseQueue`, while [casting spends embedded focus items directly](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/documents/item.mjs:1915); re-reading inside only the resistance queue still permits a cast and resistance to spend the same dice.
   **Fix:** Serialize cast, resistance, and refresh writes through one focus-budget queue and recheck eligibility and remaining dice at its commit point.

4. **A subtype switch can give a purchased focus a free price upgrade.** `spellSubtype` is absent from [purchase drivers](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/sr2e.mjs:1464), and the queued price calculation reads the old `costPerForce`; injecting the new rate later in `preUpdateItem` cannot charge the 45,000-to-75,000 difference.
   **Fix:** Treat subtype as a purchase driver and calculate old and new prices with their respective rates inside the money queue.

5. **The price-swap rule needs an authored-value contract.** [Focus preparation](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/data/item-data.mjs:1393) overwrites prepared `cost` and restores `_source.cost` when the formula is cleared, as [CLAUDE.md](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/CLAUDE.md) requires. The plan does not say how a simultaneous user edit of `costPerForce` wins, and the core [Spell Focus source](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/packs-src/foci/Spell_Focus_11519515c88e8801.json) still authors `cost: 10000`, which reappears when its formula is cleared.
   **Fix:** Compare the old rate from `_source`, skip the swap when the update explicitly supplies a rate, leave `cost` authored, and correct the touched compendium’s authored cost.

6. **Changing subtype leaves bonding data inconsistent.** [The sheet](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/templates/item/item-body.hbs:1384) stores `bondingCost` separately; the plan changes subtype and price but never updates a specific focus’s 1× bonding cost to the category focus’s 3× cost. It also permits changing a bonded category despite the quoted requirement to specify it *at bonding*.
   **Fix:** Recompute bonding cost on subtype changes and require an explicit rebond before changing a bonded focus’s category.

7. **Existing world copies of the Grimoire item remain free after the advised sheet switch.** The old [Grimoire source](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-grimoire/packs-src/grim-foci/Spell_Category_Focus_f5425a0b32941f88.json) has `costPerForce: 0`; the proposed swap only recognizes 45,000 or 75,000, so “switch Subtype on the sheet” does not repair its price.
   **Fix:** Tell owners of existing copies to set subtype **and** `costPerForce: 75000`, or provide a safe explicit repair action.

8. **Both actor surfaces will give the wrong warning.** [The magic tab](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/templates/actor/parts/actor-magic.hbs:247) and [NPC sheet](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/templates/actor/npc-sheet.hbs:313) render `_unbound` as “no spell bound” with specific-focus text. Step 3 would make that flag true for an unselected category.
   **Fix:** Render subtype-aware warnings on both surfaces and test both states.

9. **The sheet PDF still loses the category.** [Its model](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-chargen/server/sheet/model.mjs:112) fills the focus column only from `boundSpellId`; category foci print a blank, while the [PDF heading](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-chargen/server/sheet/render.mjs:414) says “Bound spell.” The same model’s inventory summary omits the category.
   **Fix:** Render `spellCategory` for category foci in both model paths and use a “Bonded to” heading.

10. **The chargen control is less complete than the plan claims.** A generic `oneOf` will render, but [the client labels](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-chargen/client/src/pages/Character.svelte:74) have no `category` name, so the new control appears as a raw key and raw lowercase values.
    **Fix:** Add a clear “Spell category” label and readable category option labels, then test the visible chargen choice alongside the Foundry round trip.

VERDICT: REVISE

## Round 2 — Codex

**One flaw in steps 6–7:** If resistance stops after a focus item is spent but before the actor record or roll, the receipt is the GM’s recovery evidence. Step 7 clears that receipt on the next dice-pool refresh, which can happen before “Mark resolved” is available after two minutes. **Fix:** Keep `focusRes.<rid>` through refresh; clear it only after that resistance is resolved or recovered. See [the plan](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/docs/PLAN-spell-category-foci.md:63) and [the refresh path](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/documents/actor.mjs:796).

The cast path does not already hold `defenseQueue`; the existing `preUpdateItem` hook and owned-item context support step 3; the migration runner reaches embedded items.

VERDICT: REVISE

## Round 3 — Codex

Draft 3 fixes the refresh issue: a receipt for the current `rid` survives the refresh, and an exact `rid` check leaves a new resistance with a different `rid` free to spend. The orphan claim path can derive the same `rid` and read the item receipts.

One recovery gap remains. If `finalizeOutcome` writes the outcome but receipt cleanup fails, `markSpellResResolved` sees `phase: "done"` and returns without retrying cleanup. Receipts can then remain indefinitely. Make cleanup idempotent and retry it for a done outcome, including after partial cleanup across foci.

VERDICT: REVISE

## Round 4 — Codex

VERDICT: APPROVED

## Claude's responses
- r1: all 10 taken. Parent embedded update dropped for per-item spend+receipt; one focus budget queue (defenseQueue);
  subtype fixed on owned items (no purchase/bonding holes); category locked while bonded; subtype-aware warnings on the
  magic tab, NPC sheet and item sheet; stale core cost fixed; Grimoire copies migrated by exact compendiumSource;
  chargen labels and sheet PDF "Bonded to".
- r2: taken. The refresh keeps focusRes receipts; they are removed when the resistance finishes.
- r3: taken. Idempotent receipt cleanup, retried by Mark resolved on a done outcome.
- r4: APPROVED.

# Code review

## Code round 1 — Codex (gpt-6-sol, high; full diff)

- [module/combat-spells.mjs:383](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/combat-spells.mjs:383): A magician can target themselves with a combat spell and spend their category focus to resist it. The approved rule permits this aid only against a spell cast by **another** magician. Fix: exclude focus dice when `normActorUuid(state.casterUuid) === targetKey`, both in the dialog and at the spend check.

VERDICT: REVISE
### Claude's response
Taken: ownSpell excludes focus dice in the dialog and at the spend; Quench test added (25/25).

## Code round 2 — Codex (gpt-6-sol, medium; fix only)

VERDICT: APPROVED