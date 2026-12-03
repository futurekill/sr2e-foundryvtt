/**
 * Shadowrun 2nd Edition Game System for Foundry Virtual Tabletop (V13)
 * Based on Shadowrun Second Edition (FASA 7901)
 *
 * @module sr2e
 */

// Configuration
import { registerR2Options } from "./vehicle-mode.mjs";
import { awardNuyenDialog } from "./award-nuyen.mjs";
import { registerShapeshifters, shiftForm, regenerateMinutes, resolveDeath, clearDeath, deathMagicLoss } from "./shapeshift.mjs";
import { firstTarget, registerTargetSync } from "./targeting.mjs";
import { SR2E } from "./config.mjs";

// Data Models
import * as dataModels from "./data/_index.mjs";

// Document Classes
import * as documents from "./documents/_index.mjs";
import { SR2ECombatant } from "./documents/combatant.mjs";
import { meleeUndefended } from "./documents/actor.mjs";
import { renderManipDamageCard, isManipCardResolved, renderRangedDamageCard, renderMeleeAttackCard, renderBlastLauncher, renderSpreadLauncher, renderHealingCard } from "./documents/item.mjs";
import { detachElementalHolder, countTurnFromCard } from "./elementals.mjs";
import { promptForCanvasPoint } from "./placement.mjs";
import { promptGrant, grantSpellDefense } from "./spell-defense.mjs";
import { promptAstralOptions, astralDefend, astralUndefended, astralResist, astralAttack, isCardResolved } from "./astral-combat.mjs";
import { SR2ECombat } from "./documents/combat.mjs";
import { registerSpellEffectHooks, wireSpellEffectButtons } from "./spell-effects.mjs";
import { registerNatureSpiritSettings, registerNatureSpiritHooks, natureSpiritsDepart } from "./nature-spirits.mjs";
import { wireRitualButtons, startRitual } from "./ritual.mjs";
import { registerSpiritServiceHooks } from "./spirit-services.mjs";
import { registerDrugHooks, wireDrugButtons, workingImplant } from "./drugs.mjs";
import { wireAdeptPowerButtons, registerAdeptPowerHooks } from "./adept-powers.mjs";
import { registerCalendariaSettings, registerCalendariaHooks } from "./calendaria.mjs";
import { registerHealingClockSettings, registerHealingClockHooks } from "./healing-clock.mjs";
import { registerTreatmentHooks, wireTreatmentButtons } from "./treatment.mjs";
import { registerServerClock } from "./server-clock.mjs";
import { registerPermanentDamage } from "./permanent-damage.mjs";
import { registerBiowareDamage } from "./bioware-damage.mjs";
import { registerJackpointBehavior, registerJackpointHooks } from "./jackpoints.mjs";
import { registerAstralWalls, registerAstralWallHooks } from "./astral-walls.mjs";
import { registerNetHooks, wireNetButtons, renderNetCard } from "./nets.mjs";
import { renderVR2MatrixCard, renderManeuverCard, wireVR2Buttons, vr2Ready } from "./vr2.mjs";
import { isVR2, utilityOptionsOn } from "./vr2-mode.mjs";
import { createArea, areaDocs, deleteAreas, areaShape, allAreaDocs, cleanupDocs, canCreateArea } from "./areas.mjs";
import { registerAstralFormHooks } from "./astral-forms.mjs";
import { registerPersonaTokenHooks } from "./persona-tokens.mjs";
import { registerGridHooks } from "./grids.mjs";
import { registerFrameHooks } from "./frames.mjs";
import { registerCommandSetHooks } from "./command-sets.mjs";
import { registerVehicleWorkshop, openVehicleWorkshop } from "./apps/vehicle-workshop.mjs";
import { registerVehicleBase, convertVehicleBases, reapplyDesign, keepAsEdited } from "./vehicle-base.mjs";
import { registerVehicleCustomize } from "./vehicle-customize.mjs";
import { registerVehicleList, openVehicleListUpdate } from "./vehicle-list.mjs";
import { registerVehicleOverhead } from "./vehicle-overhead.mjs";
import { registerFabBehavior, registerFabHooks } from "./fab.mjs";
import { registerCompanion } from "./companion/boot.mjs";
import { registerPhoneLink } from "./companion/phone-link.mjs";

// Sheets
import {
  SR2ECharacterSheet,
  SR2ENPCSheet,
  SR2EVehicleSheet,
  SR2ESpiritSheet,
  SR2EICSheet,
  SR2EHostSheet,
  SR2EFrameSheet,
  chargenBudgetOf
} from "./sheets/actor-sheet.mjs";
import { SR2EItemSheet } from "./sheets/item-sheet.mjs";
import { rollWeaponInteractive } from "./sheets/sheet-actions.mjs";

// Helpers
import { preloadTemplates } from "./helpers/templates.mjs";
import { registerHandlebarsHelpers } from "./helpers/handlebars.mjs";

// Migrations
import { migrateAndReport, UNARMED_STRIKE_DATA } from "./migrations.mjs";
import "./integrations.mjs";  // Dice So Nice + Token Magic FX (optional)
import { sfxFlags } from "./sfx.mjs";   // combat sounds on chat messages
import { SFX_KEYS } from "./sfx-manifest.mjs";
import { blastSound } from "./rules/combat-sound-rules.mjs";
import "./banter.mjs";        // Shadowtalk banter on chat cards + sheet header
import "./astral.mjs";        // Astral-only token visibility (SR2E p.145)
import { registerMovementLimit } from "./movement.mjs";  // In-combat movement cap (SR2E p.83)
import { injectPhaseSeq, enqueueAttack } from "./engagement.mjs";
import { proportionalRefund } from "./rules/sr2e-rules.mjs";
import { rowsPaid } from "./rules/ware-rules.mjs";
import { spellDamageType } from "./rules/spell-rules.mjs";
import { wireCombatSpellButtons, refundLateGrants, renderSpellResistCard as renderCombatSpellCard, renderRamCard } from "./combat-spells.mjs";
import { moneyQueue, updated, applyUpdate, adjustNuyen, adjustNuyenQueued, settingSet, created as createdDocs, deleted as deletedDocs, saleQuote, payAwards } from "./money.mjs";
import { placementFacts } from "./rules/limb-stats.mjs";
import { wareCtx } from "./rules/ware-rules.mjs";
import { registerMbwHooks } from "./mbw.mjs";
import { registerVr2IcHooks } from "./vr2ic.mjs";
import { registerCyberDamageHooks } from "./cyberdamage.mjs";
import { registerCybermancyHooks, reconcileAllCym, unfinishedCymImplant } from "./cybermancy.mjs";
import { settleSecondhandTest, decorateSettleButton } from "./secondhand.mjs";
import { isAntiVehicleOrdnance, blastFalloffRate, blastPowerAtRange, blastRadius, smokeCloudRadius, netToSteps, CALLED_SHOT_STEPS, testTotalSuccesses, stageLevel, scatterProfile, scatterDistance, scatterBearing, shotgunSpread, itemBaseCost, streetPrice, ratedStreetIndex, blocksChargenReopen, ammoStacks, REPAIRABLE_IMPLANT_FIELDS, repairedFieldValue, allocateNuyen, normalisedFocusSpent, skillTiersFromAllocation, validateSkillAllocation, allocationFromLegacyRating, staleSubRatingRepair, startingMoney } from "./rules/sr2e-rules.mjs";
import { registerSR2EQuenchTests } from "./quench/sr2e-quench.mjs";
import { programmingState, loadingState, pendingUpgrade, registerProgrammingHandlers, designOf } from "./programming.mjs";
import { activeOptions } from "./rules/vr2-options.mjs";
import { onVehicleSocket, bindVehicleCardButtons, mayResistFor } from "./vehicle-play.mjs";
import { registerChase, onChaseSocket, bindChaseCard } from "./chase.mjs";
import { registerChasePanel } from "./apps/chase-panel.mjs";
import { registerVehicleDamage, bindVehicleDamageCard } from "./vehicle-damage.mjs";
import { registerRigDump, bindRigDumpCard } from "./rig-dump.mjs";
import { registerEw, bindEwCard } from "./ew.mjs";
import { registerContest, registerContestSetting, bindContestCard } from "./ew-contest.mjs";
import { registerVehicleOps } from "./vehicle-ops.mjs";
import { registerLearningPool, bindLearningCard } from "./learning-pool.mjs";
import { registerVehicleSensors } from "./vehicle-sensors.mjs";
import { registerAmmoQueue } from "./vehicle-ammo.mjs";
import { registerMissiles } from "./vehicle-missiles.mjs";
import { registerIndirect } from "./vehicle-indirect.mjs";
import { registerHiddenStress, revealHiddenStress, hiddenStressLeft } from "./vehicle-quality.mjs";
import { registerFuel } from "./vehicle-fuel.mjs";
import { registerSubsystems } from "./vehicle-subsystems.mjs";
import { registerRcNet } from "./rc-net.mjs";
import { registerOptempo } from "./vehicle-optempo.mjs";

/**
 * Delete every world document a Quench run leaves behind. Quench doesn't clean
 * up documents the batches create; ours are all named with a "Quench" prefix,
 * so this sweeps them from every world collection. Run `game.sr2e.cleanupQuench()`
 * (GM only) from the console after testing.
 * @returns {Promise<number>} how many documents were deleted
 */
async function cleanupQuench() {
  if (!game.user.isGM) { ui.notifications?.warn("cleanupQuench: GM only"); return 0; }
  const collections = [game.actors, game.items, game.scenes, game.journal,
    game.macros, game.tables, game.playlists, game.cards, game.messages, game.combats];
  // Chat messages have no name: a test's card is spoken by a "Quench …" actor, or (blast and
  // spread cards) has no speaker actor and names a "Quench …" document in its text.
  const isQuench = (d) => d instanceof ChatMessage
    ? (d.speaker?.alias ?? "").startsWith("Quench") || (!game.actors.get(d.speaker?.actor) && /\bQuench [A-Z]/.test(d.content ?? ""))
    : (d.name ?? "").startsWith("Quench");
  let total = 0;
  for (const coll of collections) {
    if (!coll) continue;
    const ids = coll.filter(isQuench).map(d => d.id);
    if (ids.length) { await coll.documentClass.deleteDocuments(ids); total += ids.length; }
  }
  ui.notifications?.info(`cleanupQuench: removed ${total} leftover document(s).`);
  return total;
}

/**
 * Re-freeze Concentrations and Specializations that 0.92.0 never froze (p.70).
 *
 * 0.92.0's migration was disabled by a guard that could never be false, so it
 * never wrote the frozen tiers. The old model DERIVED them on every preparation
 * and displayed general+2 / general+4; with nothing deriving and nothing frozen,
 * those skills fell back to whatever storage held and characters quietly lost
 * dice. This restores the numbers that were being displayed.
 *
 * Candidates are sub-ratings at or below their general skill. That is not where
 * a purchase LANDS — chargen puts a Concentration at general+2 and a later one
 * at general+1 (p.191) — but it can arise legitimately afterwards, because
 * finalized tiers advance independently: buy Pistols 5 on Firearms 4, then raise
 * Firearms past it, and the result is indistinguishable from damage. That is
 * exactly why this is a GM decision and not part of the migration.
 *
 * Run `game.sr2e.repairSubRatings()` to preview, then `{ apply: true }`.
 *
 * @param {{apply?: boolean}} [options] - apply:false (default) reports only
 * @returns {Promise<{scanned:number, repaired:number, changes:object[]}>}
 */
async function repairSubRatings({ apply = false } = {}) {
  if (!game.user.isGM) {
    ui.notifications?.warn(game.i18n.localize("SR2E.Repair.GMOnly"));
    return { scanned: 0, repaired: 0, changes: [] };
  }
  let scanned = 0;
  const changes = [];
  // World actors plus unlinked token actors on EVERY scene — their deltas hold
  // their own copies and are damaged the same way. Scoping this to the viewed
  // canvas would leave candidates the migration reported permanently
  // unreachable unless the GM activated each scene in turn.
  const actors = [...game.actors];
  for (const scene of game.scenes) {
    for (const token of scene.tokens) {
      if (token.actorLink || !token.actor) continue;
      actors.push(token.actor);
    }
  }

  // Record one proposed change and return the update keys for it.
  const propose = (owner, item, fix) => {
    const u = {};
    for (const tier of ["concentration", "specialization"]) {
      if (fix[tier] === undefined) continue;
      changes.push({ actor: owner, skill: item.name, tier: item.system[tier].name,
                     from: item.system[tier].rating, to: fix[tier] });
      u[`system.${tier}.rating`] = fix[tier];
    }
    return u;
  };

  // World skill items. The migration reports these alongside embedded ones, so
  // leaving them out would name candidates this command could never reach.
  for (const item of game.items) {
    if (item.type !== "skill") continue;
    scanned++;
    const fix = staleSubRatingRepair(item.system);
    if (!fix) continue;
    const u = propose("(world item)", item, fix);
    if (apply) await item.update(u);
  }

  for (const actor of actors) {
    const updates = [];
    for (const item of actor.items) {
      if (item.type !== "skill") continue;
      scanned++;
      const fix = staleSubRatingRepair(item.system);
      if (!fix) continue;
      updates.push({ _id: item.id, ...propose(actor.name, item, fix) });
    }
    if (apply && updates.length) await actor.updateEmbeddedDocuments("Item", updates);
  }

  const lines = changes.map(c => `  ${c.actor} / ${c.skill} — ${c.tier}: ${c.from} -> ${c.to}`);
  console.log(`SR2E | repairSubRatings (${apply ? "APPLIED" : "preview"}): `
    + `${changes.length} of ${scanned} skills\n${lines.join("\n")}`);
  ui.notifications?.info(apply
    ? `Re-froze ${changes.length} sub-rating(s) — see the console for the list.`
    : `${changes.length} sub-rating(s) would change. Console has the list; `
      + `re-run with { apply: true } to write them.`);
  return { scanned, repaired: apply ? changes.length : 0, changes };
}

/**
 * Re-stamp system-owned mechanical fields onto stale embedded implants.
 *
 * Foundry copies a compendium item onto a character at drag time and never
 * updates that copy, so an implant installed before a field existed keeps the
 * schema default forever and its feature silently does nothing — bone lacing
 * that never reaches the fists (unarmedPowerBonus 0), Enhanced Articulation with
 * no +1 die (activeSkillDice 0). This walks every character's cyberware/bioware,
 * resolves each item's compendium source, and — for the whitelist in
 * REPAIRABLE_IMPLANT_FIELDS only — fills a field that still holds its default
 * from the current compendium value.
 *
 * Safe by construction (see `repairedFieldValue`): it only ever writes a field
 * the character hasn't touched, and only from a resolved source, so it can't
 * clobber a GM's edits or invent values. Items with no resolvable source are
 * reported and skipped. Dry-run by default.
 *
 * Run `game.sr2e.repairStaleImplants()` to preview, then `{ apply: true }`.
 *
 * @param {{apply?: boolean}} [options] - apply:false (default) reports only
 * @returns {Promise<{scanned:number, repaired:number, noSource:number, changes:object[]}>}
 */
async function repairStaleImplants({ apply = false } = {}) {
  if (!game.user.isGM) { ui.notifications?.warn(game.i18n.localize("SR2E.Repair.GMOnly")); return { scanned: 0, repaired: 0, noSource: 0, changes: [] }; }

  // Group the whitelist by item type for a quick per-item lookup.
  const byType = {};
  for (const [type, field, dflt] of REPAIRABLE_IMPLANT_FIELDS) {
    (byType[type] ??= []).push({ field, dflt });
  }

  // Resolve a compendium source once per UUID — many characters share an item.
  const sourceCache = new Map();
  const resolveSource = async (item) => {
    const uuid = item._stats?.compendiumSource;
    if (uuid) {
      if (!sourceCache.has(uuid)) {
        try { sourceCache.set(uuid, await fromUuid(uuid)); } catch { sourceCache.set(uuid, null); }
      }
      if (sourceCache.get(uuid)) return sourceCache.get(uuid);
    }
    // Fallback: exact name+type match across item compendia. Exact name isn't
    // identity, so require EXACTLY ONE match in the entire estate — a second hit
    // anywhere (another pack, or a duplicate inside one pack) makes it ambiguous
    // and we skip rather than risk sourcing from the wrong catalog item (Codex).
    const key = `${item.type}:${item.name}`;
    if (!sourceCache.has(key)) {
      const hits = [];
      for (const pack of game.packs) {
        if (pack.documentName !== "Item") continue;
        for (const e of pack.index) {
          if (e.type === item.type && e.name === item.name) hits.push({ pack, id: e._id });
        }
      }
      sourceCache.set(key, hits.length === 1 ? await hits[0].pack.getDocument(hits[0].id) : null);
    }
    return sourceCache.get(key);
  };

  const changes = [];
  let scanned = 0, noSource = 0;
  for (const actor of game.actors) {
    const perItem = [];
    for (const item of actor.items) {
      const fields = byType[item.type];
      if (!fields) continue;
      scanned++;
      const source = await resolveSource(item);
      if (!source) { noSource++; continue; }
      const update = { _id: item.id };
      const touched = [];
      for (const { field, dflt } of fields) {
        const next = repairedFieldValue(item.system[field], source.system?.[field], dflt);
        if (next !== null) { update[`system.${field}`] = next; touched.push({ field, from: item.system[field], to: next }); }
      }
      if (touched.length) {
        perItem.push(update);
        changes.push({ actor: actor.name, item: item.name, fields: touched });
      }
    }
    if (perItem.length && apply) {
      await actor.updateEmbeddedDocuments("Item", perItem, { sr2eNoCharge: true });
    }
  }

  const fieldCount = changes.reduce((n, c) => n + c.fields.length, 0);
  const summary = changes.map((c) => `${c.actor} · ${c.item}: ${c.fields.map((f) => `${f.field} ${f.from}→${f.to}`).join(", ")}`);
  if (!changes.length) {
    ui.notifications?.info(game.i18n.format("SR2E.Repair.Nothing", { scanned, noSource }));
  } else if (apply) {
    ui.notifications?.info(game.i18n.format("SR2E.Repair.Applied", { count: fieldCount }));
    console.log("SR2E | repairStaleImplants applied:\n" + summary.join("\n"));
  } else {
    ui.notifications?.info(game.i18n.format("SR2E.Repair.DryRun", { count: fieldCount }));
    console.log("SR2E | repairStaleImplants would change (run with {apply:true}):\n" + summary.join("\n"));
  }
  // repaired counts FIELDS; changes lists items (each with its fields[]).
  return { scanned, repaired: apply ? fieldCount : 0, noSource, changes };
}

/**
 * Roll an actor's duplicate ammo piles into one stack each.
 *
 * For a GM tidying up a character who bought ammo a box at a time. Piles merge
 * only when `ammoStacks` says they're the same thing (identical shape, and no
 * conflicting compendium source). Different bundle sizes — a 10-round box vs a
 * 50-round belt — are deliberately NOT merged: `cost` means "price of the whole
 * bundle" for ammo, so mixing them would corrupt the price basis.
 *
 * What moves: `quantity`, `flags.sr2e.paid`, and the acquisition basis
 * (`acquiredQuantity` / `acquiredListValue`) are all summed, so the merged pile
 * is worth exactly what the parts were and both the proportional sell-back and
 * the chargen bundle value are preserved. `system.cost` is untouched (catalog
 * data, per docs/archive/plans/PLAN-ammo-stacking.md). Piles of different money provenance
 * (a tracked box vs an untracked/legacy box) are NOT merged — see the grouping.
 *
 * Safety: a loaded pile is preferred as the survivor, and every weapon naming a
 * doomed pile is re-pointed — BOTH `system.ammo.sourceId` and
 * `system.ammo.loadedSourceId`, since re-pointing only one leaves a weapon aimed
 * at a deleted item. Duplicates are deleted BEFORE the survivor is credited: the
 * reverse order double-counts the rounds if the delete fails. On any failure the
 * snapshot is rolled back and the error surfaced rather than swallowed.
 *
 * Run `game.sr2e.consolidateAmmo()` on the selected token, or pass an actor.
 *
 * @param {Actor} [actor] - defaults to the selected token's actor, else your character
 * @param {object} [options]
 * @param {boolean} [options.dryRun] - report what WOULD merge, changing nothing
 * @param {boolean} [options.quiet] - suppress notifications (drop-time stacking already announced the buy)
 * @param {string} [options.itemId] - only merge the group containing this item, not every dupe pile on the actor (stack-on-drop scopes to the new box)
 * @returns {Promise<{merged: number, removed: number, groups: object[]}>} report entries carry `survivorId`
 */
async function consolidateAmmo(actor, { dryRun = false, quiet = false, itemId = null } = {}) {
  actor ??= canvas.tokens?.controlled?.[0]?.actor ?? game.user.character;
  if (!actor) {
    if (!quiet) ui.notifications?.warn(game.i18n.localize("SR2E.Ammo.ConsolidateNoActor"));
    return { merged: 0, removed: 0, groups: [] };
  }
  if (!actor.isOwner) {
    if (!quiet) ui.notifications?.warn(game.i18n.localize("SR2E.Ammo.ConsolidateNotOwner"));
    return { merged: 0, removed: 0, groups: [] };
  }
  // The whole merge is ONE money-queue entry: quantities and refund provenance can't move
  // under it (a sale, a reload, a dose).
  return moneyQueue(actor, () => consolidateAmmoNow(actor, { dryRun, quiet, itemId }), "consolidate ammo");
}

async function consolidateAmmoNow(actor, { dryRun, quiet, itemId }) {
  const shapeOf = (i) => ({
    src: i._stats?.compendiumSource ?? null,
    name: i.name,
    ammoType: i.system.ammoType, damageModifier: i.system.damageModifier,
    armorModifier: i.system.armorModifier, damageType: i.system.damageType,
    armorCalc: i.system.armorCalc, streetIndex: i.system.streetIndex,
    cost: i.system.cost
  });

  // Group by mergeability. ammoStacks isn't transitive when a source is missing
  // on one side, so compare against each existing group's first member and take
  // the first match — deterministic, and never merges a pair it wouldn't accept.
  const ammo = actor.items.filter((i) => i.type === "ammo");
  // Two piles merge only when they're the same shape AND the same money
  // provenance class. A "based" pile carries an acquisition basis
  // (acquiredQuantity); an untracked/legacy pile doesn't. Merging across the two
  // would let untracked rounds inherit a based pile's refundable value — an
  // emptied purchased box + a free box would refund money on the free rounds
  // (Codex). Same-class merges keep the basis consistent with quantity and paid.
  const hasBasis = (i) => i.getFlag("sr2e", "acquiredQuantity") != null;
  const groups = [];
  for (const item of ammo) {
    const g = groups.find((grp) =>
      ammoStacks(shapeOf(grp[0]), shapeOf(item)) && hasBasis(grp[0]) === hasBasis(item));
    if (g) g.push(item); else groups.push([item]);
  }
  // Stack-on-drop scopes to the dropped box: merge only its group, leaving the
  // player's other dupe piles (and their weapon references) untouched. The
  // manual command passes no itemId and still consolidates everything.
  const scoped = itemId ? groups.filter((g) => g.some((i) => i.id === itemId)) : groups;
  const dupes = scoped.filter((g) => g.length > 1);
  if (!dupes.length) {
    if (!quiet) ui.notifications?.info(game.i18n.localize("SR2E.Ammo.ConsolidateNothing"));
    return { merged: 0, removed: 0, groups: [] };
  }

  // A weapon's loaded snapshot must survive, so prefer a referenced pile as the
  // survivor; failing that, the biggest.
  const referenced = new Set();
  for (const w of actor.items.filter((i) => i.type === "weapon")) {
    if (w.system.ammo?.sourceId) referenced.add(w.system.ammo.sourceId);
    if (w.system.ammo?.loadedSourceId) referenced.add(w.system.ammo.loadedSourceId);
  }
  const report = [];
  const skipped = [];
  let merged = 0, removed = 0;

  for (const group of dupes) {
    const survivor = group.find((i) => referenced.has(i.id))
      ?? group.reduce((a, b) => ((b.system.quantity ?? 0) > (a.system.quantity ?? 0) ? b : a));
    const doomed = group.filter((i) => i.id !== survivor.id);
    const totalQty = group.reduce((s, i) => s + (i.system.quantity ?? 0), 0);
    const totalPaid = group.reduce((s, i) => s + (i.getFlag("sr2e", "paid") ?? 0), 0);
    // Sum the sell-back/chargen basis too. Every pile in a "based" group carries
    // a basis (the grouping guarantees same provenance class), so the sums are
    // complete; an untracked group has no basis and stays untracked.
    let totalAcqQty = group.reduce((s, i) => s + (i.getFlag("sr2e", "acquiredQuantity") ?? 0), 0);
    let totalAcqVal = group.reduce((s, i) => s + (i.getFlag("sr2e", "acquiredListValue") ?? 0), 0);
    // Resale value must survive the merge (docs/archive/plans/PLAN-money-queue-and-eye-accessories.md).
    // An untracked group becomes tracked at exactly what selling each pile would pay; any
    // group merges only when the merged pile would sell for the SAME total as its piles.
    const separately = group.reduce((s, i) => s + saleQuote(i).price, 0);
    let mergedPaid = totalPaid;
    if (!hasBasis(survivor)) {
      mergedPaid = separately;
      totalAcqQty = totalQty;
      totalAcqVal = group.reduce((s, i) => s + (Number(i.system.cost) || 0), 0);
    }
    const together = proportionalRefund({ paid: mergedPaid, acquiredQuantity: totalAcqQty, currentQuantity: totalQty });
    if (together !== separately) {
      skipped.push(`${survivor.name}: ${totalQty === 0 ? "empty boxes would lose their resale value" : "bought at different prices per round"}`);
      continue;
    }
    report.push({ name: survivor.name, survivorId: survivor.id, piles: group.length, quantity: totalQty, paid: totalPaid });
    if (dryRun) continue;

    // Snapshot everything this group is about to touch, for rollback.
    const snapshot = {
      // Flags keep their PRESENCE: an absent flag is restored as absent, never as 0.
      survivor: {
        quantity: survivor.system.quantity,
        paid: survivor.getFlag("sr2e", "paid"),
        acqQty: survivor.getFlag("sr2e", "acquiredQuantity"),
        acqVal: survivor.getFlag("sr2e", "acquiredListValue")
      },
      doomed: doomed.map((i) => i.toObject()),
      weapons: actor.items.filter((w) => w.type === "weapon"
          && (doomed.some((d) => d.id === w.system.ammo?.sourceId)
           || doomed.some((d) => d.id === w.system.ammo?.loadedSourceId)))
        .map((w) => ({ _id: w.id,
          "system.ammo.sourceId": w.system.ammo.sourceId,
          "system.ammo.loadedSourceId": w.system.ammo.loadedSourceId }))
    };

    try {
      // 1. Re-point weapons off the doomed piles and onto the survivor.
      const repoint = snapshot.weapons.map((w) => {
        const u = { _id: w._id };
        if (doomed.some((d) => d.id === w["system.ammo.sourceId"])) u["system.ammo.sourceId"] = survivor.id;
        if (doomed.some((d) => d.id === w["system.ammo.loadedSourceId"])) u["system.ammo.loadedSourceId"] = survivor.id;
        return u;
      });
      if (repoint.length) {
        try { await actor.updateEmbeddedDocuments("Item", repoint, { sr2eNoCharge: true }); } catch (err) { console.error("SR2E | consolidate: repoint", err); }
        // Every weapon must really point at the survivor before any pile is deleted.
        const pointed = repoint.every(u => Object.entries(u).every(([k, v]) => k === "_id" || foundry.utils.getProperty(actor.items.get(u._id)?._source ?? {}, k) === v));
        if (!pointed) throw new Error("weapons not re-pointed");
      }

      // 2. Delete the duplicates BEFORE crediting the survivor. If that fails,
      //    nothing has been credited yet and the rounds still exist exactly once.
      const ids = doomed.map((i) => i.id);
      if (!(await deletedDocs(actor, actor.deleteEmbeddedDocuments("Item", ids), ids, "consolidate: delete"))) throw new Error("duplicates not deleted");

      // 3. Credit the survivor with the whole pile + summed basis, in ONE update.
      const credit = { "system.quantity": totalQty, "flags.sr2e.paid": mergedPaid };
      if (totalAcqQty) credit["flags.sr2e.acquiredQuantity"] = totalAcqQty;
      if (totalAcqVal) credit["flags.sr2e.acquiredListValue"] = totalAcqVal;
      if (!(await updated(survivor.update(credit, { sr2eNoCharge: true }), "consolidate: credit"))) throw new Error("survivor not credited");
      merged++; removed += doomed.length;
    } catch (err) {
      console.error("SR2E | consolidateAmmo failed; rolling back", err);
      try {
        const s = snapshot.survivor;
        const restore = { "system.quantity": s.quantity };
        for (const [flag, v] of [["paid", s.paid], ["acquiredQuantity", s.acqQty], ["acquiredListValue", s.acqVal]]) {
          if (v == null) restore[`flags.sr2e.-=${flag}`] = null; else restore[`flags.sr2e.${flag}`] = v;
        }
        if (!(await applyUpdate(survivor, restore, { sr2eNoCharge: true }, "consolidate: restore survivor"))) throw new Error("survivor not restored");
        const missing = snapshot.doomed.filter((d) => !actor.items.get(d._id));
        if (missing.length && !(await createdDocs(actor, actor.createEmbeddedDocuments("Item", missing, { keepId: true, sr2eNoCharge: true }), missing.length, "consolidate: restore piles"))) throw new Error("piles not restored");
        if (snapshot.weapons.length) {
          await actor.updateEmbeddedDocuments("Item", snapshot.weapons, { sr2eNoCharge: true });
          const back = snapshot.weapons.every(u => Object.entries(u).every(([k, v]) => k === "_id" || foundry.utils.getProperty(actor.items.get(u._id)?._source ?? {}, k) === v));
          if (!back) throw new Error("weapon references not restored");
        }
        ui.notifications?.error(game.i18n.format("SR2E.Ammo.ConsolidateFailed", { name: survivor.name }));
      } catch (rollbackErr) {
        // Never silent: the actor may now be inconsistent and the GM must know.
        console.error("SR2E | consolidateAmmo ROLLBACK FAILED", rollbackErr);
        ui.notifications?.error(game.i18n.format("SR2E.Ammo.ConsolidateRollbackFailed", { name: actor.name }));
      }
      return { merged, removed, groups: report };
    }
  }

  const summary = report.map((r) => `${r.name} ×${r.quantity} (${r.piles} piles)`).join(", ");
  if (skipped.length && !quiet) ui.notifications?.warn(`Not merged, so no resale value is lost — ${skipped.join("; ")}.`);
  if (!quiet && (report.length || !skipped.length)) {
    ui.notifications?.info(dryRun
      ? game.i18n.format("SR2E.Ammo.ConsolidateDryRun", { summary })
      : game.i18n.format("SR2E.Ammo.ConsolidateDone", { removed, summary }));
  }
  return { merged, removed, groups: report };
}

/* -------------------------------------------- */
/*  Foundry VTT Initialization                  */
/* -------------------------------------------- */

Hooks.once("init", async () => {
  registerChase();
  registerChasePanel();
  registerVehicleDamage();
  registerVehicleSensors();
  registerAmmoQueue();
  registerMissiles();
  registerIndirect();
  registerHiddenStress();
  registerFuel();
  registerSubsystems();
  registerRcNet();
  registerRigDump();
  registerEw();
  registerContest();
  registerVehicleOps();
  registerLearningPool();
  registerOptempo();
  game.sr2e = Object.assign(game.sr2e ?? {}, { hiddenStress: { reveal: revealHiddenStress, left: hiddenStressLeft } });

  // Register in-Foundry integration tests (no-op unless the Quench module is on).
  registerSR2EQuenchTests();
  registerSpellEffectHooks();
  registerSpiritServiceHooks();
  registerVr2IcHooks();  // VR2.0 part 3: the IC sequencer (docs/archive/plans/PLAN-vr2-part3.md)
  registerMbwHooks();   // move-by-wire complications (Cybertechnology pp.54–55)
  registerCyberDamageHooks();   // cyberware damage, repair, scarring (pp.44–49, 56; optional)
  registerCybermancyHooks();    // cybermancy (Cybertechnology pp.78–84; optional)
  registerDrugHooks();
  registerAdeptPowerHooks();
  registerCalendariaHooks();
  registerHealingClockHooks();     // healing on the game clock (docs/archive/plans/PLAN-healing-clock.md)
  registerTreatmentHooks();        // treating the wounded across players (docs/archive/plans/PLAN-treatment.md)
  registerServerClock();           // the server's wall clock for claim ages (docs/archive/plans/PLAN-claim-clock.md)
  registerPermanentDamage();       // Deadly wounds' permanent damage (core p.113–114)
  registerShapeshifters();         // shapeshifters: forms, regeneration, death checks (Companion pp.36–38)
  registerJackpointBehavior();
  registerJackpointHooks();
  registerPersonaTokenHooks();
  registerGridHooks();
  registerFrameHooks();
  registerCommandSetHooks();
  registerProgrammingHandlers();
  registerVehicleWorkshop();
  registerVehicleBase();
  registerVehicleCustomize();
  registerVehicleList();
  registerVehicleOverhead();
  registerAstralWalls();
  registerAstralWallHooks();
  registerNetHooks();
  registerAstralFormHooks();
  registerFabBehavior();
  registerFabHooks();
  registerCompanion();
  registerPhoneLink();
  registerTargetSync();
  registerNatureSpiritSettings();
  registerNatureSpiritHooks();

  // Store configuration on the global CONFIG object
  CONFIG.SR2E = SR2E;

  // Public API for macros (hotbar item macros call the interactive attack flow).
  game.sr2e = Object.assign(game.sr2e ?? {}, { awardKarma: (actor, n) => import("./karma-advance.mjs").then(m => m.awardKarma(actor, n)), vehicleWorkshop: openVehicleWorkshop, vehicleListUpdate: openVehicleListUpdate, vehicleBase: { convertVehicleBases, reapplyDesign, keepAsEdited }, shapeshift: { shiftForm, regenerateMinutes, resolveDeath, clearDeath, deathMagicLoss }, areas: { createArea, areaDocs, deleteAreas, areaShape, allAreaDocs, cleanupDocs, canCreateArea }, natureSpiritsDepart, startRitual, rollWeaponInteractive, cleanupQuench, consolidateAmmo, adjustNuyen: adjustNuyenQueued, payAwards, awardNuyen: awardNuyenDialog, moneySettled: (actor) => moneyQueue(actor, () => true, "settled"), moneyQueue, settingSet, repairStaleImplants, repairSubRatings, allocateNuyen, canCreateActor, createActorViaGM, resistManipDamage, resolveBlast, resolveShotgunSpread,
    astralAttack, astralDefend, astralUndefended, astralResist, resistRangedDamage, launchFromCard, grantSpellDefense });

  // Colour-coded in-combat movement limit (SR2E p.83) — swaps the TokenRuler.
  registerMovementLimit();

  // Register custom Document classes
  CONFIG.Actor.documentClass = documents.SR2EActor;
  CONFIG.Item.documentClass = documents.SR2EItem;
  // SR2ECombatant ensures getInitiativeRoll() on the Actor is always called
  // from the combat tracker, so GM-side initiative rolls produce Reaction + Nd6.
  CONFIG.Combatant.documentClass = SR2ECombatant;
  // SR2ECombat implements multiple actions: each turn costs 10 Initiative,
  // and a new Combat Turn re-rolls everyone (SR2E p.78-79).
  CONFIG.Combat.documentClass = SR2ECombat;

  // NOTE: the SR2E turn-marker reticles in assets/markers/ are deliberately NOT
  // installed as a default. Foundry falls back to CONFIG.Combat.fallbackTurnMarker
  // (stock: the "icons/vtt-512.png" d20) only when the world's
  // combatTrackerConfig `src` is blank, so overriding it here would work — but the
  // marker is a GM's aesthetic choice, so it stays opt-in via
  // Combat Tracker settings → Media Source.

  // Modern ActiveEffect behaviour: effects defined on owned items apply to
  // the actor directly (when transfer = true) without copying at creation.
  CONFIG.ActiveEffect.legacyTransferral = false;

  // Wound-level token markers, auto-applied from the condition monitors
  // (see the updateActor hook below)
  CONFIG.statusEffects.push(
    { id: "sr2e-wound-light",    name: "Light Wound",    img: "icons/svg/blood.svg" },
    { id: "sr2e-wound-moderate", name: "Moderate Wound", img: "icons/svg/downgrade.svg" },
    { id: "sr2e-wound-serious",  name: "Serious Wound",  img: "icons/svg/degen.svg" }
  );

  // Register TypeDataModels for Actor types
  CONFIG.Actor.dataModels = {
    character: dataModels.CharacterData,
    npc: dataModels.NPCData,
    vehicle: dataModels.VehicleData,
    spirit: dataModels.SpiritData,
    ic: dataModels.ICData,
    host: dataModels.HostData,
    frame: dataModels.FrameData
  };

  // Token resource bars: curate the bar-attribute dropdown to the condition
  // monitors so a GM can pick Physical/Stun cleanly in token config. (The
  // DEFAULT bars are already set by system.json primaryTokenAttribute/
  // secondaryTokenAttribute.) The monitor stores damage taken (value rises 0→max
  // as the SR "boxes" fill in), so a bar fills toward incapacitation — matching
  // the paper sheet — and is draggable to apply damage.
  const monitorBars = { bar: ["conditionMonitor.physical", "conditionMonitor.stun"], value: [] };
  CONFIG.Actor.trackableAttributes = {
    character: monitorBars,
    npc: monitorBars,
    spirit: monitorBars
  };

  // Register TypeDataModels for Item types
  CONFIG.Item.dataModels = {
    skill: dataModels.SkillData,
    weapon: dataModels.WeaponData,
    armor: dataModels.ArmorData,
    spell: dataModels.SpellData,
    cyberware: dataModels.CyberwareData,
    bioware: dataModels.BiowareData,
    gear: dataModels.GearData,
    program: dataModels.ProgramData,
    adept_power: dataModels.AdeptPowerData,
    contact: dataModels.ContactData,
    lifestyle: dataModels.LifestyleData,
    ammo: dataModels.AmmoData,
    focus: dataModels.FocusData,
    vehicle_mod: dataModels.VehicleModData,
    race:      dataModels.RaceData,
    tradition: dataModels.TraditionData,
    quality:   dataModels.QualityData,
    ccss:      dataModels.CcssData   // Rigger 2 p.77–80 (5d)
  };

  // ---------------------------------------------------------------------------
  // Register Actor Sheets
  // V13: DocumentSheetConfig moved to foundry.applications.apps namespace.
  // ---------------------------------------------------------------------------

  // Shim: prefer the namespaced V13 location, fall back to legacy global for V12.
  const SheetConfig = foundry.applications?.apps?.DocumentSheetConfig ?? globalThis.DocumentSheetConfig;

  SheetConfig.registerSheet(Actor, "sr2e", SR2ECharacterSheet, {
    types: ["character"],
    makeDefault: true,
    label: "SR2E.Sheets.Character"
  });

  SheetConfig.registerSheet(Actor, "sr2e", SR2ENPCSheet, {
    types: ["npc"],
    makeDefault: true,
    label: "SR2E.Sheets.NPC"
  });

  SheetConfig.registerSheet(Actor, "sr2e", SR2EVehicleSheet, {
    types: ["vehicle"],
    makeDefault: true,
    label: "SR2E.Sheets.Vehicle"
  });

  SheetConfig.registerSheet(Actor, "sr2e", SR2ESpiritSheet, {
    types: ["spirit"],
    makeDefault: true,
    label: "SR2E.Sheets.Spirit"
  });

  SheetConfig.registerSheet(Actor, "sr2e", SR2EICSheet, {
    types: ["ic"],
    makeDefault: true,
    label: "SR2E.Sheets.IC"
  });

  SheetConfig.registerSheet(Actor, "sr2e", SR2EHostSheet, {
    types: ["host"],
    makeDefault: true,
    label: "SR2E.Sheets.Host"
  });

  SheetConfig.registerSheet(Actor, "sr2e", SR2EFrameSheet, {
    types: ["frame"],
    makeDefault: true,
    label: "SR2E.Sheets.Frame"
  });

  // ---------------------------------------------------------------------------
  // Register Item Sheets (V13: DocumentSheetConfig avoids deprecated Items global)
  // ---------------------------------------------------------------------------

  SheetConfig.registerSheet(Item, "sr2e", SR2EItemSheet, {
    makeDefault: true,
    label: "SR2E.Sheets.Item"
  });

  // Register Handlebars helpers
  registerHandlebarsHelpers();

  // Preload Handlebars templates
  await preloadTemplates();

  // Register system settings
  _registerSystemSettings();

});

/* -------------------------------------------- */
/*  Ready Hook                                  */
/* -------------------------------------------- */

Hooks.once("ready", async () => {

  // Team Karma Pool: players can't write world settings, so they emit a socket
  // request and the active GM applies the change to the shared total. (p.246)
  game.socket.on("system.sr2e", _onSocketMessage);

  // Run any pending world migrations before anything else can re-save
  // documents (which would discard removed-field source data), then name any document
  // that failed to load. Active GM only, so two GMs don't both migrate.
  // shortcut: an election, not a lock — a higher-priority GM joining mid-migration can
  // start a second run; needs a world-setting lease if tables with several GMs hit it.
  if (game.user.isActiveGM) await migrateAndReport();

  // IC that defend a Host derive their Security Code + alert live from it, but
  // at world load the IC may be prepared before its host exists in the
  // collection (so the live lookup returned nothing). Re-prepare linked IC now
  // that every actor is constructed and resolvable.
  for (const ic of game.actors) {
    if (ic.type === "ic" && ic.system.hostUuid) {
      ic.prepareData();
      ic.sheet?.rendered && ic.sheet.render(false);
    }
  }

  // Display a welcome message on first load
  if (!game.user.getFlag("sr2e", "welcomeShown")) {
    ChatMessage.create({
      content: `
        <div class="sr2e-welcome">
          <h2>Welcome to Shadowrun 2nd Edition</h2>
          <p>The year is 2053. Magic has returned, the Matrix connects all, and the
          megacorporations rule. Welcome to the shadows, chummer.</p>
          <p><em>System Version: ${game.system.version}</em></p>
        </div>
      `,
      whisper: [game.user.id]
    });
    game.user.setFlag("sr2e", "welcomeShown", true);
  }

  // Auto-create GM utility macros (idempotent — skip if already present)
  if (game.user.isGM) {
    await _ensureSystemMacros();
  }
});

/**
 * Apply a change to the shared Team Karma Pool world setting, clamped at 0.
 * Only the active GM may write a world setting, so non-GM callers route through
 * the socket (see SR2E.changeTeamKarma).
 * @param {number} delta - points to add (negative to draw)
 * @private
 */
let _teamKarmaChain = Promise.resolve();
function _applyTeamKarmaDelta(delta, actorUuid = null, userId = game.user.id) {
  // One write at a time, so each reads the total the previous one committed:
  // two quick spends from 5 must leave 3, not 4. A character's draw or contribution
  // is settled HERE, in the same queued step (the GM credits or burns the character),
  // so two players drawing the last point get one point between them.
  _teamKarmaChain = _teamKarmaChain.then(async () => {
    const current = game.settings.get("sr2e", "teamKarma") ?? 0;
    if (!actorUuid) return game.settings.set("sr2e", "teamKarma", Math.max(0, current + delta));
    const actor = await fromUuid(actorUuid);
    const user = game.users.get(userId);
    if (actor?.type !== "character" || !user || !actor.testUserPermission(user, "OWNER")) return;
    const k = actor.system.karma ?? {};
    const speaker = ChatMessage.getSpeaker({ actor });
    const name = foundry.utils.escapeHTML(actor.name);
    if (delta < 0) {
      const grant = Math.min(-delta, current);
      if (grant < 1) {
        return ChatMessage.create({ whisper: [userId], content: `The Team Karma Pool is empty: ${name} draws nothing.` });
      }
      // Held for this encounter only; a refresh clears them. Credit first: if the pool
      // write then fails, the credit is taken back, so no point is lost or minted.
      // A hook can cancel an update (it resolves undefined): then the pool stays as it is.
      if (!await actor.update({ "system.karma.drawn": (k.drawn ?? 0) + grant })) return;
      try { await game.settings.set("sr2e", "teamKarma", current - grant); }
      catch (err) { await actor.update({ "system.karma.drawn": k.drawn ?? 0 }); throw err; }
      return ChatMessage.create({ speaker, content: `<strong>${name}</strong> draws <strong>${grant}</strong> from the Team Karma Pool`
        + `${grant < -delta ? ` (asked for ${-delta}; that was all it held)` : ""}.` });
    }
    // Only the character's OWN unspent capacity, re-read now (SR2E p.191: gone for good).
    const give = Math.min(delta, Math.max(0, (k.poolMax ?? 0) - (k.spent ?? 0)));
    if (give < 1) return;
    if (!await actor.update({ "system.karma.burned": (k.burned ?? 0) + give })) return;
    try { await game.settings.set("sr2e", "teamKarma", current + give); }
    catch (err) { await actor.update({ "system.karma.burned": k.burned ?? 0 }); throw err; }
    return ChatMessage.create({ speaker, content: `<strong>${name}</strong> contributes <strong>${give}</strong> Karma Pool to the Team Karma Pool.` });
  }).catch(err => {
    console.error("SR2E | Team Karma update failed:", err);
    ui.notifications.error(`Team Karma Pool update (${delta > 0 ? "+" : ""}${delta}) failed — see the console.`);
  });
  return _teamKarmaChain;
}

/**
 * Socket listener. Dispatches by message type; each handler decides internally
 * whether THIS client should act (e.g. only the active GM writes settings or
 * creates relayed actors).
 * @private
 */
function _onSocketMessage(data) {
  switch (data?.type) {
    case "vehiclePlay":
    case "vehiclePlayReply":
      onVehicleSocket(data);
      break;
    case "chaseWriter":
      onChaseSocket(data);
      break;
    case "teamKarmaDelta":
      // Exactly one client (the designated active GM) performs the write.
      if (!Number.isFinite(data.delta)) return;
      // Always a character's draw or contribution: a bare pool change is the active
      // GM's own, never a socket request.
      // shortcut: the system socket doesn't say who sent a message, so `userId` is
      // trusted (a player could act for a character another player owns); closing that
      // needs an authenticated transport.
      if (game.user === game.users.activeGM && data.actorUuid && data.userId) {
        _applyTeamKarmaDelta(data.delta, data.actorUuid, data.userId);
      }
      break;
  }
}

/* -------------------------------------------- */
/*  GM-relayed actor creation                   */
/* -------------------------------------------- */
/**
 * Players cannot create world Actors unless the world grants them the "Create
 * New Actors" permission. Summoning a spirit and linking a compendium vehicle
 * both need a world Actor, so without this a player's summon failed silently
 * (drain spent, a misleading "summoned" card, no actor). This relays the
 * creation to the active GM's client, which creates the Actor and grants the
 * requester ownership, then returns its uuid.
 */
/**
 * Can the current user create an Actor directly? Gate any Actor-creating action
 * (summoning a spirit, linking a compendium vehicle) with this BEFORE any
 * irreversible step (rolling, spending drain) so a doomed action aborts cleanly.
 *
 * NOTE: a player→GM socket RELAY once backed this so permission-less players
 * could summon, but Foundry's `system.*` socket relay proved unreliable behind
 * some hosts (messages are silently dropped), so it was shelved. The supported
 * way to let players summon / link vehicles is the **"Create New Actors"**
 * world permission (Settings → Configure Permissions). Foundry makes the
 * creating player the OWNER automatically, so they command what they create.
 * @returns {boolean}
 */
function canCreateActor() {
  return game.user.isGM || game.user.hasPermission?.("ACTOR_CREATE");
}

/** Actor creation data, cleaned of ids that don't belong in a fresh world doc. */
function _cleanActorData(actorData) {
  const data = foundry.utils.deepClone(actorData);
  delete data._id;
  delete data.folder;     // a compendium folder id is meaningless in the world
  return data;
}

/**
 * Create an Actor directly. Callers gate with canCreateActor() first, so this
 * only runs for a GM or a permitted player; otherwise it throws (the caller
 * turns that into a clean message) rather than silently doing nothing.
 * @param {object} actorData - Actor creation data (no _id needed).
 * @returns {Promise<string|null>} the new Actor's uuid.
 */
async function createActorViaGM(actorData) {
  if (!(game.user.isGM || game.user.hasPermission?.("ACTOR_CREATE"))) {
    throw new Error("You don't have permission to create actors — ask your GM to enable “Create New Actors”.");
  }
  const [doc] = await Actor.createDocuments([_cleanActorData(actorData)]);
  return doc?.uuid ?? null;
}

/**
 * Request a Team Karma Pool change. GMs apply it directly; players emit a socket
 * request for the active GM to apply. With `actor`, the GM's queued write also
 * credits the draw to (or burns the contribution from) that character, granting
 * only what the pool still holds. Returns false if no GM is available.
 * @param {number} delta
 * @param {Actor} [actor] - the character drawing (delta < 0) or contributing
 * @returns {boolean} whether the request was applied/dispatched
 */
SR2E.changeTeamKarma = function changeTeamKarma(delta, actor = null) {
  if (!Number.isFinite(delta)) return false;
  // Every write goes through the ACTIVE GM's queue (a second GM's too); a bare pool
  // change without a character is the active GM's alone.
  if (game.user === game.users.activeGM) {
    _applyTeamKarmaDelta(delta, actor?.uuid ?? null);
    return true;
  }
  if (!actor) {
    ui.notifications.warn("Only the active GM can change the Team Karma Pool directly.");
    return false;
  }
  if (!game.users.activeGM) {
    ui.notifications.warn("No GM is connected to update the Team Karma Pool.");
    return false;
  }
  game.socket.emit("system.sr2e", { type: "teamKarmaDelta", delta, actorUuid: actor.uuid, userId: game.user.id });
  return true;
};
/** Resolves once every queued Team Karma write on this client has landed (tests). */
SR2E._teamKarmaSettled = () => _teamKarmaChain;

/**
 * Create SR2E system macros for the GM if they don't already exist.
 * @private
 */
async function _ensureSystemMacros() {
  const MACROS = [
    {
      name: "Award Karma",
      img: "icons/svg/aura.svg",
      src: "systems/sr2e/macros/award-karma.js"
    },
    {
      name: "Award Nuyen",
      img: "icons/svg/coins.svg",
      src: "systems/sr2e/macros/award-nuyen.js"
    },
    {
      name: "Refresh Karma Pool",
      img: "icons/svg/regen.svg",
      src: "systems/sr2e/macros/refresh-karma-pool.js"
    },
    {
      name: "Reset Condition Monitors",
      img: "icons/svg/heal.svg",
      src: "systems/sr2e/macros/reset-condition.js"
    },
    {
      name: "Request a Skill Roll",
      img: "icons/svg/d20.svg",
      src: "systems/sr2e/macros/request-roll.js"
    },
    {
      name: "Team Karma Pool",
      img: "icons/svg/aura.svg",
      src: "systems/sr2e/macros/team-karma.js"
    },
    {
      name: "Consolidate Ammo",
      img: "icons/svg/target.svg",
      src: "systems/sr2e/macros/consolidate-ammo.js"
    },
    {
      name: "Repair Stale Implants",
      img: "icons/svg/upgrade.svg",
      src: "systems/sr2e/macros/repair-implants.js"
    },
    {
      name: "Refresh Item Art",
      img: "icons/svg/upgrade.svg",
      src: "systems/sr2e/macros/refresh-item-art.js"
    },
    {
      name: "Sync Token Names",
      img: "icons/svg/pawprint.svg",
      src: "systems/sr2e/macros/sync-token-names.js"
    }
  ];

  for (const def of MACROS) {
    try {
      const response = await fetch(def.src);
      const command = await response.text();
      const existing = game.macros.find(m => m.name === def.name && m.flags?.["sr2e"]?.systemMacro);
      if (existing) {
        // Re-sync a system macro whose shipped file OR icon changed, so macro
        // fixes reach existing worlds. (Only touches system-flagged macros; a GM
        // who wants a custom version should duplicate under a new name.)
        if (existing.command !== command || existing.img !== def.img) {
          await existing.update({ command, img: def.img });
        }
        continue;
      }
      await Macro.create({
        name: def.name,
        type: "script",
        img: def.img,
        command,
        flags: { "sr2e": { systemMacro: true } }
      });
    } catch(err) {
      console.warn(`SR2E | Could not create macro "${def.name}":`, err);
    }
  }
}

/* -------------------------------------------- */
/*  Hotbar Macros                               */
/* -------------------------------------------- */

Hooks.once("ready", () => {
  // Allow item macros on the hotbar
  Hooks.on("hotbarDrop", (bar, data, slot) => {
    if (data.type === "Item") {
      _createItemMacro(data, slot);
      return false;
    }
  });
});

/**
 * Create a macro from an Item drop on the hotbar.
 * @param {object} data - The dropped data
 * @param {number} slot - The hotbar slot
 * @returns {Promise}
 * @private
 */
async function _createItemMacro(data, slot) {
  const item = await fromUuid(data.uuid);
  if (!item) return;

  // Resolve via UUID so the macro also works for items on unlinked token
  // actors and survives the actor being renamed. Weapons (and weapon-cyberware)
  // go through the interactive attack flow so the hotbar pops the SAME attack
  // dialog as clicking the weapon on the sheet, instead of firing with defaults.
  const command = `
    const item = await fromUuid("${item.uuid}");
    if (!item) return ui.notifications.warn("Cannot find the item for this macro.");
    if (item.isWeaponLike && game.sr2e?.rollWeaponInteractive) {
      return game.sr2e.rollWeaponInteractive(item.actor, item);
    }
    item.roll();
  `;

  let macro = game.macros.find(m => m.name === item.name && m.command === command);
  if (!macro) {
    macro = await Macro.create({
      name: item.name,
      type: "script",
      img: item.img,
      command,
      flags: { sr2e: { itemMacro: true } }
    });
  }

  game.user.assignHotbarMacro(macro, slot);
}

/* -------------------------------------------- */
/*  System Settings                             */
/* -------------------------------------------- */

/**
 * Register system settings.
 * @private
 */
function _registerSystemSettings() {
  // Last system version this world's data was migrated to (hidden; used by
  // module/migrations.mjs to decide which migrations still need to run)
  game.settings.register("sr2e", "systemMigrationVersion", {
    scope: "world",
    config: false,
    type: String,
    default: ""
  });

  // Team Karma Pool (SR2E p.246): a shared pool of Karma Pool points the team
  // contributes to and draws from. World-scoped so it's shared; players change
  // it via socket (see _onSocketMessage). onChange re-renders open character
  // sheets so everyone sees the current total live.
  game.settings.register("sr2e", "teamKarma", {
    scope: "world",
    config: false,
    type: Number,
    default: 0,
    onChange: () => {
      // Re-render any open character sheets so everyone sees the new total.
      for (const actor of game.actors) {
        if (actor.type === "character" && actor.sheet?.rendered) actor.sheet.render(false);
      }
    }
  });

  // Rule of Six toggle
  game.settings.register("sr2e", "ruleOfSix", {
    name: "SR2E.Settings.RuleOfSix",
    hint: "SR2E.Settings.RuleOfSixHint",
    scope: "world",
    config: true,
    type: Boolean,
    default: true
  });

  // Auto-refresh of the refreshable dice pools (Combat/Magic/Hacking/Control)
  // during combat. RAW (p.84) is "action": pools refresh at the start of each
  // of a character's actions. "round" is the common simplification (refresh
  // everyone when a new Combat Turn begins). Read in module/documents/combat.mjs.
  game.settings.register("sr2e", "combatPoolRefresh", {
    name: "SR2E.Settings.PoolRefresh",
    hint: "SR2E.Settings.PoolRefreshHint",
    scope: "world",
    config: true,
    type: String,
    choices: {
      action: "SR2E.Settings.PoolRefreshAction",
      round: "SR2E.Settings.PoolRefreshRound",
      off: "SR2E.Settings.PoolRefreshOff"
    },
    default: "action"
  });

  // Where a summoned spirit's token appears (read in module/placement.mjs).
  game.settings.register("sr2e", "spiritPlacement", {
    name: "SR2E.Settings.SpiritPlacement",
    hint: "SR2E.Settings.SpiritPlacementHint",
    scope: "world",
    config: true,
    type: String,
    choices: {
      nearest: "SR2E.Settings.SpiritPlacementNearest",
      prompt: "SR2E.Settings.SpiritPlacementPrompt",
      off: "SR2E.Settings.SpiritPlacementOff"
    },
    default: "nearest"
  });

  // How chat cards show which dice came from which pool. Purely presentational —
  // SR2 rolls one undifferentiated handful, so provenance is attributed by
  // position (see diceSourceRuns). "none" reproduces the pre-0.85 card exactly.
  game.settings.register("sr2e", "diceSourceStyle", {
    name: "SR2E.Settings.DiceSourceStyle",
    hint: "SR2E.Settings.DiceSourceStyleHint",
    scope: "world",
    config: true,
    type: String,
    choices: {
      groups:    "SR2E.Settings.DiceSourceGroups",
      inline:    "SR2E.Settings.DiceSourceInline",
      underline: "SR2E.Settings.DiceSourceUnderline",
      lanes:     "SR2E.Settings.DiceSourceLanes",
      none:      "SR2E.Settings.DiceSourceNone"
    },
    default: "groups"
  });

  // In-combat movement limit (SR2E p.83), read in module/movement.mjs
  game.settings.register("sr2e", "movementLimit", {
    name: "Limit movement in combat",
    hint: "While a combat is running, cap each token's move at its SR2 movement rate — walk = Quickness, run = Quickness × the metatype Running Modifier, metres per Combat Phase (SR2 p.83). The drag ruler turns green (walking) → amber (running, +4 target modifier) → red, and a drop past the running maximum is refused. The GM may move NPC tokens freely; player-owned tokens stay capped even when the GM drags them. Off by default.",
    scope: "world",
    config: true,
    type: Boolean,
    default: false
  });

  // Hide Foundry's combat movement-history ruler (the lines/cells shown on hover)
  game.settings.register("sr2e", "hideCombatMovementHistory", {
    name: "Hide combat movement history",
    hint: "Suppress Foundry's built-in movement-history ruler — the path lines, dots, highlighted cells and distance labels shown when hovering a token during combat. The live drag ruler is unaffected. Off by default.",
    scope: "world",
    config: true,
    type: Boolean,
    default: false,
    onChange: () => {
      // Redraw rulers so already-visible history clears without needing a hover.
      for (const t of canvas.tokens?.placeables ?? []) t.renderFlags?.set({ refreshRuler: true });
    }
  });

  // Automate Essence from Cyberware (read in CharacterData.prepareDerivedData)
  game.settings.register("sr2e", "smokeDarkness", {
    name: "Smoke drops a darkness light",
    hint: "When a smoke grenade/round resolves, also place a Foundry negative-light (darkness) source over the cloud so it dims vision in the lighting engine. The Visibility Table TN modifier is applied regardless. Off by default — verify it looks right on your scenes first. Cleared by 'Clear Blast Areas'.",
    scope: "world", config: true, type: Boolean, default: false
  });

  game.settings.register("sr2e", "syncPortraitToToken", {
    name: "Token image sets the portrait",
    hint: "When you set a character's prototype-token image, copy it to the sheet portrait too (unless you change the portrait in the same edit). Turn off to keep token and portrait art independent.",
    scope: "world", config: true, type: Boolean, default: true
  });

  game.settings.register("sr2e", "communalNuyen", {
    name: "Communal nuyen pot",
    hint: "Undivided remainder from Award Nuyen payouts. Paid back out by ticking 'Add the communal pot' on a future award.",
    scope: "world",
    config: true,
    type: Number,
    default: 0
  });

  // Cyberware damage, repair and scarring (Cybertechnology pp.44–49, 56; optional).
  // Cybermancy (Cybertechnology pp.78–84): survival below 0 Essence via a GM-confirmed operation.
  game.settings.register("sr2e", "cybermancy", {
    name: "Cybermancy (Cybertechnology)",
    hint: "Let a delta clinic take a character below 0 Essence (the GM ticks it in the surgery dialog), with the book's consequences: halved overflow, Willpower, magic and social penalties, medication refills and Chronic Dissociation Syndrome prompted on the game clock. Every death is the GM's click (Cybertechnology pp.78–84).",
    scope: "world", config: true, type: Boolean, default: false,
    onChange: () => { for (const a of game.actors) if (a.type === "character") { a.reset(); a.sheet?.rendered && a.sheet.render(); } reconcileAllCym(); }
  });

  game.settings.register("sr2e", "cyberDamage", {
    name: "Cyberware damage and scarring (Cybertechnology)",
    hint: "On a Serious or Deadly physical wound, whisper the GM a card with the quick-and-dirty cyberware damage check (grade resistance, secondary effects), dermal plating/sheathing degradation and scarring. Everything is a GM click and stays editable on the sheet (Cybertechnology pp.44–49, 56).",
    scope: "world", config: true, type: Boolean, default: false,
    onChange: () => { for (const a of game.actors) if (a.type === "character" && a.sheet?.rendered) a.sheet.render(); }
  });

  // Move-by-wire complications (Cybertechnology pp.54–55): scheduled-test notices and
  // seizure prompts to the GM. Off = no prompts; recorded history still applies.
  game.settings.register("sr2e", "mbwComplications", {
    name: "Move-by-wire complications (Cybertechnology)",
    hint: "Prompt the GM for move-by-wire complication tests on the game clock (every 3–6 months by level) and for chronic TLE-x seizure checks. Every outcome is the GM's click (Cybertechnology pp.54–55).",
    scope: "world", config: true, type: Boolean, default: true,
    onChange: () => { for (const a of game.actors) if (a.type === "character" && a.sheet?.rendered) a.sheet.render(); }
  });

  // Cybertechnology's optional social penalties (p.57–58). The numbers are always
  // derived; this gates the roll-dialog box, the sheet line and the contact check.
  game.settings.register("sr2e", "cyberSocial", {
    name: "Cyberware social penalties (Cybertechnology)",
    hint: "Heavily chromed characters take +1 TN per 2 points of Essence lost (beyond the first .5) on Charisma and social-skill tests (a box in the roll dialog you can untick), and contacts can be checked against the Contact Reactions Table (Cybertechnology p.57–58).",
    scope: "world",
    config: true,
    type: Boolean,
    default: false,
    onChange: () => { for (const a of game.actors) if (a.type === "character") a.sheet?.rendered && a.sheet.render(); }
  });

  game.settings.register("sr2e", "autoChargePurchases", {
    name: "Auto-charge purchases",
    hint: "When an item with a cost is dragged onto a character sheet, deduct its street price (cost × Street Index) from the character's nuyen. The gear tab's sell button refunds what was paid.",
    scope: "world",
    config: true,
    type: Boolean,
    default: true
  });

  // More Metahumans (SR2E p.42, optional). The rule reduces the required
  // Metahuman Race priority from A to C and shifts the Magic priorities. The
  // extra Karma Pool point a metahuman normally starts with exists to offset
  // that expense, so the book withdraws it when the rule is in use: p.47,
  // "unless the More Metahumans optional rule is in use, in which case they
  // only get the standard 1 point."
  //
  // ONLY the Karma consequence is automated. The priority-table half is left to
  // the GM deliberately: the rule names the new Magic priorities for A and B
  // and says nothing about C, and guessing that entry would be inventing a
  // rule. The setting is honest about this in its hint.
  // Selling gear (sr2e-chargen RULINGS R6): refund what was paid, or a fence's percentage of the list value (p.188).
  game.settings.register("sr2e", "saleMode", {
    name: "SR2E.Settings.SaleMode", hint: "SR2E.Settings.SaleModeHint", scope: "world", config: true, type: String,
    choices: { refund: "SR2E.Settings.SaleModeRefund", fence: "SR2E.Settings.SaleModeFence" }, default: "refund"
  });
  game.settings.register("sr2e", "moreMetahumans", {
    name: "SR2E.Settings.MoreMetahumans",
    hint: "SR2E.Settings.MoreMetahumansHint",
    scope: "world",
    config: true,
    type: Boolean,
    default: false,
    onChange: () => {
      // Starting Karma Pool is derived, so every metahuman's capacity changes
      // the moment this flips. Re-prepare and repaint rather than making
      // players reload. Unlinked token actors are synthetic and are NOT in
      // game.actors, so they need collecting off the canvas or an open sheet
      // keeps showing the old pool.
      const seen = new Set();
      const touch = (a) => {
        if (!a || a.type !== "character" || seen.has(a)) return;
        seen.add(a);
        a.prepareData();
        if (a.sheet?.rendered) a.sheet.render(false);
      };
      for (const a of game.actors ?? []) touch(a);
      for (const t of canvas?.tokens?.placeables ?? []) touch(t.actor);
    }
  });

  registerCalendariaSettings();
  registerHealingClockSettings();
  registerBiowareDamage();         // bioware damage (Shadowtech p.6; optional)

  game.settings.register("sr2e", "autoEssence", {
    name: "SR2E.Settings.AutoEssence",
    hint: "SR2E.Settings.AutoEssenceHint",
    scope: "world",
    config: true,
    type: Boolean,
    default: true
  });

  // Which Matrix ruleset the world uses. "core" = the SR2 core rulebook Matrix
  // (default, unchanged). "vr2" = Virtual Realities 2.0 Matrix 2.0 (ACIFS
  // subsystems, Detection Factor, Cybercombat TN table, staged dump shock,
  // tiered program prices). The VR2.0 path is built incrementally behind this
  // flag; see docs/AUDIT-VR2.md. Consumers read it with a try/catch, since data
  // prep can run before settings are registered (cf. autoEssence above).
  game.settings.register("sr2e", "matrixRuleset", {
    name: "Matrix ruleset",
    hint: "Which Matrix rules the table uses. Core Rulebook is the default. Virtual Realities 2.0 swaps in the VR2.0 Matrix 2.0 ruleset: System Tests and the security tally, the Cybercombat TN table, staged icon damage, simsense overload and dump shock.",
    scope: "world",
    config: true,
    type: String,
    choices: { core: "Core Rulebook", vr2: "Virtual Realities 2.0" },
    default: "core",
    // Every client reloads, so no client mixes derived data from one ruleset with
    // roll logic from the other (docs/archive/plans/PLAN-vr2-core.md step 1).
    requiresReload: true
  });

  // Vehicle ruleset (docs/archive/plans/PLAN-vehicles-phase2.md Part 2): the core book's vehicle chapter, or Rigger 2's, which
  // supersedes it. Reload: derived vehicle data and roll logic must never mix the two.
  registerContestSetting();   // the interference-contest journal (5b.4), hidden
  game.settings.register("sr2e", "vehicleRuleset", {
    name: "Vehicle ruleset",
    hint: "Which vehicle rules the table uses. Core Rulebook is the default. Rigger 2 swaps in its standard vehicle operations: the Driving Test, the Speed Rating (up to ×1.5), Stress, system failures, overhauls and repairs. Vehicle combat stays the core rules until Rigger 2 vehicle combat is built. Vehicles keep their stats; with the Rigger 2 module active, imports use its Vehicle List.",
    scope: "world",
    config: true,
    type: String,
    choices: { core: "Core Rulebook", rigger2: "Rigger 2" },
    default: "core",
    requiresReload: true
  });

  // Rigger 2 optional advanced rules (Part 6), one world setting each.
  registerR2Options();

  // VR2.0 optional rule "Utility Options" (pp.102–104; docs/archive/plans/PLAN-vr2-part5b.md). Reload: sizes and prices are derived.
  game.settings.register("sr2e", "vr2UtilityOptions", {
    name: "VR2.0 utility options",
    hint: "Virtual Realities 2.0 only (optional rule, p.102): utilities may carry options (area, chaser, DINAB, limit, one-shot, optimization, penetration, sensitive, skulk, squeeze, targeting) that change their size, price and play.",
    scope: "world", config: true, type: Boolean, default: false, requiresReload: true
  });

  game.settings.register("sr2e", "vr2MultipleImprovements", {
    name: "VR2.0 multiple improvements",
    hint: "Virtual Realities 2.0 optional rule (p.19): only the largest cyberware or magic Intelligence bonus (or the Math SPU's half rating) counts for the Hacking Pool. Off: every bonus adds.",
    scope: "world", config: true, type: Boolean, default: false, requiresReload: true
  });

  game.settings.register("sr2e", "vr2Topology", {
    name: "VR2.0 grid topology",
    hint: "Virtual Realities 2.0 only (p.14–30): grids (LTG, RTG, PLTG) are Host actors, and a decker can only log on to the places the book allows from where he is; one security tally spans an RTG and its LTGs. Off: log on to any host from anywhere.",
    scope: "world", config: true, type: Boolean, default: false,
    onChange: (v) => { if (v && game.user.isActiveGM) import("./grids.mjs").then(m => m.reportJackpointWiring()); }
  });
  game.settings.register("sr2e", "vr2VariableLTG", {
    name: "VR2.0 variable LTG ratings",
    hint: "Virtual Realities 2.0 optional rule (p.28): an LTG's System Ratings may drift by ±1 (a roll button on the LTG's sheet).",
    scope: "world", config: true, type: Boolean, default: false
  });

  // Play-area background shown when no scene is active
  game.settings.register("sr2e", "sceneBackground", {
    name: "Play Area Background",
    hint: "Image shown behind the interface when no scene is active. Scaled to cover the window — 1920×1080 or larger recommended (webp/jpg/png).",
    scope: "world",
    config: true,
    type: String,
    filePicker: "image",
    default: "systems/sr2e/assets/background.webp",
    onChange: () => _applyNoSceneBackground()
  });

  game.settings.register("sr2e", "confirmDelete", {
    name: "Confirm Item Deletion",
    hint: "Show a confirmation dialog before deleting items from character sheets. Disable to delete instantly.",
    scope: "client",
    config: true,
    type: Boolean,
    default: true,
  });

  game.settings.register("sr2e", "theme", {
    name: "Interface Theme",
    hint: "Re-skin the SR2E sheets and chat. Default is the standard purple/cyan look; the others are flavour palettes. Each player sets this independently.",
    scope: "client",
    config: true,
    type: String,
    choices: {
      default:  "Default (Neon Noir)",
      terminal: "Shadownet Terminal (green phosphor)",
      chrome:   "Street Samurai (chrome & blood)",
      matrix:   "Decker (Matrix teal)",
      arcane:   "Mage (arcane violet)",
      rigger:   "Rigger (industrial amber)"
    },
    default: "default",
    onChange: value => applyTheme(value)
  });

  // Migrate the old boolean terminal-theme toggle: a client that had it on keeps
  // the green skin under the new dropdown. Registered hidden so the read works.
  game.settings.register("sr2e", "terminalTheme", {
    scope: "client", config: false, type: Boolean, default: false
  });
}

/** Theme body classes this system may apply (cleared before each switch). */
const SR2E_THEME_CLASSES = [
  "sr2e-theme-terminal", "sr2e-theme-chrome", "sr2e-theme-matrix",
  "sr2e-theme-arcane", "sr2e-theme-rigger", "sr2e-terminal-theme"
];

/**
 * Apply an interface theme by swapping a body class. Each theme (except the
 * default) is a CSS block that overrides the --sr2e-* palette variables; the
 * "terminal" theme also re-uses the existing full-UI green skin class.
 * @param {string} name
 */
function applyTheme(name) {
  const body = document.body;
  body.classList.remove(...SR2E_THEME_CLASSES);
  if (!name || name === "default") return;
  body.classList.add(`sr2e-theme-${name}`);
  if (name === "terminal") body.classList.add("sr2e-terminal-theme");
}

/* -------------------------------------------- */
/*  Combat Hooks                                */
/* -------------------------------------------- */

/**
 * Recoil and targets engaged accumulate per Combat Phase (SR2E p.92–93). They
 * are not zeroed at a boundary: they carry the phase key they were committed
 * under and read as empty once it moves on (module/engagement.mjs). Every
 * turn/round change bumps the combat's phase counter IN THE SAME WRITE, so no
 * attack can land in the gap — SR2ECombat's methods do it explicitly (they also
 * cover a turn index that does not change), and this covers manual tracker
 * edits.
 */
Hooks.on("preUpdateCombat", (combat, changed) => injectPhaseSeq(combat, changed));
// The sheets show the recoil still in force, which a phase change alters
// without touching the actor — re-render the combatants' open sheets.
Hooks.on("updateCombat", (combat, changed) => {
  if (!foundry.utils.hasProperty(changed, "flags.sr2e.phaseSeq")) return;
  for (const c of combat.combatants) if (c.actor?.sheet?.rendered) c.actor.sheet.render();
});

// Fields whose change IS a purchase decision — "which variant did the character
// buy?". Changing one charges or refunds the difference.
//
// Deliberately NOT here, though they all feed the price: ratingStats, cost,
// streetIndex, multiplier, costPerForce. Those are CATALOG/AUTHORSHIP metadata. A
// GM fixing a market price or repairing a rating table must never retroactively
// transact against every character who owns the item. They are still READ below —
// each configuration is priced with its own row and Street Index — they just don't
// TRIGGER anything.
const PURCHASE_DRIVERS = ["rating", "options", "objectCodeOnly", "grade", "bodySystem", "force", "grantedSkillCategory",
                          "bondedWeaponId", "category", "focusType", "strengthMinimum", "secondhandDiscount",
                          // A cyberlimb option is priced by where it's attached (Cybertechnology p.51).
                          "linkedLimbId", "limbSurcharge", "limbAdjacent",
                          // A single cybereye is 60% of a pair (Cybertechnology p.45).
                          "eyes",
                          // Second-hand cyberware is half price (SSC p.100).
                          "secondhand"];

// A cyberlimb option's placement facts are RECORDED when it's attached, not inferred
// from live siblings (docs/archive/plans/PLAN-cybertechnology-phase3.md §4): +10% if its new limb
// already carries a different enhancement type, and the 60,000¥ lower-arm rate next to
// an enhanced hand. Reassessed ONLY on the option's own link change; registered before
// the purchase hook, for every user and item, so the facts are right even unpaid or with
// auto-charge off, and the purchase hook prices (and rolls back) them as drivers.
Hooks.on("preUpdateItem", (item, changes, options) => {
  if (item.type !== "cyberware" || options?.sr2eKeepPlacementFacts) return;
  const link = changes.system?.linkedLimbId;
  if (link === undefined || link === item.system.linkedLimbId || !item.system.limbOption) return;
  const facts = placementFactsFor(item, link);
  foundry.utils.setProperty(changes, "system.limbSurcharge", facts.limbSurcharge);
  foundry.utils.setProperty(changes, "system.limbAdjacent", facts.limbAdjacent);
});

/** A limb option's placement facts if it were linked to `link`, from its live siblings. */
function placementFactsFor(item, link) {
  const siblings = (item.parent?.items ?? []).filter(i => i.type === "cyberware" && i.id !== item.id).map(i => ({
    id: i.id, kind: i.system.limbOption ? i.system.limbIdentity?.optionKind ?? null : null,
    linkedLimbId: i.system.limbOption ? i.system.linkedLimbId : "",
    limbType: i.system.limbIdentity?.role === "limb" ? i.system.limbIdentity.type : null, side: i.system.side
  }));
  const { limbSurcharge, limbAdjacent } = placementFacts(item.system.limbIdentity?.optionKind ?? null, link, siblings);
  return { limbSurcharge, limbAdjacent };
}

// Charge (or refund) the nuyen difference when a purchased item's configuration
// changes on a character. Runs in preUpdateItem so an unaffordable upgrade can be
// VETOED. Only re-prices items the character actually bought (a `paid` flag exists —
// Alt-dropped/GM-gifted items, which have none, are left alone). Respects the
// autoChargePurchases setting and the chargen list-vs-street rule, and folds the new
// paid total into the same update.
// A spell focus's `spent` ceiling is its own (dynamic) rating, which a schema
// NumberField cannot express as `max`. So lowering the rating on a spent focus —
// Rating 4 with 4 spent, edited down to Rating 2 — writes only `force` and leaves
// `spent: 4` above its ceiling, making `remaining` negative. Normalise here so
// the invariant holds however the field is changed, not only on the spend path.
// Squeeze (VR2.0 p.104): an unloaded copy is compressed again — its decompression receipt goes with the load.
// Programming (plan 5b §4): the design is fixed while a task writes it.
/** The apply's write makes the design EXACTLY its target, with its marker (code R1 #2, R2 #1). */
function applyIsExact(item, changes, pend) {
  const sys = changes.system ?? {};
  if (changes.flags?.sr2e?.upgradeApplied !== pend.gen || "name" in changes
    || !Object.keys(sys).every(k => ["rating", "options", "manufacturer", "loadGen"].includes(k))) return false;
  // The design after this write (fields the write leaves out keep their current values).
  const after = { ...designOf(item), ...("rating" in sys ? { rating: sys.rating } : {}), ...("manufacturer" in sys ? { manufacturer: sys.manufacturer } : {}),
    ...("options" in sys ? { options: sys.options.map(o => ({ kind: o.kind, rating: o.rating, target: o.target })) } : {}) };
  return foundry.utils.objectsEqual(after, pend.design);
}

Hooks.on("preUpdateItem", (item, changes, options) => {
  if (item.type !== "program") return;
  if (changes.system?.loaded === false && item.flags?.sr2e?.decompressed != null) {
    foundry.utils.setProperty(changes, "flags.sr2e.-=decompressed", null);
  }
  // Everything `designOf` (programming.mjs) captures, identity included, while a task is writing it.
  // Part 6a-1: a frame core's design too, and while it is being LOADED as well as written (R1 #6).
  // Upgrading (VR2.0 p.107; PLAN-vr2-upgrading §2): also while an upgrade is complete but not yet applied, and its
  // eligibility (source, command set) with it. The sequencer's apply is the one write let through.
  const ps = programmingState(item), pend = pendingUpgrade(item);
  if (pend && options?.sr2eUpgradeApply === pend.gen && applyIsExact(item, changes, pend)) return;
  // The applied marker is written only by that exact apply: a marker alone would end the pending state unapplied (R3 #1).
  if (changes.flags?.sr2e && "upgradeApplied" in changes.flags.sr2e) {
    ui.notifications.warn(`${item.name}: only the upgrade's own apply marks it applied.`);
    return false;
  }
  const keys = ["rating", "multiplier", "options", "damageLevel", "offense", "manufacturer", "category", "frameCore",
    ...(ps.task?.upgrade && (ps.writing || pend) ? ["objectCodeOnly", "commandSet"] : [])];
  if ((ps.writing || pend || loadingState(item).writing) && ("name" in changes || keys.some(k => k in (changes.system ?? {})))) {
    ui.notifications.warn(pend ? `${item.name}'s upgrade is complete and being applied: its design is fixed until then.`
      : `${item.name} is being ${loadingState(item).writing ? "loaded" : ps.task?.upgrade ? "upgraded" : "programmed"}: its design is fixed until the task completes (or abandon the task).`);
    return false;
  }
});

Hooks.on("preUpdateItem", (item, changes) => {
  if (item.type !== "focus") return;
  const nextForce = changes.system?.force ?? item.system.force;
  const nextSpent = changes.system?.spent ?? item.system.spent;
  const fixed = normalisedFocusSpent(nextSpent, nextForce);
  if (fixed !== nextSpent) foundry.utils.setProperty(changes, "system.spent", fixed);
});

/**
 * The nuyen a configuration change of a BOUGHT item costs (+) or refunds (−), priced from
 * the LIVE item: each side at its own rating row and Street Index, chargen at list, and
 * a refund never pays out more than was really paid. 0 = no money moves.
 */
function repriceDelta(item, changed, paid) {
  const actor = item.parent;
  let vr2 = false;
  try { vr2 = game.settings.get("sr2e", "matrixRuleset") === "vr2"; } catch (e) { /* core */ }
  // The AUTHORED price and Street Index — never the prepared ones. `system.cost` on
  // a skillsoft is already DERIVED for the current rating, and `system.streetIndex`
  // has been overwritten by the active rating row; feeding either back in prices the
  // OLD configuration and the delta collapses to zero.
  const authoredCost = item._source.system?.cost ?? 0;
  const flatSI       = item._source.system?.streetIndex;
  // A weapon focus prices off its BONDED WEAPON's Reach (p.126), so each side must
  // resolve its own weapon. Using the changed id for both sides would make a rebond
  // price identically old and new — the very zero-delta bug this fixes.
  const reachOf = (id) => {
    const w = id ? actor.items.get(id) : null;
    return w?.type === "weapon" ? (w.system.reach ?? 0) : null;
  };
  const sysFor = (over) => ({
    type: item.type, grade: item.system.grade, rating: item.system.rating, bodySystem: item.system.bodySystem,
    ratingStats: item.system.ratingStats, cost: authoredCost,
    category: item.system.category, grantedSkillCategory: item.system.grantedSkillCategory,
    multiplier: item.system.multiplier, costPerForce: item.system.costPerForce,
    force: item.system.force, focusType: item.system.focusType,
    bondedWeaponId: item.system.bondedWeaponId,
    // Bows price off Strength Minimum (100¥ x Str Min), so re-pricing a Str-Min
    // change needs both fields to reach derivedItemCost's weapon branch.
    strengthMinimum: item.system.strengthMinimum, costPerStrengthMin: item.system.costPerStrengthMin,
    secondhandDiscount: item.system.secondhandDiscount,
    // Cyberlimb options (Cybertechnology p.31, p.51): priced by their placement.
    limbOption: item.system.limbOption, costPerRating: item.system.costPerRating,
    costMultiplierOfBase: item.system.costMultiplierOfBase, linkedLimbId: item.system.linkedLimbId,
    limbSurcharge: item.system.limbSurcharge, limbAdjacent: item.system.limbAdjacent,
    eyes: item.system.eyes, secondhand: item.system.secondhand, objectCodeOnly: item.system.objectCodeOnly,
    // Utility options (VR2.0 p.103): which are active depends on the rating, so each side gets its own (code review R1 #4).
    activeOpts: item.type === "program" && utilityOptionsOn()
      ? activeOptions(item.system.utility, over.rating ?? item.system.rating, over.options ?? item.system.options ?? []).active : item.system.activeOpts,
    ...over
  });
  const oldSys = sysFor({});
  const newSys = sysFor(changed);
  const limbTypeOf = (id) => {
    const l = id ? actor.items.get(id) : null;
    return l?.system.limbIdentity?.role === "limb" ? l.system.limbIdentity.type : null;
  };
  const ctxFor = (sys) => ({ authoredCost, vr2, bondedWeaponReach: reachOf(sys.bondedWeaponId),
    limbType: limbTypeOf(sys.linkedLimbId), limbOptionKind: item.system.limbIdentity?.optionKind ?? null,
    ...wareCtx(actor.items, item) });
  const oldBase = itemBaseCost(oldSys, ctxFor(oldSys));
  const newBase = itemBaseCost(newSys, ctxFor(newSys));

  const inChargen = !!actor.system.chargen?.inProgress;
  // Each side is priced at ITS OWN Street Index: the SI can live on the rating row,
  // so a rating change moves it too.
  const priceOf = (c, sys) =>
    inChargen ? c : streetPrice(c, ratedStreetIndex(sys.ratingStats, sys.rating, flatSI));
  const oldPrice = priceOf(oldBase, oldSys);
  const newPrice = priceOf(newBase, newSys);
  if (oldPrice === newPrice) return 0;
  let delta = Math.round(newPrice - oldPrice);

  // A refund is computed from the CURRENT price tables, but `paid` is what the
  // character really handed over, and the two disagree whenever a price moves
  // under a saved item — a GM edits a cost, or a rules fix lands (the alphaware
  // ×2→×3 correction did exactly that). Paying out the raw delta would then
  // refund money that was never spent.
  //
  // Settle instead on the invariant that survives any price drift: after a
  // downgrade you are left having paid the new configuration's price — or less,
  // if you got it cheaper than that to begin with. So a legacy ×2 alphaware
  // (paid 200k, now listed 300k) downgraded to a 100k standard piece refunds
  // 100k and leaves 100k paid, rather than refunding the full 200k and handing
  // over the standard ware for nothing.
  if (delta < 0) delta = Math.min(paid, Math.round(newPrice)) - paid;
  return delta;
}

/** A purchase driver that really changed, against the live item. */
function changedDrivers(item, changes) {
  const changed = {};
  for (const k of PURCHASE_DRIVERS) {
    const v = changes.system?.[k];
    // A program's options (VR2.0 p.107: the design size prices it) compare by value.
    if (k === "options") { if (v !== undefined && item.type === "program" && !foundry.utils.objectsEqual({ o: v }, { o: item._source.system.options ?? [] })) changed[k] = v; }   // bare arrays never compare equal
    else if (v !== undefined && v !== item.system[k]) changed[k] = v;
  }
  return changed;
}

/** A bought item on a character with auto-charge on: its configuration changes cost money. */
function chargesFor(item) {
  const actor = item.parent;
  if (!(actor instanceof Actor) || actor.type !== "character") return false;
  let autoCharge = true;
  try { autoCharge = game.settings.get("sr2e", "autoChargePurchases"); } catch (e) { /* default on */ }
  return autoCharge && item.getFlag("sr2e", "paid") != null;   // free / GM-gifted items aren't charged
}

// Second-hand cyberware (SSC p.100; docs/archive/plans/PLAN-secondhand-cyberware.md): a failed part is
// cleared only by a GM, and can't be re-graded or re-rated (no refund leaks through
// repriceDelta) — replace it. Delta is always custom-made, never second-hand
// (Cybertechnology p.42): refused as a TRANSITION, so an existing bad record still edits.
Hooks.on("preUpdateItem", (item, changes, options, userId) => {
  if (game.user.id !== userId || item.type !== "cyberware") return;
  const sys = changes.system ?? {};
  if (sys.secondhandFailed !== undefined && sys.secondhandFailed !== item.system.secondhandFailed
      && !game.user.isGM && !options?.sr2eSecondhandSettle) {
    ui.notifications.warn("Only the GM can change whether a second-hand part has failed.");
    return false;
  }
  const failedAfter = sys.secondhandFailed ?? item.system.secondhandFailed;
  if (item.system.secondhandFailed && failedAfter && Object.keys(changedDrivers(item, changes)).length) {
    ui.notifications.warn(`${item.name} has failed — it can't be re-graded or re-rated: replace it (SSC p.100).`);
    return false;
  }
  const badNow = item.system.grade === "delta" && item.system.secondhand;
  const badAfter = (sys.grade ?? item.system.grade) === "delta" && (sys.secondhand ?? item.system.secondhand);
  if (badAfter && !badNow) {
    ui.notifications.warn("Delta-grade cyberware is always custom-made — it can't be second-hand (Cybertechnology p.42). Untick second-hand first.");
    return false;
  }
});

// A regraded eye is a different eye: its accessories were bought at its grade
// (Cybertechnology p.45), so a cybereye with bought accessory rows keeps its grade.
Hooks.on("preUpdateItem", (item, changes, options, userId) => {
  if (game.user.id !== userId || item.type !== "cyberware" || item.system.wareRule !== "cybereye-pair") return;
  const grade = changes.system?.grade;
  if (grade === undefined || grade === item.system.grade || !rowsPaid(item.system.modules ?? [])) return;
  ui.notifications.warn(`${item.name} has accessories bought at its grade: remove them (refunded) before changing its grade.`);
  return false;
});

// Charge (or refund) the difference when a BOUGHT item's configuration changes on a
// character (docs/archive/plans/PLAN-money-queue-and-eye-accessories.md, A2). The change itself moves
// into the actor's money queue: this hook vetoes the direct write and re-issues it from
// repriceQueued, where the live price, the charge, the `paid` flag and any rollback
// settle in ONE entry — a sale, purchase or second change on this client waits behind it.
Hooks.on("preUpdateItem", (item, changes, options, userId) => {
  if (game.user.id !== userId || options?.sr2eNoCharge || options?.sr2eQueued) return;
  if (!Object.keys(changedDrivers(item, changes)).length || !chargesFor(item)) return;
  if (unfinishedCymImplant(item.parent, item)) {
    ui.notifications.warn(`${item.name} belongs to an unfinished cybermantic operation: finish or cancel it first.`);
    return false;
  }
  const request = foundry.utils.deepClone(changes);
  delete request._id;
  repriceQueued(item, request);
  return false;
});

/** Apply a configuration change to a bought item inside its owner's money queue. */
function repriceQueued(item, changes) {
  const actor = item.parent, esc = foundry.utils.escapeHTML;
  const rerender = () => { item.sheet?.rendered && item.sheet.render(); actor.sheet?.rendered && actor.sheet.render(); };
  return moneyQueue(actor, async () => {
    const live = actor.items.get(item.id);
    if (!live) return false;
    // Placement facts: the queued write carries its own (sr2eKeepPlacementFacts), so
    // recompute them exactly when the placement hook would — the link really changes.
    if (changes.system) { delete changes.system.limbSurcharge; delete changes.system.limbAdjacent; }
    const link = changes.system?.linkedLimbId;
    if (link !== undefined && link !== live.system.linkedLimbId && live.system.limbOption) {
      Object.assign(changes.system, placementFactsFor(live, link));
    }
    const changed = changedDrivers(live, changes);
    const opts = { sr2eQueued: true, sr2eKeepPlacementFacts: true };
    if (!Object.keys(changed).length || !chargesFor(live)) {
      if (!(await updated(live.update(changes, opts), "item change"))) rerender();
      return true;
    }
    const paid = live.getFlag("sr2e", "paid") ?? 0;
    const delta = repriceDelta(live, changed, paid);
    const nuyen = actor.system.nuyen ?? 0;
    if (delta > 0 && nuyen < delta) {
      ui.notifications.warn(`${actor.name} can't afford to change ${live.name} — needs ${delta}¥ more (has ${nuyen}¥). Change refused.`);
      rerender();
      return false;
    }
    // Snapshot every driver being changed, so a rollback restores all of them.
    const revert = {};
    for (const k of Object.keys(changed)) revert[`system.${k}`] = live.system[k];
    if (!(await updated(live.update(changes, opts), "item change"))) {
      ui.notifications.error(`${live.name} couldn't be changed — nothing was charged.`);
      rerender();
      return false;
    }
    if (!delta) return true;
    const undo = async (why) => {
      if (await applyUpdate(live, revert, { sr2eNoCharge: true, sr2eKeepPlacementFacts: true }, "item rollback")) {
        ui.notifications.error(`Purchase failed for ${live.name} — change reverted, no money spent (${why}).`);
      } else {
        ui.notifications.error(`${live.name}: the purchase failed and the item could NOT be reverted — it is changed and unpaid (${why}). Fix it by hand.`, { permanent: true });
      }
    };
    if (!(await adjustNuyen(actor, -delta))) { await undo(delta > 0 ? "couldn't charge" : "couldn't refund"); return false; }
    if (!(await updated(live.setFlag("sr2e", "paid", Math.max(0, (live.getFlag("sr2e", "paid") ?? 0) + delta)), "paid flag"))) {
      if (await adjustNuyen(actor, delta)) await undo("couldn't record the price");
      else ui.notifications.error(`${live.name}: ${Math.abs(delta)}¥ moved but its price couldn't be recorded, and the money couldn't be put back. Fix ${esc(actor.name)}'s nuyen by hand.`, { permanent: true });
      return false;
    }
    ui.notifications.info(`${actor.name} ${delta > 0 ? "pays" : "refunds"} ${Math.abs(delta)}¥ to change ${live.name} — ${actor.system.nuyen ?? 0}¥ left.`);
    return true;
  }, "reprice");
}

// Single active cyberdeck — belt-and-suspenders for when deck.active is set true
// outside the activateDeck action (Adventure import, a direct item edit). When
// one deck becomes active, switch the others off. Only the user who made the
// change runs it (avoids every client firing), and reacting solely to
// active→true means the resulting active→false cascade is a no-op — no recursion.
Hooks.on("updateItem", async (item, changes, options, userId) => {
  if (game.user.id !== userId) return;
  // Both kinds of deck compete for the single active slot: a gear cyberdeck and
  // an INSTALLED cranial deck ("C2", Matrixware — Shadowtech p.54).
  const isDeck = (i) => (i.type === "gear" && i.system.category === "cyberdeck") ||
                        (i.type === "cyberware" && i.system.cranialDeck && workingImplant(i.parent, i));
  if (changes.system?.deck?.active !== true) return;
  // A C2 that isn't in your head can never be the active deck — a direct item
  // edit could still try, so force it back off rather than let it hold the slot
  // (the deck snapshot ignores it, which would leave the Matrix tab dead).
  if (item.type === "cyberware" && item.system.cranialDeck && !item.system.installed) {
    return item.update({ "system.deck.active": false }, { sr2eNoCharge: true });
  }
  if (!isDeck(item)) return;
  const actor = item.parent;
  if (!actor) return;
  const others = actor.items.filter(i => i.id !== item.id && isDeck(i) && i.system.deck?.active);
  if (others.length) {
    await actor.updateEmbeddedDocuments("Item",
      others.map(i => ({ _id: i.id, "system.deck.active": false })));
  }
});

/* -------------------------------------------- */
/*  Wound Status Markers                        */
/* -------------------------------------------- */

const WOUND_STATUS_IDS = {
  Light:    "sr2e-wound-light",
  Moderate: "sr2e-wound-moderate",
  Serious:  "sr2e-wound-serious"
};

/**
 * Mirror an actor's wound level onto token status markers.
 * Characters/NPCs: Light/Moderate/Serious markers; "unconscious" when the
 * Stun monitor fills; "dead" overlay when the Physical monitor fills
 * (Deadly = unconscious and near death, SR2E p.112). Vehicles use the same
 * markers for their damage level, with "dead" when Destroyed.
 * Runs on the active GM's client only, so it works regardless of who
 * applied the damage.
 */
async function _syncWoundStatuses(actor) {
  let markerLevel = null;   // which of the three wound markers to show
  let unconscious = false;
  let dead = false;

  if (actor.type === "character" || actor.type === "npc") {
    const level = actor.system.woundLevel;
    markerLevel = WOUND_STATUS_IDS[level] ?? null;
    unconscious = (actor.system.conditionMonitor?.stun?.value ?? 0) >= 10;
    dead        = (actor.system.conditionMonitor?.physical?.value ?? 0) >= 10;
    if (dead) markerLevel = null;
  } else if (actor.type === "vehicle") {
    const level = actor.system.damageLevel;
    markerLevel = WOUND_STATUS_IDS[level] ?? null;
    dead = level === "Destroyed";
  } else {
    return;
  }

  for (const id of Object.values(WOUND_STATUS_IDS)) {
    const active = id === markerLevel;
    if (actor.statuses.has(id) !== active) {
      await actor.toggleStatusEffect(id, { active });
    }
  }
  if (actor.statuses.has("unconscious") !== unconscious) {
    await actor.toggleStatusEffect("unconscious", { active: unconscious });
  }
  if (actor.statuses.has("dead") !== dead) {
    await actor.toggleStatusEffect("dead", { active: dead, overlay: true });
  }
}

// Defaults for the singleton-style Matrix entities (IC, Host):
//  - Linked prototype tokens, so a token IS the sidebar actor (not a divergent
//    copy — avoids the "edited the token, sidebar actor unchanged" confusion).
//  - A themed default icon (server for a Host, chip for IC) in place of the
//    generic mystery-man, used for both the sheet image and the token.
const MATRIX_DEFAULT_ICONS = {
  host: "systems/sr2e/assets/icons/host-server.svg",
  ic:   "systems/sr2e/assets/icons/ic-chip.svg"
};

// Actor types that should use a LINKED prototype token by default, so a token
// dragged to the canvas IS the sidebar actor — editing it (spending karma,
// taking damage) updates the directory actor instead of a divergent copy.
// PCs are unique; IC/Host are singletons. NPCs/critters/spirits stay unlinked
// (you often want several independent copies).
const LINKED_PROTOTYPE_TYPES = new Set(["character", "ic", "host"]);

Hooks.on("preCreateActor", (actor, data) => {
  const updates = {};

  if (LINKED_PROTOTYPE_TYPES.has(actor.type) && data.prototypeToken?.actorLink === undefined) {
    updates["prototypeToken.actorLink"] = true;
  }

  // The embedded-items payload is built ONCE, here. Two hooks each calling
  // updateSource({items}) would clobber each other — the second one re-maps the
  // ORIGINAL data.items and silently drops whatever the first appended.
  if (actor.type === "character") {
    // Build from the actor's OWN source, not from `data`: constructing the
    // document assigned an _id to every embedded item, and updateSource merges
    // an items array BY _id. Entries rebuilt from `data` carry none, so they
    // are APPENDED as duplicates instead of rewriting the skills they were
    // meant to fix — which is exactly how the first version of this silently
    // did nothing. Appending Unarmed Strike works for the same reason: no _id
    // means "add this one".
    const src = actor._source.items ?? [];
    const raw = data.items ?? [];
    let items = src;
    let touched = false;

    // Skills embedded in an Actor.create payload are descendants of the ACTOR's
    // creation and never see preCreateItem, so the pending-skill rule has to be
    // applied here too, or a whole character imported mid-creation would arrive
    // finalized while one added a second later did not. `chargen.inProgress`
    // defaults to TRUE, so this is the common path: a bare
    // Actor.create({type: "character", items: [...]}) lands mid-creation.
    if (actor.system.chargen?.inProgress && src.some(i => i?.type === "skill")) {
      items = src.map((i, n) => i?.type === "skill"
        // The _id comes from the cleaned source; the ARITHMETIC reads the raw
        // payload beside it, because cleaning already filled in `rating`'s
        // schema default of 1 and a blank skill would be handed a free point.
        // `src` is built from `data.items` in order, so they align.
        ? foundry.utils.mergeObject(foundry.utils.deepClone(i),
            { system: pendingSkillLifecycle(raw[n]?.system ?? i.system) })
        : i);
      touched = true;
    }

    // Default unarmed attack (skip imports that already carry one)
    if (!items.some(i => i.name === UNARMED_STRIKE_DATA.name)) {
      items = [...items, UNARMED_STRIKE_DATA];
      touched = true;
    }

    if (touched) updates["items"] = items;
  }

  // Themed default icon for the Matrix singletons (Host server / IC chip).
  if (actor.type in MATRIX_DEFAULT_ICONS) {
    const defaultImg = "icons/svg/mystery-man.svg";
    if (!data.img || data.img === defaultImg) {
      const icon = MATRIX_DEFAULT_ICONS[actor.type];
      updates["img"] = icon;
      if (!data.prototypeToken?.texture?.src || data.prototypeToken.texture.src === defaultImg) {
        updates["prototypeToken.texture.src"] = icon;
      }
    }
  }

  if (Object.keys(updates).length) actor.updateSource(updates);
});

// Setting a character's prototype-token image also sets the sheet portrait,
// so art only has to be picked once (unless the same update sets img itself).
Hooks.on("preUpdateActor", (actor, changes) => {
  if (actor.type !== "character") return;
  if (!game.settings.get("sr2e", "syncPortraitToToken")) return;
  const tokenSrc = changes.prototypeToken?.texture?.src;
  if (tokenSrc && changes.img === undefined) changes.img = tokenSrc;
});

// "Creation in progress" is a ONE-WAY switch for players: they can finish
// creation, but only a GM can reopen it.
//
// It isn't cosmetic — while it's on, auto-charged purchases pay the LIST price
// with no Street Index markup (see the preUpdateItem purchase hook). A player
// who flips it back on is buying at book prices mid-campaign, so re-opening
// creation is a GM call.
//
// Vetoing only the off -> on transition leaves every other path alone: turning
// it off, a GM doing anything, and any update that doesn't touch the flag.
/**
 * Finalize a character's pending skills when creation is finished
 * (SR2E p.70: the Concentration/Specialization arithmetic is creation-only).
 *
 * Hooked on the chargen.inProgress true -> false transition, which is how the
 * sheet's checkbox finishes creation. Foundry has no atomic multi-document
 * transaction, so the ORDER matters and both failure modes are handled:
 *
 *  - skills fail to update  -> veto the flag change; creation stays open.
 *  - skills update, flag write fails -> a valid, recoverable state. Finalization
 *    is irreversible, so nothing is rolled back; the GM unchecks the box again
 *    and this runs a second time.
 *
 * That second case is why this must be IDEMPOTENT: re-running it with every
 * skill already finalized is a no-op that lets the flag write retry.
 */
const FINALIZING = new Set();

export async function finalizePendingSkills(actor) {
  const pending = actor.items.filter(
    (i) => i.type === "skill" && !i.system.ratingsFinalized);
  if (!pending.length) return { ok: true, finalized: 0 };

  // Validate everything BEFORE writing anything, so a single bad skill does not
  // leave half the sheet finalized.
  const problems = [];
  const updates = [];
  for (const item of pending) {
    const hasConc = !!item.system.concentration?.name;
    const hasSpec = !!item.system.specialization?.name;
    const allocated = Number.isInteger(item.system.allocated)
      ? item.system.allocated
      // A pending skill that predates the field: invert the manual reduction.
      : allocationFromLegacyRating(item.system.rating, hasConc, hasSpec);

    if (allocated === 0 && !hasConc && !hasSpec) {
      // A row the player added and never filled in. Not a rules problem — a
      // blank skill finalizes at 0 rather than jamming the whole sheet.
      updates.push({ _id: item.id, "system.allocated": 0,
                     "system.ratingsFinalized": true, "system.rating": 0 });
      continue;
    }
    const check = validateSkillAllocation(allocated, hasConc, hasSpec);
    if (!check.ok) { problems.push(`${item.name}: ${check.reason}`); continue; }
    if (hasSpec && !hasConc) {
      // p.70 grants a Concentration governing the Specialization. Rather than
      // invent its name, ask for it — the rating is known, the name is a choice.
      problems.push(`${item.name}: a specialization needs the concentration it narrows (SR2E p.70).`);
      continue;
    }

    const t = skillTiersFromAllocation(allocated, hasConc, hasSpec);
    const u = {
      _id: item.id,
      "system.allocated": allocated,          // retained as provenance
      "system.ratingsFinalized": true,
      "system.rating": Math.max(0, t.general)
    };
    if (hasConc) u["system.concentration.rating"] = t.concentration;
    if (hasSpec) u["system.specialization.rating"] = t.specialization;
    updates.push(u);
  }

  if (problems.length) return { ok: false, problems };

  const res = await actor.updateEmbeddedDocuments("Item", updates);
  // Do not ASSERT that all or nothing landed — a hook can accept a subset.
  const wrote = Array.isArray(res) ? res.length : 0;
  if (wrote < updates.length) {
    return { ok: false, partial: true, finalized: wrote,
      problems: [`Only ${wrote} of ${updates.length} skills finalized. Finish creation again to complete it — skills already finalized are left alone.`] };
  }
  return { ok: true, finalized: wrote };
}

Hooks.on("preUpdateActor", (actor, changes, options, userId) => {
  if (actor.type !== "character") return;
  // Hooks fire on every client; only the one that asked for this should judge it.
  if (game.user.id !== userId || game.user.isGM) return;
  const blocked = blocksChargenReopen(
    game.user.isGM, actor.system.chargen?.inProgress, changes.system?.chargen?.inProgress);
  if (!blocked) return;
  ui.notifications.warn(game.i18n.localize("SR2E.Chargen.ReopenGMOnly"));
  return false;
});

// A skill created on a character still in creation is PENDING: the player types
// an allocation and p.70's arithmetic derives the tiers from it. Anything created
// anywhere else — an NPC, a world item, a finished character — is authored data
// and keeps the schema's finalized default. This sits on the creation hook rather
// than the Add Skill button so compendium drops and macros get it too.
//
// The lifecycle follows the CHARACTER's phase, not the item's provenance. There
// is deliberately no "but this one was authored" escape hatch: a compendium drop
// and a copy from another actor both arrive carrying the schema's own
// `ratingsFinalized: true`, indistinguishable from a deliberate one, so a
// provenance test would silently leave real drops finalized. While creation is
// open every skill on the sheet is bought with p.70's arithmetic; a GM who wants
// to drop authored ratings finishes creation first.
function pendingSkillLifecycle(raw = {}) {
  // Read the RAW payload, never a prepared system — `rating` carries a schema
  // default of 1, which would hand every blank new skill a free point.
  const allocated = Number.isInteger(raw.allocated)
    // Already pending (copied from another character mid-creation): its
    // allocation IS the answer. Inverting the reduced rating again would
    // double-count the reduction.
    ? raw.allocated
    // Otherwise the general on the payload is the number p.70 already reduced,
    // so invert it to recover what was spent. A blank skill has none: 0.
    : allocationFromLegacyRating(raw.rating ?? 0,
        !!raw.concentration?.name, !!raw.specialization?.name);
  return { ratingsFinalized: false, allocated };
}

// A combat spell arriving without a damage type (old private packs, imports) gets one.
// Spells inside a created actor skip this hook; spellDamageType() infers at use too.
Hooks.on("preCreateItem", (item) => {
  if (item.type === "spell" && item.system.category === "combat" && !item.system.damageType)
    item.updateSource({ "system.damageType": spellDamageType(item) });
});

Hooks.on("preCreateItem", (item, data) => {
  if (item.type !== "skill" || item.parent?.type !== "character") return;
  if (!item.parent.system.chargen?.inProgress) return;
  const l = pendingSkillLifecycle(data?.system);
  item.updateSource({ "system.ratingsFinalized": l.ratingsFinalized,
                      "system.allocated": l.allocated });
});

// Finishing creation finalizes the character's pending skills first (SR2E p.70).
// Vetoing on failure keeps creation open rather than leaving a half-finalized
// sheet; the action is idempotent, so re-finishing completes a partial run.
Hooks.on("preUpdateActor", (actor, changes, options, userId) => {
  if (actor.type !== "character") return;
  if (game.user.id !== userId) return;
  const finishing = actor.system.chargen?.inProgress === true
    && changes.system?.chargen?.inProgress === false;
  if (!finishing || options.sr2eSkillsFinalized) return;

  // The write has to happen before the flag lands, and hooks cannot await, so
  // veto this update and re-issue it once the skills are done.
  // Two finish clicks in flight at once would both see the same pending set and
  // race each other's writes. One finalization per actor at a time.
  if (FINALIZING.has(actor.id)) return false;
  FINALIZING.add(actor.id);

  // Re-issue the CALLER's whole update, not just the flag — a macro or a wider
  // form submit bundles other fields in, and dropping them would lose them.
  const reissue = foundry.utils.deepClone(changes);
  finalizePendingSkills(actor).then((res) => {
    if (!res.ok) {
      ui.notifications.error(
        `Cannot finish creation:<br>${res.problems.join("<br>")}`, { permanent: true });
      return;
    }
    if (res.finalized) {
      ui.notifications.info(
        `${res.finalized} skill${res.finalized === 1 ? "" : "s"} finalized — concentrations and specializations now advance separately with Karma (SR2E p.191).`);
    }
    return actor.update(reissue, { sr2eSkillsFinalized: true });
  }).catch((err) => {
    // The original update is already vetoed, so a silent rejection would leave
    // the sheet looking unchanged with no idea why. Say so; it is idempotent.
    console.error("SR2E | finalizing skills failed", err);
    ui.notifications.error(
      "Finishing creation failed while finalizing skills — creation is still open. Try again.",
      { permanent: true });
  }).finally(() => FINALIZING.delete(actor.id));
  return false;
});

// Finishing creation (the box going off) offers the starting money (SR2E p.47):
// what's left of the Resources at 10:1, plus 3D6 × 1,000¥. Asked of whoever finished it.
Hooks.on("updateActor", (actor, changes, options, userId) => {
  if (actor.type !== "character" || userId !== game.user.id) return;
  // Re-opening creation re-arms the offer for the next finish.
  if (changes.system?.chargen?.inProgress === true && actor.getFlag("sr2e", "startingMoneyGranted")) {
    actor.unsetFlag("sr2e", "startingMoneyGranted").catch(err => console.error("SR2E | starting money marker", err));
    return;
  }
  if (changes.system?.chargen?.inProgress !== false) return;
  offerStartingMoney(actor).catch(err => console.error("SR2E | starting money", err));
});

async function offerStartingMoney(actor) {
  const esc = foundry.utils.escapeHTML, fmt = (n) => `${n.toLocaleString("en-US")}¥`;
  if (actor.getFlag("sr2e", "startingMoneyGranted")) return;
  const unspent = Math.max(0, chargenBudgetOf(actor).resources.remaining);
  const shown = actor.system.nuyen ?? 0;
  const ok = await foundry.applications.api.DialogV2.confirm({
    window: { title: `Starting money — ${actor.name}` }, rejectClose: false,
    content: `<p>Unspent Resources ${fmt(unspent)} become ${fmt(Math.floor(unspent / 10))} (10:1), plus 3D6 × 1,000¥ (SR2E p.47).</p>
      <p>Roll and set ${esc(actor.name)}'s nuyen to the total? It's ${fmt(shown)} now.</p>` });
  if (!ok) return;
  const roll = await new Roll("3d6").evaluate();
  await roll.toMessage({ speaker: ChatMessage.getSpeaker({ actor }), flavor: "Starting money: 3D6 × 1,000¥ (SR2E p.47)" });
  const total = startingMoney(unspent, roll.total);
  // The SET happens in the money queue, against the quote: if anything bought, sold or
  // reopened creation in between, the quote is stale and nothing is written.
  const done = await moneyQueue(actor, async () => {
    const stale = actor.getFlag("sr2e", "startingMoneyGranted") || actor.system.chargen?.inProgress
      || (actor.system.nuyen ?? 0) !== shown || Math.max(0, chargenBudgetOf(actor).resources.remaining) !== unspent;
    if (stale) return false;
    return updated(actor.update({ "system.nuyen": total, "flags.sr2e.startingMoneyGranted": true }), "starting money");
  }, "starting money");
  if (done) ui.notifications.info(`${esc(actor.name)} starts with ${fmt(total)} (${fmt(Math.floor(unspent / 10))} + ${fmt(roll.total * 1000)}).`);
  else ui.notifications.warn(`${esc(actor.name)}'s starting money wasn't set: something changed since the quote (or it was already granted). Re-open and finish creation to get a new quote.`);
}

// Elemental sorcery services (SR2E p.141–142): the conjurer's sheet shows who
// holds each spell and for how long, and its sustain penalty depends on it, so
// re-render it when one of its elementals changes or goes. Render only — no
// document writes here.
function _refreshConjurer(spirit) {
  if (spirit?.type !== "spirit" || !spirit.system?.conjurerUuid) return;
  let caster = null;
  try { caster = fromUuidSync(spirit.system.conjurerUuid); } catch (e) { return; }
  if (!caster) return;
  caster.prepareData?.();
  if (caster.sheet?.rendered) caster.sheet.render(false);
}
// Deleting an elemental that holds a spell (or is still ending one) would leave
// the spell running, or lose the record that blocks recasting it. Banish it
// from the mage's sheet (which ends the spell first), hand the spell back, or
// Finish — then delete.
Hooks.on("preDeleteActor", (actor) => {
  const s = actor.system;
  if (actor.type !== "spirit" || !(s?.pendingExpireSpellUuid || (s?.service === "sustain" && s?.sustainingSpellUuid))) return;
  // A hold on a spell that no longer exists (its caster deleted) can't keep anything running: let the delete through,
  // synchronously, so deleting the elemental right after its caster works (c-post r1 #3).
  const held = s.pendingExpireSpellUuid || s.sustainingSpellUuid;
  if (!fromUuidSync(held)) return;
  ui.notifications.warn(`${actor.name} still holds a spell — banish it from its mage's sheet, hand the spell back, or finish expiring it first.`);
  return false;
});
Hooks.on("updateActor", (actor) => _refreshConjurer(actor));
Hooks.on("deleteActor", (actor) => _refreshConjurer(actor));
// A deleted spell releases the elemental that held it (non-recursive).
Hooks.on("deleteItem", (item) => {
  if (item.type === "spell" && item.isOwner) detachElementalHolder(item);
});
// Deleting the CASTER deletes its spells without a deleteItem per item, so release their elementals here too (else
// the elemental keeps holding a spell that no longer exists and its delete is vetoed forever).
Hooks.on("deleteActor", (actor) => {
  if (!game.users.activeGM?.isSelf) return;
  for (const spell of actor.items?.filter(i => i.type === "spell") ?? []) detachElementalHolder(spell);
});

Hooks.on("updateActor", (actor, changes) => {
  if (game.users.activeGM?.isSelf && changes.system?.conditionMonitor) _syncWoundStatuses(actor);

  // IC defending this host derive their Security Code + alert live from it
  // (ICData.prepareDerivedData). On any host change, re-prepare and re-render
  // linked IC so open sheets/tokens reflect it immediately. (Re-preparing a few
  // IC is cheap, and avoids depending on the change diff's key format.)
  if (actor.type === "host") {
    for (const ic of game.actors) {
      if (ic.type !== "ic" || ic.system.hostUuid !== actor.uuid) continue;
      ic.prepareData();
      if (ic.sheet?.rendered) ic.sheet.render(false);
    }
    // When the host escalates to an ACTIVE alert, deploy its IC (SR2E p.168):
    // notify the GM and drop any of the IC's scene tokens into the live combat.
    const flat = foundry.utils.flattenObject(changes);
    if (game.users.activeGM?.isSelf && flat["system.alert"] === "active") {
      _deployICOnActiveAlert(actor);
    }
  }
});

/**
 * On a host's active alert, alert the GM with the list of defending IC and add
 * any IC tokens on the active scene to the current combat (SR2E p.168). @private
 */
async function _deployICOnActiveAlert(host) {
  const ic = game.actors.filter(a => a.type === "ic" && a.system.hostUuid === host.uuid);
  if (!ic.length) return;

  // Add linked IC tokens on the viewed scene to the active combat, if any.
  let added = 0;
  const combat = game.combat;
  if (combat && canvas?.scene) {
    const toAdd = canvas.tokens.placeables
      .filter(t => t.actor && ic.includes(t.actor) && !combat.getCombatantByToken(t.id))
      .map(t => ({ tokenId: t.id, sceneId: canvas.scene.id, actorId: t.actor.id }));
    if (toAdd.length) { await combat.createEmbeddedDocuments("Combatant", toAdd); added = toAdd.length; }
  }

  const names = ic.map(a => foundry.utils.escapeHTML(a.name)).join(", ");
  await ChatMessage.create({
    speaker: { alias: foundry.utils.escapeHTML(host.name) },
    whisper: ChatMessage.getWhisperRecipients("GM"),
    content: `<div class="sr2e-damage-result">
      <strong><i class="fas fa-bell"></i> ACTIVE ALERT — ${foundry.utils.escapeHTML(host.name)}</strong>
      <br>Deploy the defending IC: ${names}.
      ${added ? `<br><em>${added} IC token${added === 1 ? "" : "s"} added to combat.</em>`
              : `<br><em>Drop the IC tokens onto the scene and add them to the tracker.</em>`}
    </div>`
  });
}

/* -------------------------------------------- */
/*  Chat Message Hooks                          */
/* -------------------------------------------- */

/**
 * Resolve who resists/defends on an attacker-driven card: the attacker's stored
 * target first (so the *target* resists even though the attacker has a token
 * selected), then the clicker's controlled token / assigned character.
 * @param {string} [targetUuid] - The defending actor's UUID baked into the card.
 */
/** Damaging manipulation cards whose resistance is open on THIS client. */
const MANIP_IN_FLIGHT = new Set();

/**
 * Resist a damaging manipulation spell's damage card (SR2E p.158: "as in Ranged
 * Combat", p.131) — Body + Combat Pool vs Power − ½ Impact armour, p.91 complete
 * miss. Everything is derived from ONE snapshot of the card's flag state taken
 * before the first await, and the card is locked on this client from the same
 * moment. Just before any dice, the live card is compared with the snapshot: a
 * Karma spend or someone else's resolution meanwhile aborts with nothing spent.
 * Other clients are not locked (no socket relay at this table's host), so two
 * resolvers confirming inside the same roll-and-apply window remains possible.
 * @param {ChatMessage} message - the damage card
 */
async function resistManipDamage(message) {
  if (MANIP_IN_FLIGHT.has(message.id)) return;
  MANIP_IN_FLIGHT.add(message.id);
  try {
    const snap = foundry.utils.deepClone(message.getFlag("sr2e", "manipDamage"));
    if (!snap || !(snap.successes > 0)) return;
    if (isManipCardResolved(message)) {
      return ui.notifications.warn("That spell's damage has already been resisted.");
    }
    let actor;
    if (snap.targetUuid) {
      // A recorded target that no longer exists must NOT fall back to whoever
      // happens to be selected — that would damage the wrong actor.
      const t = await fromUuid(snap.targetUuid);
      actor = t?.documentName === "Actor" ? t : t?.actor;
      if (!actor) return ui.notifications.warn("The spell's target no longer exists — the GM resolves it.");
    } else {
      actor = await resolveCardDefender("");
      if (!actor) return ui.notifications.warn("Select the defending token (or assign a character) first.");
    }
    if (!mayResistFor(actor)) return ui.notifications.warn(`Only ${actor.name}'s owner, its driver or the GM can resist for it.`);
    if (!["character", "npc", "spirit", "vehicle"].includes(actor.type)) {
      return ui.notifications.warn(`The GM resolves spell damage against a ${actor.type} (SR2E p.108).`);
    }
    // Net staging (p.91 via p.130) on cards that carry the base level; an
    // older card pre-staged the caster's successes and keeps doing so.
    const netStaging = snap.staging === "net";
    const level = netStaging ? snap.baseLevel : stageLevel(snap.baseLevel, netToSteps(snap.successes));
    // A vehicle resists a damaging manipulation "as if [it] were regular weapons" but without the vehicle Power and
    // Damage Code reductions (p.109).
    const resist = actor.type === "vehicle"
      ? (o) => actor.rollVehicleDamageResistance(snap.basePower, level, { ...o, manipulation: true, source: "spell" })
      : (o) => actor.rollDamageResistance(snap.basePower, level, "impact", "physical", { armorCalc: "half_impact", basePower: snap.basePower, ...o });
    const result = await resist({
      attackerSuccesses: snap.successes,
      ...(netStaging ? { stageVs: snap.successes } : {}),
      resolvesMessageId: message.id,
      beforeRoll: async () => {
        const live = game.messages.get(message.id);
        if (!live || isManipCardResolved(live)) {
          ui.notifications.warn("That spell's damage has already been resisted.");
          return false;
        }
        if (live.getFlag("sr2e", "manipDamage")?.successes !== snap.successes) {
          ui.notifications.warn("The caster spent Karma and the damage changed — click Resist again.");
          return false;
        }
        return true;
      }
    });
    // The author or a GM also closes the card; anyone else's outcome message
    // (flags.sr2e.resolves) already marks it resolved.
    if (result && (message.isAuthor || game.user.isGM)) {
      const next = { ...message.getFlag("sr2e", "manipDamage"), resolved: true };
      await message.update({ content: renderManipDamageCard(next), "flags.sr2e.manipDamage": next });
    }
    return result;
  } finally {
    MANIP_IN_FLIGHT.delete(message.id);
  }
}

async function resolveCardDefender(targetUuid) {
  if (targetUuid) {
    const t = await fromUuid(targetUuid);
    const actor = t?.documentName === "Actor" ? t : t?.actor;
    if (actor) return actor;
  }
  return canvas.tokens?.controlled?.[0]?.actor ?? game.user?.character ?? null;
}

/**
 * Launch a flag-backed blast / spread launcher (`blastLaunch` / `spreadLaunch`).
 * Guarded per card; refused once launched. The launch uses the LIVE success
 * total of the attack test (never the displayed count), and only a successful
 * launch is recorded — its outcome message carries `resolves` + the successes
 * used, and the launcher's author re-renders it closed (see the hook below).
 */
const LAUNCH_IN_FLIGHT = new Set();
async function launchFromCard(message, key) {
  if (LAUNCH_IN_FLIGHT.has(message.id)) return;
  const st = message.getFlag("sr2e", key);
  if (!st || isCardResolved(message, key)) return ui.notifications.warn("That has already been launched.");
  LAUNCH_IN_FLIGHT.add(message.id);
  try {
    const liveTotal = () => {
      const t = game.messages.get(st.testMessageId)?.flags?.sr2e?.test;
      return t ? testTotalSuccesses(t) : (st.successes ?? 0);
    };
    let successes = liveTotal();
    // The blast's intended target (p.96). Cards posted before `aim` existed
    // fall back to their stored token, else are chosen now.
    let aim = key === "blastLaunch"
      ? (st.aim ?? (st.centerTokenUuid ? { mode: "token", tokenUuid: st.centerTokenUuid } : { mode: "deferred" }))
      : null;
    if (aim?.mode === "deferred") {
      const pt = await promptForCanvasPoint(st.name, { radius: st.blastType === "smoke" ? smokeCloudRadius(st.name) : blastRadius(st.basePower, blastFalloffRate(st.blastType)), note: "before scatter" });
      if (!pt) return;                                   // cancelled: still retryable
      aim = { mode: "point", x: pt.x, y: pt.y, sceneId: canvas.scene?.id ?? null };
      // The click took time: re-check and re-read (Karma may have landed).
      if (isCardResolved(game.messages.get(message.id), key)) return ui.notifications.warn("That has already been launched.");
      successes = liveTotal();
    }
    const marker = { resolves: message.id, launchSuccesses: successes };
    if (key === "blastLaunch") {
      await resolveBlast({
        centerTokenUuid: aim.mode === "token" ? aim.tokenUuid : "",
        centerPoint: aim.mode === "point" ? aim : null, strictToken: true,
        shooterTokenUuid: st.shooterTokenUuid,
        basePower: st.basePower, baseLevel: st.baseLevel, damageType: st.damageType, blastType: st.blastType,
        attackerSuccesses: successes, delivery: st.delivery, blastName: st.name,
        netStaging: true, calledShot: !!st.calledShot, marker });
    } else {
      await resolveShotgunSpread({ shooterTokenUuid: st.shooterTokenUuid, targetTokenUuid: st.targetTokenUuid,
        basePower: st.basePower, baseLevel: st.baseLevel, damageType: st.damageType, choke: st.choke,
        attackerSuccesses: successes, weaponName: st.name, netStaging: true, calledShot: !!st.calledShot,
        ratedLevel: st.ratedLevel, marker });
    }
  } finally {
    LAUNCH_IN_FLIGHT.delete(message.id);
  }
}

/**
 * Resist a flag-backed ranged damage card (`rangedDamage`). Guarded exactly like
 * resistManipDamage: in flight once per card, refused when gone or resolved,
 * and re-checked in beforeRoll — Karma spent on the attack while the dialog is
 * open means "click again". Reads the card's flag, never the button.
 */
const RANGED_IN_FLIGHT = new Set();
/** Damage-resist buttons being resolved on this client, by "<cardId>#<index>". */
const RESIST_IN_FLIGHT = new Set();

/** Has this button's hit been resisted (or its card deleted)? Any client's result counts. */
function resistRowResolved(rowKey) {
  const [cardId, i] = rowKey.split("#");
  const card = game.messages.get(cardId);
  if (!card) return true;
  if (card.flags?.sr2e?.resolvedRows?.[i]) return true;
  return game.messages.some(m => m.flags?.sr2e?.resolvesRow === rowKey);
}

async function resistRangedDamage(message) {
  if (RANGED_IN_FLIGHT.has(message.id)) return;
  RANGED_IN_FLIGHT.add(message.id);
  try {
    const snap = foundry.utils.deepClone(message.getFlag("sr2e", "rangedDamage"));
    if (!snap || !(snap.successes > 0) || snap.barrier) return;
    if (isCardResolved(message, "rangedDamage")) return ui.notifications.warn("That damage has already been resisted.");
    const actor = await resolveCardDefender(snap.targetUuid);
    if (!actor) return ui.notifications.warn("Select a token (or assign a character) to roll damage resistance.");
    if (!mayResistFor(actor)) return ui.notifications.warn(`Only ${actor.name}'s owner, its driver or the GM can resist for it.`);
    return await actor.rollDamageResistance(snap.power, snap.baseLevel, snap.armorType, snap.damageType, {
      armorCalc: snap.armorCalc, armorMod: snap.armorMod, ammoName: snap.ammoName, basePower: snap.basePower,
      antiVehicle: !!snap.antiVehicle, material: snap.material ?? "",
      attackerSuccesses: snap.successes, stageVs: snap.successes,
      ratedLevel: snap.ratedLevel, calledShot: !!snap.calledShot,
      resolvesMessageId: message.id,
      beforeRoll: async () => {
        const live = game.messages.get(message.id);
        if (!live || isCardResolved(live, "rangedDamage")) {
          ui.notifications.warn("That damage has already been resisted.");
          return false;
        }
        if (live.getFlag("sr2e", "rangedDamage")?.successes !== snap.successes) {
          ui.notifications.warn("The attacker spent Karma and the damage changed — click Resist again.");
          return false;
        }
        return true;
      }
    });
  } finally {
    RANGED_IN_FLIGHT.delete(message.id);
  }
}

/**
 * Author-side close: when an outcome message claims (`resolves`) a flag-backed
 * ranged card or launcher, that card's author — or the GM if the author is
 * away — re-renders it closed, launchers showing the successes the launch used.
 */
// A Spell Defense grant that landed after its target resisted is refunded once (P1.5).
Hooks.on("createChatMessage", (m) => {
  if (m.flags?.sr2e?.spellDefenseGrant || m.flags?.sr2e?.resolvesAttack) refundLateGrants().catch(err => console.error("SR2E | grant refund", err));
});
Hooks.on("updateChatMessage", (m, changes) => {
  if (changes.flags?.sr2e?.spellRes?.phase === "done") refundLateGrants().catch(err => console.error("SR2E | grant refund", err));
});

Hooks.on("createChatMessage", async (outcome) => {
  // A resisted row: its card remembers it too, so deleting the result can't reopen it.
  // One dotted key per row, so two rows finishing together don't overwrite each other.
  const row = outcome.flags?.sr2e?.resolvesRow;
  if (row) {
    const [cardId, i] = row.split("#");
    const src = game.messages.get(cardId);
    if (src && (src.isAuthor || (game.user.isGM && !src.author?.active))) {
      await src.update({ [`flags.sr2e.resolvedRows.${i}`]: true });
    }
  }
  const id = outcome.flags?.sr2e?.resolves;
  const card = id ? game.messages.get(id) : null;
  if (!card) return;
  const mine = card.isAuthor || (game.user.isGM && !card.author?.active);
  if (!mine) return;
  const renderers = { rangedDamage: renderRangedDamageCard, blastLaunch: renderBlastLauncher, spreadLaunch: renderSpreadLauncher };
  for (const [key, render] of Object.entries(renderers)) {
    const st = card.flags?.sr2e?.[key];
    if (!st || st.resolved) continue;
    const next = { ...st, resolved: true,
      ...(outcome.flags.sr2e.launchSuccesses != null ? { launchSuccesses: outcome.flags.sr2e.launchSuccesses } : {}) };
    await card.update({ content: render(next), [`flags.sr2e.${key}`]: next });
  }
  // A net card: its resolver may not own it either; the outcome carries the text.
  const netHit = card.flags?.sr2e?.netHit;
  if (netHit && !netHit.resolved) {
    const next = { ...netHit, resolved: true, resolution: outcome.flags.sr2e.netResolution ?? "" };
    await card.update({ content: renderNetCard(next), "flags.sr2e.netHit": next });
  }
  // A VR2.0 Matrix attack: the defender (often a player resisting GM IC) may not own it.
  const matrix = card.flags?.sr2e?.matrix;
  if (matrix?.ruleset === "vr2" && !matrix.resolved) {
    const next = { ...matrix, resolved: true, resolution: outcome.flags.sr2e.matrixResolution ?? "" };
    await card.update({ content: renderVR2MatrixCard(next), "flags.sr2e.matrix": next });
  }
  // A VR2.0 maneuver's Oppose card.
  const mvr = card.flags?.sr2e?.vr2Maneuver;
  if (mvr && !mvr.resolved) {
    const next = { ...mvr, resolved: true, resolution: outcome.flags.sr2e.vr2ManeuverResolution ?? "" };
    await card.update({ content: renderManeuverCard(next), "flags.sr2e.vr2Maneuver": next });
  }
  // Combat spells (docs/archive/plans/PLAN-combat-spells.md) and healing cards: the resolver may not own the card.
  for (const [key, render] of [["spell", renderCombatSpellCard], ["ram", renderRamCard], ["healing", renderHealingCard]]) {
    const st = card.flags?.sr2e?.[key];
    if (!st || st.resolved) continue;
    const next = { ...st, resolved: true, resolution: "<br><strong>Being resolved — see below.</strong>" };
    await card.update({ content: render(next), [`flags.sr2e.${key}`]: next });
  }
  // Melee: the defender may not own the attack card, so its outcome carries the text.
  const melee = card.flags?.sr2e?.melee;
  if (melee && !melee.resolved) {
    const next = { ...melee, resolved: true, resolution: outcome.flags.sr2e.meleeResolution ?? "" };
    await card.update({ content: renderMeleeAttackCard(next), "flags.sr2e.melee": next });
  }
});

/**
 * Resolve a blast (grenade / rocket / missile / area spell) on the battle map
 * (core p.96). Places a circular MeasuredTemplate at the blast point, gathers
 * every token whose centre falls inside it, and posts a card giving each token
 * its own Impact resist with the blast's Power reduced for distance from ground
 * zero. Per-target staging from the attacker's successes is baked into the
 * resist button's level, so the existing resist handler finishes the job.
 *
 * @param {object} o
 * @param {string} o.centerTokenUuid - TokenDocument UUID at ground zero.
 * @param {number} o.basePower       - Blast Power at ground zero.
 * @param {string} o.baseLevel       - Damage Level (L/M/S/D) before staging.
 * @param {string} o.damageType      - "physical" | "stun".
 * @param {string} o.blastType       - offensive | defensive | concussion.
 * @param {number} o.attackerSuccesses - Successes from the attack Success Test.
 * @param {string} o.blastName        - Display name.
 */
async function resolveBlast({ centerTokenUuid, centerPoint = null, strictToken = false, shooterTokenUuid = "", basePower, baseLevel, damageType, blastType, attackerSuccesses, delivery, blastName, netStaging = false, calledShot = false, marker = null }) {
  if (!canvas?.ready) { ui.notifications.warn("No active scene for the blast."); return false; }
  // Ground zero: a point (p.96 — "choose the intended target"), or a token. A
  // flag-backed launch never falls back to whoever is targeted now.
  let centerTok = null;
  if (centerPoint) {
    if (centerPoint.sceneId !== canvas.scene?.id) {
      ui.notifications.warn("That blast was aimed on another scene — view it to resolve the blast.");
      return false;
    }
  } else {
    const centerDoc = centerTokenUuid ? await fromUuid(centerTokenUuid).catch(() => null) : null;
    centerTok = centerDoc?.parent?.id === canvas.scene?.id ? (centerDoc?.object ?? null) : null;
    if (!centerTok && !strictToken) centerTok = firstTarget() ?? null;
    if (!centerTok) {
      ui.notifications.warn(strictToken
        ? "The blast's target token is not on the viewed scene — the GM resolves it."
        : "Target a token (the blast's ground zero) before resolving the blast.");
      return false;
    }
  }
  // A flag-backed launcher's outcome carries its marker (resolves + the
  // successes the launch used) so any client can tell it has been launched.
  const markFlags = marker ? { flags: { sr2e: { resolves: marker.resolves, launchSuccesses: marker.launchSuccesses } } } : {};
  const falloff = blastFalloffRate(blastType);
  const radiusM = blastType === "smoke" ? smokeCloudRadius(blastName) : blastRadius(basePower, falloff);

  // Scatter (core p.96): all grenades drift; the attack's successes pull it back
  // toward the target (2 m/success for thrown, 4 m for launchers). A miss (0
  // successes) drifts the full roll in a random direction.
  const prof = scatterProfile(delivery || "standard");
  const rolledScatter = (await new Roll(`${prof.dice}d6`).evaluate()).total;
  const scatterM = scatterDistance(rolledScatter, attackerSuccesses || 0, prof.perSuccess);
  let center = centerPoint ? { x: centerPoint.x, y: centerPoint.y } : centerTok.center;
  let scatterNote = "lands on target";
  if (scatterM > 0) {
    // Direction from the Scatter Diagram (p.97), relative to the throw: 1 goes
    // on past the target, 4 bounces back at the thrower. Without a thrower on
    // the map there is no throw direction, so the diagram is read from north
    // and the card says so.
    const shooterTok = shooterTokenUuid ? (await fromUuid(shooterTokenUuid))?.object : null;
    const throwAngle = shooterTok && shooterTok !== centerTok && (shooterTok.center.x !== center.x || shooterTok.center.y !== center.y)
      ? Math.atan2(center.y - shooterTok.center.y, center.x - shooterTok.center.x)
      : -Math.PI / 2;
    const d6 = (await new Roll("1d6").evaluate()).total;
    const angle = scatterBearing(throwAngle, d6);
    const ppm = canvas.grid.size / canvas.grid.distance; // canvas pixels per metre
    center = { x: center.x + Math.cos(angle) * scatterM * ppm, y: center.y + Math.sin(angle) * scatterM * ppm };
    const dir = { 1: "on past the target", 2: "forward-right", 3: "back-right", 4: "back toward the thrower",
                  5: "back-left", 6: "forward-left" }[d6];
    scatterNote = `scatters <strong>${scatterM} m</strong> ${dir} (Scatter Diagram ${d6}${shooterTok ? "" : ", no thrower on the map — read from north"})`;
  }

  // Drop a template at the (possibly scattered) blast point.
  try {
    // Smoke rounds leave a visibility-impairing cloud: the attack dialog
    // auto-detects targets inside it (Visibility Table p.89). Heavy smoke +6,
    // regular/thermal smoke +4 (thermal also defeats thermographic vision).
    const isSmoke  = blastType === "smoke" || /smoke/i.test(blastName ?? "");
    const smokeVis = !isSmoke ? 0
                   : /heavy\s*smoke/i.test(blastName ?? "") ? 6 : 4;
    await createArea(canvas.scene, {
      t: "circle", x: center.x, y: center.y, distance: radiusM,
      fillColor: smokeVis ? "#9a9a9a" : "#ff6a00",
      borderColor: smokeVis ? "#555555" : "#aa2200",
      texture: smokeVis ? "icons/magic/air/fog-gas-smoke-swirling-gray.webp" : "",
      flags: { sr2e: { blast: true, ...(smokeVis ? { visibility: smokeVis } : {}) } }
    });

    // Optional built-in Foundry effect: a negative (darkness) light source over
    // a smoke cloud actually dims vision in the lighting engine. Opt-in — vision
    // effects vary by scene setup, so it's off by default (Clear Blast removes
    // it). Heavier smoke → dimmer.
    if (smokeVis && game.settings.get("sr2e", "smokeDarkness")) {
      try {
        await canvas.scene.createEmbeddedDocuments("AmbientLight", [{
          x: center.x, y: center.y, rotation: 0,
          config: {
            negative: true, dim: radiusM, bright: 0,
            luminosity: smokeVis >= 6 ? -0.75 : -0.5,
            color: "#1a1a1a", alpha: 0.35, angle: 360
          },
          flags: { sr2e: { smoke: true } }
        }]);
      } catch (e) { /* lighting optional; TN modifier still applies */ }
    }
  } catch (e) { /* template optional; resolution still proceeds */ }

  // Smoke does no damage — the cloud (template + auto-applied visibility TN, and
  // the optional darkness light) is the whole effect. Post a note and stop.
  if (blastType === "smoke") {
    // The outcome carries the blast's sound: one sound per created outcome.
    await ChatMessage.create({
      ...foundry.utils.mergeObject(markFlags, { flags: sfxFlags(blastSound("smoke", SFX_KEYS)) }, { inplace: false }),
      content: `<div class="sr2e-damage-result">
        <strong>${foundry.utils.escapeHTML(blastName)}</strong> — smoke cloud deployed
        (radius ${radiusM} m). Attacks to/through it take the Visibility Table
        modifier automatically (SR2E p.89). "Clear Blast Areas" removes it.
      </div>`
    });
    return true;
  }

  const stages = ["L", "M", "S", "D"];
  const baseIdx = Math.max(0, stages.indexOf(baseLevel || "M"));
  // New launchers (data-stage="net") hand each row the PRE-staging level plus
  // the attacker's successes, and the resistance roll stages on the net
  // (p.97: "Compare the defender's successes against those from the attacker's
  // Success Test"). A called shot already paid +4 TN, so it lifts the base one
  // level (p.92). An old launcher pre-stages, as it always did.
  const stagedLevel = netStaging
    ? stages[Math.min(baseIdx + (calledShot ? CALLED_SHOT_STEPS : 0), 3)]
    : stages[Math.min(baseIdx + netToSteps(attackerSuccesses || 0), 3)];
  const netAttrs = netStaging
    ? `data-stage="net" data-stage-vs="${attackerSuccesses || 0}" data-rated-level="${baseLevel || "M"}" data-called-shot="${calledShot ? 1 : 0}"`
    : "";
  const stun = damageType === "stun";

  const rows = [];
  for (const tok of canvas.tokens.placeables) {
    const actor = tok.actor;
    if (!actor) continue;
    let dist;
    // Round to whole metres — SR2 distances are integers, and a fractional grid
    // measurement would otherwise leak into the blast Power (10 − 2.99 = 7.0023D).
    try { dist = Math.round(canvas.grid.measurePath([center, tok.center]).distance); }
    catch (e) { continue; }
    const power = blastPowerAtRange(basePower, dist, falloff);
    if (power <= 0) continue; // outside the blast
    rows.push(`<div class="sr2e-blast-row">
      <button class="sr2e-resist-btn"
              data-power="${power}" data-base-power="${basePower}"
              data-level="${stagedLevel}" data-armor-type="impact"
              data-damage-type="${damageType}" data-target-uuid="${actor.uuid}" ${netAttrs}
              ${isAntiVehicleOrdnance(blastName) ? 'data-anti-vehicle="1"' : ""}
              title="Body vs. TN = ${power} − Impact armour (core p.96)">
        ${foundry.utils.escapeHTML(tok.name)} — ${power}${stagedLevel}${stun ? " Stun" : ""} <em>(${dist} m)</em>
      </button>
    </div>`);
  }

  const body = rows.length
    ? rows.join("")
    : `<em>No tokens caught in the ${radiusM} m radius.</em>`;
  await ChatMessage.create({
    ...foundry.utils.mergeObject(markFlags, { flags: sfxFlags(blastSound(blastType, SFX_KEYS)) }, { inplace: false }),
    content: `<div class="sr2e-damage-result sr2e-blast-card">
      <strong>💥 ${foundry.utils.escapeHTML(blastName || "Blast")}</strong> — ${basePower}${stagedLevel}${stun ? " Stun" : ""} at ground zero,
      −${falloff}/m falloff (radius ${radiusM} m).${netStaging
        ? `<br><em>${attackerSuccesses || 0} attack success${attackerSuccesses === 1 ? "" : "es"} — each target stages on the net against its own roll (p.97).</em>` : ""}
      <br><em>Scatter:</em> ${scatterNote}.
      <br><em>Each target resists with Body vs. (Power − Impact armour):</em>
      ${body}
      <br><button class="sr2e-clear-blast-btn" title="Remove all blast templates from the scene">🧹 Clear blast areas</button>
    </div>`
  });
  return true;
}

/**
 * Resolve a shotgun shot-round spread (SR2E p.95). Places a cone MeasuredTemplate
 * from the shooter toward the target, gathers every token inside the cone, and
 * posts a per-target Impact (flechette) resist whose Power is reduced by the
 * spread steps at that token's distance, with +1 resistance die for every other
 * target standing in front of it (closer to the muzzle). The attacker's single
 * Success Test (already rolled, with its own −steps TN benefit) is the bar each
 * target resists against; per-target staging from those successes is baked into
 * the level. Power 0 = out of effective range.
 *
 * @param {object} o
 * @param {string} o.shooterTokenUuid
 * @param {string} o.targetTokenUuid
 * @param {number} o.basePower   - shot Power at the muzzle (weapon damage, flechette).
 * @param {string} o.baseLevel   - L/M/S/D before staging.
 * @param {string} o.damageType  - physical | stun.
 * @param {number} o.choke       - 2–10.
 * @param {number} o.attackerSuccesses
 * @param {string} o.weaponName
 */
async function resolveShotgunSpread({ shooterTokenUuid, targetTokenUuid, basePower, baseLevel, damageType, choke, attackerSuccesses, weaponName, netStaging = false, calledShot = false, ratedLevel = "", marker = null }) {
  if (!canvas?.ready) { ui.notifications.warn("No active scene for the shot spread."); return false; }
  const shooterTok = shooterTokenUuid ? (await fromUuid(shooterTokenUuid))?.object : canvas.tokens.controlled[0];
  const targetTok  = (targetTokenUuid ? (await fromUuid(targetTokenUuid))?.object : null) ?? firstTarget();
  if (!shooterTok || !targetTok) {
    ui.notifications.warn("Need both the shooter's token and a target token to resolve the spread.");
    return false;
  }
  const c = Math.min(10, Math.max(2, choke || 3));
  const origin = shooterTok.center;
  const aim    = targetTok.center;
  const direction = Math.toDegrees(Math.atan2(aim.y - origin.y, aim.x - origin.x));
  // Cone half-angle ≈ atan(1/choke): the shot widens ~1 m per choke metres, the
  // same rate as the spread steps. Effective length = where Power reaches 0
  // (steps = basePower → distance = choke × basePower).
  const coneAngle = 2 * Math.toDegrees(Math.atan(1 / c));
  const maxRangeM = c * Math.max(1, basePower);
  const measure = (a, b) => { try { return Math.round(canvas.grid.measurePath([a, b]).distance); } catch (e) { return Infinity; } };

  try {
    await createArea(canvas.scene, {
      t: "cone", x: origin.x, y: origin.y, direction, angle: coneAngle, distance: maxRangeM,
      fillColor: "#b08020", borderColor: "#6a4a10", flags: { sr2e: { blast: true, shotgun: true } }
    });
  } catch (e) { /* template optional */ }

  const stages = ["L", "M", "S", "D"];
  const baseIdx = Math.max(0, stages.indexOf(baseLevel || "M"));
  // Same split as resolveBlast: a new launcher hands rows the pre-staging level
  // (called shot included) and the resistance roll stages on the net (p.91).
  const stagedLevel = netStaging
    ? stages[Math.min(baseIdx + (calledShot ? CALLED_SHOT_STEPS : 0), 3)]
    : stages[Math.min(baseIdx + netToSteps(attackerSuccesses || 0), 3)];
  const netAttrs = netStaging
    ? `data-stage="net" data-stage-vs="${attackerSuccesses || 0}" data-rated-level="${ratedLevel || baseLevel || "M"}" data-called-shot="${calledShot ? 1 : 0}"`
    : "";
  const stun = damageType === "stun";
  const norm = (deg) => ((deg % 360) + 540) % 360 - 180; // → [-180,180]

  // Everyone in the cone, nearest first (so "intervening targets" = those before).
  const inCone = [];
  for (const tok of canvas.tokens.placeables) {
    if (tok === shooterTok || !tok.actor) continue;
    const dist = measure(origin, tok.center);
    if (dist > maxRangeM) continue;
    const bearing = Math.toDegrees(Math.atan2(tok.center.y - origin.y, tok.center.x - origin.x));
    if (Math.abs(norm(bearing - direction)) > coneAngle / 2) continue;
    inCone.push({ tok, dist });
  }
  inCone.sort((a, b) => a.dist - b.dist);

  const rows = [];
  inCone.forEach(({ tok, dist }, idx) => {
    const steps = shotgunSpread(c, dist).steps;
    const power = basePower - steps;
    if (power <= 0) return; // out of effective range
    const intervening = idx; // targets nearer the muzzle take the brunt: +1 die each
    rows.push(`<div class="sr2e-blast-row">
      <button class="sr2e-resist-btn"
              data-power="${power}" data-base-power="${basePower}"
              data-level="${stagedLevel}" data-armor-type="impact" data-armor-calc="flechette"
              data-bonus-dice="${intervening}" data-damage-type="${damageType}" data-target-uuid="${tok.actor.uuid}"
              data-attacker-successes="${attackerSuccesses}" ${netAttrs}
              title="Body vs. TN = ${power} − flechette armour${intervening ? `, +${intervening} resistance die(s) from intervening targets` : ""}">
        ${foundry.utils.escapeHTML(tok.name)} — ${power}${stagedLevel}${stun ? " Stun" : ""} <em>(${dist} m${intervening ? `, +${intervening}d` : ""})</em>
      </button>
    </div>`);
  });

  const body = rows.length ? rows.join("") : `<em>No targets in the spread cone.</em>`;
  await ChatMessage.create({
    ...(marker ? { flags: { sr2e: { resolves: marker.resolves, launchSuccesses: marker.launchSuccesses } } } : {}),
    content: `<div class="sr2e-damage-result sr2e-blast-card">
      <strong>🔫 ${foundry.utils.escapeHTML(weaponName || "Shotgun")} — shot spread</strong> (choke ${c}), muzzle ${basePower}${stagedLevel}${stun ? " Stun" : ""}.
      <br><em>Each target resists Body vs. (Power − flechette armour); +1 die per target in front of them:</em>
      ${body}
      <br><button class="sr2e-clear-blast-btn" title="Remove all templates this system dropped">🧹 Clear spread cones</button>
    </div>`
  });
  return true;
}

Hooks.on("renderChatMessageHTML", (message, html, data) => {
  // V13: html is an HTMLElement (renderChatMessageHTML is the V13 hook)
  if (message.isRoll && html instanceof HTMLElement) {
    html.classList.add("sr2e-roll");
  }
  wireSpellEffectButtons(message, html);
  wireTreatmentButtons(message, html);
  wireRitualButtons(message, html);
  wireDrugButtons(message, html);
  wireAdeptPowerButtons(message, html);
  wireNetButtons(message, html);
  wireVR2Buttons(message, html);
  wireCombatSpellButtons(message, html);

  // Wire up "Resist Damage" buttons embedded in weapon attack chat cards.
  // The button carries data-power, data-level, data-armor-type, data-damage-type.
  // We resolve the defending actor from the currently controlled token (or assigned character).
  // GM "Request a Roll" cards: each player rolls the named skill with their own
  // character (assigned character, else controlled token, else a character they
  // own), defaulting through the Skill Web when untrained.
  html.querySelectorAll?.(".sr2e-skill-request-btn").forEach(btn => {
    btn.addEventListener("click", async (ev) => {
      ev.preventDefault();
      const skill = btn.dataset.skill;
      const tn = parseInt(btn.dataset.tn) || 4;
      // A targeted request names its actor; only that actor's owner (or the GM)
      // may roll it. An untargeted card falls back to the clicker's own character.
      let actor = null;
      if (btn.dataset.actorUuid) {
        actor = await fromUuid(btn.dataset.actorUuid);
        if (actor && !(actor.isOwner || game.user.isGM)) {
          return ui.notifications.warn(`${actor.name} isn't yours to roll.`);
        }
      } else {
        actor = game.user.character
          ?? canvas.tokens?.controlled?.[0]?.actor
          ?? game.actors?.find(a => a.type === "character" && a.isOwner);
      }
      if (!actor) {
        return ui.notifications.warn("Assign a character (User Configuration) or select your token to answer a roll request.");
      }
      return actor.rollNamedSkill(skill, tn);
    });
  });

  // Every damage-resist button on this card, in content order: a button's index is its
  // key, so a row of a multi-target card (or a melee hit) is resisted once.
  const resistBtns = [...(html.querySelectorAll?.(".sr2e-resist-btn") ?? [])].filter(b => b.dataset.power !== undefined);
  html.querySelectorAll?.(".sr2e-resist-btn").forEach(btn => {
    // `sr2e-resist-btn` is ALSO a shared styling class on the Defend / Undefended
    // / Resist Spell / Resist Astral action buttons, which have their own
    // handlers. Only a true damage-resist button carries data-power, so without
    // this guard clicking Undefended also opened a bogus "Resist Damage: M
    // (Power 0)" dialog (it read the Undefended button, which has no power).
    if (btn.dataset.power === undefined) return;
    btn.addEventListener("click", async (ev) => {
      ev.preventDefault();
      // Damaging manipulation spells (SR2E p.158) have their own guarded path,
      // and so does a flag-backed ranged damage card (Karma can change it).
      if (btn.dataset.manip === "1") return resistManipDamage(message);
      if (btn.dataset.ranged === "1") return resistRangedDamage(message);
      // Taken before the first await, so a double tap can't slip in between.
      const rowKey = `${message.id}#${resistBtns.indexOf(btn)}`;
      if (RESIST_IN_FLIGHT.has(rowKey)) return;
      if (resistRowResolved(rowKey)) return ui.notifications.warn("That damage has already been resisted.");
      RESIST_IN_FLIGHT.add(rowKey);
      try { return await resistRow(btn, rowKey); }
      finally { RESIST_IN_FLIGHT.delete(rowKey); }
    });
  });
  /** Resolve one generic damage-resist button (its damage rides on the button). */
  async function resistRow(btn, rowKey) {
      const power      = parseInt(btn.dataset.power)   || 0;
      const basePower  = parseInt(btn.dataset.basePower) || power;
      const level      = btn.dataset.level             || "M";
      const armorType  = btn.dataset.armorType         || "ballistic";
      const damageType = btn.dataset.damageType        || "physical";
      // Ammunition effects carried on the card (SR2E p.93–94)
      const armorCalc  = btn.dataset.armorCalc         || "standard";
      const armorMod   = parseInt(btn.dataset.armorMod) || 0;
      const ammoName   = btn.dataset.ammoName          || "";
      const material   = btn.dataset.material          || "";

      // The defender is whoever the attacker targeted (baked into the card), so
      // the target resists even though the attacker has a token selected. Falls
      // back to the controlled token / assigned character for un-targeted attacks.
      const actor = await resolveCardDefender(btn.dataset.targetUuid);
      if (!actor) {
        return ui.notifications.warn(
          "Select a token (or assign a character) to roll damage resistance."
        );
      }
      // Rolling for an actor you cannot update ends in a roll with no damage; a vehicle's driver commits through the GM.
      if (!mayResistFor(actor)) {
        return ui.notifications.warn(`Only ${actor.name}'s owner, its driver or the GM can resist for it.`);
      }

      const bonusDice  = parseInt(btn.dataset.bonusDice) || 0;
      // Needed for the p.91 complete-miss check. Absent on cards written before
      // 0.86.0, and deliberately left undefined rather than defaulted to 0 —
      // a 0 would let any pool success fake a miss.
      //
      // Only the two RANGED WEAPON paths set it (the direct attack card and the
      // shotgun-spread rows). Three other places emit a resist button and omit
      // it ON PURPOSE, because p.91's complete miss belongs to the ranged
      // "Determine Outcome of Attack" flow and not to them:
      //   - blast/grenade rows (sr2e.mjs): the explosive has already landed;
      //     targets in the radius resist Power, there is no per-target attack
      //     roll for pool successes to beat.
      //   - _resolveMeleeHit (actor.mjs): melee is an OPPOSED test (p.100-101)
      //     where the defender already spent Combat Pool to oppose. Applying
      //     this too would let the same pool dice defend twice.
      //   - rollSpiritAttack (actor.mjs): a manifested spirit's attack resists
      //     against Force, not a Combat Skill Test.
      const attackerSuccesses = btn.dataset.attackerSuccesses !== undefined
        ? parseInt(btn.dataset.attackerSuccesses) : undefined;
      // Melee hits knock back on a different rule (p.103, TN = the striker's
      // Strength) than ranged ones (p.91, TN = 1/2 Power).
      const melee = btn.dataset.melee === "1";
      const attackerStrength = parseInt(btn.dataset.attackerStrength) || 0;
      // Net staging (p.91): new-format buttons carry the PRE-staging level and
      // the attacker's successes to stage against. Unmarked (older) buttons
      // were pre-staged and resolve exactly as they always did.
      const net = btn.dataset.stage === "net"
        ? { stageVs: parseInt(btn.dataset.stageVs) || 0,
            ratedLevel: btn.dataset.ratedLevel || level,
            calledShot: btn.dataset.calledShot === "1" }
        : {};
      return actor.rollDamageResistance(power, level, armorType, damageType,
        { armorCalc, armorMod, ammoName, material, basePower, bonusDice, attackerSuccesses,
          antiVehicle: btn.dataset.antiVehicle === "1",
          melee, attackerStrength, fullDefense: btn.dataset.fullDefense === "1", ...net,
          resolvesRow: rowKey,
          // Resolved (or the card deleted) on any client while the dialog was open.
          beforeRoll: async () => {
            if (!resistRowResolved(rowKey)) return true;
            ui.notifications.warn("That damage has already been resisted.");
            return false;
          } });
  }

  // Wire up "Knockdown Test" buttons on damage-taken cards (SR2E p.91).
  html.querySelectorAll?.(".sr2e-knockdown-btn").forEach(btn => {
    btn.addEventListener("click", async (ev) => {
      ev.preventDefault();
      const actor = await resolveCardDefender(btn.dataset.actorUuid);
      if (!actor) return ui.notifications.warn("Can't find the actor for this knockdown test.");
      return actor.rollKnockdown(
        parseInt(btn.dataset.power) || 0,
        // The landed boxes (after Kamikaze); an older card carries only the level.
        btn.dataset.boxes != null ? (parseInt(btn.dataset.boxes) || 0) : (btn.dataset.level || "M"),
        btn.dataset.gel === "1",
        // Melee knockback (p.103) uses the ATTACKER'S STRENGTH as the TN, not
        // half Power — carried on the button because only the attack knows it.
        { melee: btn.dataset.melee === "1",
          attackerStrength: parseInt(btn.dataset.attackerStrength) || 0 }
      );
    });
  });

  // Wire up "Apply Healing" buttons on Treat/Heal cards (SR2E p.155). The
  // PATIENT resolves it — the dialog splits the caster's successes between boxes
  // healed and reducing the time the spell must be maintained.
  html.querySelectorAll?.(".sr2e-apply-healing-btn").forEach(btn => {
    btn.addEventListener("click", async (ev) => {
      ev.preventDefault();
      const actor = await resolveCardDefender(btn.dataset.actorUuid);
      if (!actor) return ui.notifications.warn("Can't find the patient for this healing.");
      return actor.applyMagicalHealing({
        successes:  parseInt(btn.dataset.successes) || 0,
        spellName:  btn.dataset.spellName || "Heal",
        casterName: btn.dataset.casterName || "",
        message
      });
    });
  });

  // Wire up "Resolve Spread" buttons on shotgun shot-round cards (SR2E p.95).
  html.querySelectorAll?.(".sr2e-spread-btn").forEach(btn => {
    btn.addEventListener("click", async (ev) => {
      ev.preventDefault();
      if (btn.dataset.launch === "1") return launchFromCard(message, "spreadLaunch");
      await resolveShotgunSpread({
        shooterTokenUuid:  btn.dataset.shooterTokenUuid || "",
        targetTokenUuid:   btn.dataset.targetTokenUuid || "",
        basePower:         parseInt(btn.dataset.basePower) || 0,
        baseLevel:         btn.dataset.baseLevel || "M",
        damageType:        btn.dataset.damageType || "physical",
        choke:             parseInt(btn.dataset.choke) || 3,
        attackerSuccesses: parseInt(btn.dataset.attackerSuccesses) || 0,
        weaponName:        btn.dataset.weaponName || "Shotgun",
        netStaging:        btn.dataset.stage === "net",
        calledShot:        btn.dataset.calledShot === "1",
        ratedLevel:        btn.dataset.ratedLevel || ""
      });
    });
  });

  // Wire up "Resolve Blast" buttons on area-weapon (grenade/rocket/missile) cards.
  // Places the template, gathers tokens, and posts a per-target Impact resist.
  html.querySelectorAll?.(".sr2e-blast-btn").forEach(btn => {
    btn.addEventListener("click", async (ev) => {
      ev.preventDefault();
      if (btn.dataset.launch === "1") return launchFromCard(message, "blastLaunch");
      await resolveBlast({
        centerTokenUuid:   btn.dataset.centerTokenUuid || "",
        shooterTokenUuid:  btn.dataset.shooterTokenUuid || "",
        basePower:         parseInt(btn.dataset.basePower) || 0,
        baseLevel:         btn.dataset.baseLevel || "M",
        damageType:        btn.dataset.damageType || "physical",
        blastType:         btn.dataset.blastType || "offensive",
        attackerSuccesses: parseInt(btn.dataset.attackerSuccesses) || 0,
        delivery:          btn.dataset.delivery || "standard",
        blastName:         btn.dataset.blastName || "Blast",
        netStaging:        btn.dataset.stage === "net",
        calledShot:        btn.dataset.calledShot === "1"
      });
    });
  });

  // "Clear blast areas": delete every MeasuredTemplate this system dropped,
  // plus any smoke darkness-light sources tied to them.
  html.querySelectorAll?.(".sr2e-clear-blast-btn").forEach(btn => {
    btn.addEventListener("click", async (ev) => {
      ev.preventDefault();
      if (!canvas?.scene) return;
      // Ice Sheet goes too (it melts); a sustained spell's area never does.
      const areas = areaDocs(canvas.scene).filter(t => t.flags?.sr2e?.blast
        || t.flags?.sr2e?.spellEffect?.kind === "iceSheet");
      const lightIds = canvas.scene.lights.filter(l => l.getFlag("sr2e", "smoke")).map(l => l.id);
      if (!areas.length && !lightIds.length) return ui.notifications.info("No blast areas to clear.");
      if (areas.length) await deleteAreas(areas);
      if (lightIds.length) await canvas.scene.deleteEmbeddedDocuments("AmbientLight", lightIds);
    });
  });

  // Vehicles in play (docs/archive/plans/PLAN-vehicles-phase2.md): ram, Crash Test due, occupants.
  bindVehicleCardButtons(message, html);
  bindChaseCard(message, html);
  bindVehicleDamageCard(message, html);
  bindRigDumpCard(message, html);
  bindEwCard(message, html);
  bindContestCard(message, html);
  bindLearningCard(message, html);

  // Opposed melee: Defend rolls the defender's Combat Skill test and
  // resolves the exchange; Undefended concedes (0 defense successes).
  // The defender comes from the controlled token or assigned character.
  html.querySelectorAll?.(".sr2e-defend-btn").forEach(btn => {
    btn.addEventListener("click", async (ev) => {
      ev.preventDefault();
      const defender = canvas.tokens?.controlled?.[0]?.actor ?? game.user?.character;
      if (!defender) {
        return ui.notifications.warn("Select the defending token (or assign a character) first.");
      }
      return defender.rollMeleeDefense(message);
    });
  });

  // Resist Astral: the defending token's actor rolls Astral Body (Willpower).
  html.querySelectorAll?.(".sr2e-astralresist-btn").forEach(btn => {
    btn.addEventListener("click", async (ev) => {
      ev.preventDefault();
      const defender = await resolveCardDefender(message.getFlag("sr2e", "astral")?.targetUuid);
      if (!defender) return ui.notifications.warn("Select the defending token first.");
      return defender.rollAstralResistance(message);
    });
  });

  // Opposed astral combat (SR2E p.147): the stored target answers; the loser
  // resists. Ownership, eligibility and resolution are checked in astral-combat.mjs.
  html.querySelectorAll?.(".sr2e-astral-defend-btn").forEach(btn => {
    btn.addEventListener("click", async (ev) => {
      ev.preventDefault();
      const st = message.getFlag("sr2e", "astralMelee");
      const t = st ? await fromUuid(st.targetUuid).catch(() => null) : null;
      const defender = t?.documentName === "Actor" ? t : t?.actor;
      if (!defender) return ui.notifications.warn("The target no longer exists — the GM resolves it.");
      if (!defender.isOwner) return ui.notifications.warn(`Only ${defender.name}'s owner or the GM can answer this attack.`);
      const choice = await promptAstralOptions(defender, "defend");
      if (choice) return astralDefend(message, choice);
    });
  });
  html.querySelectorAll?.(".sr2e-astral-undefended-btn").forEach(btn => {
    btn.addEventListener("click", (ev) => { ev.preventDefault(); return astralUndefended(message); });
  });
  html.querySelectorAll?.(".sr2e-astral-resist-btn").forEach(btn => {
    btn.addEventListener("click", async (ev) => {
      ev.preventDefault();
      const st = message.getFlag("sr2e", "astralResist");
      const t = st ? await fromUuid(st.loserUuid).catch(() => null) : null;
      const loser = t?.documentName === "Actor" ? t : t?.actor;
      if (!loser) return ui.notifications.warn("That combatant no longer exists — the GM resolves it.");
      if (!loser.isOwner) return ui.notifications.warn(`Only ${loser.name}'s owner or the GM can resist for them.`);
      const choice = await promptAstralOptions(loser, "resist", st);
      if (choice) return astralResist(message, choice);
    });
  });

  // Learning card (0.98.0): finalize a learning attempt exactly once.
  html.querySelectorAll?.(".sr2e-complete-learning-btn").forEach(btn => {
    btn.addEventListener("click", async (ev) => {
      ev.preventDefault();
      const actor = await fromUuid(btn.dataset.actorUuid);
      if (!actor) return ui.notifications.warn("That character no longer exists.");
      return actor.completeLearning(btn.dataset.attemptId);
    });
  });

  // Elemental Combat Turn recovery card (0.97.0) — valid only while current.
  html.querySelectorAll?.(".sr2e-count-turn-btn").forEach(btn => {
    btn.addEventListener("click", async (ev) => {
      ev.preventDefault();
      return countTurnFromCard(btn.dataset);
    });
  });

  // Spell Defense for anyone (SR2E p.132): a magician grants dice to this
  // card's target, or — from the public area summary — to their T targets.
  html.querySelectorAll?.(".sr2e-grant-defense-btn").forEach(btn => {
    btn.addEventListener("click", (ev) => {
      ev.preventDefault();
      const st = message.getFlag("sr2e", "spell");
      if (st) return promptGrant({ castTestId: st.testMessageId, targetUuid: st.targetUuid, targetName: st.targetName });
      return promptGrant({ castTestId: btn.dataset.castTestId });
    });
  });

  // Resist Spell: the defending token's actor rolls Willpower/Body + Spell Defense.
  html.querySelectorAll?.(".sr2e-spellresist-btn").forEach(btn => {
    btn.addEventListener("click", async (ev) => {
      ev.preventDefault();
      const defender = await resolveCardDefender(message.getFlag("sr2e", "spell")?.targetUuid);
      if (!defender) {
        return ui.notifications.warn("Select the defending token (or assign a character) first.");
      }
      return defender.rollSpellResistance(message);
    });
  });

  // Resist Matrix attack: the defending token's actor (IC or decker persona)
  // rolls its resistance and takes net damage on the Matrix condition track.
  html.querySelectorAll?.(".sr2e-matrixresist-btn").forEach(btn => {
    btn.addEventListener("click", async (ev) => {
      ev.preventDefault();
      const defender = await resolveCardDefender(message.getFlag("sr2e", "matrix")?.targetUuid);
      if (!defender) return ui.notifications.warn("Select the defending token (IC or decker) first.");
      return defender.rollMatrixResistance(message);
    });
  });

  html.querySelectorAll?.(".sr2e-undefended-btn").forEach(btn => {
    btn.addEventListener("click", async (ev) => {
      ev.preventDefault();
      return meleeUndefended(message);
    });
  });

  decorateSettleButton(message, html);
  html.querySelectorAll?.(".sr2e-secondhand-settle").forEach(btn => {
    btn.addEventListener("click", (ev) => { ev.preventDefault(); return settleSecondhandTest(message); });
  });

  // Wire up Karma Pool buttons on success-test cards (reroll failures,
  // avoid disaster, buy success). The card state lives in flags.sr2e.test;
  // only owners of the rolling actor may spend its Karma.
  html.querySelectorAll?.(".sr2e-karma-btn").forEach(btn => {
    btn.addEventListener("click", async (ev) => {
      ev.preventDefault();
      const state = message.getFlag("sr2e", "test");
      if (!state?.actorUuid) return;
      const actor = await fromUuid(state.actorUuid);
      if (!actor) return ui.notifications.warn("The rolling actor no longer exists.");
      if (!actor.isOwner) {
        return ui.notifications.warn("Only this character's owner can spend their Karma Pool.");
      }
      // One queue per test card: spends on it are serialized, and a programming freeze waits for them (programming.mjs).
      return enqueueAttack(`karma:${message.id}`, () => actor.applyKarmaToTest(message, btn.dataset.karmaAction));
    });
  });
});

/* -------------------------------------------- */
/*  No-active-scene background                  */
/* -------------------------------------------- */

/**
 * Toggle the CSS class that shows the play-area background when no scene is
 * active, applying the image chosen in the sceneBackground world setting.
 * Inline styles with the "important" priority override the stylesheet's
 * default (the Seattle map), so the setting wins without CSS edits.
 * Called on initial load and whenever a scene's active state changes.
 */
function _applyNoSceneBackground() {
  const hasActive = !!game.scenes?.active;
  document.body.classList.toggle("sr2e-no-active-scene", !hasActive);

  let img = "";
  try { img = game.settings.get("sr2e", "sceneBackground"); } catch (e) { /* pre-init */ }
  for (const el of [document.body, document.getElementById("board")]) {
    if (!el) continue;
    if (!hasActive && img) {
      el.style.setProperty("background-image", `url("${img}")`, "important");
    } else {
      el.style.removeProperty("background-image");
    }
  }
}

// Apply the chosen interface theme on initial load (migrating the old
// boolean terminal-theme toggle to the "terminal" option for clients who had it).
Hooks.on("ready", () => {
  let theme = game.settings.get("sr2e", "theme");
  if (theme === "default" && game.settings.get("sr2e", "terminalTheme")) {
    theme = "terminal";
    game.settings.set("sr2e", "theme", "terminal").catch(() => {});
  }
  applyTheme(theme);
});

// Apply on initial load
Hooks.on("ready", _applyNoSceneBackground);
// VR2.0: this client's unapplied tally events; the GM's sheaf deliveries and maneuver results.
Hooks.once("ready", () => { if (isVR2()) vr2Ready().catch(err => console.error("SR2E | VR2 ready", err)); });

// Re-apply whenever the canvas finishes drawing (scene activated or first load)
Hooks.on("canvasReady", _applyNoSceneBackground);

// Re-apply when a scene document is updated (active flag toggled on/off)
Hooks.on("updateScene", (_scene, change) => {
  if (Object.hasOwn(change, "active")) _applyNoSceneBackground();
});
