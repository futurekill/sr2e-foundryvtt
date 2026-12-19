import { gremlinsOutcome } from "../rules/quality-rules.mjs";
import { shiftForm, regenerateMinutes, resolveDeath, clearDeath, deathMagicLoss } from "../shapeshift.mjs";
import { adeptPowersWork, weaponUsable, characterForm, shapeshifterOf } from "../rules/shapeshift-rules.mjs";
import { parseDrainCode } from "../data/item-data.mjs";
import { evaluateDamageCode } from "../documents/item.mjs";
import { cymMagicTN } from "../rules/cym-rules.mjs";
import { firstTarget, targetTokens, handleFor } from "../targeting.mjs";
import { saleQuoteOf, burstFired, spellForces, rangedEngagement, rangeBracketFor, meleeVisibilityMod, MELEE_VISIBILITY, thrownRange, throwingWeaponRange, accessorySummary, gyroReduction, shiftRangeBracket, biowareHealingTnMod, healingDrainLevel, woundLevel, healingSpellTN, skillRollRating, effectiveSkillRating,
         maxAimActions, canAim, canCallShot, CALLED_SHOT_TN, BARRIER_RATINGS,
         countEngagingFoes, ENGAGEMENT_RANGE_M, ENGAGED_TN_PER_FOE, poolsAllowedFor,
         footprintDistance, areaTargetEligible, blastRadius, smokeCloudRadius, blastFalloffRate, elementalMaterialsCost, focusEligibleFor, focusRemaining, areaSpellGeometry, spellCastDice, manipulationDamage, elementalAidsCategory, clampFocusAllocation, canonicalSpellName, spellLearningTN, spellLearningDays, taskPoolApplies } from "../rules/sr2e-rules.mjs";
import { miscDiceHTML, readMiscDice } from "../dialogs/roll-modifiers.mjs";
import { contactReaction } from "../rules/ware-rules.mjs";
import { nullInactivityMod } from "../rules/vr2-decoy-rules.mjs";
import { mbwOp, reflexCheck } from "../mbw.mjs";
import { cymOp, unfinishedCymImplant } from "../cybermancy.mjs";
import { postWoundCard } from "../cyberdamage.mjs";
import { promptAstralOptions } from "../astral-combat.mjs";
import { exclusiveBlock, bindFetishStock } from "../restricted-spells.mjs";
import { phaseKey, engagedRecord, currentRecoil as recoilInForce, recoilResetUpdate } from "../engagement.mjs";
import { promptForCanvasPoint } from "../placement.mjs";
import { GM_ACTIONS as HEAL_CLOCK_ACTIONS } from "../healing-clock.mjs";
import { rollPermanentDamage, voidPermanentDamage } from "../permanent-damage.mjs";
import { healBioware, clearStuckBioHeal } from "../bioware-damage.mjs";
import { combatSpellMode, combatTargetRows, snapshotTargets, casterSituationHTML, targetRowsHTML, wireTargetRows,
         readTargetRows, promptAreaTargets, liveCastSuccesses } from "../combat-spells.mjs";
import { visibilityAlong } from "../spell-effects.mjs";
import { areaDocs } from "../areas.mjs";
import { startRitual } from "../ritual.mjs";
import { matrixQueue, sessionHost, connJackpoint } from "../jackpoints.mjs";
import { isVR2, utilityOptionsOn, topologyOn } from "../vr2-mode.mjs";
import { RL } from "../util/roll-label.mjs";
import { vr2MatrixAttack, vr2LeaveMatrix, vr2EnterMatrix, liveSession, vr2Maneuver, vr2BuildImprovised,
  vr2Redetect, releaseSuppressed, vr2Medic, vr2SwapMemory, vr2ScanIcon, vr2DisconnectToGrid, currentPlace, topoSnapshot, knownPlaces, mappedHubs, satOf, vr2LocateSatellite } from "../vr2.mjs";
import { reachable } from "../rules/vr2-grids.mjs";
import { moneyQueue, adjustNuyen, created, deleted } from "../money.mjs";
import { useDose, endDrug, forceFinishDose, repostCard, extendDose, beginRecovery, cleanseSubstance, editSubstance, importSubstance, workingImplant, implantsWork } from "../drugs.mjs";
import { riggedInto, setControl, hitObjectFlow, isPoolClient } from "../vehicle-play.mjs";
import { vehicleOperationMod, movingTargetMod } from "../rules/vehicle-play-rules.mjs";
import { manualExtras, defaultGunneryMode, TARGET_SIZE_MODS, vehicleRecoil } from "../rules/vehicle-gunnery-rules.mjs";
import { isRigger2 } from "../vehicle-mode.mjs";
import { isVehicleSkillName } from "../rules/vehicle-r2-rules.mjs";
import { boundElementals, elementalHolderOf, elementalTransition, releaseElemental, spellBlockedByElemental, reservedDiceFor, CLEAR_DEFENSE_AID, mutateBindings } from "../elementals.mjs";
import { adeptCentering } from "../adept-powers.mjs";
const skillKeyOf = (name) => String(name ?? "").toLowerCase().replace(/[\s/()]+/g, "_").replace(/_+/g, "_").replace(/^_|_$/g, "");

// ===========================================================================
// SR2E SHARED SHEET ACTIONS
// Standalone dialog/prompt builders and ApplicationV2 action handlers used by
// the actor sheets. In V13 ApplicationV2 an action handler receives
// (event, target) with `this` bound to the Application instance. Extracted from
// actor-sheet.mjs so the sheet classes stay readable; SHARED_ACTIONS is the
// registry the classes spread into their static `actions`.
// ===========================================================================

const POOL_DEFS = [
  { key: "combat",  label: "Combat Pool" },
  { key: "magic",   label: "Magic Pool" },
  { key: "hacking", label: "Hacking Pool" },
  { key: "control", label: "Control Pool" },
  // Task Pool (5a.0): offered only where the caller allows it (Technical, Knowledge, B/R skill tests).
  { key: "task",    label: "Task Pool", only: true }
];

/**
 * Get the current available dice for a pool from an actor.
 * @param {Actor} actor
 * @param {string} key
 * @returns {number}
 */
function getPoolAvailable(actor, key) {
  if (!actor?.system) return 0;
  return actor.system.dicePools?.[key]?.value ?? 0;
}

/**
 * Attach pool-dice validation to a rendered dialog root element.
 *
 * Looks for all <input data-pool-cap="N" data-pool-key="K"> elements,
 * validates their values on every `input` event, shows an inline error
 * span (`.sr2e-pool-error[data-for="K"]`) when out of range, and
 * disables the dialog's default button (data-action="roll" or the first
 * button) until all values are valid.
 *
 * Call this once from inside a renderDialogV2 hook after you have
 * confirmed the root belongs to your dialog.
 *
 * @param {Element} root - The dialog root HTMLElement.
 */
function attachPoolValidation(root) {
  const inputs = root.querySelectorAll("input[data-pool-cap]");
  if (!inputs.length) return;

  // Try the labelled action button first, fall back to the first button.
  const actionBtn = root.querySelector('[data-action="roll"]')
                 ?? root.querySelector("button");

  function validate() {
    let allValid = true;
    for (const input of inputs) {
      const cap   = parseInt(input.dataset.poolCap) || 0;
      const val   = parseInt(input.value)           || 0;
      const err   = root.querySelector(`.sr2e-pool-error[data-for="${input.dataset.poolKey}"]`);
      const bad   = val < 0 || val > cap;
      input.style.outline = bad ? "2px solid #c44" : "";
      if (err) {
        err.textContent    = bad ? (val < 0 ? "Min: 0" : `Max: ${cap}`) : "";
        err.style.display  = bad ? "block" : "none";
      }
      if (bad) allValid = false;
    }
    if (actionBtn) actionBtn.disabled = !allValid;
  }

  for (const input of inputs) {
    input.addEventListener("input", validate);
  }
  validate(); // set initial state
}

/**
 * Build the "buy additional dice with Karma Pool" input section.
 * SR2E p.190: 1 Karma Pool point per extra die, up to the number of base
 * (skill/attribute/rating) dice in use — pool dice excluded.
 *
 * The input carries data-pool-cap so attachPoolValidation() covers it.
 *
 * @param {Actor|null} actor    - Actor whose Karma Pool is spent.
 * @param {number}     baseDice - Base dice in use for the test (= karma cap).
 * @returns {string} HTML ("" when no karma is available or applicable)
 */
function karmaDiceSection(actor, baseDice) {
  const avail = actor?.system?.karma?.pool ?? 0;
  const cap = Math.min(avail, Math.max(0, baseDice ?? 0));
  if (cap <= 0) return "";
  return `
    <hr style="margin:8px 0 6px;">
    <div class="form-group" style="margin:3px 0;align-items:flex-start;gap:6px;">
      <label style="font-size:12px;flex:1;padding-top:3px;">${game.i18n.localize("SR2E.Dialog.KarmaDice")}
        <span style="color:#aaa1c0;font-size:10px;">${game.i18n.format("SR2E.Dialog.KarmaDiceHint", { cap, avail })}</span>
      </label>
      <div style="display:flex;flex-direction:column;align-items:flex-end;gap:2px;">
        <input type="number" name="karma_dice" value="0" min="0" max="${cap}"
               data-pool-key="karma" data-pool-cap="${cap}"
               style="width:52px;text-align:center;">
        <span class="sr2e-pool-error" data-for="karma"
              style="color:#e44;font-size:9px;display:none;line-height:1.2;text-align:right;"></span>
      </div>
    </div>`;
}

/**
 * Read and clamp the karma-dice input from a dialog form.
 * @param {HTMLFormElement} form
 * @param {Actor|null} actor
 * @param {number} baseDice
 * @returns {number}
 */
function readKarmaDice(form, actor, baseDice) {
  const avail = actor?.system?.karma?.pool ?? 0;
  const cap = Math.min(avail, Math.max(0, baseDice ?? 0));
  const raw = parseInt(form.elements.karma_dice?.value) || 0;
  return Math.max(0, Math.min(raw, cap));
}



/**
 * Prompt for a target number and optional pool / karma dice via DialogV2.
 * Shows only pools that have available dice.
 *
 * Validation rules enforced in the dialog UI:
 *   • Cannot exceed available dice in the pool (pool.value)
 *   • Cannot exceed skillCap (= skill rating, if this is a skill roll)
 * Both constraints are merged into `cap` for each pool.
 * Live feedback: red outline + error label + Roll button disabled while any field is over cap.
 *
 * @param {Actor|null} actor - Actor to read pools and Karma Pool from.
 * @param {object} [opts]
 * @param {number}  [opts.skillCap=Infinity] - Max pool dice per pool (= skill rating).
 * @param {number}  [opts.baseDice=0]        - Base dice in use (cap for karma dice).
 * @param {boolean} [opts.showPools=true]    - Whether dice pools may be used on this test.
 * @returns {Promise<{tn: number, poolDice: object, karmaDice: number}|null>}
 */
async function promptRollOptions(actor, { skillCap = Infinity, baseDice = 0, showPools = true, attribute = null, pools = [], centering = false } = {}) {
  // Cyberware social penalty (Cybertechnology p.58, optional): a pre-ticked box on
  // Charisma and Charisma-linked rolls when the world setting is on.
  let cyberSocial = false;
  try { cyberSocial = game.settings.get("sr2e", "cyberSocial"); } catch (e) { /* off */ }
  // Cybermancy (Cybertechnology p.83) REPLACES it (user ruling), whatever the setting; none when intimidating.
  const cymTN = attribute === "charisma" ? (actor?.system?.cym?.social ?? 0) : 0;
  const socialTN = cymTN || (cyberSocial && attribute === "charisma" ? (actor?.system?.social?.situationTN ?? 0) : 0);
  const socialHTML = cymTN > 0 ? `
    <div class="form-group">
      <label title="Negative Essence: +|Essence| (the part below −2 doubled) to Charisma and social skills. Not when intentionally intimidating. Cybertechnology p.83.">Cybermancy +${cymTN}; intentionally intimidating (none)</label>
      <input type="checkbox" name="cymIntimidate">
    </div>` : socialTN > 0 ? `
    <div class="form-group">
      <label title="Heavily chromed characters put people off in casual social situations; untick when it doesn't apply (a Johnson hiring muscle, an interrogation). Cybertechnology p.58.">${game.i18n.localize("SR2E.Social.TnLabel")} +${socialTN}</label>
      <input type="checkbox" name="socialTN" checked>
    </div>` : "";
  // Enhanced Perception (CSH p.104): its dice only on a Perception Test, which the player marks.
  const perceptionDice = attribute === "intelligence" ? (actor?.system?.enhancedPerception ?? 0) : 0;
  // An initiated adept's Centering against this test's penalties (Grimoire p.44): declared, a Free Action.
  const centeringHTML = centering ? `
    <div class="form-group">
      <label title="Roll your Centering skill first; every 2 successes take 1 off this test's penalties (Grimoire p.44). A Free Action.">Center first (Free Action)</label>
      <input type="checkbox" name="center">
    </div>` : "";
  const perceptionHTML = perceptionDice > 0 ? `
    <div class="form-group">
      <label title="Enhanced Perception adds its dice to Perception Tests only (Corporate Security Handbook p.104).">Perception Test (+${perceptionDice} Enhanced Perception)</label>
      <input type="checkbox" name="perception">
    </div>` : "";
  // Collect pools that have dice available, capping each by both available and skillCap.
  // `pools` names extra pools this test allows even when the general pools aren't shown (the Task Pool, 5a.0).
  const availablePools = POOL_DEFS.filter(p => p.only ? pools.includes(p.key) : showPools)
    .map(p => {
      const available = getPoolAvailable(actor, p.key);
      const cap = skillCap === Infinity ? available : Math.min(available, skillCap);
      return { ...p, available, cap };
    })
    .filter(p => p.cap > 0);

  const capNote = skillCap !== Infinity
    ? `<p style="margin:0 0 4px;font-size:10px;color:#aaa1c0;">Max pool dice per pool: ${skillCap} (= skill rating)</p>`
    : "";

  // Each pool input carries data-pool-key / data-pool-cap for the validation hook.
  const poolHTML = availablePools.length ? `
    <hr style="margin:8px 0 6px;">
    <p style="margin:0 0 2px;font-size:11px;color:#b3a9cc;">${game.i18n.localize("SR2E.Dialog.PoolDiceHeader")}</p>
    ${capNote}
    ${availablePools.map(p => `
    <div class="form-group" style="margin:3px 0;align-items:flex-start;gap:6px;">
      <label style="font-size:12px;flex:1;padding-top:3px;">${p.label}
        <span style="color:#aaa1c0;font-size:10px;">(${p.available} left${p.cap < p.available ? `, max ${p.cap}` : ""})</span>
      </label>
      <div style="display:flex;flex-direction:column;align-items:flex-end;gap:2px;">
        <input type="number" name="pool_${p.key}" value="0" min="0" max="${p.cap}"
               data-pool-key="${p.key}" data-pool-cap="${p.cap}"
               style="width:52px;text-align:center;">
        <span class="sr2e-pool-error" data-for="${p.key}"
              style="color:#e44;font-size:9px;display:none;line-height:1.2;text-align:right;"></span>
      </div>
    </div>`).join("")}
  ` : "";

  const karmaHTML = karmaDiceSection(actor, baseDice);

  // ── Live validation via a one-shot renderDialogV2 hook ─────────────────────
  // Identified by the presence of data-pool-cap inputs (unique to this dialog).
  let validationHookId = null;
  if (availablePools.length > 0 || karmaHTML) {
    validationHookId = Hooks.on("renderDialogV2", (app, html) => {
      const root = (html instanceof Element) ? html : document;
      if (!root.querySelector("input[data-pool-cap]")) return; // not our dialog
      Hooks.off("renderDialogV2", validationHookId);
      attachPoolValidation(root);
    });
  }

  // V13 IMPORTANT: DialogV2.wait() resolves with the ACTION STRING ("roll"/"cancel"),
  // NOT the callback's return value. Capture roll data as a side effect, then check action.
  let rollResult = null;
  const action = await foundry.applications.api.DialogV2.wait({
    window: { title: game.i18n.localize("SR2E.Dialog.RollOptions") },
    rejectClose: false,
    content: `
      <div>
        <div class="form-group">
          <label>${game.i18n.localize("SR2E.Dialog.TargetNumber")}:</label>
          <input type="number" name="tn" value="4" min="2" max="30" autofocus>
        </div>
        ${socialHTML}
        ${perceptionHTML}
        ${centeringHTML}
        ${poolHTML}
        ${karmaHTML}
        ${miscDiceHTML()}
      </div>
    `,
    buttons: [
      {
        action: "roll",
        label: "SR2E.Dialog.Roll",
        default: true,
        callback: (event, button, dialog) => {
          const tn = parseInt(button.form.elements.tn.value);
          const poolDice = {};
          for (const p of availablePools) {
            const raw = parseInt(button.form.elements[`pool_${p.key}`]?.value) || 0;
            // Safety clamp — UI validation already prevents over-entry,
            // but this guards against any race conditions or direct DOM edits.
            const clamped = Math.max(0, Math.min(raw, p.cap));
            if (clamped > 0) poolDice[p.key] = clamped;
          }
          const karmaDice = readKarmaDice(button.form, actor, baseDice);
          rollResult = { tn: isNaN(tn) ? 4 : tn, poolDice, karmaDice, ...readMiscDice(button.form),
            socialTN: cymTN > 0 ? (button.form.elements.cymIntimidate?.checked ? 0 : cymTN)
              : socialTN > 0 && button.form.elements.socialTN?.checked ? socialTN : 0,
            perception: perceptionDice > 0 && !!button.form.elements.perception?.checked,
            center: centering && !!button.form.elements.center?.checked };
        }
      },
      {
        action: "cancel",
        label: "SR2E.Dialog.Cancel"
      }
    ]
  });

  // Clean up the hook in case the dialog was closed before it rendered (edge case).
  if (validationHookId !== null) Hooks.off("renderDialogV2", validationHookId);

  return (action === "roll" && rollResult) ? rollResult : null;
}

/**
 * Roll an attribute test.
 * @this {ApplicationV2} The sheet application
 */
async function onRollAttribute(event, target) {
  event.preventDefault();
  const attribute = target.dataset.attribute;
  const actor = this.document;
  // SR2E p.86: Combat Pool is only valid for combat-related tests and Damage
  // Resistance Tests — not for general attribute tests, so pools are hidden.
  // Karma dice (p.190) may still be bought, capped at the attribute rating.
  const baseDice = actor.system[attribute]?.value ?? 0;
  const opts = await promptRollOptions(actor, { showPools: false, baseDice, attribute });
  if (!opts) return;
  return actor.rollAttributeTest(attribute, opts.tn, {
    poolDice: opts.poolDice, karmaDice: opts.karmaDice, miscDice: opts.miscDice, miscLabel: opts.miscLabel,
    socialTN: opts.socialTN, perception: opts.perception
  });
}

/**
 * Roll a skill test.
 * Pool dice are capped at the skill's current rating.
 * @this {ApplicationV2}
 */
async function onRollSkill(event, target) {
  event.preventDefault();
  const actor = this.document;
  // A skillsoft-granted skill the character has no natural item for: roll the soft.
  const softId = target.closest("[data-soft-id]")?.dataset.softId;
  if (softId) {
    const chip = actor.system.chippedSkills?.find(s => s.softId === softId);
    // A chipped LANGUAGE carries a family (SR2E p.74 via p.248), so its family
    // tag is clickable like a learned language's. Read the variant here or the
    // tag would silently roll the full language rating instead of the family's.
    const chipVariant = target?.dataset?.variant
      ?? event.target?.closest?.("[data-variant]")?.dataset?.variant ?? "";
    const family = chipVariant === "family" && chip?.system.familyRating > 0;
    const chipName = chip?.name ?? "";
    const opts = await promptRollOptions(actor, {
      showPools: false,
      baseDice: (family ? chip.system.familyRating : skillRollRating(chip?.system)) || 1,
      centering: !!adeptCentering(actor, { key: skillKeyOf(chipName), category: chip?.system?.category, name: chipName })
    });
    if (!opts) return;
    return actor.rollChippedSkill(softId, opts.tn, { variant: family ? "family" : "", poolDice: opts.poolDice, karmaDice: opts.karmaDice, miscDice: opts.miscDice, miscLabel: opts.miscLabel, center: opts.center });
  }
  const skillId = target.closest("[data-item-id]")?.dataset.itemId;
  if (!skillId) return;
  // Clicking the inline "(Concentration N)" / "[Specialization N]" tag rolls
  // that variant's rating instead of the general skill (SR2E p.70). The tag is
  // its own data-action element, so `target` IS the tag when clicked; fall
  // back to the event path for safety.
  const variant = target?.dataset?.variant
    ?? event.target?.closest?.("[data-variant]")?.dataset?.variant ?? "";
  // SR2E p.86: Combat Pool is only for combat-related tests (Firearm, Melee, etc.)
  // and Damage Resistance Tests — pools are hidden for general skill checks.
  // Karma dice (p.190) may still be bought, capped at the dice in use:
  // the skill rating, or the linked attribute when defaulting untrained.
  const skillItem = actor.items.get(skillId);
  // The family variant is a flat number, not a {name, rating} sub-object, so it
  // is read separately — and the plain case must use the language's derived
  // rating (SR2E p.74) or the Karma cap would sit 2 below the dice being rolled.
  // Through the single selector, so the Karma-dice cap matches the dice that
  // will actually be rolled — including when a skillsoft suppresses sub-ratings.
  let baseDice = effectiveSkillRating(skillItem?.system, variant) || 0;
  if (baseDice <= 0) {
    const attrKey = skillItem?.system?.linkedAttribute || "quickness";
    baseDice = attrKey === "reaction"
      ? (actor.system.reaction?.value ?? 1)
      : (actor.system[attrKey]?.value ?? 1);
  }
  // Task Pool dice on Technical, Knowledge and Build/Repair skill tests, at most the skill's rating (R2 p.16; 5a.0).
  const taskOk = (actor.system.dicePools?.task?.max ?? 0) > 0
    && taskPoolApplies({ category: skillItem?.system?.category, key: String(skillItem?.name ?? "").toLowerCase().replace(/[^a-z]+/g, "_").replace(/^_|_$/g, "") });
  const centering = !!adeptCentering(actor, { key: skillKeyOf(skillItem?.name), category: skillItem?.system?.category, name: skillItem?.name });
  const opts = await promptRollOptions(actor, { showPools: false, baseDice, attribute: skillItem?.system?.linkedAttribute, centering,
    ...(taskOk ? { pools: ["task"], skillCap: Math.max(0, effectiveSkillRating(skillItem?.system, variant) || 0) } : {}) });
  if (!opts) return;
  return actor.rollSkillTest(skillId, opts.tn, {
    poolDice: opts.poolDice, karmaDice: opts.karmaDice, variant, miscDice: opts.miscDice, miscLabel: opts.miscLabel,
    socialTN: opts.socialTN, center: opts.center
  });
}

/** Every rollable skill name for the untrained picker: the Skill Web's skill
 *  nodes (canonical labels, incl. knowledge/vehicle) plus any activeSkills not
 *  on the web, deduped and sorted. */
function allSkillNames() {
  const names = new Set();
  for (const n of Object.values(CONFIG.SR2E.skillWeb?.nodes ?? {})) {
    if (n.type === "skill") names.add(n.label);
  }
  for (const k of Object.keys(CONFIG.SR2E.activeSkills ?? {})) {
    names.add(k.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase()));
  }
  return [...names].sort((a, b) => a.localeCompare(b));
}

/**
 * "Roll a Skill…" — pick any skill and roll it whether or not the character has
 * it. Trained skills roll their rating; untrained ones default through the
 * Skill Web automatically (SR2E p.69). No throwaway item needed.
 * @this {ApplicationV2}
 */
async function onDefaultSkill(event, target) {
  event.preventDefault();
  const actor = this.document;
  // The box shows for an initiated adept with Centering; the roll checks the chosen skill's coverage (Grimoire p.44).
  const mg = actor.system.magic;
  const canCenter = actor.type === "character" && mg?.type === "physical_adept" && (mg.initiateGrade ?? 0) >= 1 && !!mg.metamagic?.includes?.("centering") && !!mg.centeringSkill;
  const opts = allSkillNames().map(n => `<option value="${foundry.utils.escapeHTML(n)}">${foundry.utils.escapeHTML(n)}</option>`).join("");
  let result = null;
  const action = await foundry.applications.api.DialogV2.wait({
    window: { title: "Roll a Skill" },
    rejectClose: false,
    content: `
      <div>
        <div class="form-group">
          <label>Skill:</label>
          <select name="skill" autofocus>${opts}</select>
        </div>
        <div class="form-group">
          <label>Target Number:</label>
          <input type="number" name="tn" value="4" min="2" max="30">
        </div>
        <p style="font-size:10px;color:#aaa1c0;margin:4px 0 0;">Trained skills roll their rating; if the character doesn't have the skill it defaults through the Skill Web automatically.</p>
        ${canCenter ? `<div class="form-group"><label title="An initiated adept's Centering against the test's penalties, where it covers the skill (Grimoire p.44). A Free Action.">Center first (Free Action)</label><input type="checkbox" name="center"></div>` : ""}
        ${miscDiceHTML()}
      </div>`,
    buttons: [
      {
        action: "roll", label: "SR2E.Dialog.Roll", default: true,
        callback: (event, button) => {
          result = {
            skill: button.form.elements.skill.value,
            tn: parseInt(button.form.elements.tn.value) || 4,
            center: canCenter && !!button.form.elements.center?.checked,
            ...readMiscDice(button.form)
          };
        }
      },
      { action: "cancel", label: "SR2E.Dialog.Cancel" }
    ]
  });
  if (action !== "roll" || !result) return;
  return actor.rollNamedSkill(result.skill, result.tn, { miscDice: result.miscDice, miscLabel: result.miscLabel, center: result.center });
}

/**
 * Roll initiative.
 * @this {ApplicationV2}
 */
async function onRollInitiative(event, target) {
  event.preventDefault();
  // rollSR2Initiative is the SR2E-specific sheet roll; core Actor#rollInitiative
  // (combatant creation etc.) is intentionally left untouched.
  return this.document.rollSR2Initiative();
}

/** Range TN modifiers over the base Short TN of 4: the one table in config.mjs (SR2E p.88). */
const rangeTnMod = (r) => CONFIG.SR2E.rangeTnMods?.[r] ?? 0;   // read at roll time: CONFIG.SR2E is set at init
const RANGE_LABELS   = { short: "Short", medium: "Medium", long: "Long", extreme: "Extreme" };

/**
 * Firing mode labels (SR2E p.92–93):
 *   BF: fixed 3-round burst — Power +3, Damage Level +1, +3 recoil.
 *   FA: declared 3–10 round burst — Power +1/round, Level +1 per 3 rounds,
 *       +1 recoil per round.
 */
const FIRING_MODE_DATA = {
  ss: { label: "SS — Single Shot" },
  sa: { label: "SA — Semi-Auto" },
  bf: { label: "BF — Burst Fire (+3 Pwr, +1 Lvl)" },
  fa: { label: "FA — Full Auto (+1 Pwr/round)" }
};

/**
 * Detect the attack target and measured distance from canvas targeting.
 *
 * Uses the user's current target (T key) and the attacker's token (the
 * shooter's own token, or the vehicle's for mounted weapons). Returns
 * presets for the attack dialog — everything remains overridable there.
 *
 * @param {Actor} attacker - Actor whose token is the origin (character or vehicle).
 * @param {Item}  weapon   - The weapon, for its range brackets.
 * @returns {{targetName?: string, distance?: number, range?: string,
 *            outOfRange?: boolean}}
 */
/**
 * Count opponents engaging the attacker, for the Attacker In Melee Combat
 * modifier (SR2E p.90: +2 per opponent within two metres).
 *
 * Deliberately independent of targeting — you are just as engaged whether or
 * not you have pressed T — so it is NOT folded into detectAttackTarget, which
 * returns early when there is no target.
 *
 * Distance is footprint-to-footprint (see footprintDistance), not centre-to-
 * centre, so a large token adjacent to you counts instead of being measured
 * from its distant middle. Known limitation: on a hex scene the footprints are
 * bounding boxes, so a foe past a corner can read marginally close.
 *
 * @param {Actor} attacker
 * @returns {number|null} the count, or null when the canvas cannot answer — no
 *   scene, no token of this attacker's, a NEUTRAL attacker (no inferable
 *   enemies), or any token that cannot be measured. The caller then leaves the
 *   field at 0 with no "auto" claim, rather than showing a partial tally.
 */
function detectEngagingFoes(attacker) {
  if (!canvas?.ready) return null;
  // The origin MUST be this attacker's own token. An unfiltered
  // canvas.tokens.controlled[0] fallback would happily take whatever the user
  // happens to have selected and read ITS position and disposition — quietly
  // computing the penalty for the wrong character.
  const originToken = attacker?.getActiveTokens?.()[0]
                   ?? canvas.tokens?.controlled?.find(t => t.actor === attacker);
  if (!originToken) return null;

  const attackerDisposition = originToken.document?.disposition ?? 0;
  // A NEUTRAL shooter has no inferable enemies. Report "don't know" rather than
  // a confident 0, so the dialog shows no auto-detected claim.
  if (!attackerDisposition) return null;

  const pxPerUnit = canvas.grid.size / canvas.grid.distance;
  // document.x/y is the top-left in world pixels and document.width/height are
  // in GRID SPACES (foundry.mjs:22096), so the footprint is unambiguous —
  // unlike Token#bounds, whose coordinate space would have to be assumed.
  const footprint = (doc) => ({
    x: doc.x, y: doc.y,
    width:  (doc.width  ?? 1) * canvas.grid.size,
    height: (doc.height ?? 1) * canvas.grid.size
  });
  // The ATTACKER's own footprint matters too: measuring from its centre would
  // put a large shooter's edge closer to a foe than the maths admits.
  const originRect = footprint(originToken.document);

  const others = [];
  for (const t of canvas.tokens?.placeables ?? []) {
    if (t === originToken) continue;
    const distanceM = footprintDistance(originRect, footprint(t.document), pxPerUnit);
    // An unmeasurable token makes the whole count untrustworthy — presenting a
    // partial tally as an automatic answer would silently understate the TN.
    if (!Number.isFinite(distanceM)) return null;
    others.push({
      disposition: t.document?.disposition ?? 0,
      distanceM,
      hidden: t.document?.hidden === true,
      // `combatant` is a TokenDocument getter (foundry.mjs:52437).
      defeated: t.document?.combatant?.isDefeated === true
    });
  }
  return countEngagingFoes(attackerDisposition, others);
}

function detectAttackTarget(attacker, weapon) {
  const presets = {};
  // A mounted weapon fires from its vehicle (Moving Target Table, p.108).
  if (attacker?.type === "vehicle") presets.firingVehicleUuid = attacker.uuid;
  const targetToken = firstTarget();
  if (!targetToken) return presets;

  presets.targetName = targetToken.name;
  if (targetToken.actor?.type === "vehicle") presets.targetSpeed = targetToken.actor.system.effectiveSpeed ?? 0;

  // With no map on this device (the mobile companion) the target is a stand-in
  // built from its token document: measure on that token's own scene instead.
  const scene = canvas?.ready ? canvas.scene : targetToken.document?.parent;
  const grid  = canvas?.ready ? canvas.grid : scene?.grid;
  if (!scene || !grid) return presets;
  const originToken = canvas?.ready
    // The attacker's controlled token first, else its first token — the same origin as the roll's range check (code r2).
    ? ((attacker?.getActiveTokens?.() ?? []).find(t => t.controlled) ?? attacker?.getActiveTokens?.()[0] ?? canvas.tokens?.controlled?.[0])
    : handleFor(scene.tokens.find(t => t.actor === attacker || t.actorId === attacker?.id));
  if (!originToken || originToken === targetToken || originToken.id === targetToken.id) return presets;

  // Measured distance in scene units (the system grid is metres)
  let distance;
  try {
    distance = grid.measurePath([originToken.center, targetToken.center]).distance;
  } catch (e) { return presets; }
  presets.distance = Math.round(distance);

  // Auto-suggest a Visibility Table modifier (p.89) — manually overridable
  // in the dialog. Sources: any template flagged with a visibility value
  // (smoke-grenade clouds, a Poltergeist) around the attacker, the target, or
  // the line of fire between them (only where templates are drawn), and the
  // scene's darkness level (a document value, so it works without a map too).
  let visMod = canvas?.ready ? visibilityAlong(originToken.center, targetToken.center, areaDocs(canvas.scene)) : 0;
  const darkness = scene?.environment?.darknessLevel ?? scene?.darkness ?? 0;
  if (darkness >= 0.75)      visMod = Math.max(visMod, 8);  // Full Darkness
  else if (darkness >= 0.4)  visMod = Math.max(visMod, 6);  // Minimal Light
  else if (darkness >= 0.15) visMod = Math.max(visMod, 2);  // Partial Light
  if (visMod) presets.visMod = visMod;

  // Pick the range bracket from the weapon's range data (0 = undefined)
  // Thrown weapons (grenades, knives, shuriken) ignore their static range field —
  // SR2 scales their brackets with the thrower's Strength (Grenade Range Table,
  // core p.96-97). A Str-6 throw reaches 18 m short / 30 medium / 60 long.
  const wt = weapon?.system?.weaponType;
  // Grenades: the Grenade Range Table; knives and shuriken: their Weapon Range Table rows (p.88).
  const r = wt === "grenade"
    ? thrownRange(attacker?.system?.strength?.value ?? 1, weapon?.system?.aerodynamic ?? false)
    : wt === "throwing"
      ? throwingWeaponRange(attacker?.system?.strength?.value ?? 1, { shuriken: !!weapon?.system?.aerodynamic })
      : (weapon?.system?.ranges ?? {});
  const b = rangeBracketFor(distance, r);
  if (b.range) presets.range = b.range;
  if (b.outOfRange) presets.outOfRange = true;
  return presets;
}

/**
 * Prompt for weapon attack options.
 *
 * Situational modifiers (SR2E p.100–110):
 *   Base TN (short range)  = 4
 *   Range                  = +0 / +2 / +4 / +6 (Short/Medium/Long/Extreme)
 *   Cover                  = +0 / +2 / +4 / +6 (None/Partial/Good/Near-Total)
 *   Attacker running       = +2
 *   Target running         = +2
 *   Attacker in melee      = +3
 *   Smartlink              = sum of combatTnMod on installed cyberware (if smartgunCompatible)
 *   Wound penalty          = from actor.system.woundPenalty
 *   Recoil penalty         = max(0, shotsFired − weapon.recoilComp)
 *   Other                  = manual modifier for visibility, called shots, etc.
 *
 * All inputs update the TN breakdown live via a renderDialogV2 hook.
 *
 * @param {Actor}  actor    - The attacking actor.
 * @param {Item}   weapon   - The weapon item being fired.
 * @param {number} skillCap - Max pool dice (= skill rating). Default: Infinity.
 * @param {number} baseDice - Base dice in use (cap for bought karma dice). Default: 0.
 * @param {number} defaultingPenalty - Skill Web TN penalty when untrained. Default: 0.
 * @param {object} [presets] - Auto-detected target data from detectAttackTarget().
 * @returns {Promise<{range:string, firingMode:string, coverMod:number,
 *                    attackerMod:number, targetMod:number, meleeMod:number,
 *                    otherMod:number, poolDice:object, karmaDice:number}|null>}
 */
async function promptWeaponAttackOptions(actor, weapon, skillCap = Infinity, baseDice = 0,
                                         defaultingPenalty = 0, presets = {}) {
  const BASE_TN    = 4;
  const isMelee    = weapon.system.weaponType === "melee";   // thrown weapons are ranged (p.87, p.96)
  // An initiated adept's Centering against the attack's penalties (Grimoire p.44): the roll checks the skill is covered
  // (Combat Skills need Enhanced Centering: Combat).
  const mgC = actor.system.magic;
  const centerRow = actor.type === "character" && mgC?.type === "physical_adept" && (mgC.initiateGrade ?? 0) >= 1
    && !!mgC.metamagic?.includes?.("centering") && !!mgC.centeringSkill ? `
      <label class="sr2e-attack__check" title="Grimoire p.44: a Centering Test lowers the attack's penalties (never the base target number). A Free Action. Combat Skills need Enhanced Centering (Combat).">
        <input type="checkbox" name="center"> Center first (Free Action)
      </label>` : "";
  const isRanged   = !isMelee;
  // Moving Target Table (p.108): the target's speed against the firer's — the vehicle a mounted weapon is on, else a
  // vehicle the attacker rides in (picked), else 5 (stationary). Shown when a vehicle is involved; always overridable.
  const rideOpts = [["", "On foot / stationary", 5]];
  for (const u of new Set([presets.firingVehicleUuid, ...(actor.system.controlledVehicles ?? []), ...(actor.system.linkedVehicles ?? [])].filter(Boolean))) {
    const v = fromUuidSync(u);
    if (v?.type === "vehicle") rideOpts.push([u, v.name, v.system.effectiveSpeed ?? 0]);
  }
  const rideDefault = presets.firingVehicleUuid ?? (actor.system.controlledVehicles ?? [])[0] ?? "";
  const speedOf = (u) => rideOpts.find(o => o[0] === u)?.[2] ?? 5;
  const speedAuto = (u) => presets.targetSpeed != null ? movingTargetMod(presets.targetSpeed, speedOf(u)) : 0;
  const speedRow = (presets.targetSpeed != null || rideOpts.length > 1) ? `
      <div class="sr2e-attack__field">
        <label title="Moving Target Table (SR2E p.108): the target's speed against yours; a stationary firer counts 5. In addition to the movement modifiers.">Firing from:</label>
        <select id="sr2e-ride" name="ride">${rideOpts.map(([u, n, sp]) => `<option value="${u}" ${u === rideDefault ? "selected" : ""}>${foundry.utils.escapeHTML(n)} (${sp})</option>`).join("")}</select>
      </div>
      <div class="sr2e-attack__field">
        <label title="Moving Target Table (SR2E p.108)${presets.targetSpeed != null ? `: target speed ${presets.targetSpeed}` : ""}">Relative speed:</label>
        <select id="sr2e-relspeed" name="relSpeed">${[[0, "≤ yours (0)"], [2, "up to 2× (+2)"], [4, "2–3× (+4)"], [6, "> 3× (+6)"]].map(([v, l]) =>
          `<option value="${v}" ${v === speedAuto(rideDefault) ? "selected" : ""}>${l}</option>`).join("")}</select>
      </div>` : "";
  // Rigger 2 gunnery (docs/archive/plans/PLAN-vehicles-phase2.md 4b.1–4b.3): the mode and the p.57/p.58 rows the core dialog lacks.
  // The roll re-validates everything (a sensor attack needs a live lock); this only collects choices.
  const r2On = isRigger2() && isRanged;   // blast ordnance too: every core missile and rocket is a blast weapon
  const r2Default = r2On ? defaultGunneryMode({ mounted: weapon.parent?.type === "vehicle", aboard: !!rideDefault,
    attackerSpeed: speedOf(rideDefault), targetSpeed: presets.targetSpeed ?? null }) : "core";
  const SIZE_LABELS = { human: "Human/metahuman 0", humanCritter: "Human-sized critter 0", smallCritter: "Small critter +1",
    largeCritter: "Large critter −1", smallDrone: "Small drone +1", motorcycle: "Motorcycle 0", automobile: "Automobile −1",
    limousine: "Limousine/light truck −1", heavyTruck: "Heavy truck/tractor-trailer −3", boat: "Regular boat −1",
    yacht: "Luxury yacht −3", freighter: "Freighter/oil tanker −8", ultralight: "Ultralight glider 0", fixedWing: "Fixed-wing aircraft −2",
    airliner: "Commercial airliner −6", helicopter: "Helicopter −2", lta: "LTA aircraft (zeppelin) −6", lav: "LAV (t-bird) −3",
    military: "Security/military ground vehicle −3" };
  // Spotters' locks for indirect fire (4b.5): every acquired/committed spotting this user can see.
  const spottings = [];
  if (r2On) for (const a of new Set([...game.actors, ...(game.scenes?.contents ?? []).flatMap(sc => sc.tokens.contents.map(t => t.actor).filter(Boolean))])) {
    for (const g of Object.values(a.getFlag?.("sr2e", "guidance") ?? {})) if (["acquired", "committed"].includes(g.state) && a.testUserPermission(game.user, "OBSERVER"))
      spottings.push({ value: `${a.uuid}|${g.id}`, label: `${a.name} → ${fromUuidSync(g.targetUuid)?.name ?? "?"} (${g.successes} success${g.successes === 1 ? "" : "es"})` });
  }
  const r2Row = !r2On ? "" : `
      <fieldset class="sr2e-attack__r2" style="grid-column:1/-1;border:1px solid #556;padding:4px 6px;margin:4px 0;">
        <legend title="Rigger 2 p.56–59">Rigger 2 gunnery</legend>
        <div class="sr2e-attack__field"><label>Mode:</label>
          <select id="sr2e-r2-mode" name="r2Mode">
            <option value="core" ${r2Default === "core" ? "selected" : ""}>Standard ranged combat</option>
            <option value="manual" ${r2Default === "manual" ? "selected" : ""}>Manual gunnery (p.56–58)</option>
            <option value="sensor">Sensor-enhanced (needs a lock, p.58)</option>
            ${weapon.system.ammo?.guided?.kind === "missile" ? `<option value="launch:continuous">Launch missile — continuous lock (p.59)</option>
            <option value="launch:fireAndForget">Launch missile — fire-and-forget (p.59)</option>
            ${spottings.length ? `<option value="launch:indirect">Launch missile — indirect, on a spotter's lock (p.60)</option>` : ""}`
            : spottings.length ? `<option value="indirect">Indirect fire on a spotter's lock (p.60)</option>` : ""}
            <option value="area">Area-effect attack: no lock, a point (p.60–61)</option>
          </select></div>
        ${spottings.length ? `<div class="sr2e-attack__field r2-indirect"><label>Spotter's lock:</label>
          <select name="r2guidance">${spottings.map(o => `<option value="${o.value}">${foundry.utils.escapeHTML(o.label)}</option>`).join("")}</select></div>` : ""}
        <div class="sr2e-attack__field"><label title="p.57, p.131: pintle −2 and ring −6 recoil compensation; fixed mounts and turrets halve recoil before accessories">Mount:</label>
          <select name="mount">${[["", "none / hand-held"], ["fixed", "fixed mount"], ["turret", "turret"], ["pintle", "pintle"], ["ring", "ring"]].map(([v, l]) =>
            `<option value="${v}" ${v === (weapon.getFlag?.("sr2e", "mountKind") ?? "") ? "selected" : ""}>${l}</option>`).join("")}</select></div>
        <div class="sr2e-attack__field r2-manual"><label title="p.57: only a drone on mechanical legs">Drone legs:</label>
          <select name="r2legs"><option value="">—</option><option value="walk">walking +1</option><option value="run">running +4</option></select>
          <label><input type="checkbox" name="r2difficult"> difficult ground</label></div>
        <div class="sr2e-attack__field r2-manual"><label><input type="checkbox" name="r2unmounted" ${weapon.parent?.type !== "vehicle" && rideDefault ? "checked" : ""}> unmounted weapon from a vehicle +2</label></div>
        <div class="sr2e-attack__field r2-manual"><label title="p.57: not on one axis at matched speeds; applies at right angles">Relative motion:</label>
          <select name="r2motion"><option value="">none</option><option value="toward">toward −1</option><option value="away">away +1</option></select></div>
        <div class="sr2e-attack__field r2-manual"><label title="p.57: more than 10 apart (the chase's Maneuver Scores)">Maneuver Scores (you / target):</label>
          <input type="number" name="r2ams" style="width:50px"> <input type="number" name="r2tms" style="width:50px"></div>
        <div class="sr2e-attack__field r2-manual"><label title="p.57–58: under 5 m/turn counts as 5">Speeds (you / target):</label>
          <input type="number" name="r2as" value="${rideDefault ? speedOf(rideDefault) : ""}" style="width:60px"> <input type="number" name="r2ts" value="${presets.targetSpeed ?? ""}" style="width:60px"></div>
        <div class="sr2e-attack__field r2-manual"><label>Target size/type (p.57):</label>
          <select name="r2size"><option value="">—</option>${Object.keys(TARGET_SIZE_MODS).map(k => `<option value="${k}">${SIZE_LABELS[k]}</option>`).join("")}</select></div>
        <div class="sr2e-attack__field r2-manual"><label title="Fields of Fire pp.84–85">Smartlink II:</label><input type="number" name="r2sl2" value="0" style="width:50px"></div>
        <div class="sr2e-attack__field r2-sensor"><label>Line of sight (p.58):</label>
          <select name="r2los"><option value="interrupted">interrupted 0 (most ground-to-ground)</option><option value="direct">direct −3 (air/ground, or a target in clear open terrain)</option></select>
          <label><input type="checkbox" name="r2urban"> urban +2</label></div>
        ${game.user.isGM ? `<div class="sr2e-attack__field r2-sensor"><label title="GM: a critter's Signature (p.61)">Signature (GM):</label><input type="number" name="r2sig" style="width:50px"></div>` : ""}
        <p class="r2-sensor" style="font-size:11px;margin:2px 0;">TN = the target's Signature + EW + these rows (min 2), set at the roll from the lock.</p>
        <p class="r2-manual" style="font-size:11px;margin:2px 0;">Replaces the attacker-movement rows and the p.108 speed table.</p>
      </fieldset>`;

  // A bear's or tiger's animal form adds Reach to its natural weapons (Companion p.36). Reach is the
  // player's Reach Mod here; the dialog states it.
  const formReach = weapon.system.form === "animal" ? characterForm(actor.system).reach : 0;

  // Killing Hands (SR2E p.125-126): offer the physical-damage declaration on
  // unarmed attacks when the adept has the power. Best (highest) level wins.
  let killingHands = "";
  if (isMelee && /unarmed/i.test(weapon.name) && actor.system.magic?.type === "physical_adept" && adeptPowersWork(actor.system)) {   // a physical adept, human form only (Companion p.36)
    const order = { L: 1, M: 2, S: 3, D: 4 };
    for (const p of actor.items) {
      if (p.type !== "adept_power") continue;
      const m = p.name.match(/killing hands\s*\((L|M|S|D)\)/i);
      if (m && (order[m[1].toUpperCase()] ?? 0) > (order[killingHands] ?? 0)) {
        killingHands = m[1].toUpperCase();
      }
    }
  }

  // Bone lacing physical option (Shadowtech p.42): with lacing, an unarmed blow
  // may be declared physical at HALF Power. Offered whenever a lace contributes
  // unarmed Power (that positive bonus lives only on the innate Unarmed Strike,
  // so it also gates out any other /unarmed/i weapon). It's shown ALONGSIDE the
  // Killing Hands box for an adept who has both — the roll resolves KH first when
  // both are ticked, so an adept can uncheck KH and take the lacing option
  // instead (Codex).
  // Gated on LACING, not the combined bonus: cyberhands raise unarmed Power too
  // (Cybertechnology p.49) but never offer the lacing option.
  const laceBonus = weapon.system._unarmedPowerBonus ?? 0;
  const offerBoneLacingPhysical = isMelee && (weapon.system._boneLacingPower ?? 0) > 0;

  // Leading with one limb (Cybertechnology p.50): its Strength, at +(limb − average)
  // to the TN. Offered only while the four-limb average is in force.
  const leadWith = isMelee ? (actor.system.limbs?.leadWith ?? []) : [];
  const coordTN = presets.coordinationTN ?? 0;

  // ── Auto-detected modifiers ───────────────────────────────────────────────

  // Accessories attached to this weapon (SR2E p.240–241): recoil comp, TN
  // mods, smartgun grant, gyro rating, scope range shift. Same aggregation as
  // the roll itself (accessorySummary), so dialog and chat card always agree.
  const attached = actor.items.filter(i =>
    i.type === "gear" && i.system.weaponAccessory && i.system.linkedWeaponId === weapon.id);
  const accBase     = accessorySummary(attached, { deployed: false });
  const accDeployed = accessorySummary(attached, { deployed: true });

  // Smartweapon via factory flag or attached smartgun system (p.241);
  // receptor benefit: smartlink cyberware −2, else smart goggles −1 (p.90).
  const smartCapable = weapon.system.weaponType !== "throwing" && (weapon.system.smartgunCompatible || accBase.grantsSmartgun);
  let cyberwareMod = 0;
  let cywareName = "";
  if (smartCapable) {
    for (const item of actor.items) {
      if (item.type === "cyberware" && workingImplant(actor, item) && item.system.combatTnMod !== 0) {
        cyberwareMod += item.system.combatTnMod;
        if (cywareName) cywareName += ", ";
        cywareName += item.name;
      }
    }
    if (cyberwareMod === 0) {
      const goggles = actor.items.find(i =>
        i.type === "gear" && i.system.smartGoggles && i.system.equipped);
      if (goggles) { cyberwareMod = -1; cywareName = goggles.name; }
    }
  }

  // Laser sight (p.90): −1 out to 50 m, never on top of a smartlink/goggles
  // bonus. With no measured distance the shooter is trusted.
  const laserMod = (accBase.laserMod && cyberwareMod === 0 &&
                    (presets.distance == null || presets.distance <= 50))
    ? accBase.laserMod : 0;
  const accessoryTnMod = accBase.tnMod + laserMod;


  // --- Aim, called shot, barrier (SR2E p.82 / p.92 / p.98) -------------------
  // Eligibility is decided HERE for the UI and again in _rollWeaponAttack(),
  // because a macro or direct item.roll() bypasses this dialog entirely.
  const wType = weapon.system.weaponType;
  const modes = weapon.system.firingModes ?? {};
  const declaredMode = presets.firingMode ?? (modes.sa ? "sa" : modes.ss ? "ss" : modes.bf ? "bf" : "fa");

  // The aim cap follows the skill actually being rolled. `skillCap` is seeded
  // from the HIGHEST variant on offer, so using it directly would let a player
  // claim more aim than the variant they picked supports; the render hook below
  // recomputes this when the variant changes.
  const aimSkill   = Number.isFinite(skillCap) ? skillCap : 0;
  const maxAim     = maxAimActions(aimSkill);
  const aimOk      = canAim(wType, weapon.system.equipped) && maxAim > 0;
  const aimDisabled = aimOk ? "" : "disabled";
  const calledOk   = canCallShot(wType, declaredMode, modes);
  const calledDisabled = calledOk ? "" : "disabled";
  const barrierOptions = BARRIER_RATINGS.map(b =>
    `<option value="${b.rating}" data-transparent="${b.transparent}">${b.label} (${b.rating})</option>`).join("");

  // Aim / called shot / barrier live on their own tab (see the tab strip below).
  // MUST come after maxAim/aimDisabled/calledDisabled/barrierOptions: this is a
  // template literal, so it evaluates them the moment it is declared. Declaring
  // it earlier threw "Cannot access 'maxAim' before initialization" and the
  // dialog never opened.
  const tacticsHTML = `
      <div class="sr2e-attack__grid">
        <div class="sr2e-attack__field">
          <label title="SR2E p.82. Each Take Aim Simple Action lowers the target number by 1, up to half your skill with this weapon (rounded down). YOU track the action economy — the system does not know when you took another action, so it cannot clear this for you.">Aim actions:</label>
          <input type="number" id="sr2e-aim" name="aimActions" value="0" min="0" max="${maxAim}" ${aimDisabled}
                 title="${aimDisabled ? "This weapon cannot be aimed — p.82 allows a READY ranged weapon only." : `−1 TN each, maximum ${maxAim} at this skill.`}">
        </div>
        <label class="sr2e-attack__check" title="SR2E p.82: a character aiming over MULTIPLE Combat Phases may not use Dice Pool dice at all. A single-phase aim is unaffected.">
          <input type="checkbox" id="sr2e-aim-multiphase" name="aimMultiPhase" ${aimDisabled}> Over multiple phases
        </label>
      </div>
      <label class="sr2e-attack__check" title="SR2E p.92. +4 TN, and the Damage Code goes up one level (max D). Single-shot, semi-auto and burst only — never full auto.">
        <input type="checkbox" id="sr2e-called-shot" name="calledShot" ${calledDisabled}> Called shot
        <span class="sr2e-attack__hint">+4 TN, damage +1 level</span>
      </label>
      <details class="sr2e-attack__reveal">
        <summary>Firing through a barrier? (SR2E p.98)</summary>
        <div class="sr2e-attack__grid">
      <div class="sr2e-attack__field">
        <label title="SR2E p.98. Firing THROUGH a barrier at someone beyond it, or attacking the barrier itself to BREAK through.">Material:</label>
        <select id="sr2e-barrier" name="barrierRating">
          <option value="">— none —</option>
          ${barrierOptions}
        </select>
      </div>
      <div class="sr2e-attack__field">
        <label>Intent:</label>
        <select id="sr2e-barrier-mode" name="barrierMode">
          <option value="through">firing through</option>
          <option value="break">breaking through</option>
        </select>
      </div>
      <div class="sr2e-attack__field">
        <label title="A security door is twice its material's rating, and must be reduced to 0 before it opens; a regular door opens at half.">Door:</label>
        <select id="sr2e-barrier-door" name="barrierDoor">
          <option value="none">not a door</option>
          <option value="regular">regular door</option>
          <option value="security">security door</option>
        </select>
      </div>
        </div>
      </details>
  `;

  const woundPenalty   = actor.system.woundPenalty ?? 0;
  const sustainPenalty = actor.system.sustainPenalty ?? 0;
  // Recoil still in force THIS phase (keyed; module/engagement.mjs).
  const phaseK        = phaseKey(actor, weapon);
  const shotsFired    = recoilInForce(actor, phaseK);
  // Multiple targets / walking fire (p.92–93). Previewed here; item.roll
  // recomputes from live state unless a field below was edited.
  const tracksTargets = isRanged && !weapon.system.blastType;
  const engTok    = firstTarget() ?? null;
  const engRecord = engagedRecord(actor);
  const engLast   = engRecord?.key === phaseK ? engRecord.lastFA : null;
  let engDistance = null;
  if (engLast && engTok && engLast.sceneId === engTok.document.parent?.id && canvas?.scene?.id === engLast.sceneId
      && [engLast.x, engLast.y].every(Number.isFinite)) {
    try { engDistance = canvas.grid.measurePath([{ x: engLast.x, y: engLast.y }, engTok.center]).distance; }
    catch (e) { engDistance = null; }
  }
  const smartWeapon = !!(weapon.system.smartgunCompatible || accBase.grantsSmartgun);
  const engFor = (mode, priorOverride, walkOverride) => rangedEngagement({
    record: engRecord, key: phaseK, targetUuid: engTok?.document.uuid ?? null, mode,
    weaponUuid: weapon.uuid, smartgun: smartWeapon, distanceM: engDistance, priorOverride, walkOverride });
  const engInit = engFor("sa");
  const hasRecoil     = ["firearm", "heavy"].includes(weapon.system.weaponType);
  // Heavy weapons (M/HMGs, shotguns) double uncompensated recoil (p.89-90)
  const heavyRecoil   = weapon.system.weaponType === "heavy" || (weapon.system.choke ?? 0) >= 2;
  // Weapon + accessory compensation (p.90); deployment-gated mounts (bipod/
  // tripod) are added live via the dialog checkbox.
  const recoilComp    = (weapon.system.recoilComp ?? 0) + accBase.recoilComp;
  // Initial penalty from rounds already fired; a BF/FA burst's own rounds are
  // added live in the dialog once a firing mode is selected.
  const recoilPenalty = hasRecoil
    ? Math.max(0, shotsFired - recoilComp) * (heavyRecoil ? 2 : 1) : 0;

  // ── Pool inputs ───────────────────────────────────────────────────────────
  // Only Combat Pool may augment a weapon attack (SR2E p.84, verified from the
  // render): the Combat Pool covers "Firearm, Projectile Weapon, Throwing
  // Weapon, Gunnery, Melee Combat, or similar offensive Combat Skill Tests".
  // Magic/Hacking/Control are for spells, decking and vehicle control — a mage
  // firing a pistol was being offered Magic Pool, which the book does not allow.
  const allowedPools = poolsAllowedFor("combat");
  const availablePools = POOL_DEFS
    .filter(p => !allowedPools || allowedPools.includes(p.key))
    .map(p => {
      const available = getPoolAvailable(actor, p.key);
      const cap = skillCap === Infinity ? available : Math.min(available, skillCap);
      return { ...p, available, cap };
    })
    .filter(p => p.cap > 0);

  const poolHTML = availablePools.length ? `
    <hr style="margin:8px 0 6px;">
    <p style="margin:0 0 2px;font-size:11px;color:#b3a9cc;">${game.i18n.localize("SR2E.Dialog.PoolDiceHeader")}</p>
    ${availablePools.map(p => `
    <div class="sr2e-attack__field">
      <label>${p.label}
        <span class="sr2e-attack__hint">(${p.available} left${p.cap < p.available ? `, max ${p.cap}` : ""})</span>
      </label>
      <input type="number" name="pool_${p.key}" value="0" min="0" max="${p.cap}"
             data-pool-key="${p.key}" data-pool-cap="${p.cap}">
      <span class="sr2e-pool-error" data-for="${p.key}"></span>
    </div>`).join("")}
  ` : "";

  // ── Static breakdown rows (auto-detected, not interactive) ────────────────
  const cywareLabel  = cywareName ? `${cywareName}:` : "Smartlink:";
  const cywareModStr = cyberwareMod > 0 ? `+${cyberwareMod}` : `${cyberwareMod}`;
  const cywareStyle  = cyberwareMod !== 0 ? "" : "display:none;";
  const woundStyle   = woundPenalty  > 0  ? "" : "display:none;";
  const recoilLabel  = `Recoil (${shotsFired} fired, RC ${recoilComp}):`;
  const recoilStyle  = recoilPenalty > 0  ? "" : "display:none;";

  // Initial TN with all situational mods at zero
  const initFinalTN = Math.max(2, BASE_TN + cyberwareMod + accessoryTnMod
                                          + woundPenalty + sustainPenalty + coordTN
                                          + recoilPenalty + defaultingPenalty);

  // Helper: format a modifier number for display (always show sign)
  const fmt = n => n === 0 ? "+0" : (n > 0 ? `+${n}` : `${n}`);

  // ── Live TN update via renderDialogV2 hook ────────────────────────────────
  // Identifies our dialog by #sr2e-attacker which is present in both ranged and melee.
  let hookId = null;
  hookId = Hooks.on("renderDialogV2", (app, html) => {
    const root = (html instanceof Element) ? html : document;
    if (!root.querySelector("#sr2e-other-mod")) return;   // not our dialog
    Hooks.off("renderDialogV2", hookId);
    const attackerSelect = root.querySelector("#sr2e-attacker");

    // Ranged-only inputs
    const rangeSelect  = root.querySelector("#sr2e-attack-range");
    // A range the user touched is explicit (see rangeExplicit below).
    rangeSelect?.addEventListener("change", () => { rangeSelect.dataset.edited = "1"; });
    const coverSelect  = root.querySelector("#sr2e-cover");
    const meleeCheck   = root.querySelector("#sr2e-in-melee");
    const modeSelect   = root.querySelector("#sr2e-firing-mode");
    const roundsInput  = root.querySelector("#sr2e-fa-rounds");
    const roundsRow    = root.querySelector("#sr2e-fa-rounds-row");
    // Melee-only inputs (opposed test modifiers, SR2E p.101)
    const reachInput   = root.querySelector("#sr2e-reach-mod");
    const alliesInput  = root.querySelector("#sr2e-allies");
    const foesInput    = root.querySelector("#sr2e-foes");
    const supPosCheck  = root.querySelector("#sr2e-sup-pos");
    const proneCheck   = root.querySelector("#sr2e-prone");
    const multiInput   = root.querySelector("#sr2e-multi");
    // Common inputs
    const targetSelect = root.querySelector("#sr2e-target");
    const otherInput   = root.querySelector("#sr2e-other-mod");

    // Breakdown display spans
    const rangeLabel    = root.querySelector("#sr2e-range-label");
    const rangeModSpan  = root.querySelector("#sr2e-range-mod");
    const coverModSpan  = root.querySelector("#sr2e-cover-mod");
    const attackModSpan = root.querySelector("#sr2e-attacker-mod");
    const targetModSpan = root.querySelector("#sr2e-target-mod");
    const meleeModSpan  = root.querySelector("#sr2e-melee-mod");
    const otherModSpan  = root.querySelector("#sr2e-other-mod-val");
    const reachModSpan    = root.querySelector("#sr2e-reach-mod-val");
    const friendsModSpan  = root.querySelector("#sr2e-friends-mod-val");
    const positionModSpan = root.querySelector("#sr2e-position-mod-val");
    const multiModSpan    = root.querySelector("#sr2e-multi-mod-val");
    // Row elements (show/hide)
    const coverRow    = root.querySelector("#sr2e-cover-row");
    const attackRow   = root.querySelector("#sr2e-attacker-row");
    const targetRow   = root.querySelector("#sr2e-target-row");
    const meleeRow    = root.querySelector("#sr2e-melee-row");
    const otherRow    = root.querySelector("#sr2e-other-row");
    const reachRow    = root.querySelector("#sr2e-reach-row");
    const friendsRow  = root.querySelector("#sr2e-friends-row");
    const positionRow = root.querySelector("#sr2e-position-row");
    const multiRow    = root.querySelector("#sr2e-multi-row");
    const meleeVisSelect = root.querySelector("#sr2e-melee-vis");
    const meleeVisRow    = root.querySelector("#sr2e-melee-vis-row");
    const meleeVisVal    = root.querySelector("#sr2e-melee-vis-val");
    const finalTnSpan = root.querySelector("#sr2e-final-tn");

    // Live recoil state — rounds already fired this phase (zeroed by the
    // in-dialog Reset button). The selected firing mode's own burst rounds
    // are added on top (SR2E p.93: a burst's rounds count toward its recoil).
    let liveShotsFired = shotsFired;
    const recoilRow = root.querySelector("#sr2e-recoil-row");
    const recoilVal = root.querySelector("#sr2e-recoil-val");
    const deployedCheck = root.querySelector("#sr2e-deployed");
    const gyroRow  = root.querySelector("#sr2e-gyro-row");
    const gyroVal  = root.querySelector("#sr2e-gyro-val");

    function currentRecoilComp() {
      // Bipod/tripod compensation only when set up (p.240–241)
      return deployedCheck?.checked
        ? recoilComp + (accDeployed.recoilComp - accBase.recoilComp)
        : recoilComp;
    }

    const priorInput = root.querySelector("#sr2e-prior-targets");
    const walkInput  = root.querySelector("#sr2e-walk");
    const walkRow    = root.querySelector("#sr2e-walk-row");
    // A field counts as an override only once the user has touched it.
    for (const el of [priorInput, walkInput]) {
      el?.addEventListener("input", () => { el.dataset.edited = "1"; updateTN(); });
    }
    function currentEngagement() {
      if (!tracksTargets) return { priorTargets: 0, tnMod: 0, walked: 0, walks: false, walkUnknown: false };
      const mode = modeSelect?.value ?? "sa";
      const prior = priorInput?.dataset.edited ? parseInt(priorInput.value) : undefined;
      const walk  = walkInput?.dataset.edited && walkInput.value !== "" ? parseInt(walkInput.value) : undefined;
      return engFor(mode, prior, walk);
    }

    function currentRecoil() {
      if (!isRanged || !hasRecoil) return 0;
      const mode  = modeSelect?.value ?? "sa";
      const full  = mode === "bf" ? 3
                  : mode === "fa" ? Math.min(10, Math.max(3, parseInt(roundsInput?.value) || 3))
                  : 0;
      // A short clip fires what is left (p.92): 2 rounds recoil +2, 1 is a single shot.
      const ammo  = weapon.system.ammo;
      const walked = currentEngagement().walked;
      const left  = ammo?.max > 0 ? Math.max(1, ammo.current - walked) : Infinity;
      const fired = full ? burstFired(mode, full, left) : null;
      const burst = !full ? 0 : fired.isBurst ? fired.rounds : 0;
      // Rigger 2 vehicle mounts (p.57, p.131): the same function the roll uses.
      const mount = root.querySelector('[name="mount"]')?.value ?? "";
      const r2m = root.querySelector('[name="r2Mode"]')?.value ?? "core";
      if (mount && r2m !== "core") return vehicleRecoil({ recoil: liveShotsFired + walked + burst, heavy: heavyRecoil, mount, accessories: currentRecoilComp() });
      const net = Math.max(0, liveShotsFired + walked + burst - currentRecoilComp());
      // Heavy weapons/shotguns double uncompensated recoil (p.89-90)
      return heavyRecoil ? net * 2 : net;
    }

    function updateTN() {
      const aMod = parseInt(attackerSelect?.value) || 0;
      const tMod = parseInt(targetSelect?.value)   || 0;
      const oMod = parseInt(otherInput?.value)     || 0;

      if (attackModSpan) attackModSpan.textContent = fmt(aMod);
      if (targetModSpan) targetModSpan.textContent = fmt(tMod);
      if (otherModSpan)  otherModSpan.textContent  = fmt(oMod);
      if (attackRow)     attackRow.style.display    = aMod !== 0 ? "" : "none";
      if (targetRow)     targetRow.style.display    = tMod !== 0 ? "" : "none";
      if (otherRow)      otherRow.style.display     = oMod !== 0 ? "" : "none";

      let finalTN;
      if (isRanged) {
        // Imaging scope shifts the effective bracket left by its rating (p.88)
        const selected = rangeSelect?.value ?? "short";
        const rng  = shiftRangeBracket(selected, accBase.rangeShift);
        const rMod = rangeTnMod(rng);
        const cMod = parseInt(coverSelect?.value) || 0;
        const vMod = parseInt(root.querySelector("#sr2e-visibility")?.value) || 0;
        // Firing while in melee: +2 per opponent engaging the attacker (p.90)
        const mMod = ENGAGED_TN_PER_FOE * Math.max(0, parseInt(meleeCheck?.value) || 0);
        const recoil = currentRecoil();
        // Gyro mount eats recoil + attacker movement modifiers (p.90)
        const gyroCut = gyroReduction(accBase.gyroRating, recoil, aMod);
        if (rangeLabel)   rangeLabel.textContent   = rng !== selected
          ? `Range (${RANGE_LABELS[selected]} → ${RANGE_LABELS[rng]}, scope):`
          : `Range (${RANGE_LABELS[rng]}):`;
        if (rangeModSpan) rangeModSpan.textContent = fmt(rMod);
        if (coverModSpan) coverModSpan.textContent = fmt(cMod);
        if (meleeModSpan) meleeModSpan.textContent = fmt(mMod);
        if (coverRow)     coverRow.style.display   = cMod !== 0 ? "" : "none";
        if (meleeRow)     meleeRow.style.display   = mMod !== 0 ? "" : "none";
        if (roundsRow)    roundsRow.style.display  = (modeSelect?.value === "fa") ? "" : "none";
        const engNow = currentEngagement();
        if (walkRow)      walkRow.style.display    = engNow.walks ? "" : "none";
        const mtRow = root.querySelector("#sr2e-mt-row");
        if (mtRow) {
          mtRow.style.display = engNow.tnMod ? "" : "none";
          root.querySelector("#sr2e-mt-val").textContent = `+${engNow.tnMod}`;
        }
        if (recoilRow)    recoilRow.style.display  = recoil > 0 ? "" : "none";
        if (recoilVal)    recoilVal.textContent    = `+${recoil}`;
        if (gyroRow)      gyroRow.style.display    = gyroCut > 0 ? "" : "none";
        if (gyroVal)      gyroVal.textContent      = `−${gyroCut}`;
        // Barrier blind fire REPLACES the visibility value rather than adding to
        // it (p.98: "+8 Blind Fire ... If the intervening barrier is
        // transparent, the modifier does not apply"). Adding would let an
        // opaque barrier plus a Blind Fire visibility pick reach +16.
        const effVis = Math.max(vMod, barrierBlindFire());
        const sMod = parseInt(root.querySelector("#sr2e-relspeed")?.value) || 0;
        const r2m = r2Sync();
        const r2Ex = r2m === "manual" ? r2ManualNow() : 0;
        const r2Adj = r2m === "manual" ? r2Ex - aMod - sMod : 0;
        const r2RowEl = root.querySelector("#sr2e-r2-row");
        if (r2RowEl) {
          r2RowEl.style.display = r2m === "core" ? "none" : "";
          root.querySelector("#sr2e-r2-label").textContent = r2m === "manual" ? "Rigger 2 manual rows (p.57):"
            : r2m === "sensor" || r2m === "indirect" ? "TN = Signature + EW + p.58 rows, at the roll"
            : r2m === "area" ? "Area-effect: TN by device and range (p.61)" : "Missile: rolled at Phase 0 (p.59)";
          root.querySelector("#sr2e-r2-val").textContent = r2m === "manual" ? fmt(r2Ex) : "";
        }
        // p.57 replaces the core attacker-movement rows and the p.108 speed table: hide them in manual mode.
        for (const id of ["#sr2e-attacker", "#sr2e-relspeed"]) {
          const field = root.querySelector(id)?.closest(".sr2e-attack__field");
          if (field) field.style.display = r2m === "core" ? "" : "none";
        }
        if (attackRow && r2m !== "core") attackRow.style.display = "none";
        finalTN = Math.max(2, BASE_TN + rMod + cMod + effVis + aMod + tMod + mMod + oMod + sMod + r2Adj
                                      + calledShotMod() - aimMod()
                                      + cyberwareMod + accessoryTnMod
                                      + woundPenalty + sustainPenalty + coordTN
                                      + recoil - gyroCut + defaultingPenalty
                                      + engNow.tnMod);
      } else {
        // Opposed melee (SR2E p.100-101): base TN 4 + Melee Modifiers Table
        const rchMod = parseInt(reachInput?.value) || 0;
        const allies = Math.min(4, Math.max(0, parseInt(alliesInput?.value) || 0));
        const foes   = Math.min(4, Math.max(0, parseInt(foesInput?.value) || 0));
        const frMod  = foes - allies;
        const posMod = (supPosCheck?.checked ? -1 : 0) + (proneCheck?.checked ? -2 : 0);
        const muMod  = 2 * Math.max(0, parseInt(multiInput?.value) || 0);
        const mvMod  = parseInt(meleeVisSelect?.value) || 0;   // already halved (p.102)
        if (meleeVisRow) meleeVisRow.style.display = mvMod !== 0 ? "" : "none";
        if (meleeVisVal) meleeVisVal.textContent   = fmt(mvMod);
        if (reachModSpan)    reachModSpan.textContent    = fmt(rchMod);
        if (friendsModSpan)  friendsModSpan.textContent  = fmt(frMod);
        if (positionModSpan) positionModSpan.textContent = fmt(posMod);
        if (multiModSpan)    multiModSpan.textContent    = fmt(muMod);
        if (reachRow)    reachRow.style.display    = rchMod !== 0 ? "" : "none";
        if (friendsRow)  friendsRow.style.display  = frMod  !== 0 ? "" : "none";
        if (positionRow) positionRow.style.display = posMod !== 0 ? "" : "none";
        if (multiRow)    multiRow.style.display    = muMod  !== 0 ? "" : "none";
        const leadTN = parseInt(root.querySelector("#sr2e-lead-with")?.selectedOptions?.[0]?.dataset.tn) || 0;
        finalTN = Math.max(2, BASE_TN + rchMod + frMod + posMod + muMod + mvMod + oMod + leadTN
                                      + woundPenalty + sustainPenalty + coordTN + defaultingPenalty);
      }
      const r2Now = isRanged ? r2Sync() : "core";
      if (finalTnSpan) finalTnSpan.textContent = r2Now === "sensor" || r2Now === "indirect" ? "Sig." : r2Now.startsWith("launch") ? "Phase 0" : r2Now === "area" ? "table" : finalTN;
    }

    // Rigger 2 gunnery rows (4b.1): show the active mode's rows; the manual extras are summed with the same function
    // the roll uses (manualExtras), so dialog and card agree.
    const r2Val = (n) => root.querySelector(`[name="${n}"]`);
    const r2Num = (n) => { const v = r2Val(n)?.value; return v === "" || v == null ? undefined : Number(v); };
    function r2Sync() {
      const m = r2Val("r2Mode")?.value ?? "core";
      for (const el of root.querySelectorAll(".r2-manual")) el.style.display = m === "manual" ? "" : "none";
      for (const el of root.querySelectorAll(".r2-sensor")) el.style.display = m === "sensor" || m === "indirect" || m.startsWith("launch") ? "" : "none";
      for (const el of root.querySelectorAll(".r2-indirect")) el.style.display = m === "indirect" || m === "launch:indirect" ? "" : "none";
      return m;
    }
    function r2ManualNow() {
      return manualExtras({ legs: r2Val("r2legs")?.value || "", difficultGround: !!r2Val("r2difficult")?.checked,
        unmounted: !!r2Val("r2unmounted")?.checked, motion: r2Val("r2motion")?.value || "", attackerMS: r2Num("r2ams"),
        targetMS: r2Num("r2tms"), attackerSpeed: r2Num("r2as"), targetSpeed: r2Num("r2ts"), targetSize: r2Val("r2size")?.value || "",
        smartlinkII: r2Num("r2sl2") ?? 0 }).reduce((t, p) => t + p.value, 0);
    }
    for (const el of root.querySelectorAll(".sr2e-attack__r2 select, .sr2e-attack__r2 input")) {
      el.addEventListener("change", () => updateTN()); el.addEventListener("input", () => updateTN());
    }

    // --- aim / called shot / barrier, live (p.82, p.92, p.98) ---------------
    const aimInput      = root.querySelector("#sr2e-aim");
    const aimMultiBox   = root.querySelector("#sr2e-aim-multiphase");
    const calledBox     = root.querySelector("#sr2e-called-shot");
    const barrierSelect = root.querySelector("#sr2e-barrier");
    const barrierModeSel= root.querySelector("#sr2e-barrier-mode");

    const aimMod = () => Math.max(0, Math.min(parseInt(aimInput?.max) || 0,
                                              parseInt(aimInput?.value) || 0));
    const calledShotMod = () => (calledBox && !calledBox.disabled && calledBox.checked) ? CALLED_SHOT_TN : 0;
    const barrierBlindFire = () => {
      if (!barrierSelect?.value) return 0;
      if (barrierModeSel?.value === "break") return 0;   // you can see what you are shooting
      const opt = barrierSelect.selectedOptions?.[0];
      return opt?.dataset?.transparent === "true" ? 0 : 8;
    };

    // A called shot is illegal on full auto (p.92). Couple the controls so the
    // combination cannot be seen on screen; _rollWeaponAttack() refuses it too.
    const syncCalledShot = () => {
      if (!calledBox) return;
      const mode = modeSelect?.value ?? "sa";
      const legal = canCallShot(weapon.system.weaponType, mode, weapon.system.firingModes ?? {});
      calledBox.disabled = !legal;
      if (!legal) calledBox.checked = false;
      calledBox.title = legal ? "+4 TN, damage +1 level."
        : "Not eligible: p.92 allows called shots only for weapons firing SS, SA or BF.";
    };

    // Aiming across phases forbids Dice Pool dice entirely (p.82). Disable them
    // rather than silently discarding what the player typed.
    const poolInputs = () => [...root.querySelectorAll('input[name$="Pool"], #sr2e-pool-dice')];
    const syncAimPools = () => {
      const ban = !!aimMultiBox?.checked && aimMod() > 0;
      for (const el of poolInputs()) {
        el.disabled = ban;
        if (ban) el.value = 0;
        el.title = ban ? "Aiming over multiple Combat Phases forbids Dice Pool dice (SR2E p.82)." : (el.dataset.baseTitle ?? el.title);
      }
    };

    for (const el of [aimInput, aimMultiBox, calledBox, barrierSelect, barrierModeSel]) {
      el?.addEventListener("change", () => { syncCalledShot(); syncAimPools(); updateTN(); });
      el?.addEventListener("input",  () => { syncAimPools(); updateTN(); });
    }
    modeSelect?.addEventListener("change", () => { syncCalledShot(); updateTN(); });
    root.querySelector("#sr2e-lead-with")?.addEventListener("change", updateTN);
    // Moving Target Table (p.108): picking where you fire from re-picks the band; both re-total the TN.
    root.querySelector("#sr2e-ride")?.addEventListener("change", (ev) => {
      const rel = root.querySelector("#sr2e-relspeed");
      if (rel) rel.value = String(speedAuto(ev.target.value));
      updateTN();
    });
    root.querySelector("#sr2e-relspeed")?.addEventListener("change", updateTN);
    syncCalledShot(); syncAimPools();

    // Reset Recoil button — clears rounds already fired and persists to the actor
    const resetRecoilBtn = root.querySelector("#sr2e-reset-recoil-btn");
    if (resetRecoilBtn) {
      resetRecoilBtn.addEventListener("click", async () => {
        liveShotsFired = 0;
        // Zero AND a new phase identity, so the targets engaged reset too.
        await actor.update(recoilResetUpdate(actor));
        updateTN();
      });
    }

    const allInputs = [rangeSelect, coverSelect, meleeCheck, modeSelect, roundsInput,
                       attackerSelect, targetSelect, otherInput, reachInput,
                       alliesInput, foesInput, supPosCheck, proneCheck, multiInput, meleeVisSelect,
                       deployedCheck, root.querySelector("#sr2e-visibility")].filter(Boolean);
    for (const el of allInputs) {
      el.addEventListener(el.type === "checkbox" ? "change" : "input", updateTN);
    }
    updateTN(); // set initial state

    // Pool-dice validation (shared helper — same behaviour as other roll dialogs)
    attachPoolValidation(root);
  });

  // ── Build dialog HTML ─────────────────────────────────────────────────────
  // Ranged: range bracket + firing mode + cover + in-melee penalty + recoil info
  // Melee:  target Quickness (= base TN) + reach modifier; no range/firing/cover/recoil
  // Concentration/Specialization selector (SR2E p.70) — only when choices exist
  const skillSelectHTML = presets.skillChoices?.length > 1 ? `
    <div class="sr2e-attack__field">
      <label title="Roll the general skill, or a Concentration/Specialization rating (SR2E p.70)">Skill used:</label>
      <select name="skillVariant">
        ${presets.skillChoices.map(c =>
          `<option value="${c.key}" ${c.selected ? "selected" : ""}>${foundry.utils.escapeHTML(c.label)}</option>`
        ).join("")}
      </select>
    </div>` : "";

  const topInputsHTML = isRanged ? `
    ${skillSelectHTML}
    <div class="sr2e-attack__grid">
      <div class="sr2e-attack__field">
        <label>Range:</label>
        <select id="sr2e-attack-range" name="range">
          ${["short", "medium", "long", "extreme"].map(k =>
            `<option value="${k}" ${presets.range === k ? "selected" : ""}>${RANGE_LABELS[k]}</option>`
          ).join("")}
        </select>
      </div>
      ${weapon.system.blastType ? `<div class="sr2e-attack__field">
        <label title="SR2E p.96: choose the intended target — a token, or any point on the map (click after Attack). A point's range is measured from your token.">Aim at:</label>
        <select id="sr2e-aim-at" name="aimAt">
          <option value="token" ${presets.targetName ? "selected" : ""}>${presets.targetName ? foundry.utils.escapeHTML(presets.targetName) : "the targeted token"}</option>
          ${canvas?.ready ? `<option value="point" ${presets.targetName ? "" : "selected"}>a point on the map</option>` : ""}
        </select>
      </div>` : ""}
      ${hasRecoil ? `<div class="sr2e-attack__field">
        <label>Firing Mode:</label>
        <select id="sr2e-firing-mode" name="firingMode">${
          Object.entries(FIRING_MODE_DATA)
            .filter(([key]) => weapon.system.firingModes?.[key])
            .map(([key, d]) => `<option value="${key}">${d.label}</option>`)
            .join("") || `<option value="sa">${FIRING_MODE_DATA.sa.label}</option>`
        }</select>
      </div>` : ""}
      <div class="sr2e-attack__field">
        <label title="Ranged Combat Modifiers Table (SR2E p.89): the book has ONE cover level — Partial Cover +4 (brush, foliage, crates, windows, doorways…). Smoke and darkness are Visibility, not cover.">Cover:</label>
        <select id="sr2e-cover" name="cover">
          <option value="0">None</option>
          <option value="4">Partial cover (+4)</option>
        </select>
      </div>
      <div class="sr2e-attack__field">
        <label title="Visibility Table (SR2E p.89), NORMAL vision values. Low-light/thermographic vision reduces these — Full Darkness: LL +8, Thermo +4(cyber)/+2; Minimal: LL +4/+2, Thermo +4/+2; Partial: LL +1/0, Thermo +2/+1; Glare: LL/Thermo +4/+2; Mist: LL +2/0, Thermo 0; Light smoke: LL +4/+2, Thermo 0; Heavy smoke: LL +6/+4, Thermo +1/0; blind fire +8. Adjust for the shooter's vision.">Visibility:</label>
        <select id="sr2e-visibility" name="visibility">
          ${[[0, "Clear"], [2, "Partial Light / Glare / Mist (+2)"],
             [4, "Light Smoke/Fog/Rain (+4)"], [6, "Minimal Light / Heavy Smoke (+6)"],
             [8, "Full Darkness / Blind Fire (+8)"]].map(([v, l]) =>
            `<option value="${v}" ${presets.visMod === v ? "selected" : ""}>${l}${presets.visMod === v && v ? " — auto" : ""}</option>`
          ).join("")}
        </select>
      </div>
      ${(weapon.system.choke ?? 0) >= 2 && canvas?.ready ? `<div class="sr2e-attack__field">
        <label title="Fire shot rounds in a spreading cone (SR2E p.95): a wider spread lowers your TN but reduces Power, and hits everyone in the cone.">Shot (spread):</label>
        <input type="checkbox" id="sr2e-shot-spread" name="shotSpread">
        <span class="sr2e-attack__hint">choke ${weapon.system.choke}</span>
      </div>` : ""}
      <div class="sr2e-attack__field" id="sr2e-fa-rounds-row" style="display:none;">
        <label>FA Rounds (3–10):</label>
        <input type="number" id="sr2e-fa-rounds" name="rounds" value="3" min="3" max="10"

               title="Rounds in the full-auto burst: +1 Power and +1 recoil per round, +1 Damage Level per 3 rounds (SR2E p.93)">
      </div>
      ${tracksTargets ? `<div class="sr2e-attack__field">
        <label>Targets already engaged this phase (+2 ea):${engTok ? ` <span class="sr2e-attack__hint">auto</span>` : ""}</label>
        <input type="number" id="sr2e-prior-targets" name="priorTargets" value="${engInit.priorTargets}" min="0"
               title="SR2E p.92–93: a second target in the same Combat Phase is +2; full auto is +2 for each new target. Counted from the targets you have attacked this phase${engTok ? "" : " — no target token is set, so enter it by hand"}. Override freely.">
      </div>
      <div class="sr2e-attack__field" id="sr2e-walk-row" style="display:none;">
        <label>Walked fire (m):</label>
        <input type="number" id="sr2e-walk" name="walkM" value="${engDistance == null ? "" : Math.round(engDistance)}" min="0"
               title="Full auto walked from the last target to this one wastes 1 round per metre (SR2E p.93); smartguns waste none. Measured from where the last target stood${engDistance == null ? " — it can't be measured here, so enter it" : ""}.">
      </div>` : ""}
      <div class="sr2e-attack__field">
        <label>Foes engaging you (+${ENGAGED_TN_PER_FOE} ea):${presets.inMelee
          ? ` <span class="sr2e-attack__hint">auto · ${ENGAGEMENT_RANGE_M} m</span>` : ""}</label>
        <input type="number" id="sr2e-in-melee" name="inMelee" value="${presets.inMelee ?? 0}" min="0"
               title="Firing a ranged weapon while engaged in melee: +2 TN per opponent present (SR2E p.90).
Pre-filled from hostile tokens within ${ENGAGEMENT_RANGE_M} m of you (p.90 counts an opponent 'within two meters'). Hidden and defeated tokens are skipped. Override freely — the canvas cannot know who is actually swinging at you.">
      </div>
      ${accBase.needsDeployment.length ? `<div class="sr2e-attack__field">
        <label>${foundry.utils.escapeHTML(accBase.needsDeployment.join("/"))} deployed:</label>
        <input type="checkbox" id="sr2e-deployed" name="deployed"
               title="Recoil compensation from a bipod/tripod only counts when the mount is set up — fired from a braced sitting or lying position (SR2E p.240–241)">
      </div>` : ""}

    </div>` : `
    ${skillSelectHTML}
    <div class="sr2e-attack__grid">
      ${killingHands ? `<div class="sr2e-attack__field">
        <label title="Declare the strike as PHYSICAL damage at your Killing Hands level instead of (Str)M Stun (SR2E p.125-126)">Killing Hands (${killingHands} Physical):</label>
        <input type="checkbox" id="sr2e-killing-hands" name="killingHands" checked>
      </div>` : ""}
      ${offerBoneLacingPhysical ? `<div class="sr2e-attack__field">
        <label title="Bone lacing lets you strike for PHYSICAL damage, but the Power Level is halved, round up (Shadowtech p.42). Leave unchecked for normal (Str+${laceBonus})M Stun.">Physical (½ Power):</label>
        <input type="checkbox" id="sr2e-bonelacing-physical" name="boneLacingPhysical">
      </div>` : ""}
      ${leadWith.length ? `<div class="sr2e-attack__field">
        <label title="Melee uses the average Strength of your four limbs, or lead with a stronger limb at +(its Strength − the average) to the TN (Cybertechnology p.50)">Strength:</label>
        <select id="sr2e-lead-with" name="leadWith">
          <option value="" data-tn="0">average (${actor.system.limbs.avgStrength})</option>
          ${leadWith.map(l => `<option value="${l.key}" data-tn="${l.tn}">lead with ${foundry.utils.escapeHTML(l.name ?? l.key)} (Str ${l.strength}, TN +${l.tn})</option>`).join("")}
        </select>
      </div>` : ""}
      <div class="sr2e-attack__field">
        <label title="Visibility Table (p.89) at HALF value, rounded down, except Full Darkness (SR2E p.102)">Visibility:</label>
        <select id="sr2e-melee-vis" name="meleeVis">
          ${MELEE_VISIBILITY.map(([v, l]) => {
            const auto = meleeVisibilityMod(presets.visMod ?? 0);
            return `<option value="${v}" ${auto === v ? "selected" : ""}>${l}${auto === v && v ? " — auto" : ""}</option>`;
          }).join("")}
        </select>
      </div>
      <div class="sr2e-attack__field">
        <label>Reach Mod:</label>
        <input type="number" id="sr2e-reach-mod" name="reachMod"
               value="0"
               title="Your weapon longer: −1 per point of reach advantage. Shorter: +1 per point. (SR2E p.101)${formReach ? ` Your reach: ${(weapon.system.reach ?? 0) + formReach} (+${formReach} animal form, Companion p.36).` : ""}">
      </div>
      <div class="sr2e-attack__field">
        <label>Other Mod:</label>
        <input type="number" id="sr2e-other-mod" name="otherMod" value="0"

               title="Situational modifiers the sheet does not model — environment, cover you are judging by eye, GM calls. Aim and called shots have their own controls now; do NOT enter them here or they count twice.">
      </div>
      ${centerRow}
      <div class="sr2e-attack__field">
        <label>Your allies in melee:</label>
        <input type="number" id="sr2e-allies" name="allies" value="0" min="0" max="4"

               title="Friends actively in this brawl: −1 TN each (max −4). (SR2E p.101)">
      </div>
      <div class="sr2e-attack__field">
        <label>Foe's allies in melee:</label>
        <input type="number" id="sr2e-foes" name="foes" value="0" min="0" max="4"

               title="Opponent's friends in the brawl: +1 TN each (max +4). (SR2E p.101)">
      </div>
      <div class="sr2e-attack__field">
        <label>Superior position (−1):</label>
        <input type="checkbox" id="sr2e-sup-pos" name="supPos"
               title="Higher or steadier ground than your opponent (SR2E p.101)">
      </div>
      <div class="sr2e-attack__field">
        <label>Opponent prone (−2):</label>
        <input type="checkbox" id="sr2e-prone" name="prone"
               title="Opponent is lying on the ground (SR2E p.101)">
      </div>
      <div class="sr2e-attack__field">
        <label>Additional targets (+2 ea):</label>
        <input type="number" id="sr2e-multi" name="multiTargets" value="0" min="0"

               title="Attacking multiple targets this action: +2 TN per extra target (SR2E p.101)">
      </div>
    </div>`;

  const commonInputsHTML = `
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px 12px;margin-top:4px;">
      <div class="sr2e-attack__field">
        <label title="Attacker movement (SR2E p.90). A gyro mount reduces these.">Attacker:</label>
        <select id="sr2e-attacker" name="attacker">
          <option value="0">Stationary</option>
          <option value="1">Walking (+1)</option>
          <option value="2">Walking, difficult ground (+2)</option>
          <option value="4">Running (+4)</option>
          <option value="6">Running, difficult ground (+6)</option>
        </select>
      </div>
      <div class="sr2e-attack__field">
        <label title="Target movement (SR2E p.90): an unmoving target is −1.">Target:</label>
        <select id="sr2e-target" name="target">
          <option value="-1">Stationary (−1)</option>
          <option value="0" selected>Walking</option>
          <option value="2">Running (+2)</option>
        </select>
      </div>
      ${isRanged && speedRow ? speedRow : ""}
      ${r2Row}
      <div class="sr2e-attack__field">
        <label>Other Mod:</label>
        <input type="number" id="sr2e-other-mod" name="otherMod" value="0"

               title="Situational modifiers the sheet does not model — environment, cover you are judging by eye, GM calls. Aim and called shots have their own controls now; do NOT enter them here or they count twice.">
      </div>
      ${centerRow}
    </div>`;

  // TN breakdown rows — differ for ranged vs melee
  const baseTnRow = isRanged
    ? `<tr><td style="color:#aaa1c0;padding:1px 0;">Base TN (Short range):</td><td style="text-align:right;padding:1px 0;">${BASE_TN}</td></tr>`
    : `<tr><td style="color:#aaa1c0;padding:1px 0;">Base TN (opposed melee):</td><td style="text-align:right;padding:1px 0;">${BASE_TN}</td></tr>`;

  const rangedOnlyRows = isRanged ? `
    <tr>
      <td id="sr2e-range-label" style="color:#aaa1c0;padding:1px 0;">Range (Short):</td>
      <td id="sr2e-range-mod" style="text-align:right;padding:1px 0;">+0</td>
    </tr>
    <tr id="sr2e-cover-row" style="display:none;">
      <td style="color:#aaa1c0;padding:1px 0;">Cover:</td>
      <td id="sr2e-cover-mod" style="text-align:right;padding:1px 0;">+0</td>
    </tr>
    <tr id="sr2e-melee-row" style="display:none;">
      <td style="color:#c84;padding:1px 0;">Firing in Melee:</td>
      <td id="sr2e-melee-mod" style="text-align:right;padding:1px 0;">+3</td>
    </tr>` : `
    <tr id="sr2e-reach-row" style="display:none;">
      <td style="color:#aaa1c0;padding:1px 0;">Reach:</td>
      <td id="sr2e-reach-mod-val" style="text-align:right;padding:1px 0;">+0</td>
    </tr>
    <tr id="sr2e-friends-row" style="display:none;">
      <td style="color:#aaa1c0;padding:1px 0;">Friends in melee:</td>
      <td id="sr2e-friends-mod-val" style="text-align:right;padding:1px 0;">+0</td>
    </tr>
    <tr id="sr2e-position-row" style="display:none;">
      <td style="color:#aaa1c0;padding:1px 0;">Position:</td>
      <td id="sr2e-position-mod-val" style="text-align:right;padding:1px 0;">+0</td>
    </tr>
    <tr id="sr2e-melee-vis-row" style="display:none;">
      <td style="color:#aaa1c0;padding:1px 0;" title="SR2E p.102: half value, except Full Darkness">Visibility (melee):</td>
      <td id="sr2e-melee-vis-val" style="text-align:right;padding:1px 0;">+0</td>
    </tr>
    <tr id="sr2e-multi-row" style="display:none;">
      <td style="color:#aaa1c0;padding:1px 0;">Multiple targets:</td>
      <td id="sr2e-multi-mod-val" style="text-align:right;padding:1px 0;">+0</td>
    </tr>`;

  const autoRows = `
    <tr id="sr2e-r2-row" style="display:none;">
      <td style="color:#9cf;padding:1px 0;" id="sr2e-r2-label">Rigger 2 gunnery (p.57):</td>
      <td id="sr2e-r2-val" style="text-align:right;padding:1px 0;">+0</td>
    </tr>
    <tr id="sr2e-attacker-row" style="display:none;">
      <td style="color:#aaa1c0;padding:1px 0;">Attacker moving:</td>
      <td id="sr2e-attacker-mod" style="text-align:right;padding:1px 0;">+0</td>
    </tr>
    <tr id="sr2e-target-row" style="display:none;">
      <td style="color:#aaa1c0;padding:1px 0;">Target movement:</td>
      <td id="sr2e-target-mod" style="text-align:right;padding:1px 0;">+0</td>
    </tr>
    <tr id="sr2e-other-row" style="display:none;">
      <td style="color:#aaa1c0;padding:1px 0;">Other:</td>
      <td id="sr2e-other-mod-val" style="text-align:right;padding:1px 0;">+0</td>
    </tr>
    ${cywareStyle !== "display:none;" ? `
    <tr style="${cywareStyle}">
      <td style="color:#6c9;padding:1px 0;">${cywareLabel}</td>
      <td style="text-align:right;padding:1px 0;">${cywareModStr}</td>
    </tr>` : ""}
    ${laserMod !== 0 ? `
    <tr>
      <td style="color:#6c9;padding:1px 0;" title="−1 out to 50 m; does not combine with a smartlink (SR2E p.90)">Laser sight:</td>
      <td style="text-align:right;padding:1px 0;">${laserMod}</td>
    </tr>` : ""}
    ${accBase.tnMod !== 0 ? `
    <tr>
      <td style="color:#6c9;padding:1px 0;">Accessories:</td>
      <td style="text-align:right;padding:1px 0;">${accBase.tnMod > 0 ? "+" : ""}${accBase.tnMod}</td>
    </tr>` : ""}
    ${isRanged && accBase.gyroRating > 0 ? `
    <tr id="sr2e-gyro-row" style="display:none;">
      <td style="color:#6c9;padding:1px 0;" title="Gyro mount: reduces recoil and attacker movement modifiers by up to its rating (SR2E p.90)">Gyro mount (${accBase.gyroRating}):</td>
      <td id="sr2e-gyro-val" style="text-align:right;padding:1px 0;">−0</td>
    </tr>` : ""}
    ${woundStyle !== "display:none;" ? `
    <tr style="${woundStyle}">
      <td style="color:#c84;padding:1px 0;">Wound Penalty:</td>
      <td style="text-align:right;padding:1px 0;">+${woundPenalty}</td>
    </tr>` : ""}
    ${coordTN > 0 ? `
    <tr>
      <td style="color:#c84;padding:1px 0;" title="Mismatched limb Quickness (Cybertechnology p.51)">${game.i18n.localize("SR2E.Limb.Coordination")}:</td>
      <td style="text-align:right;padding:1px 0;">+${coordTN}</td>
    </tr>` : ""}
    ${sustainPenalty > 0 ? `
    <tr>
      <td style="color:#c84;padding:1px 0;">Sustaining spells:</td>
      <td style="text-align:right;padding:1px 0;">+${sustainPenalty}</td>
    </tr>` : ""}
    ${defaultingPenalty > 0 ? `
    <tr>
      <td style="color:#c84;padding:1px 0;" title="Untrained — defaulting via the Skill Web (SR2E p.69)">Defaulting (untrained):</td>
      <td style="text-align:right;padding:1px 0;">+${defaultingPenalty}</td>
    </tr>` : ""}
    ${isRanged && hasRecoil ? `
    <tr id="sr2e-recoil-row" style="${recoilStyle}">
      <td style="color:#ca4;padding:1px 0;">
        ${recoilLabel}
        <button type="button" id="sr2e-reset-recoil-btn"
                style="font-size:9px;padding:1px 5px;margin-left:6px;
                       background:rgba(200,160,50,0.15);border:1px solid #ca4;
                       border-radius:3px;cursor:pointer;color:#ca4;line-height:1.4;"
                title="Clear rounds already fired (start of new combat phase)">
          Reset
        </button>
      </td>
      <td id="sr2e-recoil-val" style="text-align:right;padding:1px 0;">+${recoilPenalty}</td>
    </tr>` : ""}
    ${tracksTargets ? `
    <tr id="sr2e-mt-row" style="display:none;">
      <td style="color:#aaa1c0;padding:1px 0;" title="SR2E p.92–93">Multiple targets:</td>
      <td id="sr2e-mt-val" style="text-align:right;padding:1px 0;">+0</td>
    </tr>` : ""}`;

  // Auto-detected target banner (from canvas targeting)
  const targetBanner = presets.targetName ? `
    <div style="margin:0 0 6px;padding:4px 8px;background:rgba(80,140,200,0.12);
                border:1px solid rgba(80,140,200,0.4);border-radius:4px;font-size:11px;">
      🎯 Target: <strong>${foundry.utils.escapeHTML(presets.targetName)}</strong>${
        presets.distance != null ? ` — ${presets.distance} m` : ""}${
        presets.outOfRange ? ` <span style="color:#e44;font-weight:bold;">beyond Extreme range!</span>` : ""}
    </div>` : "";

  let rollResult = null;
  // Per-dialog tab ids. The labels drive their radios through for=/id=, and
  // getElementById returns the FIRST match in the document — so with fixed ids
  // a second open attack dialog would switch the first dialog's tabs.
  const tabName = `sr2e-atk-${foundry.utils.randomID(8)}`;
  const action = await foundry.applications.api.DialogV2.wait({
    // Resizable, and narrow enough to sit beside a battle map on a laptop. The
    // form scrolls internally, so the TN readout and buttons stay reachable at
    // any height the user drags it to.
    window: { title: game.i18n.format("SR2E.Dialog.AttackTitle", { name: weapon.name }), resizable: true },
    position: { width: 520 },
    rejectClose: false,
    // Tabs, CSS-only (radio + :checked siblings) so there is no JS to keep in
    // sync and no dependency on render order. Every field stays in the DOM on
    // every tab — hidden inputs still carry values and are still queryable — so
    // the submit callback and the live TN hook are untouched by the split.
    //
    // The readout sits OUTSIDE the panels: the target number is the thing you
    // are tuning, so it must not disappear when you change tab.
    // NOT a <form>. DialogV2#_renderHTML wraps `content` in its own
    // <form class="dialog-form">, and the HTML parser silently DROPS a nested
    // <form> start tag — so a <form class="sr2e-attack"> never reaches the DOM.
    // Everything hung on that class went with it: the --atk-* spacing scale
    // (every padding/gap collapsed to 0) and the flex chain that makes the
    // panels scroll. Inputs still submit either way: they belong to the outer
    // form, which is what `button.form.elements` reads below.
    content: `<div class="sr2e-attack">
      ${targetBanner}
      <div class="sr2e-attack__tabs">
        <input type="radio" name="${tabName}" id="${tabName}-shot" class="sr2e-attack__tab-input" checked>
        <input type="radio" name="${tabName}" id="${tabName}-tactics" class="sr2e-attack__tab-input">
        <input type="radio" name="${tabName}" id="${tabName}-dice" class="sr2e-attack__tab-input">
        <nav class="sr2e-attack__tablist">
          <label for="${tabName}-shot"    class="sr2e-attack__tab"><i class="fas fa-crosshairs"></i>Attack</label>
          <label for="${tabName}-tactics" class="sr2e-attack__tab"><i class="fas fa-chess-knight"></i>Tactics</label>
          <label for="${tabName}-dice"    class="sr2e-attack__tab"><i class="fas fa-dice"></i>Dice</label>
        </nav>
        <div class="sr2e-attack__panels">
          <section class="sr2e-attack__panel">${topInputsHTML}</section>
          <section class="sr2e-attack__panel">
            ${isRanged ? tacticsHTML : ""}
            ${isRanged ? commonInputsHTML : ""}
          </section>
          <section class="sr2e-attack__panel">
            ${poolHTML}
            ${karmaDiceSection(actor, baseDice)}
            ${miscDiceHTML()}
          </section>
        </div>
      </div>
      <div class="sr2e-attack__readout">
        <div class="sr2e-attack__tn">
          <span class="sr2e-attack__tn-label">Target</span>
          <span id="sr2e-final-tn" class="sr2e-attack__tn-value">${initFinalTN}</span>
        </div>
        <table class="sr2e-attack__breakdown-table">
          ${baseTnRow}
          ${rangedOnlyRows}
          ${autoRows}
        </table>
      </div>
    </div>`,
    buttons: [
      {
        action: "roll",
        label: "SR2E.Dialog.Attack",
        default: true,
        callback: (event, button) => {
          const f = button.form.elements;
          const poolDice = {};
          for (const p of availablePools) {
            const raw = parseInt(f[`pool_${p.key}`]?.value) || 0;
            const clamped = Math.max(0, Math.min(raw, p.cap));
            if (clamped > 0) poolDice[p.key] = clamped;
          }
          rollResult = {
            // Concentration/Specialization pick (SR2E p.70); "" = general
            skillVariant:    f.skillVariant?.value ?? "",
            // Effective bracket after any imaging-scope shift (SR2E p.88)
            range:           shiftRangeBracket(f.range?.value ?? "short", accBase.rangeShift),
            // Only a range the user chose counts when an aim can't be measured;
            // a token-derived preset never stands in for a point throw.
            rangeExplicit:   !!f.range?.dataset.edited || !presets.range,
            aimAt:           f.aimAt?.value ?? null,
            firingMode:      f.firingMode?.value    ?? "sa",
            rounds:          Math.min(10, Math.max(3, parseInt(f.rounds?.value) || 3)),
            // Sent only when edited; otherwise item.roll recomputes from live
            // state. A walking distance carries the transition it was typed for.
            ...(f.priorTargets?.dataset.edited ? { priorTargets: Math.max(0, parseInt(f.priorTargets.value) || 0) } : {}),
            ...(f.walkM?.dataset.edited && f.walkM.value !== "" ? {
              walkOverride: Math.max(0, parseInt(f.walkM.value) || 0),
              walkContext: { key: phaseK, weaponUuid: weapon.uuid, from: engLast?.tokenUuid ?? null,
                             to: engTok?.document.uuid ?? null } } : {}),
            coverMod:        parseInt(f.cover?.value)           || 0,
            visMod:          parseInt(f.visibility?.value)      || 0,
            attackerMod:     parseInt(f.attacker?.value)        || 0,
            targetMod:       parseInt(f.target?.value)          || 0,
            speedMod:        parseInt(f.relSpeed?.value)        || 0,   // Moving Target Table (p.108)
            // Firing while engaged in melee: +2 per opponent (SR2E p.90)
            meleeMod:        ENGAGED_TN_PER_FOE * Math.max(0, parseInt(f.inMelee?.value) || 0),
            deployed:        !!f.deployed?.checked,
            distance:        presets.distance ?? null,
            otherMod:        parseInt(f.otherMod?.value)        || 0,
            reachMod:        parseInt(f.reachMod?.value)        || 0,
            // --- aim / called shot / barrier (p.82, p.92, p.98) ---
            // Clamped here and revalidated server-side; the spinner is
            // player-asserted and the dialog is bypassable.
            aimActions:      Math.max(0, Math.min(maxAim, parseInt(f.aimActions?.value) || 0)),
            aimMultiPhase:   !!f.aimMultiPhase?.checked,
            calledShot:      !!f.calledShot?.checked,
            center:          !!f.center?.checked,
            barrierRating:   parseInt(f.barrierRating?.value) || 0,
            barrierMode:     f.barrierMode?.value === "break" ? "break" : "through",
            barrierDoor:     ["regular", "security"].includes(f.barrierDoor?.value) ? f.barrierDoor.value : "none",
            barrierTransparent: (() => {
              const sel = f.barrierRating;
              const opt = sel?.selectedOptions?.[0];
              return opt?.dataset?.transparent === "true";
            })(),
            friendsMod:      Math.min(4, Math.max(0, parseInt(f.foes?.value) || 0))
                           - Math.min(4, Math.max(0, parseInt(f.allies?.value) || 0)),
            positionMod:     (f.supPos?.checked ? -1 : 0) + (f.prone?.checked ? -2 : 0),
            multiMod:        2 * Math.max(0, parseInt(f.multiTargets?.value) || 0),
            // The select's values ARE the melee modifiers (halved, p.102).
            meleeVisMod:     MELEE_VISIBILITY.some(([v]) => v === parseInt(f.meleeVis?.value)) ? parseInt(f.meleeVis.value) : 0,
            killingHands:    f.killingHands?.checked ? killingHands : "",
            boneLacingPhysical: !!f.boneLacingPhysical?.checked,
            // Validated against the actor's live leadWith in item.roll.
            leadWith:        f.leadWith?.value ?? "",
            // Rigger 2 gunnery (4b.1): re-validated in _rollWeaponAttack.
            ...(f.r2Mode ? { gunneryMode: f.r2Mode.value.startsWith("launch") ? "launch" : f.r2Mode.value,
              launchMode: f.r2Mode.value.split(":")[1] ?? "", mount: f.mount?.value ?? "",
              ...(f.r2guidance?.value ? { guidanceRef: { spotterUuid: f.r2guidance.value.split("|")[0], id: f.r2guidance.value.split("|")[1] } } : {}),
              firingVehicleUuid: f.ride?.value || presets.firingVehicleUuid || null,
              r2: { legs: f.r2legs?.value || "", difficultGround: !!f.r2difficult?.checked, unmounted: !!f.r2unmounted?.checked,
                motion: f.r2motion?.value || "", targetSize: f.r2size?.value || "",
                ...Object.fromEntries([["attackerMS", "r2ams"], ["targetMS", "r2tms"], ["attackerSpeed", "r2as"], ["targetSpeed", "r2ts"],
                  ["smartlinkII", "r2sl2"], ["signature", "r2sig"]].filter(([, n]) => f[n]?.value !== "" && f[n]?.value != null).map(([k, n]) => [k, Number(f[n].value)])),
                los: f.r2los?.value ?? "interrupted", urban: !!f.r2urban?.checked } } : {}),
            shotSpread:      !!f.shotSpread?.checked,
            choke:           weapon.system.choke ?? 0,
            poolDice,
            karmaDice:       readKarmaDice(button.form, actor, baseDice),
            ...readMiscDice(button.form)
          };
        }
      },
      { action: "cancel", label: "SR2E.Dialog.Cancel" }
    ]
  });

  if (hookId !== null) Hooks.off("renderDialogV2", hookId);
  return (action === "roll" && rollResult) ? rollResult : null;
}

/**
 * Roll a weapon attack.
 * Opens the weapon attack dialog (range selector + TN breakdown + pool dice).
 * @this {ApplicationV2}
 */
async function onRollWeapon(event, target) {
  event.preventDefault();
  const itemId = target.closest("[data-item-id]")?.dataset.itemId;
  const item = this.document.items.get(itemId);
  if (!item) return;
  return rollWeaponInteractive(this.document, item);
}

/**
 * The full interactive weapon-attack flow: resolve the skill (with Skill Web
 * defaulting), offer concentration/specialization + attack options in a dialog,
 * then roll. Shared by the sheet's weapon button (onRollWeapon) AND the hotbar
 * item macro (see _createItemMacro), so a weapon dragged to the hotbar pops the
 * SAME attack dialog instead of firing with defaults.
 * @param {Actor} actor
 * @param {Item}  item   a weapon (or weapon-cyberware) item
 */
export async function rollWeaponInteractive(actor, item, extra = {}) {   // extra: e.g. a vehicle arm (5c)
  if (!actor || !item) return;
  if (!weaponUsable(actor.type, actor.system, item.system)) return ui.notifications.warn(`${actor.name} can't use ${item.name} in this form.`);

  // SR2E weapon-type → default skill (mirrors the lookup in _rollWeaponAttack)
  const WEAPON_TYPE_DEFAULT_SKILLS = {
    firearm:    "firearms",
    melee:      "armed_combat",
    throwing:   "throwing_weapons",
    heavy:      "gunnery",
    projectile: "projectile_weapons",
    grenade:    "throwing_weapons"
  };
  const normalize = s =>
    s.toLowerCase()
     .replace(/[\s/()]+/g, "_")
     .replace(/_+/g, "_")
     .replace(/^_|_$/g, "");

  // Build priority list: explicit skill field first, then weapon-type default
  const typeFallback  = WEAPON_TYPE_DEFAULT_SKILLS[item.system?.weaponType] ?? "";
  const skillKeys     = [
    normalize(item.system?.skill ?? ""),
    normalize(typeFallback)
  ].filter(k => k !== "");

  let skillCap = Infinity;
  let baseDice = 1;
  let defaultingPenalty = 0;
  // In priority order, like SR2EItem#roll: first-matching-item picked Armed
  // Combat for an Unarmed Strike and capped the Combat Pool at its rating.
  const linkedSkill = skillKeys
    .map(k => actor.items.find(i => i.type === "skill" && normalize(i.name) === k))
    .find(Boolean);

  // Concentration/Specialization choices (SR2E p.70): offer them in the
  // dialog; a specialization whose name matches the weapon is preselected.
  const skillChoices = [];
  if (linkedSkill && (linkedSkill.system.rating ?? 0) > 0) {
    skillChoices.push({ key: "", label: `${linkedSkill.name} ${linkedSkill.system.rating}`,
                        rating: linkedSkill.system.rating, selected: true });
    // A slotted skillsoft replaces the skill outright; its sub-ratings do not
    // apply, so the dialog must not OFFER them either. `effectiveSkillRating`
    // is the one selector that knows this — read every rating through it.
    for (const v of ["concentration", "specialization"]) {
      const sub = linkedSkill.system[v];
      if (!sub?.name || !(sub.rating > 0) || linkedSkill.system._subRatingsSuppressed) continue;
      const eff = effectiveSkillRating(linkedSkill.system, v);
      if (eff > 0) {
        const selected = v === "specialization" &&
          normalize(item.name).includes(normalize(sub.name));
        if (selected) skillChoices[0].selected = false;
        skillChoices.push({ key: v, label: `${sub.name} ${eff}`, rating: eff, selected });
      }
    }
  }

  // Fallback (mirrors _rollWeaponAttack): if no base skill matched, match a
  // concentration/specialization by the weapon's name so the pool cap reflects
  // the rating the roll will actually use.
  if (!skillChoices.length) {
    const wname = normalize(item.name);
    outer: for (const sk of actor.items) {
      if (sk.type !== "skill") continue;
      // Matching by NAME is exactly how a suppressed specialization would
      // otherwise sneak back in behind a slotted chip.
      if (sk.system._subRatingsSuppressed) continue;
      for (const v of ["specialization", "concentration"]) {
        const sub = sk.system[v];
        if (sub?.name && sub.rating > 0 &&
            (wname.includes(normalize(sub.name)) || normalize(sub.name).includes(wname))) {
          skillChoices.push({ key: "", label: `${sub.name} ${sub.rating}`, rating: sub.rating, selected: true });
          break outer;
        }
      }
    }
  }

  const rating = linkedSkill?.system?.rating ?? (skillChoices[0]?.rating ?? 0);
  if (rating > 0) {
    // Cap pools at the highest offered rating; the roll uses the chosen one.
    skillCap = Math.max(...skillChoices.map(c => c.rating));
    baseDice = rating;
  } else {
    // Untrained: default via the Skill Web (mirrors SR2EItem#_rollWeaponAttack)
    const defaultSkillKey = skillKeys.find(k => CONFIG.SR2E.activeSkills[k]) ?? "";
    const web = actor._webDefaultByKey?.(defaultSkillKey);
    if (web) {
      baseDice = web.dice;
      defaultingPenalty = web.penalty;
    } else {
      const attrKey = CONFIG.SR2E.activeSkills[defaultSkillKey]?.attribute ?? "quickness";
      const attrValue = attrKey === "reaction"
        ? (actor.system.reaction?.value ?? 1)
        : (actor.system[attrKey]?.value ?? 1);
      baseDice = Math.max(1, attrValue);
      defaultingPenalty = CONFIG.SR2E.defaultingPenalty;
    }
  }

  // Pre-fill range / target Quickness from canvas targeting (T key)
  const presets = detectAttackTarget(actor, item);
  // Opponents within two metres (p.90). Separate from the target detection
  // above: you are engaged whether or not you have targeted anything. Not done
  // for vehicle mounts — p.90 describes a character engaged in melee, and a
  // vehicle's footprint would need its own distance policy first.
  const engaging = detectEngagingFoes(actor);
  if (engaging != null) presets.inMelee = engaging;
  if (skillChoices.length > 1) presets.skillChoices = skillChoices;
  // Mismatched limb Quickness (Cybertechnology p.51), previewed only: the roll adds it
  // in testTnModifiers, from the same skill key.
  presets.coordinationTN = actor.coordinationTnFor?.({ tnContext: { key: skillKeys[0] ?? "" } }) ?? 0;

  const opts = await promptWeaponAttackOptions(actor, item, skillCap, baseDice,
                                               defaultingPenalty, presets);
  if (!opts) return;
  // No map on this device (the mobile companion): a shot spread's cone is measured
  // on the map, so it's fired from a device with one. Stop before any ammo is spent.
  if (opts.shotSpread && !canvas?.ready) {
    ui.notifications.warn(`${item.name}: fire a shot spread from a device with the map.`);
    return;
  }
  // No map on this device (the mobile companion): a point can't be clicked, and a
  // token aim needs a target. Stop here, before any ammo is spent.
  if (item.system.blastType && !canvas?.ready && (opts.aimAt === "point" || !firstTarget())) {
    ui.notifications.warn(`${item.name}: pick a target first, or aim at a point from a device with the map.`);
    return;
  }
  // Aiming an area weapon at a point (p.96): pick it after the dialog and before
  // the roll, so a cancelled click spends nothing.
  if (item.system.blastType && opts.aimAt === "point") {
    const dmg = evaluateDamageCode(item.system.damageCode, this.document);
    const radius = item.system.blastType === "smoke" ? smokeCloudRadius(item.name) : blastRadius(dmg.power, blastFalloffRate(item.system.blastType));
    const pt = await promptForCanvasPoint(item.name, { radius, note: "before scatter" });
    if (!pt) return;
    opts.blastPoint = { x: pt.x, y: pt.y, sceneId: canvas.scene?.id ?? null };
  }
  // Forward the dialog result WHOLESALE. This used to re-list every field by
  // hand, which silently dropped `deployed` and `distance` — the dialog
  // collected them and the attack never saw them. Any field added to the prompt
  // would have been lost the same way, so new options are spread, not copied.
  return item.roll({ ...opts, ...extra });
}

/**
 * Prompt for spell casting options.
 *
 * Per SR2E p.84: only Magic Pool dice may be used for spellcasting.
 * Per SR2E p.84: the maximum Magic Pool dice added to a Spell Success Test
 *   equals the caster's Magic Attribute.
 * The player pre-allocates Magic Pool dice between the Spell test and the
 *   Drain Resistance test (SR2E p.139 — allocation happens before rolling).
 *
 * Force is chosen here (1 – Magic Rating). Drain TN = ⌊Force÷2⌋ + drain
 * modifier (SR2E p.140). Drain is Physical if Force > Magic Rating; Stun
 * otherwise.
 *
 * @param {Actor} actor       - The casting actor
 * @param {Item}  spell       - The spell item being cast
 * @returns {Promise<{force:number, tn:number, poolDice:object, drainPoolDice:object}|null>}
 */
async function promptSpellOptions(actor, spell) {
  const available  = getPoolAvailable(actor, "magic");
  const magicAttr  = actor.system.magic?.value ?? 0;
  const spellCap   = Math.min(available, magicAttr);     // cap for spell test
  const drainCap   = available;                          // no cap for drain resist
  const tgtTok     = firstTarget();
  const tgtActor   = tgtTok?.actor;

  // Parse drain code directly from the raw string — avoids DataModel prototype
  // chain issues and works even with serialised/plain-object item data.
  const drainCodeStr = spell?.system?.drainCode ?? "(F / 2)M";
  const drain        = parseDrainCode(drainCodeStr);
  const drainMod     = drain.modifier;   // numeric modifier used in live TN calc
  let drainLevel = drain.level;
  let drainFormula = drainCodeStr;
  let drainSubjectNote = "";
  if (drain.levelFromWound) {
    const subject = tgtActor ?? actor;
    const physicalBoxes = subject.system?.conditionMonitor?.physical?.value ?? 0;
    const subjectWound = woundLevel(physicalBoxes);
    drainLevel = healingDrainLevel(physicalBoxes);
    const source = tgtActor ? `target ${subject.name}` : `self ${subject.name}`;
    // Resolve the W before display: the patient drives curative Drain (p.155),
    // while no selected target means the common self-healing case.
    drainFormula = `(F÷2)${drainLevel} — ${source} is ${subjectWound}`;
    drainSubjectNote = `${source} is ${subjectWound}`;
  }

  // Force defaults to the spell's learned Force (set when the spell is added) —
  // the caster doesn't re-enter it every cast, just adjusts if they want to.
  // A restricted-use spell (p.133) is cast at up to its LEARNED Force (which
  // may exceed Magic) and works as if higher; every other spell keeps the
  // Magic Rating bound it always had.
  const restriction = spell?.system?.restriction ?? "";
  const forceMax = restriction ? Math.max(1, spell?.system?.force ?? 1) : Math.max(1, magicAttr);
  const defaultForce = Math.max(1, Math.min(spell?.system?.force ?? 1, forceMax));

  // Spell Success Test target number (SR2E p.130): for a living target it is the
  // target's Willpower (mana spell) or Body (physical spell). Auto-pull it from
  // the currently-targeted token for combat spells; otherwise fall back to 4.
  const isMana   = spell?.system?.type === "mana";
  const isCombat = spell?.system?.category === "combat";
  let suggestedTN = 4;
  let tnNote = "";
  if (isCombat && tgtActor) {
    const attrKey = isMana ? "willpower" : "body";
    suggestedTN = tgtActor.system?.[attrKey]?.value ?? 4;
    tnNote = `<span style="color:#6a8;">Target ${foundry.utils.escapeHTML(tgtTok.name)}: ${isMana ? "Willpower" : "Body"} ${suggestedTN}</span>`
      + (cymMagicTN(tgtActor) ? `<br><span style="color:#a86;">Cybermantic: +${cymMagicTN(tgtActor)} TN, added at the roll (Cybertechnology p.80).</span>` : "");
  } else if (isCombat) {
    tnNote = `<span style="color:#a86;">No target — TN is the victim's ${isMana ? "Willpower (mana)" : "Body (physical)"}.</span>`;
  } else if (spell?.system?.category === "manipulation"
             && manipulationDamage(spell.system.damageCode, defaultForce)) {
    // Damaging manipulation (SR2E p.130): base TN 4, situation modifiers apply.
    tnNote = `Base TN 4 plus situation modifiers — cover, visibility (p.89). The target resists with Body against ½ Impact armour (p.158).`;
  } else if (spell?.system?.healsDamage) {
    // Curative spells derive their TN from the SUBJECT's Essence (SR2E p.155) —
    // Treat 8 − Essence, Heal 10 − Essence — so a chromed patient is harder to
    // mend. Without this the dialog fell back to a flat TN 4, which is not a
    // rule anywhere.
    const subject = tgtActor ?? actor;
    const tnBase  = spell?.system?.healingTnBase ?? 0;
    if (tnBase > 0) {
      const ess = subject.system?.essence?.value ?? 6;
      suggestedTN = healingSpellTN(tnBase, ess);
      const who = tgtActor ? `Target ${tgtTok.name}` : `Self (${subject.name})`;
      tnNote = `<span style="color:#6a8;">${foundry.utils.escapeHTML(who)}: ${tnBase} − Essence ${ess} → TN ${suggestedTN}</span>`;
    }
    // Bioware interferes with magical healing (Shadowtech p.6): +½ the SUBJECT's
    // Body Index. Surfaced here so the caster sees it before committing pool dice.
    // It is applied as a separate extra TN on the cast test, not folded in above.
    const bhMod   = biowareHealingTnMod(subject.system?.bodyIndex?.value ?? 0);
    // APPEND — the Essence-derived TN above and the bioware surcharge are two
    // separate facts about the same cast, and the caster needs to see both.
    const addNote = (html) => { tnNote = tnNote ? `${tnNote}<br>${html}` : html; };
    if (cymMagicTN(subject)) addNote(`<span style="color:#a86;">${foundry.utils.escapeHTML(subject.name)} is cybermantic: +${cymMagicTN(subject)} TN, added at the roll (Cybertechnology p.80).</span>`);
    if (bhMod > 0) {
      addNote(`<span style="color:#a86;">${foundry.utils.escapeHTML(subject.name)} has bioware (Body Index ${subject.system.bodyIndex.value}): +${bhMod} TN to heal.</span>`);
    } else if (!tgtActor) {
      addNote(`<span style="color:#888;">No target — assuming self. Target the subject to apply any bioware healing penalty.</span>`);
    }
  }

  // Initial drain readout at the default Force
  const initDrainTN   = Math.max(2, Math.floor(defaultForce / 2) + drainMod);
  const initDrainType = defaultForce > magicAttr ? "Physical" : "Stun";

  // Totem bonus/penalty dice (SR2E p.119) are APPLIED by the roll
  // (SR2EItem#_rollSpellcast) — the dialog only shows them, and folds them
  // into the dice preview.
  let totemBonus = 0, totemPenalty = 0;
  if (actor.system.magic?.tradition === "shamanic" && actor.system.magic?.totem) {
    const totemData = CONFIG.SR2E.totems[actor.system.magic.totem];
    const cat = spell?.system?.category;
    if (totemData && cat) {
      totemBonus   = totemData.spellBonus?.[cat]   ?? 0;
      totemPenalty = totemData.spellPenalty?.[cat] ?? 0;
    }
  }
  const esc = foundry.utils.escapeHTML;

  // ── Spell focus allocation (SR2E p.137) ───────────────────────────────────
  // One row per eligible focus, with a cast field and a drain field, because the
  // two SHARE one budget. `_rollSpellcast` re-clamps whatever arrives here, so
  // these maxes are a convenience and never the enforcement point.
  // `spell`, not `item`: this function's parameter is the spell. It read
  // `item.id` from 0.90.0 to 0.92.1 — undefined here, so every cast threw. The
  // `&&` short-circuit hid it: the reference only evaluates once a FOCUS is
  // found, so a caster with no foci never reached it and cast normally.
  const eligibleFoci = actor.items.filter(i =>
    i.type === "focus" && focusEligibleFor(i.system, { id: spell.id, category: spell.system.category }));
  const focusSection = eligibleFoci.map(f => {
    const rem = focusRemaining(f.system);
    return `
    <fieldset class="sr2e-attack__group">
      <legend class="sr2e-attack__legend">${esc(f.name)}
        <span class="sr2e-attack__hint">${rem} focus ${rem === 1 ? "die" : "dice"} left this action, shared by both tests</span></legend>
      <div class="sr2e-attack__grid">
        <div class="sr2e-attack__field"><label>Spell test</label>
          <input type="number" name="focus_cast_${f.id}" value="0" min="0" max="${rem}"></div>
        <div class="sr2e-attack__field"><label>Drain</label>
          <input type="number" name="focus_drain_${f.id}" value="0" min="0" max="${rem}"></div>
      </div>
    </fieldset>`;
  }).join("");

  // ── Area-effect spells (SR2E p.130) ───────────────────────────────────────
  // Radius = Magic Rating metres; +1 m per die withheld, −1 m per 2 dice, never
  // more than Force dice. The centre is picked AFTER this dialog (onCastSpell)
  // and before anything is spent.
  const isArea       = !!spell?.system?.isAreaEffect;
  const isAreaCombat = isArea && isCombat;
  const casterToken  = actor.getActiveTokens?.()?.[0] ?? null;

  // ── Combat spells: per-target TN and situation (docs/archive/plans/PLAN-combat-spells.md P1.3) ──
  // A snapshot of the targets NOW; the cast re-reads these documents, never the live set.
  const combatMode = isCombat ? combatSpellMode(spell) : null;
  const combatRows = (isCombat && !isArea) ? combatTargetRows(spell, snapshotTargets()) : [];
  const tableMode  = combatMode && combatMode !== "manual" && combatRows.length > 0;
  const splitRows  = tableMode ? combatRows.map((r, i) => ({ r, i })).filter(x => x.r.eligible) : [];
  const combatSection = isCombat && combatMode !== "manual" ? `
    <fieldset class="sr2e-attack__group">
      <legend class="sr2e-attack__legend">Situation <span class="sr2e-attack__hint">p.130, p.89, p.83</span></legend>
      ${casterSituationHTML(actor)}
      ${tableMode ? targetRowsHTML(combatRows, { ram: combatMode === "ram" }) : ""}
      ${splitRows.length > 1 ? `<label class="sr2e-attack__check"><input type="checkbox" name="cs_split">
          Split the Force dice between targets — one test and one Drain each (p.129)</label>
        <table class="sr2e-attack__breakdown-table sr2e-cs-targets sr2e-cs-split">
          <tr><th>Target</th><th>Force dice</th><th>Magic Pool</th><th>Drain pool</th><th>Karma</th></tr>
          ${splitRows.map(({ r, i }, j) => `<tr><td>${esc(r.name)}</td>
            <td><input type="number" name="split_force_${i}" value="${Math.floor(defaultForce / splitRows.length) + (j < defaultForce % splitRows.length ? 1 : 0)}" min="1" style="width:44px"></td>
            <td><input type="number" name="split_pool_${i}" value="0" min="0" style="width:44px"></td>
            <td><input type="number" name="split_drain_${i}" value="0" min="0" style="width:44px"></td>
            <td><input type="number" name="split_karma_${i}" value="0" min="0" style="width:44px"></td></tr>`).join("")}
        </table>
        <p class="sr2e-attack__hint">Unsplit, only the first target you can see is affected. Split, the Dice tab's pool and Karma are
          replaced by this table; foci and elemental aid work only on a single target.</p>` : ""}
      ${combatMode === "ram" && !combatRows.length ? `<div class="sr2e-attack__field"><label title="The barrier's rating (Barrier Rating Table, p.98); combat spells face twice it">Barrier Rating</label>
        <input type="number" name="ram_rating" value="0" min="0"></div>
        <p class="sr2e-attack__hint">TN from the Object Resistance Table (p.130): natural 3, low-tech 5, high-tech 8, highly processed 10+.</p>` : ""}
    </fieldset>` : "";
  const areaSection = isArea ? `
    <fieldset class="sr2e-attack__group">
      <legend class="sr2e-attack__legend">Area effect <span class="sr2e-attack__hint">p.130</span></legend>
      <div class="sr2e-attack__grid">
        <div class="sr2e-attack__field"><label>Centre</label>
          <select name="area_center">
            ${tgtTok ? `<option value="target" selected>On ${esc(tgtTok.name)}</option>` : ""}
            <option value="point" ${tgtTok ? "" : "selected"}>Click the map</option>
            ${casterToken ? `<option value="self">On me</option>` : ""}
          </select></div>
        <div class="sr2e-attack__field"><label>Radius ± m</label>
          <input type="number" name="radius_delta" value="0" step="1"
                 title="+1 m per die withheld; −1 m per 2 dice withheld; at most Force dice (p.130)"></div>
      </div>
      <p class="sr2e-attack__hint" id="sr2e-cast-area-note"></p>
      <p class="sr2e-attack__hint">Everyone in the area is affected, friend and foe alike${
        isAreaCombat ? ", each against their own " + (isMana ? "Willpower" : "Body") : ""}.</p>
    </fieldset>` : "";

  // ── Aid Sorcery (SR2E p.141) ──────────────────────────────────────────────
  // One of the mage's bound elementals of this spell's category adds dice "like
  // an auxiliary Magic Pool" — each die used lowers its Force by 1, and
  // starting the service costs 1. SR2EItem#_rollSpellcast re-validates and pays.
  const aidElementals = boundElementals(actor).filter(e =>
    elementalAidsCategory(e.system.domain, spell.system.category)
    && !e.system.pendingExpireSpellUuid && e.system.service !== "sustain" && !e.system.depleted
    && (e.system.service === "aid" || (e.system.services ?? 0) >= 1));
  const aidSection = aidElementals.length ? `
    <fieldset class="sr2e-attack__group">
      <legend class="sr2e-attack__legend">Aid Sorcery <span class="sr2e-attack__hint">p.141 — must be within your sight</span></legend>
      <div class="sr2e-attack__grid">
        <div class="sr2e-attack__field"><label>Elemental</label>
          <select name="elem_uuid">
            <option value="" data-avail="0">— none —</option>
            ${aidElementals.map(e => { const av = Math.max(0, e.system.effectiveForce - reservedDiceFor(actor, e));
              return `<option value="${e.uuid}" data-avail="${av}">${esc(e.name)}
              (${av} dice${av < e.system.effectiveForce ? `, ${e.system.effectiveForce - av} held as Spell Defense` : ""}${e.system.service === "aid" ? ", aiding" : `, starts aid: 1 of ${e.system.services} services`})</option>`; }).join("")}
          </select></div>
        <div class="sr2e-attack__field"><label>Spell test</label>
          <input type="number" name="elem_cast" value="0" min="0"></div>
        <div class="sr2e-attack__field"><label>Drain</label>
          <input type="number" name="elem_drain" value="0" min="0"></div>
      </div>
      <p class="sr2e-attack__hint">Each die used lowers the elemental's Force by 1; at 0 it vanishes. Spell-test aid shares the Magic Pool's limit.</p>
    </fieldset>` : "";

  const poolSection = available > 0 ? `
    <fieldset class="sr2e-attack__group">
      <legend class="sr2e-attack__legend">Magic Pool <span class="sr2e-attack__hint">${available} available, shared by both tests</span></legend>
      <div class="sr2e-attack__grid">
        <div class="sr2e-attack__field"><label>Spell test <span class="sr2e-attack__hint">max ${isArea ? Math.min(spellCap, defaultForce) : spellCap}</span></label>
          <input type="number" name="spell_pool" value="0" min="0" max="${spellCap}"></div>
        <div class="sr2e-attack__field"><label>Drain resist</label>
          <input type="number" name="drain_pool" value="0" min="0" max="${drainCap}"></div>
      </div>
    </fieldset>` : "";

  const totemLine = (totemBonus || totemPenalty) ? `<p class="sr2e-attack__hint">Totem: ${
    totemBonus ? `+${totemBonus}` : ""}${totemPenalty ? ` −${totemPenalty}` : ""} dice for ${esc(spell.system.category)} spells (applied automatically).</p>` : "";

  // What the preview needs, per input. Same function the roll uses.
  const readPreview = (form) => {
    const el = form.elements;
    // `force` is the ACTUAL Force (Drain); `effective` runs the effect (p.133).
    const force = Math.max(1, Math.min(parseInt(el.force?.value) || 1, forceMax));
    const effective = spellForces({ learnedForce: spell?.system?.force ?? 1, actualForce: force, restriction }).effective;
    const radiusDelta = isArea ? Number(el.radius_delta?.value || 0) : 0;
    const geo = isArea ? areaSpellGeometry({ magic: magicAttr, force: effective, radiusDelta }) : null;
    // The same clamp _rollSpellcast applies (shared budget per focus).
    const focusCast = eligibleFoci.reduce((n, f) => n + clampFocusAllocation(f.system,
      el[`focus_cast_${f.id}`]?.value, el[`focus_drain_${f.id}`]?.value).cast, 0);
    const aidAvail = Number(el.elem_uuid?.selectedOptions?.[0]?.dataset.avail) || 0;
    const dice = spellCastDice({
      force: effective, withheld: geo?.withheld ?? 0, totemBonus, totemPenalty, focusCast,
      poolReq: parseInt(el.spell_pool?.value) || 0, poolAvail: available,
      // The ceiling is the Magic Rating (and the original Force for an area
      // spell) — the SAME cap _rollSpellcast applies. Availability is poolAvail.
      poolCap: isArea ? Math.min(magicAttr, effective) : magicAttr,
      aidReq: parseInt(el.elem_cast?.value) || 0, aidAvail,
      karmaReq: parseInt(el.karma_dice?.value) || 0, karmaAvail: actor.system.karma?.pool ?? 0,
      misc: parseInt(el.misc_dice?.value) || 0, minBase: isArea ? 0 : 1
    });
    const aidDrain = Math.max(0, Math.min(parseInt(el.elem_drain?.value) || 0, aidAvail - dice.aid));
    return { force, effective, radiusDelta, geo, dice, aid: el.elem_uuid?.value
      ? { uuid: el.elem_uuid.value, cast: dice.aid, drain: aidDrain } : null };
  };

  // Live readout: drain, dice, radius. A render hook, not inline handlers (CSP
  // in ApplicationV2's pipeline).
  Hooks.once("renderDialogV2", (_app, html) => {
    const root = (html instanceof Element) ? html : document;
    const form = root.querySelector("#sr2e-cast-force")?.form;
    if (!form) return;
    if (tableMode) wireTargetRows(form);
    const $ = (id) => root.querySelector(`#${id}`);
    const update = () => {
      const { force, geo, dice } = readPreview(form);
      const drainTN = Math.max(2, Math.floor(force / 2) + drainMod);
      const phys = force > magicAttr;
      $("sr2e-cast-drain-tn").textContent = drainTN;
      const typeEl = $("sr2e-cast-drain-type");
      typeEl.textContent = phys ? "Physical" : "Stun";
      typeEl.classList.toggle("sr2e-cast__physical", phys);
      $("sr2e-cast-dice").textContent = dice.total;
      if (!isAreaCombat) $("sr2e-cast-tn").textContent = parseInt(form.elements.tn?.value) || suggestedTN;
      const note = $("sr2e-cast-area-note");
      if (note && geo) {
        note.textContent = geo.valid
          ? `Radius ${geo.radius} m${geo.withheld ? ` · withholds ${geo.withheld} of ${force} Force dice` : ""}`
          : `Withholds ${geo.withheld} dice, more than Force ${force} (p.130).`;
        note.classList.toggle("sr2e-pool-error", !geo.valid);
        $("sr2e-cast-radius").textContent = geo.valid ? `${geo.radius} m` : "—";
      }
    };
    form.addEventListener("input", update);
    update();
  });

  let rollResult = null;
  // Per-dialog tab ids (see the attack dialog): the suffixes -cast / -pools
  // select the panels in CSS; a random prefix keeps two open dialogs apart.
  const tabName = `sr2e-cast-${foundry.utils.randomID(8)}`;
  const action = await foundry.applications.api.DialogV2.wait({
    window: { title: game.i18n.format("SR2E.Dialog.CastTitle", { name: spell.name }), resizable: true },
    position: { width: 520 },
    rejectClose: false,
    // NOT a <form> — DialogV2 wraps content in its own (see the attack dialog).
    content: `<div class="sr2e-attack sr2e-attack--spell">
      <div class="sr2e-attack__tabs">
        <input type="radio" name="${tabName}" id="${tabName}-cast"  class="sr2e-attack__tab-input" checked>
        <input type="radio" name="${tabName}" id="${tabName}-pools" class="sr2e-attack__tab-input">
        <nav class="sr2e-attack__tablist">
          <label for="${tabName}-cast"  class="sr2e-attack__tab"><i class="fas fa-hat-wizard"></i>Spell</label>
          <label for="${tabName}-pools" class="sr2e-attack__tab"><i class="fas fa-dice"></i>Dice</label>
        </nav>
        <div class="sr2e-attack__panels">
          <section class="sr2e-attack__panel">
            <div class="sr2e-attack__grid">
              <div class="sr2e-attack__field">
                <label>${game.i18n.localize("SR2E.Dialog.Force")} <span class="sr2e-attack__hint">1–${forceMax}${restriction
                  ? ` · works as +${spellForces({ learnedForce: forceMax, actualForce: 1, restriction }).bonus} (${restriction === "exclusive" ? "exclusive" : "fetish"})` : ""}</span></label>
                <input type="number" name="force" id="sr2e-cast-force" value="${defaultForce}" min="1" max="${forceMax}" autofocus>
                ${restriction.startsWith("fetish") ? `<label class="sr2e-attack__check" title="SR2E p.133: the fetish must be in hand, or worn and touched.">
                  <input type="checkbox" name="fetishInHand"> ${restriction === "fetishExpendable" ? "Expendable fetish in hand (used up)" : "Fetish in hand"}</label>` : ""}
              </div>
              <div class="sr2e-attack__field">
                <label>${game.i18n.localize("SR2E.Dialog.TargetNumber")}${isAreaCombat ? ` <span class="sr2e-attack__hint">per target</span>` : ""}</label>
                <input type="number" name="tn" value="${suggestedTN}" min="2" max="30" ${isAreaCombat || tableMode ? "readonly tabindex=\"-1\"" : ""}>
              </div>
            </div>
            ${isAreaCombat
              ? `<p class="sr2e-attack__hint">Rolled once, then scored against each target's own ${isMana ? "Willpower" : "Body"} (p.130).</p>`
              : (tnNote ? `<p class="sr2e-attack__hint">${tnNote}</p>` : "")}
            ${combatSection}
            ${areaSection}
            ${totemLine}
          </section>
          <section class="sr2e-attack__panel">
            ${poolSection}
            ${aidSection}
            ${focusSection}
            ${karmaDiceSection(actor, magicAttr)}
            ${miscDiceHTML()}
            ${game.settings.get("sr2e", "vehicleRuleset") === "rigger2" ? `<div class="form-group" title="Rigger 2 p.55: from a moving vehicle at a target outside it (a chase vehicle is detected by itself)">
              <label>From a moving vehicle:</label><select name="moving_vehicle"><option value="">no</option><option value="open">open/normal terrain</option>
              <option value="restricted">restricted (+2)</option><option value="tight">tight (+4)</option></select>
              <label><input type="checkbox" name="moving_combat"> combat (+2)</label></div>` : ""}
          </section>
        </div>
      </div>
      <div class="sr2e-attack__readout">
        <div class="sr2e-attack__tn">
          <span class="sr2e-attack__tn-label">Dice</span>
          <span id="sr2e-cast-dice" class="sr2e-attack__tn-value">—</span>
        </div>
        <table class="sr2e-attack__breakdown-table">
          <tr><td>Target number</td><td id="sr2e-cast-tn">${isAreaCombat ? "each target's" : suggestedTN}</td></tr>
          <tr><td>Drain</td><td>TN <span id="sr2e-cast-drain-tn">${initDrainTN}</span> · ${drainLevel}
            <span id="sr2e-cast-drain-type" class="${defaultForce > magicAttr ? "sr2e-cast__physical" : ""}">${initDrainType}</span></td></tr>
          ${drainSubjectNote ? `<tr><td colspan="2" class="sr2e-attack__hint">${esc(drainFormula)}</td></tr>` : ""}
          ${isArea ? `<tr><td>Radius</td><td id="sr2e-cast-radius">${magicAttr} m</td></tr>` : ""}
        </table>
      </div>
    </div>`,
    buttons: [
      {
        action: "roll",
        label: "SR2E.Dialog.Cast",
        default: true,
        callback: (event, button) => {
          const el = button.form.elements;
          const { force, radiusDelta, geo, dice, aid } = readPreview(button.form);
          if (geo && !geo.valid) {
            ui.notifications.warn(`${spell.name}: that radius withholds more dice than the spell's Force (p.130).`);
            return;   // rollResult stays null → treated as cancel
          }
          const tn = parseInt(el.tn?.value) || suggestedTN;
          const rawDrain = parseInt(el.drain_pool?.value) || 0;
          // Drain is capped by whatever the spell test left of the pool
          const drainAlloc = Math.max(0, Math.min(rawDrain, Math.max(0, available - dice.pool)));
          rollResult = {
            force,
            fetishInHand: !!el.fetishInHand?.checked,
            tn,
            resolvedDrainLevel: drainLevel,
            drainSubjectNote,
            poolDice:      dice.pool > 0 ? { magic: dice.pool } : {},
            drainPoolDice: drainAlloc > 0 ? { magic: drainAlloc } : {},
            // { [focusId]: {cast, drain} } — a REQUEST. _rollSpellcast
            // re-resolves eligibility and re-clamps before spending anything.
            focusDice: Object.fromEntries(eligibleFoci.map(f => [f.id, {
              cast:  Number(el[`focus_cast_${f.id}`]?.value)  || 0,
              drain: Number(el[`focus_drain_${f.id}`]?.value) || 0
            }])),
            // Capped at the rating dice in use (Force less withheld area dice,
            // p.191); rollSuccessTest re-clamps against the live Karma Pool.
            karmaDice:     readKarmaDice(button.form, actor, dice.ratingDice),
            // Aid Sorcery: a REQUEST — the roll re-validates the elemental and pays.
            ...(aid && (aid.cast + aid.drain) > 0 ? { elementalAid: aid } : {}),
            // Area: the centre is resolved by onCastSpell after this dialog.
            ...(isArea ? { areaRequest: { center: el.area_center?.value ?? "point", radiusDelta } } : {}),
            // Combat: the targets' situation (single) or the caster's (area: rows after placement).
            ...(isCombat ? { combatTargets: tableMode ? readTargetRows(button.form, combatRows)
              : combatMode === "manual" ? { targets: combatRows.map(r => ({ tokenUuid: r.tokenUuid, see: true })) }
              : { ...readTargetRows(button.form, []), targets: [] } } : {}),
            ...(el.ram_rating ? { ramRating: Number(el.ram_rating.value) || 0 } : {}),
            // Multiple targets (p.129): the ledger, for the targets the caster can see.
            ...(el.cs_split?.checked ? { split: splitRows.filter(({ i }) => el[`cs_see_${i}`]?.checked).map(({ r, i }) => ({
              tokenUuid: r.tokenUuid, force: Number(el[`split_force_${i}`]?.value) || 0,
              pool: Number(el[`split_pool_${i}`]?.value) || 0, drainPool: Number(el[`split_drain_${i}`]?.value) || 0,
              karma: Number(el[`split_karma_${i}`]?.value) || 0 })) } : {}),
            ...(el.moving_vehicle?.value ? { movingVehicle: { terrain: el.moving_vehicle.value, combat: !!el.moving_combat?.checked } } : {}),
            // Misc applies to the CASTING test only; the Drain roll never sees it.
            ...readMiscDice(button.form)
          };
        }
      },
      { action: "cancel", label: "SR2E.Dialog.Cancel" }
    ]
  });

  return (action === "roll" && rollResult) ? rollResult : null;
}

/**
 * Cast a spell.
 * @this {ApplicationV2}
 */
async function onCastSpell(event, target) {
  event.preventDefault();
  const itemId = target.closest("[data-item-id]")?.dataset.itemId;
  const item = this.document.items.get(itemId);
  if (!item) return;
  // Spell-specific dialog: Magic Pool only, split between spell test & drain resist
  const opts = await promptSpellOptions(this.document, item);
  if (opts === null) return;
  // Area spell (SR2E p.130): pick the centre NOW — after the dialog, before
  // item.roll spends focus, pool or drain — so Escape costs nothing.
  let area;
  if (opts.areaRequest) {
    // The sheet usually covers the map; tuck it away while the caster clicks.
    const tuck = opts.areaRequest.center === "point" && this.rendered && !this.minimized;
    if (tuck) await this.minimize();
    try { area = await resolveAreaCentre(this.document, item, opts.areaRequest); }
    finally { if (tuck) await this.maximize(); }
    if (!area) return;
    // Area combat (P1.3): dialog 2 lists who the placed area catches; cancel spends nothing.
    if (opts.combatTargets && combatSpellMode(item) !== "manual") {
      const rows = await promptAreaTargets(item, areaTokens(this.document, area), opts.combatTargets);
      if (!rows) return;
      opts.combatTargets = { ...opts.combatTargets, targets: rows.targets };
    }
  }
  return item.roll({
    area,
    elementalAid: opts.elementalAid,
    force: opts.force, targetNumber: opts.tn, fetishInHand: opts.fetishInHand,
    poolDice: opts.poolDice, drainPoolDice: opts.drainPoolDice, focusDice: opts.focusDice,
    karmaDice: opts.karmaDice,
    resolvedDrainLevel: opts.resolvedDrainLevel,
    drainSubjectNote: opts.drainSubjectNote,
    miscDice: opts.miscDice, miscLabel: opts.miscLabel,
    combatTargets: opts.combatTargets, ramRating: opts.ramRating, split: opts.split, movingVehicle: opts.movingVehicle
  });
}

/** The tokens an area centred at `area` catches (the cast's own rule: not hidden, seen by a player). */
function areaTokens(actor, area) {
  const radius = (actor.system.magic?.value ?? 0) + (Number(area.radiusDelta) || 0);
  const mpp = canvas.dimensions.distance / canvas.dimensions.size;
  return canvas.tokens.placeables.filter(t => t.actor && !t.document.hidden && (game.user.isGM || t.visible)
    && Math.hypot(t.center.x - area.x, t.center.y - area.y) * mpp <= radius + 1e-6).map(t => t.document);
}

/**
 * The centre of an area spell as a world point on the current scene, from the
 * dialog's choice: the targeted token, the caster's own token, or a click on
 * the map. Null means cancel — nothing has been spent yet.
 * @returns {Promise<{x:number, y:number, sceneId:string, radiusDelta:number}|null>}
 */
async function resolveAreaCentre(actor, spell, { center, radiusDelta }) {
  if (!canvas?.ready) {
    ui.notifications.warn(game.settings.get("core", "noCanvas")
      ? `${spell.name}: area spells are placed from a device with the map. Nothing was spent.`
      : `${spell.name}: open a scene to place an area spell.`);
    return null;
  }
  const sceneId = canvas.scene.id;
  let point = null;
  if (center === "target") point = firstTarget()?.center ?? null;
  else if (center === "self") point = actor.getActiveTokens?.()?.[0]?.center ?? null;
  else {
    // The area at its real size under the cursor, ringing the tokens it would catch (the
    // same rule as the cast: not hidden, and affected by this spell's type).
    const radius = (actor.system.magic?.value ?? 0) + (Number(radiusDelta) || 0);
    point = await promptForCanvasPoint(spell.name, { radius,
      include: (t) => !!t.actor && !t.document.hidden && areaTargetEligible(t.actor.type, spell.system.type) });
  }
  if (!point) {
    if (center !== "point") ui.notifications.warn(`${spell.name}: no token to centre on — cast cancelled.`);
    return null;
  }
  return { x: point.x, y: point.y, sceneId, radiusDelta };
}

/**
 * Learn a new spell (SR2E p.132–133): Sorcery + Magical Theory dice vs twice
 * the desired Force, in a library or lodge rated at least that Force; a
 * teacher's Teaching successes lower the TN; a bound elemental of the spell's
 * category may add its Force in dice once (Aid Study, p.141). The outcome is
 * finalized from the learning card (Karma is spent there).
 * @this {ApplicationV2}
 */
async function onLearnSpell(event) {
  event.preventDefault();
  const actor = this.document;
  if (actor.type !== "character") return;
  const magic = actor.system.magic?.value ?? 0;
  if (magic <= 0) return ui.notifications.warn(`${actor.name} is not Awakened.`);
  const esc = foundry.utils.escapeHTML;
  // Every spell the table has: world items and every Item compendium.
  const sources = [];
  for (const it of game.items ?? []) {
    if (it.type === "spell") sources.push({ uuid: it.uuid, name: it.name, category: it.system.category, force: it.system.force });
  }
  for (const pack of game.packs ?? []) {
    if (pack.documentName !== "Item") continue;
    const idx = await pack.getIndex({ fields: ["type", "system.category", "system.force"] });
    for (const e of idx) if (e.type === "spell") {
      sources.push({ uuid: e.uuid, name: e.name, category: e.system?.category, force: e.system?.force,
                     pack: pack.metadata.label });
    }
  }
  // Known spells stay listed: another restricted-use version is a new spell
  // ("he will know both versions", p.133). learnSpell refuses an exact repeat.
  const seen = new Set();
  const choices = sources
    .sort((a, b) => a.name.localeCompare(b.name))
    .filter(x => { const k = canonicalSpellName(x.name) + "|" + (x.pack ?? "world"); if (seen.has(k)) return false; seen.add(k); return true; });
  if (!choices.length) return ui.notifications.info("No spells to learn — every one found is already known.");
  const { sorcery, theory } = actor._learningSkills();
  const used = actor.getFlag("sr2e", "aidStudyUsed") ?? [];
  const aiders = boundElementals(actor).filter(e => !e.system.service && !e.system.depleted
    && !e.system.pendingExpireSpellUuid && (e.system.services ?? 0) >= 1);
  // The same context the learning roll passes (Sorcery: Atropine's Magic +2).
  const tnMods = actor.testTnModifiers({ tnContext: { kind: "skill", key: "sorcery", magic: true } }).total;
  const tabName = `sr2e-learn-${foundry.utils.randomID(8)}`;

  const read = (form) => {
    const el = form.elements;
    const opt = el.spell.selectedOptions[0];
    const category = opt?.dataset.category ?? "";
    const force = Math.max(1, parseInt(el.force.value) || 1);
    const aid = el.aid?.selectedOptions?.[0];
    const aidOk = aid?.value && aid.dataset.domain && elementalAidsCategory(aid.dataset.domain, category)
      && !used.includes(canonicalSpellName(opt?.dataset.name));
    const totem = actor._totemSpellDice(category);
    // The same Karma-dice read and cap the roll uses (rating dice only).
    const dice = Math.max(0, sorcery + theory + totem + (aidOk ? Number(aid.dataset.force) || 0 : 0)
      + readKarmaDice(form, actor, sorcery + theory));
    const tn = spellLearningTN({ force, teacherSuccesses: el.teacher.value, extraTN: el.extra.value }) + tnMods;
    return { opt, category, force, aidOk, aidUuid: aid?.value ?? "", totem, dice, tn,
             restriction: el.restriction?.value ?? "", fetishItemId: el.fetishItem?.value ?? "",
             fetishLabel: el.fetishLabel?.value ?? "",
             library: parseInt(el.library.value) || 0,
             teacher: Math.max(0, parseInt(el.teacher.value) || 0), extra: parseInt(el.extra.value) || 0 };
  };
  Hooks.once("renderDialogV2", (_app, html) => {
    const root = (html instanceof Element) ? html : document;
    const form = root.querySelector(`#${tabName}`)?.closest("form");
    if (!form) return;
    const $ = (id) => root.querySelector(`#${tabName}-${id}`);
    const update = () => {
      const r = read(form);
      $("dice").textContent = r.dice;
      $("tn").textContent = r.tn;
      $("karma").textContent = r.force;
      $("days").textContent = [1, 2, 3].map(n => `${n}: ${spellLearningDays(r.force, n)}d`).join(" · ");
      const warn = [];
      if (r.library < r.force) warn.push(`needs a library/lodge rated ≥ ${r.force} (p.132)`);
      if ((actor.system.karma?.current ?? 0) < r.force) warn.push(`needs ${r.force} Good Karma`);
      if (r.force > magic) warn.push(`Force above Magic ${magic}`);
      if (form.elements.aid?.value && !r.aidOk) warn.push("that elemental can't aid this spell (category, or already used for it)");
      $("warn").textContent = warn.join(" · ");
    };
    form.addEventListener("input", update);
    form.addEventListener("change", update);
    update();
  });

  let req = null;
  const action = await foundry.applications.api.DialogV2.wait({
    window: { title: `${actor.name} learns a spell`, resizable: true },
    position: { width: 520 },
    rejectClose: false,
    content: `<div class="sr2e-attack sr2e-attack--spell" id="${tabName}">
      <div class="sr2e-attack__grid">
        <div class="sr2e-attack__field" style="grid-column:1/-1;"><label>Spell</label>
          <select name="spell">${choices.map(c => `<option value="${c.uuid}" data-name="${esc(c.name)}" data-category="${esc(c.category ?? "")}">${esc(c.name)} — ${esc(c.category ?? "?")}${c.pack ? ` (${esc(c.pack)})` : ""}</option>`).join("")}</select></div>
        <div class="sr2e-attack__field"><label>Force <span class="sr2e-attack__hint">Magic ${magic}</span></label>
          <input type="number" name="force" value="${Math.min(magic, 3)}" min="1"></div>
        <div class="sr2e-attack__field"><label>Library / lodge rating</label>
          <input type="number" name="library" value="0" min="0"></div>
        <div class="sr2e-attack__field"><label title="Chosen now and permanent (SR2E p.133): cast as if Force were higher — exclusive +2, reusable fetish +1, expendable fetish +2 — with Drain at the normal Force.">Restricted use</label>
          <select name="restriction"><option value="">— none —</option><option value="exclusive">Exclusive (+2)</option>
            <option value="fetishReusable">Fetish, reusable (+1)</option><option value="fetishExpendable">Fetish, expendable (+2)</option></select></div>
        <div class="sr2e-attack__field"><label title="A reusable fetish is this one item, for good (p.133).">Reusable fetish</label>
          <select name="fetishItem"><option value="">—</option>${actor.items.filter(i => i.type === "gear")
            .map(g => `<option value="${g.id}">${esc(g.name)}</option>`).join("")}</select></div>
        <div class="sr2e-attack__field"><label title="An expendable fetish is used up with each casting; restock it with gear of this exact name (p.133).">Expendable fetish</label>
          <input type="text" name="fetishLabel" placeholder="e.g. eagle-feather tuft"></div>
        <div class="sr2e-attack__field"><label>Teacher's successes <span class="sr2e-attack__hint">Teaching vs Force − Int ${actor.system.intelligence?.value ?? "?"}</span></label>
          <input type="number" name="teacher" value="0" min="0"></div>
        <div class="sr2e-attack__field"><label>Other TN modifiers</label>
          <input type="number" name="extra" value="0"></div>
        ${aiders.length ? `<div class="sr2e-attack__field" style="grid-column:1/-1;"><label>Aid Study <span class="sr2e-attack__hint">p.141 — once per spell, 1 service</span></label>
          <select name="aid"><option value="">— none —</option>${aiders.map(e =>
            `<option value="${e.uuid}" data-domain="${e.system.domain}" data-force="${e.system.effectiveForce}">${esc(e.name)} (+${e.system.effectiveForce} dice, ${e.system.domain})</option>`).join("")}</select></div>` : ""}
      </div>
      ${karmaDiceSection(actor, sorcery + theory)}
      <p class="sr2e-attack__hint sr2e-pool-error" id="${tabName}-warn"></p>
      <div class="sr2e-attack__readout">
        <div class="sr2e-attack__tn"><span class="sr2e-attack__tn-label">Dice</span>
          <span class="sr2e-attack__tn-value" id="${tabName}-dice">${sorcery + theory}</span></div>
        <table class="sr2e-attack__breakdown-table">
          <tr><td>Sorcery + Magical Theory</td><td>${sorcery} + ${theory}</td></tr>
          <tr><td>Target number</td><td id="${tabName}-tn">—</td></tr>
          <tr><td>Karma on success</td><td id="${tabName}-karma">—</td></tr>
          <tr><td>Days at 1/2/3 successes</td><td id="${tabName}-days">—</td></tr>
        </table>
      </div>
    </div>`,
    buttons: [
      { action: "learn", label: "Learn", default: true,
        callback: (event, button) => { req = { ...read(button.form), karmaDice: readKarmaDice(button.form, actor, sorcery + theory) }; } },
      { action: "cancel", label: "SR2E.Dialog.Cancel" }
    ]
  });
  if (action !== "learn" || !req) return;
  return actor.learnSpell({
    sourceUuid: req.opt.value, force: req.force, libraryRating: req.library,
    teacherSuccesses: req.teacher, extraTN: req.extra,
    aidSpiritUuid: req.aidOk ? req.aidUuid : "", karmaDice: req.karmaDice,
    restriction: req.restriction, fetishItemId: req.fetishItemId, fetishLabel: req.fetishLabel
  });
}

/**
 * Prompt for conjuring options (SR2E p.138–140).
 * Shamans summon nature spirits by domain; hermetics summon elementals.
 * The Magic Pool does NOT apply, so no pool inputs are shown — only the
 * Force, spirit type/domain, optional spirit-focus dice, and karma dice.
 *
 * @param {Actor}   actor
 * @param {boolean} elementals - True for hermetic mages (elementals), else nature spirits.
 * @returns {Promise<{force:number, kind:string, domain:string, fociDice:number, karmaDice:number}|null>}
 */
async function promptConjureOptions(actor, elementals) {
  const magic = actor.system.magic?.value ?? 6;
  const charisma = actor.system.charisma?.value ?? 1;
  const kind = elementals ? "elemental" : "nature";

  const domainOptions = elementals
    ? Object.entries(CONFIG.SR2E.elementalTypes).map(([k, d]) =>
        `<option value="${k}">${game.i18n.localize(d.label)} (aids ${d.aids})</option>`).join("")
    : Object.entries(CONFIG.SR2E.spiritDomains).map(([k, label]) =>
        `<option value="${k}">${game.i18n.localize(label)}</option>`).join("");

  // Live drain preview as Force changes (Conjuring Drain Table vs Charisma)
  let hookId = Hooks.on("renderDialogV2", (app, html) => {
    const root = (html instanceof Element) ? html : document;
    const forceInput = root.querySelector("#sr2e-conjure-force");
    if (!forceInput) return;
    Hooks.off("renderDialogV2", hookId);
    const drainSpan = root.querySelector("#sr2e-conjure-drain");
    const costSpan  = root.querySelector("#sr2e-conjure-cost");
    const update = () => {
      const f = Math.max(1, parseInt(forceInput.value) || 1);
      const d = CONFIG.SR2E.conjuringDrain(f, charisma);
      if (costSpan) costSpan.textContent = `${elementalMaterialsCost(f).toLocaleString()}¥`;
      if (drainSpan) {
        drainSpan.textContent = `${d.level} ${d.type}`;
        drainSpan.style.color = d.type === "physical" ? "#c44" : "#aaa1c0";
      }
    };
    forceInput.addEventListener("input", update);
    update();
  });

  const initDrain = CONFIG.SR2E.conjuringDrain(1, charisma);

  let result = null;
  const action = await foundry.applications.api.DialogV2.wait({
    window: { title: elementals ? "Summon Elemental" : "Summon Nature Spirit" },
    rejectClose: false,
    content: `<div>
      <div class="form-group">
        <label>Force <span style="color:#aaa1c0;font-size:10px;">(drain TN = Force)</span>:</label>
        <input type="number" id="sr2e-conjure-force" name="force" value="1" min="1" max="${Math.max(1, magic * 2)}" autofocus>
      </div>
      <div class="form-group">
        <label>${elementals ? "Element" : "Domain"}:</label>
        <select name="domain">${domainOptions}</select>
      </div>
      ${elementals ? `<div class="form-group">
        <label title="SR2E p.140: the rite needs special materials at 1,000¥ per point of Force, used up whether or not an elemental comes. The rite takes Force hours and a conjuring library and hermetic circle rated at least the Force.">
          Pay materials (<span id="sr2e-conjure-cost">1,000¥</span>):</label>
        <input type="checkbox" name="materials" checked>
      </div>` : ""}
      <div class="form-group">
        <label>Spirit Focus dice:</label>
        <input type="number" name="fociDice" value="0" min="0" style="width:52px;text-align:center;"
               title="Extra dice from a bonded spirit focus (applies to both the Conjuring and Drain tests)">
      </div>
      <div style="margin:2px 0 6px;font-size:11px;color:#aaa1c0;padding-left:4px;">
        Drain: <span id="sr2e-conjure-drain" style="color:${initDrain.type === 'physical' ? '#c44' : '#aaa1c0'};">${initDrain.level} ${initDrain.type}</span>
        (Charisma ${charisma}) · Conjuring Test TN = Force · Magic Pool does not apply.
      </div>
      ${actor.system.karma?.pool > 0 ? `
      <div class="form-group">
        <label>Karma dice <span style="color:#958ba8;font-size:10px;">(pool ${actor.system.karma.pool})</span>:</label>
        <input type="number" name="karma_dice" value="0" min="0" max="${actor.system.karma.pool}" style="width:52px;text-align:center;">
      </div>` : ""}
      ${miscDiceHTML()}
    </div>`,
    buttons: [
      {
        action: "conjure", label: "Summon", default: true,
        callback: (event, button) => {
          const f = button.form.elements;
          result = {
            force:     Math.max(1, parseInt(f.force?.value) || 1),
            kind,
            domain:    f.domain?.value ?? "",
            fociDice:  Math.max(0, parseInt(f.fociDice?.value) || 0),
            karmaDice: Math.max(0, parseInt(f.karma_dice?.value) || 0),
            // Unticked = the materials are already on hand (p.140).
            materials: elementals ? !!f.materials?.checked : false,
            // Misc applies to the Conjuring test only, not the Charisma Drain roll.
            ...readMiscDice(button.form)
          };
        }
      },
      { action: "cancel", label: "SR2E.Dialog.Cancel" }
    ]
  });
  if (hookId !== null) Hooks.off("renderDialogV2", hookId);
  return (action === "conjure" && result) ? result : null;
}

/**
 * Summon a spirit (conjuring). Opens the conjure dialog then rolls.
 * @this {ApplicationV2}
 */
async function onConjure(event, target) {
  event.preventDefault();
  const actor = this.document;
  const elementals = target.dataset.kind === "elemental";
  const opts = await promptConjureOptions(actor, elementals);
  if (!opts) return;
  return actor.rollConjuring(opts);
}

/**
 * Prompt for a Matrix attack (SR2E p.178–179).
 *
 * A decker chooses a loaded Attack program (dice = program rating + Hacking
 * Pool); IC attacks with its Rating. The GM supplies the target number (the
 * node's System Rating when attacking IC, or the target persona's Bod) and the
 * node's System Rating (used as the defending IC's resistance TN).
 *
 * @param {Actor} actor
 * @returns {Promise<object|null>}
 */
async function promptMatrixAttackOptions(actor) {
  const isIC = actor.type === "ic";
  const hackingMax = actor.system.dicePools?.hacking?.max ?? 0;

  let programOptions = "";
  if (!isIC) {
    const attackPrograms = actor.items.filter(i =>
      i.type === "program" && i.system.loaded &&
      /attack|blaster/i.test(i.name)).sort((a, b) => (b.system.rating ?? 0) - (a.system.rating ?? 0));
    if (!attackPrograms.length) {
      ui.notifications.warn("Load an Attack program (e.g. Attack, Blaster) to attack in the Matrix.");
      return null;
    }
    programOptions = attackPrograms.map(p =>
      `<option value="${p.id}">${p.name} (Rating ${p.system.rating})</option>`).join("");
  }

  let result = null;
  const action = await foundry.applications.api.DialogV2.wait({
    window: { title: "Matrix Attack" },
    rejectClose: false,
    content: `<div>
      ${isIC ? `
      <div style="font-size:11px;color:#aaa1c0;padding:0 4px 6px;">
        Attack dice = IC Rating (${actor.system.effectiveRating ?? actor.system.rating}${actor.system.alert !== "none" ? `, ${actor.system.alert} alert +50%` : ""}). TN = the target persona's Bod.
      </div>` : `
      <div class="form-group">
        <label>Attack Program:</label>
        <select name="program">${programOptions}</select>
      </div>
      <div class="form-group">
        <label>Hacking Pool dice <span style="color:#958ba8;font-size:10px;">(max ${hackingMax})</span>:</label>
        <input type="number" name="hacking" value="0" min="0" max="${hackingMax}" style="width:52px;text-align:center;">
      </div>`}
      <div class="form-group">
        <label>Target Number <span style="color:#aaa1c0;font-size:10px;">(node System Rating, or target persona Bod)</span>:</label>
        <input type="number" name="tn" value="4" min="2" style="width:52px;text-align:center;" autofocus>
      </div>
      <div class="form-group">
        <label>Node System Rating <span style="color:#aaa1c0;font-size:10px;">(defending IC's resist TN)</span>:</label>
        <input type="number" name="node" value="4" min="0" style="width:52px;text-align:center;">
      </div>
      ${actor.system.karma?.pool > 0 ? `
      <div class="form-group">
        <label>Karma dice <span style="color:#958ba8;font-size:10px;">(pool ${actor.system.karma.pool})</span>:</label>
        <input type="number" name="karma_dice" value="0" min="0" max="${actor.system.karma.pool}" style="width:52px;text-align:center;">
      </div>` : ""}
      ${miscDiceHTML()}
    </div>`,
    buttons: [
      {
        action: "attack", label: "Attack", default: true,
        callback: (event, button) => {
          const f = button.form.elements;
          result = {
            programId: f.program?.value ?? null,
            hacking:   Math.max(0, parseInt(f.hacking?.value) || 0),
            tn:        Math.max(2, parseInt(f.tn?.value) || 4),
            node:      Math.max(0, parseInt(f.node?.value) || 0),
            karmaDice: Math.max(0, parseInt(f.karma_dice?.value) || 0),
            ...readMiscDice(button.form)
          };
        }
      },
      { action: "cancel", label: "SR2E.Dialog.Cancel" }
    ]
  });
  return (action === "attack" && result) ? result : null;
}

/**
 * Launch a Matrix attack from the decker or IC sheet.
 * @this {ApplicationV2}
 */
async function onMatrixAttack(event, target) {
  event.preventDefault();
  const actor = this.document;
  if (isVR2()) return vr2MatrixAttack(actor);
  const opts = await promptMatrixAttackOptions(actor);
  if (!opts) return;

  const attackDice = actor.type === "ic"
    ? (actor.system.effectiveRating ?? actor.system.rating ?? 1)
    : (actor.items.get(opts.programId)?.system?.rating ?? 0);

  return actor.rollMatrixAttack({
    attackDice, tn: opts.tn, nodeRating: opts.node,
    hacking: actor.type === "ic" ? 0 : opts.hacking,
    karmaDice: opts.karmaDice,
    miscDice: opts.miscDice, miscLabel: opts.miscLabel
  });
}

/**
 * IC scans for an intruder (SR2E p.169): roll the IC's Rating vs the target
 * persona's Masking. Pre-fills Masking from a targeted decker token.
 * @this {ApplicationV2}
 */
async function onMatrixPerception(event, target) {
  event.preventDefault();
  const actor = this.document;
  const targeted = targetTokens()
    .map(t => t.actor).find(a => a?.type === "character" && (a.system.cyberdeck?.mpcp ?? 0) > 0);
  const prefill = targeted?.system.matrixPersona?.masking ?? 4;

  let masking = null;
  const action = await foundry.applications.api.DialogV2.wait({
    window: { title: "Detect Intruder" },
    rejectClose: false,
    content: `<div>
      <div style="font-size:11px;color:#aaa1c0;padding:0 4px 6px;">
        The IC rolls its Rating (${actor.system.effectiveRating ?? actor.system.rating}) against the
        intruder's <strong>Masking</strong>. Any success raises the alert.
      </div>
      <div class="form-group">
        <label>Target Masking:</label>
        <input type="number" name="masking" value="${prefill}" min="0" style="width:52px;text-align:center;" autofocus>
      </div>
    </div>`,
    buttons: [
      { action: "scan", label: "Scan", default: true,
        callback: (e, b) => { masking = Math.max(0, parseInt(b.form.elements.masking?.value) || 0); } },
      { action: "cancel", label: "SR2E.Dialog.Cancel" }
    ]
  });
  if (action !== "scan" || masking === null) return;
  return actor.rollMatrixPerception(masking);
}

/**
 * Toggle the decker's jacked-in (Matrix) state.
 * @this {ApplicationV2}
 */
async function onToggleMatrixMode(event, target) {
  event.preventDefault();
  // Through the actor's Matrix queue, so it can't interleave with a jackpoint
  // jack-in on this client (docs/archive/plans/PLAN-matrix-jackpoints.md R3 #1).
  const actor = this.document;
  if (isVR2()) return actor.system.matrixMode ? vr2LeaveMatrix(actor) : vr2EnterMatrix(actor);
  return matrixQueue(actor, () => actor.update({ "system.matrixMode": !actor.system.matrixMode }));
}

/**
 * Roll to shake off dump shock (Willpower vs TN 4, SR2E p.180).
 * @this {ApplicationV2}
 */
async function onRecoverDumpShock(event, target) {
  event.preventDefault();
  return this.document.recoverDumpShock();
}

// ── VR2.0 part 2 actions (docs/archive/plans/PLAN-vr2-part2.md) ───────────────────────────
/** @this {ApplicationV2} */
async function onVR2Maneuver(event) { event.preventDefault(); return vr2Maneuver(this.document); }
/** @this {ApplicationV2} */
async function onVR2Improvise(event) { event.preventDefault(); return vr2BuildImprovised(this.document); }
/** @this {ApplicationV2} */
async function onVR2Redetect(event) { event.preventDefault(); return vr2Redetect(this.document); }
async function onVR2ScanIcon(event) { event.preventDefault(); return vr2ScanIcon(this.document); }
/** Part 7c: Locate satellite (VR2.0 p.30). @this {ApplicationV2} */
async function onVR2LocateSatellite(event) { event.preventDefault(); return vr2LocateSatellite(this.document); }
/** Part 7a: Disconnect to grid (VR2.0 p.14). @this {ApplicationV2} */
async function onVR2Disconnect(event) { event.preventDefault(); return vr2DisconnectToGrid(this.document); }
/** @this {ApplicationV2} */
async function onVR2Release(event, target) { event.preventDefault(); return releaseSuppressed(this.document, target.dataset.key); }
/** VR2.0 part 3's sheet buttons (traces, psychotropic recovery, deck chips, shutdown, tar). @this {ApplicationV2} */
export async function onVr2Ic(event, target) {
  event.preventDefault();
  const { sheetOp } = await import("../vr2ic.mjs");
  return sheetOp(this.document, target.dataset.op, target.dataset.arg ?? "");
}
/** @this {ApplicationV2} */
async function onVR2Medic(event, target) {
  event.preventDefault();
  return vr2Medic(this.document, this.document.items.get(target.closest("[data-item-id]")?.dataset.itemId));
}
/** @this {ApplicationV2} */
async function onVR2SwapMemory(event, target) {
  event.preventDefault();
  return vr2SwapMemory(this.document, this.document.items.get(target.closest("[data-item-id]")?.dataset.itemId));
}

/** Add a security-sheaf row to a host (VR2.0 p.150): a step, an event and a note. @this {ApplicationV2} */
async function onHostSheafAdd(event) {
  event.preventDefault();
  const host = this.document;
  const events = Object.entries(CONFIG.SR2E.vr2SheafEvents).map(([k, l]) => `<option value="${k}">${l || "Other"}</option>`).join("");
  let row = null;
  const action = await foundry.applications.api.DialogV2.wait({
    window: { title: `Security sheaf — ${host.name}` }, rejectClose: false,
    content: `<div><div class="form-group"><label>Trigger step:</label><input type="number" name="step" value="5" min="1" style="width:52px;text-align:center;"></div>
      <div class="form-group"><label>Event:</label><select name="event">${events}</select></div>
      <div class="form-group"><label>Note:</label><input type="text" name="note" placeholder="e.g. Killer-7, Trace-8"></div></div>`,
    buttons: [
      { action: "add", label: "Add", default: true, callback: (ev, b) => {
        const f = b.form.elements;
        row = { id: foundry.utils.randomID(), step: Math.max(1, parseInt(f.step.value) || 1), event: f.event.value, note: f.note.value.trim() };
      } },
      { action: "cancel", label: "SR2E.Dialog.Cancel" }
    ]
  });
  if (action !== "add" || !row) return;
  const sheaf = [...(host.system.sheaf ?? []).map(r => ({ ...r })), row].sort((a, b) => a.step - b.step);
  return host.update({ "system.sheaf": sheaf });
}

/** Remove a security-sheaf row. @this {ApplicationV2} */
async function onHostSheafRemove(event, target) {
  event.preventDefault();
  const id = target.dataset.id;
  return this.document.update({ "system.sheaf": (this.document.system.sheaf ?? []).filter(r => r.id !== id).map(r => ({ ...r })) });
}

/**
 * Reset a host's intrusion tally and alert state (e.g. between runs).
 * @this {ApplicationV2}
 */
async function onResetHostTally(event, target) {
  event.preventDefault();
  return this.document.update({ "system.attempts": 0, "system.alert": "none" });
}

/**
 * Prompt for a system operation against a host/node (SR2E p.166–168).
 * @param {Actor} actor
 * @returns {Promise<object|null>}
 */
async function promptSystemOperationOptions(actor) {
  // Candidate hosts: a targeted host token first, then all host actors.
  const targeted = targetTokens().map(t => t.actor).filter(a => a?.type === "host");
  // The host a jackpoint session points at comes first (docs/archive/plans/PLAN-matrix-jackpoints.md).
  const viaJackpoint = sessionHost(actor);
  // VR2.0: the host of the live session (its tally) comes first of all.
  let viaSession = null;
  try { viaSession = liveSession(actor)?.hostUuid ? fromUuidSync(liveSession(actor).hostUuid) : null; } catch (e) { /* gone */ }
  const hosts = [...new Set([...(viaSession?.type === "host" ? [viaSession] : []), ...(viaJackpoint ? [viaJackpoint] : []), ...targeted, ...game.actors.filter(a => a.type === "host")])];
  if (!hosts.length) {
    ui.notifications.warn("No host/node actors exist. Create a Host actor (the GM maps the system).");
    return null;
  }

  const hostOptions = hosts.map(h => {
    const code = game.i18n.localize(CONFIG.SR2E.securityCodes[h.system.securityCode]?.label ?? h.system.securityCode);
    return `<option value="${h.id}">${foundry.utils.escapeHTML(h.name)} (${code}-${h.system.systemRating})</option>`;
  }).join("");

  const vr2 = isVR2();
  // A command set's tests run from its own card (part 6c), never from this list.
  const ops = vr2 ? Object.fromEntries(Object.entries(CONFIG.SR2E.vr2SystemOperations).filter(([k]) => k !== "commandSet")) : CONFIG.SR2E.systemOperations;
  // Part 7a: under grid topology, each operation lists only the places it can reach from where the decker is (p.14–30).
  const topo = vr2 && topologyOn() && actor.system.vr2Conn ? (() => {
    const t = topoSnapshot(), at = currentPlace(actor)?.uuid ?? null, jack = connJackpoint(actor), known = knownPlaces(actor), mapped = mappedHubs(actor);
    const ok = {}, why = {};
    for (const k of Object.keys(ops)) {
      ok[k] = []; why[k] = [];
      for (const h of hosts) {
        const r = reachable({ at, op: k, target: h.uuid, topo: t, jack, known, gm: game.user.isGM, mapped, sat: satOf(actor) });
        if (r.ok) ok[k].push(h.id); else why[k].push(`${h.name}: ${r.why}`);
      }
    }
    return { ok, why, first: Object.keys(ops).find(k => ok[k].length) ?? null };
  })() : null;
  const opOptions = Object.entries(ops).map(([k, op]) =>
    `<option value="${k}" ${topo?.first === k ? "selected" : ""}>${game.i18n.localize(op.label)}${vr2 ? ` (${CONFIG.SR2E.vr2Subsystems[op.subsystem] ?? "targeted subsystem"}, ${op.utility})` : ""}</option>`).join("");

  const hackingMax = actor.system.dicePools?.hacking?.max ?? 0;

  let result = null;
  const action = await foundry.applications.api.DialogV2.wait({
    window: { title: "System Operation" },
    rejectClose: false,
    content: `<div>
      <div class="form-group">
        <label>Target Node:</label>
        <select name="host">${hostOptions}</select>
      </div>
      <div class="form-group">
        <label>Operation:</label>
        <select name="operation">${opOptions}</select>
      </div>
      ${topo ? `<p class="sr2e-topo-none" style="display:none;color:#c44;font-size:11px;">Nothing this operation can reach from where you are (VR2.0 p.29–30).</p>
        ${game.user.isGM ? `<details><summary style="font-size:11px;">Why not? (GM)</summary><div class="sr2e-topo-why" style="font-size:11px;color:#aaa1c0;"></div></details>` : ""}` : ""}
      ${vr2 ? `<div class="form-group"><label title="Locate Access Node (VR2.0 p.114): the decker's stated goal sets the TN">Goal <span style="color:#958ba8;font-size:10px;">(Locate Access Node)</span>:</label>
        <select name="goal"><option value="1">vague (+1)</option><option value="0" selected>more specific (+0)</option><option value="-1">definite (−1)</option></select></div>` : ""}
      ${vr2 ? `<div class="form-group"><label>Targeted subsystem <span style="color:#958ba8;font-size:10px;">(Analyze Subsystem, Disinfect, Defuse)</span>:</label>
        <select name="subsystem">${["access", "control", "index", "files", "slave"].map(k => `<option value="${k}" ${k === "files" ? "selected" : ""}>${CONFIG.SR2E.vr2Subsystems[k]}</option>`).join("")}</select></div>
      <div class="form-group"><label title="How long the decker waits: the host's Security Value rises +1 (10 s+), +2 (1 min+), +4 (1 h+), +1 per 12 h more (VR2.0 p.117)">Waiting period <span style="color:#958ba8;font-size:10px;">(Null Operation)</span>:</label>
        <input type="number" name="wait" value="0" min="0" style="width:60px;text-align:center;">
        <select name="waitUnit"><option value="1">seconds</option><option value="60" selected>minutes</option><option value="3600">hours</option></select></div>
      ${game.user.isGM ? `<div class="form-group"><label title="The GM may roll a Null Operation secretly for the decker: every message goes to the GMs only (p.117)">Roll it secretly <span style="color:#958ba8;font-size:10px;">(Null Operation, GM)</span>:</label>
        <input type="checkbox" name="secret"></div>` : ""}` : ""}
      <div style="font-size:11px;color:#aaa1c0;padding:0 4px 6px;">
        ${vr2 ? `Computer Test vs the subsystem rating less the utility; the host rolls its Security Value
        against your Detection Factor, and you need more successes. Its successes go on the security tally (VR2.0 p.19).`
        : `Computer Test vs the node's System Rating; beat the Security Code in successes
        (Blue 1 · Green 2 · Orange 3 · Red 4). Each retry adds +2 TN.`}
      </div>
      <div class="form-group">
        <label>Hacking Pool dice <span style="color:#958ba8;font-size:10px;">(max ${hackingMax})</span>:</label>
        <input type="number" name="hacking" value="0" min="0" max="${hackingMax}" style="width:52px;text-align:center;" autofocus>
      </div>
      ${actor.system.karma?.pool > 0 ? `
      <div class="form-group">
        <label>Karma dice <span style="color:#958ba8;font-size:10px;">(pool ${actor.system.karma.pool})</span>:</label>
        <input type="number" name="karma_dice" value="0" min="0" max="${actor.system.karma.pool}" style="width:52px;text-align:center;">
      </div>` : ""}
      ${vr2 && utilityOptionsOn() ? `<div class="form-group"><label title="The utility's DINAB option runs it with its own skill: a Free Action, no pools or Karma (VR2.0 p.103)">Run by DINAB:</label>
        <input type="checkbox" name="dinab"></div>` : ""}
      ${miscDiceHTML()}
    </div>`,
    buttons: [
      {
        action: "run", label: "Run", default: true,
        callback: (event, button) => {
          const f = button.form.elements;
          result = {
            hostId:    f.host?.value ?? null,
            operation: f.operation?.value ?? null,
            subsystem: f.subsystem?.value ?? null,
            hacking:   Math.max(0, parseInt(f.hacking?.value) || 0),
            karmaDice: Math.max(0, parseInt(f.karma_dice?.value) || 0),
            dinab:     !!f.dinab?.checked,
            waitSeconds: Math.max(0, Number(f.wait?.value) || 0) * (Number(f.waitUnit?.value) || 1),
            waitLabel: `${Math.max(0, Number(f.wait?.value) || 0)} ${f.waitUnit?.selectedOptions?.[0]?.text ?? ""}`.trim(),
            secret:    !!f.secret?.checked,
            goal:      Number(f.goal?.value) || 0,
            ...readMiscDice(button.form)
          };
        }
      },
      { action: "cancel", label: "SR2E.Dialog.Cancel" }
    ],
    // Part 7a: re-filter the targets whenever the operation changes.
    render: topo ? (event, dialog) => {
      const root = dialog.element, opSel = root.querySelector('select[name="operation"]'), hostSel = root.querySelector('select[name="host"]');
      const sync = () => {
        const ok = new Set(topo.ok[opSel.value] ?? []);
        for (const o of hostSel.options) { o.hidden = o.disabled = !ok.has(o.value); }
        if (!ok.has(hostSel.value)) hostSel.value = [...hostSel.options].find(o => !o.disabled)?.value ?? "";
        root.querySelector(".sr2e-topo-none").style.display = ok.size ? "none" : "";
        const w = root.querySelector(".sr2e-topo-why");
        if (w) w.innerHTML = (topo.why[opSel.value] ?? []).map(t => foundry.utils.escapeHTML(t)).join("<br>") || "—";
      };
      opSel.addEventListener("change", sync);
      sync();
    } : undefined
  });
  if (action !== "run" || !result) return null;
  result.host = hosts.find(h => h.id === result.hostId) ?? null;
  return result;
}

/**
 * Run a system operation from the decker sheet.
 * @this {ApplicationV2}
 */
async function onSystemOperation(event, target) {
  event.preventDefault();
  const actor = this.document;
  const opts = await promptSystemOperationOptions(actor);
  if (!opts || !opts.host) return;
  const nul = opts.operation === "nullOp";
  return actor.rollSystemOperation(opts.host, opts.operation, {
    hacking: opts.hacking, karmaDice: opts.karmaDice, subsystem: opts.subsystem, dinab: opts.dinab, goal: opts.goal,
    miscDice: opts.miscDice, miscLabel: opts.miscLabel,
    ...(nul ? { svMod: nullInactivityMod(opts.waitSeconds), waited: opts.waitLabel, secret: opts.secret } : {})
  });
}

/**
 * Roll a program action.
 * @this {ApplicationV2}
 */
async function onRollProgram(event, target) {
  event.preventDefault();
  const itemId = target.closest("[data-item-id]")?.dataset.itemId;
  const item = this.document.items.get(itemId);
  if (!item) return;
  // Karma dice are capped at the program rating (= base dice in use)
  const opts = await promptRollOptions(this.document, { baseDice: item.system.rating ?? 0 });
  if (opts === null) return;
  return item.roll({ targetNumber: opts.tn, poolDice: opts.poolDice, karmaDice: opts.karmaDice, miscDice: opts.miscDice, miscLabel: opts.miscLabel });
}

/**
 * Toggle equip/install state for an item.
 * @this {ApplicationV2}
 */
async function onToggleEquip(event, target) {
  event.preventDefault();
  const itemId = target.closest("[data-item-id]")?.dataset.itemId;
  const item = this.document.items.get(itemId);
  if (!item) return;
  // A cyberdeck you equip is the deck you use: equipping activates it (and switches any
  // other deck off), unequipping deactivates it — the Matrix tab follows the active deck.
  if (item.type === "gear" && item.system.category === "cyberdeck") return setDeckActive(this.document, item, !item.system.equipped);
  const usesInstalled = item.type === "cyberware" || item.type === "bioware";
  const field = usesInstalled ? "system.installed" :
                item.type === "program" ? "system.loaded" : "system.equipped";
  const currentValue = usesInstalled ? item.system.installed :
                       item.type === "program" ? item.system.loaded : item.system.equipped;
  const update = { [field]: !currentValue };
  // Pulling a cranial deck out of your head must also switch it off — an
  // uninstalled C2 is ignored by the deck snapshot, so leaving it "active" would
  // hold the single active-deck slot hostage and leave the Matrix tab dead.
  if (item.type === "cyberware" && item.system.cranialDeck && currentValue) {
    update["system.deck.active"] = false;
  }
  // Installing or removing an implant changes Essence, which an eye-accessory fit checks
  // inside the money queue: on a character it lands in that queue too, toggling the live item.
  const actor = this.document;
  if (!usesInstalled || actor.type !== "character") return item.update(update);
  return moneyQueue(actor, () => actor.items.get(itemId)?.update({ ...update, [field]: !actor.items.get(itemId).system.installed }), "install toggle");
}

/**
 * Activate / deactivate a triggered bioware implant (Adrenal Pump, Pain Editor).
 * While active, the implant's attribute mods apply; the GM/player tracks the
 * duration and crash effects by hand (Shadowtech p.19/26).
 */
async function onToggleBioActive(event, target) {
  event.preventDefault();
  const itemId = target.closest("[data-item-id]")?.dataset.itemId;
  const item = this.document.items.get(itemId);
  if (!item || item.type !== "bioware") return;
  if (!item.system.active && !implantsWork(this.document)) {
    return ui.notifications.warn("Kamikaze has burned out this character's implants — they no longer function (Shadowtech p.99).");
  }
  if (!item.system.active && !workingImplant(this.document, item)) {
    return ui.notifications.warn(`${item.name} is too badly damaged to work (Serious or worse, Shadowtech p.6).`);
  }
  return item.update({ "system.active": !item.system.active });
}

/**
 * Slot / un-slot a skillsoft (SR2E p.248). Slotting is gated by skillsoft
 * capacity: one slot per installed chipjack, and ActiveSofts additionally need
 * an installed Skillwires system. Un-slotting is always allowed.
 * @this {ApplicationV2}
 */
async function onToggleSlot(event, target) {
  event.preventDefault();
  const itemId = target.closest("[data-item-id]")?.dataset.itemId;
  const actor = this.document;
  const soft = actor.items.get(itemId);
  if (!soft) return;
  const slotting = !soft.system.slotted;
  if (slotting) {
    const cap = actor.system.skillsoft ?? {};
    const rating = Math.max(0, soft.system.rating || 0);
    // An encephalon runs a vehicle activesoft while rigging (Rigger 2 p.17) or a Computer one for decking (VR2.0 p.19)
    // without skillwires; preparation decides when it applies.
    const skill = String(soft.system.grantedSkill ?? "").trim();
    const viaEnc = cap.encephalon && ((isRigger2() && isVehicleSkillName(skill)) || (isVR2() && skill.toLowerCase() === "computer"));
    if (soft.system.grantedSkillCategory === "active" && !viaEnc) {
      const wires = cap.skillwiresRating ?? 0;
      if (wires <= 0) {
        ui.notifications.warn("ActiveSofts require an installed Skillwires system.");
        return;
      }
      if ((cap.activeUsed ?? 0) + rating > wires) {
        ui.notifications.warn(`Exceeds Skillwire Rating budget: ${(cap.activeUsed ?? 0) + rating} of ${wires} total ActiveSoft rating in use.`);
        return;
      }
    } else if (soft.system.grantedSkillCategory !== "active" && !cap.knowAccess) {
      // Don't name only the three core implants: a sourcebook reader (a
      // Shadowtech Softlink) also qualifies, and a player wearing one was told
      // by this exact message to go buy a chipjack.
      ui.notifications.warn("Know/LinguaSofts need an access port — install a chipjack, datajack, headware memory, or another implant that reads chips.");
      return;
    }
  }
  return soft.update({ "system.slotted": slotting });
}

/**
 * Edit an item (open its sheet).
 * @this {ApplicationV2}
 */
async function onEditItem(event, target) {
  event.preventDefault();
  const itemId = target.closest("[data-item-id]")?.dataset.itemId;
  const item = this.document.items.get(itemId);
  if (item) item.sheet.render(true);
}

/**
 * Delete an item with confirmation.
 * @this {ApplicationV2}
 */
async function onDeleteItem(event, target) {
  event.preventDefault();
  const itemId = target.closest("[data-item-id]")?.dataset.itemId;
  const item = this.document.items.get(itemId);
  if (!item) return;

  // The innate Unarmed Strike is part of every character (SR2E p.100–101) and
  // must not be removed — the sheet hides its delete control, this guards
  // other paths.
  if (item.name === "Unarmed Strike") {
    return ui.notifications.info("Unarmed Strike is innate and can't be deleted.");
  }

  const needsConfirm = game.settings.get("sr2e", "confirmDelete");
  if (needsConfirm) {
    const confirmed = await foundry.applications.api.DialogV2.confirm({
      window: { title: `Delete ${item.name}?` },
      content: `<p>Are you sure you want to delete <strong>${item.name}</strong>?</p>`
    });
    if (!confirmed) return;
  }

  // A character's items are deleted inside its money queue, re-fetched, so a delete
  // can't land between another entry's write and its charge.
  const actor = this.document;
  if (actor.type !== "character") return item.delete();
  return moneyQueue(actor, async () => {
    const live = actor.items.get(itemId);
    if (!live) return null;
    if (unfinishedCymImplant(actor, live)) { ui.notifications.warn(`${live.name} belongs to an unfinished cybermantic operation: finish or cancel it first.`); return null; }
    return live.delete();
  }, "delete");
}

/**
 * Sell an item back: refund what was paid for it (flags.sr2e.paid, recorded by
 * the auto-charge on drop) — or the current street price when it was never
 * auto-purchased — then delete the item.
 * @this {ApplicationV2}
 */
/**
 * Use / show an adept power. Passive powers (attribute/dice bonuses) apply
 * automatically through derived data; clicking posts the power's rules to chat
 * so the player knows what it does and how to invoke it (e.g. Killing Hands is
 * a checkbox on the unarmed-attack dialog).
 * @this {ApplicationV2}
 */
async function onUsePower(event, target) {
  event.preventDefault();
  const itemId = target.closest("[data-item-id]")?.dataset.itemId;
  const power = this.document.items.get(itemId);
  if (!power) return;
  // Shared with hotbar roll() so a dropped power posts the same card.
  return power._displayPowerCard();
}

/**
 * Activate (or deactivate) a cyberdeck gear item. Exactly one deck is active at
 * a time: this one toggles, every OTHER deck is switched off — in one batch so
 * there's no window with two active. The active deck's specs snapshot onto
 * system.cyberdeck.* (CharacterData._snapshotActiveDeck) and drive the Matrix
 * tab. Deactivating the last one falls back to the manual cyberdeck fields.
 */
async function onActivateDeck(event, target) {
  event.preventDefault();
  const actor = this.document;
  const itemId = target.closest("[data-item-id]")?.dataset.itemId;
  const deck = actor.items.get(itemId);
  // A deck is either a gear cyberdeck or an implanted cranial deck ("C2",
  // Matrixware — Shadowtech p.54). Only ONE may be active at a time across both.
  // A cranial deck must be INSTALLED to count: the actor's deck snapshot ignores
  // an uninstalled C2, so letting one "activate" would silently switch off the
  // decker's real deck and leave the Matrix tab dead.
  const isDeck = (i) => (i.type === "gear" && i.system.category === "cyberdeck") ||
                        (i.type === "cyberware" && i.system.cranialDeck && workingImplant(actor, i));
  if (!deck || !isDeck(deck)) return;
  return setDeckActive(actor, deck, !deck.system.deck?.active);
}

/**
 * Make `deck` the active cyberdeck (or switch it off). Exactly one deck is active: every
 * other one goes off in the same batch. A gear deck is equipped with it (GitHub #22).
 */
function setDeckActive(actor, deck, on) {
  const isDeck = (i) => (i.type === "gear" && i.system.category === "cyberdeck") ||
                        (i.type === "cyberware" && i.system.cranialDeck && workingImplant(actor, i));
  const updates = actor.items.filter(isDeck).filter(i => i.id !== deck.id && i.system.deck?.active && on)
    .map(i => ({ _id: i.id, "system.deck.active": false }));
  updates.push({ _id: deck.id, "system.deck.active": on, ...(deck.type === "gear" ? { "system.equipped": on } : {}) });
  return actor.updateEmbeddedDocuments("Item", updates);
}

async function onSellItem(event, target) {
  event.preventDefault();
  const actor = this.document;
  const itemId = target.closest("[data-item-id]")?.dataset.itemId;
  const item = actor.items.get(itemId);
  if (!item) return;

  // The innate Unarmed Strike isn't property — it can't be sold.
  if (item.name === "Unarmed Strike") {
    return ui.notifications.info("Unarmed Strike is innate and can't be sold.");
  }

  // The GM's sale mode (RULINGS R6): refund what was paid (ammo and drugs in proportion to what's left), or a
  // fence's percentage of the list value (p.188), the seller picking the agreed step.
  const mode = (() => { try { return game.settings.get("sr2e", "saleMode"); } catch (e) { return "refund"; } })();
  let pct = 30;
  if (mode === "fence") {
    const { FENCE_STEPS, itemListValue } = await import("../rules/sr2e-rules.mjs");
    const list = itemListValue(item, [...actor.items]);
    const chosen = await foundry.applications.api.DialogV2.prompt({
      window: { title: `Sell ${item.name} to a fence` }, rejectClose: false,
      content: `<p>A fence pays 30% of the list value (${list.toLocaleString("en-US")}¥), 5% more or less per extra Negotiation success, between 10% and 50% (SR2E p.188).</p>
        <div class="form-group"><label>Agreed:</label><select name="pct">${FENCE_STEPS.map(p => `<option value="${p}"${p === 30 ? " selected" : ""}>${p}% — ${Math.floor(list * p / 100).toLocaleString("en-US")}¥</option>`).join("")}</select></div>`,
      ok: { label: "Sell", callback: (e, button) => Number(button.form.elements.pct.value) }
    });
    if (!chosen) return;
    pct = chosen;
  }
  // The live documents (the ware context finds the item among them).
  const quote = (it) => saleQuoteOf(it, { mode, pct, items: [...actor.items] });
  const { price, note } = quote(item);
  if (price == null) return ui.notifications.warn("A fence pays 10–50%, in steps of 5 (p.188).");
  const confirmed = mode === "fence" || await foundry.applications.api.DialogV2.confirm({
    window: { title: `Sell ${item.name}?` },
    content: `<p>Sell <strong>${foundry.utils.escapeHTML(item.name)}</strong> for <strong>${price}¥</strong>${note}? The item will be removed.</p>`
  });
  if (!confirmed) return;

  // After the dialog, the sale is ONE money-queue entry: re-read the item and its quote
  // (a purchase, reprice or consumption may have settled meanwhile), delete, credit.
  // A second dialog (double tap, or phone + computer) must not pay again.
  const backup = await moneyQueue(actor, async () => {
    const live = actor.items.get(itemId);
    if (!live) return null;
    if (unfinishedCymImplant(actor, live)) { ui.notifications.warn(`${live.name} belongs to an unfinished cybermantic operation: finish or cancel it first.`); return null; }
    const liveMode = (() => { try { return game.settings.get("sr2e", "saleMode"); } catch (e) { return "refund"; } })();
    if (liveMode !== mode || quote(live).price !== price) {
      ui.notifications.warn(`${live.name} changed while you were deciding — sell it again to see the new price.`);
      return null;
    }
    const snap = live.toObject();
    if (!(await deleted(actor, live.delete(), [itemId], "sell: delete"))) {
      if (actor.items.has(itemId)) ui.notifications.warn(`Couldn't sell ${live.name} — it is still on ${actor.name}.`);
      return null;
    }
    if (await adjustNuyen(actor, price)) return snap;
    const back = await created(actor, actor.createEmbeddedDocuments("Item", [snap], { keepId: true, sr2eNoCharge: true }), 1, "sell: restore");
    if (back) ui.notifications.warn(`Couldn't pay for ${snap.name}, so it was put back on ${actor.name}.`);
    else ui.notifications.error(`${snap.name} was removed but the ${price}¥ wasn't paid, and it couldn't be put back. Add ${price}¥ to ${actor.name} by hand.`, { permanent: true });
    return null;
  }, "sell");
  if (!backup) return;
  ChatMessage.create({
    speaker: ChatMessage.getSpeaker({ actor }),
    content: `<strong>${foundry.utils.escapeHTML(actor.name)}</strong> sells <strong>${foundry.utils.escapeHTML(backup.name)}</strong> for <strong>${price}¥</strong>.`
  });
}

/**
 * Spend a single-use focus (Grimoire fetish focus): post a chat note and remove
 * the item. Re-add/buy another to use it again.
 * @this {ApplicationV2}
 */
async function onSpendFocus(event, target) {
  event.preventDefault();
  const itemId = target.closest("[data-item-id]")?.dataset.itemId;
  const item = this.document.items.get(itemId);
  if (!item) return;
  await ChatMessage.create({
    speaker: ChatMessage.getSpeaker({ actor: this.document }),
    content: `<div class="sr2e-focus-spent"><strong>${this.document.name}</strong> spends a single-use focus: <em>${item.name}</em> (Force ${item.system.force ?? 1}).</div>`
  });
  return item.delete();
}

/**
 * Add a new item of a given type.
 * Respects data-category on the button for categorised item types (e.g. skills).
 * @this {ApplicationV2}
 */
async function onAddItem(event, target) {
  event.preventDefault();
  const type = target.dataset.type;
  const category = target.dataset.category; // e.g. "build_repair" for B/R skill buttons
  const name = `New ${type.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase())}`;
  const itemData = { name, type };
  // Pass the initial category into system data so the item lands in the right section.
  if (category) itemData.system = { category };
  // Knowledge and Language skills are Intelligence-linked (SR2E p.74).
  if (type === "skill" && (category === "knowledge" || category === "language")) itemData.system.linkedAttribute = "intelligence";
  // Let an "Add Enemy" button seed contactType=enemy so it lands in the Enemies list.
  const contactType = target.dataset.contactType;
  if (contactType) itemData.system = { ...(itemData.system ?? {}), contactType };
  return this.document.createEmbeddedDocuments("Item", [itemData]);
}

/** Terrain <option> list for vehicle dialogs (default normal). */
function terrainOptions(selected = "normal") {
  return Object.entries(CONFIG.SR2E.vehicleTerrains)
    .map(([k, label]) => `<option value="${k}" ${k === selected ? "selected" : ""}>${game.i18n.localize(label)}</option>`)
    .join("");
}

/**
 * Prompt for ramming options (SR2E p.107). Opposing vehicle stats are
 * pre-filled from a targeted vehicle token when one is selected.
 * @returns {Promise<{opp:object, terrain:string, poolDice:object, karmaDice:number}|null>}
 */
async function promptRamOptions(actor, myVehicle) {
  // Pre-fill from a targeted token whose actor is a vehicle
  const targetActor = firstTarget()?.actor;
  const tv = targetActor?.type === "vehicle" ? targetActor : null;
  const oppName = tv?.name ?? "";
  const oBody = tv?.system?.body ?? 2;
  const oArmor = tv?.system?.effectiveArmor ?? 0;
  const oHand = tv?.system?.effectiveHandling ?? 3;

  // Control Pool capped at the skill in use (p.85).
  const controlAvail = isPoolClient(actor) ? Math.min(actor.system.dicePools?.control?.value ?? 0, actor._vehicleSkill(myVehicle).cap) : 0;

  let result = null;
  const action = await foundry.applications.api.DialogV2.wait({
    window: { title: `Ram with ${myVehicle.name}` },
    rejectClose: false,
    content: `<div>
      ${tv ? `<p class="hint" style="margin:0 0 4px;">🎯 Target: <strong>${foundry.utils.escapeHTML(oppName)}</strong></p>` : ""}
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px 12px;">
        <div class="form-group" style="margin:2px 0;"><label>Opp. Name:</label>
          <input type="text" name="oppName" value="${foundry.utils.escapeHTML(oppName)}" placeholder="other vehicle"></div>
        <div class="form-group" style="margin:2px 0;"><label>Opp. Body:</label>
          <input type="number" name="oBody" value="${oBody}" min="1" style="width:52px;text-align:center;"></div>
        <div class="form-group" style="margin:2px 0;"><label>Opp. Armor:</label>
          <input type="number" name="oArmor" value="${oArmor}" min="0" style="width:52px;text-align:center;"></div>
        <div class="form-group" style="margin:2px 0;"><label>Opp. Handling:</label>
          <input type="number" name="oHand" value="${oHand}" min="0" style="width:52px;text-align:center;"></div>
        <div class="form-group" style="margin:2px 0;"><label>Terrain:</label>
          <select name="terrain">${terrainOptions()}</select></div>
      </div>
      ${controlAvail > 0 ? `
      <div class="form-group" style="margin:3px 0;"><label style="font-size:12px;">Control Pool
        <span style="color:#958ba8;font-size:10px;">(${controlAvail} left)</span></label>
        <input type="number" name="pool_control" value="0" min="0" max="${controlAvail}" style="width:52px;text-align:center;"></div>` : ""}
      <p style="margin:4px 0 0;font-size:10px;color:#aaa1c0;">
        Both vehicles roll (Skill + Body + ½ Armor − Handling) vs (the other's Body + ½ Armor − terrain); the other
        driver (or the GM) rolls on the card. Fewer successes must make a Crash Test; a tie, no crash (SR2E p.107).</p>
    </div>`,
    buttons: [
      { action: "ram", label: "Ram", default: true, callback: (event, button) => {
        const f = button.form.elements;
        const control = Math.max(0, Math.min(parseInt(f.pool_control?.value) || 0, controlAvail));
        result = {
          opp: {
            name: f.oppName?.value || (tv?.name ?? ""),
            body: parseInt(f.oBody?.value) || 1,
            armor: parseInt(f.oArmor?.value) || 0,
            handling: parseInt(f.oHand?.value) || 0,
            actor: tv
          },
          terrain: f.terrain?.value ?? "normal",
          poolDice: control > 0 ? { control } : {}
        };
      }},
      { action: "cancel", label: "SR2E.Dialog.Cancel" }
    ]
  });
  return (action === "ram" && result) ? result : null;
}

/**
 * Prompt for escape-test options (SR2E p.107).
 * @returns {Promise<{fleeingSuccesses, pursuerSuccesses, intelligence, terrain}|null>}
 */
async function promptEscapeOptions(actor) {
  const esc = foundry.utils.escapeHTML;
  // This round's Position Test results (p.107 compares them); their live successes count Karma rerolls.
  const c = game.combat;
  const cards = game.messages.filter(m => {
    const r = m.flags?.sr2e?.positionResult;
    return r && (c?.started ? r.combatId === c.id && r.round === c.round : true);
  }).slice(-12).reverse();
  const live = (m) => { const r = m.flags.sr2e.positionResult; return liveCastSuccesses(r.testMessageId, r.successes); };
  const label = (m) => { const r = m.flags.sr2e.positionResult;
    return `${esc(fromUuidSync(r.vehicleUuid)?.name ?? "vehicle")} (${esc(fromUuidSync(r.driverUuid)?.name ?? "?")}): ${live(m)}`; };
  const pick = (name, title) => cards.length
    ? `<select name="${name}" title="${title}">${cards.map(m => `<option value="${m.id}">${label(m)}</option>`).join("")}</select>`
    : `<input type="number" name="${name}" value="0" min="0" style="width:52px;text-align:center;" title="${title}">`;
  let result = null;
  const action = await foundry.applications.api.DialogV2.wait({
    window: { title: "Escape Test (pursuer)" },
    rejectClose: false,
    content: `<div>
      ${cards.length ? "" : `<p class="hint" style="margin:0 0 4px;">No Position Test cards this round: enter the successes.</p>`}
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px 12px;">
        <div class="form-group" style="margin:2px 0;"><label>Fleeing:</label>${pick("flee", "The FLEEING vehicle's Position Test")}</div>
        <div class="form-group" style="margin:2px 0;"><label>Pursuing:</label>${pick("pursue", "The PURSUING vehicle's Position Test")}</div>
        <div class="form-group" style="margin:2px 0;"><label>Spotter Intelligence:</label>
          <input type="number" name="int" value="${actor.system.intelligence?.value ?? 1}" min="1" style="width:52px;text-align:center;"
                 title="Highest Intelligence among characters who could see the fleeing vehicle"></div>
        <div class="form-group" style="margin:2px 0;"><label>Terrain:</label>
          <select name="terrain">${terrainOptions()}</select></div>
      </div>
      <p style="margin:4px 0 0;font-size:10px;color:#aaa1c0;">
        If the pursuer matched/beat the fleeing successes, escape auto-fails. Otherwise roll
        Intelligence vs (net + terrain); no success = escape (SR2E p.107).</p>
    </div>`,
    buttons: [
      { action: "go", label: "Resolve", default: true, callback: (event, button) => {
        const f = button.form.elements;
        const val = (name) => cards.length ? live(game.messages.get(f[name].value)) : (parseInt(f[name]?.value) || 0);
        result = { fleeingSuccesses: val("flee"), pursuerSuccesses: val("pursue"),
          intelligence: parseInt(f.int?.value) || 1, terrain: f.terrain?.value ?? "normal" };
      }},
      { action: "cancel", label: "SR2E.Dialog.Cancel" }
    ]
  });
  return (action === "go" && result) ? result : null;
}

/**
 * Vehicle test options (SR2E p.105–107, p.183) with a live TN: Handling Tests (out of combat) take the Vehicle
 * Operation Table, incl. −2 × VCR only while rigged into this vehicle; Position and Crash Tests take their terrain
 * tables; all take the vehicle damage modifier and defaulting. Control Pool is capped at the skill in use (p.85).
 * @param {Actor} actor   - The driving character.
 * @param {Actor} vehicle - The vehicle actor.
 * @param {object} [preset] - { testType } to open on a given test (the Crash Test button).
 */
export async function promptVehicleTestOptions(actor, vehicle, preset = {}) {
  const esc = foundry.utils.escapeHTML;
  const handling  = vehicle.system.effectiveHandling ?? 3;
  const damageMod = vehicle.system.damageTnMod ?? 0;
  const sk = actor._vehicleSkill(vehicle);
  const vcr = actor.system.vehicleControlRig ?? 0;
  const riggedIn = riggedInto(actor, vehicle);
  const skillLabel = sk.defaulted ? `${sk.dice}${sk.note}` : `${sk.dice}`;
  // Spent only on the pool's own client (its player's, else the GM's): one writer per pool.
  const controlAvail = isPoolClient(actor) ? (actor.system.dicePools?.control?.value ?? 0) : 0;
  const controlCap   = Math.min(controlAvail, sk.cap);
  // Under Rigger 2 the Driving Test replaces the Handling Test and the chase panel's Positioning the Position Test
  // (Part 3a); the Crash Test stays core until Part 3b.
  const r2 = (await import("../vehicle-mode.mjs")).isRigger2();
  const type0 = preset.testType ?? (r2 ? "crash" : "handling");

  const readOp = (root) => ({
    complex: !!root.querySelector("[name=opComplex]")?.checked,
    unfamiliar: root.querySelector("[name=opUnfamiliar]")?.value ?? "",
    size: root.querySelector("[name=opSize]")?.value ?? "",
    conditions: root.querySelector("[name=opConditions]")?.value ?? ""
  });
  const sitMod = (type, terrain, op) => type === "handling"
    ? vehicleOperationMod({ ...op, vcr, riggedIn }).mod
    : (CONFIG.SR2E.vehicleTerrainMods[type]?.[terrain] ?? 0);

  let hookId = Hooks.on("renderDialogV2", (app, html) => {
    const root = (html instanceof Element) ? html : document;
    const typeSel = root.querySelector("#sr2e-vt-type");
    if (!typeSel) return;
    Hooks.off("renderDialogV2", hookId);
    const update = () => {
      const t = typeSel.value;
      root.querySelector("#sr2e-vt-op").style.display = t === "handling" ? "" : "none";
      root.querySelector("#sr2e-vt-terrain-row").style.display = t === "handling" ? "none" : "";
      const m = sitMod(t, root.querySelector("#sr2e-vt-terrain")?.value ?? "normal", readOp(root));
      root.querySelector("#sr2e-vt-sit").textContent = m >= 0 ? `+${m}` : `${m}`;
      root.querySelector("#sr2e-vt-sit-label").textContent = t === "handling" ? "Vehicle Operation (p.183):" : "Terrain:";
      const o = parseInt(root.querySelector("#sr2e-vt-other")?.value) || 0;
      root.querySelector("#sr2e-vt-tn").textContent = Math.max(2, handling + m + damageMod + o + sk.penalty);
    };
    root.querySelectorAll("select, input").forEach(el => el.addEventListener(el.tagName === "INPUT" ? "input" : "change", update));
    update();
    attachPoolValidation(root);
  });

  const sel = (name, opts) => `<select name="${name}">${opts.map(([v, l]) => `<option value="${v}">${l}</option>`).join("")}</select>`;
  const controlHTML = controlCap > 0 ? `
    <hr style="margin:8px 0 6px;">
    <div class="form-group" style="margin:3px 0;">
      <label style="font-size:12px;flex:1;">Control Pool
        <span style="color:#aaa1c0;font-size:10px;">(${controlAvail} left, max ${controlCap})</span></label>
      <input type="number" name="pool_control" value="0" min="0" max="${controlCap}" data-pool-key="control" data-pool-cap="${controlCap}"
             style="width:52px;text-align:center;">
    </div>` : "";

  let rollResult = null;
  const action = await foundry.applications.api.DialogV2.wait({
    window: { title: `Vehicle Test: ${vehicle.name}` },
    rejectClose: false,
    content: `<div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px 12px;">
        <div class="form-group" style="margin:2px 0;"><label>Test:</label>
          <select id="sr2e-vt-type" name="testType">
            ${r2 ? "" : `<option value="handling" ${type0 === "handling" ? "selected" : ""} title="Out of combat (p.183)">Handling Test</option>`}
            ${r2 ? "" : `<option value="position" ${type0 === "position" ? "selected" : ""}>Position Test</option>`}
            <option value="crash" ${type0 === "crash" ? "selected" : ""}>Crash Test</option>
          </select></div>
        <div class="form-group" id="sr2e-vt-terrain-row" style="margin:2px 0;"><label>Terrain:</label>
          <select id="sr2e-vt-terrain" name="terrain">${terrainOptions()}</select></div>
        <div class="form-group" style="margin:2px 0;"><label>Other Mod:</label>
          <input type="number" id="sr2e-vt-other" name="otherMod" value="0" style="width:52px;text-align:center;"></div>
      </div>
      <div id="sr2e-vt-op" style="display:grid;grid-template-columns:1fr 1fr;gap:4px 12px;margin-top:4px;">
        <label style="font-size:12px;"><input type="checkbox" name="opComplex"> Complex controls (+1)</label>
        <div class="form-group" style="margin:2px 0;"><label>Unfamiliar:</label>${sel("opUnfamiliar", [["", "No"], ["calm", "Non-stressful (+1)"], ["stress", "Stressful (+3)"]])}</div>
        <div class="form-group" style="margin:2px 0;"><label>Size of type:</label>${sel("opSize", [["", "Normal"], ["large", "Large (+2)"], ["veryLarge", "Very large (+3)"]])}</div>
        <div class="form-group" style="margin:2px 0;"><label>Conditions:</label>${sel("opConditions", [["", "Normal"], ["bad", "Bad (+2)"], ["terrible", "Terrible (+4)"]])}</div>
        ${vcr ? `<p style="grid-column:1/-1;margin:0;font-size:10px;color:#aaa1c0;">Rigger in control −${2 * vcr}: ${riggedIn ? "applied (rigged into this vehicle)" : "only while jacked in and controlling this vehicle"}.</p>` : ""}
      </div>
      <div style="margin:6px 0 4px;background:rgba(0,0,0,0.15);border-radius:4px;padding:6px 8px;font-size:11px;">
        <table style="width:100%;border-collapse:collapse;">
          <tr><td style="color:#aaa1c0;">Dice (${esc(skillLabel)}):</td><td style="text-align:right;">${sk.dice}</td></tr>
          <tr><td style="color:#aaa1c0;">Handling:</td><td style="text-align:right;">${handling}</td></tr>
          <tr><td id="sr2e-vt-sit-label" style="color:#aaa1c0;">Terrain:</td><td id="sr2e-vt-sit" style="text-align:right;">+0</td></tr>
          ${damageMod ? `<tr><td style="color:#c84;">Vehicle damage (${vehicle.system.damageLevel}):</td><td style="text-align:right;">+${damageMod}</td></tr>` : ""}
          ${sk.penalty ? `<tr><td style="color:#c84;">Defaulting:</td><td style="text-align:right;">+${sk.penalty}</td></tr>` : ""}
          <tr style="border-top:1px solid rgba(255,255,255,0.15);"><td style="font-weight:bold;padding-top:3px;">Final TN:</td>
            <td id="sr2e-vt-tn" style="text-align:right;font-weight:bold;padding-top:3px;"></td></tr>
        </table>
        ${r2 ? `<p style="margin:4px 0 0;font-size:10px;color:#d9a441;">Core rules: Rigger 2 vehicle combat comes in a later release. Use Drive for the Rigger 2 Driving Test.</p>` : ""}
        <p style="margin:4px 0 0;font-size:10px;color:#aaa1c0;">A failed Crash Test crashes the vehicle (SR2E p.107).
          Position Test pool dice stay out of the Control Pool for the rest of the turn (p.105).</p>
      </div>
      ${controlHTML}
      ${karmaDiceSection(actor, sk.dice)}
      ${miscDiceHTML()}
    </div>`,
    buttons: [
      { action: "roll", label: "SR2E.Dialog.Roll", default: true,
        callback: (event, button) => {
          const f = button.form.elements;
          const control = Math.max(0, Math.min(parseInt(f.pool_control?.value) || 0, controlCap));
          rollResult = {
            testType: f.testType?.value ?? "handling",
            terrain:  f.terrain?.value ?? "normal",
            operation: readOp(button.form),
            otherMod: parseInt(f.otherMod?.value) || 0,
            poolDice: control > 0 ? { control } : {},
            karmaDice: readKarmaDice(button.form, actor, sk.dice),
            ...readMiscDice(button.form)
          };
        } },
      { action: "cancel", label: "SR2E.Dialog.Cancel" }
    ]
  });
  if (hookId !== null) Hooks.off("renderDialogV2", hookId);
  return (action === "roll" && rollResult) ? rollResult : null;
}

/**
 * Reload a weapon from its selected reserve ammo item.
 * @this {ApplicationV2}
 */
async function onReloadWeapon(event, target) {
  event.preventDefault();
  const itemId = target.closest("[data-item-id]")?.dataset.itemId;
  const item = this.document.items.get(itemId);
  if (!item) return;
  return item.reloadWeapon();
}

/**
 * Reset the combat recoil counter to zero (start of new initiative pass).
 * @this {ApplicationV2}
 */
async function onResetRecoil(event, target) {
  event.preventDefault();
  // Zero AND a new phase identity, so the targets engaged this phase reset too.
  return this.document.update(recoilResetUpdate(this.document));
}

/**
 * Reset all dice pools to their maximum values.
 * @this {ApplicationV2}
 */
async function onResetPools(event, target) {
  event.preventDefault();
  // Same refresh the combat tracker performs automatically (SR2E p.84) — the
  // manual button is the escape hatch when auto-refresh is off, or mid-turn.
  return this.document.refreshDicePools();
}

/**
 * Allocate Magic Pool dice as Spell Defense (SR2E p.132). Prompts for the
 * number of dice to commit.
 * @this {ApplicationV2}
 */
async function onAllocateSpellDefense(event, target) {
  event.preventDefault();
  const actor = this.document;
  const avail = actor.system.dicePools?.magic?.value ?? 0;
  // Elemental Aid Sorcery dice may be held as Spell Defense (SR2E p.141) — fire
  // elementals only for now (the automated resist path is combat spells), and
  // an elemental defends only against its own category.
  const aiders = boundElementals(actor).filter(e =>
    elementalAidsCategory(e.system.domain, "combat") && !e.system.depleted && !e.system.pendingExpireSpellUuid
    && (e.system.service === "aid" || (!e.system.service && (e.system.services ?? 0) >= 1)));
  if (avail <= 0 && !aiders.length) return ui.notifications.warn("No Magic Pool dice or elemental aid available to allocate.");
  const esc = foundry.utils.escapeHTML;
  const aidRow = aiders.length ? `
      <div class="form-group"><label>Elemental aid (combat spells only):</label>
        <select name="aid_uuid"><option value="">— none —</option>${aiders.map(e =>
          `<option value="${e.uuid}">${esc(e.name)} (Force ${e.system.effectiveForce}${e.system.service === "aid" ? ", aiding" : ", starts aid: 1 service"})</option>`).join("")}</select>
        <input type="number" name="aid_n" value="0" min="0" style="width:60px;text-align:center;"></div>
      <p style="margin:4px 0 0;font-size:10px;color:#aaa1c0;">Reserved, not spent: the elemental's Force drops only for dice actually used against a combat spell (SR2E p.141). Other elements' defense is the GM's call.</p>` : "";
  let aidUuid = "", aidN = 0;
  let n = null;
  const action = await foundry.applications.api.DialogV2.wait({
    window: { title: "Allocate Spell Defense" },
    rejectClose: false,
    content: `<div>
      <div class="form-group"><label>Dice from Magic Pool (${avail} available):</label>
        <input type="number" name="n" value="0" min="0" max="${avail}" autofocus style="width:60px;text-align:center;"></div>
      ${aidRow}
      <p style="margin:4px 0 0;font-size:10px;color:#aaa1c0;">
        Protects you and chosen allies in line of sight; added to spell-resistance
        tests until the Magic Pool refreshes (SR2E p.132).</p>
    </div>`,
    buttons: [
      { action: "go", label: "Allocate", default: true,
        callback: (event, button) => {
          const el = button.form.elements;
          n = Math.max(0, Math.min(parseInt(el.n?.value) || 0, avail));
          aidUuid = el.aid_uuid?.value ?? "";
          aidN = Math.max(0, parseInt(el.aid_n?.value) || 0);
        } },
      { action: "cancel", label: "SR2E.Dialog.Cancel" }
    ]
  });
  if (action !== "go" || (!n && !(aidUuid && aidN))) return;
  return actor.allocateSpellDefense(n, { aidSpiritUuid: aidUuid, aidDice: aidN });
}

/** Return allocated Spell Defense dice to the Magic Pool. @this {ApplicationV2} */
async function onClearSpellDefense(event, target) {
  event.preventDefault();
  return this.document.clearSpellDefense();
}

/**
 * Reset a single dice pool back to its maximum value.
 * The pool name is read from data-pool on the button.
 * @this {ApplicationV2}
 */
async function onResetPool(event, target) {
  event.preventDefault();
  const pool = target.dataset.pool;
  const poolData = this.document.system.dicePools[pool];
  if (!poolData) return;
  // A Magic Pool reset releases Spell Defense exactly as a refresh does —
  // including an elemental's reservation (dropped unused, its Force intact).
  const extra = pool === "magic" ? {
    "system.dicePools.spellDefense": 0, "system.dicePools.shieldingBonus": 0, ...CLEAR_DEFENSE_AID } : {};
  return this.document.update({ [`system.dicePools.${pool}.value`]: poolData.max, ...extra });
}

/**
 * Increment a condition monitor by 1 (up to max).
 * @this {ApplicationV2}
 */
async function onIncrementMonitor(event, target) {
  event.preventDefault();
  const monitor = target.dataset.monitor;
  const cm = this.document.system.conditionMonitor[monitor];
  if (!cm || cm.value >= cm.max) return;
  return this.document.update({ [`system.conditionMonitor.${monitor}.value`]: cm.value + 1 });
}

/**
 * Decrement a condition monitor by 1 (down to 0).
 * @this {ApplicationV2}
 */
async function onDecrementMonitor(event, target) {
  event.preventDefault();
  const monitor = target.dataset.monitor;
  const cm = this.document.system.conditionMonitor[monitor];
  if (!cm || cm.value <= 0) return;
  return this.document.update({ [`system.conditionMonitor.${monitor}.value`]: cm.value - 1 });
}

/** Recover Stun by resting (SR2E p.112). @this {ApplicationV2} */
async function onRecoverStun(event) {
  event.preventDefault();
  return this.document.recoverStun();
}

/**
 * Natural Physical healing (SR2E p.113): with or without a doctor, and the Doctoring Table.
 * @this {ApplicationV2}
 */
async function onHealPhysical(event) {
  event.preventDefault();
  const actor = this.document;
  const magician = actor.system.magic?.type && actor.system.magic.type !== "none";
  let opts = null;
  const action = await foundry.applications.api.DialogV2.wait({
    window: { title: `Recover — ${actor.name}` },
    rejectClose: false,
    content: `<div>
      <p class="hint" style="margin:0 0 6px;">${foundry.utils.escapeHTML(actor.name)}'s OWN recovery: one stage of healing (one Damage
        Level) on natural Body — SR2E p.113. Without a doctor the wound must first pass a natural Body test; a Deadly
        wound always needs a doctor. To treat someone with your Biotech, use <strong>Treat</strong> (First Aid) instead.</p>
      <div class="form-group"><label title="A professional with a real medical degree, a clinic or hospital — not a runner's Biotech Skill (p.113)">A doctor or clinic is involved:</label><input type="checkbox" name="doctor" style="width:auto;"></div>
      <div class="form-group"><label title="Organ damage from a Deadly wound: healing needs continuous treatment by a character with Biotech (p.113)">Under continuous care by a character with Biotech:</label><input type="checkbox" name="biotechCare" style="width:auto;"></div>
      <fieldset><legend>Doctoring Table (doctor only)</legend>
        <div class="form-group"><label>Where:</label><select name="condition">
          <option value="hospital">Hospital or clinic (+0)</option><option value="notHospital">Not in a hospital or clinic (+2)</option>
          <option value="bad">Bad conditions (+3)</option><option value="terrible">Terrible conditions (+4)</option></select></div>
        <div class="form-group"><label>Intensive care (hospital, −2):</label><input type="checkbox" name="intensiveCare" style="width:auto;"></div>
        <div class="form-group"><label>Long-term magical care (−2):</label><input type="checkbox" name="magicalCare" style="width:auto;"></div>
        ${magician ? `<div class="form-group"><label title="A magician can be treated without the +2, but then checks for Magic loss (p.115)">Treat without the magician +2:</label>
          <input type="checkbox" name="waiveMagician" style="width:auto;"></div>` : ""}
      </fieldset>
    </div>`,
    buttons: [
      { action: "go", label: "Heal", default: true, callback: (ev, b) => {
        const el = b.form.elements;
        opts = { doctor: !!el.doctor.checked, biotechCare: !!el.biotechCare.checked, condition: el.condition.value, intensiveCare: !!el.intensiveCare.checked,
          magicalCare: !!el.magicalCare.checked, waiveMagician: !!el.waiveMagician?.checked };
      } },
      { action: "cancel", label: "SR2E.Dialog.Cancel" }
    ]
  });
  if (action !== "go" || !opts) return;
  return actor.healPhysical(opts);
}

/**
 * Treat a patient (First Aid, SR2E p.115): the medic-driven flow — a list of the wounded, the medic's Biotech roll, and
 * the GM's client applying it (module/treatment.mjs). @this {ApplicationV2}
 */
async function onFirstAid(event) {
  event.preventDefault();
  const { treatDialog } = await import("../treatment.mjs");
  return treatDialog(this.document);
}

/** Post an "I need treatment" card with a Treat button any medic can answer. @this {ApplicationV2} */
async function onAskTreatment(event) {
  event.preventDefault();
  const { askForTreatment } = await import("../treatment.mjs");
  return askForTreatment(this.document);
}

/** GM, healing clock off: the patient's stabilization ends (p.115 — it must be maintained). @this {ApplicationV2} */
async function onEndStabilization(event) {
  event.preventDefault();
  return (await import("../treatment.mjs")).endStabilization(this.document);
}

/**
 * Prompt for a positive Team Karma amount (1..max). Returns the integer or null.
 * @private
 */
async function _promptTeamKarmaAmount(title, hintHtml, max) {
  let amount = null;
  const action = await foundry.applications.api.DialogV2.wait({
    window: { title },
    rejectClose: false,
    content: `<div>
      <p class="hint" style="margin:0 0 8px;">${hintHtml}</p>
      <div class="form-group">
        <label>Amount:</label>
        <input type="number" name="amt" value="1" min="1" max="${max}" step="1" autofocus style="width:80px;">
      </div>
    </div>`,
    buttons: [
      { action: "go", label: "Confirm", default: true, callback: (event, button) => {
        amount = Math.floor(Number(button.form.elements.amt?.value) || 0);
      }},
      { action: "cancel", label: "SR2E.Dialog.Cancel" }
    ]
  });
  if (action !== "go" || !amount || amount < 1) return null;
  return Math.min(amount, max);
}

/**
 * Contribute Karma Pool points from this character into the shared Team Karma
 * Pool (SR2E p.246): reduces the character's Karma Pool and raises the team total.
 * @private
 */
async function onContributeTeamKarma(event) {
  event.preventDefault();
  const actor = this.document;
  // Only the character's OWN unspent capacity may be gifted — `pool` also
  // includes Team Karma they are currently holding, and you cannot donate
  // borrowed points back as if they were yours.
  const k = actor.system.karma ?? {};
  const own = Math.max(0, (k.poolMax ?? 0) - (k.spent ?? 0));
  if (own < 1) {
    return ui.notifications.warn((k.drawn ?? 0) > 0
      ? "Those are drawn Team Karma points — only a character's own Karma Pool can be contributed."
      : "This character has no Karma Pool points to contribute.");
  }
  const amount = await _promptTeamKarmaAmount(
    `Contribute to Team Karma — ${actor.name}`,
    `Move Karma Pool points into the shared Team Karma Pool. These are gone for good (SR2E p.191). Available: <strong>${own}</strong>.`,
    own
  );
  if (!amount) return;
  // The active GM burns the character's OWN capacity (p.191: "gone for good") and
  // raises the team total in one queued step, then posts the card.
  CONFIG.SR2E.changeTeamKarma(amount, actor);
}

/**
 * Draw points from the shared Team Karma Pool into this character's Karma Pool
 * (SR2E p.246 — requires the team's agreement, adjudicated at the table).
 * @private
 */
async function onDrawTeamKarma(event) {
  event.preventDefault();
  const actor = this.document;
  const team = CONFIG.SR2E.teamPool().available;
  if (team < 1) return ui.notifications.warn("The Team Karma Pool is empty.");
  const amount = await _promptTeamKarmaAmount(
    `Draw from Team Karma — ${actor.name}`,
    `Draw shared points into this character's Karma Pool. The Team Karma Pool has <strong>${team}</strong> available this encounter. Drawing requires the team's agreement (SR2E p.246).`,
    team
  );
  if (!amount) return;
  // The active GM debits the pool and credits the character in one queued step, so
  // two players drawing the last point get one between them; it posts the card.
  CONFIG.SR2E.changeTeamKarma(-amount, actor);
}

/**
 * Bond (or re-bond / unbond) a weapon focus to a melee weapon on the actor
 * (SR2E p.126). Updates the focus's bondedWeaponId; the derived pipeline reprices
 * it and re-tags the weapon. Called from the Magic tab's link button.
 * @private
 */
async function onBondWeaponFocus(event, target) {
  event.preventDefault();
  const actor = this.document;
  const id = target.closest("[data-item-id]")?.dataset.itemId;
  const focus = actor.items.get(id);
  if (!focus || focus.system.focusType !== "weapon") return;
  const weapons = actor.items.filter(i => i.isWeaponLike && i.system.weaponType === "melee");
  if (!weapons.length) return ui.notifications.warn("No melee weapon to bond to — add one first (SR2E p.126).");
  const opts = weapons.map(w =>
    `<option value="${w.id}"${w.id === focus.system.bondedWeaponId ? " selected" : ""}>${foundry.utils.escapeHTML(w.name)} — Reach ${w.system.reach ?? 0}</option>`).join("");
  let chosen = null, chosenForce = focus.system.force ?? 1, unbond = false;
  const action = await foundry.applications.api.DialogV2.wait({
    window: { title: `Bond ${focus.name}` },
    rejectClose: false,
    content: `<div>
      <p style="margin:0 0 8px;">Bond this weapon focus to a melee weapon. Its price updates from that weapon's Reach and the focus's Force.</p>
      <div class="form-group"><label>Force:</label><input type="number" name="force" value="${focus.system.force ?? 1}" min="1" max="6" style="width:60px;"></div>
      <div class="form-group"><label>Bond to:</label><select name="weapon" autofocus style="flex:1;">${opts}</select></div>
    </div>`,
    buttons: [
      { action: "bond", label: "Bond & Activate", default: true, callback: (e, b) => {
        chosen = b.form.elements.weapon.value;
        chosenForce = Math.max(1, parseInt(b.form.elements.force.value) || (focus.system.force ?? 1));
      } },
      { action: "unbond", label: "Unbond", callback: () => { unbond = true; } },
      { action: "cancel", label: "Cancel" }
    ]
  });
  if (unbond) return focus.update({ "system.bondedWeaponId": "", "system.active": false });
  if (action !== "bond" || !chosen) return;
  return focus.update({ "system.bondedWeaponId": chosen, "system.force": chosenForce, "system.bonded": true, "system.active": true });
}

// ---------------------------------------------------------------------------
// Shared actions map used by character sheet and NPC sheet
// ---------------------------------------------------------------------------
/**
 * Check a contact against the character's cyberware (Cybertechnology p.58, optional):
 * Charisma at TN 3 + the contact modifier (which counts even hidden ware), then the
 * Contact Reactions Table. The +1 for 2/1 successes is the GM's to apply (not stored).
 * @this {ApplicationV2}
 */
async function onCheckContactCyber(event, target) {
  event.preventDefault();
  const actor = this.document;
  const contact = actor.items.get(target.closest("[data-item-id]")?.dataset.itemId);
  if (!contact) return;
  const tnMod = actor.system.social?.contactTN ?? 0;
  const result = await actor.rollSuccessTest(actor.system.charisma?.value ?? 0, 3 + tnMod, {
    label: `${contact.name}: contact check, cyberware (Cybertechnology p.58) — TN 3 +${tnMod}` });
  if (!result) return;
  const r = contactReaction(result.successes ?? 0);
  const esc = foundry.utils.escapeHTML;
  await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor }),
    content: `<div class="sr2e-damage-result"><strong>${esc(contact.name)}</strong> (${result.successes ?? 0} successes): ${esc(r.text)}`
      + (r.tnPlus ? ` <em>+${r.tnPlus} to ${esc(actor.name)}'s Charisma and social-skill TNs with this contact.</em>` : "") + `</div>` });
}

/** A GM healing-clock control (docs/archive/plans/PLAN-healing-clock.md §7): data-op, data-kind. */
async function onHealClock(event, target) {
  event.preventDefault();
  if (!game.user.isGM) return;
  const fn = HEAL_CLOCK_ACTIONS[target.dataset.op];
  if (fn) await fn(this.document, target.dataset.kind);
  this.render();
}

/** Permanent damage panel (docs/archive/plans/PLAN-deadly-permanent-damage.md §5): data-op roll | void | careEnds. */
async function onPermDamage(event, target) {
  event.preventDefault();
  const actor = this.document, op = target.dataset.op;
  if (op === "roll") await rollPermanentDamage(actor);
  else if (op === "void") await voidPermanentDamage(actor, target.dataset.id);
  else if (op === "careEnds" && game.user.isGM) await HEAL_CLOCK_ACTIONS.careEnds(actor);   // one transition
  this.render();
}

/** Heal one level of a damaged bioware implant (Shadowtech p.6). */
async function onHealBioware(event, target) {
  event.preventDefault();
  const actor = this.document, item = actor.items.get(target.closest("[data-item-id]")?.dataset.itemId);
  if (!item) return;
  let opts = null;
  const action = await foundry.applications.api.DialogV2.wait({ window: { title: `Heal ${item.name}` }, rejectClose: false,
    content: `<div><p class="hint" style="margin:0 0 6px;">One level of the implant's damage, in half the usual time (Shadowtech p.6).
        Deadly damage needs a doctor.</p>
      <div class="form-group"><label>A doctor is involved:</label><input type="checkbox" name="doctor" style="width:auto;"></div>
      <fieldset><legend>Doctoring Table (doctor only)</legend>
        <div class="form-group"><label>Where:</label><select name="condition">
          <option value="hospital">Hospital or clinic (+0)</option><option value="notHospital">Not in a hospital or clinic (+2)</option>
          <option value="bad">Bad conditions (+3)</option><option value="terrible">Terrible conditions (+4)</option></select></div>
        <div class="form-group"><label>Intensive care (hospital, −2):</label><input type="checkbox" name="intensiveCare" style="width:auto;"></div>
        <div class="form-group"><label>Long-term magical care (−2):</label><input type="checkbox" name="magicalCare" style="width:auto;"></div>
      </fieldset></div>`,
    buttons: [{ action: "go", label: "Heal", default: true, callback: (ev, b) => {
      const el = b.form.elements;
      opts = { doctor: !!el.doctor.checked, condition: el.condition.value, intensiveCare: !!el.intensiveCare.checked, magicalCare: !!el.magicalCare.checked };
    } }, { action: "cancel", label: "SR2E.Dialog.Cancel" }] });
  if (action !== "go" || !opts) return;
  await healBioware(actor, item, opts);
  this.render();
}
async function onClearBioHeal(event, target) {
  event.preventDefault();
  const actor = this.document, item = actor.items.get(target.closest("[data-item-id]")?.dataset.itemId);
  if (item) await clearStuckBioHeal(actor, item);
  this.render();
}

/** The header readouts' pen buttons: add/subtract or set a whole number. Null if cancelled. */
async function amountDialog(title, balance, unit) {
  return foundry.applications.api.DialogV2.prompt({
    window: { title }, position: { width: 340 },
    content: `<div>
      <p>Now: <strong>${(balance ?? 0).toLocaleString()}${unit}</strong></p>
      <div style="display:flex;gap:1.5em;margin:0.5em 0;"><label style="white-space:nowrap;"><input type="radio" name="mode" value="add" checked> Add / subtract</label>
        <label style="white-space:nowrap;"><input type="radio" name="mode" value="set"> Set to</label></div>
      <div class="form-group"><label>Amount${unit ? ` (${unit})` : ""}:</label><input type="number" name="amount" step="1" autofocus placeholder="e.g. 5 or -2"></div>
    </div>`,
    ok: { label: "Apply", callback: (e, b) => ({ mode: b.form.elements.mode.value, amount: Math.round(Number(b.form.elements.amount.value) || 0) }) }
  }).catch(() => null);
}

const SHARED_ACTIONS = {
  // Gremlins (Rigger 2 p.15): the GM's check when the character handles a piece of equipment. Never automatic.
  gremlinsCheck: async function(event, target) {
    event.preventDefault();
    if (!game.user.isGM) return ui.notifications.warn("The gamemaster makes the Gremlins check.");
    const item = this.document.items.get(target.closest("[data-item-id]")?.dataset.itemId);
    if (!item) return;
    const value = Math.abs(item.system.pointValue ?? 1) || 1;
    const roll = await new Roll("2d6").evaluate();
    const tier = gremlinsOutcome(roll.total, value);
    const esc = foundry.utils.escapeHTML;
    await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor: this.document }), rolls: [roll], whisper: ChatMessage.getWhisperRecipients("GM"),
      content: `<div class="sr2e-damage-result"><strong>${esc(this.document.name)}: Gremlins check (${value}-point Flaw)</strong> — 2D6 = ${roll.total}.
        <br>${tier ? `<strong>It breaks down.</strong> ${game.i18n.localize(`SR2E.Gremlins.${tier}`)}<br><em>${game.i18n.localize("SR2E.Gremlins.Vehicle")}</em>` : "The equipment works."}
        <br><em>${game.i18n.localize("SR2E.Gremlins.Immune")}</em></div>` });
  },
  // Shapeshifters (Companion pp.36–38; docs/archive/plans/PLAN-shapeshifters.md)
  shiftForm: async function(event, target) {
    event.preventDefault();
    return shiftForm(this.document, target.dataset.form ?? "");
  },
  regenerate: async function(event) {
    event.preventDefault();
    const minutes = await foundry.applications.api.DialogV2.prompt({
      window: { title: `Regenerate: ${this.document.name}` },
      content: `<div class="form-group"><label>Minutes passed</label>
        <input type="number" name="minutes" value="1" min="1" step="1" autofocus></div>
        <p class="hint">Out of combat. In combat, regeneration happens as each Combat Turn passes.</p>`,
      ok: { label: "Regenerate", callback: (ev, btn) => Math.max(1, parseInt(btn.form.elements.minutes.value) || 1) },
      rejectClose: false
    });
    if (minutes) return regenerateMinutes(this.document, minutes);
  },
  deathCheck: async function(event, target) {
    event.preventDefault();
    return resolveDeath(this.document, target.dataset.id, { massive: target.dataset.massive === "1" });
  },
  clearDeath: async function(event) {
    event.preventDefault();
    return clearDeath(this.document);
  },
  deathMagic: async function(event, target) {
    event.preventDefault();
    return deathMagicLoss(this.document, target.dataset.id);
  },
  addForm: async function(event) {
    event.preventDefault();
    const forms = foundry.utils.deepClone(this.document._source.system.forms ?? []);
    const s = this.document._source.system;
    let n = forms.length + 1;
    while (forms.some(f => f.key === `form${n}`)) n++;
    forms.push({ key: `form${n}`, name: `Form ${n}`, img: "",
      body: s.body.base, quickness: s.quickness.base, strength: s.strength.base, charisma: s.charisma.base,
      intelligence: s.intelligence.base, willpower: s.willpower.base, reactionMod: s.reaction?.mod ?? 0,
      initiativeDice: s.initiative?.dice ?? 1, ballistic: s.armor?.ballistic ?? 0, impact: s.armor?.impact ?? 0 });
    return this.document.update({ "system.forms": forms });
  },
  deleteForm: async function(event, target) {
    event.preventDefault();
    const i = Number(target.dataset.formIndex);
    const forms = foundry.utils.deepClone(this.document._source.system.forms ?? []);
    if (forms[i]?.key && forms[i].key === this.document.system.activeForm) return ui.notifications.warn("Shift out of that form before deleting it.");
    forms.splice(i, 1);
    return this.document.update({ "system.forms": forms });
  },
  healClock: onHealClock,
  healBioware: onHealBioware,
  clearBioHeal: onClearBioHeal,
  permDamage: onPermDamage,
  // Tab navigation — use switchTab so V13's built-in _onClickTab never fires.
  // changeTab() fails because content sections live inside <div data-part="x">
  // wrappers that V13 injects, not as direct children of this.element.
  //
  // IMPORTANT: Do NOT call this.render() here. The sheet uses submitOnChange:true,
  // meaning any field change fires an async actor.update(). If we call render()
  // synchronously on tab click, it races with the pending update and re-renders
  // using stale actor data (e.g. magic.type reverts to "none").
  //
  // Instead: toggle active classes directly in the DOM. this.tabGroups is still
  // updated so the correct tab is highlighted on the next legitimate re-render.
  checkContactCyber: onCheckContactCyber,
  // Move-by-wire & reflexes (docs/archive/plans/PLAN-cybertechnology-phase4.md)
  cymOp: async function(event, target) { event.preventDefault(); return cymOp(this.document.uuid, target.dataset.op, target.dataset.arg ?? ""); },
  cymManual: async function(event, target) {
    event.preventDefault();
    const v = Number(target.closest(".sr2e-cym")?.querySelector('[name="cymManualSigned"]')?.value);
    if (!game.user.isGM || !Number.isFinite(v)) return;
    return this.document.update({ "system.essence.manualSigned": Math.round(v * 100) / 100 });
  },
  mbwOp: async function(event, target) { event.preventDefault(); return mbwOp(this.document.uuid, target.dataset.op, target.dataset.arg ?? ""); },
  mbwReflex: async function(event) {
    event.preventDefault();
    if (!game.user.isGM) return;
    const base = await foundry.applications.api.DialogV2.prompt({ window: { title: "Reflex check (p.53)" },
      content: `<p>The Perception Test's base target number:</p><input type="number" name="tn" value="4" min="2" autofocus>`,
      ok: { callback: (ev, button) => Number(button.form.elements.tn.value) || 4 } });
    if (base) return reflexCheck(this.document, base);
  },
  // Cyberware condition (optional; docs/archive/plans/PLAN-cybertechnology-phase5.md), GM only
  cdRepair: async function(event, target) {
    event.preventDefault();
    if (!game.user.isGM) return;
    const item = this.document.items.get(target.closest("[data-item-id]")?.dataset.itemId);
    if (item?.system.secondhandFailed) return ui.notifications.warn(`${item.name} failed as second-hand ware: no repair is possible — replace it (SSC p.100).`);
    if (item) return item.update({ "system.conditions": (item.system.conditions ?? []).filter(c => c.id !== target.dataset.condition) });
  },
  cdSkinRepair: async function(event, target) {
    event.preventDefault();
    if (!game.user.isGM) return;
    const item = this.document.items.get(target.closest("[data-item-id]")?.dataset.itemId);
    if (item?.system.secondhandFailed) return ui.notifications.warn(`${item.name} failed as second-hand ware: no repair is possible — replace it (SSC p.100).`);
    if (item && item.system.skinLoss > 0) return item.update({ "system.skinLoss": item.system.skinLoss - 1 });
  },
  cdScarTreat: async function(event, target) {
    event.preventDefault();
    if (!game.user.isGM) return;
    const scars = (this.document.getFlag("sr2e", "scars") ?? []).map(s => s.id === target.dataset.scar ? { ...s, treatedTo: target.dataset.to } : s);
    return this.document.setFlag("sr2e", "scars", scars);
  },
  cdManualWound: async function(event) {
    event.preventDefault();
    if (!game.user.isGM) return;
    const boxes = await foundry.applications.api.DialogV2.prompt({ window: { title: "Serious/Deadly wound" },
      content: `<p>Boxes of physical damage the wound took (6–9 Serious, 10+ Deadly):</p><input type="number" name="boxes" value="6" min="6" autofocus>`,
      ok: { callback: (ev, button) => Number(button.form.elements.boxes.value) || 6 } });
    if (boxes) return postWoundCard(this.document, { boxes, receipt: foundry.utils.randomID(), manual: true });
  },
  toggleReflexes: async function(event, target) {
    event.preventDefault();
    const item = this.document.items.get(target.closest("[data-item-id]")?.dataset.itemId);
    if (item) return item.update({ "system.switchedOff": !item.system.switchedOff });
  },
  switchTab: function(event, target) {
    const tab = target.dataset.tab;
    const group = target.dataset.group;
    if (!tab || !group || !(group in this.tabGroups)) return;

    // Update internal state (used by _getTabs on next full re-render)
    this.tabGroups[group] = tab;

    const el = this.element;
    if (!el) return;

    // Update nav link active states
    el.querySelectorAll(`.sr2e-tabs[data-group="${group}"] .tab`).forEach(a => {
      a.classList.toggle("active", a.dataset.tab === tab);
    });

    // Update content section active states
    el.querySelectorAll(`.tab-content[data-group="${group}"]`).forEach(section => {
      section.classList.toggle("active", section.dataset.tab === tab);
    });
  },
  rollAttribute: onRollAttribute,
  rollSkill: onRollSkill,
  defaultSkill: onDefaultSkill,
  rollInitiative: onRollInitiative,
  rollWeapon: onRollWeapon,
  castSpell: onCastSpell,
  allocateSpellDefense: onAllocateSpellDefense,
  learnSpell: onLearnSpell,
  clearSpellDefense: onClearSpellDefense,
  conjure: onConjure,
  matrixAttack: onMatrixAttack,
  vr2Maneuver: onVR2Maneuver,
  vr2Improvise: onVR2Improvise,
  vr2Redetect: onVR2Redetect,
  vr2ScanIcon: onVR2ScanIcon,
  vr2Disconnect: onVR2Disconnect,
  vr2LocateSatellite: onVR2LocateSatellite,
  vr2Release: onVR2Release,
  vr2ic: onVr2Ic,
  vr2Medic: onVR2Medic,
  vr2SwapMemory: onVR2SwapMemory,
  systemOperation: onSystemOperation,
  toggleMatrixMode: onToggleMatrixMode,
  recoverDumpShock: onRecoverDumpShock,
  rollProgram: onRollProgram,
  toggleEquip: onToggleEquip,
  toggleBioActive: onToggleBioActive,
  toggleSlot: onToggleSlot,
  editItem: onEditItem,
  deleteItem: onDeleteItem,
  sellItem: onSellItem,
  // Drugs and toxins (Shadowtech p.85–100): see module/drugs.mjs.
  useDose: function(event, target) {
    event.preventDefault();
    const id = target.closest("[data-item-id]")?.dataset.itemId;
    if (id) return useDose(this.document, id);
  },
  endDrug: function(event, target) {
    event.preventDefault();
    const id = target.closest("[data-effect-id]")?.dataset.effectId;
    if (id) return endDrug(this.document, id);
  },
  forceFinishDose: function(event, target) {
    event.preventDefault();
    const id = target.closest("[data-exposure-id]")?.dataset.exposureId;
    if (id) return forceFinishDose(this.document, id);
  },
  repostDrugCard: function(event, target) {
    event.preventDefault();
    const id = target.closest("[data-effect-id]")?.dataset.effectId;
    if (id) return repostCard(this.document, id);
  },
  // Substances (Shadowtech p.87–88): docs/archive/plans/PLAN-addiction.md.
  extendDose: function(event, target) {
    event.preventDefault();
    const drug = target.closest("[data-drug]")?.dataset.drug;
    if (drug) return extendDose(this.document, drug, target.dataset.dep);
  },
  beginRecovery: function(event, target) {
    event.preventDefault();
    const drug = target.closest("[data-drug]")?.dataset.drug;
    if (drug) return beginRecovery(this.document, drug);
  },
  cleanseSubstance: function(event, target) {
    event.preventDefault();
    const drug = target.closest("[data-drug]")?.dataset.drug;
    if (drug) return cleanseSubstance(this.document, drug, target.dataset.kind);
  },
  importSubstance: function(event) {
    event.preventDefault();
    return importSubstance(this.document);
  },
  editSubstance: function(event, target) {
    event.preventDefault();
    const drug = target.closest("[data-drug]")?.dataset.drug;
    if (drug) return editSubstance(this.document, drug);
  },
  usePower: onUsePower,
  activateDeck: onActivateDeck,
  spendFocus: onSpendFocus,
  addItem: onAddItem,
  reloadWeapon: onReloadWeapon,
  resetRecoil: onResetRecoil,
  resetPools: onResetPools,
  resetPool:  onResetPool,
  incrementMonitor: onIncrementMonitor,
  decrementMonitor: onDecrementMonitor,
  recoverStun: onRecoverStun,
  healPhysical: onHealPhysical,
  firstAid: onFirstAid,
  askTreatment: onAskTreatment,
  deckRiggedSystem: async function (event) { event.preventDefault(); return (await import("../ew.mjs")).deckRiggedSystem(this.document); },
  endStabilization: onEndStabilization,
  contributeTeamKarma: onContributeTeamKarma,
  drawTeamKarma: onDrawTeamKarma,
  bondWeaponFocus: onBondWeaponFocus,

  /**
   * Increment the condition monitor of a linked vehicle actor.
   * Uses data-vehicle-uuid on the button (or a parent) to find the vehicle.
   * @this {ApplicationV2}
   */
  incrementVehicleMonitor: async function(event, target) {
    event.preventDefault();
    const uuid = target.closest("[data-vehicle-uuid]")?.dataset.vehicleUuid;
    if (!uuid) return;
    const vehicle = await fromUuid(uuid);
    if (!vehicle) return;
    const cm = vehicle.system.conditionMonitor;
    if (!cm || cm.value >= cm.max) return;
    return vehicle.update({ "system.conditionMonitor.value": cm.value + 1 });
  },

  /**
   * Decrement the condition monitor of a linked vehicle actor.
   * @this {ApplicationV2}
   */
  decrementVehicleMonitor: async function(event, target) {
    event.preventDefault();
    const uuid = target.closest("[data-vehicle-uuid]")?.dataset.vehicleUuid;
    if (!uuid) return;
    const vehicle = await fromUuid(uuid);
    if (!vehicle) return;
    const cm = vehicle.system.conditionMonitor;
    if (!cm || cm.value <= 0) return;
    return vehicle.update({ "system.conditionMonitor.value": cm.value - 1 });
  },

  /**
   * Roll a vehicle test (handling / position / crash) for a linked vehicle.
   * @this {ApplicationV2}
   */
  vehicleTest: async function(event, target) {
    event.preventDefault();
    const uuid = target.closest("[data-vehicle-uuid]")?.dataset.vehicleUuid;
    if (!uuid) return;
    const vehicle = await fromUuid(uuid);
    if (!vehicle) return;
    const actor = this.document;
    const opts = await promptVehicleTestOptions(actor, vehicle);
    if (!opts) return;
    return actor.rollVehicleTest(vehicle, opts);
  },

  /**
   * Ram another vehicle with a linked vehicle (SR2E p.107).
   * @this {ApplicationV2}
   */
  ramVehicle: async function(event, target) {
    event.preventDefault();
    const uuid = target.closest("[data-vehicle-uuid]")?.dataset.vehicleUuid;
    if (!uuid) return;
    const vehicle = await fromUuid(uuid);
    if (!vehicle) return;
    const actor = this.document;
    const opts = await promptRamOptions(actor, vehicle);
    if (!opts) return;
    return actor.rollVehicleRam(vehicle, opts.opp, opts.terrain, { poolDice: opts.poolDice });
  },

  /**
   * Resolve an Escape Test as the pursuer (SR2E p.107).
   * @this {ApplicationV2}
   */
  escapeTest: async function(event, target) {
    event.preventDefault();
    const opts = await promptEscapeOptions(this.document);
    if (!opts) return;
    return this.document.rollEscapeTest(opts);
  },

  /**
   * Fire a weapon mounted on a linked vehicle — the character is the gunner
   * (Gunnery skill, SR2E p.105).
   * @this {ApplicationV2}
   */
  rollVehicleWeapon: async function(event, target) {
    event.preventDefault();
    const uuid = target.closest("[data-vehicle-uuid]")?.dataset.vehicleUuid;
    const weaponId = target.closest("[data-weapon-id]")?.dataset.weaponId;
    if (!uuid || !weaponId) return;
    const vehicle = await fromUuid(uuid);
    const weapon = vehicle?.items.get(weaponId);
    if (!weapon) return;
    const net = (await import("../rc-net.mjs")).networkGunner(vehicle);
    if (net?.refused) return ui.notifications.warn(net.refused);
    // A linked vehicle is one the character MAY use; only a controller fires with their own Gunnery. A drone nobody
    // controls fires on its own Pilot + TAPS (R2 p.67, p.100; code review autosofts c2 #2).
    const { controllerOf } = await import("../vehicle-play.mjs");
    const { isDroneSystem } = await import("../rules/drone-rules.mjs");
    const autonomous = !net && !controllerOf(vehicle) && isDroneSystem(vehicle.system, CONFIG.SR2E.vehicleDesignTables);
    if (autonomous && !game.user.isGM && !vehicle.isOwner) return ui.notifications.warn(`${vehicle.name} fires on its own: only its owner or the GM rolls it (Rigger 2 p.67).`);
    const actor = net?.gunner ?? (autonomous ? vehicle : this.document);

    // Gunnery, defaulting via the Skill Web (SR2E p.69) untrained — shared with
    // actor-sheet.onFireVehicleWeapon so the two handlers can't diverge.
    const { skillCap, baseDice, defaultingPenalty } = actor._gunneryAttackDice();

    // Distance measured from the vehicle's token (the weapon mount)
    const presets = detectAttackTarget(vehicle, weapon);

    const opts = await promptWeaponAttackOptions(actor, weapon, skillCap, baseDice,
                                                 defaultingPenalty, presets);
    if (!opts) return;
    return weapon.roll({ ...opts, gunner: actor });
  },

  /**
   * Toggle jacked-in (rigging) state — switches initiative to VCR bonuses.
   * @this {ApplicationV2}
   */
  openDeck: async function(event, target) {
    event.preventDefault();
    const deck = this.document.items.get(target.closest("[data-item-id]")?.dataset.itemId);
    if (deck) (await import("../apps/deck-panel.mjs")).DeckPanel.open(deck);
  },

  toggleRigging: async function(event, target) {
    event.preventDefault();
    // Rigger 2: an operator of a remote-control network jacks in/out through the network queue (Part 5a.7), so a
    // jumped-in drone is released in the same step.
    const RC = await import("../rc-net.mjs");
    if ((RC.rcIndex().byOperator.get(this.document.uuid) ?? []).length)
      return RC.rc("rcEligibility", { operatorUuid: this.document.uuid, rigging: !this.document.system.rigging })
        .catch(err => ui.notifications.warn(`SR2E | ${err.message}`));
    return this.document.update({ "system.rigging": !this.document.system.rigging });
  },

  /**
   * Open a linked vehicle's sheet.
   * @this {ApplicationV2}
   */
  openVehicle: async function(event, target) {
    event.preventDefault();
    const uuid = target.closest("[data-vehicle-uuid]")?.dataset.vehicleUuid;
    if (!uuid) return;
    const vehicle = await fromUuid(uuid);
    if (vehicle) vehicle.sheet.render(true);
  },

  /**
   * Unlink a vehicle from this character.
   * @this {ApplicationV2}
   */
  /** Design a new vehicle in the Workshop, linked to this character when it's created. */
  // Vehicle overhead (Rigger 2 p.18–19): pay due months, restore missed ones.
  openOverhead: async function() {
    (await import("../vehicle-overhead.mjs")).openOverheadDialog(this.document);
  },

  openWorkshop: async function() {
    (await import("../apps/vehicle-workshop.mjs")).openVehicleWorkshop(null, { linkTo: this.document });
  },

  /** Remove a vehicle bought at creation (S9): the receipt goes, so its list price comes back. */
  removeVehicleReceipt: async function(event, target) {
    event.preventDefault();
    const i = Number(target.dataset.index);
    const list = this.document.system.chargen?.vehicles ?? [];
    if (!this.document.isOwner || !this.document.system.chargen?.inProgress || !Number.isInteger(i) || !list[i]) return;
    return this.document.update({ "system.chargen.vehicles": list.filter((_, n) => n !== i).map((v) => ({ ...v })) });
  },

  unlinkVehicle: async function(event, target) {
    event.preventDefault();
    const uuid = target.closest("[data-vehicle-uuid]")?.dataset.vehicleUuid;
    if (!uuid) return;
    const current = this.document.system.linkedVehicles ?? [];
    const updated = current.filter(v => v !== uuid);
    // Unlinking ends control of it too.
    const controlled = this.document.system.controlledVehicles ?? [];
    return this.document.update({ "system.linkedVehicles": updated,
      ...(controlled.includes(uuid) ? { "system.controlledVehicles": controlled.filter(v => v !== uuid) } : {}) });
  },

  /** Rigger 2 Driving Test with a linked vehicle (R2 p.20–21). */
  drivingTest: async function(event, target) {
    event.preventDefault();
    const vehicle = await fromUuid(target.closest("[data-vehicle-uuid]")?.dataset.vehicleUuid ?? "");
    if (!vehicle) return;
    const vp = await import("../vehicle-play.mjs");
    return vp.rollDrivingTest(this.document, vehicle, await vp.promptDrivingTest(this.document, vehicle));
  },

  /** Take or give up control of a linked vehicle (the GM writes it; SR2E p.104 vehicle commands). */
  toggleVehicleControl: async function(event, target) {
    event.preventDefault();
    const uuid = target.closest("[data-vehicle-uuid]")?.dataset.vehicleUuid;
    if (!uuid) return;
    const on = !(this.document.system.controlledVehicles ?? []).includes(uuid);
    try { await setControl(this.document, uuid, on); }
    catch (err) { ui.notifications.warn(`Couldn't change control: ${err.message}`); }
  },

  /** The vehicle hits a wall or barrier (SR2E p.109). */
  vehicleHitObject: async function(event, target) {
    event.preventDefault();
    const vehicle = await fromUuid(target.closest("[data-vehicle-uuid]")?.dataset.vehicleUuid ?? "");
    if (vehicle) return hitObjectFlow(this.document, vehicle);
  },

  /** An autopilot command (SR2E p.104–105): the GM rates its complexity as the TN. */
  autopilotCommand: async function(event, target) {
    event.preventDefault();
    const vehicle = await fromUuid(target.closest("[data-vehicle-uuid]")?.dataset.vehicleUuid ?? "");
    if (!vehicle) return;
    const f = await foundry.applications.api.DialogV2.prompt({
      window: { title: `Command ${vehicle.name}` }, rejectClose: false,
      content: `<div><div class="form-group"><label>Command:</label><input type="text" name="cmd" placeholder="Circle this area"></div>
        <div class="form-group"><label>TN (GM: complexity, p.68):</label><input type="number" name="tn" value="4" min="2" style="width:52px;"></div></div>`,
      ok: { label: "Roll", callback: (ev, b) => ({ cmd: b.form.elements.cmd.value, tn: parseInt(b.form.elements.tn.value) || 4 }) }
    });
    if (f) return vehicle.rollAutopilotCommand(f.tn, f.cmd);
  },

  /**
   * Open a bound spirit's sheet.
   * @this {ApplicationV2}
   */
  openSpirit: async function(event, target) {
    event.preventDefault();
    const uuid = target.closest("[data-spirit-uuid]")?.dataset.spiritUuid;
    if (!uuid) return;
    const spirit = await fromUuid(uuid);
    if (spirit) spirit.sheet.render(true);
  },

  /**
   * Banish a bound spirit — unlinks it from the conjurer and deletes the
   * temporary Spirit actor (it returns to its domain / dissipates).
   * @this {ApplicationV2}
   */
  banishSpirit: async function(event, target) {
    event.preventDefault();
    const uuid = target.closest("[data-spirit-uuid]")?.dataset.spiritUuid;
    if (!uuid) return;
    // A sustaining elemental takes its spell with it (p.142); a pending ending
    // must finish first. If that cleanup fails, keep the spirit and its record.
    const pre = await fromUuid(uuid);
    if (pre && !(await releaseElemental(pre))) return;
    await mutateBindings(this.document, live => live.filter(s => s !== uuid));
    const spirit = await fromUuid(uuid);
    if (spirit) {
      await ChatMessage.create({
        speaker: ChatMessage.getSpeaker({ actor: this.document }),
        content: `<div class="sr2e-item-card"><strong>${foundry.utils.escapeHTML(spirit.name)}</strong> banished — it returns to its domain.</div>`
      });
      if (spirit.isOwner) await spirit.delete();
    }
  },

  /**
   * Toggle sustaining a spell (drop is a Free Action). Applies/removes the
   * spell's Active Effects and the +2 TN sustain penalty (SR2E p.130).
   * @this {ApplicationV2}
   */
  toggleSustain: async function(event, target) {
    event.preventDefault();
    const itemId = target.closest("[data-item-id]")?.dataset.itemId;
    const item = this.document.items.get(itemId);
    if (!item || item.type !== "spell") return;
    return item.setSustaining(!item.system.sustaining);
  },

  /**
   * Hand a sustained spell to one of the mage's bound elementals of its
   * category (Spell Sustaining, SR2E p.142 — 1 service). The +2 TN is lifted
   * while it holds the spell; the elemental's Force counts down one per Combat
   * Turn on its sheet.
   * @this {ApplicationV2}
   */
  elementalSustain: async function(event, target) {
    event.preventDefault();
    const spell = this.document.items.get(target.closest("[data-item-id]")?.dataset.itemId);
    if (!spell?.system?.sustaining) return;
    const eligible = boundElementals(this.document).filter(e =>
      elementalAidsCategory(e.system.domain, spell.system.category)
      && !e.system.service && !e.system.depleted && !e.system.pendingExpireSpellUuid
      && (e.system.services ?? 0) >= 1);
    if (!eligible.length) {
      return ui.notifications.warn(`No bound elemental can sustain ${spell.name}: it needs a ${spell.system.category === "health" ? "— no elemental sustains health spells" : "matching element"}, Force left, a service owed, and no other service (p.141–142).`);
    }
    const options = eligible.map(e => `<option value="${e.uuid}">${foundry.utils.escapeHTML(e.name)}
      — Force ${e.system.effectiveForce}, ${e.system.services} service${e.system.services === 1 ? "" : "s"}</option>`).join("");
    const uuid = await foundry.applications.api.DialogV2.prompt({
      window: { title: `Elemental sustains ${spell.name}` },
      content: `<p>Costs 1 service. It sustains the spell for one Combat Turn per point of its Force; when that runs out, the spell ends unless you take it back first (SR2E p.142).</p>
        <div class="form-group"><select name="spirit">${options}</select></div>`,
      ok: { label: "Sustain", callback: (ev, button) => button.form.elements.spirit.value },
      rejectClose: false
    });
    if (!uuid) return;
    const spirit = await fromUuid(uuid);
    if (spirit) await elementalTransition(spirit, "startSustain", { spell });
  },

  /**
   * The mage takes a spell back from the elemental sustaining it (p.142) —
   * the +2 TN returns. Only before the elemental's Force is spent.
   * @this {ApplicationV2}
   */
  elementalTakeOver: async function(event, target) {
    event.preventDefault();
    const spell = this.document.items.get(target.closest("[data-item-id]")?.dataset.itemId);
    const holder = spell && elementalHolderOf(spell);
    if (holder) await elementalTransition(holder, "takeOver");
  },

  /**
   * Toggle whether a sustained spell is held by a spell lock — locked spells
   * impose no sustain penalty (SR2E p.137).
   * @this {ApplicationV2}
   */
  /**
   * Restock an expendable fetish (SR2E p.133): bind gear of the learned kind.
   * @this {ApplicationV2}
   */
  bindFetish: async function(event, target) {
    event.preventDefault();
    event.stopPropagation();
    const spell = this.document.items.get(target.closest("[data-item-id]")?.dataset.itemId);
    if (!spell) return;
    const label = spell.system.fetish?.label ?? "";
    const candidates = this.document.items.filter(i => i.type === "gear" && i.name === label
      && !i.getFlag("sr2e", "fetishFor"));
    if (!candidates.length) return ui.notifications.info(`No unbound gear named “${label}” — add some, then bind it.`);
    for (const g of candidates) await bindFetishStock(spell, g);
  },

  /**
   * Ritual sorcery (SR2E p.133): the GM starts a ritual with this spell.
   * @this {ApplicationV2}
   */
  ritualCast: async function(event, target) {
    event.preventDefault();
    event.stopPropagation();
    const spell = this.document.items.get(target.closest("[data-item-id]")?.dataset.itemId);
    if (spell) return startRitual(spell);
  },

  toggleSpellLock: async function(event, target) {
    event.preventDefault();
    const itemId = target.closest("[data-item-id]")?.dataset.itemId;
    const item = this.document.items.get(itemId);
    if (!item || !item.system.sustaining) return;
    if (!item.system.spellLocked) {
      const why = spellBlockedByElemental(item)
        ?? (elementalHolderOf(item) ? `${elementalHolderOf(item).name} sustains ${item.name} — take it over first.` : null);
      if (why) return ui.notifications.warn(why);
    } else {
      // Unlocking hands the spell back to the magician: not alongside an
      // exclusive spell (p.133).
      const excl = exclusiveBlock(this.document, { adding: item });
      if (excl) return ui.notifications.warn(excl);
    }
    return item.update({ "system.spellLocked": !item.system.spellLocked });
  },

  /**
   * Quicken a sustained spell — an initiate pays Karma (= the spell's Force) to
   * make it permanent with no sustaining penalty (Grimoire p.44).
   * @this {ApplicationV2}
   */
  quickenSpell: async function(event, target) {
    event.preventDefault();
    const itemId = target.closest("[data-item-id]")?.dataset.itemId;
    const item = this.document.items.get(itemId);
    if (!item || item.type !== "spell") return;
    return item.quickenSpell();
  },

  /**
   * Spend Good Karma on advancement (SR2E p.190–191): the shared `advancementOptions` / `karmaTransition`
   * (rules/sr2e-rules.mjs) price every row, as the standalone character generator does — attributes (the new rating,
   * ×2 above the racial maximum with the GM's approval), general skills (2×, languages 1×), Concentrations (1.5×,
   * rounded up), Specializations (1×), and a new Concentration or Specialization from the rating it starts on.
   * @this {ApplicationV2}
   */
  advanceKarma: async function(event, target) {
    event.preventDefault();
    const actor = this.document;
    const { advancementOptions, karmaTransition } = await import("../rules/sr2e-rules.mjs");
    const { karmaContext, karmaSource, applyKarmaRecord } = await import("../karma-advance.mjs");
    const ctx = karmaContext(actor), source = karmaSource(actor), available = actor.system.karma?.current ?? 0;
    const esc = foundry.utils.escapeHTML;
    const opts = advancementOptions(source, ctx);
    const row = (o, i) => `<option value="${i}"${o.cost > available ? " disabled" : ""}>${esc(o.label)} — ${o.cost} Karma${o.needs.includes("gmApproved") ? " (above the racial maximum: GM approval, ×2)" : ""}${o.needs.includes("libraryConfirmed") ? " (needs a sorcery library)" : ""}</option>`;
    const attrs = opts.map((o, i) => [o, i]).filter(([o]) => o.target.attribute).map(([o, i]) => row(o, i)).join("");
    const skills = opts.map((o, i) => [o, i]).filter(([o]) => o.target.itemId).map(([o, i]) => row(o, i)).join("");
    const skillItems = actor.items.filter(i => i.type === "skill").sort((a, b) => a.name.localeCompare(b.name));
    // A new skill (1 Good Karma for rating 1, p.191): any skill in the system's compendium not yet known.
    const pack = game.packs.get("sr2e.skills"), known = new Set(skillItems.map(s => s.name.toLowerCase()));
    const learnable = pack ? [...(await pack.getIndex())].filter(e => !known.has(e.name.toLowerCase())).sort((a, b) => a.name.localeCompare(b.name)) : [];
    let pick = null;
    const action = await foundry.applications.api.DialogV2.wait({
      window: { title: `Karma Advancement — ${available} Good Karma available` },
      rejectClose: false,
      content: `<div>
        <div class="form-group"><label>Raise:</label><select name="advance"><option value="">—</option>
          <optgroup label="Attributes (the new rating; ×2 above the racial maximum)">${attrs}</optgroup>
          ${skills ? `<optgroup label="Skills (general 2×, Concentration 1.5×, Specialization 1×, language 1× the new rating)">${skills}</optgroup>` : ""}
        </select></div>
        <div class="form-group"><label>Or add to:</label><select name="addTo"><option value="">—</option>${skillItems.map(s => `<option value="${s.id}">${esc(s.name)}</option>`).join("")}</select>
          <select name="addKind"><option value="newConcentration">a Concentration</option><option value="newSpecialization">a Specialization</option></select>
          <input type="text" name="addName" placeholder="name" maxlength="60"></div>
        ${learnable.length ? `<div class="form-group"><label>Or learn:</label><select name="learn"><option value="">—</option>${learnable.map(e => `<option value="${e._id}">${esc(e.name)} — 1 Karma</option>`).join("")}</select></div>` : ""}
        <label class="checkbox"><input type="checkbox" name="gmApproved"> GM approves a raise above the racial maximum</label>
        <label class="checkbox"><input type="checkbox" name="libraryConfirmed"> A sorcery library rated at least the new Sorcery rating</label>
        <p style="margin:4px 0 0;font-size:10px;color:#aaa1c0;">Costs per SR2E p.190–191. Reaction, Essence and Magic can never be raised directly.</p>
      </div>`,
      buttons: [
        { action: "advance", label: "Advance", default: true, callback: (e, button) => {
          const f = button.form.elements;
          pick = { index: f.advance.value, addTo: f.addTo.value, addKind: f.addKind.value, addName: f.addName.value, learn: f.learn?.value ?? "",
            gmApproved: f.gmApproved.checked, libraryConfirmed: f.libraryConfirmed.checked };
        } },
        { action: "cancel", label: "SR2E.Dialog.Cancel" }
      ]
    });
    if (action !== "advance" || !pick) return;
    let t = pick.addTo ? { itemId: pick.addTo, [pick.addKind]: pick.addName } : opts[Number(pick.index)]?.target;
    if (pick.learn) {
      const doc = await pack.getDocument(pick.learn);
      t = doc ? { newSkill: { ...doc.toObject(), _stats: { ...(doc.toObject()._stats ?? {}), compendiumSource: doc.uuid } }, newId: foundry.utils.randomID() } : null;
    }
    if (!t) return;
    const r = karmaTransition(source, { advance: { ...t, gmApproved: pick.gmApproved, libraryConfirmed: pick.libraryConfirmed } }, ctx);
    if (!r.ok) return ui.notifications.warn(r.reason);
    if (!(await applyKarmaRecord(actor, r.record))) return;
    return ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor }),
      content: `<div class="sr2e-item-card"><strong>Advancement:</strong> ${esc(r.record.summary)} <em>(${available - r.record.cost} Good Karma left)</em></div>`
    });
  },

  /**
   * Cycle astral state: Physical → Perceiving → Projecting → Physical (p.145).
   * @this {ApplicationV2}
   */
  toggleAstral: async function(event, target) {
    event.preventDefault();
    const sys = this.document.system;
    // A shapeshifter projects only in human form, as a full magician (Companion p.37).
    const noProject = this.document.type === "character" && shapeshifterOf("character", sys)
      && (sys.shapeshifter.form === "animal" || sys.magic?.type !== "full_magician");
    const order = noProject ? ["none", "perceiving"] : ["none", "perceiving", "projecting"];
    const cur = this.document.system.astralState ?? "none";
    const next = order[(order.indexOf(cur) + 1) % order.length];
    // Rigger 2 p.55: returning to a body in a MOVING chase vehicle takes an Intelligence (8) Test; a miss tries again.
    if (cur === "projecting") {
      const { returnToMovingBody } = await import("../chase.mjs");
      if (!await returnToMovingBody(this.document)) return;
    }
    await this.document.update({ "system.astralState": next });
    if (next !== "none") {
      ChatMessage.create({
        speaker: ChatMessage.getSpeaker({ actor: this.document }),
        content: `<div class="sr2e-item-card"><strong>${foundry.utils.escapeHTML(this.document.name)}</strong> is now ${game.i18n.localize("SR2E.Astral." + next.charAt(0).toUpperCase() + next.slice(1))}.</div>`
      });
    }
  },

  /**
   * Make an astral attack (SR2E p.147). Prompts for damage type.
   * @this {ApplicationV2}
   */
  astralAttack: async function(event, target) {
    event.preventDefault();
    const actor = this.document;
    const opts = await promptAstralOptions(actor, "attack");
    if (!opts) return;
    return actor.rollAstralAttack(opts);
  },

  /**
   * Clear the character's magical tradition — resets magic.type and
   * magic.tradition to "none". Triggered by the × button on the magic tab.
   * @this {ApplicationV2}
   */
  clearTradition: async function(event, target) {
    return this.document.update({
      "system.magic.type":      "none",
      "system.magic.tradition": "none",
      "system.magic.skill":     "none",
      "system.magic.totem":     ""
    });
  },

  /**
   * Change nuyen by hand: add/subtract an amount, or set the balance. Both run in the money
   * queue against the LIVE balance, so a purchase landing meanwhile isn't overwritten.
   * @this {ApplicationV2}
   */
  editNuyen: async function(event, target) {
    const actor = this.document;
    const pick = await amountDialog(`${actor.name}: Nuyen`, actor.system.nuyen, "¥");
    if (!pick) return;
    const ok = await moneyQueue(actor, () => adjustNuyen(actor, pick.mode === "set" ? pick.amount - (actor.system.nuyen ?? 0) : pick.amount), "nuyen edit");
    if (!ok) ui.notifications.warn("That would take nuyen below 0 — not changed.");
  },

  /**
   * Change Good Karma by hand (add/subtract or set), against the live value. Total Earned stays
   * the Bio tab's own field: this doesn't guess whether a change is an award or a correction.
   * @this {ApplicationV2}
   */
  /**
   * Luck roll (table house rule, not in the book): the character's Karma Pool rating in dice against a TN the
   * table names. Spends nothing; no character modifiers (tnPolicy "equipment"), so the TN is exactly the one typed.
   * @this {ApplicationV2}
   */
  rollKarmaLuck: async function(event) {
    event.preventDefault();
    const actor = this.document;
    const dice = actor.system.karma?.poolMax ?? 0;
    if (dice < 1) return ui.notifications.warn(game.i18n.localize("SR2E.KarmaLuck.NoPool"));
    const opts = await promptRollOptions(actor, { showPools: false, baseDice: 0 });
    if (!opts) return;
    return actor.rollSuccessTest(dice, opts.tn, { label: RL("KarmaLuck"), tnPolicy: "equipment",
      miscDice: opts.miscDice, miscLabel: opts.miscLabel });
  },
  editKarma: async function(event, target) {
    const actor = this.document;
    const pick = await amountDialog(`${actor.name}: Good Karma`, actor.system.karma.current, "");
    if (!pick) return;
    const next = pick.mode === "set" ? pick.amount : (actor.system.karma.current ?? 0) + pick.amount;
    if (next < 0) return ui.notifications.warn("That would take Good Karma below 0 — not changed.");
    await actor.update({ "system.karma.current": next });
  },

  /**
   * Open a FilePicker to change the actor portrait.
   * In V13 ApplicationV2, data-edit="img" is not automatically handled,
   * so we wire it up via data-action="editImage".
   * @this {ApplicationV2}
   */
  editImage: async function(event, target) {
    event.preventDefault();
    const actor = this.document;
    // data-edit names another image field (the Matrix icon); the portrait by default.
    const field = target?.dataset?.edit || "img";
    // V13: the global FilePicker is deprecated; use the namespaced implementation
    const FilePickerImpl = foundry.applications.apps.FilePicker.implementation;
    const fp = new FilePickerImpl({
      type: "image",
      current: foundry.utils.getProperty(actor, field),
      callback: async (path) => {
        await actor.update({ [field]: path });
      }
    });
    fp.browse();
  },

  /**
   * Download this actor — stats, items, effects and all — as a JSON backup.
   *
   * Foundry's own exportToJSON does the work (same payload as the sidebar's
   * "Export Data"); this only surfaces it on the sheet, where a player is when
   * they actually want a safety copy. Restoring is the sidebar's native
   * "Import Data" on an actor, so the round trip needs no code from us.
   * @this {ApplicationV2}
   */
  exportJson: async function(event, target) {
    event.preventDefault();
    await this.document.exportToJSON();
  }
};

export {
  SHARED_ACTIONS, detectAttackTarget, promptWeaponAttackOptions,
  // Individual handlers the per-subclass action maps in actor-sheet.mjs reference
  // directly (NPC / vehicle / spirit / IC / host sheets).
  onAddItem, onDeleteItem, onEditItem,
  onRollAttribute, onRollSkill, onRollInitiative, onRollWeapon,
  onMatrixAttack, onMatrixPerception, onResetHostTally, onVR2Maneuver, onVR2Redetect, onHostSheafAdd, onHostSheafRemove
};
