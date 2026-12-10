# Plan: spell category foci (core p.137)
_Draft 4 — Claude, 2026-12-10 (Codex r1: 10 findings, r2: 1, r3: 1; all taken)_

## Goal
A chargen player (destruction mage) reported that "spell type foci are missing". Core p.137 (PDF 146) has two spell
focus subtypes; only the specific one works. Build the spell category focus by the rules, in the system, the Grimoire
module and the chargen.

## Rules (verified on the page)
- Core p.137 (PDF 146), prose: "Spell category foci are useful for all spells within a single category of spells, such
  as combat spells, detection spells, and so on. The magician must specify the category … at the time he bonds the
  focus." Extra dice = rating "for use in the Spell Success or Drain Resistance Tests for any spells the magician knows
  within the category. Additionally, the magician can use spell category focus dice to assist in resisting a spell cast
  by another magician from within that category." "Dice from a spell category focus cannot be used as Spell Defense
  dice." Both subtypes: dice like Magic Pool dice for refresh (gone until the magician's next action).
- Bonding: 3 × Rating Karma (core Focus Bonding Table p.137; Grimoire p.27 bonding table agrees).
- Price (core gear table, PDF 288, rendered): "Spell Type Focus 5/48 hrs, Rating × 75,000¥, Street Index 2".
  "Specific Spell Focus 4/48 hrs, Rating × 45,000¥, 2".
- Categories: combat, detection, health, illusion, manipulation (the spell item's `system.category`).

## Today
- `FocusData` has `spellSubtype` (specific | category; comment says category is deliberately not offered) and
  `boundSpellId`. `focusBondingCost` already returns 3 × for category.
- `focusEligibleFor(focus, spellId)` (sr2e-rules.mjs ~3972) requires `spellSubtype === "specific"`. Callers:
  `sheet-actions.mjs:2043` (cast dialog), `item.mjs:1916` (cast spend), Quench.
- Core compendium `foci/Spell Focus` = a specific focus (45,000/Force; stale authored `cost: 10000`).
- Grimoire module `grim-foci/Spell Category Focus` has no `spellSubtype` (so it defaults to specific and asks for a
  bound spell) and `costPerForce: 0`.
- Chargen (`shared/purchase.mjs` project()) always writes `spellSubtype = "specific"` and asks for a bound spell.
- Spell resistance: only combat spells have an automated Spell Resistance Test (`combat-spells.mjs`
  `resistCombatSpell`). Other categories' resistance is GM-run today.
- The dice-pool refresh (`actor.refreshDicePools`) already runs in `defenseQueue(actor.uuid)` and resets foci there.

## Approach
### System (sr2e-foundryvtt)
1. **Schema:** `FocusData.spellCategory` = StringField, choices combat/detection/health/illusion/manipulation plus "",
   `blank: true`, initial "". New field with a blank default: no migration for it.
2. **Rules:** `focusEligibleFor(focus, spell)` takes `{ id, category }` (a bare id string still works for the specific
   case, so macros don't break). Specific: as today. Category: `spellCategory !== ""` and `=== spell.category`. Same
   bonded / active / not expendable / remaining checks. Both callers pass `{ id: spell.id, category: spell.system.category }`.
3. **Item sheet:** focus "spell" shows the Subtype and, for a category focus, a Category select (works unowned too).
   - **The subtype comes from the compendium entry, not from an owned item.** The Subtype select is editable only on
     an UNOWNED item (a GM authoring a world item); on an owned item it is read-only text. An owned focus therefore
     never changes price class (so `spellSubtype` need not become a purchase driver) and never changes bonding class.
   - On that unowned edit, `preUpdateItem` recomputes `bondingCost` with `focusBondingCost` when subtype or force
     changes. It does NOT touch `costPerForce`: the GM sets the price; the two compendium entries carry the book rates.
   - **The category is fixed at bonding (p.137):** the Category select is disabled while `bonded` is true, with the hint
     "Unbond to change the category (p.137)".
4. **Warnings:** `_unbound` keeps its meaning ("grants nothing until set") and becomes true for a category focus with
   no category. A new derived `_unboundText` (assigned every pass in both directions) says "no spell bound" or "no
   category chosen". The magic tab (`actor-magic.hbs:247`), the NPC foci fieldset (`npc-sheet.hbs:313`) and the item
   sheet render that text instead of the fixed specific-focus wording.
5. **Compendium:** rename core `Spell Focus` → `Specific Spell Focus` (same _id; the gear table's name) and fix its
   stale authored `cost` to 45000 (it reappears if the formula is cleared). Add `Spell Category Focus` (new _id):
   spellSubtype category, bondingCost 3, costPerForce 75000, cost 75000, availability 5/48 hrs, streetIndex 2,
   citation sr2 p.137; the notes name the price table's "Spell Type Focus" so either name is found.
6. **One focus budget queue.** Every write of a focus's `spent` runs in the owner's `defenseQueue(actor.uuid)` (the
   refresh already resets foci there). The cast spend in `item.mjs` (~1915) moves into it and re-reads each focus,
   re-checking `focusEligibleFor` + `clampFocusAllocation` at the commit point.
7. **Combat spell resistance (the "assist in resisting" clause):** `resistCombatSpell`'s choose-first dialog lists the
   resister's eligible category foci (subtype category, category "combat", bonded, active, not expendable,
   remaining > 0), one number input each.
   - Inside the existing `defenseQueue` commit, BEFORE the actor's pool update, each focus spend is ONE item update
     `{ "system.spent": spent + n, "flags.sr2e.focusRes.<rid>": n }`: spend and receipt are atomic per item. A focus
     that already carries `focusRes.<rid>` is skipped, so a resumed commit never spends twice. Amounts are re-clamped
     to the live remaining dice there.
   - The actor's existing record then gets `foci: { <itemId>: n }`. Dice add to the resistance pool with a "+n focus" note.
   - Mark resolved reads the ITEM receipts (`focusRes.<rid>` on the actor's foci), not the actor record, and lists them.
   - The refresh resets `spent` but KEEPS `focusRes.<rid>` (it is the GM's recovery evidence, Codex r2). The receipt is
     removed (`-=<rid>`) only when that resistance finishes: `finalizeOutcome` and Mark resolved, both on the
     resister's foci after the outcome is written. The cleanup is idempotent (it removes only receipts still present),
     and Mark resolved on an outcome already "done" runs it again instead of returning early (Codex r3), so a cleanup
     that failed part-way is retried. A leftover receipt is inert anyway: `rid` is unique per resistance key.
8. **Never Spell Defense:** no change; grants come only from pools. A test asserts the grant path ignores foci.
9. **Existing world copies of the Grimoire item:** a system migration matched by EXACT compendium source
   (`Compendium.sr2e-grimoire.grim-foci.Item.f5425a0b32941f88`, never by name) sets spellSubtype category,
   costPerForce 75000 (only when it is 0), bondingCost 3 × force, and clears boundSpellId. Idempotent by value.
   Covers world items, actors' embedded items and unlinked tokens (the runner's normal reach).

### Grimoire module (sr2e-grimoire)
10. `Spell Category Focus`: `spellSubtype: "category"`, `costPerForce: 75000`, bondingCost 3, availability and street
    index from the core table (the Grimoire prints no price; cite core for the price). Release + pin bump.

### Chargen (sr2e-chargen)
11. `purchase.mjs` choices: a spell focus whose snapshot subtype is category asks
    `category: oneOf(["", "combat", "detection", "health", "illusion", "manipulation"])`, not `spell`. `project()` keeps
    the snapshot's subtype and writes `spellCategory`; `bondingCost(focusType, force, subtype)` → 3 × for category.
    `creation.mjs` validation: a category focus without a category = todo (p.137).
12. Client: the control gets the label "Spell category" and readable option labels (Combat, Detection, …), not raw keys.
13. Content sync to the new system + Grimoire pins; the catalog then lists both core foci.
14. Foundry export/import carries `spellCategory`; the round trip test covers it. Sheet PDF (`server/sheet/model.mjs`
    ~112 and its inventory summary): a category focus prints its category; the column heading becomes "Bonded to".

## Key decisions & tradeoffs
- **Two compendium items, not one item with a subtype switch.** Matches the book's price table (two rows, two prices)
  and the chargen catalog (one record = one price).
- **Subtype fixed on owned items.** Simpler and safer than a re-pricing subtype switch (Codex r1 #4–6).
- **Rename "Spell Focus" → "Specific Spell Focus".** Clearer next to the new item; world items keep their names.
- **Resistance aid only where the system automates the test (combat spells).** Other categories' resistance is GM-run
  today; the GM adds focus dice by hand. Ruling on the wiki Rulings page.
- **Category foci and specific foci stack** on one cast (the book doesn't forbid it; each is its own dice budget).

## Risks / open questions
- `defenseQueue` serializes per client. Two devices of one user casting and resisting at once could still race; same
  limit as Spell Defense today.
- A Grimoire copy duplicated into a world item keeps its compendiumSource and is migrated; a hand-made copy is not
  (no name matching). The release note says so.

## Out of scope
- Automated resistance for non-combat spells. Fetish (expendable) category foci (their own spend flow stays as is).
- Stacked/multipurpose foci (Grimoire p.36).

## Tests
- Vitest: `focusEligibleFor` matrix (subtype × category × bonded/active/expendable/remaining); bonding cost; chargen
  choices/project/validation; migration on a defaults-filled document.
- Quench: a category focus casts a combat spell (cast + drain from one budget) and does NOT aid a detection spell; it
  resists a combat spell (dice added, spent + item receipt persisted, a re-run commit does not spend twice, Mark
  resolved lists it); a cast and a resistance on one focus never exceed its rating; the owned sheet shows Subtype
  read-only and the Category locked while bonded; both warnings render.
- Live: cast with both a specific and a category focus; chargen builds a destruction mage with a Combat focus,
  prints the sheet and exports to Foundry.
