import { isRigger2 } from "../vehicle-mode.mjs";
import { evaluateDegradation } from "../rules/vr2ic-rules.mjs";
import { SR2EDataModel } from "./base-data.mjs";
import { SPECIES_CHOICES } from "../rules/shapeshift-rules.mjs";
import { isVR2, utilityOptionsOn } from "../vr2-mode.mjs";
import { UTILITY_OPTION_KINDS, LIMIT_TARGETS, deriveProgram } from "../rules/vr2-options.mjs";
import { coreProblems, programCapacity, frameInitiative, coreWritten, activeLoad, frameActualSize } from "../rules/vr2-frames.mjs";
import { eventsOf } from "../claims.mjs";
import { designOf } from "../programming.mjs";
import { deckModeFields } from "./actor-data.mjs";
import { limbIdentity, resolveLimbType, sourceOf } from "../rules/limb-rules.mjs";
import { limbOptionPrice } from "../rules/limb-stats.mjs";
import { QUALITY_RULES, qualityRule } from "../rules/quality-rules.mjs";
import { wareRule, eyeReports, ceil2 } from "../rules/ware-rules.mjs";
import { skillsoftMemory, skillTiersFromAllocation, languageSkillRatings, effectiveBodyCost, derivedItemCost, ratedCost, wareEssence, strengthMinWeaponStats, focusRemaining, adeptPowerKey, adeptPowerCost, adeptCostNeedsActor } from "../rules/sr2e-rules.mjs";

/**
 * Parse a drain code string into { modifier, level, levelFromWound }.
 *
 * Exported as a standalone function so it can be used anywhere without
 * depending on the DataModel prototype chain (e.g. in actor-sheet.mjs
 * or item.mjs where `item.system.parsedDrainCode` might not resolve if
 * Foundry serialises the system data before the getter is called).
 *
 * Supported formats:
 *   Canonical (stored as-is from rulebook):
 *     "(F / 2)S"            → { modifier:  0, level: "S" }
 *     "((F / 2) + 3)D"      → { modifier: +3, level: "D" }
 *     "((F / 2) - 1)S"      → { modifier: -1, level: "S" }
 *     "((F / 2) – 1)L"      → { modifier: -1, level: "L" }  (en-dash)
 *   Legacy (old compact format, kept for backward compat):
 *     "+3(D)"               → { modifier: +3, level: "D" }
 *     "-1(S)"               → { modifier: -1, level: "S" }
 *   Target wound level (Treat / Heal, SR2E p.155):
 *     "(F / 2)W"            → { modifier: 0, level: "W", levelFromWound: true }
 *     "0(W)"                → { modifier: 0, level: "W", levelFromWound: true }
 *
 * @param {string} s  The raw drain code string.
 * @returns {{ modifier: number, level: string, levelFromWound: boolean }}
 */
/** Guided ordnance (R2 p.59; docs/archive/plans/PLAN-vehicles-phase2.md 4b.4): kind "" (none) | "missile" | "rocket". */
function guidedField() {
  const fields = foundry.data.fields;
  return new fields.SchemaField({
    kind: new fields.StringField({ initial: "", blank: true, choices: { "": "—", missile: "Missile", rocket: "Rocket" } }),
    intelligence: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
    sensor: new fields.NumberField({ integer: true, initial: 0, min: 0 })
  });
}

export function parseDrainCode(s) {
  s = s ?? "";
  // Canonical with modifier: ((F / 2) ± N)Level (handles en-dash / em-dash too)
  const withMod = s.match(/\(\(F\s*\/\s*2\)\s*([+\-\u2013\u2014])\s*(\d+)\)\s*([LMSD])/);
  if (withMod) {
    const sign = withMod[1] === "+" ? 1 : -1;
    return { modifier: sign * parseInt(withMod[2]), level: withMod[3], levelFromWound: false };
  }
  // Canonical without modifier: (F / 2)Level
  const noMod = s.match(/\(F\s*\/\s*2\)\s*([LMSDW])/);
  if (noMod) {
    return { modifier: 0, level: noMod[1], levelFromWound: noMod[1] === "W" };
  }
  // Legacy compact: +3(D), -1(S), +0(M) etc.
  const legacy = s.match(/([+-]?\d+)\(([LMSDW])\)/);
  if (legacy) {
    return {
      modifier: parseInt(legacy[1]),
      level: legacy[2],
      levelFromWound: legacy[2] === "W"
    };
  }
  return { modifier: 0, level: "M", levelFromWound: false };
}

/**
 * Data model for Skills.
 */
export class SkillData extends SR2EDataModel {
  static defineSchema() {
    const fields = foundry.data.fields;
    return {
      citation: SR2EDataModel.citationField(),
      category: new fields.StringField({ required: true, initial: "active", choices: {
        active: "SR2E.Skills.Active",
        build_repair: "SR2E.Skills.BuildRepair",
        knowledge: "SR2E.Skills.Knowledge",
        language: "SR2E.Skills.Language",
        special: "SR2E.Skills.Special"
      }}),
      linkedAttribute: new fields.StringField({ initial: "quickness" }),
      rating: new fields.NumberField({ required: true, integer: true, initial: 1, min: 0 }),
      concentration: new fields.SchemaField({
        name: new fields.StringField({ initial: "" }),
        rating: new fields.NumberField({ integer: true, initial: 0, min: 0 })
      }),
      specialization: new fields.SchemaField({
        name: new fields.StringField({ initial: "" }),
        rating: new fields.NumberField({ integer: true, initial: 0, min: 0 })
      }),
      // --- Concentration/Specialization lifecycle (SR2E p.70, p.191) ---------
      // p.70's arithmetic is CREATION ONLY. While a skill is PENDING the three
      // tiers derive from `allocated`; once FINALIZED they are independent
      // ratings bought with Karma at p.191's 2x / 1.5x / 1x, and nothing derives
      // them from one another again.
      //
      // `allocated` is NULLABLE with no numeric default on purpose: 0 must never
      // be readable as "missing". It is retained after finalization as
      // provenance — it explains how the tiers were reached and keeps the
      // chargen budget readable if finalization half-fails — but is read-only
      // from that point.
      allocated: new fields.NumberField({ required: false, nullable: true, integer: true, initial: null }),
      // Defaults TRUE so that anything created outside the chargen flow — an
      // NPC skill, a compendium template, an import — is authored data rather
      // than a half-finished chargen skill. The chargen creation path sets it
      // false explicitly.
      ratingsFinalized: new fields.BooleanField({ initial: true }),
      isMagical: new fields.BooleanField({ initial: false }),
      // Language skills only (SR2E p.74): the specific language is a
      // Specialization of a family, and the family is the general skill beneath
      // it. Free text — a lookup of the book's ~400 languages buys nothing until
      // something validates against it.
      languageFamily: new fields.StringField({ initial: "" }),
      // The languages SR2E p.46 gives for free at creation (no Skill Points): the native
      // language (Intelligence + 2) and, with a Street lifestyle, a local dialect (½ Int).
      freeLanguage: new fields.StringField({ required: true, blank: true, initial: "", choices: {
        "": "SR2E.FreeLanguage.None", native: "SR2E.FreeLanguage.Native", dialect: "SR2E.FreeLanguage.Dialect" } }),
      // The +2 is written as a character-generation rule, so it is flagged
      // rather than automatic. Default true: hand-entered languages (including
      // every one already on a live sheet) get it with no bookkeeping, and the
      // flag exists to turn it OFF for one bought later with Karma.
      chargenLanguage: new fields.BooleanField({ initial: true }),
      notes: new fields.StringField({ initial: "" })
    };
  }

  /** @override */
  prepareDerivedData() {
    // PENDING: the p.70 gymnastics run off the allocation, so nobody hand-
    // computes the reduction and the budget knows what was actually spent.
    //
    // FINALIZED: nothing is derived BETWEEN the three purchased ratings. They
    // are independent from here on, because p.191 buys a Concentration or
    // Specialization outright without reducing anything, and each advances at
    // its own Karma cost. Deriving them forever was the bug: it made a
    // Karma-bought sub-rating impossible to hold.
    if (!this.ratingsFinalized && Number.isInteger(this.allocated)) {
      const t = skillTiersFromAllocation(
        this.allocated, !!this.concentration.name, !!this.specialization.name);
      this.rating = Math.max(0, t.general);
      // p.70 grants the concentration governing a specialization even when the
      // player only named the narrow one.
      if (this.concentration.name || this.specialization.name) {
        this.concentration.rating = t.concentration;
      }
      if (this.specialization.name) this.specialization.rating = t.specialization;
    }
    this.applyLanguageRatings();
  }

  /**
   * Derive the spoken-language and family ratings (SR2E p.74).
   *
   * Separate from prepareDerivedData because a slotted LinguaSoft overwrites
   * `rating` on the ALREADY-PREPARED item (CharacterData#_applySkillsofts), so
   * these have to be recomputed at that point or they silently describe the
   * pre-chip rating. `rating` itself is never touched: the item sheet binds it
   * as a real form field with submitOnChange, so a derived value written there
   * gets persisted and compounds on every save.
   */
  applyLanguageRatings() {
    if (this.category !== "language") return;
    // `_chipped` is set by the actor when a LinguaSoft supplies the rating. A
    // chip is not a chargen purchase, so it gets no +2 — read as a transient,
    // never by writing the schema field, which the item sheet would persist.
    const chargen = this.chargenLanguage && !this._chipped;
    const r = languageSkillRatings(this.rating, chargen);
    this.languageRating = r.language;
    // No family, no family rating. p.74 puts City Speak, Sperethiel and the ork
    // tongues in NO formal group — "Different language families are not
    // considered to be related", and these belong to none — so there is nothing
    // to muddle through toward. Deriving a number anyway made the sheet render a
    // clickable blank tag that rolled dice for a family that does not exist.
    this.familyRating = this.languageFamily ? r.family : 0;
  }

  /**
   * Get the effective rating for a given use (general, concentration, or specialization).
   * @param {string} [use] - "general", "concentration", or "specialization"
   */
  getEffectiveRating(use = "general") {
    if (use === "specialization" && this.specialization.name) {
      return this.specialization.rating;
    }
    if (use === "concentration" && this.concentration.name) {
      return this.concentration.rating;
    }
    return this.rating;
  }
}

/**
 * Data model for Weapons.
 */
export class WeaponData extends SR2EDataModel {
  static defineSchema() {
    const fields = foundry.data.fields;
    return {
      citation: SR2EDataModel.citationField(),
      weaponType: new fields.StringField({ required: true, initial: "firearm", choices: {
        melee: "SR2E.Weapons.Melee", projectile: "SR2E.Weapons.Projectile",
        throwing: "SR2E.Weapons.Throwing", firearm: "SR2E.Weapons.Firearm",
        heavy: "SR2E.Weapons.Heavy", grenade: "SR2E.Weapons.Grenade"
      }}),
      skill: new fields.StringField({ initial: "firearms" }),
      damageCode: new fields.StringField({ initial: "6M" }),  // e.g., "6M", "8S", "10D"
      damageType: new fields.StringField({ initial: "physical", choices: {
        physical: "SR2E.Damage.Physical", stun: "SR2E.Damage.Stun"
      }}),
      concealability: new fields.NumberField({ integer: true, initial: 6, min: 0 }),
      reach: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
      // Which FORM can use it (shapeshifters, multi-form critters): "" = any form for an NPC (the printed form
      // only for an NPC shapeshifter), carried gear
      // (human form only) for a shapeshifter character; "animal" = a natural weapon; else an NPC form key.
      form: new fields.StringField({ initial: "", blank: true }),
      // What it's made of ("silver", "gold", "wood"…) — a shapeshifter's bane (Companion p.38).
      material: new fields.StringField({ initial: "", blank: true }),

      // Strength Minimum (SR2 p.96). Bows and crossbows list one: a wielder
      // below it takes +1 TN per point short, and it sets the weapon's range.
      // 0 = NA (the table's dash), which is most weapons.
      strengthMinimum: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
      // Bows only: the weapon is "purchased with a specified Strength Minimum",
      // which prices it (100¥ x Str Min) and sets its damage (Str Min + 2)M.
      // costPerStrengthMin 0 = flat-priced (every other weapon); > 0 turns on
      // the derivation below and makes Str Min a purchase-time choice.
      costPerStrengthMin: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
      strMinDamageBonus: new fields.NumberField({ integer: true, initial: 0 }),

      // Shotgun choke (SR2E p.95): 0 = not a shotgun; 2–10 enables firing shot
      // rounds, which spread into a cone (the higher the choke, the slower the
      // spread). Drives the "fire shot (spread)" option in the attack dialog.
      choke: new fields.NumberField({ integer: true, initial: 0, min: 0, max: 10 }),

      // Firearm-specific
      firingModes: new fields.SchemaField({
        ss: new fields.BooleanField({ initial: false }),
        sa: new fields.BooleanField({ initial: false }),
        bf: new fields.BooleanField({ initial: false }),
        fa: new fields.BooleanField({ initial: false })
      }),
      ammo: new fields.SchemaField({
        current: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
        max: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
        type: new fields.StringField({ initial: "regular" }),
        // The reserve ammo item (on the same actor) this weapon reloads from
        sourceId: new fields.StringField({ initial: "", blank: true }),
        // Snapshot of the rounds currently in the clip, captured at reload
        // time so the gun keeps shooting what was loaded even if the reserve
        // item is later edited, swapped or deleted.
        loadedSourceId: new fields.StringField({ initial: "", blank: true }),
        loadedName: new fields.StringField({ initial: "", blank: true }),
        damageMod: new fields.NumberField({ integer: true, initial: 0 }),
        armorMod: new fields.NumberField({ integer: true, initial: 0 }),
        armorCalc: new fields.StringField({ initial: "standard" }),
        damageType: new fields.StringField({ initial: "", blank: true }),
        material: new fields.StringField({ initial: "", blank: true }),
        // Guided ordnance in the clip (R2 p.59, Part 4b.4): a one-shot missile weapon authors it here; a launcher gets it
        // from the reserve at reload. Rockets have no Intelligence and fire through manual/sensor gunnery.
        guided: guidedField()
      }),
      recoilComp: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
      smartgunCompatible: new fields.BooleanField({ initial: false }),

      // Weapon Focus (SR2E p.126): a melee weapon may itself be a magical focus.
      // When bonded, its Force is added in dice to the wielder's melee attacks.
      weaponFocusForce: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
      focusBonded: new fields.BooleanField({ initial: false }),

      // Range brackets (Short/Medium/Long/Extreme)
      ranges: new fields.SchemaField({
        short: new fields.NumberField({ integer: true, initial: 0 }),
        medium: new fields.NumberField({ integer: true, initial: 0 }),
        long: new fields.NumberField({ integer: true, initial: 0 }),
        extreme: new fields.NumberField({ integer: true, initial: 0 })
      }),

      // Melee-specific
      strengthMin: new fields.NumberField({ integer: true, initial: 0, min: 0 }),

      // General
      weight: new fields.NumberField({ initial: 0, min: 0 }),
      // Street Index: black-market price multiplier (street price = cost × SI)
      streetIndex: new fields.NumberField({ initial: 1, min: 0 }),
      cost: new fields.NumberField({ initial: 0, min: 0 }),
      availability: new fields.StringField({ initial: "" }),
      legality: new fields.StringField({ initial: "Legal" }),
      equipped: new fields.BooleanField({ initial: false }),
      accessories: new fields.ArrayField(new fields.StringField()),
      // Area weapons (grenades, rockets, missiles). When set, the weapon resolves
      // as a blast: Power falls off with distance and every token in the radius
      // resists individually (core p.96). "" = a normal single-target weapon.
      blastType: new fields.StringField({ initial: "", blank: true, choices: {
        "": "—", offensive: "Offensive", defensive: "Defensive", concussion: "Concussion",
        // Smoke: no damage — drops a visibility-impairing cloud template
        smoke: "Smoke (no damage)"
      }}),
      // Aerodynamic thrown weapon (shuriken, aerodynamic grenades — SR2 p.96):
      // scatters 2D6/−4-per-success (vs a standard grenade's 1D6/−2) and reaches
      // Str×20/×30 at long/extreme (vs ×10/×20). Only meaningful for throwing/
      // grenade weapons; the scatter half applies only when blastType is set.
      aerodynamic: new fields.BooleanField({ initial: false }),
      // Consumable count for thrown weapons (grenades, knives, shuriken): they
      // stack instead of reloading, and throwing one decrements this.
      quantity: new fields.NumberField({ integer: true, initial: 1, min: 0 }),
      notes: new fields.StringField({ initial: "" })
    };
  }

  prepareDerivedData() {
    super.prepareDerivedData?.();
    // A bow's price AND damage both follow the Strength Minimum it was bought
    // at (SR2 p.96), so the sheet, the attack roll and the nuyen ledger all
    // read the same numbers. No-op for every flat-priced weapon.
    //
    // Assigned in BOTH directions deliberately. Clearing costPerStrengthMin turns
    // the bow back into a flat-priced weapon showing what was authored, rather than
    // freezing the last Str-Min numbers as though a GM had typed them: the prepared
    // document is never re-initialized between preparations, so a one-sided write
    // leaves a value that outlives its formula — and only until the next reload,
    // which rebuilds from `_source` anyway.
    const scaled = strengthMinWeaponStats(this);
    this.cost       = scaled ? scaled.cost       : this._source.cost;
    this.damageCode = scaled ? scaled.damageCode : this._source.damageCode;
  }

  /**
   * Parse the damage code into its components.
   * @returns {{ power: number, level: string }}
   */
  get parsedDamageCode() {
    const match = this.damageCode.match(/^(\d+)(L|M|S|D)(\d*)$/);
    if (!match) return { power: 0, level: "M", staging: 0 };
    return {
      power: parseInt(match[1]),
      level: match[2],
      staging: match[3] ? parseInt(match[3]) : 0
    };
  }
}

/**
 * Data model for Armor.
 */
export class ArmorData extends SR2EDataModel {
  static defineSchema() {
    const fields = foundry.data.fields;
    return {
      citation: SR2EDataModel.citationField(),
      ballistic: new fields.NumberField({ required: true, integer: true, initial: 0, min: 0 }),
      impact: new fields.NumberField({ required: true, integer: true, initial: 0, min: 0 }),
      concealability: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
      weight: new fields.NumberField({ initial: 0, min: 0 }),
      cost: new fields.NumberField({ initial: 0, min: 0 }),
      availability: new fields.StringField({ initial: "" }),
      legality: new fields.StringField({ initial: "Legal" }),
      // Street Index: black-market price multiplier (street price = cost × SI)
      streetIndex: new fields.NumberField({ initial: 1, min: 0 }),
      equipped: new fields.BooleanField({ initial: false }),
      // Layered armor ADDS to the highest worn rating instead of competing
      // with it: helmets (p.242) and form-fitting body armor (SSC).
      isLayered: new fields.BooleanField({ initial: false }),
      // Partial/full heavy armor: Combat Pool −1 per point of Ballistic over
      // the wearer's Quickness (SR2E p.84).
      heavyArmor: new fields.BooleanField({ initial: false }),
      notes: new fields.StringField({ initial: "" })
    };
  }
}

/**
 * Data model for Spells.
 */
export class SpellData extends SR2EDataModel {
  static defineSchema() {
    const fields = foundry.data.fields;
    return {
      citation: SR2EDataModel.citationField(),
      category: new fields.StringField({ required: true, initial: "combat", choices: {
        combat: "SR2E.Spells.Combat", detection: "SR2E.Spells.Detection",
        health: "SR2E.Spells.Health", illusion: "SR2E.Spells.Illusion",
        manipulation: "SR2E.Spells.Manipulation"
      }}),
      subcategory: new fields.StringField({ initial: "", blank: true, choices: {
        "":               "SR2E.Spells.SubcatNone",
        control:          "SR2E.Spells.SubcatControl",
        telekinetic:      "SR2E.Spells.SubcatTelekinetic",
        transformation:   "SR2E.Spells.SubcatTransformation"
      }}),
      type: new fields.StringField({ required: true, initial: "physical", choices: {
        physical: "SR2E.Spells.Physical", mana: "SR2E.Spells.Mana"
      }}),
      range: new fields.StringField({ required: true, initial: "los", choices: {
        touch:   "SR2E.Spells.Touch",
        los:     "SR2E.Spells.LOS",
        limited: "SR2E.Spells.Limited",
        self:    "SR2E.Spells.Self",
        area:    "SR2E.Spells.Area"    // legacy — kept for backward compat with saved actors
      }}),
      duration: new fields.StringField({ required: true, initial: "instant", choices: {
        instant: "SR2E.Spells.Instant", sustained: "SR2E.Spells.Sustained",
        permanent: "SR2E.Spells.Permanent"
      }}),
      force: new fields.NumberField({ required: true, integer: true, initial: 1, min: 1 }),
      drainCode: new fields.StringField({ initial: "(F / 2)M" }),
      target: new fields.StringField({ initial: "" }),
      damageCode: new fields.StringField({ initial: "" }),
      // A combat spell's damage (p.127: Physical "unless otherwise noted"). "" = not yet known;
      // read it through spellDamageType() (module/rules/spell-rules.mjs), never directly.
      damageType: new fields.StringField({ initial: "", blank: true, choices: {
        "": "—", physical: "SR2E.Spells.DamagePhysical", stun: "SR2E.Spells.DamageStun" } }),
      isAreaEffect: new fields.BooleanField({ initial: false }),
      isVoluntary: new fields.BooleanField({ initial: false }),
      // Marks a spell as "magical healing" for the bioware interference rule
      // (Shadowtech p.6). Not the same set as the health category — Increase
      // Reflexes is a health spell but heals nothing. Flagged per-spell so a GM
      // can tick it for homebrew healing spells.
      healsDamage: new fields.BooleanField({ initial: false }),
      // Curative spells set their Spell Success TN from the SUBJECT's Essence
      // (SR2E p.155): "10 or 8 minus the subject's Essence" — Treat 8, Heal 10.
      // 0 = this spell's TN does not derive from Essence (every other spell).
      healingTnBase: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
      // Sustained-spell state (SR2E p.130): while sustaining, the caster takes
      // +2 TN on all other tests per spell — unless a spell lock holds it.
      sustaining: new fields.BooleanField({ initial: false }),
      // The ACTUAL Force it was cast at (Drain, quickening Karma)…
      sustainedForce: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
      // …and the Force its EFFECT runs at — higher for a restricted-use spell.
      sustainedEffectiveForce: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
      // Restricted use (SR2E p.133), chosen when the spell is learned and
      // permanent: exclusive (+2), or a reusable (+1) / expendable (+2) fetish.
      restriction: new fields.StringField({ initial: "", blank: true, choices: {
        "": "—", exclusive: "Exclusive", fetishReusable: "Fetish (reusable)",
        fetishExpendable: "Fetish (expendable)" } }),
      // The fetish chosen at learning: a reusable one is THAT gear item; an
      // expendable one is a stock of gear named `label` (bound per item).
      fetish: new fields.SchemaField({
        itemId: new fields.StringField({ initial: "", blank: true }),
        label: new fields.StringField({ initial: "", blank: true })
      }),
      spellLocked: new fields.BooleanField({ initial: false }),
      // Quickened (Grimoire p.44): an initiate has paid Karma to make this
      // sustained spell permanent — it keeps running with no sustaining penalty.
      quickened: new fields.BooleanField({ initial: false }),
      quickeningKarma: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
      notes: new fields.StringField({ initial: "" })
    };
  }

  /**
   * Parse the drain code string into { modifier, level }.
   * Delegates to the exported parseDrainCode() standalone function.
   */
  get parsedDrainCode() {
    return parseDrainCode(this.drainCode);
  }

  /**
   * Calculate the drain target number for a given force value.
   * Per SR2E p.140: TN = ⌊Force÷2⌋ + drain modifier.
   * e.g. "((F / 2) + 3)D" on Force 4 → TN = ⌊4÷2⌋+3 = 5, damage level D
   */
  get drainTarget() {
    const drain = this.parsedDrainCode;
    return Math.max(2, Math.floor(this.force / 2) + drain.modifier);  // ⌊F÷2⌋ + mod
  }
}

/**
 * Data model for Cyberware.
 */
export class CyberwareData extends SR2EDataModel {
  static defineSchema() {
    const fields = foundry.data.fields;
    return {
      citation: SR2EDataModel.citationField(),
      location: new fields.StringField({ initial: "bodyware", choices: {
        headware: "SR2E.Cyberware.Headware", bodyware: "SR2E.Cyberware.Bodyware",
        cyberlimb: "SR2E.Cyberware.Cyberlimb", other: "SR2E.Cyberware.Other"
      }}),
      // Custom cyberware from a Shadow Clinic (SSC p.98); delta from a delta
      // clinic (Cybertechnology p.44).
      grade: new fields.StringField({ initial: "standard", choices: {
        standard: "SR2E.Cyberware.Standard", alpha: "SR2E.Cyberware.Alpha",
        beta: "SR2E.Cyberware.Beta", delta: "SR2E.Cyberware.Delta"
      }}),
      // Second-hand (SSC p.100; a condition on standard/alpha/beta, Cybertechnology p.42):
      // half price, same Essence. `secondhandFailed`: it failed its Resistance Test and must
      // be replaced — no repair (GM-only to clear; sr2e.mjs preUpdateItem).
      secondhand: new fields.BooleanField({ initial: false }),
      secondhandFailed: new fields.BooleanField({ initial: false }),
      // The surgeon's Essence Cost change when it was installed (Cybertechnology p.53).
      surgeryEssencePct: new fields.NumberField({ integer: true, initial: 0, min: -20, max: 15 }),
      essenceCost: new fields.NumberField({ required: true, initial: 0.5, min: 0 }),
      rating: new fields.NumberField({ integer: true, initial: 1, min: 0 }),
      cost: new fields.NumberField({ initial: 0, min: 0 }),
      availability: new fields.StringField({ initial: "" }),
      streetIndex: new fields.StringField({ initial: "" }),
      legality: new fields.StringField({ initial: "Legal" }),
      installed: new fields.BooleanField({ initial: true }),
      // Cyberlimb sub-option (SR2 p.261): Increased Strength, Built-In Smartlink,
      // Built-In Device. The book prices these as ADDITIONS to a parent limb
      // ("+ (Rating x 150,000¥)"), so they are modelled the same way weapon
      // accessories are — their own item, linked to the parent's id — rather than
      // as embedded `modules` entries, because unlike an absorbed cybereye module
      // each is a catalogue entry with its own price, Street Index and icon.
      limbOption: new fields.BooleanField({ initial: false }),
      linkedLimbId: new fields.StringField({ initial: "" }),
      // Cyberlimb identity (docs/archive/plans/PLAN-cybertechnology-phase2.md). Read it only through
      // limb-rules.mjs (resolveLimbType / limbModel): "" falls back to the item's rule
      // flag and known compendium source. blank:true or every existing item goes invalid.
      limbType: new fields.StringField({ required: true, blank: true, initial: "", choices: {
        "": "SR2E.Limb.Type.Unset", arm: "SR2E.Limb.Type.Arm", leg: "SR2E.Limb.Type.Leg", hand: "SR2E.Limb.Type.Hand",
        foot: "SR2E.Limb.Type.Foot", forearm: "SR2E.Limb.Type.Forearm", lowerLeg: "SR2E.Limb.Type.LowerLeg",
        torso: "SR2E.Limb.Type.Torso", skull: "SR2E.Limb.Type.Skull" } }),
      side: new fields.StringField({ required: true, initial: "unknown", choices: {
        unknown: "SR2E.Limb.Side.Unknown", left: "SR2E.Limb.Side.Left", right: "SR2E.Limb.Side.Right" } }),
      limbOptionKind: new fields.StringField({ required: true, blank: true, initial: "", choices: {
        "": "SR2E.Limb.Kind.Unset", strength: "SR2E.Limb.Kind.Strength", quickness: "SR2E.Limb.Kind.Quickness",
        body: "SR2E.Limb.Kind.Body", smartlink: "SR2E.Limb.Kind.Smartlink", device: "SR2E.Limb.Kind.Device",
        weapon: "SR2E.Limb.Kind.Weapon", other: "SR2E.Limb.Kind.Other" } }),
      // Cyberlimb rules (docs/archive/plans/PLAN-cybertechnology-phase3.md). Essence when wired into
      // an eligible cyberlimb / when not (cyberguns), overriding the known-source tables
      // (Cybertechnology p.49, p.52); null = no override.
      essenceInLimb: new fields.NumberField({ required: false, nullable: true, initial: null, min: 0 }),
      essenceOutsideLimb: new fields.NumberField({ required: false, nullable: true, initial: null, min: 0 }),
      // Placement facts RECORDED when the option is attached (never inferred from live
      // siblings): +10% multiple enhancements (p.51), and a lower arm/leg's 60,000¥ rate
      // next to an enhanced hand/foot (p.51). Set by the placement hook in sr2e.mjs.
      limbSurcharge: new fields.BooleanField({ initial: false }),
      limbAdjacent: new fields.BooleanField({ initial: false }),
      // Formula prices that must stay formulas (CLAUDE.md): Increased Strength is
      // Rating x 150,000¥, Built-In Device is 4 x the device's normal cost. Set
      // ONE of these; `cost` then carries the base the multiplier applies to.
      costPerRating: new fields.NumberField({ initial: 0, min: 0 }),
      costMultiplierOfBase: new fields.NumberField({ initial: 0, min: 0 }),
      // Cyber-implant melee weapon (spurs, hand razors, hand blades — SR2 p.256).
      // When isWeapon, this cyberware also appears in the combat tab and rolls
      // through the shared melee attack path (item.isWeaponLike). Only these
      // melee-relevant fields are needed — no ammo/ranges/firing modes.
      isWeapon: new fields.BooleanField({ initial: false }),
      weaponType: new fields.StringField({ initial: "melee" }),
      skill: new fields.StringField({ initial: "armed combat" }),
      damageCode: new fields.StringField({ initial: "" }),
      damageType: new fields.StringField({ initial: "physical" }),
      reach: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
      // Combat TN modifier — negative values reduce the attack TN (e.g. −1 for Smartlink).
      // Applied only when the target weapon has smartgunCompatible = true.
      combatTnMod: new fields.NumberField({ integer: true, initial: 0 }),
      // Vehicle Control Rig: when true, this item's rating sets the character's
      // VCR level (Control Pool, rigging bonuses). The VCR's Reaction/Initiative
      // bonuses apply only while jacked in (SR2E p.85) — do NOT also give the
      // item attributeMods for them.
      isVcr: new fields.BooleanField({ initial: false }),
      // A VCR built with a reflex trigger (Rigger 2 p.17): switchable with a Simple Action; factory only.
      reflexTrigger: new fields.BooleanField({ initial: false }),
      // Tactical computer (Shadowtech p.53): its rating adds to Initiative, up
      // to the natural Reaction maximum. Set the *effective* level here — extra
      // senses (+1 each) and an orientation system (+2) raise it, and the book
      // leaves that tally to the GM.
      isTacticalComputer: new fields.BooleanField({ initial: false }),
      // Power added to the wearer's unarmed blows — bone lacing (Shadowtech
      // p.42): plastic +1, aluminum +2, titanium +3. The highest installed value
      // wins rather than summing; the laces are alternatives, not stackable.
      unarmedPowerBonus: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
      // Muscle Replacement (SR2E p.249) raises Strength AND Quickness, but
      // "this change does not affect Reaction". When set, the item's Quickness
      // bonus is excluded from the Reaction calculation (but still counts for
      // Combat Pool and tests).
      //
      // Muscle AUGMENTATION is the opposite and must leave this false:
      // "Quickness acquired through muscle augmentation can increase the
      // calculated Reaction Rating" (Shadowtech p.35, verified against the page
      // render). The two implants read alike and are easy to conflate — don't.
      noReactionBonus: new fields.BooleanField({ initial: false }),
      // Cyber-implant armor cumulative with worn armor (Bone Lacing aluminum/
      // titanium, Shadowtech p.42; Dermal Plating). Added in _calculateArmor.
      armorBallistic: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
      armorImpact:    new fields.NumberField({ integer: true, initial: 0, min: 0 }),
      // Cranial cyberdeck / "C2" (Matrixware, Shadowtech p.54–59). The book: "C2
      // decks operate exactly like regular cyberdecks", so this carries the SAME
      // deck block as a gear cyberdeck — the actor's deck snapshot, Matrix tab,
      // persona derivation and cybercombat all consume it unchanged. Essence is
      // DERIVED from the component ratings (see actualEssenceCost).
      cranialDeck: new fields.BooleanField({ initial: false }),
      deck: new fields.SchemaField({
        active: new fields.BooleanField({ initial: false }),
        mpcp: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
        hardening: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
        activeMemory: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
        storageMemory: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
        loadSpeed: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
        ioSpeed: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
        response: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
        ...deckModeFields()
      }),
      // Skillwire PLUS (Shadowtech p.47): a skillwire system whose Total-Ratings
      // capacity is Level × 2 (a Classic system is Level × 1). An explicit flag so
      // capacity never depends on the item's exact name — the name ("…plus…") is
      // only a fallback for legacy/hand-named items.
      skillwirePlus: new fields.BooleanField({ initial: false }),
      // Chip access ports this implant provides for Know/LinguaSofts (SR2E p.248).
      // Access used to be detected by NAME ("chipjack"/"datajack" substrings),
      // which made any device a SOURCEBOOK named differently invisible — a
      // Shadowtech Softlink is an advanced chipjack and was rejected outright
      // ("you need a chipjack, datajack, or headware memory") despite being one.
      // Set this on any implant that can read a chip: a chipjack is 1.
      // ponytail: a flat count, not derived from rating. The Softlink's ports
      // equal its Level, so a GM raising the Level should raise this too — worth
      // deriving only once something actually ENFORCES the port count, which
      // nothing does today (slotting checks "has any access", not how many).
      accessPorts: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
      // Per-rating stats table. When populated, essenceCost/cost/availability/streetIndex
      // are derived from the row matching the current rating (prepareDerivedData).
      // For non-tiered items, leave this empty and fill the flat fields directly.
      ratingStats: new fields.ArrayField(
        new fields.SchemaField({
          rating:       new fields.NumberField({ integer: true, initial: 1, min: 1 }),
          essenceCost:  new fields.NumberField({ initial: 0, min: 0 }),
          cost:         new fields.NumberField({ initial: 0, min: 0 }),
          availability: new fields.StringField({ initial: "" }),
          streetIndex:  new fields.StringField({ initial: "" })
        }),
        { initial: [] }
      ),
      // Attribute modifiers provided by this cyberware
      attributeMods: new fields.SchemaField({
        body: new fields.NumberField({ integer: true, initial: 0 }),
        quickness: new fields.NumberField({ integer: true, initial: 0 }),
        strength: new fields.NumberField({ integer: true, initial: 0 }),
        charisma: new fields.NumberField({ integer: true, initial: 0 }),
        intelligence: new fields.NumberField({ integer: true, initial: 0 }),
        willpower: new fields.NumberField({ integer: true, initial: 0 }),
        reaction: new fields.NumberField({ integer: true, initial: 0 }),
        initiativeDice: new fields.NumberField({ integer: true, initial: 0 })
      }),
      // Container cyberware (cybereyes / cyberears): a free Essence allowance that
      // absorbs add-on modules. capacity 0 = ordinary cyberware (no module slots).
      // SR2E p.247 — cybereyes accept enhancements up to 0.5 Essence at no further
      // cost; only module essence beyond `capacity` adds to the base.
      capacity: new fields.NumberField({ initial: 0, min: 0 }),
      // Cyberware damage (optional; Cybertechnology pp.44–49): GM-editable state. Every
      // unrepaired secondary effect, the missed bonder/sealer treatments, and the points of
      // dermal plating/sheathing rating lost (docs/archive/plans/PLAN-cybertechnology-phase5.md).
      conditions: new fields.ArrayField(new fields.SchemaField({
        id: new fields.StringField({ initial: "" }),
        table: new fields.StringField({ initial: "" }),
        roll: new fields.NumberField({ integer: true, initial: 0 }),
        effect: new fields.StringField({ initial: "" }),
        repairTN: new fields.NumberField({ integer: true, initial: 0, min: 0 })
      }), { initial: [] }),
      skinMissed: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
      skinLoss: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
      // Wired reflexes switched off with a reflex trigger (Cybertechnology p.38). Ignored
      // without a trigger installed.
      switchedOff: new fields.BooleanField({ initial: false }),
      // A cybereye bought singly (Cybertechnology p.45): .1 Essence, 60% price, half the
      // allowance. Derived in the getters; the authored pair values are never rewritten.
      eyes: new fields.StringField({ required: true, initial: "pair", choices: {
        pair: "SR2E.Eyes.Pair", single: "SR2E.Eyes.Single" } }),
      // Social penalties (optional; Cybertechnology p.58). "" = the item's default:
      // ignored for a datajack, normal otherwise. blank:true or existing items go invalid.
      socialVisibility: new fields.StringField({ required: true, blank: true, initial: "", choices: {
        "": "SR2E.Social.Default", normal: "SR2E.Social.Normal", hidden: "SR2E.Social.Hidden",
        ignored: "SR2E.Social.Ignored", flagrant: "SR2E.Social.Flagrant" } }),
      modules: new fields.ArrayField(
        new fields.SchemaField({
          // Stable row identity: every mutation finds its row by id, never by position
          // (docs/archive/plans/PLAN-money-queue-and-eye-accessories.md). Legacy rows get one lazily.
          id:          new fields.StringField({ initial: "" }),
          name:        new fields.StringField({ initial: "" }),
          essenceCost: new fields.NumberField({ initial: 0, min: 0 }),
          // Eye slots (p.45): what the row is, and which eye holds it. Blank = not
          // classified yet (eyeReports asks for it); "accessory" = an ordinary one.
          kind:        new fields.StringField({ required: true, blank: true, initial: "", choices: {
            "": "SR2E.EyeRow.Unclassified", accessory: "SR2E.EyeRow.Accessory", weapon: "SR2E.EyeRow.Weapon",
            toolLaser: "SR2E.EyeRow.ToolLaser", camera: "SR2E.EyeRow.Camera" } }),
          eye:         new fields.StringField({ required: true, initial: "both", choices: {
            both: "SR2E.EyeRow.Both", left: "SR2E.Limb.Side.Left", right: "SR2E.Limb.Side.Right" } }),
          cost:        new fields.NumberField({ initial: 0, min: 0 }),
          rating:      new fields.NumberField({ integer: true, initial: 0, min: 0 }),
          // TN modifier the module grants while installed (e.g. −2 for a Smartlink),
          // surfaced on the parent's combatTnMod so the smartgun logic still sees it.
          combatTnMod: new fields.NumberField({ integer: true, initial: 0 }),
          active:      new fields.BooleanField({ initial: true }),
          notes:       new fields.StringField({ initial: "" }),
          // Money (Part B): what the character handed over for this row (refunded when
          // the row is removed or the eye sold), and its list price (counted in creation).
          paid:        new fields.NumberField({ initial: 0, min: 0 }),
          listValue:   new fields.NumberField({ initial: 0, min: 0 })
        }),
        { initial: [] }
      ),
      notes: new fields.StringField({ initial: "" })
    };
  }

  /** @override */
  prepareDerivedData() {
    // If a rating stats table exists, derive the active stats from the current
    // rating row; otherwise restore the AUTHORED values. Both directions are
    // deliberate: a prepared item is never re-initialized between preparations, so
    // assigning only inside the branch left the last row's stats on the item after
    // its table was emptied — and only until the next reload, which rebuilds from
    // `_source` regardless. The flat inputs are hidden while a table exists, so
    // `_source` is what was typed before the table was added.
    const row = this.ratingStats?.length > 0
      ? (this.ratingStats.find(r => r.rating === this.rating) ?? this.ratingStats.at(-1))
      : null;
    this.essenceCost  = row ? row.essenceCost  : this._source.essenceCost;
    this.cost         = row ? row.cost         : this._source.cost;
    this.availability = row ? row.availability : this._source.availability;
    this.streetIndex  = row ? row.streetIndex  : this._source.streetIndex;
    // A reflex-triggered VCR (Rigger 2 p.17): +13,000¥ and +0.2 Essence on the rig itself.
    if (this.isVcr && this.reflexTrigger && isRigger2()) {
      this.essenceCost = Math.round(((this.essenceCost ?? 0) + 0.2) * 100) / 100;
      this.cost = (this.cost ?? 0) + 13000;
    }

    // Cyberlimb option formula pricing (SR2 p.261). Derive from `_source` so the
    // result never re-multiplies a previously prepared value that got saved back
    // — the same idempotence trap as combatTnMod below. Runs AFTER the baseline
    // above, which is what puts the authored price back when the option is turned
    // off (this branch has the same one-sided-write shape as the rest).
    // Limb identity is derived every pass (never stored): rebuilt from scratch, so a
    // removed rule flag or cleared limbType can't leave a stale identity behind.
    this.limbIdentity = limbIdentity(this, this.parent?.flags, sourceOf(this.parent));
    // Ware identity (Phase 3b), likewise derived every pass.
    this.wareRule = wareRule(this.parent?.flags, sourceOf(this.parent));
    this.isWiredReflexes = /^wired-reflexes:/.test(this.wareRule ?? "");
    this.eyeReports = this.wareRule === "cybereye-pair" ? eyeReports({ rows: this.modules ?? [], eyes: this.eyes }) : [];
    if (this.limbOption) {
      // Priced for its RECORDED placement (Cybertechnology p.31, p.51): the linked
      // limb's type is resolved from that sibling's SOURCE, so item preparation order
      // doesn't matter.
      const sib = this.linkedLimbId ? this.parent?.parent?.items?.get?.(this.linkedLimbId) : null;
      const limbType = sib?.type === "cyberware"
        ? resolveLimbType(sib._source.system, sib.flags, sourceOf(sib)).type : null;
      this.cost = limbOptionPrice({
        rating: this.rating, cost: this._source.cost ?? 0, costPerRating: this.costPerRating,
        costMultiplierOfBase: this.costMultiplierOfBase, limbSurcharge: this.limbSurcharge,
        limbAdjacent: this.limbAdjacent
      }, this.limbIdentity?.optionKind ?? null, limbType);
    }

    // Container cyberware: a module row is INSTALLED, so its Essence and cost
    // always count (switching an implant off doesn't give Essence back); `active`
    // only gates its TN bonus (docs/archive/plans/PLAN-cybertechnology.md, Phase 0). capacityUsed
    // feeds the sheet meter; capacityOver is the essence beyond the free allowance.
    let modEssence = 0, modCost = 0, modTn = 0;
    for (const m of this.modules ?? []) {
      modEssence += m.essenceCost ?? 0;
      modCost    += m.cost ?? 0;
      if (m.active) modTn += m.combatTnMod ?? 0;
    }
    this.capacityUsed = Math.round(modEssence * 100) / 100;
    const allowance = (this.capacity ?? 0) * (this.wareRule === "cybereye-pair" && this.eyes === "single" ? 0.5 : 1);
    this.capacityOver = Math.max(0, Math.round((modEssence - allowance) * 100) / 100);
    this.moduleCost   = modCost;
    // Add the modules' TN bonus to the AUTHORED value, never to the prepared one.
    // This is a relative transform landing on a field the sheet also edits, so
    // reading `this.combatTnMod` would fold the modules' bonus in again every
    // time a prepared value got saved back — permanently improving the wearer's
    // target numbers on each edit. (GitHub #15 was the same bug on unarmed
    // damage.) `_source` is what the user actually typed.
    this.combatTnMod = (this._source.combatTnMod ?? 0) + modTn;
  }

  /**
   * Get the actual essence cost after grade modifier. For container cyberware
   * (cybereyes/cyberears) this is base + the module essence beyond the free
   * capacity; ordinary cyberware (capacity 0, no modules) is just the base.
   */
  get actualEssenceCost() {
    // The pure rule (chargen S5), shared with the standalone character generator. `limbEssence` (Phase 3a) and
    // `limbDiscount` (Phase 3b) are the actor's markers, cleared and reassigned every preparation.
    return wareEssence(this);
  }

}

/**
 * Data model for Bioware (Shadowtech FASA7110). Bioware mirrors cyberware's
 * shape (so `_collectItemModifiers` reads `attributeMods` uniformly) but costs
 * BODY INDEX rather than Essence in the cyber sense: a `bodyCost` that sums into
 * the character's Body Index, and — for the magically active only — an Essence
 * loss equal to that Body Cost (Shadowtech p.6). Grades are standard/cultured
 * (cultured = 0.75× Body Cost, p.7), NOT the cyberware alpha/beta grades.
 */
export class BiowareData extends SR2EDataModel {
  static defineSchema() {
    const fields = foundry.data.fields;
    return {
      citation: SR2EDataModel.citationField(),
      // Body system this bioware augments — sheet grouping + flavor, non-mechanical.
      bodySystem: new fields.StringField({ initial: "structural", choices: {
        circulatory: "SR2E.Bioware.System.Circulatory", dermal: "SR2E.Bioware.System.Dermal",
        endocrine: "SR2E.Bioware.System.Endocrine", hepatic: "SR2E.Bioware.System.Hepatic",
        lymphatic: "SR2E.Bioware.System.Lymphatic", neural: "SR2E.Bioware.System.Neural",
        renal: "SR2E.Bioware.System.Renal", respiratory: "SR2E.Bioware.System.Respiratory",
        structural: "SR2E.Bioware.System.Structural"
      }}),
      grade: new fields.StringField({ initial: "standard", choices: {
        standard: "SR2E.Bioware.Standard", cultured: "SR2E.Bioware.Cultured", secondhand: "SR2E.Bioware.Secondhand"
      }}),
      // Secondhand price: 40–60% off (Shadowtech p.12).
      secondhandDiscount: new fields.NumberField({ integer: true, initial: 50, min: 40, max: 60 }),
      // Listed (pre-grade) Body Cost. actualBodyCost applies the cultured multiplier.
      bodyCost: new fields.NumberField({ required: true, initial: 0.25, min: 0 }),
      rating: new fields.NumberField({ integer: true, initial: 1, min: 0 }),
      cost: new fields.NumberField({ initial: 0, min: 0 }),
      availability: new fields.StringField({ initial: "" }),
      streetIndex: new fields.StringField({ initial: "" }),
      legality: new fields.StringField({ initial: "Legal" }),
      installed: new fields.BooleanField({ initial: true }),
      // Triggered bioware (Adrenal Pump, Pain Editor): the attribute mods apply
      // only while ACTIVATED. `triggered` = catalog flag; `active` = the player's
      // on/off toggle. Body Index / Essence always count (the implant is there);
      // only the mods are gated. Non-triggered implants ignore both.
      triggered: new fields.BooleanField({ initial: false }),
      active: new fields.BooleanField({ initial: false }),
      // Damage to the implant itself (Shadowtech p.6; docs/archive/plans/PLAN-bioware-damage.md): its own 10-box
      // track; Serious (6) or worse switches it off; past Deadly it is destroyed (sticky).
      damage: new fields.NumberField({ integer: true, initial: 0, min: 0, max: 10 }),
      destroyed: new fields.BooleanField({ initial: false }),
      damageRev: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
      implantGen: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
      // Per-rating stats. Rows carry rating-dependent BODY COST (not essenceCost)
      // and optional per-rating ARMOR (Orthoskin's non-linear ballistic/impact).
      // Rows must have sorted, unique ratings (enforced by the content validator
      // and the item-sheet add-row action). prepareDerivedData copies the row.
      ratingStats: new fields.ArrayField(
        new fields.SchemaField({
          rating:       new fields.NumberField({ integer: true, initial: 1, min: 1 }),
          bodyCost:     new fields.NumberField({ initial: 0, min: 0 }),
          cost:         new fields.NumberField({ initial: 0, min: 0 }),
          availability: new fields.StringField({ initial: "" }),
          streetIndex:  new fields.StringField({ initial: "" }),
          armorBallistic: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
          armorImpact:    new fields.NumberField({ integer: true, initial: 0, min: 0 })
        }),
        { initial: [] }
      ),
      // Armor granted while installed (Orthoskin). For rated items this is copied
      // from the active rating row in prepareDerivedData.
      armorBallistic: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
      armorImpact:    new fields.NumberField({ integer: true, initial: 0, min: 0 }),
      // Attribute modifiers — same shape/keys as CyberwareData so the actor's
      // `_collectItemModifiers` walks bioware and cyberware identically. These are
      // PER-LEVEL values: the collector multiplies them by the item's Rating
      // (every rated attribute bioware in Shadowtech scales linearly per level).
      attributeMods: new fields.SchemaField({
        body: new fields.NumberField({ integer: true, initial: 0 }),
        quickness: new fields.NumberField({ integer: true, initial: 0 }),
        strength: new fields.NumberField({ integer: true, initial: 0 }),
        charisma: new fields.NumberField({ integer: true, initial: 0 }),
        intelligence: new fields.NumberField({ integer: true, initial: 0 }),
        willpower: new fields.NumberField({ integer: true, initial: 0 }),
        reaction: new fields.NumberField({ integer: true, initial: 0 }),
        initiativeDice: new fields.NumberField({ integer: true, initial: 0 })
      }),
      // When set, this item's Quickness bonus does NOT feed Reaction (Adrenal
      // Pump: "Quickness raised in this manner does not also affect Reaction").
      // Muscle Augmentation/Suprathyroid Quickness DOES feed Reaction — leave off.
      noReactionBonus: new fields.BooleanField({ initial: false }),
      // Dice added to every ACTIVE SKILL Success Test while installed — Enhanced
      // Articulation (Shadowtech p.34): "Possessors of enhanced articulation roll
      // an additional die when making any Success Test involving an Active Skill."
      // Applied RAW: in SR2 the Active Skills include Sorcery/Conjuring and the
      // social skills, and unlike ActiveSofts (core p.243) the book carves out no
      // exception here. The prose calls them "motion-intensive", but that already
      // doesn't describe Etiquette — "(Active Skills)" is the operative rule.
      activeSkillDice: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
      // Damage Compensator (Shadowtech p.24): a damage track at or below this
      // item's Rating inflicts no Injury Modifier; over it, the penalty is full.
      damageCompensator: new fields.BooleanField({ initial: false }),
      // Pain Editor (p.26): while ACTIVE, mental/Stun wound penalties are ignored.
      ignoresStunPenalty: new fields.BooleanField({ initial: false }),
      // Reflex Recorder (Shadowtech p.27): the skill it learned (by name), and for the Concentration size that skill's
      // concentration. Fixed once chosen (surgical reprogramming only): the item sheet locks it for players.
      recorderSize: new fields.StringField({ initial: "general", choices: { general: "SR2E.Bioware.RecorderGeneral", concentration: "SR2E.Bioware.RecorderConcentration" } }),
      recordedSkill: new fields.StringField({ initial: "" }),
      recordedConcentration: new fields.StringField({ initial: "" }),
      notes: new fields.StringField({ initial: "" })
    };
  }

  /** @override */
  prepareDerivedData() {
    // Rated bioware: copy the selected rating row into the flat fields (mirrors
    // CyberwareData). Rows are sorted; on no exact match, clamp to the NEAREST
    // rating rather than blindly using the last row.
    // Assigned in both directions, as in CyberwareData: emptying the table must
    // put the authored stats back rather than leave the last row's on the item.
    let row = null;
    if (this.ratingStats?.length > 0) {
      const rows = [...this.ratingStats].sort((a, b) => a.rating - b.rating);
      row = rows.find(r => r.rating === this.rating)
         ?? rows.reduce((best, r) =>
              Math.abs(r.rating - this.rating) < Math.abs(best.rating - this.rating) ? r : best, rows[0]);
    }
    this.bodyCost       = row ? row.bodyCost       : this._source.bodyCost;
    this.cost           = row ? row.cost           : this._source.cost;
    this.availability   = row ? row.availability   : this._source.availability;
    this.streetIndex    = row ? row.streetIndex    : this._source.streetIndex;
    this.armorBallistic = row ? row.armorBallistic : this._source.armorBallistic;
    this.armorImpact    = row ? row.armorImpact    : this._source.armorImpact;
  }

  /**
   * Effective Body Cost after grade (cultured = 0.75×). Unrounded — the single
   * canonical value the actor's Body Index / Essence math and the sheet both
   * consume (sheet rounds for display only). Shadowtech p.7.
   */
  get actualBodyCost() {
    // Muscle augmentation with cyberlimbs (Cybertechnology p.57): the actor's
    // `limbDiscount` marker, applied before culturing.
    const bc = this.limbDiscount != null ? ceil2(this.bodyCost * this.limbDiscount) : this.bodyCost;
    return effectiveBodyCost(bc, this.grade, this.bodySystem);
  }
}

/**
 * Data model for Gear (general equipment).
 */
export class GearData extends SR2EDataModel {
  static defineSchema() {
    const fields = foundry.data.fields;
    return {
      citation: SR2EDataModel.citationField(),
      category: new fields.StringField({ initial: "general" }),
      rating: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
      quantity: new fields.NumberField({ integer: true, initial: 1, min: 0 }),
      // Street Index: black-market price multiplier (street price = cost × SI)
      streetIndex: new fields.NumberField({ initial: 1, min: 0 }),
      weight: new fields.NumberField({ initial: 0, min: 0 }),
      cost: new fields.NumberField({ initial: 0, min: 0 }),
      availability: new fields.StringField({ initial: "" }),
      legality: new fields.StringField({ initial: "Legal" }),
      equipped: new fields.BooleanField({ initial: false }),
      concealability: new fields.NumberField({ integer: true, initial: 0, min: 0 }),

      // Cyberdeck (SR2 p.140). A gear item with category "cyberdeck" carries a
      // deck's machine-readable specs here. When `deck.active` (only one deck
      // active per character), these snapshot onto the actor's system.cyberdeck.*
      // and drive the Matrix tab. Field names MIRROR the actor's cyberdeck schema
      // exactly so the snapshot is a straight copy. Persona attributes still come
      // from loaded persona program items (capped by MPCP), not the deck.
      deck: new fields.SchemaField({
        active: new fields.BooleanField({ initial: false }),
        mpcp: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
        hardening: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
        activeMemory: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
        storageMemory: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
        loadSpeed: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
        ioSpeed: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
        response: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
        ...deckModeFields()
      }),

      // Weapon accessory (Laser Sight, Smartgun System, Gas-vent, Gyro Mount,
      // Bipod, Silencer, etc.): a mod that attaches to ONE weapon at a time
      // rather than being merely equipped. While linked, its modifiers apply to
      // that weapon's attacks. Aftermarket accessories are freely removable and
      // transferable between weapons; gas-vent systems, under-barrel grenade
      // launchers and "integral" factory accessories are not (SR2E p.240–241).
      weaponAccessory: new fields.BooleanField({ initial: false }),
      linkedWeaponId: new fields.StringField({ initial: "" }),
      combatTnMod: new fields.NumberField({ integer: true, initial: 0 }),
      accessoryRecoilComp: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
      // "Once installed, gas-vent systems cannot be removed" (p.240) — locks
      // the attach dropdown once linked (edit the item directly to override).
      permanentAccessory: new fields.BooleanField({ initial: false }),
      // Bipod/tripod: recoil comp counts only when set up — fired from a braced
      // sitting/lying position (p.240–241). The attack dialog gets a checkbox.
      requiresDeployment: new fields.BooleanField({ initial: false }),
      // Smartgun system (internal/external): makes the weapon a smartweapon
      // (p.241). The −2/−1 TN comes from the shooter's smartlink cyberware or
      // equipped smart goggles (p.90) — without a receptor it is dead weight.
      grantsSmartgun: new fields.BooleanField({ initial: false }),
      // Worn receptor: smart goggles give −1 TN with a smartweapon (p.90).
      smartGoggles: new fields.BooleanField({ initial: false }),
      // Laser sight: −1 TN (combatTnMod), but only ≤ 50 m and never combined
      // with a smartlink/goggles bonus (p.90, p.240). Flag lets the roll gate it.
      laserSight: new fields.BooleanField({ initial: false }),
      // Gyro stabilization: rating eats recoil + attacker movement modifiers,
      // cumulative with recoil comp (p.90, p.240).
      gyroRating: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
      // Imaging scope magnification: shifts the range bracket left by rating,
      // short range is the floor (Image Modification Systems, p.88).
      rangeShift: new fields.NumberField({ integer: true, initial: 0, min: 0 }),

      // Per-Rating price. The Street Gear list prices a whole class of security
      // and surveillance gear "x Rating" (Jammer, Voice Mask, Signal Locator,
      // the scanners…), which per CLAUDE.md must stay a FORMULA rather than be
      // flattened to one number. Set this to the price of ONE rating point and
      // the sheet derives cost = costPerRating x rating. Left 0, the flat `cost`
      // is used exactly as before.
      costPerRating: new fields.NumberField({ initial: 0, min: 0 }),
      // A price that changes by rating band (a forged credstick, Neo-Anarchists' Guide p.103): one row per rating,
      // as rated cyberware. `costPerRating` wins when both are set.
      ratingStats: new fields.ArrayField(
        new fields.SchemaField({
          rating: new fields.NumberField({ integer: true, initial: 1, min: 1 }),
          cost:   new fields.NumberField({ initial: 0, min: 0 })
        }),
        { initial: [] }
      ),

      // Skillsoft (category === "skillsoft"): a chip run through a chipjack +
      // Skillwires that grants a skill at its Rating while slotted (SR2E p.243).
      // The granted skill shows on the Skills tab; if it duplicates a natural
      // skill, the soft's rating REPLACES it while slotted ("the character's
      // natural ability is lost for the duration of the skillsoft access").
      slotted: new fields.BooleanField({ initial: false }),
      grantedSkill: new fields.StringField({ initial: "" }),
      // "data" is a DataSoft: a pure data library that grants no skill, read
      // through a datasoft link or headware memory. It needs NO skillwires, so it
      // has to be distinguishable from an ActiveSoft — a null here used to coerce
      // to "active", which made every DataSoft consume skillwire capacity and go
      // over-budget on a character who had none.
      grantedSkillCategory: new fields.StringField({ initial: "active", choices: {
        active: "active", knowledge: "knowledge", language: "language", data: "data"
      }}),
      grantedSkillAttribute: new fields.StringField({ initial: "intelligence" }),

      notes: new fields.StringField({ initial: "" })
    };
  }

  /** @override */
  prepareDerivedData() {
    // Skillsoft Memory (Mp) and nuyen cost come straight off the Skill Memory
    // Table by type + rating (SR2E p.243, p.248), overriding any manual cost.
    if (this.category === "skillsoft") {
      this.mp = skillsoftMemory(this.grantedSkillCategory, this.rating);
      // Route through the SHARED derivation (rules.derivedItemCost) so the purchase
      // hook — which must price HYPOTHETICAL configurations — can never disagree
      // with what the sheet shows. Read the AUTHORED price off _source: this.cost is
      // what we're about to overwrite, so passing it would feed the derived value
      // back in as though a GM had typed it. Only a DataSoft honours it.
      this.cost = derivedItemCost({ type: "gear", category: this.category,
                                    grantedSkillCategory: this.grantedSkillCategory,
                                    rating: this.rating },
                                  { authoredCost: this._source?.cost ?? 0 });
    }
    // Per-Rating gear. Unlike the skillsoft branch this needs no _source read:
    // costPerRating is its own authored field and is never overwritten, so the
    // derivation cannot feed its own output back in. A Rating 1 item derives to
    // exactly its stored price, so nothing already bought changes value.
    else if (this.costPerRating > 0) {
      const derived = derivedItemCost({ type: "gear", category: this.category,
                                        costPerRating: this.costPerRating,
                                        rating: this.rating });
      this.cost = derived ?? this._source.cost;
      delete this.mp;
    }
    // Neither formula applies: restore what was authored. A prepared item is never
    // re-initialized between preparations, so without this a soft re-typed to
    // ordinary gear kept both its Skill Memory Table price AND its Mp — until the
    // next reload, which rebuilds from `_source` anyway. Re-typing the category is
    // a PURCHASE_DRIVER, and the hook prices the new configuration off
    // `_source.cost` too, so this is also what the nuyen ledger just charged.
    // `mp` is DELETED rather than restored: unlike cost it is not a schema field,
    // it is a pure derived readout that only a skillsoft has.
    // A rating table prices by its row; without one this is the authored cost.
    else {
      this.cost = ratedCost(this.ratingStats, this.rating, this._source.cost);
      delete this.mp;
    }
  }
}

/**
 * Data model for Matrix Programs.
 */
export class ProgramData extends SR2EDataModel {
  static defineSchema() {
    const fields = foundry.data.fields;
    return {
      citation: SR2EDataModel.citationField(),
      category: new fields.StringField({ initial: "persona", choices: {
        persona: "SR2E.Matrix.Persona", combat: "SR2E.Matrix.CombatUtility",
        defense: "SR2E.Matrix.DefenseUtility", sensor: "SR2E.Matrix.SensorUtility",
        masking: "SR2E.Matrix.MaskingUtility", other: "SR2E.Matrix.OtherUtility"
      }}),
      rating: new fields.NumberField({ required: true, integer: true, initial: 1, min: 1 }),
      size: new fields.NumberField({ integer: true, initial: 1, min: 1 }),
      multiplier: new fields.NumberField({ initial: 1, min: 0 }),
      cost: new fields.NumberField({ initial: 0, min: 0 }),
      loaded: new fields.BooleanField({ initial: false }),
      // VR2.0 wear (PLAN-vr2-part2 §4): `<loadGen>:<cardId>` receipts, never cleared;
      // only the current load generation counts. Swap Memory bumps loadGen.
      wearEvents: new fields.ArrayField(new fields.StringField()),
      loadGen: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
      crashed: new fields.BooleanField({ initial: false }),
      // VR2.0 attribute-attack utilities (p.98–99) when the name doesn't say.
      offense: new fields.StringField({ initial: "", blank: true, choices: { "": "—", poison: "Poison",
        restrict: "Restrict", reveal: "Reveal" } }),
      // VR2.0 attack utility Damage Level (p.98); "" = none / not an attack.
      // blank: true — a StringField with choices refuses "" otherwise, and every program fails validation.
      damageLevel: new fields.StringField({ initial: "", blank: true, choices: { "": "—", L: "L", M: "M", S: "S", D: "D" } }),
      // VR2.0 Utility Options (pp.102–104, setting vr2UtilityOptions). Kept even when invalid (shown struck through).
      options: new fields.ArrayField(new fields.SchemaField({
        kind: new fields.StringField({ initial: "", blank: true, choices: { "": "—", ...Object.fromEntries(Object.keys(UTILITY_OPTION_KINDS).map(k => [k, k])) } }),
        rating: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
        target: new fields.StringField({ initial: "", blank: true, choices: { "": "—", ...LIMIT_TARGETS } })
      })),
      // Sensitive (p.104): the one manufacturer's mainframes it works on.
      manufacturer: new fields.StringField({ initial: "", blank: true }),
      // VR2.0 part 6a-1: a frame core (pp.105–106). kind "" = an ordinary program (blank: the StringField trap).
      frameCore: new fields.SchemaField({
        kind: new fields.StringField({ initial: "", blank: true, choices: { "": "—", dumb: "Dumb", smart: "Smart" } }),
        bod: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
        evasion: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
        masking: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
        sensor: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
        initPoints: new fields.NumberField({ integer: true, initial: 0, min: 0 })
      }),
      // VR2.0 part 6c: a command-set program (p.105): no rating, a rolled design size of 1D6 × 20 Mp.
      commandSet: new fields.BooleanField({ initial: false }),
      csSize: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
      // VR2.0 p.107: bought as object code only (−25%); it can't be upgraded until the decker writes it (has source).
      objectCodeOnly: new fields.BooleanField({ initial: false }),
      notes: new fields.StringField({ initial: "" })
    };
  }

  /** @override */
  prepareDerivedData() {
    const vr2 = isVR2();
    // One derivation for a program and a loaded copy (part 6a-1 R1 #5): the multiplier (an attack's Damage Level,
    // p.98; a frame core's 2/3, p.105) — both directions, else the authored one — utility id, options, sizes.
    const src = this.parent?._source?.system ?? {};
    const d = deriveProgram(this.parent?.name, { ...src, multiplier: src.multiplier ?? this.multiplier, rating: this.rating,
      options: this.options ?? [], frameCore: this.frameCore }, { vr2, optionsOn: utilityOptionsOn() });
    this.multiplier = d.multiplier;
    // Rating left on the loaded copy (VR2.0 only; core ignores wear entirely).
    // Hog drain (part 5a §4) is per-tick flag keys `<loadGen>_<card>_<boundary>`, subtracted the same way.
    const hog = vr2 ? Object.entries(this.parent?.flags?.sr2e?.hogWear ?? {}).filter(([k]) => k.startsWith(`${this.loadGen}_`))
      .reduce((n, [, v]) => n + (Number(v) || 0), 0) : 0;
    const worn = vr2 ? (this.wearEvents ?? []).filter(e => e.startsWith(`${this.loadGen}:`)).length + hog : 0;
    // Evaluate's run-end decay (p.97), derived from receipts; applies in both rulesets (part 5a §7).
    this.degradation = evaluateDegradation(this.parent?.flags?.sr2e ?? {});
    this.effectiveRating = Math.max(0, this.rating - worn - this.degradation);
    // The utility it is (one identity for combat, allow-lists, pricing, programming; plan 5b §0).
    this.utility = d.utility;
    // Utility Options (plan 5b §1): rebuilt every prepare; empty with the setting off (a frame core's: always).
    const opts = { active: d.activeOpts, inert: d.inertOpts };
    this.activeOpts = opts.active;
    this.inertOpts = opts.inert;
    // Program memory size = Rating² × Multiplier (same in both rulesets); options change it (p.103).
    // A command-set program (part 6c) has no rating: its rolled size is both — assigned in both directions.
    this.size = this.commandSet ? this.csSize : d.size;
    this.designSize = this.commandSet ? this.csSize : d.designSize;
    // Part 6a-1: a frame core's checks, capacity, Initiative, written state and active load — derived, never stored.
    this.isCore = vr2 && !!this.frameCore?.kind;
    if (this.isCore) {
      const recs = this.parent?.effects ? eventsOf(this.parent) : [];
      this.coreProblems = coreProblems({ rating: this.rating, frameCore: this.frameCore, activeOpts: opts.active });
      this.capacity = programCapacity(this.rating, this.frameCore);
      this.initiative = frameInitiative(this.rating, this.frameCore);
      this.coreWritten = this.parent ? coreWritten(recs, designOf(this.parent)) : false;
      this.activeLoad = activeLoad(recs, { design: this.parent ? designOf(this.parent) : null, capacity: this.capacity, written: this.coreWritten });
      this.frameSize = frameActualSize(this.size, this.activeLoad?.copies ?? [], { vr2, optionsOn: utilityOptionsOn() });
    }
    // Cost: core book is a flat Size × 100 (p.174–177); VR2.0 tiers the price
    // multiplier by rating (Program Prices Table, p.107). try/catch: data prep
    // can run before settings are registered (default to the core formula).
    // Shared derivation — the ruleset is read HERE and passed in, because the rules
    // module is Foundry-free and must not touch game.settings itself.
    this.cost = derivedItemCost({ type: "program", rating: this.rating,
                                  multiplier: this.multiplier,
                                  category: this.category, activeOpts: opts.active, objectCodeOnly: this.objectCodeOnly }, { vr2 });
  }
}

/**
 * Data model for Physical Adept Powers.
 */
export class AdeptPowerData extends SR2EDataModel {
  static defineSchema() {
    const fields = foundry.data.fields;
    return {
      citation: SR2EDataModel.citationField(),
      pointCost: new fields.NumberField({ required: true, initial: 0.25, min: 0 }),
      level: new fields.NumberField({ integer: true, initial: 1, min: 1 }),
      maxLevel: new fields.NumberField({ integer: true, initial: 1, min: 1 }),
      description: new fields.HTMLField({ initial: "" }),
      // Effects provided by this power. Values are PER LEVEL — the derived-data
      // pipeline multiplies by system.level (Increased Reaction +1/level,
      // Improved Physical Attributes +1/level, Increased Reflexes +1 die/level).
      attributeMods: new fields.SchemaField({
        body: new fields.NumberField({ integer: true, initial: 0 }),
        quickness: new fields.NumberField({ integer: true, initial: 0 }),
        strength: new fields.NumberField({ integer: true, initial: 0 }),
        reaction: new fields.NumberField({ integer: true, initial: 0 }),
        initiativeDice: new fields.NumberField({ integer: true, initial: 0 })
      }),
      // Improved Ability boosts one named Active Skill by +1 die per level
      // (SR2E p.125). The skill name is matched on the Skills tab.
      improvedSkill: new fields.StringField({ initial: "" }),
      // Sourcebook powers (docs/archive/plans/PLAN-sourcebook-adept-powers.md): Attribute Boost's attribute and Enhanced Centering's
      // one category (or Special Skill), Grimoire p.34. blank:true — "" is "not chosen yet" (the StringField blank trap).
      boostAttribute: new fields.StringField({ initial: "", blank: true, choices: ["", "body", "quickness", "strength"] }),
      centeringCategory: new fields.StringField({ initial: "", blank: true,
        choices: ["", "build_repair", "combat", "knowledge", "language", "magical", "social", "technical", "vehicle", "special"] }),
      centeringSkill: new fields.StringField({ initial: "" }),
      notes: new fields.StringField({ initial: "" })
    };
  }

  /**
   * Get total power point cost (cost per level * level).
   */
  get totalCost() {
    return this.pointCost * this.level;
  }

  /**
   * The power's cost by the book (SR2E p.125–126): the owning character's (CharacterData.adeptPowerCosts), else the
   * table's where it needs no character, else null ("depends on the character": Increased Reaction, Improved
   * Physical Attributes, Improved Ability).
   */
  get powerCost() {
    const item = this.parent, actorCosts = item?.parent?.system?.adeptPowerCosts;
    if (actorCosts && item.id in actorCosts) return actorCosts[item.id];
    const key = adeptPowerKey(item ?? {});
    if (adeptCostNeedsActor(key)) return null;
    return adeptPowerCost({ pointCost: this.pointCost, level: this.level, improvedSkill: this.improvedSkill, name: item?.name }, 6,
      { key: key ?? "", centeringCategory: this.centeringCategory });
  }
  /** For the item sheet: the cost, or why it has none yet. */
  get powerCostLabel() {
    const c = this.powerCost;
    return c == null ? "depends on the character" : `${c} PP`;
  }
}

/**
 * Data model for Contacts.
 */
export class ContactData extends SR2EDataModel {
  static defineSchema() {
    const fields = foundry.data.fields;
    return {
      citation: SR2EDataModel.citationField(),
      // Relationship tiers follow the SR Companion: Contact / Buddy / Friend For
      // Life (rising Loyalty), Follower (a hireling/dependent), and Enemy.
      contactType: new fields.StringField({ initial: "contact", choices: {
        contact: "SR2E.Contact.Contact", buddy: "SR2E.Contact.Buddy",
        friend: "SR2E.Contact.Friend", follower: "SR2E.Contact.Follower",
        gang: "SR2E.Contact.Gang", enemy: "SR2E.Contact.Enemy"
      }}),
      // A gang or tribe (SR2E p.44): its 2D6 members, rolled once when bought.
      members: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
      // Followers (SR2E p.44): the five different Archetypes the group is drawn from.
      archetypes: new fields.ArrayField(new fields.StringField({ initial: "" }), { initial: [] }),
      archetype: new fields.StringField({ initial: "" }),
      // For allies, Loyalty (how reliably they come through for you).
      // For enemies, the same column reads as the foe's animosity / grudge.
      loyalty: new fields.NumberField({ integer: true, initial: 1, min: 1, max: 6 }),
      // Connection / Influence: the contact's reach and resources (1-6).
      influence: new fields.NumberField({ integer: true, initial: 1, min: 1, max: 6 }),
      description: new fields.HTMLField({ initial: "" }),
      notes: new fields.StringField({ initial: "" })
    };
  }
}

/**
 * Data model for Lifestyles.
 */
export class LifestyleData extends SR2EDataModel {
  static defineSchema() {
    const fields = foundry.data.fields;
    return {
      citation: SR2EDataModel.citationField(),
      level: new fields.StringField({ initial: "low", choices: {
        streets: "SR2E.Lifestyle.Streets", squatter: "SR2E.Lifestyle.Squatter",
        low: "SR2E.Lifestyle.Low", middle: "SR2E.Lifestyle.Middle",
        high: "SR2E.Lifestyle.High", luxury: "SR2E.Lifestyle.Luxury"
      }}),
      // User-editable: the book cost for the level is only a default. It is NOT
      // overwritten in prepareDerivedData so custom lifestyles keep their cost.
      monthlyCost: new fields.NumberField({ initial: 1000, min: 0 }),
      monthsPaid: new fields.NumberField({ integer: true, initial: 1, min: 0 }),
      description: new fields.HTMLField({ initial: "" }),
      notes: new fields.StringField({ initial: "" })
    };
  }
}

/**
 * Data model for Ammunition.
 *
 * Ammo behaviour (SR2E p.93–94):
 *   damageModifier - added to the weapon's Damage Power on attack
 *                    (explosive +1, gel −2, …)
 *   damageType     - overrides the damage type when set (gel → stun)
 *   armorCalc      - how the defender's armor is computed on the
 *                    Damage Resistance Test:
 *                      standard       weapon's normal armor type
 *                      half_ballistic ⌊Ballistic ÷ 2⌋ (APDS)
 *                      impact         Impact armor applies (gel)
 *                      flechette      max(2 × Impact, Ballistic);
 *                                     +1 Damage Level if unarmored
 *   armorModifier  - flat adjustment to the computed armor rating
 *                    (negative = armor-piercing; for homebrew rounds)
 */
export class AmmoData extends SR2EDataModel {
  static defineSchema() {
    const fields = foundry.data.fields;
    return {
      citation: SR2EDataModel.citationField(),
      ammoType: new fields.StringField({ initial: "regular" }),
      quantity: new fields.NumberField({ integer: true, initial: 10, min: 0 }),
      // Street Index: black-market price multiplier (street price = cost × SI)
      streetIndex: new fields.NumberField({ initial: 1, min: 0 }),
      damageModifier: new fields.NumberField({ integer: true, initial: 0 }),
      armorModifier: new fields.NumberField({ integer: true, initial: 0 }),
      damageType: new fields.StringField({ initial: "", blank: true, choices: {
        "":       "SR2E.Ammo.DamageTypeWeapon",
        physical: "SR2E.Damage.Physical",
        stun:     "SR2E.Damage.Stun"
      }}),
      armorCalc: new fields.StringField({ initial: "standard", choices: {
        standard:       "SR2E.Ammo.ArmorStandard",
        half_ballistic: "SR2E.Ammo.ArmorHalfBallistic",
        impact:         "SR2E.Ammo.ArmorImpact",
        flechette:      "SR2E.Ammo.ArmorFlechette"
      }}),
      cost: new fields.NumberField({ initial: 0, min: 0 }),
      // What the rounds are made of (silver…); wins over the weapon's own material.
      material: new fields.StringField({ initial: "", blank: true }),
      guided: guidedField(),   // missiles/rockets (R2 p.59): copied into the weapon's clip at reload
      notes: new fields.StringField({ initial: "" })
    };
  }
}

/**
 * Data model for Magical Foci.
 */
export class FocusData extends SR2EDataModel {
  static defineSchema() {
    const fields = foundry.data.fields;
    return {
      citation: SR2EDataModel.citationField(),
      focusType: new fields.StringField({ initial: "spell", choices: {
        spell: "SR2E.Focus.Spell", spirit: "SR2E.Focus.Spirit", power: "SR2E.Focus.Power",
        weapon: "SR2E.Focus.Weapon", spell_lock: "SR2E.Focus.SpellLock"
      }}),
      force: new fields.NumberField({ required: true, integer: true, initial: 1, min: 1 }),
      bondingCost: new fields.NumberField({ integer: true, initial: 1, min: 1 }),
      bonded: new fields.BooleanField({ initial: false }),
      active: new fields.BooleanField({ initial: false }),
      // Weapon focus (focusType "weapon"): the id of the melee weapon item on the
      // same actor this focus is bonded to. Its Reach drives the price and it
      // gains the focus's Force in dice; astral attacks manifest it (SR2E p.126).
      bondedWeaponId: new fields.StringField({ initial: "", blank: true }),
      // ── Spell focus (focusType "spell"), SR2E p.137 ─────────────────────────
      // Two subtypes: a specific focus serves one bound spell; a category focus
      // every spell of one category (docs/archive/plans/PLAN-spell-category-foci.md). The
      // subtype comes from the compendium entry: the sheet edits it only on an
      // unowned item, so an owned focus never changes price or bonding class.
      spellSubtype: new fields.StringField({ initial: "specific", choices: {
        specific: "SR2E.Focus.SubtypeSpecific", category: "SR2E.Focus.SubtypeCategory"
      }}),
      // A category focus's category, fixed at bonding (p.137). "" = not chosen yet.
      spellCategory: new fields.StringField({ initial: "", blank: true, choices: {
        "": "", combat: "Combat", detection: "Detection", health: "Health", illusion: "Illusion", manipulation: "Manipulation"
      }}),
      // "A specific spell focus provides extra dice... associated with ONE
      // SPECIFIC SPELL." The id of that spell item on the same actor. Empty means
      // unbound, which grants nothing — the sheets warn until it is set.
      boundSpellId: new fields.StringField({ initial: "", blank: true }),
      // Dice used this action. "Like Dice Pools, once the Spell Focus dice are
      // used, they are gone until the beginning of the magician's next action."
      // NO `max` here on purpose: the real ceiling is this focus's own `force`,
      // which is dynamic, and NumberField.max is static. Every write path clamps
      // instead (see normalisedFocusSpent + the preUpdateItem hook) — a schema
      // that looks like it validates and doesn't is worse than one that admits it.
      spent: new fields.NumberField({ required: true, integer: true, initial: 0, min: 0 }),
      // Single-use foci (Grimoire fetish foci): a "Spend" button on the magic tab
      // expends the item after enhancing one casting.
      expendable: new fields.BooleanField({ initial: false }),
      // Per-Force nuyen unit cost (SR2E p.249). When > 0, the cost is derived as
      // Force × this; 0 leaves the cost field manually editable (custom foci).
      costPerForce: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
      cost: new fields.NumberField({ initial: 0, min: 0 }),
      notes: new fields.StringField({ initial: "" })
    };
  }

  /** @override */
  prepareDerivedData() {
    // Shared derivation. No bondedWeaponReach here: a weapon focus prices off its
    // bonded weapon, which lives on the ACTOR — CharacterData._applyWeaponFoci runs
    // after this and supplies the Reach.
    // `?? this._source.cost`, not `?? this.cost`: clearing costPerForce (a custom
    // focus going back to a hand-typed price) must reveal the authored price rather
    // than freeze the last Force × rate as though someone had typed it.
    this.cost = derivedItemCost({ type: "focus", force: this.force,
                                  costPerForce: this.costPerForce })
             ?? this._source.cost;

    // Spell-focus derived state, used by the sheets (SR2E p.137). Cleared before
    // the branch: assigning only inside it let a focus re-typed away from "spell"
    // keep showing the unbound ⚠ it earned as one.
    this.remainingFocusDice = 0;
    this._unbound = false;
    this._unboundText = "";
    if (this.focusType === "spell") {
      // Dice still available this action. Clamped rather than subtracted raw:
      // `spent` has no schema max (its ceiling is the dynamic rating), so a
      // document can legitimately arrive with spent > force.
      this.remainingFocusDice = focusRemaining(this);
      // Drives the persistent ⚠ on the character magic tab AND the NPC foci
      // fieldset. An unbound specific focus grants nothing at all, so this must
      // be visible without opening the item. Expendable fetish foci are outside
      // this mechanism entirely and are never "unbound".
      const category = this.spellSubtype === "category";
      this._unbound = !this.expendable && (category ? !this.spellCategory : !this.boundSpellId);
      if (this._unbound) this._unboundText = category ? "no category chosen" : "no spell bound";
    }
  }
}

/**
 * Data model for Vehicle Modifications.
 */
export class VehicleModData extends SR2EDataModel {
  static defineSchema() {
    const fields = foundry.data.fields;
    return {
      citation: SR2EDataModel.citationField(),
      modType: new fields.StringField({ initial: "general" }),
      rating: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
      cost: new fields.NumberField({ initial: 0, min: 0 }),
      // Design-Point cost of this mod as a vehicle-design option (Rigger 2
      // design-from-scratch), evaluated against `rating` by module/rules/vehicle-design.mjs modDesignDP:
      //   dpTable (by rating) > dpPerLevel (×rating) > designPoints (flat).
      // 0 for ¥-priced customizations, which instead add their `cost`.
      designPoints: new fields.NumberField({ initial: 0, min: 0 }),
      dpPerLevel:   new fields.NumberField({ initial: 0, min: 0 }),
      dpTable: new fields.ArrayField(new fields.NumberField({ min: 0 }), { initial: [] }),
      // Cargo Factor consumed from the chassis' Cargo Rating, and kilograms taken
      // from the power plant's Load Rating (Rigger 2 p.115). Same flat/perLevel/
      // table model as the Design-Point fields, evaluated against `rating`.
      cfConsumed:   new fields.NumberField({ initial: 0, min: 0 }),
      cfPerLevel:   new fields.NumberField({ initial: 0, min: 0 }),
      cfTable: new fields.ArrayField(new fields.NumberField({ min: 0 }), { initial: [] }),
      loadReduction: new fields.NumberField({ initial: 0, min: 0 }),
      loadPerLevel:  new fields.NumberField({ initial: 0, min: 0 }),
      loadTable: new fields.ArrayField(new fields.NumberField({ min: 0 }), { initial: [] }),
      // Build-relative values (Rigger 2 p.118–146), ADDED to the flat/per-level/table value above: a formula over
      // R (its rating), B (Body), P (Pilot), C (the chassis' DP), E (the power plant's DP) and K (the build's engine
      // customization DP), with + − × ÷ ^ ( ) and floor()/ceil(). E.g. Drive-by-Wire "C x 1.75 x R", RAM "R^3 x 50",
      // armor Load "B x B x 5 x R" (module/rules/vehicle-design.mjs).
      dpFormula: new fields.StringField({ initial: "", blank: true }),
      cfFormula: new fields.StringField({ initial: "", blank: true }),
      loadFormula: new fields.StringField({ initial: "", blank: true }),
      // Not a design option (p.118–146 "may not be added during the design process": ablative armor, missile mounts…).
      designable: new fields.BooleanField({ initial: true }),
      // In design its ¥ cost is added to the final price instead of Design Points (special tires, p.115 and p.146).
      designNuyen: new fields.BooleanField({ initial: false }),
      // Weapon-mount points: a hardpoint counts 2, a firmpoint 1; their total may not exceed the Body (p.131).
      mountPoints: new fields.NumberField({ initial: 0, min: 0 }),
      // Its printed maximum as a formula (e.g. "3", "2 x B", "B x 10 - B x B"), and its printed restrictions as tokens:
      // only:<categories>, not:<categories>, engine:<engines>, notDrone, minBody:<n>, needsEngineCustom, needsRemote,
      // needsRiggerBase, notWith:<modKeys>, notAircraftUnlessElectric (module/rules/vehicle-design.mjs modProblems).
      maxRating: new fields.StringField({ initial: "", blank: true }),
      // What it does to the vehicle's stats when installed in design (p.120–146), as formulas over R and B:
      // handling / handlingOff (on-/off-road; negative = better), speed, acceleration, signature, economyMult, speedMult.
      // A key may end in @<category> (bike, car, boat, fixedWing, rotor…) or @transport to apply only there; the specific
      // key wins over the plain one. E.g. Drive-by-Wire { handling: "-R", handlingOff: "-R" }.
      effects: new fields.ObjectField({ initial: {} }),
      // Sensor component upgrades (Rigger 2 p.27; docs/archive/plans/PLAN-vehicles-phase2.md 4a.1): { <componentKey>: { added, level } }
      // — a component the rating doesn't include, or magnification levels; written by the customization delivery only.
      components: new fields.ObjectField({ initial: {} }),
      // "levels": one system bought in level batches (turbocharging, armor, drive-by-wire…): its family's effects are
      // worked out once on the total; "" / "instance": independent equipment (docs/archive/plans/PLAN-vehicle-customization.md C2.4).
      stack: new fields.StringField({ initial: "", blank: true }),
      // Customization (plan C1.3 / C3): state "" = ordinary installed equipment, "factory" = already in a production
      // vehicle's printed stats, "parts" / "tested" = bought, not working yet, "done" = installed; choice = e.g.
      // drive-by-wire's +10% split { acceleration, speed, load }.
      custom: new fields.SchemaField({
        state: new fields.StringField({ initial: "", blank: true }),
        choice: new fields.ObjectField({ initial: {} }),
        // Customization Specifications (Rigger 2 p.119–146; plan C2.2). `formulas`: partsCost, tn, baseTime, cf, load
        // (cf/load absent = as in design, "0" = none), each optionally per vehicle trait as "key@trait" (bike, car,
        // drone, transport, tractor, truck, zeppelin, electricAircraft…), over R R0 R1 B P C E EDP EY V N H HO A0 A1 S0 S.
        customizable: new fields.BooleanField({ initial: true }),
        formulas: new fields.ObjectField({ initial: {} }),
        // Availability / Street Index per rating (row i = rating i+1; one row = every rating); restricted: "" |
        // "military" | "unavailable" (no Street Index: not on the street).
        market: new fields.ArrayField(new fields.ObjectField(), { initial: [] }),
        // { basis: "rating" | "stat:<key>", value (formula), round: "down" | "up", minOneLevel } — on the family total.
        max: new fields.ObjectField({ initial: {} }),
        procedure: new fields.StringField({ initial: "test", blank: true }),   // "test" | "fixed" (ablative armor)
        fixedHours: new fields.NumberField({ initial: 0, min: 0 }),
        skills: new fields.ArrayField(new fields.StringField(), { initial: [] }),   // vehicleBR, computerBR, electronicsBR…
        combine: new fields.StringField({ initial: "lowest", blank: true }),        // ruling 10; "sum" (drive-by-wire p.124)
        equipment: new fields.StringField({ initial: "", blank: true }),
        pageCust: new fields.StringField({ initial: "", blank: true }),
        // The purchase that brought it (plan C3.2): { id, payer (uuid or "" = no charge), amount }; the passed
        // Installation Test (C3.4): { id, by, results [{skill, successes}], ok, hours, unit, spec {levels, choice, tn, baseTime, R0} }.
        receipt: new fields.ObjectField({ initial: {} }),
        attempt: new fields.ObjectField({ initial: {} }),
        // Multi-skill tests (Rigger 2 p.14): the attempt in progress (`partialId`) and its kept passes, keyed by attempt
        // so a new attempt never merges into an old one: partial.<id> = { spec, passed {skill: successes} }.
        partialId: new fields.StringField({ initial: "", blank: true }),
        partial: new fields.ObjectField({ initial: {} }),
        // Durable failure records, keyed by test message: { worker (uuid), skill, rating } — the retry penalty source.
        brFails: new fields.ObjectField({ initial: {} })
      }),
      restrictions: new fields.ArrayField(new fields.StringField(), { initial: [] }),
      // A stable identity for rules that name a mod (drive-by-wire, rigger adaptation, autonav).
      modKey: new fields.StringField({ initial: "", blank: true }),
      installed: new fields.BooleanField({ initial: false }),
      notes: new fields.StringField({ initial: "" })
    };
  }
}

/**
 * Data model for Metatype / Race items.
 * Drag one of these onto a character sheet to set their race and apply
 * racial attribute modifiers and maximums.
 */
export class RaceData extends SR2EDataModel {
  static defineSchema() {
    const fields = foundry.data.fields;
    return {
      citation: SR2EDataModel.citationField(),
      // The canonical race key used to look up CONFIG.SR2E.racialModifiers etc.
      // Storing it here lets you override defaults per-item if needed.
      raceKey: new fields.StringField({ required: true, initial: "human", choices: {
        human: "SR2E.Races.Human",
        dwarf: "SR2E.Races.Dwarf",
        elf: "SR2E.Races.Elf",
        ork: "SR2E.Races.Ork",
        troll: "SR2E.Races.Troll",
        shapeshifter: "SR2E.Races.Shapeshifter"
      }}),
      // Shapeshifter species (Companion p.36) — blank for the metatypes.
      species: new fields.StringField({ initial: "", blank: true, choices: SPECIES_CHOICES }),

      // Racial attribute modifiers (additive bonuses to base attributes)
      attributeMods: new fields.SchemaField({
        body:         new fields.NumberField({ required: true, integer: true, initial: 0 }),
        quickness:    new fields.NumberField({ required: true, integer: true, initial: 0 }),
        strength:     new fields.NumberField({ required: true, integer: true, initial: 0 }),
        charisma:     new fields.NumberField({ required: true, integer: true, initial: 0 }),
        intelligence: new fields.NumberField({ required: true, integer: true, initial: 0 }),
        willpower:    new fields.NumberField({ required: true, integer: true, initial: 0 })
      }),

      // Racial attribute maximums
      attributeMaximums: new fields.SchemaField({
        body:         new fields.NumberField({ required: true, integer: true, initial: 6, min: 1 }),
        quickness:    new fields.NumberField({ required: true, integer: true, initial: 6, min: 1 }),
        strength:     new fields.NumberField({ required: true, integer: true, initial: 6, min: 1 }),
        charisma:     new fields.NumberField({ required: true, integer: true, initial: 6, min: 1 }),
        intelligence: new fields.NumberField({ required: true, integer: true, initial: 6, min: 1 }),
        willpower:    new fields.NumberField({ required: true, integer: true, initial: 6, min: 1 }),
        essence:      new fields.NumberField({ required: true, initial: 6, min: 0 }),
        magic:        new fields.NumberField({ required: true, integer: true, initial: 6, min: 0 }),
        reaction:     new fields.NumberField({ required: true, integer: true, initial: 6, min: 1 })
      }),

      // Special racial abilities (e.g. low_light_vision, thermographic_vision, dermal_armor, reach_1)
      specialAbilities: new fields.ArrayField(
        new fields.StringField({ initial: "" })
      ),

      // Karma cost to select this race during character creation (default 0 for humans)
      karmaCost: new fields.NumberField({ required: true, integer: true, initial: 0, min: 0 }),

      // Flavour / rulebook text
      description: new fields.HTMLField({ initial: "" })
    };
  }
}

/**
 * Magical Tradition item.
 * Drag one of these onto a character sheet to set their magic type and
 * tradition (e.g. "Hermetic Full Magician", "Shamanic Adept", "Physical Adept").
 * The Type and Tradition fields on the magic tab are locked to this item —
 * drop a new tradition to change, or use the clear button to remove.
 */
export class TraditionData extends SR2EDataModel {
  static defineSchema() {
    const fields = foundry.data.fields;
    return {
      citation: SR2EDataModel.citationField(),
      // Which magic archetype this tradition represents
      magicType: new fields.StringField({ required: true, initial: "full_magician", choices: {
        full_magician:   "SR2E.Magic.FullMagician",
        physical_adept:  "SR2E.Magic.PhysicalAdept",
        shamanic_adept:  "SR2E.Magic.ShamanicAdept",
        magical_adept:   "SR2E.Magic.MagicalAdept"
      }}),

      // Philosophical tradition (none = not applicable, e.g. Physical Adept)
      tradition: new fields.StringField({ required: true, initial: "none", choices: {
        none:     "SR2E.Magic.None",
        hermetic: "SR2E.Magic.Hermetic",
        shamanic: "SR2E.Magic.Shamanic"
      }}),

      // Which magical skill(s) this tradition grants access to.
      // "both"      = Full Magician or Shamanic Adept (Sorcery + Conjuring)
      // "sorcery"   = Magical Adept (Sorcerer)
      // "conjuring" = Magical Adept (Conjurer)
      // "none"      = Physical Adept (no magical skills)
      skill: new fields.StringField({ required: true, initial: "both", choices: {
        none:      "SR2E.Magic.SkillNone",
        sorcery:   "SR2E.Magic.SkillSorcery",
        conjuring: "SR2E.Magic.SkillConjuring",
        both:      "SR2E.Magic.SkillBoth"
      }}),

      // Flavour / rulebook text
      description: new fields.HTMLField({ initial: "" })
    };
  }
}

/**
 * Quality (Edge or Flaw) — an optional character trait with a build-point
 * value (SR Companion p.21; Rigger 2 p.14-15). Edges have a positive value
 * (they cost points), Flaws a negative value (they grant points). Some are
 * tiered (e.g. Sensitive Neural Structure -2 / -4); store the chosen value and
 * describe the tiers in notes. Effects are descriptive — not auto-applied.
 */
export class QualityData extends SR2EDataModel {
  static defineSchema() {
    const fields = foundry.data.fields;
    return {
      citation: SR2EDataModel.citationField(),
      kind: new fields.StringField({ initial: "flaw", choices: {
        edge: "SR2E.Quality.Edge", flaw: "SR2E.Quality.Flaw"
      }}),
      category: new fields.StringField({ initial: "other", choices: {
        attribute: "SR2E.Quality.Attribute", skill: "SR2E.Quality.Skill",
        physical: "SR2E.Quality.Physical", mental: "SR2E.Quality.Mental",
        social: "SR2E.Quality.Social", magical: "SR2E.Quality.Magical",
        other: "SR2E.Quality.Other"
      }}),
      // Build-point value: positive for Edges, negative for Flaws.
      pointValue: new fields.NumberField({ integer: true, initial: 0 }),

      // Which Attribute this quality acts on. Blank for the vast majority.
      // Essence/Reaction/Magic are excluded: "The bonus Attribute Point can be
      // added to any Attribute except Essence, Reaction or Magic" (Companion,
      // Attribute Edges) — and Reaction is derived here anyway.
      attribute: new fields.StringField({ initial: "", blank: true, choices: {
        "": "SR2E.Quality.NoAttribute",
        body: "SR2E.Attributes.Body", quickness: "SR2E.Attributes.Quickness",
        strength: "SR2E.Attributes.Strength", charisma: "SR2E.Attributes.Charisma",
        intelligence: "SR2E.Attributes.Intelligence", willpower: "SR2E.Attributes.Willpower"
      }}),
      // Bonus Attribute Point (Companion, Value 1 each): raises the RATING of
      // `attribute`. Counts as part of the NATURAL attribute — the book bounds it
      // by the racial maximum, and a bonus in `mod` would escape that clamp. Max 5
      // by the book; not enforced, because the same paragraph lets the GM allow
      // more (this system warns rather than blocks — cf. the Body Index cap).
      attributeBonus: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
      // Exceptional Attribute (Companion, Value 2 each): raises the racial MAXIMUM
      // of `attribute` by 1. "Exceptional Attribute simply raises the maximum — it
      // does not increase the character's actual Attribute Rating to the new
      // maximum. To do that, players must take bonus Attribute Points."
      maximumBonus: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
      // Automated effect (Rigger 2 p.14–16): set by the content packs; copies without it
      // resolve through their compendium source (`qualityRule`). blank:true or every
      // existing quality goes invalid.
      rule: new fields.StringField({ initial: "", blank: true, choices: {
        "": "SR2E.Quality.NoRule",
        ...Object.fromEntries(QUALITY_RULES.map(r => [r, `SR2E.Quality.Rule.${r}`]))
      }}),

      source: new fields.StringField({ initial: "" }),
      notes: new fields.HTMLField({ initial: "" })
    };
  }

  prepareDerivedData() {
    this.qualityRule = qualityRule(this.rule, sourceOf(this.parent));
  }

  /** Signed value as a display string, e.g. "+2" / "-3". */
  get signedValue() {
    const v = this.pointValue;
    return v > 0 ? `+${v}` : `${v}`;
  }
}

/**
 * A closed-circuit simsense system (Rigger 2 p.77–80; docs/archive/plans/PLAN-vehicles-phase2.md 5d). A HARDWIRED remote-control
 * network (rc-net treats it as a deck: `rcNet` in its flags; no Signal Interception, MIJI or Signal Monitors, p.79).
 * Its Security Value = Technical Rating + Vigilance Code (p.78–79).
 */
export class CcssData extends SR2EDataModel {
  static defineSchema() {
    const fields = foundry.data.fields;
    return {
      citation: SR2EDataModel.citationField(),
      // The deck rating drone commands are limited by (p.77: "the rating of the rigger's remote control deck").
      rating: new fields.NumberField({ integer: true, initial: 4, min: 1, max: 12 }),
      technicalRating: new fields.NumberField({ integer: true, initial: 4, min: 1, max: 10 }),
      vigilance: new fields.StringField({ initial: "green", choices: ["blue", "green", "amber", "red"] }),
      // Encrypted communications (p.80; Amber and Red always): an intruder must defeat it (access step 3).
      encrypted: new fields.BooleanField({ initial: false }),
      // Its radio decryption system (p.77: commonly rated at the Security Level), for intercepted radio only; 0 = none.
      decryptionRating: new fields.NumberField({ integer: true, initial: 0, min: 0, max: 12 }),
      protocol: new fields.StringField({ initial: "", blank: true }),
      onAlert: new fields.BooleanField({ initial: false }),   // the system is on alert (Rigger Perception −2, p.78)
      components: new fields.ArrayField(new fields.SchemaField({
        id: new fields.StringField({ required: true, blank: false }),
        name: new fields.StringField({ initial: "", blank: true }),
        kind: new fields.StringField({ initial: "room", choices: ["room", "corridor", "device"] }),
        size: new fields.NumberField({ initial: 0, min: 0 }),   // room m² / corridor m (p.78 limits); devices 0
        // What the rigger operates there once jumped in (p.78: doors, climate control, gun ports, gas vents…).
        devices: new fields.StringField({ initial: "", blank: true })
      })),
      notes: new fields.StringField({ initial: "", blank: true })
    };
  }
}
