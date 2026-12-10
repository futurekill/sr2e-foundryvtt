import { droneGunneryDice } from "../rules/drone-rules.mjs";
import { passengerGate, passengerLimit, vehicleSpellMods } from "../chase.mjs";
import { adeptPowersWork, weaponUsable, inAnimalForm } from "../rules/shapeshift-rules.mjs";
import { parseDrainCode } from "../data/item-data.mjs";
import { moneyQueue, applyUpdate } from "../money.mjs";
import { cymMagicTN } from "../rules/cym-rules.mjs";
import { createArea, canCreateArea } from "../areas.mjs";
import { firstTarget, targetTokens } from "../targeting.mjs";
import { playCombatFx } from "../integrations.mjs";
import { sfxFlags, playSfx } from "../sfx.mjs";
import { SFX_KEYS } from "../sfx-manifest.mjs";
import { attackSound, spellSound } from "../rules/combat-sound-rules.mjs";
import { spellBlockedByElemental, elementalHolderOf, detachElementalHolder, elementalTransition, boundElementals, reservedDiceFor } from "../elementals.mjs";
import { adeptPowerKey, phaseFireBlock, throwingWeaponRange, rangedArmorType, isSlowMissile, burstRounds, burstFired, spellForces, rangedEngagement, rangeBracketFor, thrownRange, shiftRangeBracket, recoilPenalty, burstDamageBonus, tracerRounds, tracerTnMod, drainTargetNumber, netToSteps, quickeningKarmaRange, centeringDrainBonus, centeringPenaltyReduction, centeringTestTN, areaSpellGeometry, successesAtTN, areaTargetEligible, spellCastDice, manipulationDamage, stageLevel, testTotalSuccesses, elementalAidsCategory, planElementalTransition, shotgunSpread, accessorySummary, gyroReduction, biowareHealingTnMod, iceSheetSide, isAntiVehicleOrdnance, appliesBoneLacingPhysical, unarmedPhysicalPower, healingDrainLevel, woundLevel,
         canCallShot, canAim, aimTnReduction, CALLED_SHOT_TN, CALLED_SHOT_STEPS, resolveBarrier, adjustedBarrierRating, focusEligibleFor, clampFocusAllocation, effectiveSkillRating, cyclopsRangedTN} from "../rules/sr2e-rules.mjs";
import { powerCardButtons, adeptCentering } from "../adept-powers.mjs";
import { poolsLocked } from "../chase-state.mjs";
import { phaseKey, engagedRecord, currentRecoil, enqueueAttack } from "../engagement.mjs";
import { preCastBlock, fetishCheck, exclusiveBlock } from "../restricted-spells.mjs";
import { spellEffectKind, igniteFromCast, startPoltergeist, placeIceSheet, endSpellEffect } from "../spell-effects.mjs";
import { promptForCanvasPoint } from "../placement.mjs";
import { workingImplant } from "../drugs.mjs";
import { renderNetCard } from "../nets.mjs";
import { netKind } from "../rules/net-rules.mjs";
import { isCardResolved } from "../astral-combat.mjs";

/** A localized roll label (SR2E.RollLabel.*); the English text is the label as it always read. */
import { RL } from "../util/roll-label.mjs";
import { controllerOf, gmCall } from "../vehicle-play.mjs";
import { defenseQueue } from "../spell-defense.mjs";
import { manualExtras, sensorGunneryTN, vehicleRecoil } from "../rules/vehicle-gunnery-rules.mjs";
import { isRigger2, r2Option } from "../vehicle-mode.mjs";
import { subsysLevelOf, NO_BONUS_TN } from "../rules/vehicle-subsystem-rules.mjs";
import { ammoQueued, queuedReload, spendRounds } from "../vehicle-ammo.mjs";
import { validateSplit } from "../rules/spell-rules.mjs";
import { renderSpellResistCard, combatSpellMode, combatSpellDamage, planCombatTargets, movementTN, postCombatSpellCards,
         resolveMisfire } from "../combat-spells.mjs";

const SPELL_TN_CONTEXT = { kind: "spell", magic: true };

/** A restricted-use spell's short label (p.133). */
function restrictionLabel(r) {
  return { exclusive: "exclusive", fetishReusable: "reusable fetish", fetishExpendable: "expendable fetish" }[r] ?? "";
}

// ---------------------------------------------------------------------------
// DAMAGE CODE EVALUATION
// ---------------------------------------------------------------------------

/**
 * Evaluate a SR2E damage code string, resolving attribute-based formulas
 * using the supplied actor's derived stats.
 *
 * Supported formats
 *   "9M"       — plain numeric  (power 9, level M)
 *   "(Str+3)S" — formula        (power = actor.strength.value + 3, level S)
 *   "(Body)L"  — formula        (power = actor.body.value, level L)
 *
 * Attribute keywords (case-insensitive):
 *   Str / Strength, Bod / Body, Qui / Quickness,
 *   Int / Intelligence, Wil / Willpower,
 *   Cha / Charisma,   Rea / Reaction
 *
 * @param {string}     code  - Raw damage code from the weapon item.
 * @param {Actor|null} actor - Attacking actor (required for formula codes).
 * @returns {{ power: number, level: string }}
 */
export function evaluateDamageCode(code, actor = null, { strength = null } = {}) {
  if (!code) return { power: 0, level: "M" };

  // 1. Plain numeric code — "9M", "6S", "4D"
  const simpleMatch = code.match(/^(\d+)(L|M|S|D)$/i);
  if (simpleMatch) {
    return { power: parseInt(simpleMatch[1]), level: simpleMatch[2].toUpperCase() };
  }

  // 2. Formula code — "(Str+3)S", "(Body)L"
  const formulaMatch = code.match(/^\(([^)]+)\)(L|M|S|D)$/i);
  if (formulaMatch && actor?.system) {
    const expr  = formulaMatch[1];
    const level = formulaMatch[2].toUpperCase();
    const sys   = actor.system;
    // A per-attack Strength (leading with one limb, Cybertechnology p.50).
    const str   = Number.isFinite(strength) ? strength : (sys.strength?.value ?? 0);

    // Longest keys first so "strength" isn't shadowed by "str"
    const ATTR_MAP = {
      strength:     str,
      intelligence: sys.intelligence?.value ?? 0,
      quickness:    sys.quickness?.value    ?? 0,
      willpower:    sys.willpower?.value    ?? 0,
      charisma:     sys.charisma?.value     ?? 0,
      reaction:     sys.reaction?.value     ?? 0,
      body:         sys.body?.value         ?? 0,
      str:          str,
      bod:          sys.body?.value         ?? 0,
      qui:          sys.quickness?.value    ?? 0,
      int:          sys.intelligence?.value ?? 0,
      wil:          sys.willpower?.value    ?? 0,
      cha:          sys.charisma?.value     ?? 0,
      rea:          sys.reaction?.value     ?? 0,
    };

    // Substitute attribute names (sorted longest-first to prevent partial matches)
    const keys = Object.keys(ATTR_MAP).sort((a, b) => b.length - a.length);
    let resolved = expr.toLowerCase();
    for (const key of keys) {
      resolved = resolved.replace(new RegExp(`\\b${key}\\b`, "g"), String(ATTR_MAP[key]));
    }

    // After substitution only digits and arithmetic operators should remain
    if (/^[\d\s+\-*/().]+$/.test(resolved)) {
      try {
        // Roll.safeEval is Foundry's sandboxed arithmetic evaluator — unlike
        // Function()/eval it works under strict Content Security Policies.
        const power = Math.max(0, Math.floor(Roll.safeEval(resolved)));
        return { power, level };
      } catch { /* fall through to default */ }
    }
  }

  return { power: 0, level: "M" };
}

/**
 * Render the opposed melee attack card (SR2E p.100–101).
 *
 * State persisted in flags.sr2e.melee:
 *   { attackerUuid, attackerName, weaponName, successes, power, level,
 *     damageType, resolved, resolution? }
 *
 * The defender answers with the Defend button (their own Combat Skill test;
 * most successes hits, ties favour the attacker, and a winning defender
 * strikes back) or concedes via Undefended.
 */
/**
 * Render the curative-spell card (SR2E p.155).
 *
 * State persisted in flags.sr2e.healing:
 *   { spellName, casterName, subjectUuid, subjectName, successes, hurt,
 *     testMessageId, resolved }
 *
 * Boxes healed = successes, but the magician may divert some into reducing the
 * maintenance time, so the patient's own client resolves the split via the
 * button rather than this path silently applying boxes. The successes live in
 * flags as well as the button's dataset so a Karma spend on the casting test
 * can correct the offer instead of leaving a stale number on the card.
 */
export function renderHealingCard(state) {
  const esc = foundry.utils.escapeHTML;
  const s = state.successes;
  return `<div class="sr2e-damage-result">
    <strong>${esc(state.spellName)} on ${esc(state.subjectName)}</strong>
    — <strong>${s}</strong> success${s === 1 ? "" : "es"}
    to spend on boxes healed and/or reducing the maintenance time.
    ${state.resolved ? `<br><strong>Applied.</strong>` : state.hurt ? `<br><button class="sr2e-apply-healing-btn"
        data-actor-uuid="${state.subjectUuid}"
        data-successes="${s}"
        data-spell-name="${esc(state.spellName)}"
        data-caster-name="${esc(state.casterName)}"
        title="Split the successes between healing boxes and reducing the time the spell must be maintained (SR2 p.155)">✚ Apply Healing</button>`
      : `<br><em>${esc(state.subjectName)} has no Physical damage to heal.</em>`}
  </div>`;
}

export function renderMeleeAttackCard(state) {
  const esc = foundry.utils.escapeHTML;
  const buttons = state.resolved ? "" : `
    <div class="sr2e-karma-actions">
      <button type="button" class="sr2e-resist-btn sr2e-defend-btn"
              title="Select the defending token, then roll your Combat Skill vs TN 4 + melee modifiers (SR2E p.100). Most successes hits — a winning defender strikes back!">
        ⚔ Defend
      </button>
      <button type="button" class="sr2e-resist-btn sr2e-undefended-btn"
              title="No defense (unaware, conceding, or no action available): the attack resolves against 0 defense successes.">
        Undefended
      </button>
    </div>`;

  return `<div class="sr2e-damage-result">
    <strong>${esc(state.attackerName)} attacks with ${esc(state.weaponName)}</strong>
    — ${state.successes} success${state.successes === 1 ? "" : "es"}
    <br><em>Base damage ${state.power}${state.level}${state.damageType === "stun" ? " Stun" : ""}.
    Opposed melee: the defender rolls their own Combat Skill (SR2E p.100).</em>
    ${state.resolution ?? ""}
    ${buttons}
  </div>`;
}

// The combat spell card lives with its resolver (module/combat-spells.mjs).
export { renderSpellResistCard };

/**
 * A ranged weapon's damage card (SR2E p.91), rendered from its flag state so a
 * Karma spend on the attack test can re-render it (see _syncDependentCards).
 * Net staging: the button carries the pre-staging level and the attacker's
 * successes. At 0 successes it reads "Miss" with no button; a revived shot that
 * was declared through a barrier is left to the GM (no button).
 *
 * state: { testMessageId, successes, resolved, weaponName, attackerName,
 *   attributed, targetUuid, power, basePower, baseLevel, ratedLevel, calledShot,
 *   armorType, damageType, armorCalc, armorMod, ammoName, powerNote, codeText, barrier }
 */
export function renderRangedDamageCard(state) {
  const esc = foundry.utils.escapeHTML;
  const n = state.successes ?? 0;
  const attrib = state.attributed && state.attackerName ? `${esc(state.attackerName)}'s ` : "";
  const hint = state.targetUuid ? "" :
    `<br><em class="sr2e-hint">No target was set — whoever resists should select their token first.</em>`;
  const ammoLine = state.ammoName ? `<br><em>Loaded: ${esc(state.ammoName)}</em>` : "";
  let body;
  if (n <= 0) {
    body = `<strong>${attrib}${esc(state.weaponName)}: Miss</strong> <em>(no successes — Karma can still turn it into a hit)</em>`;
  } else if (state.barrier) {
    body = `<strong>${attrib}${esc(state.weaponName)} Damage:</strong> ${state.power}${state.baseLevel}
      <br><em>Revived by Karma, but the shot was declared through a barrier (rating ${state.barrier.rating}) that was never resolved —
      the GM resolves this shot by hand (SR2E p.98).</em>`;
  } else {
    body = `<strong>${attrib}${esc(state.weaponName)} Damage:</strong> ${state.power}${state.baseLevel}${state.powerNote ?? ""}
      <br><em>Base: ${esc(state.codeText)} | ${n} success${n === 1 ? "" : "es"} — staged on the net against the target's resistance roll (p.91)</em>
      ${ammoLine}${hint}`;
  }
  const button = n > 0 && !state.barrier && !state.resolved ? `
    <br><button class="sr2e-resist-btn" data-ranged="1"
            data-power="${state.power}" data-base-power="${state.basePower}"
            data-level="${state.baseLevel}" data-armor-type="${state.armorType}"
            data-damage-type="${state.damageType}" data-armor-calc="${state.armorCalc}"
            data-armor-mod="${state.armorMod}" data-ammo-name="${esc(state.ammoName ?? "")}" data-material="${esc(state.material ?? "")}"
            data-target-uuid="${state.targetUuid ?? ""}" data-attacker-successes="${n}"
            data-stage="net" data-stage-vs="${n}"
            data-rated-level="${state.ratedLevel}" data-called-shot="${state.calledShot ? 1 : 0}"
            title="Defender rolls Body vs. TN = Power − Armor; damage stages on net successes (SR2E p.91)">
      ${game.i18n.localize("SR2E.Chat.ResistDamage")}
    </button>` : "";
  // Missile Parry (Grimoire p.34; CSH p.104): a slow missile can be caught by an adept with the power.
  const parryBtn = n > 0 && !state.barrier && !state.resolved && state.parry
    ? ` <button type="button" class="sr2e-parry-btn" title="An adept with Missile Parry catches it: Reaction (+ Combat Pool) vs 10 − the range TN; more successes than the attacker's (Grimoire p.34). A Free Action.">Missile Parry</button>` : "";
  return `<div class="sr2e-damage-result">${body}${state.resolved ? "<br><strong>Resolved.</strong>" : ""}${button}${parryBtn}</div>`;
}

/**
 * Area-weapon launcher (core p.96): "Resolve Blast" / "Deploy Smoke". Flag
 * state `blastLaunch`; once launched it shows the successes the launch used.
 */
export function renderBlastLauncher(state) {
  const esc = foundry.utils.escapeHTML;
  const hits = state.launchSuccesses ?? state.successes ?? 0;
  const isSmoke = state.blastType === "smoke";
  const blurb = isSmoke
    ? `smoke, ${hits > 0 ? "on target" : "<em>off-target — it drifts</em>"}`
    : `${state.basePower}${state.baseLevel} blast, ${hits > 0 ? `${hits} net hit${hits === 1 ? "" : "s"}` : "<em>off-target — it scatters</em>"}`;
  return `<div class="sr2e-damage-result">
    <strong>${esc(state.name)}</strong> — ${blurb}.
    ${state.resolved ? "<br><strong>Launched.</strong>" : `<br>
    <button class="sr2e-blast-btn" data-launch="1"
            title="Roll scatter, drop the template at ground zero, and resolve every token in the area (core p.96)">
      ${isSmoke ? "💨 Deploy Smoke" : "💥 Resolve Blast"}
    </button>`}
  </div>`;
}

/** Shotgun shot-round spread launcher (SR2E p.95). Flag state `spreadLaunch`. */
export function renderSpreadLauncher(state) {
  const esc = foundry.utils.escapeHTML;
  const hits = state.launchSuccesses ?? state.successes ?? 0;
  return `<div class="sr2e-damage-result">
    <strong>${esc(state.name)}</strong> — shot rounds (choke ${state.choke}), ${hits > 0 ? `${hits} success${hits === 1 ? "" : "es"}` : "<em>miss</em>"} at ${state.distance ?? "?"} m.
    ${state.resolved ? "<br><strong>Resolved.</strong>" : `<br>
    <button class="sr2e-spread-btn" data-launch="1"
            title="Drop the spread cone and resolve every target in it (SR2E p.95)">🔫 Resolve Spread</button>`}
  </div>`;
}

/**
 * Bring a freshly posted dependent card up to its test's CURRENT total — Karma
 * may have landed while it was being created, before _syncDependentCards could
 * find it. Bounded (3 passes), like _reconcileManipCards.
 */
export async function reconcileDependentCard(msg, key, render) {
  for (let pass = 0; pass < 3; pass++) {
    const live = msg && game.messages.get(msg.id);
    const st = live?.flags?.sr2e?.[key];
    if (!st || st.resolved || isCardResolved(live, key) || !live.canUserModify(game.user, "update")) return;
    const t = game.messages.get(st.testMessageId)?.flags?.sr2e?.test;
    const now = t ? testTotalSuccesses(t) : st.successes;
    if (now === st.successes) return;
    const next = { ...st, successes: now };
    await live.update({ content: render(next), [`flags.sr2e.${key}`]: next });
  }
}

/**
 * Damage card for a damaging manipulation spell (Flamethrower, Spark, Flame
 * Bomb — SR2E p.158): the target's "Spell Resistance Test is actually a Damage
 * Resistance Test, as in Ranged Combat" (p.131), so the button is an ordinary
 * Resist Damage button — Body + Combat Pool vs Power − ½ Impact armour, with
 * the p.91 complete miss. Flag-backed (`flags.sr2e.manipDamage`) so a Karma
 * spend on the casting test re-renders it: the level and the complete-miss
 * threshold are derived from `successes` here, never baked in. At 0 successes
 * the spell fizzles and there is no button — a Karma reroll can bring it back.
 *
 * state: { testMessageId, casterName, spellName, targetUuid, targetName,
 *          basePower, baseLevel, successes, resolved, area }
 */
export function renderManipDamageCard(state) {
  const esc = foundry.utils.escapeHTML;
  const n = state.successes ?? 0;
  // Cards written since net staging (staging:"net") carry the BASE level and
  // stage on caster vs target successes at resist time (p.91 via p.130). An
  // older card pre-staged the caster's successes and resolves as it displays.
  const net = state.staging === "net";
  const level = net ? state.baseLevel : stageLevel(state.baseLevel, netToSteps(n));
  const at = state.targetName ? ` at <strong>${esc(state.targetName)}</strong>` : "";
  const line = n <= 0
    ? `<em>The spell fizzles — no successes, no damage.</em>`
    : net
    ? `<strong>${state.basePower}${level}</strong> physical <em>(${n} success${n === 1 ? "" : "es"} —
       staged on the net against the target's resistance roll, p.91/p.130)</em>`
    : `<strong>${state.basePower}${level}</strong> physical <em>(base ${state.basePower}${state.baseLevel},
       ${n} success${n === 1 ? "" : "es"} — up one level per 2, p.158)</em>`;
  const hint = n > 0 && !state.resolved
    ? (state.targetUuid ? "" : `<br><em class="sr2e-hint">No target was set — whoever resists should select their token first.</em>`)
      + (state.area ? `<br><em class="sr2e-hint">One TN for the whole blast; cover or visibility that differs per victim is the GM's call.</em>` : "")
      + `<br><em class="sr2e-hint">Spell Defense dice (p.132), if the GM allows them here: add them as misc dice in the resist dialog.</em>`
    : "";
  const button = n > 0 && !state.resolved ? `
    <div class="sr2e-karma-actions">
      <button type="button" class="sr2e-resist-btn" data-manip="1"
              data-power="${state.basePower}" data-base-power="${state.basePower}"
              data-level="${level}" data-armor-type="impact" data-armor-calc="half_impact"
              data-armor-mod="0" data-ammo-name="" data-damage-type="physical"
              data-target-uuid="${state.targetUuid ?? ""}" data-attacker-successes="${n}"
              ${net ? `data-stage="net" data-stage-vs="${n}"` : ""}
              title="Body (+ Combat Pool) vs Power − ½ Impact armour (SR2E p.158)">
        ${game.i18n.localize("SR2E.Chat.ResistDamage")}
      </button>
    </div>` : "";
  return `<div class="sr2e-damage-result">
    <strong>${esc(state.casterName)}'s ${esc(state.spellName)}</strong>${at} — ${line}
    ${state.resolved ? `<br><strong>Resolved.</strong>` : ""}${hint}
    ${button}
  </div>`;
}

/**
 * Whether a damaging manipulation card has been resisted. The resolver may not
 * own the caster's card, so resolution is proven by the resolver's OWN outcome
 * message, which carries `flags.sr2e.resolves = <card id>`.
 * @param {ChatMessage} message
 */
export function isManipCardResolved(message) {
  if (message?.flags?.sr2e?.manipDamage?.resolved) return true;
  return !!game.messages?.some(m => m.flags?.sr2e?.resolves === message?.id);
}

/**
 * Extended Item document for the Shadowrun 2E system.
 */
export class SR2EItem extends Item {

  /**
   * A restricted-use spell's restriction and fetish are chosen when it is
   * learned and are permanent (SR2E p.133): only the GM may change them on a
   * spell someone owns. Learning another version is the in-rules route.
   * @override
   */
  async _preUpdate(changed, options, user) {
    const allowed = await super._preUpdate(changed, options, user);
    if (allowed === false) return false;
    const isGM = typeof user === "string" ? !!game.users.get(user)?.isGM : !!user?.isGM;
    if (this.type === "spell" && this.parent && !isGM) {
      const touches = foundry.utils.hasProperty(changed, "system.restriction")
        || foundry.utils.hasProperty(changed, "system.fetish");
      const changes = touches && (
        (foundry.utils.hasProperty(changed, "system.restriction")
          && foundry.utils.getProperty(changed, "system.restriction") !== this.system.restriction)
        || (foundry.utils.hasProperty(changed, "system.fetish")
          && JSON.stringify({ ...this.system.fetish, ...foundry.utils.getProperty(changed, "system.fetish") })
             !== JSON.stringify(this.system.fetish)));
      if (changes) {
        ui.notifications?.warn(`${this.name}: a restricted-use choice is permanent — learn the spell again to know another version (SR2E p.133).`);
        return false;
      }
    }
    return allowed;
  }

  /**
   * Roll the item (context-dependent based on type).
   * @param {object} [options] - Roll options
   * @returns {Promise}
   */
  /**
   * A real weapon OR a cyber-implant weapon (spurs, hand razors) flagged
   * `isWeapon`. The single predicate used to decide "does this attack?" across
   * roll(), the combat lists, and melee-defense selection — so a cyber-blade is
   * a weapon where it matters (attack/defence) without becoming one where it
   * doesn't (ammo, accessories, reload, vehicle mounts, weapon-focus bonding).
   */
  get isWeaponLike() {
    return this.type === "weapon"
      || (this.type === "cyberware" && this.system.isWeapon === true && !this.system.secondhandFailed);   // failed: SSC p.100
  }

  async roll(options = {}) {
    const actor = this.parent;
    if (!actor) return;

    // Weapons and weapon-cyberware both attack through the shared path.
    if (this.isWeaponLike) return this._rollWeaponAttack(options);

    switch (this.type) {
      case "spell":
        return this._rollSpellcast(options);
      case "skill":
        return this._rollSkillTest(options);
      case "program":
        return this._rollProgramAction(options);
      case "adept_power":
        return this._displayPowerCard();
      default:
        return this._displayItemCard();
    }
  }

  /**
   * Post the adept-power reference card. Shared by the sheet's use-power action
   * and hotbar `roll()`. Adept powers are passive/derived — this shows the
   * power's stats and how to invoke it (Killing Hands via the attack dialog); it
   * does NOT toggle any state.
   */
  async _displayPowerCard() {
    const actor = this.parent;
    const s = this.system;
    // The sourcebook powers (docs/archive/plans/PLAN-sourcebook-adept-powers.md): say what the system does with each.
    const key = adeptPowerKey(this) ?? "";
    const BY_HAND = ["attribute_boost", "missile_parry", "extended_missile_parry", "suspended_state", "enhanced_centering"];
    const invoke = /killing hands/i.test(this.name)
      ? `<br><em>Invoke via the "Killing Hands" checkbox on an Unarmed Strike attack.</em>`
      : key === "attribute_boost" || key === "suspended_state" ? "<br>"
      : key === "enhanced_centering" ? `<br><em>Tick "Center first" in a covered skill's roll dialog (Grimoire p.44).</em>`
      : BY_HAND.includes(key) ? `<br><em>Not automated yet: roll it by hand (Grimoire p.34; CSH p.104).</em>`
      : key === "enhanced_perception" ? `<br><em>Added to Perception Tests (tick "Perception Test" on an Intelligence roll).</em>`
      : key === "body_control" ? `<br><em>Added to the Body test against a toxin or drug card.</em>`
      : `<br><em>Passive — its bonus is already applied to the character's stats.</em>`;
    return ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor }),
      content: `<div class="sr2e-power-card">
        <strong>✋ ${foundry.utils.escapeHTML(this.name)}</strong> (Level ${s.level}, ${s.powerCostLabel})
        ${s.description || ""}${invoke}${actor ? powerCardButtons(key) : ""}
      </div>`,
      flags: actor ? { sr2e: { powerCard: { actorUuid: actor.uuid, itemId: this.id } } } : {}
    });
  }

  /**
   * Reload this weapon from its selected reserve ammo item.
   *
   * Reloads are all-or-nothing: a clip only ever holds ONE ammo type.
   * Reloading from the same reserve tops the clip up; reloading from a
   * different reserve ejects ALL currently-loaded rounds first (returning
   * them to the reserve they came from when it still exists — rounds with
   * no known origin are discarded) and then loads fresh from the new one.
   */
  async reloadWeapon() {
    const actor = this.parent;
    if (!actor || this.type !== "weapon") return;
    // Tracer rounds go only in full-auto weapons (Fields of Fire p.51) — checked before either reload path.
    const src = actor.items.get(this.system.ammo?.sourceId);
    if (src?.type === "ammo" && src.system.ammoType === "tracer" && !this.system.firingModes?.fa)
      return ui.notifications.warn(`${this.name}: tracer rounds can be used only in full-auto weapons (Fields of Fire p.51).`);
    // Rigger 2: the one ammunition queue (4b.4) — a journalled reload through the GM.
    if (ammoQueued(this)) return queuedReload(this);
    // Reserve rounds are refundable stock: the reload reads and writes them inside the
    // owner's money queue, so it can't interleave with a sale or a consolidation.
    return moneyQueue(actor, () => this._reloadNow(), "reload");
  }

  /** @private The reload itself, inside the owner's money queue. */
  async _reloadNow() {
    const actor = this.parent;
    if (!actor?.items.has(this.id)) return;
    const ammo = this.system.ammo;
    if (!(ammo?.max > 0)) {
      return ui.notifications.warn(`${this.name} does not track ammunition (set a clip size first).`);
    }

    const source = actor.items.get(ammo.sourceId);
    if (!source || source.type !== "ammo") {
      return ui.notifications.warn(`Select the ammo to reload ${this.name} from first.`);
    }

    let current = ammo.current;
    let ejectNote = "";
    let returned = null;   // the ejected rounds' reserve, credited below with the other writes

    // Clip swap: any rounds not from the selected reserve are ejected so the
    // clip never mixes types. This includes rounds with no recorded origin
    // (loaded manually or before the loading feature existed).
    if (current > 0 && ammo.loadedSourceId !== source.id) {
      const oldReserve = ammo.loadedSourceId ? actor.items.get(ammo.loadedSourceId) : null;
      const oldName = ammo.loadedName || "untracked";
      if (oldReserve?.type === "ammo") {
        returned = { reserve: oldReserve, before: oldReserve.system.quantity };
        ejectNote = `<br><em>Ejected ${current} ${foundry.utils.escapeHTML(oldName)} round${current === 1 ? "" : "s"} back to reserve.</em>`;
      } else {
        ejectNote = `<br><em>Ejected ${current} ${foundry.utils.escapeHTML(oldName)} round${current === 1 ? "" : "s"} (no reserve to return them to — discarded).</em>`;
      }
      current = 0;
    }

    const need = ammo.max - current;
    const take = Math.min(need, source.system.quantity);
    if (take <= 0 && !ejectNote) {
      return ui.notifications.warn(need <= 0
        ? `${this.name} is already fully loaded with ${ammo.loadedName || "this ammo"}.`
        : `No ${source.name} remaining to load.`);
    }
    if (take <= 0 && ejectNote) {
      // Swapped to an empty reserve: the clip ends up empty but typed.
      ui.notifications.warn(`No ${source.name} remaining — ${this.name} is now empty.`);
    }

    const remaining = source.system.quantity - take;
    // Three checked writes (inside the money queue): the ejected rounds back, the new ones
    // out, the clip loaded. A failure undoes the ones that landed, so no round is duplicated.
    const sourceBefore = source.system.quantity;
    const undo = async (why) => {
      const ok = await applyUpdate(source, { "system.quantity": sourceBefore }, {}, "reload: undo reserve")
        && (!returned || await applyUpdate(returned.reserve, { "system.quantity": returned.before }, {}, "reload: undo eject"));
      if (ok) ui.notifications.warn(`${this.name} couldn't be reloaded (${why}) — nothing changed.`);
      else ui.notifications.error(`${this.name}: the reload failed (${why}) and its rounds couldn't all be put back — check ${source.name}'s quantity by hand.`, { permanent: true });
    };
    if (returned && !(await applyUpdate(returned.reserve, { "system.quantity": returned.before + ammo.current }, {}, "reload: eject"))) {
      return ui.notifications.warn(`${this.name} couldn't be reloaded — nothing changed.`);
    }
    if (!(await applyUpdate(source, { "system.quantity": remaining }, {}, "reload: take rounds"))) return undo("the reserve couldn't be updated");
    const loaded = await applyUpdate(this, {
      "system.ammo.current":        current + take,
      "system.ammo.loadedSourceId": source.id,
      "system.ammo.loadedName":     source.name,
      "system.ammo.type":           source.system.ammoType,
      "system.ammo.damageMod":      source.system.damageModifier ?? 0,
      "system.ammo.armorMod":       source.system.armorModifier ?? 0,
      "system.ammo.armorCalc":      source.system.armorCalc ?? "standard",
      "system.ammo.damageType":     source.system.damageType ?? "",
      "system.ammo.material":       source.system.material ?? "",
      "system.ammo.guided":         source.system.guided ?? { kind: "", intelligence: 0, sensor: 0 }
    }, {}, "reload: load");
    if (!loaded) return undo("the weapon couldn't be loaded");

    await ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor }),
      content: `<div class="sr2e-item-card">
        <strong>${foundry.utils.escapeHTML(this.name)}</strong> reloaded with
        ${take} round${take === 1 ? "" : "s"} of
        <strong>${foundry.utils.escapeHTML(source.name)}</strong>
        <em>(${remaining} left in reserve)</em>
        ${ejectNote}
      </div>`,
      flags: take > 0 ? sfxFlags("reload") : {}   // after the updates committed; no rounds, no sound
    });
  }

  /**
   * Roll a weapon attack.
   *
   * Ranged TN = Base(4) + range + cover + attackerRunning + targetRunning + inMelee
   *           + other + cyberware + woundPenalty + recoilPenalty  (SR2E p.100–110)
   *
   * Melee is an OPPOSED test (SR2E p.100–101): the attacker rolls Combat
   * Skill vs TN 4 + Melee Modifiers Table (reach, friends in melee, position,
   * multiple targets); the card's Defend button triggers the defender's test,
   * and most successes hits — ties favour the attacker.
   *
   * Firing mode (ranged only, SR2E p.92–93):
   *   - SS/SA: 1 round. SA takes +1 recoil per shot already fired this phase.
   *   - BF: 3-round burst — Power +3, Damage Level +1, +3 recoil
   *     (the burst's own rounds count toward its recoil).
   *   - FA: N-round burst (3–10 declared) — Power +N, Damage Level +1 per
   *     3 full rounds, +N recoil including this burst.
   *   Rounds fired accumulate on the recoil counter; recoil compensation
   *   reduces the penalty. Ammunition is decremented when tracked.
   *
   * The chat card embeds a "Resist Damage" button so the defender can roll
   * their Body dice against the incoming damage code.
   *
   * @private
   */
  async _rollWeaponAttack(options = {}) {
    // For vehicle-mounted weapons, the gunner (a character) rolls — skills,
    // wound penalties and recoil are theirs; the weapon stays on the vehicle.
    const actor = options.gunner ?? this.parent;
    // A resumed attack (a missile's own test, R2 p.59, p.89) is no new action by the gunner: no passenger limit.
    if (!options.resumeTest && passengerLimit(actor) && !await passengerGate(actor)) return;   // sync unless limited: callers capture targets synchronously
    if (!actor) return;
    // A shapeshifter's gear doesn't shift; a multi-form critter's attacks belong to their form (Companion p.36).
    if (!weaponUsable(actor.type, actor.system, this.system)) return ui.notifications.warn(`${actor.name} can't use ${this.name} in this form.`);

    // Ranged fire is per-phase state (recoil, targets engaged, walking fire —
    // p.92–93): capture the phase and the aimed token NOW, then run one attack
    // at a time per gunner so back-to-back shots at A and B see each other.
    if (!options._engage && this.system.weaponType !== "melee") {   // thrown weapons are ranged too (p.87, p.96)
      const tok = firstTarget() ?? null;
      const _engage = {
        key: phaseKey(actor, this),
        token: tok ? { uuid: tok.document.uuid, sceneId: tok.document.parent?.id ?? null,
                       x: tok.center.x, y: tok.center.y, obj: tok } : null,
        // An area weapon's intended target (p.96): a point, a token, or chosen
        // at launch — fixed NOW, so a later target cannot hijack it.
        aim: !this.system.blastType ? null
          : options.blastPoint ? { mode: "point", x: options.blastPoint.x, y: options.blastPoint.y,
                                   sceneId: options.blastPoint.sceneId ?? null }
          : tok ? { mode: "token", tokenUuid: tok.document.uuid, sceneId: tok.document.parent?.id ?? null,
                    x: tok.center.x, y: tok.center.y }
          : { mode: "deferred" }
      };
      return enqueueAttack(actor.uuid, () => this._rollWeaponAttack({ ...options, _engage }));
    }
    const engage = options._engage ?? null;
    // A gunner guiding a missile in continuous lock attacks nothing else until it strikes (R2 p.59) — any weapon, any
    // vehicle, a new launch included (code review 4b r1 #6); checked before any dispatch.
    if (isRigger2() && options.gunneryMode !== "missile") {
      const committed = await continuousCommitment(this, actor, options, engage);
      if (committed) return ui.notifications.warn(`${this.name}: ${committed}`);
    }
    // A damaged vehicle weapon (R2 p.86 Table 5/8, optional): Serious inoperable, Deadly destroyed.
    const weaponLvl = this.parent?.type === "vehicle" && r2Option("r2Subsystems") ? subsysLevelOf(this) : null;
    if (weaponLvl === "S" || weaponLvl === "D") return ui.notifications.warn(`${this.name} is ${weaponLvl === "D" ? "destroyed" : "inoperable"} (subsystem damage, Rigger 2 p.86).`);
    // Rigger 2 missiles (4b.4): a launch rolls nothing now — the missile strikes at Phase 0.
    if (isRigger2() && options.gunneryMode === "launch") return launchMissile(this, actor, options, engage);
    // An area-effect attack (p.60–61; r1 #9): the round is spent through the ammunition queue, then the scatter flow.
    if (isRigger2() && options.gunneryMode === "area" && !["throwing", "projectile", "melee"].includes(this.system.weaponType))
      return areaFromDialog(this, actor, options);

    const RANGE_TN_MODS = CONFIG.SR2E.rangeTnMods;
    const BASE_TN = 4;

    // Thrown weapons use the ranged procedure (p.87: "firearms, projectile weapons, or thrown weapons … in the same
    // manner"; p.96) — docs/archive/plans/PLAN-impact-projectiles.md. Only melee weapons take the opposed melee test.
    const isMelee  = this.system.weaponType === "melee";
    const isRanged = !isMelee;
    // Drug TN context (Atropine, Shadowtech p.96): +1 more in melee or a
    // close-range FIREARM shot — the resolved short bracket, nothing else.
    const tnContext = { kind: "attack", skillCategory: "active", melee: this.system.weaponType === "melee" };

    // Thrown weapons (grenades, knives, shuriken) are consumed on use: they stack
    // by quantity instead of reloading. Block an empty stack; spend one otherwise.
    // They never touch the ammo/reload path (a legacy grenade may still carry a
    // 1/1 ammo block from before they became consumables).
    // --- Validate the new combat options BEFORE anything mutates ----------
    // The dialog is bypassable (macros, direct item.roll()), and the thrown
    // consumption below is a mutation — so a refusal has to happen first or a
    // rejected attack still eats the grenade.
    const wType_ = this.system.weaponType;
    const modes_ = this.system.firingModes ?? {};
    // No mode passed (a direct roll): the weapon's own — an SS-only gun is single shot (code r1).
    const declaredMode_ = options.firingMode ?? (modes_.sa ? "sa" : modes_.ss ? "ss" : modes_.bf ? "bf" : "sa");

    // Shots per Combat Phase (p.92), in combat only: single shot once; SA/BF twice (Simple Actions). Before anything is
    // spent. A GM's "Reset recoil" starts a new phase identity, which clears it.
    // Not for a resumed attack (a missile's Phase 0 finishing the test it already counted).
    if (["firearm", "heavy"].includes(wType_) && engage && !options.resumeTest && !/^(free|missile):/.test(String(engage.key ?? ""))) {
      const block = phaseFireBlock({ record: engagedRecord(actor), key: engage.key, weaponId: this.id, mode: declaredMode_ });
      if (block) { ui.notifications.warn(`${this.name}: ${block}`); return; }
    }
    if (options.calledShot && !canCallShot(wType_, declaredMode_, modes_)) {
      ui.notifications.warn(game.i18n.localize("SR2E.Warn.CalledShotIneligible")
        || "Called shots need a weapon firing SS, SA or BF (SR2E p.92).");
      return;
    }
    if (options.aimActions > 0 && !canAim(wType_, this.system.equipped)) {
      ui.notifications.warn("Aiming needs a READY ranged weapon (SR2E p.82).");
      return;
    }
    // Aiming across phases forbids Dice Pool dice entirely (p.82). Abort rather
    // than silently discarding them, so the player can choose which to keep.
    if (options.aimMultiPhase && options.aimActions > 0 && (options.poolDice ?? 0) > 0) {
      ui.notifications.warn("Aiming over multiple Combat Phases forbids Dice Pool dice (SR2E p.82). Drop the pool dice or the aim.");
      return;
    }
    // Barriers are wired for ordinary weapon fire only; the blast and
    // shotgun-spread resolvers return before the damage card this hooks into.
    if (options.barrierRating > 0 && (options.shotSpread || this.system.blastType)) {
      ui.notifications.warn("Barrier resolution is not wired for blast or shot-spread attacks yet.");
      return;
    }

    // Area weapons (p.96): validate the aim and size the range BEFORE the
    // grenade is spent. A point must be real; a measurable aim picks its own
    // range bracket (raw distance); an unmeasurable one needs a range the user
    // chose — never a token-derived preset.
    let blastRange = null;
    if (this.system.blastType && engage?.aim) {
      const aim = engage.aim;
      if (aim.mode === "point" && !([aim.x, aim.y].every(Number.isFinite) && game.scenes?.get(aim.sceneId))) {
        ui.notifications.warn(`${this.name}: that aim point is not on a scene.`);
        return;
      }
      const from = actor.getActiveTokens?.()[0];
      const onScene = aim.mode !== "deferred" && from && canvas?.ready && canvas.scene?.id === aim.sceneId
        && from.document.parent?.id === aim.sceneId && [aim.x, aim.y].every(Number.isFinite);
      if (onScene) {
        let dist = NaN;
        try { dist = canvas.grid.measurePath([from.center, { x: aim.x, y: aim.y }]).distance; } catch (e) { dist = NaN; }
        const brackets = this.system.weaponType === "grenade"
          ? thrownRange(actor.system?.strength?.value ?? 1, this.system.aerodynamic ?? false)
          : this.system.weaponType === "throwing"
            ? throwingWeaponRange(actor.system?.strength?.value ?? 1, { shuriken: !!this.system.aerodynamic })
            : (this.system.ranges ?? {});
        const b = rangeBracketFor(dist, brackets);
        if (b.outOfRange) {
          ui.notifications.warn(`${this.name}: ${Math.round(dist)} m is beyond extreme range.`);
          return;
        }
        if (b.range) {
          const attachedAcc = (this.parent?.items ?? []).filter(i =>
            i.type === "gear" && i.system.weaponAccessory && i.system.linkedWeaponId === this.id);
          blastRange = shiftRangeBracket(b.range, accessorySummary(attachedAcc, { deployed: !!options.deployed }).rangeShift);
        }
      }
      if (!blastRange && aim.mode !== "deferred" && !(options.rangeExplicit ?? options.range != null)) {
        ui.notifications.warn(`${this.name}: the range to the aim can't be measured here — pick the range in the attack dialog.`);
        return;
      }
    }

    // A thrown weapon past Extreme range (p.88 rows) is refused BEFORE one is used up (Draft 2).
    if (this.system.weaponType === "throwing" && engage?.token) {
      // From the token actually throwing: a controlled token of this actor, else its first (code r1).
      const mineT = actor.getActiveTokens?.() ?? [];
      const from = mineT.find(t => t.controlled) ?? mineT[0], to = fromUuidSync(engage.token.uuid)?.object;
      if (from && to && canvas?.ready && from.document.parent?.id === to.document.parent?.id && canvas.scene?.id === from.document.parent?.id) {
        let dist = NaN;
        try { dist = canvas.grid.measurePath([from.center, to.center]).distance; } catch (e) { dist = NaN; }
        if (Number.isFinite(dist) && rangeBracketFor(dist, throwingWeaponRange(actor.system?.strength?.value ?? 1, { shuriken: !!this.system.aerodynamic })).outOfRange)
          return ui.notifications.warn(`${this.name}: ${Math.round(dist)} m is beyond extreme range for a throw (SR2E p.88).`);
      }
    }
    const isThrown = ["throwing", "grenade"].includes(this.system.weaponType);
    if (isThrown) {
      const qty = this.system.quantity ?? 0;
      if (qty <= 0) {
        ui.notifications.warn(`${actor.name} has no ${this.name} left to throw.`);
        return;
      }
      await this.update({ "system.quantity": qty - 1 });
    }

    // Dice pool — linked skill rating.
    //
    // SR2E weapon-type → default skill mapping (core book p.88–92):
    //   Firearms   → Firearms
    //   Melee      → Armed Combat  (covers all hand-to-hand weapons)
    //   Throwing   → Throwing Weapons
    //   Heavy      → Heavy Weapons
    //   Projectile → Projectile Weapons (bows, crossbows)
    //   Grenade    → Throwing Weapons
    //
    // The weapon's explicit `skill` field overrides the type default when set.
    // Both the field value and each skill item's name are normalized to slug
    // form (spaces/slashes/parens → underscores) before comparing so that
    // "Armed Combat" and "armed_combat" always resolve to the same skill.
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

    // Build a priority list of skill keys to search: explicit field first,
    // then the weapon-type default. Vehicle-mounted weapons use Gunnery
    // (SR2E p.105). Empty strings are filtered out.
    const typeFallback = WEAPON_TYPE_DEFAULT_SKILLS[this.system.weaponType] ?? "";
    // Every Rigger 2 sensor/indirect/missile attack rolls Gunnery ONLY — Gunnery or its defaulting, never the weapon's own
    // skill (R2 p.58–60; 4b r1 #12, r2 #6). Mounted weapons prefer Gunnery (SR2E p.105).
    const gunneryOnly = isRigger2() && ["sensor", "indirect", "missile"].includes(options.gunneryMode);
    const skillKeys = (gunneryOnly ? ["gunnery"] : [
      this.parent?.type === "vehicle" ? "gunnery" : "",
      normalize(this.system.skill ?? ""),
      normalize(typeFallback)
    ]).filter(k => k !== "");
    tnContext.key = skillKeys[0] ?? "";    // the skill this attack rolls (mounted: Gunnery)

    let skillRating = 0;
    let skillVariantNote = "";
    // Resolve in PRIORITY order — the weapon's own skill beats the type default.
    // Walking actor.items instead took whichever matching skill came first, so
    // an adept's Unarmed Strike rolled his Armed Combat (0.93.1).
    const linkedSkill = skillKeys
      .map(k => actor.items.find(i => i.type === "skill" && normalize(i.name) === k))
      .find(Boolean);
    let recSkill = null, recTier = "base";   // the skill and tier rolled, for a reflex recorder (Shadowtech p.27)
    if (linkedSkill) {
      const item = linkedSkill;
      recSkill = item;
      // Improved Ability (adept) adds its levels in dice to the skill (p.125).
      const adeptBonus = item.system._adeptBonus ?? 0;
      // Enhanced Articulation (Shadowtech p.34) — a weapon attack IS a Success
      // Test involving an Active Skill, so the die applies here too, not just
      // to sheet skill rolls.
      const bonus = adeptBonus + (actor._activeSkillBonus?.(item) ?? 0);
      skillRating = item.system.rating + bonus;
      // Concentration/Specialization pick from the dialog (SR2E p.70)
      const v = options.skillVariant;
      if ((v === "concentration" || v === "specialization") &&
          item.system[v]?.name && !item.system._subRatingsSuppressed) {
        const eff = effectiveSkillRating(item.system, v);
        if (eff > 0) {
          skillRating = eff + bonus;
          skillVariantNote = item.system[v].name;
          recTier = v;
        }
      }
    }
    // Fallback: a character who set their skill up AS a concentration/spec (e.g.
    // an "Edged Weapons" skill, or "Armed Combat" with a matching spec) — match
    // by the weapon's name against concentration/specialization names and roll
    // that rating so the attack isn't stuck defaulting to an attribute.
    if (skillRating <= 0 && !gunneryOnly) {
      const wname = normalize(this.name);
      for (const item of actor.items) {
        if (item.type !== "skill") continue;
        // A slotted skillsoft replaces the skill; its sub-ratings do not apply,
        // and matching by NAME is exactly how a suppressed specialization would
        // otherwise sneak back into an attack.
        if (item.system._subRatingsSuppressed) continue;
        for (const v of ["specialization", "concentration"]) {
          const sub = item.system[v];
          if (sub?.name && sub.rating > 0 &&
              (wname.includes(normalize(sub.name)) || normalize(sub.name).includes(wname))) {
            // + bonus, like the dialog path above. Without it an adept lost
            // Improved Ability precisely when their specialization applied.
            skillRating = sub.rating
              + (item.system._adeptBonus ?? 0) + (actor._activeSkillBonus?.(item) ?? 0);
            skillVariantNote = sub.name;
            recSkill = item; recTier = v;
            break;
          }
        }
        if (skillRating > 0) break;
      }
    }

    // A drone firing on its own (R2 p.65, p.67; 5a.2): the Pilot Rating replaces the skill; no pools, no defaulting.
    // A robot adds its Threat Rating (R2 p.67; core p.187: permanent dice on any test).
    // TAPS Sharpshooter (R2 p.100) through droneGunneryDice, shared with every autonomous Gunnery roller.
    if (actor.type === "vehicle") {
      const g = droneGunneryDice(actor.system);
      skillRating = g.dice;
      skillVariantNote = g.note;
    }

    // Untrained: default to the skill's linked Attribute via the Skill Web
    // (SR2E p.69) — attribute dice at +CONFIG.SR2E.defaultingPenalty TN.
    let dicePool = skillRating;
    let defaultingPenalty = 0;
    let defaultingNote = "";

    // Weapon Focus (SR2E p.126): the weapon focus bonded to THIS weapon adds its
    // Force in dice to melee attacks (only when bonded + active). The bond is
    // wired in derived data (_applyWeaponFoci), so only this weapon benefits —
    // not every melee attack the character makes. Applies to melee only.
    let focusDice = 0, focusNote = "";
    if (isMelee) {
      // Characters get the bond wired into derived data (_applyWeaponFoci); NPCs
      // don't run that, so fall back to finding the focus bonded to THIS weapon.
      if (this.system._boundFocusActive) {
        focusDice = Number(this.system._boundFocusForce) || 0;
      } else {
        const f = actor.items.find(it => it.type === "focus" && it.system.focusType === "weapon"
          && it.system.bonded && it.system.active && it.system.bondedWeaponId === this.id);
        focusDice = Number(f?.system.force) || 0;
      }
      if (focusDice > 0) focusNote = `+${focusDice} weapon focus`;
    }
    if (skillRating <= 0) {
      const defaultSkillKey = skillKeys.find(k => CONFIG.SR2E.activeSkills[k]) ?? "";
      // Skill Web defaulting (SR2E p.69): cheapest legal source — a related owned
      // skill or an attribute. Falls back to the flat linked-attribute penalty.
      const web = actor._webDefaultByKey?.(defaultSkillKey);
      if (web) {
        dicePool = web.dice;
        defaultingPenalty = web.penalty;
        defaultingNote = web.label;
      } else {
        const attrKey = CONFIG.SR2E.activeSkills[defaultSkillKey]?.attribute ?? "quickness";
        // "reaction" lives outside system.<attr>; everything else is an attributeField
        const attrValue = attrKey === "reaction"
          ? (actor.system.reaction?.value ?? 1)
          : (actor.system[attrKey]?.value ?? 1);
        dicePool = Math.max(1, attrValue);
        defaultingPenalty = CONFIG.SR2E.defaultingPenalty;
        const attrLabel = attrKey.charAt(0).toUpperCase() + attrKey.slice(1);
        defaultingNote = `defaulting to ${attrLabel} +${defaultingPenalty}`;
      }
    }
    // Reflex recorder (Shadowtech p.27): +1 die, after defaulting (a defaulted attack keeps its penalty).
    const recDie = actor._recorderDice?.(recSkill ?? actor._skillByName?.(skillKeys.find(k => CONFIG.SR2E.activeSkills[k]) ?? ""), recTier) ?? 0;
    if (recDie) { dicePool += recDie; focusNote = `${focusNote ? `${focusNote}, ` : ""}+1 reflex recorder`; }
    // Weapon focus adds its Force in dice on top of the skill (SR2E p.126).
    dicePool += focusDice;

    // Common modifiers.
    // NOTE: wound and sustain penalties are NOT added here — rollSuccessTest
    // applies them centrally (they used to be double-counted).
    let attackerMod    = options.attackerMod ?? 0;
    const targetMod    = options.targetMod   ?? 0;
    let speedMod       = options.speedMod    ?? 0;   // Moving Target Table (p.108)
    const otherMod     = options.otherMod    ?? 0;
    // A Cyclops has no depth perception: +2 on every ranged attack, thrown weapons included (Companion p.39).
    const cyclopsMod = cyclopsRangedTN(actor.type, this.system.weaponType, actor.system, CONFIG.SR2E);
    // Light/Moderate damage to the weapon itself: no bonus to reduce → +1 / +3 TN (R2 p.86 Table 8; R6-1).
    const weaponDmgMod = weaponLvl ? (NO_BONUS_TN[weaponLvl] ?? 0) : 0;

    const modParts = [];
    let targetNumber;
    // The attack's own penalties (positive modifiers), which Centering may lower (Grimoire p.44): never the base TN.
    let attackPenalties = 0;
    const penaltySum = (...mods) => mods.reduce((t, m) => t + Math.max(0, Number(m) || 0), 0);
    let label;
    let lead = null;   // melee: leading with one limb (Cybertechnology p.50)

    // Ranged-only state — resolved in the ranged branch, used later
    let shotsFired = 0;
    let hasRecoil  = false;
    let firingMode = "sa";
    let attackRange = "short";   // the bracket shot at, for a slow missile's Missile Parry (Grimoire p.34)
    let isBurst    = false;
    let shortBurstNote = "";
    // Multiple targets / walking fire (p.92–93), resolved in the ranged branch.
    let eng = { priorTargets: 0, tnMod: 0, walked: 0, walks: false, walkUnknown: false };
    const tracksTargets = !this.system.blastType;   // area weapons aim at a point
    let rounds     = 1;     // rounds fired by this attack

    // Shotgun shot-round spread state (SR2E p.95) — measure shooter→target now,
    // while the attacker still has the target set, for the spread TN + cone.
    const isShotSpread = !!options.shotSpread && (this.system.choke ?? 0) >= 2;
    let tracerMod = 0;   // Fields of Fire p.51
    let spreadMod = 0, spreadDist = 0, spreadShooterTok = null, spreadTargetTok = null;
    if (isShotSpread && canvas?.ready) {
      spreadShooterTok = actor.getActiveTokens?.()[0] ?? canvas.tokens?.controlled?.[0] ?? null;
      spreadTargetTok  = engage?.token?.obj ?? firstTarget() ?? null;
      if (spreadShooterTok && spreadTargetTok) {
        try { spreadDist = Math.round(canvas.grid.measurePath([spreadShooterTok.center, spreadTargetTok.center]).distance); }
        catch (e) { /* off-canvas */ }
      }
    }

    if (isMelee) {
      // ── Melee Attacker's Test (SR2E p.100–101) ─────────────────────────────
      // Melee is an OPPOSED test: both sides roll Combat Skill vs base TN 4
      // plus the Melee Modifiers Table. Most successes hits (ties favour the
      // attacker); the comparison happens when the defender responds to the
      // Defend button on the attack card.
      const reachMod    = options.reachMod    ?? 0;
      const friendsMod  = options.friendsMod  ?? 0;   // −1/ally, +1/enemy ally (±4)
      const positionMod = options.positionMod ?? 0;   // superior position −1, prone foe −2
      const multiMod    = options.multiMod    ?? 0;   // +2 per additional target
      // Visibility at half value, rounded down, except Full Darkness (p.102).
      const meleeVisMod = [0, 1, 2, 3, 8].includes(options.meleeVisMod) ? options.meleeVisMod : 0;
      // Leading with one limb (Cybertechnology p.50): revalidated against the live
      // limb numbers, never trusted from the dialog.
      lead = (actor.system.limbs?.leadWith ?? []).find(l => l.key === options.leadWith) ?? null;
      // A melee attack with a vehicle's mechanical arm (R2 p.35; 5c): the arm's Strength (Body × Body + bought-up) and
      // +1 TN per Handling point above 3, re-derived from the live vehicle — only for the character controlling it.
      if (options.vehicleArm) {
        const v = fromUuidSync(options.vehicleArm.vehicleUuid ?? "");
        const arm = v?.system?.effective?.arms?.find(a => a.itemId === options.vehicleArm.itemId);
        const { controllerOf } = await import("../vehicle-play.mjs");
        if (!arm || controllerOf(v) !== actor) return ui.notifications.warn(`${actor.name} isn't controlling a vehicle with that mechanical arm.`);
        // Only that controller's own Unarmed Strike, rolled by its owner or the GM (5c review #2).
        if (this.name !== "Unarmed Strike" || !(game.user.isGM || actor.isOwner)) return ui.notifications.warn("A mechanical arm strikes through its controller's Unarmed Strike, rolled by that character's player.");
        const { armHandlingMod } = await import("../rules/vehicle-ops-rules.mjs");
        lead = { key: "vehicleArm", name: `${v.name}'s ${arm.name}`, strength: arm.strength, tn: armHandlingMod(v.system.effectiveHandling) + (arm.tnMod ?? 0) };
      }
      const leadTN = lead?.tn ?? 0;

      targetNumber = Math.max(2,
        BASE_TN + reachMod + friendsMod + positionMod + multiMod + meleeVisMod + otherMod + cyclopsMod
                + leadTN + defaultingPenalty
      );
      attackPenalties = penaltySum(reachMod, friendsMod, positionMod, multiMod, meleeVisMod, otherMod, cyclopsMod, leadTN, defaultingPenalty);

      if (skillVariantNote) modParts.push(`using ${skillVariantNote}`);
      if (focusNote)       modParts.push(focusNote);
      if (defaultingNote)  modParts.push(defaultingNote);
      if (reachMod)        modParts.push(`reach ${reachMod > 0 ? "+" : ""}${reachMod}`);
      if (friendsMod)      modParts.push(`friends ${friendsMod > 0 ? "+" : ""}${friendsMod}`);
      if (positionMod)     modParts.push(`position ${positionMod}`);
      if (multiMod)        modParts.push(`multiple targets +${multiMod}`);
      if (meleeVisMod)     modParts.push(`visibility +${meleeVisMod}`);
      if (lead)            modParts.push(`${lead.key === "vehicleArm" ? "with" : "leading with"} ${lead.name ?? lead.key} (Str ${lead.strength}) +${lead.tn}`);
      if (otherMod)        modParts.push(`other ${otherMod > 0 ? "+" : ""}${otherMod}`);
      if (cyclopsMod)      modParts.push(`no depth perception +${cyclopsMod}`);
      label = RL("MeleeAttack", { name: this.name, mods: modParts.length ? " — " + modParts.join(", ") : "", tn: targetNumber });

    } else {
      // ── Ranged TN (SR2E p.100–110) ─────────────────────────────────────────
      // Rigger 2 gunnery (docs/archive/plans/PLAN-vehicles-phase2.md 4b.1–4b.3): one explicit mode; "core" is every caller's default.
      // Rigger 2 gunnery is for guns and launchers; a bow or a thrown weapon never takes a sensor/missile mode (code r1).
      const r2 = ["throwing", "projectile"].includes(this.system.weaponType) ? null : await r2GunneryContext(this, actor, options, engage);
      if (r2?.refused) return ui.notifications.warn(`${this.name}: ${r2.refused}`);
      if (r2?.mode === "manual") { attackerMod = 0; speedMod = 0; }   // p.57 replaces the p.89 movement rows and p.108
      if (r2?.mode === "sensor" || r2?.mode === "missile") dicePool += r2.sensorDice;
      const range    = blastRange ?? options.range ?? "short";
      attackRange = range;
      firingMode     = options.firingMode ?? declaredMode_;
      // A bow or a thrown weapon fires one shot: no SA/BF/FA, whatever a macro passes (Draft 2; code r1).
      if (!["firearm", "heavy"].includes(this.system.weaponType)) firingMode = "ss";
      const coverMod = options.coverMod   ?? 0;
      const visMod   = options.visMod     ?? 0;   // Visibility Table (p.89)
      const meleeMod = options.meleeMod   ?? 0;
      const rangeMod = RANGE_TN_MODS[range] ?? 0;
      const rangeLabel = range.charAt(0).toUpperCase() + range.slice(1);
      tnContext.closeRange = tnContext.key === "firearms" && range === "short";

      // Rounds fired: BF is a fixed 3-round burst; FA fires 3–10 declared rounds.
      isBurst = firingMode === "bf" || firingMode === "fa";
      rounds = burstRounds(firingMode, options.rounds);


      // Weapon accessories attached to THIS weapon (SR2E p.240–241): recoil
      // comp, TN mods, smartgun grant, gyro rating. Bipod/tripod compensation
      // only counts when the mount is set up (options.deployed, from dialog).
      // Accessories live on the weapon's owner (the vehicle, for mounted
      // weapons); smartlink cyberware and goggles are the gunner's.
      const attached = (this.parent?.items ?? []).filter(i =>
        i.type === "gear" && i.system.weaponAccessory && i.system.linkedWeaponId === this.id);
      const acc = accessorySummary(attached, { deployed: !!options.deployed });

      // A weapon is a smartweapon via its factory flag or an attached smartgun
      // system (p.241). Receptor benefit (p.90): smartlink cyberware −2 (the
      // cyberware's combatTnMod), else equipped smart goggles −1.
      const smartCapable = this.system.weaponType !== "throwing" && (this.system.smartgunCompatible || acc.grantsSmartgun);

      // Multiple targets and walking fire (p.92–93). "Smartguns never waste
      // rounds." Refused BEFORE anything is spent when the walk can't be sized.
      if (tracksTargets && engage) {
        const record = engagedRecord(actor);
        const last = record?.key === engage.key ? record.lastFA : null;
        const to = engage.token;
        let distanceM = null;
        if (last && to && last.sceneId && last.sceneId === to.sceneId && canvas?.scene?.id === to.sceneId
            && [last.x, last.y, to.x, to.y].every(Number.isFinite)) {
          try { distanceM = canvas.grid.measurePath([{ x: last.x, y: last.y }, { x: to.x, y: to.y }]).distance; }
          catch (e) { distanceM = null; }
        }
        // A walking distance typed in the dialog only counts for the exact
        // transition it was typed for; anything else is recomputed.
        const ctx = options.walkContext;
        const walkOverride = options.walkOverride != null && ctx && ctx.key === engage.key
          && ctx.weaponUuid === this.uuid && ctx.from === (last?.tokenUuid ?? null)
          && ctx.to === (to?.uuid ?? null) ? options.walkOverride : undefined;
        eng = rangedEngagement({ record, key: engage.key, targetUuid: to?.uuid ?? null, mode: firingMode,
          weaponUuid: this.uuid, smartgun: !!smartCapable, distanceM,
          priorOverride: options.priorTargets, walkOverride });
        if (eng.walkUnknown) {
          return ui.notifications.warn(`${this.name}: walking the fire from the last full-auto target costs a round per metre (p.93), but the distance can't be measured — enter it as "walked fire" in the attack dialog.`);
        }
      }

      // Ammunition check (only when the weapon tracks ammo, i.e. max > 0).
      // Thrown weapons are consumables (quantity), never ammo-tracked. Rounds
      // walked between targets come out of the clip first.
      const ammo = this.system.ammo;
      if (ammo?.max > 0 && !isThrown) {
        if (ammo.current <= 0) {
          playSfx({ key: "dry-fire" });   // only the shooter hears the click
          return ui.notifications.warn(`${this.name} is out of ammunition.`);
        }
        const left = ammo.current - eng.walked;
        if (left < 1) {
          return ui.notifications.warn(`${this.name}: walking the fire wastes ${eng.walked} round${eng.walked === 1 ? "" : "s"} and only ${ammo.current} ${ammo.current === 1 ? "is" : "are"} left (p.93).`);
        }
        // A clip that runs short fires what is left (p.92 Short Bursts): two
        // rounds are a short burst, one is resolved as a single shot.
        const fired = burstFired(firingMode, rounds, left);
        if (fired.short) {
          shortBurstNote = fired.isBurst
            ? `short burst: ${fired.rounds} of ${rounds} rounds`
            : `clip ran dry: 1 round, resolved as a single shot`;
        }
        ({ rounds, isBurst } = fired);
      }
      let cyberwareMod = 0;
      if (smartCapable) {
        for (const item of actor.items) {
          if (item.type === "cyberware" && workingImplant(actor, item) && item.system.combatTnMod !== 0) {
            cyberwareMod += item.system.combatTnMod;
          }
        }
        if (cyberwareMod === 0 && actor.items.some(i =>
          i.type === "gear" && i.system.smartGoggles && i.system.equipped)) {
          cyberwareMod = -1;
        }
      }
      tnContext.smartlink = cyberwareMod < 0;   // Simsense Vertigo (Rigger 2 p.15)
      // Tracers (Fields of Fire p.51): a shooter without a working smartgun link gets −1 per tracer beyond Short range.
      tracerMod = ammo?.max > 0 && ammo.type === "tracer" && isBurst
        ? tracerTnMod({ rounds, range, smartgun: cyberwareMod < 0 }) : 0;

      // Laser sight (p.90, p.240): −1 only out to 50 m, never on top of a
      // smartlink/goggles bonus. Unknown distance is left to the shooter.
      const laserMod = (acc.laserMod && cyberwareMod === 0 &&
                        (options.distance == null || options.distance <= 50))
        ? acc.laserMod : 0;
      const accessoryMod = acc.tnMod + laserMod;

      // Recoil (SR2E p.93): +1 per round already fired this phase; a burst's
      // own rounds also count toward its recoil (first BF burst = +3).
      // Accessory compensation stacks with the weapon's own (p.90, p.92–93).
      // Recoil still in force this phase (keyed — see module/engagement.mjs).
      shotsFired          = engage ? currentRecoil(actor, engage.key) : (actor.system.combatRecoil ?? 0);
      const recoilComp    = (this.system.recoilComp ?? 0) + acc.recoilComp;
      hasRecoil           = ["firearm", "heavy"].includes(this.system.weaponType);
      // Heavy weapons (M/HMGs, shotguns) double uncompensated recoil (p.89-90)
      const heavyRecoil   = this.system.weaponType === "heavy" || (this.system.choke ?? 0) >= 2;
      // Rounds walked between targets were fired before this burst (p.93).
      // A weapon without recoil (bow, thrown) takes none, even after gunshots this phase (code r1).
      let recoilMod       = hasRecoil ? recoilPenalty(shotsFired + eng.walked, rounds,
                                          { isBurst, hasRecoil, recoilComp, heavyRecoil }) : 0;
      // Vehicle weapon mounts (R2 p.57, p.131): their compensation, or fixed/turret halving before accessories.
      if (r2 && r2.mount && hasRecoil) recoilMod = vehicleRecoil({ heavy: heavyRecoil, mount: r2.mount, accessories: recoilComp,
        recoil: shotsFired + eng.walked + (isBurst ? rounds : 0) });

      // Gyro mount (p.90): rating eats recoil + attacker movement modifiers,
      // cumulative with recoil comp. Applied to recoil first, remainder to
      // the movement modifier via gyroMoveCut below.
      let gyroMoveCut = 0;
      if (acc.gyroRating > 0) {
        const cut = gyroReduction(acc.gyroRating, recoilMod, attackerMod);
        const recoilCut = Math.min(recoilMod, cut);
        recoilMod  -= recoilCut;
        gyroMoveCut = Math.min(attackerMod, cut - recoilCut);
      }

      // Shotgun shot-round spread (SR2E p.95): wider spread lowers the attacker's
      // TN by the spread steps at the target's distance (and the cone resolution
      // reduces each target's Power). Shot rounds get only −1 from a smartlink.
      if (isShotSpread) {
        if (smartCapable && cyberwareMod < -1) cyberwareMod = -1;
        spreadMod = shotgunSpread(this.system.choke, spreadDist).tnModifier;
      }

      // Called shot +4 (p.92) and Take Aim −1 each (p.82). Barrier blind fire
      // REPLACES the visibility value rather than stacking with it (p.98).
      const calledShotMod_ = options.calledShot ? CALLED_SHOT_TN : 0;
      // R2 p.60: a spotter holding a target designator on a missile's target who attacks with another weapon takes the
      // Second Firearm modifier (core p.90, +2) — on top of the spotting +2 every other test takes (riggerTnParts).
      const designatorMod_ = isRigger2() && (await import("../vehicle-indirect.mjs")).designatorBusy(actor) ? 2 : 0;
      if (designatorMod_) modParts.push("second firearm: holding a designator (R2 p.60, core p.90) +2");
      const aimCut_ = aimTnReduction(options.aimActions ?? 0, skillRating);
      const barrierBlind_ = (options.barrierRating > 0 && options.barrierMode !== "break"
                             && !options.barrierTransparent) ? 8 : 0;
      const effVis_ = Math.max(visMod, barrierBlind_);

      targetNumber = Math.max(2,
        BASE_TN + rangeMod + coverMod + attackerMod + targetMod + speedMod + meleeMod + otherMod + weaponDmgMod + cyclopsMod
                + cyberwareMod + accessoryMod + recoilMod - gyroMoveCut
                + effVis_ + spreadMod + defaultingPenalty
                + calledShotMod_ - aimCut_ + eng.tnMod + (r2?.mode === "manual" ? r2.extra : 0) + designatorMod_
                + tracerMod
      );
      // The range sets the base TN (p.88), so it is no penalty; a bonus (aim, a smartlink) doesn't offset one.
      attackPenalties = penaltySum(coverMod, attackerMod - gyroMoveCut, targetMod, speedMod, meleeMod, otherMod, weaponDmgMod,
        cyclopsMod, cyberwareMod, acc.tnPenalty, recoilMod, effVis_, spreadMod, defaultingPenalty, calledShotMod_, eng.tnMod,
        ...(r2?.mode === "manual" ? r2.extraParts.map(p => p.value) : []), designatorMod_, tracerMod);
      if (r2?.mode === "manual") for (const p of r2.extraParts) modParts.push(`${p.label} ${p.value > 0 ? "+" : ""}${p.value} (R2 p.57)`);
      // Sensor-enhanced (p.58): the target's Signature + the EW term + the table; recoil as manual; min 2. The p.89
      // situational modifiers don't apply ("most standard target modifiers do not apply", p.61).
      if (r2?.mode === "sensor" || r2?.mode === "missile") {
        const st = sensorGunneryTN({ signature: r2.signature, ewTerm: r2.ewTerm, urban: r2.urban, los: r2.los,
          recoil: recoilMod, vehicleDamage: r2.vehicleDamage });
        targetNumber = Math.max(2, st.raw + defaultingPenalty);
        attackPenalties = penaltySum(defaultingPenalty, ...st.parts.filter(p => p.label !== "Signature").map(p => p.value));   // Signature is the base (R2 p.58)
        modParts.length = 0;
        modParts.push(`sensor-enhanced: ${st.parts.map(p => `${p.label === "ew" ? "EW" : p.label} ${p.label === "Signature" ? "" : p.value > 0 ? "+" : ""}${p.value}`).join(", ")}`);
        modParts.push(r2.mode === "missile" ? `Missile Attack Test (R2 p.59): +${r2.sensorDice} dice (${r2.diceNote})` : `+${r2.sensorDice} sensor dice`);
        if (r2.mode === "missile" && r2.exposureNote) modParts.push(r2.exposureNote);
        if (defaultingNote) modParts.push(defaultingNote);
      }
      if (calledShotMod_) modParts.push(`called shot +${calledShotMod_}`);
      if (tracerMod)      modParts.push(`tracers ${tracerMod} (FoF p.51)`);
      if (aimCut_)        modParts.push(`aim −${aimCut_}`);
      if (barrierBlind_ && barrierBlind_ >= visMod) modParts.push("blind fire through barrier +8");

      if (skillVariantNote) modParts.push(`using ${skillVariantNote}`);
      if (defaultingNote) modParts.push(defaultingNote);
      if (spreadMod)   modParts.push(`shot spread ${spreadMod} (${spreadDist} m, choke ${this.system.choke})`);
      if (rangeMod)    modParts.push(`${rangeLabel} range`);
      if (coverMod)    modParts.push(`cover +${coverMod}`);
      if (visMod)      modParts.push(`visibility +${visMod}`);
      if (attackerMod) modParts.push(`moving +${attackerMod}`);
      if (targetMod)   modParts.push(`target ${targetMod > 0 ? "+" : ""}${targetMod}`);
      if (speedMod)    modParts.push(`relative speed +${speedMod} (p.108)`);
      if (meleeMod)    modParts.push(`in melee +${meleeMod}`);
      if (laserMod)    modParts.push(`laser sight ${laserMod}`);
      if (acc.tnMod)   modParts.push(`accessories ${acc.tnMod > 0 ? "+" : ""}${acc.tnMod}`);
      if (gyroMoveCut) modParts.push(`gyro −${gyroMoveCut}`);
      if (options.deployed && acc.needsDeployment.length)
        modParts.push(`${acc.needsDeployment.join("/")} deployed`);
      if (otherMod)    modParts.push(`other ${otherMod > 0 ? "+" : ""}${otherMod}`);
      if (cyclopsMod)  modParts.push(`no depth perception +${cyclopsMod}`);
      if (weaponDmgMod) modParts.push(`damaged weapon +${weaponDmgMod} (R2 p.86)`);
      if (shortBurstNote) modParts.unshift(shortBurstNote);
      if (eng.tnMod)   modParts.push(`multiple targets +${eng.tnMod}`);
      if (eng.walked)  modParts.push(`walked fire: ${eng.walked} round${eng.walked === 1 ? "" : "s"} wasted`);
      else if (eng.walks) modParts.push("walked fire: 0 m");
      if (tracksTargets && engage && !engage.token && options.priorTargets == null)
        modParts.push("no target token — enter earlier targets by hand");
      const modeLabel = firingMode === "fa"
        ? `FA ${rounds} rounds`
        : firingMode.toUpperCase();
      label = RL("Attack", { name: this.name, mode: modeLabel, mods: modParts.length ? " — " + modParts.join(", ") : "", tn: targetNumber });
    }

    // One sound for the attack, on this, its initial test: the class from the range
    // brackets (p.88), the cadence from the rounds actually fired.
    const attackSfx = attackSound({ weaponType: this.system.weaponType, ranges: this.system.ranges,
      skillKey: tnContext.key, name: this.name, rounds }, SFX_KEYS);
    // Rigger 2 (4b.4): the rounds are spent through the GM's ammunition queue BEFORE the roll; a refusal (a reload in
    // progress, the clip emptied by another attack) aborts without rolling.
    // A drone's own pools on its attack (Learning, IVIS; R2 p.67; c5a r1 #10), asked before anything is spent.
    let droneFlags = null;
    if (actor.type === "vehicle" && !options.resumeTest) {
      const dp = await (await import("../learning-pool.mjs")).askDronePools(actor);
      if (dp === null) return;
      dicePool += dp.n; label += dp.label; if (Object.keys(dp.flags).length) droneFlags = { sr2e: dp.flags };
      // Meaconing on its network's command/system channel (R2 p.70; 5b.3): a drone's own Gunnery on its Pilot.
      const ew = (await import("../ew.mjs")).droneTestMod(actor);
      if (ew) { targetNumber += ew; label += `, +${ew} TN signal degradation`; }
    }
    const queuedSpend = isRanged && !isThrown && ammoQueued(this);
    // A Phase 0 missile whose client stopped after its test card (4b r2 #3): finish the SAME attack from that test —
    // nothing is spent, rolled or recoiled again; only the dependent damage card is posted.
    const resumed = options.resumeTest ? game.messages.get(options.resumeTest) : null;
    if (options.resumeTest && !resumed?.flags?.sr2e?.test) return ui.notifications.warn(`${this.name}: the attack test is gone.`);
    if (queuedSpend && !resumed) {
      try { await spendRounds(this, eng.walked + rounds); }
      catch (err) { return ui.notifications.warn(`${this.name}: ${err.message}`); }
    }
    // Centering against the attack's penalties (Grimoire p.44), declared in the dialog; a Combat Skill needs Enhanced
    // Centering (Combat). Rolled before the attack, as on a skill test.
    let center = null;
    // Not when the attack itself will be refused (pools locked during a round change): no Free Action for nothing (code r1).
    if (options.center && !resumed && !(Object.values(options.poolDice ?? {}).some(n => n > 0) && poolsLocked(actor))) {
      // The skill actually rolled, the weapon-name fallback's included (code r1, r2).
      const test = recSkill ? { key: normalize(recSkill.name), category: recSkill.system.category ?? "active", name: recSkill.name }
        : { key: tnContext.key, category: "active", name: tnContext.key };
      if (!adeptCentering(actor, test)) ui.notifications.info(`${actor.name}'s Centering doesn't cover ${test.name || this.name} (Grimoire p.44: Combat Skills need Enhanced Centering).`);
      else center = await actor._adeptCenter(test, { targetNumber, defaultPenalty: attackPenalties, tnContext });
      if (center?.note) label += center.note;
    }
    const result = resumed ? { successes: testTotalSuccesses(resumed.flags.sr2e.test), testMessageId: resumed.id, resumed: true }
      : await actor.rollSuccessTest(dicePool, targetNumber, {
      ...(center ? { centeringReduction: center.reduction, extraReducible: attackPenalties } : {}),
      label,
      flags: foundry.utils.mergeObject(sfxFlags(attackSfx, ["firearm", "heavy"].includes(this.system.weaponType) ? "gunshot" : null) ?? {},
        foundry.utils.mergeObject(options.testFlags ?? {}, droneFlags ?? {}, { inplace: false }), { inplace: false }),
      // Short caption for the dice-provenance groups. Without this the group
      // caption inherits `label`, i.e. the entire card title.
      sourceLabel: this.name, tnContext,
      poolDice: options.poolDice,
      karmaDice: options.karmaDice, miscDice: options.miscDice, miscLabel: options.miscLabel
    });
    if (!result) return null;   // refused (e.g. pools locked during a round change): no shot fired, nothing recorded (code r1)

    // Optional Token Magic FX + sound on the targets (no-op without the module)
    if (isRanged && !resumed && ["firearm", "heavy"].includes(this.system.weaponType)) {
      playCombatFx("gunshot", (canvas?.ready ? targetTokens() : []));
    }

    // Explosive-round misfire (p.93): when EVERY attack die comes up 1 with
    // explosive rounds loaded, the weapon explodes — the shooter resists the
    // weapon's NORMAL damage code (no explosive bonus, no Combat Pool, the
    // "attack" gets 1D6 successes) and the attack in progress misses.
    if (isRanged && this.system.weaponType !== "throwing" && result?.glitch && /explosive/i.test(this.system.ammo?.loadedName ?? "")) {
      ChatMessage.create({
        speaker: ChatMessage.getSpeaker({ actor }),
        content: `<div class="sr2e-damage-result" style="border-left:3px solid #e44;">
          <strong>💥 MISFIRE!</strong> All attack dice came up 1 with explosive rounds
          loaded (SR2E p.93): the round detonates in the weapon. The attack misses and
          <strong>${foundry.utils.escapeHTML(actor.name)}</strong> is attacked by their own weapon —
          resist <strong>${foundry.utils.escapeHTML(this.system.damageCode)}</strong> (normal code,
          no explosive bonus) with <em>no Combat Pool</em>; roll 1D6 for the attack's successes.
        </div>`
      });
    }

    // Commit recoil and the phase's engagement record in ONE update, under the
    // key captured when the attack began: a commit that lands after the phase
    // moved on is written as already stale and changes nothing (engagement.mjs).
    // Engaging = attacking, hit or miss. Walked rounds are fired too.
    if (isRanged && !resumed) {
      const spent = eng.walked + rounds;
      if (engage) {
        const prior = engagedRecord(actor);
        const cur = prior?.key === engage.key ? prior : { targets: [], lastFA: null, fired: [] };
        // This phase's SS/SA/BF shots per weapon (p.92; phaseFireBlock) — a list, never a merged object (flag merge trap).
        const firedMap = new Map(Array.isArray(cur.fired) ? cur.fired : []);
        if (["ss", "sa", "bf"].includes(firingMode)) firedMap.set(this.id, (Number(firedMap.get(this.id)) || 0) + 1);
        const fired = [...firedMap];
        const to = engage.token;
        const targets = [...new Set([...(cur.targets ?? []), ...(tracksTargets && to ? [to.uuid] : [])])];
        const lastFA = tracksTargets && firingMode === "fa"
          ? { weaponUuid: this.uuid, tokenUuid: to?.uuid ?? null, sceneId: to?.sceneId ?? null,
              x: to?.x ?? null, y: to?.y ?? null }
          : null;
        await actor.update({
          "system.combatRecoil": hasRecoil ? shotsFired + spent : shotsFired,
          "flags.sr2e.engaged": { key: engage.key, targets, lastFA, fired }
        });
      } else if (hasRecoil) {
        await actor.update({ "system.combatRecoil": shotsFired + spent });
      }
      if (this.system.ammo?.max > 0 && !isThrown && !queuedSpend) {
        await this.update({
          "system.ammo.current": Math.max(0, this.system.ammo.current - spent)
        });
      }
    }

    // ── Melee: post the opposed-test card and stop ─────────────────────────
    // The defender's test (or an Undefended concession) resolves the hit,
    // staging, and damage — see the .sr2e-defend-btn handler in sr2e.mjs.
    if (isMelee) {
      // A vehicle's arm strikes with ITS Strength: none of the character's own unarmed bonuses (bone lacing, cyberhands,
      // Killing Hands) — the authored code, not the derived one (5c).
      const viaArm = lead?.key === "vehicleArm";
      const dmg = evaluateDamageCode(viaArm ? (this._source.system.damageCode ?? this.system.damageCode) : this.system.damageCode, actor,
        { strength: lead?.strength ?? null });
      let level = dmg.level;
      let power = Math.max(1, dmg.power);
      let damageType = this.system.damageType || "physical";
      let weaponName = viaArm ? `${lead.name} (${this.name})` : this.name;
      // Killing Hands (SR2E p.125–126): an adept may declare their unarmed
      // strike as PHYSICAL damage at the purchased level instead of (Str)M
      // Stun. Applied when the dialog checkbox was ticked (options.killingHands
      // carries the level letter).
      if (viaArm) { /* no adept or bioware unarmed options through a machine */ }
      else if (options.killingHands && /unarmed/i.test(this.name) && actor.system.magic?.type === "physical_adept" && adeptPowersWork(actor.system)) {
        level = options.killingHands;
        damageType = "physical";
        weaponName = `${this.name} (Killing Hands)`;
      } else if (appliesBoneLacingPhysical({
        boneLacingPhysical: options.boneLacingPhysical,
        killingHands: options.killingHands,
        unarmedPowerBonus: this.system._boneLacingPower   // lacing only, not cyberhands
      })) {
        // Bone lacing physical option (Shadowtech p.42): physical damage at
        // HALF Power (round up). The lace bonus is already in dmg.power via the
        // derived code; halve the resolved number, never the (Str+N) formula.
        power = Math.max(1, unarmedPhysicalPower(power));
        damageType = "physical";
        weaponName = `${this.name} (physical, ½ Power)`;
      }
      const meleeState = {
        material: this.system.material ?? "",   // a shapeshifter's bane (Companion p.38)
        attackerUuid: actor.uuid,
        attackerName: actor.name,
        weaponName,
        successes: result.successes,
        // Lets a later Karma spend find and correct this card.
        testMessageId: result.testMessageId,
        // The defender's test uses "the same situation modifiers" (p.102):
        // their dialog is pre-filled from these (reach mirrored, p.101).
        reachMod: options.reachMod ?? 0,
        meleeVisMod: [0, 1, 2, 3, 8].includes(options.meleeVisMod) ? options.meleeVisMod : 0,
        power,
        level,
        damageType,
        resolved: false
      };
      await ChatMessage.create({
        speaker: ChatMessage.getSpeaker({ actor }),
        content: renderMeleeAttackCard(meleeState),
        flags: { sr2e: { melee: meleeState } }
      });
      return result;
    }

    // Nets (SSC p.72, CSH p.103) fire a net, not damage: a net card the target resists,
    // routed ahead of the blast and spread branches (docs/archive/plans/PLAN-netguns.md).
    if (isRanged && this.system.weaponType !== "throwing" && this.system.ammo?.type === "net") {
      const targetTok = engage?.token?.obj ?? firstTarget();
      const kind = netKind(this, this.system.ammo?.loadedName ?? "");
      const state = {
        testMessageId: result.testMessageId, successes: result.successes, resolved: false,
        weaponName: this.name, net: kind.size, astral: kind.astral,
        targetTokenUuid: targetTok?.document?.uuid ?? "", targetName: targetTok?.name ?? ""
      };
      const msg = await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor }),
        content: renderNetCard(state), flags: { sr2e: { netHit: state } } });
      await reconcileDependentCard(msg, "netHit", renderNetCard);
      return result;
    }

    // Area weapons (grenades, rockets, missiles) ALWAYS detonate — even a miss
    // just scatters further from the target (core p.96). Resolve as a blast.
    if (this.system.blastType) {
      const dmg = evaluateDamageCode(this.system.damageCode, actor);
      const targetTok = engage?.token?.obj ?? firstTarget();
      // Delivery drives the scatter profile (sr2e.mjs resolveBlast). Grenades
      // scatter standard 1D6/−2, or 2D6/−4 if aerodynamic; launched ordnance
      // (rockets/missiles) uses 3D6/−4. (This branch is already gated on
      // blastType, so the aerodynamic scatter profile only applies to blasts.)
      const delivery = this.system.weaponType !== "grenade"
        ? "launcher"
        : (this.system.aerodynamic ? "aerodynamic" : "standard");
      // Flag-backed so Karma on the attack re-renders it until it is launched
      // (the launch reads the live total from the test; see renderBlastLauncher).
      const state = {
        testMessageId: result.testMessageId, successes: result.successes, resolved: false,
        name: this.name, basePower: dmg.power, baseLevel: dmg.level,
        damageType: this.system.damageType || "physical", blastType: this.system.blastType,
        delivery, calledShot: !!options.calledShot,
        // The intended target, fixed when the attack began (p.96).
        aim: engage?.aim ?? null,
        centerTokenUuid: engage?.aim ? (engage.aim.tokenUuid ?? "") : (targetTok?.document?.uuid ?? ""),
        shooterTokenUuid: actor.getActiveTokens?.()[0]?.document?.uuid ?? ""
      };
      const msg = await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor }),
        content: renderBlastLauncher(state), flags: { sr2e: { blastLaunch: state } } });
      await reconcileDependentCard(msg, "blastLaunch", renderBlastLauncher);
      return result;
    }

    // Shotgun shot rounds (SR2E p.95): resolve as a spread cone rather than a
    // single hit — the GM drops the cone and every target in it resists with
    // distance-reduced Power, flechette armour, and intervening-target dice.
    if (isShotSpread) {
      const dmg = evaluateDamageCode(this.system.damageCode, actor);
      // A burst of shot is still a burst (p.92): +1 Power per round, +1 level per
      // 3 full rounds — including a short one. The printed level is kept apart
      // for the vehicle "rated Light" check (p.108).
      const spreadBurst = isBurst ? burstDamageBonus(rounds, { tracer: this.system.ammo?.type === "tracer" }) : { powerBonus: 0, levelSteps: 0 };
      const state = {
        testMessageId: result.testMessageId, successes: result.successes, resolved: false,
        name: this.name, choke: this.system.choke, distance: spreadDist,
        basePower: dmg.power + spreadBurst.powerBonus,
        baseLevel: ["L", "M", "S", "D"][Math.min(3, ["L", "M", "S", "D"].indexOf(dmg.level) + spreadBurst.levelSteps)],
        ratedLevel: dmg.level, damageType: this.system.damageType || "physical", calledShot: !!options.calledShot,
        shooterTokenUuid: spreadShooterTok?.document?.uuid ?? "", targetTokenUuid: spreadTargetTok?.document?.uuid ?? ""
      };
      const msg = await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor }),
        content: renderSpreadLauncher(state), flags: { sr2e: { spreadLaunch: state } } });
      await reconcileDependentCard(msg, "spreadLaunch", renderSpreadLauncher);
      return result;
    }

    // The damage card. Flag-backed (`flags.sr2e.rangedDamage`) so a Karma spend on
    // the attack test re-renders it — and posted even on a miss, so Karma that
    // turns 0 successes into a hit brings its Resist button to life.
    {
      const hit = result.successes > 0;
      // Evaluate damage code with actor context so formula codes like
      // "(Str+3)S" resolve against the attacker's current attributes.
      const dmg          = evaluateDamageCode(this.system.damageCode, actor);
      const armorType    = rangedArmorType(this.system.weaponType);   // Impact against impact projectiles (ruling, p.238)
      let effectivePower = dmg.power;
      let levelBonus     = 0;
      let burstPowerAdded = 0;
      const powerNotes   = [];

      // Loaded ammunition effects (SR2E p.93–94) — ranged, tracked weapons only
      const ammo      = this.system.ammo;
      const hasAmmo   = isRanged && this.system.weaponType !== "throwing" && ammo?.max > 0;   // a throw carries no rounds
      const ammoCalc  = hasAmmo ? (ammo.armorCalc || "standard") : "standard";
      const ammoMod   = hasAmmo ? (ammo.armorMod ?? 0) : 0;
      const ammoName  = hasAmmo ? (ammo.loadedName || "") : "";
      // What hits: the loaded rounds' material, else the weapon's (a shapeshifter's bane, Companion p.38).
      const material  = hasAmmo ? (ammo.material ?? "") : (this.system.material || "");
      if (hasAmmo && ammo.damageMod) {
        effectivePower += ammo.damageMod;
        powerNotes.push(`${ammo.damageMod > 0 ? "+" : ""}${ammo.damageMod} ${ammoName || "ammo"}`);
      }
      // Damage type: loaded ammo override (gel → stun), else the weapon's own type
      const damageType = (hasAmmo && ammo.damageType) || this.system.damageType || "physical";

      // Burst damage (SR2E p.93): Power +1 per round in the burst, Damage
      // Level +1 per 3 full rounds (BF's fixed 3-round burst = +3 Power, +1 Level).
      if (isRanged && isBurst) {
        const tracer = hasAmmo && ammo.type === "tracer";
        const burst = burstDamageBonus(rounds, { tracer });
        effectivePower += burst.powerBonus;
        burstPowerAdded = burst.powerBonus;
        levelBonus = burst.levelSteps;
        powerNotes.push(`+${burst.powerBonus} burst${tracer && tracerRounds(rounds) ? ` (${tracerRounds(rounds)} tracer${tracerRounds(rounds) === 1 ? "" : "s"} add no Power, FoF p.51)` : ""}, level +${levelBonus}`);
      }
      effectivePower = Math.max(1, effectivePower);
      let powerNote = powerNotes.length
        ? ` <em>(base ${dmg.power}, ${foundry.utils.escapeHTML(powerNotes.join(", "))})</em>` : "";

      const stages   = ["L", "M", "S", "D"];
      const baseIdx  = stages.indexOf(dmg.level);
      // Called shot stages damage up one level (p.92). Summed with the burst
      // levels into ONE cap — capping each separately would lose stages.
      // The attacker's successes are NOT staged in here: SR2 stages on the NET
      // of attacker vs target (p.91), which only the resistance roll can know.
      // This is the pre-staging level; the resist button carries the successes.
      const calledShotSteps = options.calledShot ? CALLED_SHOT_STEPS : 0;
      const finalIdx = Math.min(baseIdx + levelBonus + calledShotSteps, 3);
      if (calledShotSteps) powerNotes.push("called shot: damage +1 level");
      const safeName = foundry.utils.escapeHTML(this.name);
      // Base Power of the round: ammunition INCLUDED, burst/full-auto excluded.
      // Used for the vehicle-armor penetration check (SR2E p.108) and for the
      // barrier comparison (p.98: "always use the base Power Rating of the
      // round, unmodified for burst or full auto"). Captured from
      // burst.powerBonus rather than re-derived by subtracting `rounds`: those
      // are equal today, but only because burstDamageBonus() happens to return
      // powerBonus === rounds, which nothing guarantees.
      const basePower = effectivePower - burstPowerAdded;

      // --- Barrier resolution (SR2E p.98) ---------------------------------
      // Runs BEFORE the ordinary damage card and has three terminal outcomes:
      // breaking through posts only the barrier result (the barrier WAS the
      // target); a stopped shot posts stopped + barrier result; a penetrating
      // shot falls through to normal defender resistance with Power reduced.
      //
      // `basePower` — not `effectivePower` — is what the barrier is compared
      // against, per p.98's "unmodified for burst or full auto".
      let barrierPowerCut = 0;
      if (hit && options.barrierRating > 0) {
        const bar = resolveBarrier({
          baseRating: options.barrierRating,
          doorType: options.barrierDoor ?? "none",
          barrierMode: options.barrierMode ?? "through",
          comparisonPower: basePower,
          attackKind: "ranged"
        });
        const eff = bar.effect;
        const effLine = !eff ? ""
          : eff.tier === "none"     ? "The barrier holds — cosmetic damage only."
          : eff.tier === "damaged"  ? `The barrier is damaged: rating ${options.barrierRating} → ${bar.newBaseRating}.`
          : `Breached — ${eff.holes} half-metre hole${eff.holes === 1 ? "" : "s"} opened; rating ${options.barrierRating} → ${bar.newBaseRating}.`;
        const doorLine = bar.opensDoor ? " <strong>The door breaks open.</strong>" : "";
        const advisory = eff ? ` <em>(advisory — the new rating is not saved anywhere)</em>` : "";

        if ((options.barrierMode ?? "through") === "break" || bar.stopped) {
          const damageRating = adjustedBarrierRating(options.barrierRating,
            { use: "damage", attackKind: "ranged", doorType: options.barrierDoor ?? "none" });
          const why = (options.barrierMode ?? "through") === "break"
            ? `Attacking the barrier directly: rating ${options.barrierRating}, doubled to ${damageRating} against ranged fire (p.98). Base Power ${basePower}.`
            : `Base Power ${basePower} did not beat the barrier (${bar.penetrationRating}) — <strong>stopped cold</strong>.`;
          await ChatMessage.create({
            speaker: ChatMessage.getSpeaker({ actor }),
            content: `<div class="sr2e-card"><h3>${safeName} vs Barrier</h3>` +
                     `<p>${why}</p><p>${effLine}${doorLine}${advisory}</p></div>`
          });
          return result;   // terminal: no defender damage card
        }
        // Penetrated: the barrier only reduces Power. Armour is NOT applied
        // here — the resistance path already does that, and doing both would
        // double it.
        barrierPowerCut = bar.powerReduction;
        effectivePower = Math.max(1, effectivePower - barrierPowerCut);
        // Rebuild the note — it was assembled before this reduction.
        powerNotes.push(`−${barrierPowerCut} barrier`);
        powerNote = ` <em>(base ${dmg.power}, ${foundry.utils.escapeHTML(powerNotes.join(", "))})</em>`;
      }

      // The defender = the attacker's current target (T key), if any, so the
      // Resist button rolls for the target rather than whoever has a token
      // selected. Captured here (attacker's client, target still set).
      const targetTok = engage?.token?.obj ?? firstTarget();
      const targetUuid = targetTok?.actor?.uuid ?? "";

      const defender = targetTok?.actor ?? null;
      const attackerName = actor?.name ?? "";
      // The card speaks as the DEFENDER when known (it is where they act), with
      // a short alias — see renderRangedDamageCard.
      const speaker = defender
        ? ChatMessage.getSpeaker({ actor: defender, token: targetTok?.document,
                                   alias: `${defender.name} — resisting` })
        : ChatMessage.getSpeaker({ actor, alias: `${attackerName} — no target` });
      // Missile Parry (Grimoire p.34): a slow missile carries its base range TN (p.88) and where its target stood.
      const parry = isSlowMissile(this.system.weaponType) ? { rangeTN: BASE_TN + (RANGE_TN_MODS[attackRange] ?? 0),
        targetTokenUuid: targetTok?.document?.uuid ?? "", sceneId: targetTok?.document?.parent?.id ?? "" } : null;
      const state = {
        testMessageId: result.testMessageId, successes: result.successes, resolved: false, weaponType: this.system.weaponType, parry,
        weaponName: this.name, attackerName, attributed: !!defender, targetUuid,
        power: effectivePower, basePower, baseLevel: stages[finalIdx], ratedLevel: dmg.level,
        calledShot: !!calledShotSteps, armorType, damageType, armorCalc: ammoCalc, armorMod: ammoMod,
        ammoName, material, powerNote, codeText: this.system.damageCode,
        antiVehicle: isAntiVehicleOrdnance(this.name),   // keeps its Damage Level vs vehicles (p.108)
        // A shot declared through a barrier that MISSED never ran the barrier
        // resolution; if Karma revives it, the GM resolves it by hand (no button).
        barrier: !hit && options.barrierRating > 0
          ? { rating: options.barrierRating, mode: options.barrierMode ?? "through" } : null
      };
      const msg = await ChatMessage.create({
        speaker, content: renderRangedDamageCard(state), flags: { sr2e: { rangedDamage: state } }
      });
      // Karma that landed while the card was being created (the manipulation
      // card's bounded reconciliation).
      await reconcileDependentCard(msg, "rangedDamage", renderRangedDamageCard);
    }

    return result;
  }

  /**
   * Start or stop sustaining this spell (SR2E p.130).
   *
   * While sustaining, the caster suffers +2 TN on all other tests per spell
   * (applied in rollSuccessTest) unless a spell lock holds it. Any Active
   * Effects defined on the spell item are copied to the caster while the
   * spell is sustained (origin = this spell) and removed when it drops.
   *
   * @param {boolean} active - Sustain (true) or drop (false).
   * @param {number} [force] - The Force the spell was cast at.
   */
  async setSustaining(active, force = 0, effectiveForce = 0) {
    const actor = this.parent;
    if (!actor || this.type !== "spell") return;

    if (active) {
      const blocked = spellBlockedByElemental(this);
      if (blocked) { ui.notifications.warn(blocked); return; }
      // An exclusive spell shares concentration with nothing (p.133).
      const excl = exclusiveBlock(actor, { adding: this });
      if (excl) { ui.notifications.warn(excl); return; }
      // Max simultaneous sustains = Sorcery rating (p.130) — warn, don't block
      const sorcery = actor.items.find(i => i.type === "skill" && i.name.toLowerCase() === "sorcery");
      const maxSustains = sorcery?.system?.rating ?? 0;
      const current = actor.items.filter(i => i.type === "spell" && i.system.sustaining).length;
      if (current + 1 > maxSustains) {
        ui.notifications.warn(
          `${actor.name} is sustaining ${current + 1} spells — the maximum is their Sorcery rating (${maxSustains}). (SR2E p.130)`
        );
      }

      const actual = force || this.system.force;
      await this.update({
        "system.sustaining": true,
        "system.sustainedForce": actual,
        "system.sustainedEffectiveForce": effectiveForce || actual
      });

      // Apply the spell's Active Effects to the caster for the duration
      const effects = this.effects.map(e => {
        const data = e.toObject();
        data.origin = this.uuid;
        data.disabled = false;
        data.transfer = false;
        return data;
      });
      if (effects.length) {
        await actor.createEmbeddedDocuments("ActiveEffect", effects);
      }

    } else {
      // An elemental holding it simply stops (non-recursive — never calls back).
      await detachElementalHolder(this);
      await this.update({
        "system.sustaining": false,
        "system.sustainedForce": 0,
        "system.sustainedEffectiveForce": 0,
        "system.spellLocked": false,
        "system.quickened": false,
        "system.quickeningKarma": 0
      });
      // A sustained area (Poltergeist) ends with the spell.
      await endSpellEffect(this);
      // Remove the effects this spell placed on the caster
      const ids = actor.effects.filter(e => e.origin === this.uuid).map(e => e.id);
      if (ids.length) await actor.deleteEmbeddedDocuments("ActiveEffect", ids);

      await ChatMessage.create({
        speaker: ChatMessage.getSpeaker({ actor }),
        content: `<div class="sr2e-item-card">
          <strong>${foundry.utils.escapeHTML(this.name)}</strong> dropped (Free Action).
        </div>`
      });
    }
  }

  /**
   * Quicken a sustained spell (Grimoire p.44): an initiate pays Karma to make
   * the spell permanent — it keeps running with no spell lock and no sustaining
   * penalty. Karma runs from the spell's Force (minimum) to twice Force (the
   * extra making it harder to dispel). Spends the caster's Good Karma
   * (system.karma.current).
   * @param {number} [karma] - Karma to commit; clamped to [Force, 2×Force].
   */
  async quickenSpell(karma) {
    const actor = this.parent;
    if (!actor || this.type !== "spell") return;
    if ((actor.system.magic?.initiateGrade ?? 0) < 1 && !actor.system.magic?.metamagic?.includes?.("quickening")) {
      ui.notifications.warn(`Quickening is an initiate metamagic — ${actor.name} has not learned it. (Grimoire p.44)`);
      return;
    }
    if (!this.system.sustaining) {
      ui.notifications.warn(`${this.name} must be sustained before it can be quickened. (Grimoire p.44)`);
      return;
    }
    if (this.system.quickened) return;
    const heldBy = spellBlockedByElemental(this) ?? (elementalHolderOf(this) ? `${elementalHolderOf(this).name} sustains ${this.name} — take it over first.` : null);
    if (heldBy) { ui.notifications.warn(heldBy); return; }
    const force = this.system.sustainedForce || this.system.force;
    const { min, max } = quickeningKarmaRange(force);
    const spend = Math.max(min, Math.min(Number.isFinite(karma) ? karma : min, max));
    const available = actor.system.karma?.current ?? 0;
    if (available < spend) {
      ui.notifications.warn(`${actor.name} needs ${spend} Good Karma to quicken ${this.name} (has ${available}). (Grimoire p.44)`);
      return;
    }
    await actor.update({ "system.karma.current": available - spend });
    await this.update({ "system.quickened": true, "system.quickeningKarma": spend });
    await ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor }),
      content: `<div class="sr2e-item-card">
        <strong>${foundry.utils.escapeHTML(this.name)}</strong> quickened — now permanent for ${spend} Karma (Force ${force}); no sustaining penalty. <em>Grimoire p.44.</em>
      </div>`
    });
  }

  /**
   * Roll a spellcasting test.
   *
   * Spell Success Test (SR2E p.140):
   *   Roll Force dice + allocated Magic Pool dice vs. target number.
   *   Cap on Magic Pool dice = caster's Magic Attribute.
   *   Totem bonuses/penalties adjust the effective dice pool.
   *
   * Drain Resistance Test (SR2E p.140):
   *   Roll Willpower dice + allocated Magic Pool dice vs. TN = ⌊Force÷2⌋ + drain modifier.
   *   Every 2 successes reduces Drain Level by 1.
   *   Drain type = Physical if Force > Magic Rating; Stun otherwise.
   *
   * @private
   */
  async _rollSpellcast(options = {}) {
    const actor = this.parent;
    if (!actor) return;
    if (passengerLimit(actor) && !await passengerGate(actor)) return;   // sync unless limited: callers capture targets synchronously
    if (options.split?.length) return this._rollSplitCast(options);

    // Force is provided by the cast dialog; fall back to the item's stored value.
    // A restricted-use spell (p.133) runs its EFFECT at a higher Force than it
    // is cast at: `force` below is the effective Force (dice, resistance TN,
    // damage, the area's withholding cap), `actualForce` the Force Drain and
    // quickening are figured at. For every other spell the two are equal.
    const restriction = this.system.restriction ?? "";
    const { actual: actualForce, effective: force, bonus: restrictedBonus } = spellForces({
      learnedForce: this.system.force, actualForce: options.force ?? this.system.force, restriction });
    const spellCategory = this.system.category; // combat, detection, health, illusion, manipulation
    const magicRating  = actor.system.magic?.value ?? 0;

    // A spell whose elemental ran out of Force is still ending (p.142): casting
    // it again now would let the pending cleanup end the NEW casting.
    // Recasting a spell an elemental holds would hand the NEW casting its
    // service and countdown for free; take it back or drop it first.
    const heldBy = elementalHolderOf(this);
    const blockedWhy = spellBlockedByElemental(this)
      ?? (heldBy ? `${heldBy.name} is sustaining ${this.name} — take it back or drop it before casting it again.` : null);
    if (blockedWhy) {
      ui.notifications.warn(`${blockedWhy} Nothing was spent.`);
      return null;
    }
    // Exclusive spells (p.133): checked for every cast, whatever its duration.
    const exclWhy = preCastBlock(actor, this);
    if (exclWhy) {
      ui.notifications.warn(`${exclWhy} Nothing was spent.`);
      return null;
    }
    // Fetish-required (p.133): the fetish must be in hand. An expendable one is
    // used up by the casting itself — before the test, success or not.
    const fetish = fetishCheck(actor, this, !!options.fetishInHand);
    if (!fetish.ok) {
      ui.notifications.warn(`${fetish.reason} Nothing was spent.`);
      return null;
    }

    // ── Area-effect spells (SR2E p.130) ───────────────────────────────────────
    // Resolved BEFORE anything is spent (focus, pool, Centering, drain): a bad
    // centre or geometry aborts a cast that has cost nothing yet.
    const isArea       = !!this.system.isAreaEffect;
    const isAreaCombat = isArea && spellCategory === "combat";
    const area = isArea ? this._resolveAreaCast(options.area, force, magicRating) : null;
    if (area?.abort) {
      ui.notifications.warn(`${this.name}: ${area.abort} Nothing was spent.`);
      return null;
    }
    // Area combat: the one roll is judged against each target's own Willpower
    // or Body (p.130). The roll's own TN is the lowest of them — the card's
    // success highlighting shows the best case; each target's real count is
    // on its own card.
    // Damaging manipulation (SR2E p.158): a Force damage code on a manipulation
    // spell. The single target is captured NOW, before anything is awaited, so
    // a target change mid-cast cannot redirect an already-rolled spell.
    const manipDmg = spellCategory === "manipulation"
      ? manipulationDamage(this.system.damageCode, Number(force)) : null;
    const manipTarget = (manipDmg && !isArea) ? (() => {
      const t = firstTarget();
      return t?.actor ? { actor: t.actor, uuid: t.actor.uuid, name: t.name, type: t.actor.type } : null;
    })() : null;
    // Lasting effects (p.157–158): Ignite's target is captured now, like manipTarget.
    const effectKind = spellEffectKind(this);
    const igniteTarget = effectKind === "ignite" ? (firstTarget()?.actor ?? null) : null;
    const resistAttr = this.system.type === "mana" ? "willpower" : "body";
    // Combat spells (docs/archive/plans/PLAN-combat-spells.md): each target's TN from LIVE documents —
    // its Willpower/Body (TN 8 for a vehicle) plus its own situation (p.130). The caster's
    // movement (p.83) is caster-wide and rides on the roll.
    const combatMode = spellCategory === "combat" ? combatSpellMode(this) : null;
    let combatPlan = null;
    if (combatMode && combatMode !== "manual") {
      const req = isAreaCombat
        ? (options.combatTargets ?? { targets: (area?.caught ?? []).map(c => ({ tokenUuid: c.token?.document?.uuid, see: true })) })
        // A macro cast has no dialog: the current targets, seen, no situation.
        : (options.combatTargets ?? { targets: targetTokens().map(t => ({ tokenUuid: t.document?.uuid, see: true })) });
      if (req) combatPlan = planCombatTargets(this, req);
      if (!isAreaCombat && combatPlan?.length) {
        const chosen = combatPlan.find(r => r.eligible);
        if (!chosen) {
          ui.notifications.warn(`${this.name}: ${combatPlan.map(r => `${r.name} — ${r.why}`).join("; ")}. Nothing was spent.`);
          return null;
        }
        // One target per casting (p.129; splitting the dice is a separate choice).
        combatPlan = combatPlan.filter(r => !r.eligible || r === chosen);
      }
    }
    const moveTN = combatMode ? movementTN(options.combatTargets) : 0;
    const cardTargets = isAreaCombat ? (combatPlan ?? []).filter(r => r.eligible && r.tn != null) : [];
    const singleCombat = !isArea && combatPlan?.find(r => r.eligible);
    // Everything target-dependent is captured BEFORE the first await (macros restore targets right after calling).
    const firstActor = firstTarget()?.actor ?? null;
    // Rigger 2 p.54–55: the ACTUAL target (the chosen combat row, the manipulation's target) needs a line of sight if
    // it rides in a chase vehicle (an area spell reaches occupants anyway); a moving caster adds the Moving Vehicle
    // Spell Modifiers against targets outside. Asked before anything is spent.
    const sightTarget = isArea ? null : (singleCombat?.actor ?? manipTarget?.actor ?? firstActor);
    const vehMod = await vehicleSpellMods(actor, sightTarget, { damagingManipulation: !!manipDmg, area: isArea,
      hasCover: /cover \+4/.test(singleCombat?.situation ?? ""), manual: options.movingVehicle ?? null });
    if (vehMod === null) return null;
    const targetNumber = cardTargets.length ? Math.min(...cardTargets.map(c => c.tn))
      : singleCombat?.tn ?? (options.targetNumber ?? 4);

    // ── Totem modifier ────────────────────────────────────────────────────────
    // Shamans receive bonus or penalty dice from their totem when casting
    // spells in particular categories (SR2E pp.119-124).
    let totemBonus   = 0;
    let totemPenalty = 0;
    if (actor.system.magic?.tradition === "shamanic" && actor.system.magic?.totem) {
      const totemData = CONFIG.SR2E.totems[actor.system.magic.totem];
      if (totemData) {
        totemBonus   = totemData.spellBonus?.[spellCategory]   ?? 0;
        totemPenalty = totemData.spellPenalty?.[spellCategory] ?? 0;
      }
    }

    // ── Spell focus (SR2E p.137) ──────────────────────────────────────────────
    // A DEPLETING POOL bound to ONE spell, split between this test and the Drain
    // test — not a permanent bonus. This used to sum every active focus into
    // every spell and never deplete, which handed a Rating 4 focus +4 dice on
    // every spell in a turn.
    //
    // Enforcement lives HERE rather than in the dialog: item.roll() can be called
    // directly from a macro or the hotbar, and dialog state goes stale between
    // render and submit. The dialog only *requests* an allocation.
    // ── Aid Sorcery (SR2E p.141) ──────────────────────────────────────────────
    // One bound elemental of the spell's category adds dice "like an auxiliary
    // Magic Pool", sharing the Magic Pool's ceiling on the spell test; each die
    // used reduces its Force by 1. Resolved and PAID before any other spend, so
    // a refusal (not bound, wrong element, not enough Force, no services) costs
    // nothing.
    if (fetish.consume && !options.fetishPaid) {
      await fetish.consume.update({ "system.quantity": Math.max(0, (fetish.consume.system.quantity ?? 1) - 1) });
    }
    const magicAvail = actor.system.dicePools?.magic?.value ?? 0;
    // Magic Pool: the Magic Attribute caps it (p.85); an area spell's Force cap
    // uses the effective Force ("based on the adjusted rating", p.133).
    const poolCap = isArea ? Math.min(magicRating, force) : magicRating;
    let aidCast = 0, aidDrain = 0, aidSpirit = null;
    const aidReq = options.elementalAid;
    if (aidReq?.uuid && ((Number(aidReq.cast) || 0) + (Number(aidReq.drain) || 0)) > 0) {
      aidSpirit = await fromUuid(aidReq.uuid);
      if (!aidSpirit || !boundElementals(actor).some(e => e.uuid === aidSpirit.uuid)
          || !elementalAidsCategory(aidSpirit.system.domain, spellCategory)) {
        ui.notifications.warn(`${this.name}: that elemental cannot aid this spell (bound, and of its category — p.141). Nothing was spent.`);
        return null;
      }
      // Can it serve at all (vanished, busy sustaining, owes nothing)? A request
      // it cannot fill must not silently become an unaided cast.
      const can = planElementalTransition(aidSpirit.system, "aid", { n: 1 });
      if (can.refuse) {
        ui.notifications.warn(`${this.name}: ${aidSpirit.name} cannot aid — ${can.refuse}. Nothing was spent.`);
        return null;
      }
      // Dice held for the caster's Spell Defense are not available to cast.
      const avail = Math.max(0, (aidSpirit.system.effectiveForce ?? 0) - reservedDiceFor(actor, aidSpirit));
      aidCast = spellCastDice({ force, poolReq: options.poolDice?.magic ?? 0, poolAvail: magicAvail, poolCap,
                                aidReq: aidReq.cast, aidAvail: avail }).aid;
      aidDrain = Math.max(0, Math.min(Math.trunc(Number(aidReq.drain) || 0), avail - aidCast));
      if (aidCast + aidDrain > 0) {
        const r = await elementalTransition(aidSpirit, "aid", { n: aidCast + aidDrain });
        if (!r.ok) {
          ui.notifications.warn(`${this.name}: cast cancelled — nothing was spent.`);
          return null;
        }
      }
    }

    const focusRequests = options.focusDice ?? {};   // { [focusId]: {cast, drain} }
    let focusDice = 0, drainFocusDice = 0;
    // Persist consumption before rolling, so a failure mid-roll cannot leave the dice both spent and unspent. In the
    // owner's Spell Defense queue: one focus budget shared with a spell resistance and the refresh, re-read there
    // (docs/archive/plans/PLAN-spell-category-foci.md 6).
    if (Object.keys(focusRequests).length) await defenseQueue(actor.uuid, async () => {
      const focusSpends = [];
      for (const item of actor.items) {
        if (item.type !== "focus") continue;
        if (!focusEligibleFor(item.system, { id: this.id, category: spellCategory })) continue;
        const req = focusRequests[item.id] ?? {};
        const { cast, drain, total } = clampFocusAllocation(item.system, req.cast, req.drain);
        if (!total) continue;
        focusDice      += cast;
        drainFocusDice += drain;
        focusSpends.push({ _id: item.id, "system.spent": (item.system.spent ?? 0) + total });
      }
      if (focusSpends.length) await actor.updateEmbeddedDocuments("Item", focusSpends);
    });

    // Base dice for the spell test = Force + totem net modifier + active foci.
    // Totem bonus/penalty dice are treated as part of the Magic Pool at the
    // moment of casting (SR2E p.119) and are free — not drawn from the pool.
    // One calculation shared with the cast dialog's preview (spellCastDice), and
    // re-applied here because item.roll() can be called from a macro with any
    // allocation. Magic Pool is capped at the Magic Rating, and for an area
    // cast also at the ORIGINAL Force (p.130).
    const alloc = spellCastDice({
      // A split casting rolls only this target's share of the Force dice (p.129).
      force: options.forceDice ?? force, withheld: area?.withheld ?? 0, totemBonus, totemPenalty, focusCast: focusDice,
      poolReq: options.poolDice?.magic ?? 0, poolAvail: magicAvail, poolCap,
      aidReq: aidCast, aidAvail: aidCast,
      karmaReq: options.karmaDice ?? 0, karmaAvail: actor.system.karma?.pool ?? 0,
      minBase: isArea ? 0 : 1
    });
    const spellDice = alloc.baseDice;
    const castPool  = alloc.pool > 0 ? { magic: alloc.pool } : {};
    const drainPoolAlloc = Math.max(0, Math.min(options.drainPoolDice?.magic ?? 0, magicAvail - alloc.pool));
    const drainPool = drainPoolAlloc > 0 ? { magic: drainPoolAlloc } : {};

    let totemNote = "";
    if (totemBonus   > 0) totemNote += RL("PlusTotem", { n: totemBonus });
    if (totemPenalty > 0) totemNote += RL("MinusTotem", { n: totemPenalty });
    if (focusDice    > 0) totemNote += RL("PlusFocus", { n: focusDice });
    if (area?.withheld)    totemNote += RL("WithheldTag", { n: area.withheld, radius: area.radius });
    if (aidCast > 0)       totemNote += RL("AidSorceryTag", { n: aidCast, spirit: aidSpirit.name });

    // ── Bioware interference with magical healing (Shadowtech p.6) ────────────
    // "For magical healing on subjects with bioware, increase the target numbers
    // by one-half the character's current Body Index, rounding down." The mod is
    // keyed to the SUBJECT's Body Index but lands on the caster's test, so we
    // resolve the subject from the targeted token, falling back to the caster
    // (self-healing) — the same targeting convention the cast dialog uses for
    // combat-spell TNs.
    let healingTN = 0, healingLabel = "";
    if (this.system.healsDamage) {
      const subject = firstActor ?? actor;
      healingTN = biowareHealingTnMod(subject.system?.bodyIndex?.value ?? 0);
      if (healingTN > 0) healingLabel = `bioware interference (${subject.name})`;
    }
    // Cybermancy (Cybertechnology p.80–81): +2 × |Essence| to any magical test made against a
    // cybermantic subject, frozen now. Area spells carry it per target (baseTN).
    const cymSubject = (isArea || combatPlan) ? null : this.system.healsDamage ? (firstActor ?? actor) : firstActor;
    const cymTN = cymMagicTN(cymSubject);

    // ── Centering vs. Penalties (Grimoire p.44) ───────────────────────────────
    // An initiate with Centering may roll their Centering skill (vs the modified
    // magic TN minus grade) to buy down the wound/sustain penalties on this cast;
    // every 2 successes removes 1 point (never below the base TN).
    let centeringReduction = 0;
    const mgC = actor.system.magic;
    // The SAME penalty set the cast will take (wounds, sustaining, dump shock,
    // MPCP overload, drugs — Hyper's +5 is a penalty like the others — and
    // bioware interference on a healing spell).
    const penaltyC = actor.testTnModifiers({ tnContext: SPELL_TN_CONTEXT, extraTN: healingTN }).total;
    if (!inAnimalForm(actor.type, actor.system) && (mgC?.initiateGrade ?? 0) >= 1 && mgC?.metamagic?.includes?.("centering")
        && mgC?.centeringSkill && penaltyC > 0) {
      const norm = s => s.toLowerCase().replace(/[\s/()]+/g, "_").replace(/_+/g, "_").replace(/^_|_$/g, "");
      const cSkill = actor.items.find(i => i.type === "skill" && norm(i.name) === norm(mgC.centeringSkill));
      const cRating = cSkill?.system?.rating ?? 0;
      // + passive dice (Enhanced Articulation, a reflex recorder: Shadowtech p.27, p.34) on the trained skill.
      const cDice = cRating > 0 ? cRating + (actor._activeSkillBonus?.(cSkill) ?? 0) + (actor._recorderDice?.(cSkill) ?? 0) : 0;
      if (cDice > 0) {
        const cTN = centeringTestTN(targetNumber + penaltyC, mgC.initiateGrade);
        // cTN already carries the penalties: roll it as is. "equipment" adds NO character modifier — "table" still adds
        // cybermancy's CDS +3, which penaltyC already holds (2026-11-25: it counted twice).
        const cResult = await actor.rollSuccessTest(cDice, cTN, {
          label: RL("Centering", { skill: cSkill.name, tn: cTN }), isResistance: true, tnPolicy: "equipment"
        });
        centeringReduction = centeringPenaltyReduction(cResult?.successes ?? 0, penaltyC);
      }
    }

    // ── Spell Success Test ────────────────────────────────────────────────────
    const spellResult = await actor.rollSuccessTest(spellDice, targetNumber, {
      // The cast's one sound, and the tag Avoid an Oops is decided through (p.191).
      flags: foundry.utils.mergeObject(sfxFlags(spellSound(spellCategory, SFX_KEYS), "spell"), { sr2e: { spellCast: { casterUuid: actor.uuid } } }),
      // Karma-bought dice cap on FORCE alone: the totem bonus and focus dice
      // in spellDice are not rating dice (p.191).
      karmaDiceCap: alloc.ratingDice,
      label: RL("Cast", { name: this.name, force: actualForce,
             note: (options.forceDice ? RL("SplitShareTag", { n: options.forceDice }) : "") + (restrictedBonus ? RL("CastRestricted", { force, restriction: restrictionLabel(restriction) }) : "") + totemNote })
           + (isAreaCombat && cardTargets.length ? RL("TnVariesByTarget") : ""),
      poolDice: castPool,           // magic pool dice, re-clamped above
      areaCast: isAreaCombat && cardTargets.length > 0,
      karmaDice: options.karmaDice, miscDice: options.miscDice, miscLabel: options.miscLabel, // extra dice bought with Karma Pool
      centeringReduction,           // Centering vs Penalties (Grimoire p.44)
      tnContext: SPELL_TN_CONTEXT,
      extraTN: healingTN + cymTN + moveTN + vehMod.tn,
      extraTNLabel: [healingLabel, cymTN ? `cybermancy (${cymSubject.name})` : "", moveTN ? "moving (p.83)" : "", vehMod.label].filter(Boolean).join(", ")
    });

    // Rule of One (p.131): a misfire raises Drain's TN by 2 — unless Karma avoids the Oops.
    const misfire = spellResult?.isCriticalGlitch && spellResult.testMessageId
      ? (await resolveMisfire(actor, spellResult.testMessageId, this.name)) === "declined" : false;

    // Optional Token Magic FX + sound on the targets (no-op without the module)
    playCombatFx("spell", area ? area.caught.map(c => c.token) : (canvas?.ready ? targetTokens() : []));

    // ── Drain Resistance Test ─────────────────────────────────────────────────
    // Parse directly from the raw string field — avoids any DataModel prototype
    // chain issues that could silently return the fallback {modifier:0, level:"M"}.
    const drain = parseDrainCode(this.system.drainCode);
    // TN = ⌊Force÷2⌋ + drain modifier  (SR2E p.140)
    // e.g. Fireball "((F / 2) + 3)D" at Force 4 → TN = ⌊4÷2⌋+3 = 5, level D
    // Drain at the ACTUAL Force, even for a restricted-use spell (p.133).
    const drainTN        = drainTargetNumber(actualForce, drain.modifier) + (misfire ? 2 : 0);
    // Physical drain if Force > Magic Rating (SR2E p.138) — and ALWAYS for a
    // spell cast in astral space: "When a magician casts spells in astral space,
    // Drain always causes Physical damage, regardless of the spell's Force" (p.148).
    const inAstral       = actor.system?.astralState === "projecting";
    const drainType      = actualForce > magicRating || inAstral ? "physical" : "stun";
    let startLevel = drain.level;
    let drainSubjectNote = options.drainSubjectNote ?? "";
    if (drain.levelFromWound) {
      const subject = firstTarget()?.actor ?? actor;
      const physicalBoxes = subject.system?.conditionMonitor?.physical?.value ?? 0;
      startLevel = options.resolvedDrainLevel
        ?? healingDrainLevel(physicalBoxes);
      if (!drainSubjectNote) {
        const source = subject === actor ? `self ${subject.name}` : `target ${subject.name}`;
        drainSubjectNote = `${source} is ${woundLevel(physicalBoxes)}`;
      }
    }
    const willpowerDice  = actor.system.willpower?.value ?? 1;

    const drainResult = await actor.rollSuccessTest(willpowerDice + drainFocusDice + aidDrain, drainTN, {
      label: RL("DrainResist", { level: startLevel, type: drainType,
             note: (inAstral && actualForce <= magicRating ? RL("CastInAstral") : "") + (misfire ? RL("MisfireTag") : ""), tn: drainTN })
           + (drainSubjectNote ? RL("DrainNoteTag", { note: drainSubjectNote }) : "")
           + (drainFocusDice ? RL("DrainFocusTag", { n: drainFocusDice }) : "")
           + (aidDrain ? RL("DrainAidTag", { n: aidDrain }) : ""),
      poolDice: drainPool,              // separately allocated magic pool dice
      // The book grants the focus to "the tests to cast AND RESIST DRAIN" for its
      // spell (p.137). We used to add it to the cast only, so we over-granted on
      // one test and under-granted on the other.
      isResistance: true                // Injury Modifier does not apply (p.112)
    });

    // ── Centering vs. Drain (Grimoire p.43) ───────────────────────────────────
    // An initiate who has learned Centering and designated a Centering skill rolls
    // it vs the drain TN; every 2 successes count as 1 extra drain-resist success
    // (only if the drain test scored at least one of its own).
    let drainSuccesses = drainResult?.successes ?? 0;
    const mg = actor.system.magic;
    if (!inAnimalForm(actor.type, actor.system) && (mg?.initiateGrade ?? 0) >= 1 && mg?.metamagic?.includes?.("centering")
        && mg?.centeringSkill && drainSuccesses >= 1) {
      const norm = s => s.toLowerCase().replace(/[\s/()]+/g, "_").replace(/_+/g, "_").replace(/^_|_$/g, "");
      const cSkill = actor.items.find(i => i.type === "skill" && norm(i.name) === norm(mg.centeringSkill));
      const cRating = cSkill?.system?.rating ?? 0;
      // + passive dice (Enhanced Articulation, a reflex recorder: Shadowtech p.27, p.34) on the trained skill.
      const cDice = cRating > 0 ? cRating + (actor._activeSkillBonus?.(cSkill) ?? 0) + (actor._recorderDice?.(cSkill) ?? 0) : 0;
      if (cDice > 0) {
        const cResult = await actor.rollSuccessTest(cDice, drainTN, {
          label: RL("CenteringDrain", { skill: cSkill.name, tn: drainTN }), isResistance: true
        });
        const bonus = centeringDrainBonus(cResult?.successes ?? 0, drainSuccesses);
        if (bonus > 0) {
          drainSuccesses += bonus;
          await ChatMessage.create({
            speaker: ChatMessage.getSpeaker({ actor }),
            content: `<div class="sr2e-drain-result"><em>Centering (${foundry.utils.escapeHTML(cSkill.name)}) adds +${bonus} to drain resistance. (Grimoire p.43)</em></div>`
          });
        }
      }
    }

    // ── Apply Drain Damage ────────────────────────────────────────────────────
    // Each 2 successes in the drain resist test reduces the damage level by 1.
    const stages      = ["L", "M", "S", "D"];
    const startIdx    = stages.indexOf(startLevel);
    const reductions  = Math.floor(drainSuccesses / 2);
    const finalIdx    = startIdx - reductions;

    if (finalIdx >= 0) {
      const finalLevel = stages[finalIdx];
      // Boxes per drain level (SR2E p.113): L=1, M=3, S=6, D=10
      const drainBoxes = [1, 3, 6, 10][finalIdx];
      await actor.applyDamage(drainType, drainBoxes, { source: "drain" });
      await ChatMessage.create({
        speaker: ChatMessage.getSpeaker({ actor }),
        content: `<div class="sr2e-drain-result">
          <strong>Drain:</strong> ${finalLevel} ${drainType}
          <em>(${drainBoxes} box${drainBoxes !== 1 ? "es" : ""} applied)</em>
        </div>`
      });
    } else {
      await ChatMessage.create({
        speaker: ChatMessage.getSpeaker({ actor }),
        content: `<div class="sr2e-drain-result">
          <strong>Drain fully resisted — no damage taken.</strong>
        </div>`
      });
    }

    // ── Curative spells: offer to apply the healing (SR2E p.155) ──────────────
    // Boxes healed = successes, but the magician may divert some into reducing the
    // maintenance time, so the patient's own client resolves the split via a
    // button rather than this path silently applying boxes.
    if (this.system.healsDamage && (spellResult?.successes ?? 0) > 0) {
      const subject = firstTarget()?.actor ?? actor;
      const healState = {
        spellName: this.name, casterName: actor.name,
        // Treat (8 − Essence) must land within an hour of the injury; Heal (10) any time (p.155).
        healKind: this.system.healingTnBase === 8 ? "treat" : "heal",
        subjectUuid: subject.uuid, subjectName: subject.name,
        successes: spellResult.successes,
        hurt: (subject.system?.conditionMonitor?.physical?.value ?? 0) > 0,
        testMessageId: spellResult.testMessageId, resolved: false
      };
      await ChatMessage.create({
        speaker: ChatMessage.getSpeaker({ actor }),
        content: renderHealingCard(healState),
        flags: { sr2e: { healing: healState } }
      });
    }

    // ── Combat spells: post a Resist Spell card (SR2E p.130–131) ──────────────
    // The target resists with Willpower (mana spell) or Body (physical spell)
    // — armor does not help — plus any Spell Defense dice protecting them.
    // Net (caster − resister) successes stage the spell's damage up one level
    // per 2 net. Resolved by the defender via the card's Resist Spell button.
    if (spellCategory === "manipulation" && !manipDmg && (this.system.damageCode ?? "").trim()) {
      // A damage code we cannot read must not fail silently — area or not.
      await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor }), content: `<div class="sr2e-damage-result">
        <strong>${foundry.utils.escapeHTML(this.name)}</strong>: damage code
        "${foundry.utils.escapeHTML(this.system.damageCode)}" is not a Force code like (F)M — the GM resolves the damage.</div>` });
    }
    if (isArea) {
      await this._postAreaResults(area, spellResult, { force, targetNumber, resistAttr, isAreaCombat, manipDmg, combatPlan, combatMode,
        // Poltergeist places its own area, only once it is sustained.
        template: effectKind !== "poltergeist" });
    } else if (manipDmg) {
      await this._postManipDamage(manipDmg, spellResult, manipTarget);
    } else if (combatMode) {
      // One card per target, also at 0 successes (Karma can revive a miscast) — P1.4.
      // A single target's card shows the TN actually rolled (its own + the caster's modifiers).
      await postCombatSpellCards(this, { spellResult, force,
        targets: (combatPlan ?? []).map(r => r.eligible ? { ...r, tn: spellResult?.targetNumber ?? r.tn } : r),
        untargetedTN: targetNumber, ramRating: options.ramRating ?? 0 });
    }

    // ── Sustained spells (SR2E p.130) ─────────────────────────────────────────
    // A successful sustained-duration cast begins sustaining automatically
    // (after drain, so the new spell doesn't penalize its own Drain Test).
    // +2 TN on all other tests until dropped or held by a spell lock.
    if (this.system.duration === "sustained" && (spellResult?.successes ?? 0) > 0) {
      await this.setSustaining(true, actualForce, force);
      await ChatMessage.create({
        speaker: ChatMessage.getSpeaker({ actor }),
        content: `<div class="sr2e-item-card">
          <strong>${foundry.utils.escapeHTML(this.name)}</strong> is now being sustained
          at Force ${force} <em>(+2 TN on all other tests until dropped — SR2E p.130)</em>.
        </div>`
      });
    }

    // ── Lasting effects (SR2E p.157–158) ──────────────────────────────────────
    const liveSuccesses = this._liveSuccesses(spellResult);
    if (effectKind === "ignite" && liveSuccesses > 0) {
      await igniteFromCast({ caster: actor, force: Number(force), successes: liveSuccesses, target: igniteTarget });
    } else if (effectKind === "poltergeist" && this.system.sustaining && area?.center) {
      await startPoltergeist(this, { area, force });
    } else if (effectKind === "iceSheet" && liveSuccesses > 0) {
      const center = options.iceCenter ?? await promptForCanvasPoint("the Ice Sheet", { side: iceSheetSide(magicRating, liveSuccesses) });
      if (center && canvas?.scene) {
        await placeIceSheet(this, { side: iceSheetSide(magicRating, liveSuccesses), center, scene: canvas.scene });
      }
    }

    return spellResult;
  }

  /**
   * Multiple targets (SR2E p.129): the Force dice are split between them — one Spell Success
   * Test per target with its share and its own TN, and one Drain test per target at the
   * original, undivided Force. The whole ledger is checked before anything is spent.
   * Foci and elemental aid stay with single-target casts (docs/archive/plans/PLAN-combat-spells.md P2).
   * @private
   */
  async _rollSplitCast(options) {
    const actor = this.parent;
    const { effective: force } = spellForces({ learnedForce: this.system.force,
      actualForce: options.force ?? this.system.force, restriction: this.system.restriction ?? "" });
    const usesFoci = Object.values(options.focusDice ?? {}).some(f => (f?.cast || f?.drain));
    if (usesFoci || (options.elementalAid?.cast || options.elementalAid?.drain)) {
      ui.notifications.warn(`${this.name}: foci and elemental aid can't be split between targets — cast at one target to use them. Nothing was spent.`);
      return null;
    }
    const v = validateSplit({ shares: options.split, force, magic: actor.system.magic?.value ?? 0,
      poolAvail: actor.system.dicePools?.magic?.value ?? 0, karmaAvail: actor.system.karma?.pool ?? 0 });
    if (!v.ok) {
      ui.notifications.warn(`${this.name}: ${v.why}. Nothing was spent.`);
      return null;
    }
    let first = null;
    for (const [i, sh] of options.split.entries()) {
      const r = await this._rollSpellcast({ ...options, split: null, forceDice: sh.force,
        poolDice: sh.pool ? { magic: sh.pool } : {}, drainPoolDice: sh.drainPool ? { magic: sh.drainPool } : {},
        karmaDice: sh.karma ?? 0, focusDice: {}, elementalAid: null, fetishPaid: i > 0,
        miscDice: i === 0 ? options.miscDice : 0,
        combatTargets: { ...options.combatTargets, targets: (options.combatTargets?.targets ?? []).filter(t => t.tokenUuid === sh.tokenUuid) } });
      if (i === 0) first = r;
      if (r === null && i === 0) return null;
    }
    return first;
  }

  /**
   * The casting test's success total as it stands NOW. Karma may have been
   * spent on it while drain was still resolving, before these cards existed
   * for _syncDependentCards to find.
   * @private
   */
  _liveSuccesses(spellResult) {
    const st = game.messages?.get(spellResult?.testMessageId)?.flags?.sr2e?.test;
    return st ? testTotalSuccesses(st) : (spellResult?.successes ?? 0);
  }

  /**
   * Bring freshly posted damage cards up to the casting test's CURRENT total —
   * a Karma spend may have landed while they were being created, before
   * _syncDependentCards could find them. Each write re-reads the card and the
   * total first and skips a resolved card (flag or outcome marker), and passes
   * repeat (at most 3) until nothing changes. That is bounded reconciliation,
   * not atomic serialization: it converges on the newest total in practice,
   * but a Karma spend racing the very last write could still lose.
   * @private
   */
  async _reconcileManipCards(msgs, spellResult) {
    for (let pass = 0; pass < 3; pass++) {
      let changed = false;
      for (const m of msgs) {
        const live = m && game.messages.get(m.id);
        if (!live || isManipCardResolved(live)) continue;
        const st = live.flags?.sr2e?.manipDamage;
        const now = this._liveSuccesses(spellResult);
        if (!st || st.successes === now) continue;
        const next = { ...st, successes: now };
        await live.update({ content: renderManipDamageCard(next), "flags.sr2e.manipDamage": next });
        changed = true;
      }
      if (!changed) return;
    }
  }

  /**
   * Single-target damaging manipulation (Flamethrower, Spark): one public damage
   * card for the target captured at cast time, like a weapon's. Vehicles use
   * their own damage rules (p.108), which ignore ½ Impact and the complete
   * miss, so the GM resolves them.
   * @private
   */
  async _postManipDamage(manipDmg, spellResult, target) {
    const actor = this.parent;
    const speaker = ChatMessage.getSpeaker({ actor });
    if (target && !["character", "npc", "spirit"].includes(target.type)) {
      return ChatMessage.create({ speaker, content: `<div class="sr2e-damage-result">
        <strong>${foundry.utils.escapeHTML(this.name)}</strong> at ${foundry.utils.escapeHTML(target.name)}:
        ${manipDmg.power}${manipDmg.level}, ${this._liveSuccesses(spellResult)} successes to stage on the net —
        the GM resolves it against a ${target.type} (p.108).</div>` });
    }
    const state = {
      testMessageId: spellResult?.testMessageId, casterName: actor.name, spellName: this.name,
      targetUuid: target?.uuid ?? "", targetName: target?.name ?? "",
      basePower: manipDmg.power, baseLevel: manipDmg.level,
      successes: this._liveSuccesses(spellResult), resolved: false, area: false, staging: "net"
    };
    const msg = await ChatMessage.create({
      speaker, content: renderManipDamageCard(state), flags: { sr2e: { manipDamage: state } }
    });
    await this._reconcileManipCards([msg], spellResult);
    return msg;
  }

  /**
   * Centre, geometry and caught tokens for an area-effect cast (SR2E p.130).
   *
   * `req` is what the cast dialog forwards — {x, y, sceneId, radiusDelta}.
   * Everything is RECOMPUTED here from live Magic and Force, never trusted from
   * the dialog: item.roll() is reachable from macros, and dialog state goes
   * stale. With no `req` (a macro), the targeted token is the centre; with no
   * target either, the cast goes ahead with no centre and the GM places it.
   *
   * Caught: every token whose centre is within the radius (straight-line, the
   * same geometry as the circular template), friend, foe and neutral alike —
   * the caster too. Hidden tokens are never caught (the GM resolves them by
   * hand, and naming them would leak them); a player caster must also be able
   * to see the token. Full line of sight stays a GM call.
   *
   * @returns {{abort:string}|{radius, withheld, valid, center, caught}}
   * @private
   */
  _resolveAreaCast(req, force, magic) {
    let center = null;
    let radiusDelta = 0;
    if (req) {
      const x = Number(req.x), y = Number(req.y);
      if (!Number.isFinite(x) || !Number.isFinite(y)) return { abort: "the area's centre is not a point on the map." };
      if (!canvas?.ready || req.sceneId !== canvas.scene?.id) return { abort: "the scene changed before the spell was cast." };
      center = { x, y };
      radiusDelta = Number(req.radiusDelta ?? 0);
    } else {
      const t = firstTarget();
      if (t && canvas?.ready && t.document?.parent?.id === canvas.scene?.id) center = { ...t.center };
    }
    const geo = areaSpellGeometry({ magic, force: Number(force), radiusDelta });
    if (!geo.valid) {
      return { abort: geo.withheld > force
        ? `reshaping the area withholds ${geo.withheld} dice, more than the spell's Force ${force} (p.130).`
        : "that is not a valid area radius." };
    }
    if (!center) return { ...geo, center: null, caught: [] };

    // Snapshot everything the results need NOW: the cast awaits several rolls
    // and updates before posting, and the viewed scene or a target's stats can
    // change in between. The cast is already paid for by then, so it finishes
    // against what was true when it was aimed.
    const attr = this.system.type === "mana" ? "willpower" : "body";
    const metresPerPixel = canvas.dimensions.distance / canvas.dimensions.size;
    const caught = [];
    for (const t of canvas.tokens.placeables) {
      if (!t.actor || t.document.hidden) continue;
      if (!game.user.isGM && !t.visible) continue;
      // Combat spells keep everyone: planCombatTargets says who can't be affected, and why.
      const eligible = this.system.category === "combat" ? "card" : areaTargetEligible(t.actor.type, this.system.type);
      if (!eligible) continue;
      const d = Math.hypot(t.center.x - center.x, t.center.y - center.y) * metresPerPixel;
      if (d > geo.radius + 1e-6) continue;
      caught.push({ token: t, actor: t.actor, uuid: t.actor.uuid, name: t.name, eligible,
                    baseTN: (t.actor.system?.[attr]?.value ?? 4) + cymMagicTN(t.actor) });
    }
    return { ...geo, center, sceneId: canvas.scene.id, caught };
  }

  /**
   * Post what an area cast did (SR2E p.130).
   *
   * Public: one line — the spell, its radius — and the template. Everything
   * that names a target is WHISPERED: the summary to the caster and the GMs,
   * each Resist Spell card to them plus that target's owners (who must be able
   * to click it). Combat: one roll, each target scored against its own
   * Willpower/Body plus the caster-side modifiers the roll carried; a card only
   * for targets with successes. These cards are frozen (`areaCard`) — Karma
   * reroll/buy is refused on the roll, so nothing re-syncs them.
   * Non-combat: the candidates in the area only, never counts — that test has
   * ONE TN and keeps its Karma buttons, so counts here could go stale.
   * @private
   */
  async _postAreaResults(area, spellResult, { force, targetNumber, resistAttr, isAreaCombat, manipDmg = null, template = true,
                                             combatPlan = null, combatMode = null }) {
    const actor = this.parent;
    const esc = foundry.utils.escapeHTML;
    const speaker = ChatMessage.getSpeaker({ actor });
    const gmIds = game.users.filter(u => u.isGM).map(u => u.id);
    const casterIds = [...new Set([game.user.id, ...gmIds])];
    const title = `<strong>✨ ${esc(this.name)}</strong>`;

    if (!area?.center) {
      return ChatMessage.create({ speaker, content: `<div class="sr2e-damage-result">${title} — area spell
        (${area?.radius ?? "?"} m radius) cast with no centre: the GM places it (p.130).</div>` });
    }

    let templateNote = "";
    const scene = game.scenes.get(area.sceneId);
    if (!template) {
      templateNote = "";
    } else if (!scene) {
      templateNote = " (the scene is gone — no template)";
    } else if (canCreateArea()) {
      try {
        await createArea(scene, {
          t: "circle", x: area.center.x, y: area.center.y, distance: area.radius,
          fillColor: "#9b6dff", borderColor: "#6a2dd0", flags: { sr2e: { areaSpell: this.name } }
        });
      } catch (e) { templateNote = " (the template could not be placed)"; }
    } else {
      templateNote = " (no template — you lack permission to create one)";
    }
    // Public summary. For a combat spell it carries the Spell Defense button:
    // allies protect whom they choose (their T targets) without this card
    // naming who was caught — that stays in the whispered cards (p.132).
    const defenseBtn = isAreaCombat && spellResult?.testMessageId ? `
      <div class="sr2e-karma-actions"><button type="button" class="sr2e-resist-btn sr2e-grant-defense-btn"
        data-cast-test-id="${spellResult.testMessageId}"
        title="Spend your magician's Spell Defense dice on the characters you target (T) (SR2E p.132)">🛡 Spell Defense</button></div>` : "";
    await ChatMessage.create({ speaker, content: `<div class="sr2e-damage-result">${title} — area spell,
      ${area.radius} m radius (Force ${force}).${templateNote}${defenseBtn}</div>` });

    const rows = [];
    if (isAreaCombat && combatMode === "manual") {
      // A special spell (P1.4): the GM resolves it for everyone caught.
      const docs = area.caught.map(c => c.token?.document).filter(Boolean);
      for (const c of area.caught) rows.push(`<li>${esc(c.name)}</li>`);
      await postCombatSpellCards(this, { spellResult, force, untargetedTN: targetNumber,
        targets: docs.map(d => ({ name: d.name, eligible: true })) });
    } else if (isAreaCombat) {
      // Caster-side TN modifiers (wounds, sustaining, movement…) apply against everyone.
      const castDelta = (spellResult?.targetNumber ?? targetNumber) - targetNumber;
      const dice = spellResult?.dice ?? [];
      const { baseLevel, dmgType } = combatSpellDamage(this);
      // One card per ACTOR (planCombatTargets dedupes), each with its own TN (p.130).
      for (const t of combatPlan ?? []) {
        if (!t.eligible) {
          rows.push(`<li>${esc(t.name)} — not affected: ${esc(t.why)}</li>`);
          continue;
        }
        const tn = t.tn + castDelta;
        const successes = successesAtTN(dice, tn);
        rows.push(`<li>${esc(t.name)} — TN ${tn}${t.situation ? ` (${esc(t.situation)})` : ""} — ${successes
          ? `${successes} success${successes === 1 ? "" : "es"}` : "0, unaffected"}</li>`);
        if (!successes) continue;
        const state = {
          casterUuid: actor.uuid, casterName: actor.name, spellName: this.name,
          targetUuid: t.uuid, targetKey: t.key, targetName: t.name, targetTN: tn, kind: t.kind, situation: t.situation ?? "",
          force, successes, testMessageId: spellResult?.testMessageId, resistAttr: t.resistAttr, baseLevel, dmgType,
          resolved: false, areaCard: true
        };
        const owners = game.users.filter(u => t.actor.testUserPermission(u, "OWNER")).map(u => u.id);
        await ChatMessage.create({
          speaker, content: renderSpellResistCard(state), flags: { sr2e: { spell: state } },
          whisper: [...new Set([...casterIds, ...owners])]
        });
      }
    } else if (manipDmg) {
      // Flame Bomb: one TN, one staged code for everyone caught (p.130/p.158).
      // The total is read per card, then the batch is reconciled: Karma spent
      // on the casting test while these were being posted must reach them all.
      const posted = [];
      for (const { actor: target, uuid, name } of area.caught) {
        // Vehicles get a card too: they resist without the vehicle reductions (p.109; vehicle-play).
        rows.push(`<li>${esc(name)}</li>`);
        const state = {
          testMessageId: spellResult?.testMessageId, casterName: actor.name, spellName: this.name,
          targetUuid: uuid, targetName: name, basePower: manipDmg.power, baseLevel: manipDmg.level,
          successes: this._liveSuccesses(spellResult), resolved: false, area: true, staging: "net"
        };
        const driver = target.type === "vehicle" ? controllerOf(target) : null;   // its driver may resist for it
        const owners = game.users.filter(u => target.testUserPermission(u, "OWNER") || (driver && driver.testUserPermission(u, "OWNER"))).map(u => u.id);
        posted.push(await ChatMessage.create({
          speaker, content: renderManipDamageCard(state), flags: { sr2e: { manipDamage: state } },
          whisper: [...new Set([...casterIds, ...owners])]
        }));
      }
      await this._reconcileManipCards(posted, spellResult);
    } else {
      for (const { name } of area.caught) rows.push(`<li>${esc(name)}</li>`);
    }

    const intro = isAreaCombat
      ? `One roll, scored against each target's own ${resistAttr === "willpower" ? "Willpower" : "Body"} (p.130):`
      : manipDmg ? "Caught in the blast (each has a damage card):"
      : "In the area (successes: see the casting test card):";
    await ChatMessage.create({
      speaker, whisper: casterIds,
      content: `<div class="sr2e-damage-result">${title} — ${area.caught.length
        ? `${intro}<ul>${rows.join("")}</ul>` : "no one was caught in the area."}</div>`
    });
  }

  /**
   * Roll a skill test. Delegates to the actor so untrained defaulting
   * (Skill Web, SR2E p.69) is handled in one place.
   * @private
   */
  async _rollSkillTest(options = {}) {
    const actor = this.parent;
    if (!actor) return;
    return actor.rollSkillTest(this.id, options.targetNumber || 4, options);
  }

  /**
   * Roll a program action in the Matrix.
   * @private
   */
  async _rollProgramAction(options = {}) {
    const actor = this.parent;
    if (!actor) return;
    // Under VR2.0 a program row's roll is a use like any other (plan 5b §0): only an active copy, admitted first
    // (one-shot spent, DINAB phase claimed) — code review R2 #1.
    if (actor.type === "character" && (await import("../vr2-mode.mjs")).isVR2()) {
      const V = await import("../vr2.mjs");
      if (!V.activePrograms(actor).includes(this)) return ui.notifications.warn(`${this.name} isn't usable now: load (or decompress) it, write it, or Swap Memory a fresh copy.`);
      const refused = await V.spendUse(actor, this);
      if (refused) return ui.notifications.warn(refused);
    }

    const rating = this.system.rating;
    const targetNumber = options.targetNumber || 4;

    return actor.rollSuccessTest(rating, targetNumber, {
      label: RL("NameRating", { name: this.name, rating }),
      poolDice: options.poolDice,
      karmaDice: options.karmaDice, miscDice: options.miscDice, miscLabel: options.miscLabel
    });
  }

  /**
   * Display an item info card in chat.
   * @private
   */
  async _displayItemCard() {
    const content = `
      <div class="sr2e-item-card">
        <h3>${foundry.utils.escapeHTML(this.name)}</h3>
        <p><strong>Type:</strong> ${this.type}</p>
        ${this.system.notes ? `<p>${foundry.utils.escapeHTML(this.system.notes)}</p>` : ""}
      </div>
    `;

    return ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor: this.parent }),
      content
    });
  }
}

/**
 * The Rigger 2 gunnery context of a ranged attack (docs/archive/plans/PLAN-vehicles-phase2.md 4b.1–4b.3), or null under core rules
 * or the "core" mode. Validated here, not trusted from the dialog: a sensor-enhanced attack needs the firing vehicle's
 * VALID lock on the target (4a.2; R4-2), and every number is read from live documents.
 */
async function r2GunneryContext(weapon, actor, options, engage) {
  if (!isRigger2() || !["manual", "sensor", "missile", "indirect"].includes(options.gunneryMode)) return null;
  if (options.gunneryMode === "missile") return missileContext(options.launch);
  if (options.gunneryMode === "indirect") return indirectContext(options, weapon);
  const vehicle = weapon.parent?.type === "vehicle" ? weapon.parent
    : options.firingVehicleUuid ? fromUuidSync(options.firingVehicleUuid) : null;
  const vehicleDamage0 = vehicle?.system?.damageTnMod ?? 0;
  const mount = ["fixed", "turret", "pintle", "ring"].includes(options.mount) ? options.mount : "";
  // Subsystem damage (R2 p.86, optional): a damaged turret's weapons and a damaged target-acquisition system's smart
  // weapons take its damage modifier; Deadly → the turret is frozen / no smart weapons.
  const SS = r2Option("r2Subsystems") && vehicle ? await import("../rules/vehicle-subsystem-rules.mjs") : null;
  const turretLvl = SS && mount === "turret" ? SS.liveLevelOf(vehicle, "turret") : null;
  if (turretLvl === "D") return { refused: "the turret is destroyed and frozen (Rigger 2 p.86)" };
  const taLvl = SS && ["sensor", "missile"].includes(options.gunneryMode) ? SS.liveLevelOf(vehicle, "targetAcquisition") : null;
  if (taLvl === "D") return { refused: "the target-acquisition system is destroyed: no smart weapons (Rigger 2 p.86)" };
  const subsysMod = (SS?.SUBSYS_DAMAGE_MOD[turretLvl] ?? 0) + (SS?.SUBSYS_DAMAGE_MOD[taLvl] ?? 0);
  const vehicleDamage = vehicleDamage0 + subsysMod;
  // Remember the mount on the weapon for the next dialog (a convenience; the roll uses the dialog's value).
  if (options.mount != null && weapon.isOwner && (weapon.getFlag("sr2e", "mountKind") ?? "") !== mount) weapon.setFlag("sr2e", "mountKind", mount).catch(() => {});
  if (options.gunneryMode === "manual") {
    const parts = manualExtras({ ...(options.r2 ?? {}), vehicleDamage,
      attackerSpeed: options.r2?.attackerSpeed ?? vehicle?.system?.effectiveSpeed, unmounted: !!options.r2?.unmounted && weapon.parent?.type !== "vehicle" });
    return { mode: "manual", mount, extra: parts.reduce((t, p) => t + p.value, 0), extraParts: parts };
  }
  if (!vehicle) return { refused: "sensor-enhanced gunnery needs a firing vehicle with sensors (R2 p.58)" };
  const target = engage?.token?.uuid ? fromUuidSync(engage.token.uuid)?.actor : null;
  if (!target) return { refused: "target the locked-on token first (R2 p.58)" };
  const S = await import("../vehicle-sensors.mjs");
  if (!S.lockOn(vehicle, target)) return { refused: `${vehicle.name} has no sensor lock on ${target.name}: make a Sensor Test first (R2 p.58)` };
  const gmSig = game.user.isGM && Number.isFinite(options.r2?.signature) ? options.r2.signature : null;
  const signature = S.baseSignature(target, gmSig);
  if (signature == null) return { refused: `the GM must set ${target.name}'s Signature (R2 p.61)` };
  const ew = S.ewTermOf(vehicle, target);
  const sensor = S.sensorOf(vehicle)?.rating ?? 0;
  return { mode: "sensor", mount, vehicleDamage, signature, ewTerm: ew.total,
    urban: !!options.r2?.urban, los: options.r2?.los === "direct" ? "direct" : "interrupted", sensorDice: Math.floor(sensor / 2) };
}

/**
 * The Phase 0 Missile Attack Test's context (R2 p.59; 4b.4) from the LAUNCH record, never the launcher: Gunnery +
 * Intelligence (+ ⌊Sensor ÷ 2⌋ in continuous lock); TN = the target's Signature + the recorded ECM exposures (the
 * largest, p.32) + the Sensor-Enhanced Targeting rows chosen at launch.
 */
async function missileContext(l) {
  if (!l?.payload) return { refused: "no launch record" };
  const S = await import("../vehicle-sensors.mjs");
  const source = fromUuidSync(l.sourceVehicleUuid), target = fromUuidSync(l.targetUuid);
  if (!target) return { refused: "the missile's target is gone" };
  const signature = S.baseSignature(target, Number.isFinite(l.r2?.signature) ? l.r2.signature : null);
  if (signature == null) return { refused: `the GM must set ${target.name}'s Signature (R2 p.61)` };
  const intelligence = l.payload.guided?.intelligence ?? 0;
  const sensorHalf = l.mode === "continuous" ? Math.floor((S.sensorOf(source)?.rating ?? 0) / 2) : 0;
  const spotter = l.mode === "indirect" ? (l.spotterSuccesses ?? 0) : 0;   // p.60: + the spotter's successes
  const exp = l.exposures ?? [];
  const ewTerm = exp.reduce((m, e) => Math.max(m, e.effect ?? 0), 0);
  const SS = r2Option("r2Subsystems") && source ? await import("../rules/vehicle-subsystem-rules.mjs") : null;
  const ta = SS?.liveLevelOf(source, "targetAcquisition");   // a damaged target-acquisition system (R2 p.86)
  return { mode: "missile", mount: "", vehicleDamage: (source?.system?.damageTnMod ?? 0) + (SS?.SUBSYS_DAMAGE_MOD[ta] ?? 0), signature, ewTerm,
    urban: !!l.r2?.urban, los: l.r2?.los === "direct" ? "direct" : "interrupted", sensorDice: intelligence + sensorHalf + spotter,
    diceNote: `Intelligence ${intelligence}${sensorHalf ? `, ½ Sensor ${sensorHalf}` : ""}${spotter ? `, spotter ${spotter}` : ""}`,
    exposureNote: exp.length ? `ECM crossed: ${exp.map(e => `${e.jammer} +${e.effect ?? 0}${e.needsGm ? " (no missile Sensor: the GM's call)" : ""}`).join("; ")}` : "" };
}

/** A continuous-lock missile commits its gunner to the target until Phase 0 (R2 p.59): other targets are refused. */
async function continuousCommitment(weapon, actor, options, engage) {
  if (game.user.isGM) return null;   // GM override
  const { guidanceCommitment } = await import("../vehicle-missiles.mjs");
  const { allVehicles } = await import("../vehicle-sensors.mjs");
  const c = allVehicles().map(v => guidanceCommitment(actor, v)).find(Boolean);
  const target = engage?.token?.uuid ? fromUuidSync(engage.token.uuid)?.actor : null;
  const aimedAt = options.gunneryMode === "launch" && options.launchMode === "indirect" ? null : target?.uuid;
  if (!c || aimedAt === c.targetUuid) return null;   // only attacks at OTHER targets are refused (p.59)
  return `${actor.name} is guiding a missile in continuous lock until it strikes (Rigger 2 p.59): no other targets this Turn`;
}

/** Launch a guided missile (R2 p.59; 4b.4): a lock now, an active combat; the GM admits, spends and records it. */
async function launchMissile(weapon, actor, options, engage) {
  const warn = (m) => ui.notifications.warn(`${weapon.name}: ${m}`);
  const vehicle = weapon.parent?.type === "vehicle" ? weapon.parent : options.firingVehicleUuid ? fromUuidSync(options.firingVehicleUuid) : null;
  if (weapon.system.ammo?.guided?.kind !== "missile") return warn("it isn't loaded with a guided missile");
  if (options.launchMode === "indirect") return launchIndirect(weapon, actor, options, vehicle);
  if (!vehicle) return warn("a missile launch needs the firing vehicle's sensors (Rigger 2 p.59)");
  const combat = launchCombat(actor, vehicle);
  if (!combat?.started || !(combat.round >= 1)) return warn("missiles strike at the end of the Combat Turn: start the combat first (Rigger 2 p.59)");
  const tokenUuid = engage?.token?.uuid ?? null, target = tokenUuid ? fromUuidSync(tokenUuid)?.actor : null;
  if (!target) return warn("target the token to launch at");
  const S = await import("../vehicle-sensors.mjs");
  if (!S.lockOn(vehicle, target)) return warn(`${vehicle.name} has no sensor lock on ${target.name}: make a Sensor Test first (Rigger 2 p.59)`);
  const { lockSnapshot } = await import("../vehicle-missiles.mjs");
  try {
    await gmCall("missileLaunch", { combatId: combat.id, round: combat.round, launchId: foundry.utils.randomID(16), weaponUuid: weapon.uuid,
      holderUuid: vehicle.uuid, gunnerUuid: actor.uuid, sourceVehicleUuid: vehicle.uuid, targetUuid: target.uuid, targetTokenUuid: tokenUuid,
      mode: options.launchMode === "fireAndForget" ? "fireAndForget" : "continuous", lock: lockSnapshot(vehicle, target),
      r2: { los: options.r2?.los ?? "interrupted", urban: !!options.r2?.urban,
        ...(game.user.isGM && Number.isFinite(options.r2?.signature) ? { signature: options.r2.signature } : {}) } });
  } catch (err) { return warn(err.message); }
}

/** The launch combat for this shooter: the started combat holding it, else the viewed one. */
const launchCombat = (actor, vehicle) => game.combats.find(c => c.started && c.combatants.some(x => [actor.uuid, vehicle?.uuid].includes(x.actor?.uuid))) ?? game.combat;

/** An indirect missile launch (p.60): the weapon fires on a spotter's lock — no line of sight or lock of its own. */
async function launchIndirect(weapon, actor, options, vehicle) {
  const warn = (m) => ui.notifications.warn(`${weapon.name}: ${m}`);
  const ref = options.guidanceRef, spotter = ref?.spotterUuid ? fromUuidSync(ref.spotterUuid) : null;
  const { guidanceOf, indirectEquipment } = await import("../vehicle-indirect.mjs");
  const g = guidanceOf(spotter)[ref?.id];
  if (!g || !["acquired", "committed"].includes(g.state)) return warn("pick a spotter's target lock (the Indirect Fire Test, Rigger 2 p.60)");
  if (g.route === "fddm") {
    const eq = indirectEquipment({ spotter, weaponActor: weapon.parent, deckOwner: actor.type === "character" ? actor : null });
    if (!eq.ok && !game.user.isGM) return warn(`indirect fire needs a BattleTac FDDM on ${eq.missing.join(", ")} (Rigger 2 p.60)`);
  }
  const combat = launchCombat(actor, vehicle);
  if (!combat?.started || !(combat.round >= 1)) return warn("missiles strike at the end of the Combat Turn: start the combat first (Rigger 2 p.59)");
  const holder = vehicle ?? weapon.parent ?? actor;
  try {
    await gmCall("missileLaunch", { combatId: combat.id, round: combat.round, launchId: foundry.utils.randomID(16), weaponUuid: weapon.uuid,
      holderUuid: holder.uuid, gunnerUuid: actor.uuid, sourceVehicleUuid: vehicle?.uuid ?? holder.uuid, targetUuid: g.targetUuid,
      targetTokenUuid: g.targetTokenUuid ?? "", mode: "indirect", guidance: { spotterUuid: spotter.uuid, id: g.id },
      r2: { los: options.r2?.los ?? "interrupted", urban: !!options.r2?.urban } });
  } catch (err) { return warn(err.message); }
}

/**
 * Non-missile indirect fire (p.60, the plan's stated reading): the firer's Gunnery Test resolved WHEN FIRED with the
 * Sensor-Enhanced Targeting modifiers + the spotter's successes, no Combat Pool; the missile-only terms are 0. The
 * spotting then ends (no commitment).
 */
async function indirectContext(options, weapon) {
  options.weaponUuid = weapon?.uuid;
  const ref = options.guidanceRef, spotter = ref?.spotterUuid ? fromUuidSync(ref.spotterUuid) : null;
  const I = await import("../vehicle-indirect.mjs");
  const g = I.guidanceOf(spotter)[ref?.id];
  if (!g || !(await I.guidanceValid(g))) return { refused: "the spotter has no valid lock on the target (Rigger 2 p.60)" };
  // The attack must be at the spotter's target (r1 #7): the captured token is that target's.
  const aimed = options._engage?.token?.uuid ? fromUuidSync(options._engage.token.uuid)?.actor : null;
  if (aimed?.uuid !== g.targetUuid) return { refused: `target ${fromUuidSync(g.targetUuid)?.name ?? "the spotter's target"} — the spotter's lock is on it` };
  const S = await import("../vehicle-sensors.mjs");
  const target = fromUuidSync(g.targetUuid);
  const signature = S.baseSignature(target, game.user.isGM && Number.isFinite(options.r2?.signature) ? options.r2.signature : null);
  if (signature == null) return { refused: `the GM must set ${target?.name}'s Signature (R2 p.61)` };
  options.poolDice = undefined;   // p.60: no Combat Pool
  let used;
  try { used = await gmCall("guidanceUse", { spotterUuid: spotter.uuid, guidanceId: g.id, targetUuid: g.targetUuid, weaponUuid: options.weaponUuid ?? "" }); }
  catch (err) { return { refused: err.message }; }
  return { mode: "missile", mount: "", vehicleDamage: 0, signature, ewTerm: 0, urban: !!options.r2?.urban,
    los: options.r2?.los === "direct" ? "direct" : "interrupted", sensorDice: used.successes, diceNote: `spotter ${used.successes}, indirect fire` };
}

/** An area-effect attack from the attack dialog (R2 p.60–61; r1 #9): spend the round, then the area-effect flow. */
async function areaFromDialog(weapon, actor, options) {
  const { ammoQueued, spendRounds } = await import("../vehicle-ammo.mjs");
  if (ammoQueued(weapon)) {
    try { await spendRounds(weapon, 1); } catch (err) { return ui.notifications.warn(`${weapon.name}: ${err.message}`); }
  }
  const des = (await import("../vehicle-indirect.mjs")).designatorOf(actor);
  return (await import("../vehicle-indirect.mjs")).areaEffectAttack({ gunnerUuid: actor.uuid, name: weapon.name, device: des?.kind ?? "sensor",
    distance: options.distance ?? null });
}

