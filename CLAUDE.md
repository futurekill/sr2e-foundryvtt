# SR2E FoundryVTT System — Development Notes

Shadowrun 2nd Edition system for Foundry VTT **V13** (ApplicationV2 sheets,
TypeDataModels). The user's live Foundry install runs from THIS folder
(`Data/systems/sr2e` points here) — reload Foundry to test; close Foundry
before touching `packs/` (LevelDB locks).

## Rules accuracy policy
Never implement a rule from memory. The SR2E core rulebook PDF lives in the
parent folder — use the **corrected 11th printing**, the final printing and the
canonical text: `../Shadowrun 2e - Shadowrun Second Edition (corrected 11th
printing) {FASA7901}.pdf`. It has a real text layer (the older scan was OCR),
so `pdftotext -layout` is reliable **for prose and page-finding**; still render
the page (`pdftoppm -r 220`) and read the image for dense tables, whose columns
mis-align in any extraction.

**NEVER read a formula, drain code, or cost/Essence expression from the text
layer — it silently corrupts math glyphs.** Confirmed: `÷` extracts as `+`, and
`S` (Serious) extracts as `5`. The Treat/Heal drain on p.155 extracts as
`(F + 2)(Wound Level)` but prints `(F ÷ 2)`; Cybertech p.261 Filtration Essence
extracts as `Rating + 10` but prints `Rating ÷ 10` (a `+` reading is impossible —
6 Essence is the ceiling). This has produced three wrong values in practice.
Render the page (`pdftoppm -r 600` cropped, for one cell) and read the image for
any number. **A mechanically impossible value means a substituted glyph, not a
strange rule.**

**The PDF-to-book page offset is NOT constant** — unnumbered plates push it
from +1 early (PDF 97 = book 96) to +25 by the gear chapter (PDF 279 = book
254). Never assume an offset: read the printed folio in the page footer
("96 SHADOWRUN"). Cite the BOOK page in comments.

Sourcebook PDFs (Rigger 2, Street Samurai Catalog, Grimoire, Virtual Realities)
are also in the parent folder.

**Prices: the Street Gear list (book p.254+) is canonical.** The core book
prints most gear twice — once in its rules chapter, once in the Street Gear
shopping list — and the two DISAGREE in places (Remington 950 is 1,300¥ in
the combat chapter but 800¥ in Street Gear; Defiance T-250, 1,400¥ vs 500¥ —
both discrepancies survive into the corrected 11th printing).
Street Gear wins: it is the buying table and the only one carrying Street
Index and Availability, which the purchase system models. An earlier import
mixed both tables (and invented a few values), which is why player-reported
prices were wrong. `npm run audit-costs` diffs packs-src against the
transcribed reference in `tools/data/street-gear-prices.tsv` — re-run it
after touching prices, and pin new values with a test.

**Costs printed as formulas must stay formulas.** A bow is "purchased with a
specified Strength Minimum" (p.96) — 100¥ x Str Min, damage (Str Min + 2)M.
Flattening such an entry to one number (as the old Bow did at 400¥) both
misprices it and, when the damage formula reads the WIELDER's attribute
instead of the weapon's rating, breaks combat. Model the driving rating as a
field and derive cost/damage from it (`strengthMinWeaponStats`).

## Architecture
- ALL derived data lives in the TypeDataModels (`module/data/`) — embedded
  items are prepared before `prepareDerivedData`, so no Document-level
  post-processing. Do not re-add derivation to `SR2EActor`.
- `SR2EBaseActorSheet` (in `actor-sheet.mjs`) owns drag-drop, prose-mirror
  auto-save, and hidden-tab input wiring; all five sheets extend it.
- Success tests evaluate real `Roll` objects (`SR2ESuccessRoll.successTest`)
  and persist card state in `flags.sr2e.test` for the Karma Pool buttons.
- Karma Pool = `system.karma.pool` (NOT a dicePools entry). Buy-success
  spends are permanent per the book.
- ONE Karma writer (`module/karma.mjs`, docs/archive/plans/PLAN-karma-writer.md): every write of
  `system.karma.spent/drawn/burned` and the `teamKarmaPool` setting runs in the active GM's `karmaQueue` (a LEAF:
  never enter another queue or gmCall from it), reached via `karmaCall`. A resolver that USES a test's successes
  reads them from `closeTestForKarma` (closes, then returns the final total) — never from a value captured earlier.
  Karma refreshes per encounter only (`refreshDicePools({ karma: true })`, combat end, the macro).
- Dialog buttons use bare i18n keys (DialogV2 localizes them itself).

## Compendium packs
`packs-src/` (per-document JSON) is the **source of truth and the only tracked
copy**. `packs/` is the LevelDB build — **gitignored** (Foundry compacts it
every session, churning the tree with no content change). Workflow:
`npm run build-packs [name]` (JSON → LevelDB) after editing sources;
`npm run extract-packs` (Foundry edits → JSON) to pull in-Foundry edits, then
commit the resulting `packs-src/` changes. The release workflow runs
`npm run build-packs` before packaging, so releases still ship the LevelDB.
Never re-track `packs/`.

## Tests
`npm run lint` (ESLint 9, `eslint.config.mjs`) runs first in CI: errors fail the
build — above all `no-undef`, which would have caught the 0.90.0 spell-casting
crash (`item` used where the parameter was `spell`). Foundry's runtime globals
are declared in the config; add a new one there rather than disabling the rule.
Unused names are warnings only.

`npm test` (Vitest, plain Node — no Foundry). Tests live in `test/`; pure
rules math lives in `module/rules/sr2e-rules.mjs` (no Foundry deps) and is the
preferred home for any new mechanic's arithmetic so it can be unit-tested.
`test/foundry-shim.mjs` provides the few globals the dice engine needs (a
deterministic `Roll` via `queueDice([...])`, `game.settings`). This tier covers
rules logic ONLY — sheet rendering, ApplicationV2 persistence, DialogV2 flows,
and chat-card buttons are NOT covered here and still need manual/Foundry checks.
When adding a rule, extract its math into `module/rules/` and add a test
asserting the book values (cite the page). CI (`.github/workflows/test.yml`)
runs `npm test` on every push/PR to main. The UI/persistence layer (sheets,
ApplicationV2 saves, DialogV2, chat-card buttons) is covered by **Quench**
in-Foundry batches — see `docs/QUENCH.md` and `module/quench/sr2e-quench.mjs`.
Register a new batch for any UI/persistence bug you fix; Vitest stays for pure
rules math.

## Settings
A new `config: true` setting goes into a section in `module/settings-sections.mjs` (Configure Settings headings);
unlisted ones show under "Other".

## Releases
Tag `vX.Y.Z` after bumping `system.json` version; GitHub Actions packages
the zip (dev files excluded in `release.yml`).

## Active Effects
`CONFIG.ActiveEffect.legacyTransferral = false`. The derived-data pipeline
preserves AE contributions on these keys (anything else derived gets
overwritten): `system.<attr>.mod`, `system.reaction.mod`,
`system.initiative.mod` (= EXTRA initiative dice), `system.armor.ballistic`,
`system.armor.impact`. Spell items hold their effects with transfer=false;
`SR2EItem#setSustaining` copies them to the caster (origin = spell uuid)
and removes them on drop. Sustain penalty (+2 TN/spell, spell locks exempt)
is applied centrally in `rollSuccessTest`.

## Migrations
`module/migrations.mjs` runs pending entries from its MIGRATIONS registry
on world load (GM client, before anything re-saves documents) over world
actors, world items, and unlinked token actors, then stamps the
`systemMigrationVersion` world setting. When making a BREAKING schema
change, append a `{version, migrateActor?, migrateItem?}` entry — they
receive document SOURCE data (removed fields survive there until next
save) and return update objects. Never reorder entries — they are applied
in ascending version order regardless of array position, and every pending
entry reads the SAME source, so one cannot see another's update. System
compendia are rebuilt from packs-src instead of runtime-migrated.

**NEVER guard a migration on `field === undefined`.** "Source data" here is
`doc.toObject()`, which returns `_source` AFTER `schema.clean()` has filled in
every `initial`. A field declared `required: true` with an `initial` — which is
most of them — is therefore ALWAYS defined, so such a guard is always true and
silently disables the entire migration while still stamping its version, so no
world ever runs it again. This shipped twice, in 0.91.0 (Karma Pool preservation)
and 0.92.0 (skill lifecycle); 0.92.1 is the repair. A migration that must be
idempotent has to detect its own work by VALUE, not by presence — or just be
written so re-running is harmless, since the runner already guarantees
once-per-world. Test it with a document carrying the schema defaults, not a
hand-written legacy object; the test that "proved" 0.92.0 skipped migrated data
passed for exactly the reason the migration failed.

**Migrations never reach a document that fails validation.** Foundry keeps it out of
`game.actors`/`game.items` (it's in `invalidDocumentIds`), so a migration "fixing" the
value that makes a document invalid fixes nothing (0.29.15 shipped that way). Such
documents are reported by `reportInvalidDocuments()` on every active-GM load; repair is
the GM's. Don't add automatic repair: old migrations aren't safe to replay on old raw
data, and V13 keeps a repaired document out of the collection until reload.
See docs/archive/plans/PLAN-migrate-invalid-documents.md.

## Derived state on prepared documents
`prepareDerivedData` mutates the prepared document IN PLACE, and embedded items
are NOT re-initialized from source between preparations. Anything written there
must therefore be CLEARED (or reassigned in both directions) before it is
rebuilt, or it outlives whatever produced it — un-slotting a skillsoft kept the
chip's rating forever, `_adeptBonus` used `+=` and compounded on every prepare,
un-bonding a weapon focus left the weapon holding its Force, and removing a VCR
left the rig level behind. Restore from AUTHORITATIVE state (`_source`, or a
value the item re-derives itself), never from a `_nativeRating`-style cache
written by the previous pass — a second contributor or an edit made in between
poisons it. A test only catches this on the SECOND preparation.

The same applies to a field COMPUTED from a formula or a rating table
(`strengthMinWeaponStats`, `ratingStats`, `costPerRating`/`costPerForce`,
skillsoft pricing, a bonded weapon focus). Those writes sit inside an `if`
testing the derivation MECHANISM, so removing the mechanism skipped the
assignment and left the last computed value behind. **Assign in BOTH
directions** — the else restores `_source`. This is a decision, not just a fix:
clearing a formula REVEALS what was authored, it does not convert the computed
number into authored data. Keeping it was never a real freeze (the next reload
rebuilds from `_source` anyway) and it contradicted the purchase hook, which
re-prices a de-derived item at `_source.cost`. A genuine freeze would have to
WRITE `_source` during the transition; nothing does. Because derivation
overwrites these fields in place, the item sheet must EDIT them at their authored
value (`context.authored` / `effective` in `item-sheet.mjs`), or `submitOnChange`
re-authors the derived price and there is nothing left to reveal. Pure derived
readouts that are not schema fields (`system.mp`) are `delete`d, not restored.

## Creating actors from player actions
Players can't create world Actors without the **"Create New Actors"** permission
(Settings → Configure Permissions), so a player-triggered flow that spawns an
Actor (summoning a spirit, linking a compendium vehicle) needs that permission
granted. Route creation through `game.sr2e.createActorViaGM(data)` (direct
create; Foundry auto-owns it to the creator) and gate the surrounding action
with `game.sr2e.canCreateActor()` BEFORE any irreversible step (rolling, drain)
so a permission-less player aborts cleanly instead of wasting drain.

**Shelved:** a player→GM socket RELAY (`system.sr2e` request/response) once let
unpermitted players summon; it was removed because its messages never arrived GM-side.
The real cause (found 2026-12-03, fixed in 0.176.1): `system.json` lacked `"socket": true`,
so Foundry relayed NO `system.sr2e` message anywhere — not a host problem. Every player→GM
`gmCall`, the chase writer and Team Karma sync depend on that flag
(`test/manifest-socket.test.mjs` pins it); it is read only at world launch.
See docs/archive/plans/PLAN-summon-placement-movement.md.

## Documentation
A feature isn't done until it's documented for users, with screenshots and (for anything with motion or several
steps) an animated GIF: the GitHub wiki (`../sr2e-foundryvtt.wiki`, its own repo; push it WITH the release that ships
the feature), and a How-To-Guides section for anything that takes the GM or a player more than one step. The wiki's
How-To-Guides.md is the single source for the in-Foundry guides: `npm run gen-guides && npm run build-packs guides`
turns it into the "How-To Guides" journal (SR2E Player Guides pack), copying its images to `assets/guides/`. Never
edit that journal's packs-src JSON by hand.

Plans: a plan in progress lives in `docs/PLAN-<name>.md` (+ `-REVIEW-LOG.md`). Once it ships, `git mv` both to
`docs/archive/plans/` and repoint every reference (code comments cite plan sections, in this repo and the modules).

## Known deferred work
VR2.0 Matrix (optional `matrixRuleset`): parts 1–2 (docs/archive/plans/PLAN-vr2-core.md, docs/archive/plans/PLAN-vr2-part2.md)
and part 3, the rest of the IC (docs/archive/plans/PLAN-vr2-part3.md, `module/vr2ic.mjs`,
`module/rules/vr2ic-rules.mjs`). Part 3 is an EVENT LOG of durable records (`vr2:` on the
decker, `vr2deck:` on the deck item, on IC/hosts), folded by `foldVr2Ic`/`foldDeck`. Facts whose
ORDER matters (attack admission, exits, trace ticks/spoofs, IC crashes, acks, connection ends)
are written ONLY by the world-wide sequencer (`sequencer()`, the active GM's client, `seq`);
players' clients create `request`s. Monitors and IC are changed only there. Under part 3
`matrixMode` is DERIVED from the connection log (`system.vr2Conn`); host sessions carry `conn`.
Optional IC (part 4a/4b) and the utilities (part 5a, docs/archive/plans/PLAN-vr2-part5.md: decker attackers use
`deck:<uuid>@<conn>` keys — parse with `parseAttackerKey`) are done, and so are utility options and programming
(part 5b, docs/archive/plans/PLAN-vr2-part5b.md: act through `activePrograms`/`spendUse`, read counts via `attackSuccesses`).
Vehicle design (docs/archive/plans/PLAN-vehicle-builder.md, in progress): `module/rules/vehicle-design.mjs` is the ONE place the
Rigger 2 design rules live (pure; `designVehicle` + the shared `vehicleCapacity` the data model also calls: usable
cargo/load = gross − design options − every mod). Vehicles store GROSS Cargo/Load. Rulings: Acceleration 2 DP/pt; the
Handling floor binds the final rating incl. Smart Materials; CF fractional. The Workshop
(`module/apps/vehicle-workshop.mjs`, release 3) is the only designer: it saves BASE stats (`designVehicle().baseStats`:
design options only, no mod effect; gross Cargo/Load). EVERY installed mod's effects are derived on top by ONE pass,
`applyModEffects` (customization plan C1, docs/archive/plans/PLAN-vehicle-customization.md), into `VehicleData.effective` — readers
use `effective*`, never the stored stats. Item `custom.state`: "" / "done" installed, "factory" already in the base,
"parts" / "tested" not working yet, "removed" gone. A 0.143.0 design (`design.baseVersion` < 2) is converted by
`module/vehicle-base.mjs`'s pending pass; until then only Armor/Signature are added.
Customizing an existing vehicle (`module/vehicle-customize.mjs`, rules in `module/rules/vehicle-custom.mjs`) is a
REQUEST record on the vehicle (`flags.sr2e.custRequests`): only the active GM ADMITS (re-quoted on the live vehicle,
admitted-undelivered purchases reserved), the REQUESTING client (the payer's usual money writer) charges inside
`moneyQueue(payer)` with the receipt `flags.sr2e.custReceipts.<id>` in the same update, the GM delivers the item with
`_id` = the request id (`keepId`), then `flags.sr2e.custDelivery.<id>` = "delivered". Removal writes "removed" FIRST;
recovery never recreates it. Never charge or create these items any other way. The Workshop and owns only the
mod items flagged `flags.sr2e.designMod`; unflagged mods are customizations it never edits or deletes. Mod stat
effects in design are `VehicleModData.effects` formulas; option steppers read `optionStats` (options only), never the
mod-adjusted stats.
The Rigger 2 Vehicle List (`module/vehicle-list.mjs`, rules `module/rules/vehicle-list-rules.mjs`,
docs/archive/plans/PLAN-vehicle-list.md): the R2 module registers `{rows, identity}` (`CONFIG.SR2E.registerVehicleList`; identity =
compendium source UUID → vehicleId). A `preCreateActor` hook gives an IMPORT (compendiumSource, no duplicateSource, not
stamped `flags.sr2e.r2Stats`) the row's stats + factory items (`reconcileFactory`); the GM's "Rigger 2 stats" window
does the same for world vehicles and unlinked tokens, re-checking each target before it writes. Never touch a vehicle
with `hasDesign` (Workshop or legacy design).
Vehicles in play (`module/vehicle-play.mjs`, rules `module/rules/vehicle-play-rules.mjs`, docs/archive/plans/PLAN-vehicles-phase2.md):
`controllerOf(vehicle)` = the character whose `system.controlledVehicles` holds it (written only by the GM op
`control`). EVERY automated vehicle damage goes through `commitVehicleDamage` (GM op `damage`: the active GM's
per-vehicle queue, receipt at `flags.sr2e.vdmg.<eventId>` or the caller's path; it fires the p.107 crash triggers) —
never `vehicle.update` the monitor directly. Players reach the GM through `gmCall` over the system socket. Control Pool
is spent only on `isPoolClient(actor)` via `spendPool` / `spendPosition` (the actor's pool queue), passed to
`rollSuccessTest` as `paidPoolDice`.
Rigger 2 operations (0.147.0, Part 2a; `isRigger2()` from `module/vehicle-mode.mjs`, rules `module/rules/vehicle-r2-rules.mjs`):
EVERY Stress change goes through the GM op `stress` (receipt `flags.sr2e.vstress.<eventId>`, floor = permanent Stress;
overhauls pass `overhaulSuccesses` so removal is computed on the live value). A Driving Test is resolved ONLY by the GM
op `drivingResolve` (claim + roll + Stress in the vehicle queue). Permanent Stress = the sum of `flags.sr2e.engineStress`
records; only `replaceEngine` (GM op) removes them. Workshop saves that add engine levels write
`flags.sr2e.pendingEngineChecks.<id>` in the same update; `gmEnginePass` resolves them. Speed is never rewritten.
The rigger (Part 2b-1): quality effects key on `system.qualityRule` (derived: the `rule` field, else the pack UUID in
`module/rules/quality-rules.mjs`), read via `actor.qualityValues()`; rigger TN modifiers live in ONE place,
`actor.riggerTnParts(tnContext)`; `_vehicleSkill(vehicle, { mode })` takes the test's control mode (half-cost VCR
defaulting, encephalon chips only when rigged); multi-skill installation rounds commit ONLY through the GM op
`installRound` (`custom.partialId` + `custom.partial.<id>`, failure records `custom.brFails.<testMsgId>`).
Overhead (Part 2b-2, `module/vehicle-overhead.mjs`): EVERY Stress write goes through `stressPatch` (a vitest greps for
`"system.stress":` elsewhere) so `flags.sr2e.overhead.stress` counts the month's increases. Month records change only on
the GM in the vehicle queue; money moves only on the payer's money writer (`moneyWriterFor`) inside its `moneyQueue`,
behind `flags.sr2e.overheadReceipts.<tx>` (a `released` marker aborts a late charge). Quench scopes Month ends with
`only` — never end a month over a world's real vehicles in a test.
The chase (Part 3a, `module/chase.mjs`, reads in `module/chase-state.mjs`, window `module/apps/chase-panel.mjs`):
`flags.sr2e.chase` on a Combat, written ONLY by the active GM's ops; lock order `chase-membership` → `chase:<combatId>`
→ `vdmg:<uuid>` (every vehicle damage commit routes through `setChaseRoute`); never apply Stress/damage while holding a
chase queue. Every roll is one `actions.<aid>` record (rolling → publishing → resolving → done / cancelRequested →
cancelled / stale); pool spends carry receipts (`positionReserve.byTest.<aid>` for DP, `chaseSpend.<aid>` otherwise).
`controllerOf`/`riggedInto` return the chase driver first. EVERY combat's `nextRound` is the staged, resumable
`advanceRound` (`flags.sr2e.roundTransition`, queue `round:<combatId>`): refreshes go through the pool writer with the
receipt `flags.sr2e.poolRefresh = "<combatId>:<round>"`; Initiative is stamped `flags.sr2e.initRound`. Weapon/spell
rolls call `passengerLimit` synchronously first (macros capture targets before their first await).
Vehicle damage (Part 3b, `module/vehicle-damage.mjs`): GM_OPS.damage records follow-ups (`flags.sr2e.vfollow.<fid>`:
rigger feedback, crash) IN THE SAME update as the damage; the GM's delivery posts each card once (`vfollowId` reconcile).
A crash/impact is one record `flags.sr2e.crashes.<cid>` (open → testing → crashed → resisting → resolving → done) whose
rolls are exclusive attempts (GM op `crash`); occupant/feedback resistance is a step on the occupant's writer with
`flags.sr2e.dmgReceipts`; R2 weapon resistance has one durable attempt per event (`flags.sr2e.vresist`, GM op
`vresist`) and commitVehicleDamage(`attempt`) refuses a replaced one (`stale`). Every SR2E card is stamped
`flags.sr2e.vehicleRuleset` at creation. NEVER read keys back from an object after `await doc.update(obj)` (Foundry
mutates it).
Upgrading (p.107, docs/archive/plans/PLAN-vr2-upgrading.md) is a `progStart` with `upgrade: true`, `from` (the current design) and
`design` (the TARGET): the program stays usable meanwhile; a completed upgrade is `pendingUpgrade` until the
sequencer's `progApply` writes it (the ONE write the design lock lets through, tagged `sr2eUpgradeApply`, with the
`flags.sr2e.upgradeApplied` marker). Source code is derived (`hasSource`: not `objectCodeOnly`, or a completed write).
Part 6a-0 (Decoy, Null Operation, Scan Icon; `module/rules/vr2-decoy-rules.mjs`) is done: the live decoy is FOLDED
from `decoy` records + the Decoy card's live verdict (newest successful-or-deleted record only, never a fall-back);
a decoyed IC attack is still admitted (`admit.decoy`) and resolved only by the `decoyHit` handler.
Part 7a (grid topology, setting `vr2Topology`; `module/rules/vr2-grids.mjs` + `module/grids.mjs`) is done: grids are
Host actors with `system.kind`; where a decker is = `currentPlace()` (derived from the live session's `logon.ok`,
never stored); a scope's tally moves via the `flags.sr2e.vr2Tallies` ledger written by `replaceSessions` (ONE update,
`==` forced replacement); every `vr2SystemTest` runs in the per-actor `vr2op:` queue — never call it from inside
that queue. Jackpoint kind/wiring are snapshotted in `connOpen`: read them through `connJackpoint()`.
Part 7b: place changes write durable `flags.sr2e.vr2Moves` entries in the SAME update; `syncMoves` (sequencer) turns
them into seq-ordered `move` facts before passes/ticks/traces, and the fold (`traceLostAt`) ends traces — never write
`traceDead` for grid interest. Ledger entries are written with `vr2Tallies.==<scope>` (nested maps).
Grid topology is complete (7a 0.132.0, 7b 0.133.0, 7c satellites 0.134.0; satlink lock = `flags.sr2e.vr2SatLock`).
Part 6a-1 (frame cores + loading, 0.135.0; `module/rules/vr2-frames.mjs`): a core is a program with `frameCore.kind`;
ALL program derivation goes through `deriveProgram` (vr2-options.mjs), for items and loaded copies alike; loading is
the programming task under `load:` records and the active load is derived from the winning `load:end` payload.
Part 6a-2a (0.136.0; `module/frames.mjs`): a `frame` actor (_id = upload id; loaded copies are locked embedded
programs); uploads/frames are facts on the OWNER's log (uploadOpen/Tick/Done/End, frameHit per card, frameEnd); `ended`,
the monitor and departure are DERIVED (`stateFor`); the sequencer posts frame hit resolutions from receipts.
Part 6a-2b (0.137.0): commands run through the SAME `systemTestNow`/`attackOnce`/`vr2Maneuver`/`vr2ScanIcon` with a
`ctx = { frame }` — the decker (commander) rolls and owns the session/tally/action, the frame (icon) supplies copies,
attributes and maneuver state; cards carry `icon` (System Tests) or `attackerType: "frame"` + `commanderUuid/Session`
(attacks; key = the commander's). A decker's own action calls `ownAction` (ends decoy frames via the sequencer); an IC
attack on a decker with an open decoy frame is rolled by the GM after `flush()`.
Part 6a-2c (0.138.0): a SMART frame acts as itself — `ctx = { frame, smart: true }` with the FRAME as the actor (DINAB =
Computer, no pools), its OWN session/tally (`flags.sr2e.vr2Session`, created with it), attacker key `frame:<uuid>@<upload>`
(`isActorKey`/`attackerEnded`). Requests about a frame go on its OWNER's log (frames have no pass); combat joining is
two receipts (frameJoining → combatant `_id` = upload id → frameJoined), never re-added after.
Part 6b (0.139.0): an SK is a frame actor of `kind: "sk"` (GM-run, `_id` = its incarnation id, no owner): its facts are
on ITSELF (`factsOf`), written only by the sequencer; where it is = its `sk-move` facts, completed IN ORDER by the
idempotent `skPass` (moves, pool items, tar, wear/resolutions, crash cleanup); `vr2Session` is its current or
attempting session, failed-attempt sessions stashed in `flags.sr2e.skSessions`; one seq-ordered `skCondition` fold
(full repairs sit at their move's seq). Pool allocations are `sk-alloc:<rev>` facts with item ids, materialized by
`reconcileSkItems` (item locks bypassed only with `sr2eSkPool`).
Part 6c (0.140.0; `module/command-sets.mjs`): a command set is facts on its HOST (csOpen / csStep / csSteps / csMark),
folded by `csState`; a step is SETTLED by request, bound to the set's original connection and session, its verdict
frozen then; a program set's upload is 0.136.0's `uploadOpen` with `snapshot.kind: "commandSet"` (it makes no actor),
and `reconcileOwner` opens its set. Remaining VR2.0: the upgrading plan (docs/archive/plans/PLAN-vr2-upgrading.md).
Remaining deferred (was): command sets (6c) — each needs its own Codex-reviewed plan meeting the
requirements in docs/archive/plans/PLAN-vr2-part6-frames.md.
The success-test TN/dice breakdown is localized (`SR2E.Roll.*`), and so is every roll
label (`SR2E.RollLabel.*` via `RL()`/`AL()` from `module/util/roll-label.mjs`, 0.116.1–2;
`test/roll-labels.test.mjs` fails on a key missing from lang/en.json). Still English:
the modifier fragments callers pass in (`modParts`, `env.source`). New labels use `RL()`.

Money (0.117.0, docs/archive/plans/PLAN-money-queue-and-eye-accessories.md): every write to a
character's nuyen or `paid` provenance goes through `moneyQueue(actor, fn)` in
`module/money.mjs` with checked writes (`updated`/`applyUpdate`/`created`/`deleted`/
`adjustNuyen`). Never await a moneyQueue entry from inside another for the same actor.
A Rating/Grade change on a bought item is vetoed in preUpdateItem and re-issued from
the queue (`repriceQueued`); tests wait on `game.sr2e.moneySettled(actor)`.

Astral is implemented: astralState (none/perceiving/projecting) with
Astral Reaction +15 initiative when projecting; rollAstralAttack /
rollAstralResistance (Sorcery attack, Charisma damage, Willpower resist,
repercussion onto the physical monitor). Spell Defense + combat-spell
Resist Spell cards also landed.

Conjuring is implemented: SR2EActor#rollConjuring (Conjuring skill +
totem bonus vs TN=Force, no Magic Pool; Charisma drain per the Conjuring
Drain Table) creates and links a Spirit actor via CharacterData
boundSpirits. The spirit sheet has services/power-use/manifest-attack.

Injury Modifier exemption: rollSuccessTest takes options.isResistance to
suppress the wound penalty (NOT the sustain penalty) on damage- and
drain-resistance tests, which the book exempts from the Injury Modifier
(p.112). Passed by rollDamageResistance, vehicle/crash resist, spell
drain, and conjuring drain. Active tests still take the wound penalty.

Opposed melee is implemented: the attack card (flags.sr2e.melee) carries
Defend/Undefended buttons; SR2EActor#rollMeleeDefense resolves the
exchange (ties favour the attacker, winner stages damage by net/2, a
winning defender strikes back with their own weapon).

Initiative passes are implemented in `module/documents/combat.mjs`
(SR2ECombat): "next turn" costs the current actor 10 Initiative and jumps
to the highest remaining total; new rounds re-roll everyone.

## Damage and drugs
All character, NPC and spirit damage is committed by `commitDamage` in
`module/drugs.mjs` (`applyDamage` calls it): Kamikaze absorption, Hyper
overload, the monitors and a caller's own marker (`extra`) land in ONE update,
in a `damage:<uuid>` queue. Never call `applyDamage` from inside that queue.
Drug TN penalties come from `options.tnContext` on `rollSuccessTest`
(`rollSkillTest` derives it); a new skill or attack roll that calls
`rollSuccessTest` directly must pass one. See docs/archive/plans/PLAN-drugs-full.md.
A step that must happen ONCE across clients (any device or user may run it) is claimed with
`once(actor, key)` (`module/claims.mjs`): the server rejects a second embedded create of the
same deterministic id. A world-document create with `keepId` REPLACES instead, so never use a
ChatMessage id as a dedupe. A dose's steps run only on the holder of its claim; others are
PENDING (the settle barrier holds), and the GM can force-finish a stuck one from the sheet.
The markers are hidden disabled ActiveEffects (`flags.sr2e.claim`): tests that count
`actor.effects` must exclude them. See docs/archive/plans/PLAN-same-user-writers.md.

## Cyberlimbs
Limb identity (type, side, coverage) and limb-option kind come ONLY from
`module/rules/limb-rules.mjs`: an explicit field (`limbType`, `side`, `limbOptionKind`),
then the item's `flags.sr2e.rule`, then the known-compendium-source table, else
unclassified. Never read item names. `limbIdentity` is derived every preparation
(never stored). `limbModel` derives orphans and conflicts; nothing rewrites links (a
drop blanks a dropped option's link). Phase-3 rules must use `forSideRules` /
`forLimbRules` (unknown sides never guessed; overlaps never double-counted).
See docs/archive/plans/PLAN-cybertechnology-phase2.md.
The RULES (`module/rules/limb-stats.mjs`, Phase 3) read only that model: one counted
option per kind per limb (`selectOptions`). CharacterData clears and rebuilds
`system.limbs` and every item's `limbEssence` marker each pass; the averages replace
Strength/Quickness only while a full cyber limb holds a position. NPCs get no limb
rules (their stats are printed). Placement facts (`limbSurcharge`, `limbAdjacent`) are
RECORDED by the preUpdateItem placement hook on the option's own link change, never
inferred from siblings; rollback passes `sr2eKeepPlacementFacts`. The coordination TN
lives in `testTnModifiers` only. See docs/archive/plans/PLAN-cybertechnology-phase3.md.
Phase 3b (`module/rules/ware-rules.mjs`): ware identity is `wareRule(flags, source)`
(rule flag → legacy adrenalPump flag → source uuid), never names. The PHYSICAL limb
model (`physicalLimbs(sourcesOf(items))`, source-only, ignores implant failure) drives
the pump/suprathyroid efficiency, the muscle discount and articulation positions. The
actor clears `limbDiscount` on every cyberware/bioware item first, then reassigns it.
Prices take the single-eye and muscle factors ONLY in `itemBaseCost` via `wareCtx`
(the stored `cost` is never discounted), so every caller (drop, purchase hook,
chargen, surgery) must pass `wareCtx`. Social values are always derived;
the `cyberSocial` setting gates only showing and applying them. See
docs/archive/plans/PLAN-cybertechnology-phase3b.md.
Phase 4 (`module/mbw.mjs`, `module/rules/mbw-rules.mjs`): move-by-wire complications are
an APPEND-ONLY log of durable deterministic-id records (`recordEvent` in claims.mjs:
`flags.sr2e.claim.durable`, never pruned), folded by `foldMbw`. NEVER store derived
complication state. Undo is a `void` record (only GM-made records are voidable). Only
the active GM's `reconcile` writes `install`/`remove` lifecycle records; every GM action
records one event after checking admission. CCSS losses are DERIVED in
`_naturalAttribute` (floor 1), and DL4 Intelligence 0 is an explicit override. Seizure
damage is admitted by `once()` and receipted in `commitDamage`'s same update (`extra` +
`skipIf`, `source: "seizure"`). Move-by-wire's printed attributeMods are final (the
Phase 1 provisional values match p.39). See docs/archive/plans/PLAN-cybertechnology-phase4.md.
Phase 5 (`module/cyberdamage.mjs`, optional `cyberDamage`): GM-EDITABLE state, NOT an event
log: cyberware `conditions[]`, `skinMissed`, `skinLoss`, and the character's
`flags.sr2e.scars`. One wound card per commit receipt (`once`), with its snapshot persisted
in the message flags. Each action resolves on its own, Apply refuses a changed snapshot,
and scars carry stable ids. A skin loss clamps only dermal plating/sheathing Body. See
docs/archive/plans/PLAN-cybertechnology-phase5.md.
Phase 6 (`module/cybermancy.mjs`, `module/rules/cym-rules.mjs`, optional `cybermancy`): an
event log like Phase 4 (`cym:*` records, folded by `foldCym`), never stored state.
`essence.signed` is derived for every character after ALL losses, and only cybermantic
characters (an op-done on record) get `system.cym`. Every consequence reads
`neg = max(0, −signed)`. The operation is a claimed transaction (`cym:apply:<opId>:<n>`):
the charge with its receipt, then items with deterministic ids, then op-done. Resume
and Cancel share the claim. Lethal records are never voidable (`revive` corrects them).
A character's own RAW roll must use `characterTN` (CDS +3); `testTnModifiers` adds it
even under a `tnPolicy`. Healing out of overflow writes `flags.sr2e.cymCare` in the
healing update itself. See docs/archive/plans/PLAN-cybertechnology-phase6.md.

## Substance ledger (addiction)
Substance use is an append-only event log per actor (`flags.sr2e.substanceLog`),
folded by `module/rules/substances.mjs` at the substance clock
(`flags.sr2e.substanceClock`, advanced only by the active GM on world-time
changes). NEVER store derived addiction state; add an event type and fold it.
Doses commit on the drug item (quantity + stored plan) and finish from that
plan (`completeDose`/`resumeDoses`), each step receipted. Implants: always
check `workingImplant(actor, item)` (Kamikaze can burn them out), never just
`system.installed`. Tests must scope clock advances (`advanceSubstanceClock(t,
{only})`), never fire `updateWorldTime` with invented times at every ledger.
See docs/archive/plans/PLAN-addiction.md.

## Astral walls and forms
`module/astral-walls.mjs` subclasses the registered MOVE polygon backend
(`CONFIG.Canvas.polygonBackends.move`): tokens on the astral plane
(`isOnAstralPlane`: `flags.sr2e.astralForm` or `astralOnly`, NEVER the actor's
astralState) skip ordinary walls. They're stopped by walls flagged
`flags.sr2e.astralBarrier` (living / fab via core rules; ward regardless of its
physical move). Pure decisions are in `module/rules/astral-rules.mjs`.
`module/astral-forms.mjs` creates and removes projection forms on the ACTIVE GM
only (players lack TOKEN_CREATE; no socket), via a debounced per-scene
desired-state reconcile (`desiredForms`). Duplicates converge on the lowest id.
Walls only redraw while their layer is shown, and nothing redraws in a hidden
tab: Quench tests call `applyRenderFlags()` themselves.
Fat bacteria (`module/fab.mjs`) is a `fatBacteria` RegionBehavior. Its reveal
records are validated live, against the behaviour's UV epoch and the token's exit
generation.
**Movement limiter contract:** charge `movement.passed` (what this update
travels), validate `passed + pending`. Foundry splits a move at regions whose
behaviours listen for enter/exit, and each resumed stretch fires preMoveToken
again.
See docs/archive/plans/PLAN-astral-barriers.md.

## Mobile companion mode
`module/companion/` (+ pure decisions in `module/rules/companion-rules.mjs`): a touch
device below Foundry's 1024×768 minimum gets `body.sr2e-companion`, `core.noCanvas`
switched on at `setup` (settings exist from there; the canvas starts after it), one
guarded reload, and `SR2ECompanionApp` instead of the desktop interface. The choice is
per device in localStorage (`sr2e.companion*`), never a world setting. Everything is
scoped to `body.sr2e-companion`; the CSS hides every direct child of `<body>` except
the app, dialogs and notifications, because other modules add floating panels there.
`SR2ECompanionApp` registers the sheets' `SHARED_ACTIONS` and exposes `document`, so
its buttons run the desktop handlers unchanged: give a row `data-item-id` and the
button the same `data-action` as the sheet. Never re-implement a roll for the
companion. A template part must render ONE root element. Same-user devices never see each other's
targets (Foundry drops a user's own `userActivity`), so targets are shared through
the User document. Order comes from the SERVER: every map applies the stored record,
its own echoes included, and never compares device clocks. Phone picks go through
`updateSharedTargets` (a queue). See docs/archive/plans/PLAN-companion.md.
A user already online can't pick themselves on Foundry's join page (only the page
blocks it, not the server), so `companion-join.html` in the system root posts to
`/join` itself; the computer's Settings → **Open on phone** QR links to it. Treat the
page's URL fragment as hostile (textContent only). See docs/archive/plans/PLAN-companion-join.md.

## Matrix jackpoints
`module/jackpoints.mjs` (+ pure decisions in `module/rules/jackpoint-rules.mjs`):
a `jackpoint` Region Behaviour (declared in system.json `documentTypes` — adding
a type there needs a Foundry SERVER restart), sessions as keyed records in
`flags.sr2e.matrixSessions` (a client deletes only its own key; the active GM the
rest), and a per-TAB view record in sessionStorage. EVERY `matrixMode` change on
the driving client goes through `matrixQueue(actor, …)` — the sheet toggle and
dump shock do; any new path must too. Reconciliation runs via
`scheduleReconcile`, never directly. Never `await canvas.animatePan` (it never
resolves in a hidden tab). See docs/archive/plans/PLAN-matrix-jackpoints.md.
Persona tokens (`module/persona-tokens.mjs`, docs/archive/plans/PLAN-matrix-persona-tokens.md) are the
astral-forms pattern: only the active GM's client creates/deletes `personaManaged` tokens,
from `desiredPersonas` re-derived before every write; hand-placed personas are never touched.
"Usable" is ONE predicate (`personaUsable`). `scheduleReconcile` schedules them OUTSIDE the
Matrix queue (a jack-in on the GM's own client holds that queue while it waits for the token).
Sessions snapshot `destRegion`; `sessionValid` checks it.

## Healing on the game clock
`module/healing-clock.mjs` (+ pure `module/rules/healing-clock-rules.mjs`, docs/archive/plans/PLAN-healing-clock.md):
with Calendaria active and `healingClock` on, healing courses and bleeding run on world time. State
lives at `flags.sr2e.healClock.<stateKey(actor.uuid)>` (keyed by the OWNING actor, so token actors
never read inherited state). A `preUpdateActor` hook keeps per-column revisions, `restGen`, wound and
bleeding episodes in the SAME update as any monitor change; the clock's own writes pass the
`sr2eClock` option and decide their state themselves. Completions and ticks are absolute writes,
fenced by revision / claimed cursor. Any treatment settles first (`reconcileHealing` returns false
while another device holds the bleeding — then refuse). Never call `reconcileHealing` from inside a
`damage:<uuid>` queue entry (it queues itself — deadlock). Tests inject `now` and force the gate
with `testSeam.force`; never advance world time.

## Permanent damage from Deadly wounds
`module/permanent-damage.mjs` (+ `module/rules/permanent-damage-rules.mjs`, docs/archive/plans/PLAN-deadly-permanent-damage.md):
episode state at `flags.sr2e.permDmg.<permKey(uuid)>` kept by a `preUpdateActor` hook; each episode's
outcome is a durable `recordEvent` (`permdmg:<uuid>:<g>:<attempt>`, voids `permdmg-void:…`) and
EVERYTHING else (attribute loss, healing multipliers, doctor requirement, pending) is derived from
the non-void records of THIS actor's uuid. No Karma on the roll (a losing publish must cost nothing).
Natural ratings for medical tests come from `system.naturalAttrs`; after creation the racial maximum
no longer clamps (p.192: Good Karma may exceed it).

## NPC Essence
`NPCData.essence` has no upper bound (critters print 2D6 / 8; Essence Drain's cap is per creature
type, core p.217 — the GM's). Foundry 13 CLAMPS an out-of-range NumberField on construction instead
of rejecting it, so a schema `max` silently rewrites stat blocks; never re-add one. The NPC sheet's
Essence input has its own save guard (blank → no save) in actor-sheet.mjs. docs/archive/plans/PLAN-npc-essence.md.

## Spirit attacks and totem groups
A spirit's manifest attack comes ONLY from `spiritAttackSummary(sys)` (rules/sr2e-rules.mjs) —
rollSpiritAttack and the sheet tooltip both use it; a profile's `attack.power` is "force" (default)
or "strength". Totem conjuring dice come ONLY from `totemConjuringBonus` (explicit domain → group →
inherited best member, never summed), used for both the Conjuring and Drain pools. Content modules
add spirit types by extending CONFIG at `init` (world documents are prepared before `setup`).
docs/archive/plans/PLAN-ancestor-spirit.md.

## Second-hand cyberware
SSC p.100 + Cybertechnology p.42 (docs/archive/plans/PLAN-secondhand-cyberware.md, Codex-approved round 4).
`system.secondhand` is a CONDITION on standard/alpha/beta (never delta: `cyberSecondhand` ignores
it there and `preUpdateItem` refuses the transition), priced ×.5 in `itemBaseCost` after the grade.
Bioware keeps its own `secondhand` GRADE (Shadowtech p.12). The Resistance Test lives in
module/secondhand.mjs: `tnPolicy: "equipment"` (zeroes every character modifier — a new modifier
must opt in or out) and `rerollCostPerDie` (read by `karmaRerollCost`). Failure is settled by the
GM through a `closesTests` message that is also the retry record (`applied`). `secondhandDead`
gates a failed part's mods in actor-data; cyberlimbs and limb options are excluded (reminder only).

## Shapeshifters
Companion pp.36–38 + core pp.227–229 (docs/archive/plans/PLAN-shapeshifters.md; Codex plan rounds 1–5). Pure rules in
`module/rules/shapeshift-rules.mjs`, the rest in `module/shapeshift.mjs`. A character is a shapeshifter by
`race === "shapeshifter"` + `shapeshifter.species`; its form modifiers are a NATURAL term added after the base
cap in `_naturalAttribute` (never in `.racial`, never in `naturalInfo` — advancement prices off base). NPC forms
are absolute stat blocks set in `NPCData.prepareBaseData` (before Active Effects). State lives at
`flags.sr2e.shift.<shiftKey(uuid)>`; ONE preUpdateActor hook keeps the Physical damage buckets and opens death
checks in the same update as any Physical change. Damage writers name their source via `commitDamage`'s
`source` ("bane", "drain") → `options.sr2eDamage`; a new drain path must pass `source: "drain"`. Every weapon
eligibility check goes through `weaponUsable`. Regeneration ticks: GM clients on a round increase, each
combatant's cursor advance claimed by its starting point. Death results are `recordEvent` records applied
idempotently (fenced by id + rev + pending).

