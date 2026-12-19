import { armStrength, liveMod } from "../rules/vehicle-ops-rules.mjs";
import { reducedBonus, NO_BONUS_TN } from "../rules/vehicle-subsystem-rules.mjs";
import { VEHICLE_POINTS } from "../rules/vehicle-combat-rules.mjs";
import { permanentStress, rigBonuses, isVehicleSkillName } from "../rules/vehicle-r2-rules.mjs";
import { isRigger2, r2Option } from "../vehicle-mode.mjs";
import { fuelGradeEffects } from "../rules/vehicle-fuel-rules.mjs";
import { subsystemState, applySubsystemEffects } from "../rules/vehicle-subsystem-rules.mjs";
import { SR2EDataModel } from "./base-data.mjs";
import { qualityEffects } from "../rules/quality-rules.mjs";
import { SPECIES_CHOICES, characterForm, inAnimalForm, adeptPowersWork, activeFormOf, shapeshifterAstral, humanFormMod } from "../rules/shapeshift-rules.mjs";
import { limbModel, forLimbRules, sourceOf } from "../rules/limb-rules.mjs";
import { limbStats, limbEssence, lacingArmor, NEUTRAL_LIMBS } from "../rules/limb-stats.mjs";
import { skinBody } from "../rules/cyberdamage-rules.mjs";
import { liveOutcomes, foldPermLoss } from "../rules/permanent-damage-rules.mjs";
import { bioFunctions } from "../rules/bioware-damage-rules.mjs";
import { foldMbw, wareLevel, complicationDice, COMPLICATION_TN } from "../rules/mbw-rules.mjs";
import { eventsOf } from "../claims.mjs";
import { vehicleCapacity } from "../rules/vehicle-design.mjs";
import { vehicleEffective } from "../rules/vehicle-workshop-rules.mjs";
import { mountUse } from "../rules/vehicle-mounts-r2.mjs";
import { isDroneSystem, autosoftRatings } from "../rules/drone-rules.mjs";
import { npcDerived, npcThreat } from "../rules/npc-rules.mjs";
import { claimId } from "../rules/claim-rules.mjs";
import { programmingState } from "../programming.mjs";
import { foldDeck, programKey, liveOpen, restoreState } from "../rules/vr2ic-rules.mjs";
import { foldCym, cymWillpower, band, cymSocial, magicSurcharge, perPoint, overflowMax, lostInDetails } from "../rules/cym-rules.mjs";
import { isReflexEnhancer, socialModifiers, wareRule, physicalLimbs, sourcesOf, fullCyberlimbs, muscleFactor, pumpEfficiency, cyberPositions, MUSCLE } from "../rules/ware-rules.mjs";
import { isVR2, variableLTGOn, multipleImprovementsOn } from "../vr2-mode.mjs";
import { frameAttrLosses, coreDinabLeft, skCondition } from "../rules/vr2-frames.mjs";
import { shifted } from "../rules/vr2-grids.mjs";
import { effectChanges, changeIsAdd } from "../effects-compat.mjs";
import { elementalHolderOf } from "../elementals.mjs";
import { substancesOf, workingImplant, drugsInForce } from "../drugs.mjs";
import { vr2HackingPool, astralCombatPool, totalWoundPenalty, compensatedWoundPenalty, overstressPenalty, mpcpMaxRating, MPCP_OVERLOAD_TN, personaAttribute, icReactionBase, alertAdjustedRating, astralReaction, skillsoftMemory, skillwireCapacity, wornArmorTotals, heavyArmorPoolPenalty, reactionBase, unarmedDamageCode, derivedItemCost, naturalAttribute, spiritAttributes, languageSkillRatings, karmaPoolCapacity, karmaPoolAvailable, improvedAbilitySkill, cappedImprovedAbilityDice, adeptPowerBudget, adeptPowerKey, combatSenseDice, icInitiativeDice, icClass, secondhandDead, taskPoolParts, racialProfile, encephalonIntelligence, vr2PoolIntelligence, carrySpent } from "../rules/sr2e-rules.mjs";

/**
 * VR2.0 ASIST settings shared by a gear cyberdeck, a cranial deck and the actor's
 * manual fallback (VR2.0 p.85): hot / cool / tortoise, a deck with no manual
 * controls (DNI only), and an ICCM filter. Inert in the core-book Matrix.
 */

/**
 * VR2.0: a program that can't be used (part 2's crash flag, part 3's crash record for its
 * CURRENT load, or corruption of its key on the active deck; docs/archive/plans/PLAN-vr2-part3.md §2).
 */
export function programUnusable(actor, item) {
  if (item?.system?.crashed) return true;
  // Being written (VR2.0 programming, plan 5b §4): not a program yet.
  if (programmingState(item).unfinished) return true;
  const gen = item?.system?.loadGen ?? 0;
  const crashed = eventsOf(actor).some(e => e.type === "crash" && String(e.key).startsWith("vr2:") && e.programId === item.id && e.loadGen === gen);
  if (crashed) return true;
  // A one-shot copy (VR2.0 p.104) that fired is gone until Swap Memory: its use claim is the record (plan 5b §3).
  if (item?.system?.activeOpts?.some(o => o.kind === "oneShot") && actor?.effects?.has(claimId(`oneshot:${item.id}:${gen}`))) return true;
  const deck = actor?.system?.vr2Deck;
  return !!deck?.corrupted?.has(programKey({ source: item._stats?.compendiumSource ?? item.flags?.core?.sourceId, name: item.name }));
}
export function deckModeFields() {
  const fields = foundry.data.fields;
  return {
    deckMode: new fields.StringField({ initial: "hot", choices: { hot: "hot", cool: "cool", tortoise: "tortoise" } }),
    dniOnly: new fields.BooleanField({ initial: false }),
    iccm: new fields.BooleanField({ initial: false }),
    // VR2.0 part 7c: a satlink interface and its dish (p.88, p.30).
    satlink: new fields.BooleanField({ initial: false }),
    satDish: new fields.StringField({ initial: "standard", blank: false, choices: { standard: "Standard portable", large: "Large portable (−1 TN)", fixed: "Fixed-base earth station (−2 TN)", temporary: "Temporary (spray polymer)" } })
  };
}

/**
 * Data model for Shadowrun 2E Player Characters.
 */
/**
 * Forced withdrawal behaves as "a persistent Moderate mental wound … his/her
 * minimum Damage Level" (Shadowtech p.88): the Stun column counts as at least
 * 3 boxes for the Injury Modifier (and so Initiative) while any drug is in it.
 */
function withdrawalStun(system) {
  const stun = system.conditionMonitor.stun.value;
  return substancesOf(system.parent).penalty === "withdrawal" ? Math.max(stun, 3) : stun;
}

/**
 * Set a dice pool's maximum, keeping the dice already spent (a first max of 0 = nothing spent yet).
 * pool.bonus = Active Effect contributions (e.g. Combat Sense).
 */
function applyPoolMax(pool, newMax) {
  if (!pool) return;
  const total = Math.max(0, newMax + (pool.bonus ?? 0));
  const spent = pool.max > 0 ? Math.max(0, pool.max - pool.value) : 0;
  pool.max = total;
  pool.value = Math.max(0, total - spent);
}

/**
 * A Mechanical Arms vehicle mod (R2 p.145): its rule flag, else (an item imported before the flag) its name. Mods carry no
 * other identity; `rule` is the house convention for the few items rules key on.
 */
const isMechanicalArms = (item) => item?.flags?.sr2e?.rule === "mechanical-arms" || /^mechanical arms?$/i.test(String(item?.name ?? "").trim());

export class CharacterData extends SR2EDataModel {
  static defineSchema() {
    const fields = foundry.data.fields;
    return {
      // --- BIOGRAPHY ---
      // The actor NAME is the street handle — Foundry pushes it to tokens, the
      // sidebar and chat cards, which is what the table should see. The legal
      // name is the optional secondary field, blank for most runners (and for
      // any who would rather nobody had it written down).
      realName: new fields.StringField({ initial: "" }),
      biography: new fields.HTMLField({ initial: "" }),
      notes: new fields.HTMLField({ initial: "" }),

      // --- RACE ---
      // Set by dragging a race item from the Metatypes compendium onto the sheet.
      // Racial modifiers and maximums are always read from CONFIG.SR2E.racialModifiers
      // and CONFIG.SR2E.racialMaximums using this key — no per-actor overrides needed
      // for the standard five metatypes.
      race: new fields.StringField({ required: true, initial: "human" }),
      // Shapeshifter (Companion pp.36–38): race "shapeshifter" + a species. The form picks the attribute
      // modifiers; `bane` is the substance it's allergic and vulnerable to (silver).
      // A metavariant (Companion p.39–44): the race item's own modifiers and abilities, copied at the drop. Absent unless
      // `name` is set AND `base` equals `race` (racialProfile), so a race changed any other way never keeps them.
      metavariant: new fields.SchemaField({
        name: new fields.StringField({ initial: "", blank: true }),
        source: new fields.StringField({ initial: "", blank: true }),
        book: new fields.StringField({ initial: "", blank: true }),
        base: new fields.StringField({ initial: "", blank: true }),
        attributeMods: new fields.SchemaField(Object.fromEntries(["body", "quickness", "strength", "charisma", "intelligence", "willpower"]
          .map(a => [a, new fields.NumberField({ required: true, integer: true, initial: 0 })]))),
        abilities: new fields.ArrayField(new fields.StringField({ blank: false }), { initial: [] })
      }),
      shapeshifter: new fields.SchemaField({
        species: new fields.StringField({ initial: "", blank: true, choices: SPECIES_CHOICES }),
        form: new fields.StringField({ initial: "human", choices: { human: "SR2E.Shapeshift.FormHuman", animal: "SR2E.Shapeshift.FormAnimal" } }),
        bane: new fields.StringField({ initial: "silver", blank: true }),
        humanImg: new fields.StringField({ initial: "", blank: true }),
        animalImg: new fields.StringField({ initial: "", blank: true })
      }),

      // --- PHYSICAL ATTRIBUTES ---
      body: SR2EDataModel.attributeField(3),
      quickness: SR2EDataModel.attributeField(3),
      strength: SR2EDataModel.attributeField(3),

      // --- MENTAL ATTRIBUTES ---
      charisma: SR2EDataModel.attributeField(3),
      intelligence: SR2EDataModel.attributeField(3),
      willpower: SR2EDataModel.attributeField(3),

      // --- SPECIAL ATTRIBUTES ---
      essence: new fields.SchemaField({
        value: new fields.NumberField({ required: true, initial: 6.0, min: 0, max: 6 }),
        max: new fields.NumberField({ required: true, initial: 6.0, min: 0, max: 6 }),
        // Cybermancy (Phase 6): the unclamped Essence, derived; manualSigned is authored.
        signed: new fields.NumberField({ required: false, nullable: true, initial: null }),
        manualSigned: new fields.NumberField({ required: false, nullable: true, initial: null })
      }),
      // Body Index (Shadowtech FASA7110 p.6): Σ effective Body Cost of installed
      // bioware. Both fields are derived every prepare (value from bioware, max
      // from natural Body) — declared here because strict TypeDataModels reject
      // assigning undeclared props during derivation.
      bodyIndex: new fields.SchemaField({
        value: new fields.NumberField({ required: true, initial: 0, min: 0 }),
        max: new fields.NumberField({ required: true, integer: true, initial: 0, min: 0 })
      }),
      magic: new fields.SchemaField({
        value: new fields.NumberField({ required: true, integer: true, initial: 0, min: 0 }),
        max: new fields.NumberField({ required: true, integer: true, initial: 0, min: 0 }),
        tradition: new fields.StringField({ initial: "none", choices: {
          none: "SR2E.Magic.None", hermetic: "SR2E.Magic.Hermetic", shamanic: "SR2E.Magic.Shamanic"
        }}),
        type: new fields.StringField({ initial: "none", choices: {
          none: "SR2E.Magic.TypeNone", full_magician: "SR2E.Magic.FullMagician",
          physical_adept: "SR2E.Magic.PhysicalAdept", shamanic_adept: "SR2E.Magic.ShamanicAdept",
          magical_adept: "SR2E.Magic.MagicalAdept"
        }}),
        skill: new fields.StringField({ initial: "none", choices: {
          none:      "SR2E.Magic.SkillNone",
          sorcery:   "SR2E.Magic.SkillSorcery",
          conjuring: "SR2E.Magic.SkillConjuring",
          both:      "SR2E.Magic.SkillBoth"
        }}),
        totem: new fields.StringField({ initial: "" }),
        initiateGrade: new fields.NumberField({ required: true, integer: true, initial: 0, min: 0 }),
        // Metamagic techniques learned (one per initiate Grade); keys from
        // CONFIG.SR2E.metamagic. Recorded on the magic tab.
        metamagic: new fields.ArrayField(new fields.StringField()),
        // The non-magical skill an initiate uses to Center (Grimoire p.43) — the
        // skill rolled to reduce drain. Matched by name against the actor's skills.
        centeringSkill: new fields.StringField({ initial: "" })
      }),
      reaction: new fields.SchemaField({
        base: new fields.NumberField({ required: true, integer: true, initial: 3, min: 0 }),
        mod: new fields.NumberField({ required: true, integer: true, initial: 0 }),
        value: new fields.NumberField({ required: true, integer: true, initial: 3, min: 0 })
      }),

      // --- CONDITION MONITORS ---
      conditionMonitor: new fields.SchemaField({
        physical: SR2EDataModel.conditionMonitorField(),
        stun: SR2EDataModel.conditionMonitorField(),
        overflow: new fields.NumberField({ required: true, integer: true, initial: 0, min: 0 })
      }),

      // --- DICE POOLS ---
      // Note: the Karma Pool is NOT a dice pool — it lives at system.karma.pool
      // and is spent via the karma actions on success-test chat cards.
      dicePools: new fields.SchemaField({
        combat: SR2EDataModel.resourceField(0, 0),
        hacking: SR2EDataModel.resourceField(0, 0),
        magic: SR2EDataModel.resourceField(0, 0),
        control: SR2EDataModel.resourceField(0, 0),
        // Task Pool (Rigger 2 p.16; Shadowtech pp.23, 49): encephalon / cerebral booster, under Rigger 2 (5a.0).
        task: SR2EDataModel.resourceField(0, 0),
        // Astral Combat Pool (SR2E p.147): usable only while astrally active.
        astral: SR2EDataModel.resourceField(0, 0),
        spellDefense: new fields.NumberField({ required: true, integer: true, initial: 0, min: 0 }),
        // Shielding (Grimoire p.45): free bonus spell-defense dice = initiate grade,
        // granted alongside any Magic Pool dice and returned to neither on clear.
        shieldingBonus: new fields.NumberField({ required: true, integer: true, initial: 0, min: 0 }),
        // An elemental's Aid Sorcery dice held as Spell Defense (SR2E p.141): a
        // RESERVATION tied to that elemental's current aid service. Force is
        // spent only when the dice are used; clearing or refreshing drops it free.
        spellDefenseAid: new fields.NumberField({ required: true, integer: true, initial: 0, min: 0 }),
        spellDefenseAidSpirit: new fields.StringField({ required: true, initial: "", blank: true }),
        spellDefenseAidInstance: new fields.StringField({ required: true, initial: "", blank: true })
      }),

      // --- INITIATIVE ---
      initiative: new fields.SchemaField({
        base: new fields.NumberField({ required: true, integer: true, initial: 3, min: 0 }),
        dice: new fields.NumberField({ required: true, integer: true, initial: 1, min: 1, max: 5 }),
        mod: new fields.NumberField({ required: true, integer: true, initial: 0 }),
        value: new fields.NumberField({ required: true, integer: true, initial: 3, min: 0 }),
        passes: new fields.NumberField({ required: true, integer: true, initial: 1, min: 1 })
      }),

      // --- MOVEMENT ---
      movement: new fields.SchemaField({
        walk: new fields.NumberField({ required: true, integer: true, initial: 3, min: 0 }),
        run: new fields.NumberField({ required: true, integer: true, initial: 9, min: 0 })
      }),

      // --- ARMOR ---
      armor: new fields.SchemaField({
        ballistic: new fields.NumberField({ required: true, integer: true, initial: 0, min: 0 }),
        impact: new fields.NumberField({ required: true, integer: true, initial: 0, min: 0 })
      }),

      // --- KARMA (SR2E p.191) ---
      // `pool` is DELIBERATELY not a field. Capacity is one-tenth of Karma
      // earned (round up) less what has been permanently burned, and
      // availability subtracts this encounter's spending — both are computed in
      // prepareDerivedData. Storing the pool is what let it drift from the rule
      // and made a refresh indistinguishable from resurrecting spent Karma.
      karma: new fields.SchemaField({
        current: new fields.NumberField({ required: true, integer: true, initial: 0, min: 0 }),
        total: new fields.NumberField({ required: true, integer: true, initial: 0, min: 0 }),
        // Capacity permanently expended: successes bought, and points gifted to
        // the Team Karma Pool. Never reset by a refresh.
        burned: new fields.NumberField({ required: true, integer: true, initial: 0, min: 0 }),
        // Personal points used this encounter. Cleared by refreshDicePools.
        spent: new fields.NumberField({ required: true, integer: true, initial: 0, min: 0 }),
        // Team Karma points currently held. Also cleared by a refresh — unused
        // borrowings evaporate rather than becoming the character's own.
        drawn: new fields.NumberField({ required: true, integer: true, initial: 0, min: 0 }),
        // Signed GM adjustment to capacity. NOT min: 0 — it must be able to go
        // negative. Set by the 0.91.0 migration so a pool that was maintained by
        // hand keeps the value the table was actually using.
        poolAdjust: new fields.NumberField({ required: true, integer: true, initial: 0 })
      }),

      // --- NUYEN ---
      nuyen: new fields.NumberField({ required: true, initial: 0, min: 0 }),

      // --- LIFESTYLE ---
      lifestyle: new fields.StringField({ initial: "low" }),

      // --- CHARACTER CREATION ---
      chargen: new fields.SchemaField({
        // While character creation is in progress, auto-charged purchases use
        // the LIST price (no Street Index markup) — chargen resources buy at
        // book prices; the street markup is an in-play thing. Untick when
        // play begins.
        inProgress: new fields.BooleanField({ initial: true }),
        // Priority assignment method: "standard" (each A–E used once) or "sumto10"
        // (Companion p.20 — any grades whose point values A=4…E=0 sum to 10).
        priorityMethod: new fields.StringField({ initial: "standard", choices: {
          standard: "Standard (A–E once each)", sumto10: "Sum-to-10", points: "Point-based"
        }}),
        // Point-based design (Companion p.20–21): the GM's allotment, the nuyen tier, Force Points traded (+ buys 2 per
        // Building Point, − sells), and the GM's option to price Edges and Flaws in Building Points.
        buildingPoints: new fields.NumberField({ integer: true, initial: 100, min: 1, max: 1000 }),
        nuyenTier: new fields.NumberField({ integer: true, initial: 500, min: 0 }),
        forcePointTrade: new fields.NumberField({ integer: true, initial: 0, min: -15, max: 500 }),
        qualitiesUseBP: new fields.BooleanField({ initial: false }),
        priorities: new fields.SchemaField({
          race: new fields.StringField({ initial: "E" }),
          magic: new fields.StringField({ initial: "E" }),
          attributes: new fields.StringField({ initial: "A" }),
          skills: new fields.StringField({ initial: "B" }),
          resources: new fields.StringField({ initial: "C" })
        }),
        // An optional allergy (SR2E p.46, metahumans only): the substance, its rarity and severity, and the ONE bonus
        // category each grants (they may differ) — chargenBudget adds allergyBonus to the allotments. blank:true on
        // every choice field, or every existing actor of the type goes invalid.
        allergy: new fields.SchemaField({
          substance: new fields.StringField({ initial: "" }),
          rarity: new fields.StringField({ required: true, blank: true, initial: "", choices: { "": "—", uncommon: "Uncommon", common: "Common" } }),
          severity: new fields.StringField({ required: true, blank: true, initial: "", choices: { "": "—", nuisance: "Nuisance", mild: "Mild", moderate: "Moderate", severe: "Severe" } }),
          rarityBonus: new fields.StringField({ required: true, blank: true, initial: "", choices: { "": "—", attributes: "Attributes", skills: "Skills", force: "Force Points", nuyen: "Nuyen" } }),
          severityBonus: new fields.StringField({ required: true, blank: true, initial: "", choices: { "": "—", attributes: "Attributes", skills: "Skills", force: "Force Points", nuyen: "Nuyen" } })
        }),
        // Vehicles bought at creation (SR2E p.46, p.264; chargen S9): a RECEIPT each — the name, the compendium source
        // (provenance; "" for a world-made vehicle) and the list price paid. chargenBudget sums them; nothing is resolved,
        // so deleting, editing or copying the vehicle never changes the spend. `initial: []` fills old sources.
        vehicles: new fields.ArrayField(new fields.SchemaField({
          name: new fields.StringField({ initial: "" }),
          source: new fields.StringField({ initial: "", blank: true }),
          cost: new fields.NumberField({ initial: 0, min: 0 })
        }), { initial: [] }),
        attributePointsTotal: new fields.NumberField({ integer: true, initial: 30 }),
        attributePointsSpent: new fields.NumberField({ integer: true, initial: 0 }),
        skillPointsTotal: new fields.NumberField({ integer: true, initial: 30 }),
        skillPointsSpent: new fields.NumberField({ integer: true, initial: 0 }),
        resourcesTotal: new fields.NumberField({ initial: 90000 }),
        resourcesSpent: new fields.NumberField({ initial: 0 }),
        forcePointsTotal: new fields.NumberField({ integer: true, initial: 25 }),
        forcePointsSpent: new fields.NumberField({ integer: true, initial: 0 })
      }),

      // --- PHYSICAL ADEPT POWERS ---
      adeptPowerPoints: new fields.SchemaField({
        value: new fields.NumberField({ required: true, initial: 0, min: 0 }),
        max: new fields.NumberField({ required: true, initial: 0, min: 0 })
      }),

      // --- MATRIX PERSONA (for Deckers) ---
      // Scaffolding for the Matrix subsystem — see docs/MATRIX.md. The persona
      // takes Matrix damage on its own single 10-box condition track (no
      // physical/stun split in the Matrix; SR2E p.179). bod/evasion/masking/
      // sensor will derive from loaded persona programs (capped by MPCP) once
      // cybercombat is implemented; today they are manual NPC-decker fields.
      matrixPersona: new fields.SchemaField({
        bod: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
        evasion: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
        masking: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
        sensor: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
        condition: new fields.SchemaField({
          value: new fields.NumberField({ required: true, integer: true, initial: 0, min: 0 }),
          max: new fields.NumberField({ required: true, integer: true, initial: 10, min: 0 })
        })
      }),

      // --- CYBERDECK ---
      cyberdeck: new fields.SchemaField({
        mpcp: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
        hardening: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
        activeMemory: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
        storageMemory: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
        loadSpeed: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
        ioSpeed: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
        response: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
        ...deckModeFields()
      }),

      // --- VEHICLE CONTROL RIG ---
      vehicleControlRig: new fields.NumberField({ integer: true, initial: 0, min: 0, max: 3 }),

      // Tactical computer effective level (Shadowtech p.53) — adds to Initiative
      // up to the natural Reaction maximum. No help while rigging or decking.
      tacticalComputer: new fields.NumberField({ integer: true, initial: 0, min: 0 }),

      // Dice added to every Active Skill Success Test — Enhanced Articulation
      // (Shadowtech p.34). Summed from installed bioware.
      activeSkillDice: new fields.NumberField({ integer: true, initial: 0, min: 0 }),

      // Jacked in via VCR (SR2E p.85): while rigging, initiative uses ONLY the
      // VCR's Reaction (+2/level) and Initiative (+1d6/level) bonuses — no
      // other Reaction/Initiative enhancers apply, except injury modifiers.
      rigging: new fields.BooleanField({ initial: false }),
      // Rigger 2 p.16–17: a VCR with a reflex trigger switched off (a Simple Action) is no VCR
      // at all; a second, decker datajack exempts the rigger from the decking penalties.
      vcrOff: new fields.BooleanField({ initial: false }),
      deckerJack: new fields.BooleanField({ initial: false }),
      // Simsense Vertigo (p.15): operating a simsense device the system can't see (display link,
      // simrig, a smartlinked weapon held ready).
      usingSimsense: new fields.BooleanField({ initial: false }),

      // Astral state (SR2E p.145–147): "none", "perceiving" (dual-natured,
      // still in the body) or "projecting" (astral form acts separately, body
      // is inert). Astral Reaction = (Int+Will)/2; +15 while projecting.
      astralState: new fields.StringField({ initial: "none", choices: {
        none: "SR2E.Astral.None", perceiving: "SR2E.Astral.Perceiving", projecting: "SR2E.Astral.Projecting"
      }}),

      // Matrix state (SR2E p.178): jacked in → Matrix initiative (1d6 + Reaction,
      // +2 Reaction & +1d6 per response level; wired/magic/VCR do not apply).
      matrixMode: new fields.BooleanField({ initial: false }),
      // The persona's icon on a Matrix scene (VR2.0 p.84); blank → the token image (PLAN-matrix-persona-tokens).
      matrixIcon: new fields.FilePathField({ categories: ["IMAGE"], required: false, blank: true, initial: "" }),
      // Dump shock (p.180): +2 to all TNs after being dumped, until shaken off.
      dumpShock: new fields.BooleanField({ initial: false }),

      // --- COMBAT STATE ---
      // Shots fired this combat turn — used for recoil tracking.
      // Reset manually (or via a macro) at the start of each initiative pass.
      combatRecoil: new fields.NumberField({ required: true, integer: true, initial: 0, min: 0 }),

      // --- LINKED VEHICLES ---
      linkedVehicles: new fields.ArrayField(
        new fields.StringField({ required: false, blank: true }),
        { initial: [] }
      ),
      // The linked vehicles this character is driving or rigging right now (docs/archive/plans/PLAN-vehicles-phase2.md):
      // written only by the active GM (vehicle-play.mjs setControl), never held by two characters.
      controlledVehicles: new fields.ArrayField(
        new fields.StringField({ required: false, blank: true }),
        { initial: [] }
      ),

      // --- BOUND/SUMMONED SPIRITS (UUIDs of Spirit actors) ---
      boundSpirits: new fields.ArrayField(
        new fields.StringField({ required: false, blank: true }),
        { initial: [] }
      )
    };
  }

  /** @override */
  prepareBaseData() {
    // Apply racial modifiers
    this._applyRacialModifiers();
  }

  /** @override */
  prepareDerivedData() {
    // Embedded items are fully prepared before this runs, so all item-driven
    // modifiers (cyberware, adept powers, foci, skills) are collected here.
    // This is the single source of truth for derived character stats —
    // SR2EActor adds no further derivation.
    // Awakened status must be read from magic.type BEFORE Essence/Magic are
    // (re)derived below — magic.max depends on the Essence this collection feeds,
    // so consulting it here would be circular (Shadowtech bioware Essence rule).
    const isAwakened = this.magic.type !== "none";
    // VR2.0 part 3 (docs/archive/plans/PLAN-vr2-part3.md §0): once a decker is on the connection log,
    // being in the Matrix IS having a live connection, derived both ways every pass, so no
    // delayed write can switch a newer connection off. Before that, the stored field rules.
    const conn = isVR2() ? liveOpen(eventsOf(this.parent).filter(e => String(e.key).startsWith("vr2:"))) : null;
    this.vr2Conn = conn?.open ?? null;
    // Psychotropic conditions carried out of the Matrix (part 3 §3b), until a recovery succeeds.
    if (isVR2()) {
      const recs = eventsOf(this.parent).filter(e => String(e.key).startsWith("vr2:"));
      this.vr2Psy = recs.filter(e => e.type === "psy" && !recs.some(r => r.type === "psyRecover" && r.cond === e.key && r.success));
    } else this.vr2Psy = [];
    this.matrixMode = conn?.any ? !!conn.open : (this.parent?._source?.system?.matrixMode ?? false);
    const mods = this._collectItemModifiers({ isAwakened });
    // Substance abuse (Shadowtech p.87): ½ Essence per week addicted, permanent.
    const substances = substancesOf(this.parent);
    mods.essenceLoss += substances.essenceLost;
    // One effective Essence (Phase 6): signed after ALL losses, before any attribute.
    let autoEssence = true;
    try { autoEssence = game.settings.get("sr2e", "autoEssence"); } catch (e) { /* default on */ }
    if (autoEssence) this.essence.value = Math.max(0, this.essence.max - mods.essenceLoss);
    this.essence.signed = autoEssence ? Math.round((this.essence.max - mods.essenceLoss) * 100) / 100 : (this.essence.manualSigned ?? this.essence.value);

    // Calculate final attribute values (base + racial clamped to racial max,
    // then cyberware/adept modifiers applied on top)
    this._calculateAttributeValues(mods);
    this._applyLimbAverages(mods);
    this._applyArticulation(mods);
    this._applyCybermancy();
    // CCSS Damage Level 4 (Cybertechnology p.55): "Intelligence level 0" overrides every
    // contribution, before anything reads Intelligence.
    if (this._mbwFold?.intelligenceZero) {
      (this.attributeSources.intelligence ??= []).push({ name: "CCSS (permanent)", value: -this.intelligence.value });
      this.intelligence.value = 0;
    }
    // The move-by-wire complication test (p.54): natural (permanently reduced) ratings,
    // cyber at most +2 Body, no magic.
    this.mbw.naturalBody = this._naturalAttribute("body", mods);   // "unaugmented Body" (p.55)
    if (this.mbw.level) {
      this.mbw.dice = complicationDice({ naturalBody: this._naturalAttribute("body", mods), wareBody: mods.wareBody,
        naturalWillpower: this._naturalAttribute("willpower", mods), wareWillpower: mods.wareWillpower });
      this.mbw.tn = COMPLICATION_TN[this.mbw.level] ?? 0;
    }

    // Body Index (Shadowtech p.6): value from installed bioware (collected above,
    // assigned exactly once here); cap = natural, unaugmented Body — computed
    // from base+racial so bioware/AE Body bonuses can never inflate the cap.
    this.bodyIndex.value = mods.bodyIndex;
    // An Edge-granted Body point is NATURAL (not augmentation), so it raises the
    // Body Index cap too — the cap is the character's unaugmented Body.
    this.bodyIndex.max = this._naturalAttribute("body", mods);

    // Installed VCR cyberware is AUTHORITATIVE for the rig level — the manual
    // field on the vehicles tab only applies when no rig item is installed
    // (quick NPC-style setups). Must run before _calculateDicePools
    // (Control Pool requires a VCR).
    // Assigned in BOTH directions. Writing only in the `> 0` branch left the last
    // pass's derived rig in place after the cyberware was removed — and this one
    // is mechanically live, feeding Reaction, Initiative, the Control Pool and
    // every vehicle test. Falling back to the AUTHORED value rather than to 0
    // keeps the manual field above working.
    this.vehicleControlRig = mods.vcrLevel > 0
      ? mods.vcrLevel
      : (this.parent?._source?.system?.vehicleControlRig ?? 0);
    // Rigger 2 p.17: a reflex-triggered VCR switched off is no VCR at all (rigging, pool, Reaction).
    const rigger2 = isRigger2();
    this.vcrSwitchable = rigger2 && !!mods.vcrTrigger;
    if (this.vcrSwitchable && this.vcrOff) this.vehicleControlRig = 0;
    // Rigger 2 p.18: a rigger (any VCR, switched off or not) gets lost in the details sooner.
    if (this.cym) this.cym.lost = lostInDetails(rigger2 && (mods.vcrLevel > 0 || (this.parent?._source?.system?.vehicleControlRig ?? 0) > 0));
    // Move-by-wire works against the rig (p.18): a working implant's level, else 0.
    this.rigMbw = rigger2 && this.mbw.working ? this.mbw.level : 0;
    this.tacticalComputer = mods.tacComputer;
    this.activeSkillDice = mods.activeSkillDice;

    // Social penalties (optional; Cybertechnology p.58), derived REGARDLESS of the
    // world setting, which gates only showing and applying them. Installed cyberware
    // counts whether or not it works (it's still visible).
    this.social = socialModifiers((this.parent?.items ?? [])
      .filter(i => i.type === "cyberware" && i.system.installed)
      .map(i => ({ essence: i.system.actualEssenceCost ?? 0,
        visibility: i.system.socialVisibility || (i.system.wareRule === "datajack" ? "ignored" : "normal") })));

    // Calculate Reaction = (Quickness + Intelligence) / 2, plus cyberware mods.
    // reaction.mod already holds stored + Active Effect contributions.
    //
    // While JACKED IN (p.85): only the Vehicle Control Rig's bonuses apply —
    // Reaction = natural (Q+I)/2 plus 2 per rig level, Initiative dice =
    // 1 + rig level. Other Reaction/Initiative enhancers (wired reflexes,
    // spells) are suppressed; injury modifiers still apply at roll time.
    // Muscle Replacement/Augmentation Quickness is excluded here (SR2E p.249).
    // With a full cyberlimb, Reaction reads the limbs' exemption-free average (p.51:
    // limb Quickness "affects Reaction and Initiative"; Muscle Replacement still doesn't).
    this.reaction.base = this.limbs.anyCyber
      ? reactionBase(this.limbs.avgQuicknessReaction, this.intelligence.value, 0)
      : reactionBase(this.quickness.value, this.intelligence.value, mods.reactionExemptQuickness ?? 0);
    // Rigger 2 (p.16): the rigger's Reaction counts NATURAL Quickness only (no ware Quickness, move-by-wire's
    // included), Intelligence with its enhancers; full cyberlimbs average as above.
    this.rigReactionBase = rigger2
      ? reactionBase(this.limbs.anyCyber ? this.limbs.avgQuicknessReaction : this._naturalAttribute("quickness", mods), this.intelligence.value, 0)
      : null;
    if (this.rigging && this.vehicleControlRig > 0) {
      if (rigger2) {
        const rig = rigBonuses({ vcr: this.vehicleControlRig, mbw: this.rigMbw });
        this.reaction.base = this.rigReactionBase;
        this.reaction.mod = rig.reaction;
        this.initiative.dice = rig.initiativeDice;
      } else {
        this.reaction.mod = 2 * this.vehicleControlRig;
        this.initiative.dice = 1 + this.vehicleControlRig;
      }
    } else {
      this.reaction.mod = (this.reaction.mod ?? 0) + mods.reaction;
      // initiative.mod is the Active-Effect hook for EXTRA INITIATIVE DICE
      // (e.g. an Increase Reflexes spell effect adds to system.initiative.mod)
      // A shapeshifter's animal-form Initiative dice are natural, not ware (Companion p.36).
      this.initiative.dice = Math.max(1, 1 + mods.initiativeDice + characterForm(this).initDice + (this.initiative.mod ?? 0));
    }
    // A TLE-x episode (Cybertechnology p.55, GM-toggled): Reaction −1D6 (rolled when
    // switched on), inside the clamp, after both branches.
    // Lightning Reflexes (Companion p.26): +1 Reaction per 2 points, not Initiative dice — after the rigging branch,
    // which replaces reaction.mod, so a rigger keeps it too.
    this.qualityEffects = qualityEffects([...(this.parent?.items ?? [])]);
    this.reaction.mod += this.qualityEffects.reaction;
    const episode = this._mbwFold?.episode;
    if (episode) this.reaction.mod -= episode.reactionLoss;
    if (this._permLoss?.reaction) this.reaction.mod -= this._permLoss.reaction;   // permanent damage (p.113)
    this.reaction.value = Math.max(0, this.reaction.base + this.reaction.mod);

    // Initiative base = Adjusted Reaction. The wound Initiative Modifier is applied
    // to Reaction *before* Initiative dice are rolled (SR2E Damage Modifiers Table,
    // p.112) — it reduces the base score at roll time, not the number of dice.
    this.initiative.base = this.reaction.value - (episode ? 2 : 0);   // TLE-x episode: Initiative −2
    this.initiative.value = this.initiative.base;

    // While astrally projecting the body is inert and the astral form acts on
    // Astral Initiative = (Astral Reaction + 15) with a single die (SR2E p.147).
    // Mirror that on the sheet so the Initiative panel matches what the roll
    // does (SR2EActor#_computeInitiative also branches on astralState).
    if (this.astralState === "projecting") {
      this.initiative.base = this.astralReaction + 15;
      this.initiative.value = this.initiative.base;
      this.initiative.dice = 1;
    }

    // Calculate Essence-based Magic
    if (this.magic.type !== "none") {
      this.magic.max = Math.floor(this.essence.value);
      if (this.magic.value > this.magic.max) {
        this.magic.value = this.magic.max;
      }
    }

    // Condition monitors are fixed 10-box tracks in SR2E — less the boxes lost
    // to addiction and Kamikaze wasting (Shadowtech p.87, p.99). Assigned every
    // prepare, so a cure or a GM edit restores them.
    this.conditionMonitor.physical.max = Math.max(0, 10 - substances.monitorLoss);
    this.conditionMonitor.stun.max = Math.max(0, 10 - substances.monitorLoss);

    // Calculate Dice Pools
    this._calculateDicePools();

    // Karma Pool (SR2E p.191). DERIVED, not stored — see the schema comment.
    // These two are assigned onto the prepared object rather than declared as
    // fields, which is what keeps a stale `update({"system.karma.pool": n})`
    // from persisting: an undeclared path is dropped by schema validation and
    // excluded from toObject().
    // try/catch for the same reason autoEssence needs one: settings are
    // registered in the init hook, but data prep can run before that.
    let moreMetahumans = false;
    try { moreMetahumans = game.settings.get("sr2e", "moreMetahumans"); } catch (e) { /* default */ }
    this.karma.poolMax = karmaPoolCapacity(
      this.karma.total, this.karma.burned, this.karma.poolAdjust, this.race, moreMetahumans);
    this.karma.pool = karmaPoolAvailable(this.karma.poolMax, this.karma.spent, this.karma.drawn);

    // Calculate Movement
    this.movement.walk = this.quickness.value;
    this.movement.run = this.quickness.value * 3;

    // Calculate Armor from equipped items
    this._calculateArmor();

    // Adept Power Points (Magic rating for Physical Adepts, SR2E p.124). Each power's cost by the book's tables
    // (adeptPowerCost, p.125–126) with THIS character's context, in one map that every display reads (the sheet's
    // Cost column, the item sheet, the chat card), and Used is its sum. Rebuilt from scratch every preparation and
    // reset for every actor, so a changed magic type or a removed power leaves nothing behind.
    this.adeptPowerCosts = {};
    this.adeptPowerProblems = [];
    this.adeptPowerPoints.max = 0;
    this.adeptPowerPoints.value = 0;
    if (this.magic.type === "physical_adept") {
      // The pure rule (adeptPowerBudget), shared with the standalone character generator.
      // A shapeshifter's human-form modifier is its racial modifier here (adept powers work only in human form).
      // …and a Bonus Attribute Point is part of the natural rating (Companion p.24; sr2e-chargen PLAN-M5d Draft 3).
      const edgeGain = (a) => [...(this.parent?.items ?? [])].filter(i => i.type === "quality" && i.system.attribute === a).reduce((t, i) => t + (Number(i.system.attributeBonus) || 0), 0);
      const natural = Object.fromEntries(["body", "quickness", "strength"].map(a => [a, (this[a]?.base ?? 0) + (this[a]?.racial ?? 0) + humanFormMod(this, a) + edgeGain(a)]));
      const b = adeptPowerBudget({ items: [...(this.parent?.items ?? [])], maxes: CONFIG.SR2E.racialMaximums[this.race] ? racialProfile(this, CONFIG.SR2E).maxes : CONFIG.SR2E.racialMaximums.human,
        natural, magic: this.magic.value, initiateGrade: this.magic.initiateGrade, metamagic: this.magic.metamagic });
      this.adeptPowerPoints.max = this.magic.value;
      this.adeptPowerPoints.value = b.used;
      this.adeptPowerCosts = b.costs;
      this.adeptPowerProblems = b.problems;
    }

    // Snapshot the active cyberdeck's specs onto system.cyberdeck.* so every
    // Matrix consumer (persona, Hacking Pool, isDecker, targeting) reads one
    // place. MUST run before _derivePersona (which reads cyberdeck.mpcp).
    this._snapshotActiveDeck();

    // Derive Matrix persona attributes from loaded persona programs
    this._derivePersona();

    // Inject skills from slotted skillsofts (must run after skill items are
    // prepared, so an override reads the real native rating first).
    this._applySkillsofts();
    this._calculateHackingPool();

    // Physical-adept Improved Ability: add each power's levels to its named skill
    // as a derived bonus (rolled, not paid with skill points).
    this._applyAdeptSkills();

    // Weapon foci: price each from its bonded weapon's Reach + Force, and tag the
    // bonded weapon so the Combat tab shows the focus and melee adds its dice.
    this._applyWeaponFoci();

    // Bone lacing raises the Power of unarmed blows (Shadowtech p.42). Derived
    // onto the innate Unarmed Strike so every path that reads its damageCode —
    // the attack dialog, opposed melee, the riposte — sees it without changes.
    this._applyUnarmedPower(mods.unarmedPower, this.limbs.handPower);
  }

  /**
   * Wire each weapon focus (focusType "weapon") to the melee weapon it's bonded
   * to (SR2E p.126). Derives the focus PRICE from the bonded weapon's Reach and
   * the focus Force — [(Reach + 1) × 100k] + Force × 90k — and tags the weapon
   * with `_boundFocus*` so the Combat tab and melee-attack dice can find it. Only
   * the specific bonded weapon benefits (not every melee attack). No source
   * mutation — un-bonding clears it on the next prepare.
   * @private
   */
  _applyWeaponFoci() {
    const items = this.parent?.items;
    if (!items) return;
    // The focus's own `_bondedWeaponName` was cleared below, but the WEAPON's
    // markers never were — so un-bonding, deleting or re-targeting a focus left
    // the old weapon still granting its Force in melee dice, permanently.
    // Cleared on EVERY focus, not just the weapon foci: re-typing a focus
    // otherwise stranded the bonded-weapon name on its badge.
    for (const focus of items) {
      if (focus.type !== "focus") continue;
      focus.system._bondedWeaponName = "";
      // Baseline the PRICE here too, before any bond is applied — and on every
      // focus, not just the weapon foci. The loop below skips a focus re-typed
      // away from "weapon", and its `else` only covers a bond that no longer
      // resolves, so neither path could put back the price of a focus whose
      // bonded WEAPON was deleted (the one transition no item update
      // re-initializes). Same shared helper, without the Reach: it takes the
      // per-Force branch when there is one and falls back to the authored price
      // otherwise — which is what an unbonded focus is worth.
      focus.system.cost = derivedItemCost(
        { type: "focus", force: focus.system.force ?? 0,
          costPerForce: focus.system.costPerForce ?? 0 })
        ?? focus._source.system.cost;
    }
    for (const weapon of items) {
      if (weapon.type !== "weapon") continue;
      delete weapon.system._boundFocusId;
      delete weapon.system._boundFocusName;
      delete weapon.system._boundFocusForce;
      delete weapon.system._boundFocusActive;
    }
    for (const focus of items) {
      if (focus.type !== "focus" || focus.system.focusType !== "weapon") continue;
      const weapon = focus.system.bondedWeaponId ? items.get(focus.system.bondedWeaponId) : null;
      if (weapon?.type === "weapon") {
        // Shared derivation (site 4 of 5). This pass is the ONLY one that can see
        // the bonded weapon, so it supplies the Reach as context — the purchase
        // hook resolves the same Reach itself and must agree with what lands here.
        focus.system.cost = derivedItemCost(
          { type: "focus", focusType: "weapon", force: focus.system.force ?? 0,
            costPerForce: focus.system.costPerForce ?? 0 },
          { bondedWeaponReach: weapon.system.reach ?? 0 }) ?? focus.system.cost;
        focus.system._bondedWeaponName = weapon.name;
        weapon.system._boundFocusId = focus.id;
        weapon.system._boundFocusName = focus.name;
        weapon.system._boundFocusForce = focus.system.force ?? 0;
        weapon.system._boundFocusActive = !!(focus.system.bonded && focus.system.active);
      } else {
        focus.system._bondedWeaponName = "";
      }
    }
  }

  /**
   * Physical-adept "Improved Ability" (SR2E p.125): each such power names one
   * Active Skill and adds +1 die per level to it. Applied as a derived
   * `_adeptBonus` on the skill item (NOT folded into `rating`, so the bought
   * rating — and therefore the chargen skill-point budget — is unchanged). Rolls
   * add the bonus; the Skills tab shows it as a badge.
   * @private
   */

  _applyAdeptSkills() {
    const items = this.parent?.items;
    if (!items) return;
    const norm = (s) => (s ?? "").toLowerCase().replace(/\s*\(b\/r\)\s*/g, "").trim();
    // Reset before rebuilding. The `+=` below is deliberate — two powers may name
    // the same skill — but the prepared item survives from one preparation to the
    // next, so without this the bonus GROWS on every prepare and outlives the
    // power that granted it. Same defect as the unarmed damage code in #15.
    for (const skill of items) {
      if (skill.type !== "skill") continue;
      delete skill.system._adeptBonus;
      delete skill.system._adeptSource;
    }
    // Physical adept powers work only in human form (Companion p.36) — after the reset above.
    for (const power of this.magic?.type === "physical_adept" && adeptPowersWork(this) ? items : []) {   // only a physical adept's powers work
      if (power.type !== "adept_power") continue;
      // The field wins when it is set. When it is not, read the skill from the
      // power's name: the compendium item ships with `improvedSkill` empty and
      // players name the power the way the book does, "Improved Ability (Armed
      // Combat)". Without this the power granted nothing, and said nothing about
      // it — a level-2 adept with a weapon focus rolled 9 dice instead of 11.
      const target = norm(power.system.improvedSkill) || norm(improvedAbilitySkill(power.name));
      if (!target) continue;
      const level = Math.max(0, power.system.level ?? 0);
      if (level <= 0) continue;
      const skill = items.find(i => i.type === "skill" && norm(i.name) === target);
      if (!skill) continue;
      skill.system._adeptBonus = (skill.system._adeptBonus ?? 0) + level;
      skill.system._adeptSource = power.name;
    }
    // Combat Skill cap (SR2E p.125): an adept "cannot have more extra dice than
    // the character's current Combat Skill Rating". Applied to the TOTAL, after
    // every power has been summed, so two powers on one skill cannot split their
    // way past it. This predates the name fallback above, but the fallback is
    // what switched on powers that had been sitting inert at any level.
    //
    // A slotted skillsoft suppresses the bonus outright. SR2E p.248: the skillwire
    // system "must override the user's own reflexes, abilities, and memories";
    // with a chip duplicating a natural skill "he uses only the skillsoft's
    // rating. The character's natural ability is lost for the duration."
    // Improved Ability is natural ability. Without this, _applySkillsofts (which
    // runs first) had already swapped in the CHIP's rating, so the cap was read
    // against the chip — slotting a Firearms 6 chip on a natural Firearms 2 lifted
    // a capped +2 to +4. Same rule the chip already applies to the character's
    // own concentrations and specializations (_subRatingsSuppressed).
    for (const skill of items) {
      if (skill.type !== "skill" || !skill.system._adeptBonus) continue;
      if (skill.system._chipped) {
        delete skill.system._adeptBonus; delete skill.system._adeptSource;
        continue;
      }
      const dice = cappedImprovedAbilityDice(skill.name, skill.system.rating, skill.system._adeptBonus);
      if (dice > 0) skill.system._adeptBonus = dice;
      else { delete skill.system._adeptBonus; delete skill.system._adeptSource; }
    }
  }

  /**
   * Fold a cyber-implant Power bonus into the innate Unarmed Strike's damage
   * code (Shadowtech p.42 — bone lacing). Mutates the derived item, never the
   * source, so it recomputes from scratch each prepare and can't accumulate.
   * @param {number} bonus
   * @private
   */
  _applyUnarmedPower(lace, hand = 0) {
    const unarmed = this.parent?.items?.find(
      i => i.type === "weapon" && i.name === "Unarmed Strike");
    if (!unarmed) return;
    // Cyberhands/feet (Cybertechnology p.49) and lacing don't stack: the higher one
    // (user ruling). Lacing stays its own fact: only it offers the physical option.
    delete unarmed.system._boneLacingPower;
    if (lace > 0) unarmed.system._boneLacingPower = lace;
    const bonus = Math.max(lace, hand);
    // No early return when the bonus is gone: the code below ALREADY derives from
    // the authored value, so running it with 0 is what puts the original Power
    // back. Returning early instead left the last pass's raised code in place
    // after the bone lacing was removed — the same stale-marker defect as the
    // chip, adept and focus markers above.
    if (!bonus) {
      unarmed.system.damageCode = unarmedDamageCode(unarmed._source.system.damageCode, 0);
      delete unarmed.system._unarmedPowerBonus;
      return;
    }
    // Derive from the AUTHORED code, never the prepared one. This is a relative
    // transform (base + bonus) landing on a field the item sheet also edits, so
    // reading the prepared value re-adds the bonus to a value that already has
    // it — (Str+3)M becomes (Str+3+3)M and compounds on every save (GitHub #15).
    unarmed.system.damageCode = unarmedDamageCode(unarmed._source.system.damageCode, bonus);
    unarmed.system._unarmedPowerBonus = bonus;
  }

  /**
   * Apply slotted skillsofts (SR2E p.243). Computes skillsoft capacity from
   * installed cyberware (chipjacks = simultaneous slots; Skillwires rating caps
   * ActiveSofts) and injects each slotted soft's skill onto the actor:
   *   - duplicates a natural skill → the soft's rating REPLACES it while slotted
   *     (the natural ability is lost for the duration), flagged _chipped.
   *   - a skill the character lacks → a synthetic entry on `chippedSkills` that
   *     the Skills tab renders read-only and rolls via the soft.
   * Nothing here is persisted; un-slotting the soft removes the effect.
   * @private
   */
  _applySkillsofts() {
    this.chippedSkills = [];
    this.computerChip = 0;   // the best fitting Computer activesoft's rating (VR2.0 p.19)
    // Vehicle activesofts run by an encephalon without skillwires (Rigger 2 p.17): ONLY while rigging, so they're
    // kept apart and read by _vehicleSkill in rigged mode, never applied as skills.
    this.encephalonChips = [];
    const items = this.parent?.items;

    // Clear LAST pass's chip markers first. prepareDerivedData mutates the
    // prepared item in place and nothing re-initialises it from source between
    // passes, so without this an un-slotted chip left the skill permanently
    // chipped — keeping the chip's rating and its sub-rating suppression
    // forever. Restoring the native rating is what makes un-slotting work at
    // all; the markers are cleared with it so the two can never disagree.
    if (items) {
      for (const i of items) {
        if (i.type !== "skill" || !i.system._chipped) continue;
        // Restore from AUTHORITATIVE state, never from `_nativeRating` — that is
        // a tooltip value cached by the previous pass, and either a second chip
        // granting the same skill or an allocation edited while the chip was in
        // would already have poisoned it.
        //
        // A PENDING skill re-derives its general from the allocation on every
        // pass (SkillData runs before this), so it has already healed itself and
        // must not be overwritten. Only a FINALIZED skill keeps whatever the
        // chip wrote, so its authored rating comes back from source.
        if (i.system.ratingsFinalized && Number.isFinite(i._source?.system?.rating)) {
          i.system.rating = i._source.system.rating;
        }
        delete i.system._chipped;
        delete i.system._chipSource;
        delete i.system._nativeRating;
        delete i.system._subRatingsSuppressed;
        i.system.applyLanguageRatings?.();
      }
    }
    // Capacity from installed cyberware: Skillwires rating is the TOTAL-rating
    // budget for all running ActiveSofts (SR2E p.243); each chipjack accesses one
    // Know/LinguaSoft at a time; headware memory (parsed from its name) stores Mp.
    let chipjacks = 0, datajacks = 0, skillwires = 0, memCapacity = 0, encephalon = false;
    if (items) {
      for (const i of items) {
        if (i.type !== "cyberware" || !workingImplant(this.parent, i)) continue;
        const n = i.name.toLowerCase();
        // Declared ports first: an implant that says it reads chips is one,
        // whatever it's called. The name check stays as a fallback so items
        // authored before the field existed keep working.
        const declared = i.system.accessPorts ?? 0;
        if (declared > 0) chipjacks += declared;
        else if (n.includes("chipjack")) chipjacks++;
        if (n.includes("datajack")) datajacks++;
        if (i.system.wareRule === "encephalon" && !secondhandDead(i)) encephalon = true;
        if (n.includes("skillwire")) skillwires = Math.max(skillwires, skillwireCapacity(i.name, i.system.rating || 0, i.system.skillwirePlus));
        const m = /(\d[\d,]*)\s*mp/i.exec(i.name);
        if (m) memCapacity += parseInt(m[1].replace(/,/g, ""), 10);
      }
    }
    // Know/LinguaSofts need an access port: a chipjack, a datajack, or headware
    // memory + datasoft link (SR2E p.243). ActiveSofts need a Skillwire system.
    const knowAccess = chipjacks > 0 || datajacks > 0 || memCapacity > 0;
    const slotted = items
      ? items.filter(i => i.type === "gear" && i.system.category === "skillsoft" && i.system.slotted)
      : [];

    // Clear on EVERY skillsoft, not just the slotted ones: un-slotting an
    // over-budget chip otherwise left its warning badge showing.
    if (items) {
      for (const i of items) {
        if (i.type === "gear" && i.system.category === "skillsoft") { i.system._overBudget = false; i.system._viaEncephalon = false; }
      }
    }

    let activeUsed = 0, memUsed = 0;
    for (const soft of slotted) {
      soft.system._overBudget = false;
      const name = (soft.system.grantedSkill || "").trim();
      const cat = soft.system.grantedSkillCategory || "active";
      const rating = Math.max(0, soft.system.rating || 0);
      // Active → running-rating sum ≤ Skillwire Rating; Know/Lingua → any access port.
      const fits = cat === "active"
        ? (skillwires > 0 && activeUsed + rating <= skillwires)
        : knowAccess;
      if (!fits && cat === "active" && encephalon && rating > 0 && isRigger2() && isVehicleSkillName(name)) {
        soft.system._viaEncephalon = true;
        this.encephalonChips.push({ name, rating, softId: soft.id, softName: soft.name });
        continue;
      }
      // VR2.0 p.19: with an encephalon, a Computer activesoft used for decking needs no skillwires (and no budget).
      const viaEnc = !fits && cat === "active" && encephalon && rating > 0 && isVR2() && name.toLowerCase() === "computer";
      if (viaEnc) soft.system._viaEncephalon = true;
      if (!fits && !viaEnc) { soft.system._overBudget = true; continue; }
      if (cat === "active" && !viaEnc) activeUsed += rating;
      if (cat === "active" && name.toLowerCase() === "computer") this.computerChip = Math.max(this.computerChip, rating);
      memUsed += skillsoftMemory(cat, rating);
      // A DataSoft is a data library and grants no skill (p.243), whatever a
      // stale grantedSkill says.
      if (cat === "data" || !name || rating <= 0) continue;

      // Match on category too: a soft declares what KIND of skill it grants, and
        // matching on name alone let a LinguaSoft named after an Active skill
        // overwrite that skill — which then never became a language, because
        // applyLanguageRatings() returns early for a non-language category.
        const existing = items.find(i => i.type === "skill"
          && i.name.toLowerCase() === name.toLowerCase()
          && i.system.category === cat);
      if (existing) {
        // Capture the natural rating ONCE per pass: a second chip granting the
        // same skill would otherwise record the FIRST chip's rating as the
        // "natural" one in the badge tooltip. `_chipped` is cleared at the top
        // of this method, so it can only be set by an earlier chip in this pass.
        const again = !!existing.system._chipped;
        if (!again) existing.system._nativeRating = existing.system.rating;
        // Two chips for one skill: the higher runs, whatever their order.
        if (again && rating <= existing.system.rating) continue;
        existing.system._chipped = true;
        existing.system._chipSource = soft.name;
        existing.system.rating = rating;
        // A skillsoft supplies the skill at its own rating. It is NOT a
        // Concentration, so the character's own concentration/specialization do
        // not apply while it is slotted — and they were derived off the NATIVE
        // rating anyway, so leaving them would roll numbers from a rating the
        // character no longer has.
        //
        // A MARKER, not zeroed ratings: zeroing could be persisted by a broad
        // form submission, and the natural ratings would then be unrecoverable
        // — impossible to reconstruct for a Karma-bought specialization.
        // effectiveSkillRating() rejects sub-variants while this is set, and
        // un-slotting simply stops setting it on the next preparation.
        existing.system._subRatingsSuppressed = true;
        // The item's own prepareDerivedData already ran, off the NATIVE rating.
        // Re-derive the language/family numbers or they describe a rating the
        // character no longer has (SR2E p.74) — and a chip is not a chargen
        // purchase, so `_chipped` above suppresses the +2.
        existing.system.applyLanguageRatings?.();
      } else {
        // Built by hand rather than through the data model, so the p.74 numbers
        // have to be supplied.
        //
        // A LinguaSoft "replicates Language Skills" (SR2E p.248), and a Language
        // Skill IS a Specialization of a family with the family 4 below it
        // (p.74) — so a chipped language carries that structure too. An earlier
        // version withheld it here while the `existing` branch above kept it,
        // so the SAME chip displayed differently depending on whether the
        // character happened to already own the skill.
        //
        // The chargen +2 still does not apply: that is a rule about buying a
        // language at character generation, not part of the skill's structure.
        const lang = cat === "language" ? languageSkillRatings(rating, false) : null;
        const family = lang ? (CONFIG.SR2E?.languageFamilies?.[name.toLowerCase()] ?? "") : "";
        this.chippedSkills.push({
          id: "", softId: soft.id, name,
          system: {
            category: cat, rating, linkedAttribute: soft.system.grantedSkillAttribute || "intelligence",
            _chipped: true, _synthetic: true, _chipSource: soft.name,
            languageRating: lang?.language ?? rating,
            // No family, no family rating — same rule as SkillData#applyLanguageRatings.
            familyRating: family ? lang.family : 0,
            languageFamily: family,
            chargenLanguage: false,
            concentration: { name: "" }, specialization: { name: "" }
          }
        });
      }
    }
    this.skillsoft = {
      skillwiresRating: skillwires, activeUsed,
      accessPorts: chipjacks + datajacks, knowAccess,
      memCapacity, memUsed, encephalon
    };
  }

  /**
   * Copy the active cyberdeck gear item's specs onto system.cyberdeck.* so the
   * Matrix tab and every consumer read one source of truth. Only one deck may be
   * active at a time (enforced on activation). With NO active deck, the manual
   * system.cyberdeck.* fields are left untouched as a fallback — so existing
   * deckers who entered specs by hand keep working without a migration.
   * @private
   */
  _snapshotActiveDeck() {
    // A cranial cyberdeck ("C2", Matrixware — Shadowtech p.54) is cyberware that
    // carries the same deck block: "C2 decks operate exactly like regular
    // cyberdecks", so it snapshots through this identical path and the whole
    // Matrix tab / persona / cybercombat stack works on it unchanged.
    const keys = ["mpcp", "hardening", "activeMemory", "storageMemory", "loadSpeed", "ioSpeed", "response",
                  "deckMode", "dniOnly", "iccm", "satlink", "satDish"];
    const blank = { deckMode: "hot", dniOnly: false, iccm: false, satlink: false, satDish: "standard" };
    // Both directions (CLAUDE.md, derived state): start from the AUTHORED
    // fallback every prepare, so a deck that stops working (Kamikaze) or is
    // switched off doesn't leave its stats behind.
    const authored = this.parent?._source?.system?.cyberdeck ?? {};
    for (const k of keys) this.cyberdeck[k] = authored[k] ?? blank[k] ?? 0;
    const deck = this.parent?.items?.find(i =>
      (i.type === "gear" && i.system.category === "cyberdeck" && i.system.deck?.active) ||
      (i.type === "cyberware" && i.system.cranialDeck && workingImplant(this.parent, i) && i.system.deck?.active));
    // VR2.0 part 3 (docs/archive/plans/PLAN-vr2-part3.md §2): the deck's permanent history lives on the
    // deck item itself (the manual fallback: on the actor), folded every pass, never stored.
    const history = isVR2() ? foldDeck(eventsOf(deck ?? this.parent).filter(e => String(e.key).startsWith("vr2deck:"))) : null;
    if (deck) {
      const d = deck.system.deck;
      for (const k of keys) this.cyberdeck[k] = d[k] ?? blank[k] ?? 0;
    }
    const baseMpcp = this.cyberdeck.mpcp ?? 0;
    if (history) this.cyberdeck.mpcp = Math.max(0, baseMpcp - history.damage.mpcp);   // the effective MPCP
    this.vr2Deck = history ? { itemId: deck?.id ?? null, uuid: deck?.uuid ?? null, baseMpcp, ...history } : null;
  }

  /**
   * Derive the Matrix persona attributes (Bod/Evasion/Masking/Sensor) from the
   * highest-rated loaded persona program of each type, capped at the MPCP
   * (SR2E p.172). When no program of a type is loaded, the manual value on the
   * sheet is kept (for quick NPC-decker setups). Persona condition max is the
   * single 10-box Matrix track.
   * @private
   */
  _derivePersona() {
    this.matrixPersona.condition.max = 10;
    delete this.matrixPersona.preImprovised;   // derived below in VR2.0; never outlives its source
    // Start from the AUTHORED values every prepare (CLAUDE.md, derived state), or an
    // unloaded program's rating outlives it.
    const authored = this.parent?._source?.system?.matrixPersona ?? {};
    for (const attr of ["bod", "evasion", "masking", "sensor"]) this.matrixPersona[attr] = authored[attr] ?? 0;
    const mpcp = this.cyberdeck?.mpcp ?? 0;
    const vr2 = isVR2();
    if (mpcp > 0 && this.parent?.items) {
      const best = { bod: 0, evasion: 0, masking: 0, sensor: 0 };
      const present = {};
      for (const item of this.parent.items) {
        if (item.type !== "program" || !item.system.loaded) continue;
        // VR2.0: a worn, crashed or corrupted copy counts at what it has left, so an unusable
        // persona program means 0, never a fall-back to the authored value (PLAN-vr2-part2 §4,
        // part 3 §2).
        const rating = vr2 ? (programUnusable(this.parent, item) ? 0 : (item.system.effectiveRating ?? 0)) : (item.system.rating ?? 0);
        const name = item.name.toLowerCase();
        for (const attr of ["bod", "evasion", "masking", "sensor"]) {
          if (name.startsWith(attr)) { present[attr] = true; best[attr] = Math.max(best[attr], rating); }
        }
      }
      for (const attr of ["bod", "evasion", "masking", "sensor"]) {
        // Core keeps its rule (a program counts only with a rating); VR2.0 counts an
        // unusable loaded program as 0 rather than falling back to the authored value.
        if (best[attr] > 0) this.matrixPersona[attr] = personaAttribute(best[attr], mpcp);
        else if (vr2 && present[attr]) this.matrixPersona[attr] = 0;
      }
    }
    // Part 3: chip damage after the cap; a deck whose MPCP is burned to 0 runs no persona
    // (a decker with no deck at all keeps the authored persona).
    const h = this.vr2Deck;
    if (vr2 && h) {
      for (const attr of ["bod", "evasion", "masking", "sensor"]) {
        this.matrixPersona[attr] = h.baseMpcp > 0 && mpcp <= 0 ? 0 : Math.max(0, this.matrixPersona[attr] - (h.damage[attr] ?? 0));
      }
    }
    if (vr2) this._applyIconState();
  }

  /**
   * VR2.0 online-icon state, always after the programs (manual personas too): attribute
   * damage as it actually landed, in commit order, then an improvised attack's sacrifice
   * last (docs/archive/plans/PLAN-vr2-part2.md §5, §7). Both live in the session, so they end with it.
   * @private
   */
  _applyIconState() {
    const s = this.parent?.flags?.sr2e?.vr2Session;
    if (!s?.id) return;
    const p = this.matrixPersona;
    // Base minus what's still outstanding after Restore's repairs (part 5a §1: lose 6, restore 6, lose 6 → 0).
    const { byAttr } = restoreState(Object.values(s.iconDamage ?? {}), Object.values(s.iconRepair ?? {}));
    for (const [attr, out] of Object.entries(byAttr)) if (attr in p) p[attr] = Math.max(0, p[attr] - out);
    // Before the sacrifice: what attribute attacks and a new build measure against.
    p.preImprovised = { bod: p.bod, evasion: p.evasion, masking: p.masking, sensor: p.sensor };
    const imp = s.improvised;
    if (imp) for (const attr of ["bod", "evasion"]) p[attr] = Math.max(0, p[attr] - (imp[attr] ?? 0));
  }

  /**
   * The highest WORKING level of each rated implant the decking rules read (Shadowtech p.23, p.49, p.52): installed,
   * implants working, bioware undamaged, not a failed second-hand part. Assigned every prepare.
   * @private
   */
  _wareLevels() {
    const out = { encephalon: { rating: 0, name: "" }, cerebralBooster: { rating: 0, name: "" }, mathSpu: { rating: 0, name: "" } };
    const key = { "encephalon": "encephalon", "cerebral-booster": "cerebralBooster", "math-spu": "mathSpu" };
    for (const i of this.parent?.items ?? []) {
      if (!["cyberware", "bioware"].includes(i.type) || !workingImplant(this.parent, i) || secondhandDead(i)) continue;
      const k = key[i.system.wareRule ?? wareRule(i.flags, sourceOf(i))];   // bioware derives no wareRule field
      const r = Number(i.system.rating) || 0;
      if (k && r > out[k].rating) out[k] = { rating: r, name: i.name };
    }
    return out;
  }

  /**
   * Collect attribute/initiative/essence modifiers from installed cyberware,
   * bioware, and adept powers.
   * @param {{isAwakened:boolean}} opts isAwakened captured from `magic.type` at the
   *   top of prepareDerivedData (must NOT read the derived `magic.max`, which
   *   depends on the Essence this collection feeds — that would be circular).
   * @returns {{body:number, quickness:number, strength:number, charisma:number,
   *            intelligence:number, willpower:number, reaction:number,
   *            initiativeDice:number, essenceLoss:number, bodyIndex:number}}
   * @private
   */
  _collectItemModifiers({ isAwakened = false } = {}) {
    this.wareLevels = this._wareLevels();
    const mods = {
      body: 0, quickness: 0, strength: 0,
      charisma: 0, intelligence: 0, willpower: 0,
      reaction: 0, initiativeDice: 0, essenceLoss: 0, vcrLevel: 0, tacComputer: 0,
      unarmedPower: 0, activeSkillDice: 0,
      // Provenance for the attribute tooltip: one {name, value} per item that
      // moves an attribute, so the sheet can name the source instead of a generic
      // "cyberware / magic / adept power". Active-Effect sources are added later
      // (they're applied before this runs; see _attributeEffectSources).
      sources: { body: [], quickness: [], strength: [], charisma: [], intelligence: [], willpower: [] },
      // Attribute Edges (Companion): edgeAttr raises the RATING, edgeMax the
      // racial MAXIMUM. Both are part of the NATURAL attribute, not `mod`.
      // edgeSources keeps the named per-quality breakdown for the sheet tooltip.
      edgeAttr: {}, edgeMax: {}, edgeSources: {},
      // Quickness bonus that must NOT feed Reaction (Muscle Replacement/
      // Augmentation, SR2E p.249). Still counts for Combat Pool and tests.
      reactionExemptQuickness: 0,
      // Body Index = Σ effective Body Cost of installed bioware (Shadowtech p.6).
      bodyIndex: 0
    };
    // Raw (unrounded) bioware Body Cost, summed then rounded ONCE below so this
    // matches the pure `bodyIndexTotal` helper exactly (one canonical value).
    let biowareRaw = 0;
    // Kamikaze (p.99): failed implants still cost Essence and Body Index, and do
    // nothing else. MAO (p.100) limits an active adrenal pump.
    const working = !substancesOf(this.parent).implantsFailed;
    // Cyberlimb rules (docs/archive/plans/PLAN-cybertechnology-phase3.md). Neutral first, every pass
    // (the reset contract); the Essence markers are cleared on EVERY cyberware item
    // before the model is built, so nothing reads the previous pass.
    mods.biowareQuickness = 0;
    mods.articulationReaction = 0;
    mods.limbs = this._limbEssenceAndModel(working);
    const ware = this._wareCyberInteractions(working);
    mods.reactionEnhancer = 0; mods.wareInitiativeDice = 0; mods.wareBody = mods.limbs.pairBody ?? 0; mods.wareWillpower = 0;
    // Shadowtech p.28: the synaptic accelerator "cannot be combined" with wired/boosted reflexes (docs/archive/plans/PLAN-synaptic-accelerator.md).
    mods.synapticDice = 0; mods.synapticNames = []; mods.reflexwareWorking = false; mods.reflexwareNames = [];
    if (working && mods.limbs.pairBody) {
      mods.body += mods.limbs.pairBody;
      mods.sources.body.push({ name: game.i18n.localize("SR2E.Limb.PairBody"), value: mods.limbs.pairBody });
    }
    const maoInForce = drugsInForce(this.parent).some(e => e.limitsPump);
    for (const item of this.parent?.items ?? []) {
      if (item.type === "cyberware" && item.system.installed && !working) {
        mods.essenceLoss += item.system.actualEssenceCost;
      } else if (item.type === "cyberware" && item.system.installed) {
        const rule = ware.rules.get(item.id);
        // Off with a reflex trigger (p.38), or a move-by-wire CCSS disabled (p.55): its
        // Essence still counts (below), its bonuses don't.
        const dead = secondhandDead(item);   // failed second-hand part (SSC p.100)
        const off = (ware.hasTrigger && item.system.switchedOff && /^wired-reflexes:/.test(rule ?? ""))
          || (item.id === ware.mbwItemId && ware.mbwDisabled) || dead;
        // Dermal plating/sheathing that lost rating (Cybertechnology p.47–48): ONE clamped
        // Body for the totals, the tooltip and wareBody; every other item is untouched.
        const skin = (rule === "dermal-plating" || rule === "dermal-sheath") && item.system.skinLoss > 0;
        const modOf = (key, val) => skin && key === "body" ? skinBody(val, item.system.skinLoss) : val;
        for (const [key, raw] of off ? [] : Object.entries(item.system.attributeMods)) {
          const val = modOf(key, raw);
          if (key in mods) mods[key] += val;
          if (val && mods.sources[key]) mods.sources[key].push({ name: skin && key === "body" ? `${item.name} (−${item.system.skinLoss} rating)` : item.name, value: val });
        }
        if (!off) {
          mods.wareInitiativeDice += item.system.attributeMods?.initiativeDice || 0;
          mods.wareBody += modOf("body", item.system.attributeMods?.body || 0);
          mods.wareWillpower += item.system.attributeMods?.willpower || 0;
          if (rule === "reaction-enhancer") mods.reactionEnhancer += item.system.attributeMods?.reaction || 0;
          if (/^wired-reflexes:/.test(rule ?? "")) this.mbw.wiredWorking = true;
          if (/^(wired-reflexes:|boosted-reflexes$)/.test(rule ?? "")) { mods.reflexwareWorking = true; mods.reflexwareNames.push(item.name); }
          // Muscle Replacement/Augmentation Quickness doesn't raise Reaction
          // (flag, with a name fallback for pre-0.28 world copies). Inside the guard: a
          // part whose Quickness doesn't count must not take Reaction away either.
          if (item.system.noReactionBonus || /muscle (replacement|augmentation)/i.test(item.name)) {
            mods.reactionExemptQuickness += item.system.attributeMods?.quickness || 0;
          }
        }
        mods.essenceLoss += item.system.actualEssenceCost;
        if (dead) continue;
        // Installed VCR cyberware sets the character's rig level (its rating)
        if (item.system.isVcr) {
          mods.vcrLevel = Math.max(mods.vcrLevel, item.system.rating || 1);
          if (item.system.reflexTrigger) mods.vcrTrigger = true;
        }
        if (item.system.isTacticalComputer) {
          mods.tacComputer = Math.max(mods.tacComputer, item.system.rating || 1);
        }
        // Bone lacing (Shadowtech p.42) — highest wins; you can't layer plastic
        // under titanium.
        mods.unarmedPower = Math.max(mods.unarmedPower, item.system.unarmedPowerBonus || 0);
      }
      if (item.type === "bioware" && item.system.installed) {
        const sys = item.system;
        // Body Index / Essence always accrue — the implant is present regardless
        // of activation (Shadowtech p.6). Armor (Orthoskin) is added in _calculateArmor.
        biowareRaw += sys.actualBodyCost;
        // Attribute mods are PER-LEVEL — scale by Rating (all rated attribute
        // bioware in Shadowtech is linear). Triggered implants (Adrenal Pump,
        // Pain Editor) only apply their mods while `active`.
        if (working && bioFunctions(sys) && (!sys.triggered || sys.active)) {   // Serious+ damage: off (Shadowtech p.6)
          const rating = Math.max(1, sys.rating ?? 1);
          // MAO on an active pump (p.100): Level 1 keeps only its Reaction bonus;
          // Level 2 keeps its Reaction bonus, other attributes as Level 1.
          const rule = ware.rules.get(item.id);
          const limited = maoInForce && rule === "adrenal-pump";
          const scale = (key) => !limited || key === "reaction" ? rating : rating >= 2 ? 1 : 0;
          // ONE effective bonus per attribute, consumed everywhere below: rating × MAO,
          // then the cyberware efficiency (Cybertechnology p.56–57), rounded down.
          const eff = rule === "adrenal-pump" ? ware.pump : rule === "suprathyroid" ? ware.supra : 1;
          const amt = (key, val) => eff === 1 ? val * scale(key) : Math.floor(val * scale(key) * eff + 1e-9);
          const label = eff === 1 ? item.name : `${item.name} (${Math.round(eff * 100)}%)`;
          for (const [key, val] of Object.entries(sys.attributeMods ?? {})) {
            const a = amt(key, val);
            // Enhanced articulation's Reaction is decided after the limb averages (p.56).
            if (key === "reaction" && rule === "enhanced-articulation") { mods.articulationReaction += a; continue; }
            if (key === "quickness") mods.biowareQuickness += a;
            if (key === "initiativeDice") mods.wareInitiativeDice += a;
            if (key === "initiativeDice" && rule === "synaptic-accelerator" && a) { mods.synapticDice += a; mods.synapticNames.push(item.name); }
            if (key === "body") mods.wareBody += a;
            if (key === "willpower") mods.wareWillpower += a;
            if (key in mods) mods[key] += a;
            if (a && mods.sources[key]) mods.sources[key].push({ name: label, value: a });
          }
          // Explicit flag only (no name heuristic): e.g. Adrenal Pump's Quickness
          // does not feed Reaction, but Muscle Augmentation's / Suprathyroid's does.
          if (sys.noReactionBonus) {
            mods.reactionExemptQuickness += amt("quickness", sys.attributeMods?.quickness || 0);
          }
          // Enhanced Articulation's +1 die (Shadowtech p.34) — per-Level like the
          // attribute mods, and gated by the same triggered/active check.
          mods.activeSkillDice += (sys.activeSkillDice || 0) * rating;
        }
      }
      // Attribute Edges (Companion): Bonus Attribute Point raises a rating,
      // Exceptional Attribute raises that attribute's racial maximum. Data-driven
      // via explicit fields — never by matching the item's name.
      if (item.type === "quality" && item.system.attribute) {
        const a = item.system.attribute;
        if (item.system.attributeBonus) {
          mods.edgeAttr[a] = (mods.edgeAttr[a] ?? 0) + item.system.attributeBonus;
          (mods.edgeSources[a] ??= []).push({ name: item.name, value: item.system.attributeBonus });
        }
        if (item.system.maximumBonus) {
          mods.edgeMax[a] = (mods.edgeMax[a] ?? 0) + item.system.maximumBonus;
        }
      }
      if (item.type === "adept_power" && this.magic?.type === "physical_adept" && adeptPowersWork(this)) {   // a physical adept's, in human form (Companion p.36)
        // Power effects are per-level (SR2E p.124–126): scale by the level.
        const lvl = Math.max(1, item.system.level ?? 1);
        for (const [key, val] of Object.entries(item.system.attributeMods)) {
          if (key in mods) mods[key] += val * lvl;
          if (val && mods.sources[key]) mods.sources[key].push({ name: item.name, value: val * lvl });
        }
      }
    }
    // Encephalon Intelligence (Shadowtech p.49; a general bonus, user ruling D5): from its level, not attributeMods.
    const encInt = encephalonIntelligence(this.wareLevels.encephalon.rating);
    if (encInt) { mods.intelligence += encInt; mods.sources.intelligence.push({ name: this.wareLevels.encephalon.name, value: encInt }); }
    // Bioware total stays UNROUNDED (locked decision) — same raw summation as the
    // pure `bodyIndexTotal` helper, so model == helper. The sheet rounds for display.
    mods.bodyIndex = biowareRaw;
    // Reaction Enhancers: +6 at most for player characters (Cybertechnology p.38).
    if (mods.reactionEnhancer > 6) { this.mbw.enhancerExcess = mods.reactionEnhancer - 6; mods.reaction -= this.mbw.enhancerExcess; }
    // Ruling: beside working wired/boosted reflexes the accelerator adds nothing, so the pair is never greater (p.28).
    if (mods.reflexwareWorking && mods.synapticDice > 0) {
      mods.initiativeDice -= mods.synapticDice; mods.wareInitiativeDice -= mods.synapticDice;
      this.mbw.conflicts.push(`${mods.synapticNames.join(", ")}: adds nothing beside ${mods.reflexwareNames.join(", ")} (not combinable, Shadowtech p.28)`);
    }
    this.mbw.reflexDice = mods.wareInitiativeDice;
    // Awakened characters pay Essence equal to their bioware Body Index; mundanes
    // pay none (Shadowtech p.6). Same raw total for exact parity.
    if (isAwakened) mods.essenceLoss += mods.bodyIndex;
    return mods;
  }

  /**
   * Apply racial attribute modifiers based on selected race using the CONFIG table.
   * @private
   */
  _applyRacialModifiers() {
    const raceMods = racialProfile(this, CONFIG.SR2E).mods;   // a metavariant's own (Companion p.39–44)
    for (const attr of ["body", "quickness", "strength", "charisma", "intelligence", "willpower"]) {
      if (this[attr]) {
        this[attr].racial = raceMods[attr] ?? 0;
      }
    }
  }

  /**
   * The natural, unaugmented value of an attribute: base + racial, clamped to
   * the racial maximum, BEFORE any cyber/bio/adept/AE modifier. Shared by the
   * attribute calc and the Body Index cap so the two can never diverge.
   * @param {string} attr
   * @returns {number}
   * @private
   */
  /**
   * Clear every cyberware item's limb Essence marker, build the limb model, and assign
   * the limb-adjusted Essence (Cybertechnology p.49, p.52, p.31, p.37). Returns the
   * side-independent stats (pairs, hands, lacing) for the collection. Failed implants
   * (Kamikaze) get no limb rule at all and keep their own Essence.
   * @private
   */
  _limbEssenceAndModel(working) {
    this.limbs = NEUTRAL_LIMBS();
    const cyber = (this.parent?.items ?? []).filter(i => i.type === "cyberware");
    for (const i of cyber) delete i.system.limbEssence;
    if (!working || !cyber.length) { this._limbModel = null; return limbStats({ limbs: [] }); }
    const model = limbModel(cyber.map(i => ({ id: i.id, name: i.name, installed: !!i.system.installed,
      system: i.system, flags: i.flags, source: sourceOf(i) })));
    this._limbModel = model;
    const stats = limbStats(model);
    const troll = this.race === "troll";
    const place = new Map();
    for (const l of model.limbs) for (const o of l.options) {
      place.set(o.id, { inLimb: forLimbRules(l), limbType: l.type, counted: stats.selection.counted.has(o.id) });
    }
    for (const i of cyber) {
      if (!i.system.installed) continue;
      const p = place.get(i.id) ?? { inLimb: false };
      const e = limbEssence({ sys: i.system, source: sourceOf(i), kind: i.system.limbIdentity?.optionKind ?? null },
        { ...p, troll, torso: stats.torso });
      if (e !== null) i.system.limbEssence = e;
    }
    return stats;
  }

  /**
   * Bioware with cyberware (Cybertechnology pp.56–57; docs/archive/plans/PLAN-cybertechnology-phase3b.md).
   * Clears every `limbDiscount` marker FIRST, builds the PHYSICAL limb model from item
   * sources (failed implants are still there), sets the muscle discount, and returns the
   * rule of every ware item plus the pump and suprathyroid efficiencies.
   * @private
   */
  _wareCyberInteractions(working = true) {
    const items = [...(this.parent?.items ?? [])];
    // Move-by-wire (Phase 4): the complications log, folded fresh every pass.
    const fold = foldMbw(eventsOf(this.parent).filter(e => String(e.key).startsWith("mbw:")), globalThis.game?.time?.worldTime ?? 0);
    this._mbwFold = fold;
    this._mbwLoss = fold.loss;
    // Permanent damage from Deadly wounds (core p.113–114): THIS actor's non-void outcomes only.
    this._permLoss = this.parent?.uuid ? foldPermLoss(liveOutcomes(eventsOf(this.parent), this.parent.uuid).live) : {};
    this._cymFold = foldCym(eventsOf(this.parent).filter(e => String(e.key).startsWith("cym:")), globalThis.game?.time?.worldTime ?? 0,
      this.parent?.flags?.sr2e?.cymReceipts ?? {});
    for (const i of items) if (i.type === "cyberware" || i.type === "bioware") delete i.system.limbDiscount;
    const phys = physicalLimbs(sourcesOf(items));
    this._physicalLimbs = phys;
    const n = fullCyberlimbs(phys);
    const rules = new Map();
    let enhancer = false;
    for (const i of items) {
      if (i.type !== "cyberware" && i.type !== "bioware") continue;
      const r = wareRule(i.flags, sourceOf(i));
      rules.set(i.id, r);
      if (r === "reaction-enhancer" && i.system.installed && !secondhandDead(i)) enhancer = true;
      if (n > 0 && MUSCLE.has(r)) i.system.limbDiscount = muscleFactor(n);
    }
    // Move-by-wire (Cybertechnology p.39): the installed implant, whether it works, and
    // the Reaction/Initiative enhancers it's "not compatible" with (warned, still counted).
    const mbwItem = items.find(i => i.type === "cyberware" && i.system.installed && !secondhandDead(i) && /^move-by-wire:/.test(rules.get(i.id) ?? ""));
    const mbwWorking = !!mbwItem && working && !fold.disabledItems.has(mbwItem.id);
    const hasTrigger = items.some(i => i.type === "cyberware" && i.system.installed && !secondhandDead(i) && rules.get(i.id) === "reflex-trigger");
    this.mbw = { itemId: mbwItem?.id ?? null, level: mbwItem ? wareLevel(rules.get(mbwItem.id)) : 0, working: mbwWorking,
      disabled: !!mbwItem && fold.disabledItems.has(mbwItem.id), hasTrigger, conflicts: [], reflexDice: 0, wiredWorking: false,
      enhancerExcess: 0, dice: 0, tn: 0, pending: fold.pendingSlots.length, tle: { occurrences: fold.occurrences.length,
        active: fold.active, chronic: fold.chronic, episode: fold.episode, nextTreat: fold.nextTreat },
      incidents: fold.incidents, pendingSeizures: fold.pendingSeizures, unresolvedTests: fold.unresolvedTests };
    if (mbwItem) for (const i of items) {
      const r = rules.get(i.id);
      if (i.id === mbwItem.id || !i.system.installed || !isReflexEnhancer(r)) continue;
      const stop = r === "adrenal-pump" || r === "suprathyroid";
      this.mbw.conflicts.push(stop ? `${i.name}: doesn't work with move-by-wire (p.56–57)`
        : r === "synaptic-accelerator" && (i.system.rating ?? 1) <= 1 ? `${i.name}: Level 1 combines only at triple cost, implanted together (p.57)`
        : `${i.name}: not compatible with move-by-wire (p.39); still counted, the GM's call`);
    }
    return { rules, hasTrigger, mbwItemId: mbwItem?.id ?? null, mbwDisabled: this.mbw.disabled,
      pump: pumpEfficiency(phys, { enhancer, mbw: mbwWorking }), supra: pumpEfficiency(phys, { major: true, mbw: mbwWorking }) };
  }

  /**
   * Replace Strength and Quickness with the four limbs' averages (p.50–51) when a full
   * cyberlimb holds a position, and record every limb number on `system.limbs`.
   * @private
   */
  _applyLimbAverages(mods) {
    const early = mods.limbs;
    Object.assign(this.limbs, { pairBody: early.pairBody, pairs: early.pairs, handPower: early.handPower,
      laceReplacements: early.laceReplacements, rejected: early.selection?.rejected ?? [] });
    this.limbs.preQuickness = this.quickness.value;   // before any average (articulation)
    if (!this._limbModel) return;
    const naturalQ = this._naturalAttribute("quickness", mods);
    const st = limbStats(this._limbModel, {
      naturalStrength: this.strength.value, naturalQuickness: this.quickness.value,
      reactionExemptQuickness: mods.reactionExemptQuickness ?? 0,
      naturalBody: this._naturalAttribute("body", mods),
      quicknessCapBase: naturalQ + (mods.biowareQuickness ?? 0), troll: this.race === "troll" });
    Object.assign(this.limbs, { positions: st.positions, anyCyber: st.anyCyber, caps: st.caps,
      coordinationTN: st.coordinationTN, leadWith: st.leadWith, avgStrength: st.avgStrength,
      avgQuickness: st.avgQuickness, avgQuicknessReaction: st.avgQuicknessReaction });
    if (!st.anyCyber) return;
    const label = game.i18n.localize("SR2E.Limb.Average");
    for (const [attr, avg] of [["strength", st.avgStrength], ["quickness", st.avgQuickness]]) {
      const delta = avg - this[attr].value;
      this[attr].value = avg;
      if (delta) (this.attributeSources[attr] ??= []).push({ name: label, value: delta });
    }
  }

  /**
   * Enhanced articulation's Reaction (Cybertechnology p.56) is LOST when the cyberlimbs
   * really raise Reaction, or when more than two limb positions hold cyber parts
   * (physical model, known sides only). Its +1 skill die always stays.
   * @private
   */
  _applyArticulation(mods) {
    const art = mods.articulationReaction ?? 0;
    this.limbs.articulation = null;
    if (!art) return;
    const L = this.limbs, exempt = mods.reactionExemptQuickness ?? 0;
    const gain = L.anyCyber && reactionBase(L.avgQuicknessReaction, this.intelligence.value, 0)
      > reactionBase(L.preQuickness, this.intelligence.value, exempt);
    const pos = cyberPositions(this._physicalLimbs);
    const lost = gain || pos.count > 2;
    this.limbs.articulation = { lost, why: gain ? "cyberlimb Quickness raises Reaction" : pos.count > 2 ? `${pos.count} limb positions are cyber` : null,
      unknownSides: pos.unknown };
    if (!lost) mods.reaction += art;
  }

  _naturalAttribute(attr, mods = null) {
    // The racial maximum caps a character in CREATION (p.44); afterwards Good Karma may raise an
    // attribute above it at double cost with the GM's agreement (p.192), so it no longer clamps.
    const maxes = this.chargen?.inProgress === false ? {} : (racialProfile(this, CONFIG.SR2E).maxes);
    // CCSS reductions (Cybertechnology p.55) and permanent damage (core p.113) lower the NATURAL
    // rating, floor 1 — subtracted once, after the clamp, so the ceiling drops by the same amount.
    const loss = (this._mbwLoss?.[attr] ?? 0) + (this._permLoss?.[attr] ?? 0);
    // A shapeshifter's form modifiers apply AFTER the base cap and are not limited by it (Companion p.36).
    const form = characterForm(this).attrs[attr] ?? 0;
    if (loss > 0 || form) return Math.max(1, naturalAttribute(this[attr]?.base ?? 0, this[attr]?.racial ?? 0, mods?.edgeAttr?.[attr] ?? 0,
      maxes[attr] ?? null, mods?.edgeMax?.[attr] ?? 0) + form - loss);
    return naturalAttribute(
      this[attr]?.base ?? 0,
      this[attr]?.racial ?? 0,
      mods?.edgeAttr?.[attr] ?? 0,
      maxes[attr] ?? null,
      mods?.edgeMax?.[attr] ?? 0
    );
  }

  /**
   * Calculate final attribute values.
   * The natural attribute (base + racial) is clamped to the racial maximum;
   * cyberware/adept modifiers then apply on top of the clamped natural value.
   * @param {object} mods - Modifier totals from _collectItemModifiers().
   * @private
   */
  _calculateAttributeValues(mods) {
    const aeSources = this._attributeEffectSources();
    // Provenance lives in a top-level EPHEMERAL map, not on system.<attr>.sources:
    // the attribute is a declared SchemaField and V13 may seal it, so an
    // undeclared nested property can be dropped or throw. Top-level derived data
    // on the model is safe (the system assigns lots of it here).
    this.attributeSources = {};
    // The ONE natural-rating source for medical tests (p.113, p.115) and advancement.
    this.naturalAttrs = {};
    for (const attr of ["body", "quickness", "strength", "charisma", "intelligence", "willpower"]) {
      if (this[attr]) {
        this.naturalAttrs[attr] = this._naturalAttribute(attr, mods);
        // For advancement: the unclamped natural rating, the ceiling and the permanent losses.
        const max = (racialProfile(this, CONFIG.SR2E).maxes)[attr];
        (this.naturalInfo ??= {})[attr] = { raw: (this[attr].base ?? 0) + (this[attr].racial ?? 0) + (mods?.edgeAttr?.[attr] ?? 0),
          cap: max == null ? null : max + (mods?.edgeMax?.[attr] ?? 0),
          loss: (this._mbwLoss?.[attr] ?? 0) + (this._permLoss?.[attr] ?? 0),
          form: characterForm(this).attrs[attr] ?? 0 };   // eligibility only; the price is form-free
      }
      if (this[attr]) {
        // .mod at this point = stored value + Active Effect contributions
        // (effects are applied before prepareDerivedData); item mods stack on top.
        this[attr].mod = (this[attr].mod ?? 0) + mods[attr];
        this[attr].value = Math.max(1, this._naturalAttribute(attr, mods) + this[attr].mod);

        // Named sources reconcile to the WHOLE base→value gap the tooltip shows,
        // not just `.mod`: metatype (racial rating bonus) and the Bonus Attribute
        // Point edge are part of the NATURAL rating but still moved the attribute
        // above its bought base, so the player should see them too. Order:
        // metatype, edge, then additive Active Effects + item mods (cyber/bio/adept).
        const named = [];
        const racial = this[attr].racial ?? 0;
        if (racial) {
          const raceKey = (this.race ?? "").charAt(0).toUpperCase() + (this.race ?? "").slice(1);
          named.push({ name: game.i18n.localize(`SR2E.Races.${raceKey}`), value: racial });
        }
        // Bonus Attribute Point edge — attribute its EFFECTIVE points (after the
        // racial-maximum clamp), not the raw purchased amount, so a partly-wasted
        // edge doesn't read as "+N edge" with a phantom "−N other".
        const edgeItems = mods.edgeSources?.[attr] ?? [];
        if (edgeItems.length) {
          const maxes = racialProfile(this, CONFIG.SR2E).maxes;
          const natNoEdge = naturalAttribute(this[attr].base ?? 0, racial, 0, maxes[attr] ?? null, mods?.edgeMax?.[attr] ?? 0);
          const edgeEff = this._naturalAttribute(attr, mods) - natNoEdge;
          if (edgeEff > 0) named.push({ name: edgeItems.map((e) => e.name).join(" + "), value: edgeEff });
        }
        const formMod = characterForm(this).attrs[attr] ?? 0;
        if (formMod) named.push({ name: game.i18n.localize(this.shapeshifter.form === "animal" ? "SR2E.Shapeshift.FormAnimal" : "SR2E.Shapeshift.FormHuman"), value: formMod });
        if (this._mbwLoss?.[attr] > 0) named.push({ name: "CCSS (permanent)", value: -this._mbwLoss[attr] });
        if (this._permLoss?.[attr] > 0) named.push({ name: "Permanent damage", value: -this._permLoss[attr] });
        // Additive effects and item mods are the "improvements" VR2.0's Multiple Improvements rule picks from (p.19).
        named.push(...[...(aeSources[attr] ?? []), ...(mods.sources?.[attr] ?? [])].map(e => ({ ...e, improvement: true })));
        // Anything left over — a non-additive effect (override/multiply) or an
        // unknown contributor — folds into one honest "other" line, so base +
        // every listed source ALWAYS equals the shown value.
        const residual = (this[attr].value - (this[attr].base ?? 0)) - named.reduce((t, s) => t + s.value, 0);
        if (residual) named.push({ name: game.i18n.localize("SR2E.Attr.OtherSource"), value: residual });
        this.attributeSources[attr] = named;
      }
    }
  }

  /**
   * Attribute modifiers contributed by ADDITIVE Active Effects (sustained spells,
   * temporary buffs/penalties), grouped by attribute with the effect's name.
   * Only ADD-mode changes are attributed by name — for override/multiply modes
   * the change value isn't the additive contribution, so those fall into the
   * "other" residual computed by the caller. Effects are applied to
   * `system.<attr>.mod` before prepareDerivedData, so they don't pass through
   * _collectItemModifiers and must be read here.
   * @returns {Record<string,{name:string,value:number}[]>}
   * @private
   */
  /**
   * Cybermancy (optional; Cybertechnology pp.80–84, docs/archive/plans/PLAN-cybertechnology-phase6.md §1, §3):
   * the consequences of NEGATIVE signed Essence, for a character whose operation is on record.
   * Willpower is immune to spells that raise it, loses 1 per half point, and up to 4 come back
   * (never above the rating before cybermancy). Runs after the attributes and limb averages.
   * @private
   */
  _applyCybermancy() {
    let on = false;
    try { on = game.settings.get("sr2e", "cybermancy"); } catch (e) { /* default off */ }
    const f = this._cymFold;
    const neg = Math.max(0, -(this.essence.signed ?? this.essence.value));
    if (!on || !f?.active) { this.cym = null; return; }
    const spellBoost = (this.parent?.appliedEffects ?? []).filter(e => {
      const o = e.origin ? globalThis.fromUuidSync?.(e.origin, { strict: false }) : null;
      return o?.documentName === "Item" && o.type === "spell";
    }).flatMap(e => effectChanges(e).filter(ch => changeIsAdd(ch) && ch.key === "system.willpower.mod"))
      .reduce((t, ch) => t + Math.max(0, Number(ch.value) || 0), 0);
    const w = this.willpower;
    const before = w.value;
    const after = cymWillpower(Math.max(1, w.value - spellBoost), neg, f.established?.willpowerBefore);
    if (after !== before) {
      w.value = after;
      (this.attributeSources.willpower ??= []).push({ name: "Cybermancy", value: after - before });
    }
    this.cym = { neg, band: band(neg), social: cymSocial(neg), magic: magicSurcharge(neg), perPoint: perPoint(neg),
      perceptionTN: 2 * perPoint(neg), searchTN: Math.ceil(3 * neg - 1e-9),
      cds: f.cds, cdsTN: f.cds ? 3 : 0, dead: f.dead, suspended: f.suspended || neg <= 0,
      overflowMax: overflowMax(this.body.value) };
  }

  _attributeEffectSources() {
    const out = { body: [], quickness: [], strength: [], charisma: [], intelligence: [], willpower: [] };
    for (const effect of this.parent?.appliedEffects ?? []) {
      for (const ch of effectChanges(effect)) {
        if (!changeIsAdd(ch)) continue;   // non-additive → residual, not a named line
        const m = /^system\.(body|quickness|strength|charisma|intelligence|willpower)\.mod$/.exec(ch.key ?? "");
        const value = Number(ch.value) || 0;
        if (m && value) out[m[1]].push({ name: effect.name || "Effect", value });
      }
    }
    return out;
  }

  /**
   * Calculate dice pools (SR2E p.84):
   * Combat Pool  = (Quickness + Intelligence + Willpower) / 2, round down
   * Magic Pool   = Sorcery Skill + active bonded power foci
   * Control Pool = Reaction, modified only by a vehicle control rig
   * Hacking Pool = Computer Skill + Reaction (requires a cyberdeck)
   * @private
   */
  _calculateDicePools() {
    // Helper: preserve dice already spent between re-preparations.
    // When a pool is first initialised its saved max is 0; treat that as
    // "full" (no dice spent yet).  Once we have persisted a non-zero max we
    // can derive spent = savedMax - savedValue and carry it forward.
    const applyPool = applyPoolMax;

    // Combat Pool = floor((Quickness + Intelligence + Willpower) / 2), less
    // 1 die per point of heavy-armor Ballistic over Quickness (SR2E p.84).
    const equippedArmor = (this.parent?.items ?? [])
      .filter(i => i.type === "armor" && i.system.equipped && !inAnimalForm("character", this));
    // Combat Sense (SR2E p.125): its level in extra Combat Pool dice — a physical adept's power, in human form.
    const combatSense = combatSenseDice([...(this.parent?.items ?? [])], { physicalAdept: this.magic.type === "physical_adept", powersWork: adeptPowersWork(this) });
    const combatPool = Math.max(0, Math.floor(
      (this.quickness.value + this.intelligence.value + this.willpower.value) / 2
    ) - heavyArmorPoolPenalty(this.quickness.value, equippedArmor)) + combatSense;
    applyPool(this.dicePools.combat, combatPool);

    // Astral Combat Pool = ⌊(Int + Wil + Cha) ÷ 2⌋ (SR2E p.147), for the
    // Awakened. Derived even while not astrally active — a max of 0 would make
    // applyPool forget the dice already spent this turn.
    if (this.magic.type !== "none" && this.dicePools.astral) {
      applyPool(this.dicePools.astral, astralCombatPool({ intelligence: this.intelligence.value,
        willpower: this.willpower.value, charisma: this.charisma.value }));
    }

    // Magic Pool = Sorcery Skill Rating + rating of active bonded power foci
    // (SR2E p.84: "equal to his or her Sorcery Skill Rating... plus the rating
    //  of any applicable power foci")
    if (this.magic.type !== "none" && this.magic.type !== "physical_adept") {
      let sorceryRating = 0;
      let powerFociBonus = 0;
      if (this.parent?.items) {
        for (const item of this.parent.items) {
          if (item.type === "skill" && item.name.toLowerCase() === "sorcery") {
            sorceryRating = item.system.rating;
          }
          if (item.type === "focus" && item.system.focusType === "power" &&
              item.system.bonded && item.system.active) {
            powerFociBonus += item.system.force;
          }
        }
      }
      const magicPool = sorceryRating + powerFociBonus;
      applyPool(this.dicePools.magic, magicPool);
    }

    // Control Pool = Reaction modified ONLY by the vehicle control rig
    // (SR2E p.84: "Reaction bonuses from other sources are of no help") —
    // natural (Q+I)/2 plus 2 per rig level, regardless of other enhancers
    // or whether the rigger is currently jacked in.
    // Rigger 2 (p.16–18): Reaction from natural Quickness, less 1 per move-by-wire level.
    if (this.vehicleControlRig > 0 && this.rigReactionBase != null) {
      applyPool(this.dicePools.control, rigBonuses({ vcr: this.vehicleControlRig, mbw: this.rigMbw, reaction: this.rigReactionBase }).controlPool);
    } else if (this.vehicleControlRig > 0) {
      const naturalReaction = Math.floor((this.quickness.value + this.intelligence.value) / 2);
      applyPool(this.dicePools.control, naturalReaction + 2 * this.vehicleControlRig);
    } else applyPool(this.dicePools.control, 0);

    // Task Pool (5a.0): from WORKING implants only, under Rigger 2 or VR2.0. Its maximum is set in
    // _calculateHackingPool (the encephalon's dice may move there, VR2.0 p.19); the parts are kept for it.
    const W = this.wareLevels ?? this._wareLevels();
    this._taskParts = isRigger2() || isVR2()
      ? taskPoolParts({ encephalon: W.encephalon.rating, cerebralBooster: W.cerebralBooster.rating }) : { encephalon: 0, booster: 0 };
  }

  /**
   * Hacking Pool, after the active deck is snapshotted (its MPCP) and skillsofts are applied. Core (SR2E p.84):
   * Computer Skill + Reaction. VR2.0 (p.18): ⌊(Intelligence + MPCP) ÷ 3⌋, Intelligence with its cyberware and magic
   * increases (the optional Multiple Improvements rule isn't modelled). No deck → 0 (assigned both ways).
   * @private
   */
  _calculateHackingPool() {
    const task = this.dicePools.task, hack = this.dicePools.hacking;
    const parts = this._taskParts ?? { encephalon: 0, booster: 0 };
    const spentOf = (p) => p?.max > 0 ? Math.max(0, p.max - p.value) : 0;
    const taskSpent = spentOf(task), hackSpent = spentOf(hack), storedTaskMax = task?.max ?? 0;
    const mpcp = this.cyberdeck?.mpcp ?? 0;
    const spuHalf = Math.floor((this.wareLevels?.mathSpu.rating ?? 0) / 2);   // Shadowtech p.52
    // VR2.0 p.19: with a Computer chip at or above the AUTHORED native skill, the encephalon's Task dice move to the
    // Hacking Pool — only when that pool exists (the same MPCP test), or the dice would be lost.
    const native = Number(this.parent?.items?.find(i => i.type === "skill" && i.name.toLowerCase() === "computer")?._source?.system?.rating) || 0;
    const moved = isVR2() && mpcp > 0 && parts.encephalon > 0 && (this.computerChip ?? 0) > 0 && this.computerChip >= native ? parts.encephalon : 0;
    this.hackingParts = { moved, spuHalf, intelligence: null, multiple: false };
    if (task) applyPoolMax(task, parts.encephalon + parts.booster - moved);
    if (!(mpcp > 0)) applyPoolMax(hack, 0);
    else {
      // Rigger 2 p.16: a rigger decking loses dice equal to the VCR level, unless a decker datajack or the VCR is off.
      const rigCut = isRigger2() && !this.deckerJack ? (this.vehicleControlRig ?? 0) : 0;
      if (isVR2()) {
        const multiple = multipleImprovementsOn();
        const improvements = (this.attributeSources?.intelligence ?? []).filter(e => e.improvement).map(e => e.value);
        const int = vr2PoolIntelligence({ value: this.intelligence.value, improvements, spuHalf, multiple });
        Object.assign(this.hackingParts, { intelligence: int, multiple });
        applyPoolMax(hack, Math.max(0, vr2HackingPool(int, mpcp) - rigCut) + moved);
      } else applyPoolMax(hack, Math.max(0, computerSkillOf(this).rating + this.reaction.value + spuHalf - rigCut));
    }
    // Spent dice follow a move (VR2.0 p.19): what no longer fits in the shrunk pool stays spent in the other one.
    if (moved) carrySpent(task, hack, taskSpent, moved);
    else if (parts.encephalon && storedTaskMax + parts.encephalon === task?.max) carrySpent(hack, task, hackSpent, parts.encephalon);
  }

  /**
   * Calculate total armor from equipped armor items.
   * @private
   */
  /** Body Control (Grimoire p.34): +1 die per level on Damage Resistance Tests against gases, drugs and poisons. */
  get bodyControlDice() {
    if (this.magic?.type !== "physical_adept" || !adeptPowersWork(this)) return 0;
    return (this.parent?.items ?? []).filter(i => i.type === "adept_power" && adeptPowerKey(i) === "body_control")
      .reduce((t, i) => t + Math.max(1, Number(i.system.level) || 1), 0);
  }

  /** Enhanced Perception (CSH p.104): +1 die per level on Perception Tests, every such power summed; a working adept's. */
  get enhancedPerception() {
    if (this.magic?.type !== "physical_adept" || !adeptPowersWork(this)) return 0;
    return (this.parent?.items ?? []).filter(i => i.type === "adept_power" && adeptPowerKey(i) === "enhanced_perception")
      .reduce((t, i) => t + Math.max(1, Number(i.system.level) || 1), 0);
  }

  /**
   * Mystic Armor (Grimoire p.34): Impact armor, cumulative with worn impact armor, at most the CURRENT Magic Rating;
   * a physical adept's power, in human form. Computed fresh from the items every pass.
   */
  get mysticArmor() {
    if (this.magic?.type !== "physical_adept" || !adeptPowersWork(this)) return 0;
    const lv = (this.parent?.items ?? []).filter(i => i.type === "adept_power" && adeptPowerKey(i) === "mystic_armor")
      .reduce((t, i) => t + Math.max(1, Number(i.system.level) || 1), 0);
    return Math.max(0, Math.min(lv, Number(this.magic.value) || 0));
  }

  _calculateArmor() {
    // Preserve Active Effect contributions (e.g. an Armor spell adding to
    // system.armor.ballistic) — at this point the fields hold source (0) + AEs.
    const aeBallistic = this.armor.ballistic ?? 0;
    const aeImpact = this.armor.impact ?? 0;
    // Worn armor does NOT stack — only the highest rating counts; layered
    // pieces (helmets, form-fitting body armor) add to it (SR2E p.242).
    const worn = wornArmorTotals(
      // Clothing and armor don't shift with a shapeshifter (Companion p.36): none in animal form.
      inAnimalForm("character", this) ? [] : (this.parent?.items ?? []).filter(i => i.type === "armor" && i.system.equipped)
    );
    // Note: troll Dermal Armor is "+1 Body" (SR2E Racial Modifications Table),
    // applied as an extra Body die on Damage Resistance Tests in
    // SR2EActor#rollDamageResistance — it is not an armor rating bonus.
    // Cyber Dermal Plating raises the Body Attribute itself (p.242).
    // Bioware body armor (Orthoskin, Shadowtech p.17) is a subdermal layer that
    // ADDS on top of worn armor (it does not compete for the highest-rating slot).
    // Bioware (Orthoskin) and cyber-implant armor (Bone Lacing, Dermal Plating)
    // both add on top of worn armor while installed (Shadowtech p.17, p.42).
    let implantBallistic = 0, implantImpact = 0;
    for (const i of this.parent?.items ?? []) {
      if ((i.type === "bioware" || i.type === "cyberware") && workingImplant(this.parent, i)) {
        // Bone lacing (the only implant with an unarmed Power bonus) loses armor to
        // complete cyber replacements (Cybertechnology p.50).
        const lace = i.type === "cyberware" && (i.system.unarmedPowerBonus ?? 0) > 0;
        const reps = this.limbs?.laceReplacements ?? 0;
        implantBallistic += lace ? lacingArmor(i.system.armorBallistic ?? 0, reps) : (i.system.armorBallistic ?? 0);
        implantImpact    += lace ? lacingArmor(i.system.armorImpact ?? 0, reps) : (i.system.armorImpact ?? 0);
      }
    }
    this.armor.ballistic = worn.ballistic + aeBallistic + implantBallistic;
    this.armor.impact = worn.impact + aeImpact + implantImpact + this.mysticArmor;
  }

  /**
   * Get the wound penalty (Injury Modifier) based on current damage.
   *
   * SR2E Damage Modifiers Table (p.112): a column reaches Light at 1 box,
   * Moderate at 3, Serious at 6 (Deadly at 10 = unconscious; no modifier
   * listed, capped at +3 here). Condition Levels are cumulative ACROSS the
   * Physical and Stun columns — e.g. Moderate Stun + Light Physical = +3.
   *
   * Shadowtech automation: an installed **Damage Compensator** suppresses a
   * track's modifier while that track sits at or below its Rating (p.24), and an
   * ACTIVE **Pain Editor** ignores mental/Stun penalties outright (p.26).
   * @returns {number}
   */
  get woundPenalty() {
    let compensator = 0, ignoreStun = false;
    for (const i of this.parent?.items ?? []) {
      const s = i.system;
      if (i.type !== "bioware" || !workingImplant(this.parent, i)) continue;
      if (s.damageCompensator) compensator = Math.max(compensator, s.rating || 0);
      if (s.ignoresStunPenalty && (!s.triggered || s.active)) ignoreStun = true;
    }
    return compensatedWoundPenalty(
      this.conditionMonitor.physical.value,
      withdrawalStun(this),
      { compensator, ignoreStun }
    );
  }

  /**
   * Get the current wound level label (worst of the two columns).
   * Boxes per level: Light=1, Moderate=3, Serious=6, Deadly=10.
   */
  get woundLevel() {
    const maxDamage = Math.max(
      this.conditionMonitor.physical.value,
      this.conditionMonitor.stun.value
    );
    if (maxDamage >= 10) return "Deadly";
    if (maxDamage >= 6)  return "Serious";
    if (maxDamage >= 3)  return "Moderate";
    if (maxDamage >= 1)  return "Light";
    return "Undamaged";
  }

  /**
   * Biosystem overstress (Shadowtech p.7): while the Body Index exceeds its cap
   * the character makes ALL Body Success Tests at +1 TN per point, or fraction
   * thereof, over — until the Index drops back under their natural Body.
   * @returns {number}
   */
  get bodyOverstressTN() {
    return overstressPenalty(this.bodyIndex?.value, this.bodyIndex?.max);
  }

  /**
   * Universal TN penalty from an over-spec'd cranial cyberdeck (Matrixware,
   * Shadowtech p.54): an installed MPCP above 1.5 × Intelligence (round up)
   * inflicts +4 on the target number of EVERY action, "across the board".
   * Applies whether or not the deck is currently active — the hardware is in
   * the decker's skull either way.
   * @returns {number}
   */
  get mpcpOverloadPenalty() {
    let mpcp = 0;
    for (const i of this.parent?.items ?? []) {
      if (i.type === "cyberware" && i.system.cranialDeck && workingImplant(this.parent, i)) {
        mpcp = Math.max(mpcp, i.system.deck?.mpcp ?? 0);
      }
    }
    if (mpcp <= 0) return 0;
    return mpcp > mpcpMaxRating(this.intelligence?.value ?? 0) ? MPCP_OVERLOAD_TN : 0;
  }

  /**
   * Universal TN penalty from sustained spells: +2 per spell being
   * sustained by concentration (spell locks exempt). SR2E p.130.
   * @returns {number}
   */
  get sustainPenalty() {
    let count = 0;
    for (const item of this.parent?.items ?? []) {
      if (item.type === "spell" && item.system.sustaining && !item.system.spellLocked && !item.system.quickened
          && !elementalHolderOf(item)) count++;   // an elemental holding it pays instead (p.142)
    }
    return 2 * count;
  }

  /** Astral Reaction = twice Intelligence, i.e. Astral Quickness (Intelligence) + Intelligence (SR2E p.149). */
  get astralReaction() {
    // A shapeshifter's Astral Quickness is its Quickness (Companion p.37).
    const ss = shapeshifterAstral("character", this);
    return ss ? ss.quickness + this.intelligence.value : astralReaction(this.intelligence.value);
  }

  /**
   * Check if the character is a magician of any type.
   */
  get isMagical() {
    return this.magic.type !== "none";
  }

  /**
   * Check if character has decking capability.
   */
  get isDecker() {
    return this.cyberdeck.mpcp > 0;
  }

  /**
   * Check if character is a rigger.
   */
  get isRigger() {
    return this.vehicleControlRig > 0;
  }
}

/**
 * Data model for NPCs / Grunts.
 */
export class NPCData extends SR2EDataModel {
  static defineSchema() {
    const fields = foundry.data.fields;
    return {
      biography: new fields.HTMLField({ initial: "" }),
      race: new fields.StringField({ required: true, initial: "human" }),
      professionalRating: new fields.NumberField({ integer: true, initial: 1, min: 0, max: 6 }),

      // Attributes
      body: SR2EDataModel.attributeField(3),
      quickness: SR2EDataModel.attributeField(3),
      strength: SR2EDataModel.attributeField(3),
      charisma: SR2EDataModel.attributeField(3),
      intelligence: SR2EDataModel.attributeField(3),
      willpower: SR2EDataModel.attributeField(3),
      // No upper bound: critters print Essence above 6 (vampires 2D6, shapeshifters 8) and Essence
      // Drain raises it to twice the creature type's maximum (core p.217) — a per-type cap the GM
      // applies (docs/archive/plans/PLAN-npc-essence.md). A schema max silently reset such stat blocks to 6.
      essence: new fields.SchemaField({
        value: new fields.NumberField({ initial: 6.0, min: 0 }),
        max: new fields.NumberField({ initial: 6.0, min: 0 }),
        signed: new fields.NumberField({ required: false, nullable: true, initial: null }),
        manualSigned: new fields.NumberField({ required: false, nullable: true, initial: null })
      }),
      // Body Index (Shadowtech p.6). GM-typed, like Essence above — NPCs are
      // stat blocks, so implants aren't summed from items the way they are for
      // characters. Typing a value here is enough to drive everything
      // downstream: biosystem overstress on Body tests and the bioware
      // interference penalty when someone magically heals this NPC.
      bodyIndex: new fields.SchemaField({
        value: new fields.NumberField({ required: true, initial: 0, min: 0 }),
        max: new fields.NumberField({ required: true, integer: true, initial: 0, min: 0 })
      }),
      magic: new fields.SchemaField({
        value: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
        max: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
        tradition: new fields.StringField({ initial: "none" }),
        type: new fields.StringField({ initial: "none" }),
        totem: new fields.StringField({ initial: "" })
      }),
      reaction: new fields.SchemaField({
        base: new fields.NumberField({ integer: true, initial: 3, min: 0 }),
        mod: new fields.NumberField({ integer: true, initial: 0 }),
        value: new fields.NumberField({ integer: true, initial: 3, min: 0 })
      }),

      // Condition
      conditionMonitor: new fields.SchemaField({
        physical: SR2EDataModel.conditionMonitorField(),
        stun: SR2EDataModel.conditionMonitorField(),
        overflow: new fields.NumberField({ integer: true, initial: 0, min: 0 })
      }),

      // Armor
      armor: new fields.SchemaField({
        ballistic: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
        impact: new fields.NumberField({ integer: true, initial: 0, min: 0 })
      }),

      // Dice Pools
      dicePools: new fields.SchemaField({
        combat: SR2EDataModel.resourceField(0, 0),
        magic: SR2EDataModel.resourceField(0, 0),
        astral: SR2EDataModel.resourceField(0, 0)
      }),

      // Dual-natured (SR2E p.148): present on both planes at once — can fight and
      // be fought in astral space, keeping the same Attributes and physical armor.
      dualNatured: new fields.BooleanField({ initial: false }),

      // Shapeshifter (core p.227–229): Regeneration, Allergy + Vulnerability to its bane.
      shapeshifter: new fields.SchemaField({
        enabled: new fields.BooleanField({ initial: false }),
        bane: new fields.StringField({ initial: "silver", blank: true })
      }),
      // Alternate forms, each a printed stat block (shapeshifters' animal form, the Kludde's three forms).
      // activeForm "" (or an unknown key) = the actor's own printed block.
      forms: new fields.ArrayField(new fields.SchemaField({
        key: new fields.StringField({ initial: "", blank: true }),
        name: new fields.StringField({ initial: "", blank: true }),
        img: new fields.StringField({ initial: "", blank: true }),
        body: new fields.NumberField({ integer: true, initial: 1, min: 0 }),
        quickness: new fields.NumberField({ integer: true, initial: 1, min: 0 }),
        strength: new fields.NumberField({ integer: true, initial: 1, min: 0 }),
        charisma: new fields.NumberField({ integer: true, initial: 1, min: 0 }),
        intelligence: new fields.NumberField({ integer: true, initial: 1, min: 0 }),
        willpower: new fields.NumberField({ integer: true, initial: 1, min: 0 }),
        reactionMod: new fields.NumberField({ integer: true, initial: 0 }),
        initiativeDice: new fields.NumberField({ integer: true, initial: 1, min: 1 }),
        ballistic: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
        impact: new fields.NumberField({ integer: true, initial: 0, min: 0 })
      })),
      activeForm: new fields.StringField({ initial: "", blank: true }),

      // An Awakened NPC perceives and projects like a character (p.145–147).
      astralState: new fields.StringField({ initial: "none", choices: {
        none: "SR2E.Astral.None", perceiving: "SR2E.Astral.Perceiving", projecting: "SR2E.Astral.Projecting"
      }}),

      // Initiative
      initiative: new fields.SchemaField({
        base: new fields.NumberField({ integer: true, initial: 3, min: 0 }),
        dice: new fields.NumberField({ integer: true, initial: 1, min: 1 }),
        mod: new fields.NumberField({ integer: true, initial: 0 }),
        value: new fields.NumberField({ integer: true, initial: 3, min: 0 })
      }),

      // Threat Rating
      threatRating: new fields.NumberField({ integer: true, initial: 1, min: 0 }),
      // p.187 "If using Threat Ratings": the GM's per-NPC switch. On (with a rating above 0), the NPC adds its Threat
      // dice to every test and uses no standard Dice Pools (npcThreat). Off by default: existing NPCs are unchanged.
      threatDice: new fields.BooleanField({ initial: false }),
      // Dice added to the Combat Pool: a bonus baked into a stat block, e.g. an adept's Combat Sense (core p.169)
      // on an NPC converted from an archetype (sr2e-chargen's NPC builder). 0 = none.
      combatPoolBonus: new fields.NumberField({ integer: true, initial: 0, min: 0 }),

      // Nuyen
      nuyen: new fields.NumberField({ initial: 0, min: 0 }),

      // Movement
      movement: new fields.SchemaField({
        walk: new fields.NumberField({ integer: true, initial: 3, min: 0 }),
        run: new fields.NumberField({ integer: true, initial: 9, min: 0 })
      })
    };
  }

  /** @override */
  prepareDerivedData() {
    // The stat-block numbers come from the ONE shared derivation (module/rules/npc-rules.mjs, also the app's).
    this.awakened = this.magic.type !== "none" || (this.magic.value ?? 0) > 0
      || (this.parent?.items ?? []).some(i => i.type === "spell");
    const d = npcDerived(this, { awakened: this.awakened, armorItems: [...(this.parent?.items ?? [])],
      threat: npcThreat("npc", this) });
    for (const attr of ["body", "quickness", "strength", "charisma", "intelligence", "willpower"]) this[attr].value = d.attributes[attr];

    // Body Index cap = the NPC's natural (unmodified) Body — Shadowtech p.6.
    this.bodyIndex.max = this.body.base;

    // Reaction
    this.reaction.base = d.reactionBase;
    this.reaction.value = d.reaction;

    // Initiative base = Adjusted Reaction. The wound Initiative Modifier reduces
    // Reaction at roll time (SR2E Damage Modifiers Table, p.112).
    this.initiative.base = this.reaction.value;
    this.initiative.value = this.reaction.value;

    // Combat Pool — preserve spent dice across re-preparations
    const combatPool = d.combatPool;
    const npcSpent = this.dicePools.combat.max > 0
      ? Math.max(0, this.dicePools.combat.max - this.dicePools.combat.value)
      : 0;
    this.dicePools.combat.max   = combatPool;
    this.dicePools.combat.value = Math.max(0, combatPool - npcSpent);
    // The typed Magic Pool: 0 in threat mode (p.187), else the stored one — reassigned from _source in BOTH
    // directions, so switching threat mode off brings it back.
    const srcMagic = this.parent?._source?.system?.dicePools?.magic;
    this.dicePools.magic.max = d.threat ? 0 : (srcMagic?.max ?? this.dicePools.magic.max);
    this.dicePools.magic.value = d.threat ? 0 : (srcMagic?.value ?? this.dicePools.magic.value);

    // Awakened (set above): the NPC sheet has no Magic field, and stat-block magicians
    // carry spells with magic.type "none", so any of the three marks it.
    // Astral Combat Pool for the Awakened (p.147), spent dice preserved the
    // same way; and while projecting, Astral Initiative (p.147).
    // Extra Initiative dice from Active Effects (a drug, a spell), as for
    // characters: initiative.mod is the effect hook (it was unused on NPCs).
    this.initiative.dice = d.initiativeDice;
    if (this.awakened) {
      const astralMax = d.astralPool;
      const astralSpent = this.dicePools.astral.max > 0
        ? Math.max(0, this.dicePools.astral.max - this.dicePools.astral.value) : 0;
      this.dicePools.astral.max   = astralMax;
      this.dicePools.astral.value = Math.max(0, astralMax - astralSpent);
      if (this.astralState === "projecting") {
        this.initiative.base = this.astralReaction + 15;
        this.initiative.value = this.initiative.base;
        this.initiative.dice = 1;
      }
    } else {
      // Mundane (or no longer Awakened): nothing astral survives from a
      // previous preparation.
      this.astralState = "none";
      this.dicePools.astral.max = 0;
      this.dicePools.astral.value = 0;
    }

    // Movement
    this.movement.walk = d.walk;
    this.movement.run = d.run;

    // Condition monitors, less the boxes lost to substances (Shadowtech p.87, p.99).
    // NPC Essence is a stat-block number: its drug loss is reported, not derived.
    const npcLoss = substancesOf(this.parent).monitorLoss;
    this.conditionMonitor.physical.max = Math.max(0, 10 - npcLoss);
    this.conditionMonitor.stun.max = Math.max(0, 10 - npcLoss);

    // Armor = the stat-block base + equipped armor items (highest worn rating
    // + layered pieces, SR2E p.242), so a GM can swap armor on the fly.
    this.armor.ballistic = d.armor.ballistic;
    this.armor.impact    = d.armor.impact;
  }

  /**
   * Initiative dice from the authored stat block, re-set BEFORE Active Effects
   * apply, so the projecting override (1 die) never outlives the projection
   * and an effect's bonus dice still land on top.
   * @override
   */
  prepareBaseData() {
    super.prepareBaseData?.();
    this.initiative.dice = this.parent?._source?.system?.initiative?.dice ?? this.initiative.dice;
    // The active FORM's stat block is the baseline, set every pass in both directions BEFORE Active Effects
    // apply (so every effect mode lands on top of it, and clearing the form restores the printed block).
    const src = this.parent?._source?.system;
    if (!src) return;
    const form = activeFormOf(this);
    for (const a of ["body", "quickness", "strength", "charisma", "intelligence", "willpower"]) {
      this[a].base = form ? form[a] : (src[a]?.base ?? this[a].base);
    }
    this.reaction.mod = form ? form.reactionMod : (src.reaction?.mod ?? 0);
    if (form) this.initiative.dice = form.initiativeDice;
    this.armor.ballistic = form ? form.ballistic : (src.armor?.ballistic ?? 0);
    this.armor.impact = form ? form.impact : (src.armor?.impact ?? 0);
  }

  /** Astral Reaction (SR2E p.147) — as for characters. */
  get astralReaction() {
    return astralReaction(this.intelligence.value);
  }

  /**
   * Get the wound penalty (Injury Modifier) based on current damage.
   * Cumulative across the Physical and Stun columns — see CharacterData.
   * @returns {number}
   */
  get woundPenalty() {
    return totalWoundPenalty(
      this.conditionMonitor.physical.value,
      withdrawalStun(this)
    );
  }

  /**
   * Biosystem overstress (Shadowtech p.7) — see CharacterData#bodyOverstressTN.
   * Present here so the Body-test plumbing treats NPCs identically.
   * @returns {number}
   */
  get bodyOverstressTN() {
    return overstressPenalty(this.bodyIndex?.value, this.bodyIndex?.max);
  }

  /**
   * Universal TN penalty from sustained spells (+2 each, spell locks exempt).
   * @returns {number}
   */
  get sustainPenalty() {
    let count = 0;
    for (const item of this.parent?.items ?? []) {
      if (item.type === "spell" && item.system.sustaining && !item.system.spellLocked && !item.system.quickened) count++;
    }
    return 2 * count;
  }

  /**
   * Get the current wound level label (worst of the two columns).
   * Boxes per level: Light=1, Moderate=3, Serious=6, Deadly=10.
   */
  get woundLevel() {
    const maxDamage = Math.max(
      this.conditionMonitor.physical.value,
      this.conditionMonitor.stun.value
    );
    if (maxDamage >= 10) return "Deadly";
    if (maxDamage >= 6)  return "Serious";
    if (maxDamage >= 3)  return "Moderate";
    if (maxDamage >= 1)  return "Light";
    return "Undamaged";
  }
}

/**
 * Data model for Vehicles.
 */
/** A production vehicle's body category from its driving skill (customization plan C2.8; tires need bike/car). */

export class VehicleData extends SR2EDataModel {
  static defineSchema() {
    const fields = foundry.data.fields;
    return {
      citation: SR2EDataModel.citationField(),   // chargen M1b: where the vehicle is printed
      vehicleType: new fields.StringField({ initial: "ground" }),
      // Rigger 2 Vehicle Points class (p.42; docs/archive/plans/PLAN-vehicles-phase2.md 3a.1); blank = derived (chase.mjs classOf).
      r2Class: new fields.StringField({ initial: "", blank: true, choices: ["", ...Object.keys(VEHICLE_POINTS)] }),
      // Driving skill override (e.g. "bike"); empty = type default from
      // CONFIG.SR2E.vehicleSkillDefaults
      skill: new fields.StringField({ initial: "", blank: true }),
      handling: new fields.NumberField({ integer: true, initial: 3, min: 0 }),
      speed: new fields.NumberField({ integer: true, initial: 60, min: 0 }),
      acceleration: new fields.NumberField({ integer: true, initial: 5, min: 0 }),
      body: new fields.NumberField({ integer: true, initial: 3, min: 0 }),
      armor: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
      signature: new fields.NumberField({ integer: true, initial: 2, min: 0 }),
      pilot: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
      sensor: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
      // Explicit sensor presence (R2 p.27, p.31; plan 4a.3): null = auto (Sensor > 0 or a Sensors item); true marks a
      // Rating-0 system (rangefinders, ultrasound, laser proximity; 250 m), false = no sensors at all.
      sensorInstalled: new fields.BooleanField({ nullable: true, initial: null }),
      // Stress Rating (Rigger 2 p.25–26; docs/archive/plans/PLAN-vehicles-phase2.md 2a.3): written only by the GM vehicle op. Its
      // permanent part is derived from the engine records (flags.sr2e.engineStress), never stored.
      stress: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
      cargo: new fields.NumberField({ initial: 0, min: 0 }),
      load: new fields.NumberField({ initial: 0, min: 0 }),
      seating: new fields.StringField({ initial: "2" }),
      cost: new fields.NumberField({ initial: 0, min: 0 }),
      availability: new fields.StringField({ initial: "" }),
      conditionMonitor: new fields.SchemaField({
        value: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
        max: new fields.NumberField({ integer: true, initial: 10, min: 0 })
      }),
      autonav: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
      notes: new fields.HTMLField({ initial: "" }),
      // The design: version 2 is the Workshop's (module/apps/vehicle-workshop.mjs; `choices` drives
      // module/rules/vehicle-design.mjs). Version 1 fields below are the old Design tab's, kept so the Workshop can
      // convert them; nothing else reads them.
      design: new fields.SchemaField({
        chassisKey:    new fields.StringField({ initial: "", blank: true }),
        powerPlantKey: new fields.StringField({ initial: "", blank: true }),
        improvements: new fields.SchemaField({
          handling:     new fields.NumberField({ integer: true, initial: 0, min: 0 }),
          speed:        new fields.NumberField({ integer: true, initial: 0, min: 0 }),
          acceleration: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
          armor:        new fields.NumberField({ integer: true, initial: 0, min: 0 }),
          cargo:        new fields.NumberField({ initial: 0, min: 0 }),
          load:         new fields.NumberField({ initial: 0, min: 0 }),
          economy:      new fields.NumberField({ integer: true, initial: 0, min: 0 }),
          signature:    new fields.NumberField({ integer: true, initial: 0, min: 0 }),
          fuel:         new fields.NumberField({ integer: true, initial: 0, min: 0 })
        }),
        modDP:  new fields.NumberField({ initial: 0, min: 0 }),
        markUp: new fields.NumberField({ initial: 1, min: 0 }),
        // Version 2 (docs/archive/plans/PLAN-vehicle-builder.md): the Workshop's choices for module/rules/vehicle-design.mjs.
        // Version 1 = the old Design tab's fields above, never repriced on load.
        version: new fields.NumberField({ integer: true, initial: 1, min: 1 }),
        choices: new fields.ObjectField({ initial: {} }),
        // 2 = the stored stats are the BASE (design options only; every mod's effects are derived on top, plan C1). A v2
        // design saved by 0.143.0 (baked design-mod effects) stays 0 until converted (module/vehicle-base.mjs).
        baseVersion: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
        // The chassis' category and whether it's a transport/tractor, for mods' per-category effects (modEffect).
        category: new fields.StringField({ initial: "", blank: true }),
        transport: new fields.BooleanField({ initial: false }),
        // Classification traits for per-class customization values (plan C2.8): drone, transport, tractor, truck,
        // zeppelin, electricAircraft. The Workshop writes them; the GM ticks them on a production vehicle.
        traits: new fields.ArrayField(new fields.StringField(), { initial: [] }),
        // The design options' fixed consumption (fuel tank, hydrofoil, amenities, medical gear), for the capacity rule.
        optionCf: new fields.NumberField({ initial: 0, min: 0 }),
        optionLoad: new fields.NumberField({ initial: 0, min: 0 }),
        restrictedCf: new fields.NumberField({ initial: 0, min: 0 })
      }),
      // The Rigger 2 stat line (p.148 format) beyond the ratings above. All additive: nothing existing changes meaning.
      handlingOffRoad: new fields.NumberField({ integer: true, initial: null, nullable: true, min: 0 }),
      // Tires (Rigger 2 p.146): "" = as the book assumes (dual-purpose with drive-by-wire / improved suspension, else standard).
      // A production vehicle's power plant cost in ¥, entered by the GM (engine customization parts, R2 p.120; ruling 8).
      plantCost: new fields.NumberField({ initial: null, nullable: true, min: 0 }),
      tires: new fields.StringField({ initial: "", blank: true, choices: { "": "As fitted (book default)", standard: "Standard", performance: "Performance", offRoad: "Off-road", dualPurpose: "Dual-purpose" } }),
      stallSpeed: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
      economy: new fields.NumberField({ initial: 0, min: 0 }),
      economyUnit: new fields.StringField({ initial: "", blank: true }),
      economyIdle: new fields.StringField({ initial: "", blank: true }),
      fuelType: new fields.StringField({ initial: "", blank: true }),
      fuelSize: new fields.NumberField({ initial: 0, min: 0 }),
      // Fuel left (R2 p.81, optional r2Fuel): blank = a full tank. Changed only by the GM op `fuel` (6a.1).
      fuelLevel: new fields.NumberField({ initial: null, nullable: true, min: 0 }),
      fuelUnit: new fields.StringField({ initial: "", blank: true }),
      entryPoints: new fields.StringField({ initial: "", blank: true }),
      ltProfile: new fields.StringField({ initial: "", blank: true }),
      setupTime: new fields.StringField({ initial: "", blank: true }),
      otherFeatures: new fields.StringField({ initial: "", blank: true }),
      seatingExtra: new fields.NumberField({ initial: 0, min: 0 }),
      designPointValue: new fields.NumberField({ initial: 0, min: 0 }),
      streetIndex: new fields.NumberField({ initial: 0, min: 0 }),
      // Rigger 2 p.67 (5a.4): a robotic Learning Pool — blank dice = the Pilot Rating for a robot, 0 otherwise; a scope
      // ("Search & Rescue") limits it to tests the roller declares within it. Printed non-robots have one too.
      learningPool: new fields.SchemaField({
        dice: new fields.NumberField({ integer: true, initial: null, nullable: true, min: 0 }),
        scope: new fields.StringField({ initial: "", blank: true })
      }),
      // Robots only (p.67): added to the robot's own tests as an NPC's Threat dice are (core p.187); 0 = none.
      threatRating: new fields.NumberField({ integer: true, initial: 0, min: 0 })
    };
  }

  /** @override */
  prepareDerivedData() {
    // Standard 10-box damage track: Light at 1, Moderate at 3, Serious at 6,
    // Destroyed at 10 — vehicle damage levels per SR2E p.109.
    this.conditionMonitor.max = 10;
    // Permanent Stress = the engine records' sum (R2 p.120); the Stress Rating never reads below it.
    this.stressPermanent = permanentStress(this.parent?.flags?.sr2e?.engineStress);
    this.stressRating = Math.max(this.stress ?? 0, this.stressPermanent);

    // The effective stats (docs/archive/plans/PLAN-vehicle-customization.md C1): the stored stats are the BASE and every installed
    // mod's effects come on top, from the ONE effect pass the Workshop also uses (applyModEffects). Recomputed from the
    // stored fields every preparation, never written back. A 0.143.0 Workshop design that isn't converted yet
    // (design.baseVersion < 2) still has its design mods baked in, so only Armor/Signature are added, as before.
    // A bought modification whose removal record is written is gone at once, even before its deletion lands (C3.6).
    // Subsystem damage (R2 p.85–87, optional; 6a.4): each damaged mod's worst level, derived from live records.
    const subsys = r2Option("r2Subsystems") && this.parent ? subsystemState(this.parent) : null;
    const v = vehicleEffective(this, this.parent?.items ?? [], { removed: this.parent?.flags?.sr2e?.custDelivery ?? {}, subsysItems: subsys?.items ?? null });
    const { mods, build } = v;
    this.baseConverted = v.baseConverted;
    this.effective = v.effective;
    // Fuel grade (R2 p.83, optional r2FuelGrades): Acceleration and Economy, derived each preparation after the mods.
    const grade = r2Option("r2FuelGrades") ? this.parent?.flags?.sr2e?.fuelGrade : null;
    if (grade) {
      const g = fuelGradeEffects(grade.grade, grade.custom);
      this.effective.acceleration = Math.max(0, (Number(this.effective.acceleration) || 0) + g.acceleration);
      this.effective.economy = Math.round((Number(this.effective.economy) || 0) * g.economy * 1000) / 1000;
    }
    // Built-in subsystem effects (Handling, engine, Body, Armor), derived — reassigned every preparation.
    if (subsys) applySubsystemEffects(this.effective, subsys, Number(this.body) || 0);
    // Operability (plan 6.0): per item its worst live level; the Control Box's — reassigned every preparation.
    this.subsysItems = subsys?.items ?? {};
    this.subsysControlBox = subsys?.controlBox ?? null;
    // Mechanical arms (R2 p.35, p.145; 5c): each WORKING arm item's Strength = effective Body × Body + its bought-up
    // Strength (the item's rating). Reassigned every preparation, so a removed or unfinished arm leaves nothing behind.
    // Subsystem damage (6a.4): Serious or Deadly = inoperable; Light / Moderate reduce it as a device rating (Table 8).
    this.effective.arms = (this.parent?.items ?? []).filter(i => i.type === "vehicle_mod" && isMechanicalArms(i) && liveMod(i)
      && !["S", "D"].includes(this.subsysItems?.[i.id]))
      .map(i => {
        // Damage reduces the BOUGHT-UP Strength (the device's bonus), never the Body² base; an arm with no bonus to
        // reduce takes Table 8's +1 / +3 TN on tests using it instead (c5c r2 #1).
        const lvl = this.subsysItems?.[i.id], bonus = Math.max(0, Number(i.system.rating) || 0);
        const tnMod = lvl && !bonus ? (NO_BONUS_TN[lvl] ?? 0) : 0;
        return { itemId: i.id, name: i.name, strength: armStrength(this.effective.body, lvl ? reducedBonus(bonus, lvl) : bonus), tnMod, damaged: lvl ?? null };
      });
    // Autosofts (R2 p.99–100): a drone's working TAPS / ClearSight ratings, reassigned every preparation (none off a drone).
    this.effective.autosofts = isDroneSystem(this, globalThis.CONFIG?.SR2E?.vehicleDesignTables)
      ? autosoftRatings(this.parent?.items ?? [], { removed: this.parent?.flags?.sr2e?.custDelivery ?? {}, subsys: this.subsysItems })
      : { gunnery: 0, perception: 0 };
    // Usable Cargo and Load: the effective gross − the design options − every mod's consumption (the one capacity
    // rule, module/rules/vehicle-design.mjs; Rigger 2 p.113, p.115, p.120).
    const use = mountUse(this.parent?.items ?? [], { vehicleType: this.vehicleType });   // mounted weapons (R2 p.132–133)
    const cap = vehicleCapacity({ cargo: this.effective.cargo, load: this.effective.load, optionCf: this.design.optionCf,
      optionLoad: this.design.optionLoad, restrictedCf: this.design.restrictedCf,
      weaponLoad: use.load, weaponCf: use.cf }, mods, build);
    this.cargoFree = cap.cargoFree;
    this.loadFree = cap.loadFree;
  }

  /** Effective ratings: the stored base + installed mods' effects (prepareDerivedData). */
  get effectiveArmor() { return this.effective?.armor ?? this.armor ?? 0; }
  get effectiveSignature() { return this.effective?.signature ?? this.signature ?? 0; }
  get effectiveHandling() { return this.effective?.handling ?? this.handling ?? 0; }
  get effectiveHandlingOffRoad() { return this.effective?.handlingOffRoad ?? this.handlingOffRoad; }
  get effectiveAcceleration() { return this.effective?.acceleration ?? this.acceleration ?? 0; }
  /** What the effective stats add to the base, for the sheet's "base → effective" display. */
  get modArmor() { return this.effectiveArmor - (this.armor || 0); }
  get modSignature() { return this.effectiveSignature - (this.signature || 0); }

  /**
   * Current vehicle damage level (SR2E p.109).
   * @returns {"Undamaged"|"Light"|"Moderate"|"Serious"|"Destroyed"}
   */
  get damageLevel() {
    const v = this.conditionMonitor.value;
    if (v >= 10) return "Destroyed";
    if (v >= 6)  return "Serious";
    if (v >= 3)  return "Moderate";
    if (v >= 1)  return "Light";
    return "Undamaged";
  }

  /** TN penalty to the driver's tests from vehicle damage (p.109). */
  get damageTnMod() {
    return CONFIG.SR2E.vehicleDamageMods[this.damageLevel]?.tn ?? 0;
  }

  /** Initiative penalty from vehicle damage (p.109). */
  /** A robot (R2 p.67; 5a.4): the design trait the R2 module stamps on its robots. */
  get isRobot() { return (this.design?.traits ?? []).includes("robot"); }
  /** The Learning Pool's size: the printed dice, else the Pilot Rating for a robot (p.67). */
  get learningPoolDice() {
    const d = this.learningPool?.dice;
    return d != null ? d : this.isRobot ? (this.effective?.pilot ?? this.pilot ?? 0) : 0;
  }

  get damageInitMod() {
    return CONFIG.SR2E.vehicleDamageMods[this.damageLevel]?.init ?? 0;
  }

  /** Cruising speed after the damage speed multiplier (p.109). */
  get effectiveSpeed() {
    const factor = CONFIG.SR2E.vehicleDamageMods[this.damageLevel]?.speed ?? 1;
    return Math.floor((this.effective?.speed ?? this.speed) * factor);
  }

  /** The driving skill key for this vehicle (override or type default). */
  get drivingSkill() {
    return this.skill || CONFIG.SR2E.vehicleSkillDefaults[this.vehicleType] || "car";
  }
}

/**
 * Data model for Spirits/Elementals.
 */
export class SpiritData extends SR2EDataModel {
  static defineSchema() {
    const fields = foundry.data.fields;
    return {
      spiritType: new fields.StringField({ initial: "nature" }),
      force: new fields.NumberField({ integer: true, initial: 1, min: 1 }),
      domain: new fields.StringField({ initial: "" }),
      services: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
      maxServices: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
      // UUID of the conjuring character (set when summoned via rollConjuring)
      conjurerUuid: new fields.StringField({ initial: "", blank: true }),
      // Elemental services (SR2E p.141–142). Only Aid Sorcery and Spell
      // Sustaining are tracked; "" is idle (physical service stays the manual
      // service counter). Every change goes through elementalTransition.
      service: new fields.StringField({ initial: "", blank: true, choices: { "": "", aid: "aid", sustain: "sustain" } }),
      // Force used up by Aid Sorcery dice or sustained Combat Turns: "its Force
      // is reduced". `force` stays the full Force a re-call restores.
      forceUsed: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
      sustainingSpellUuid: new fields.StringField({ initial: "", blank: true }),
      // A spell whose ending (the elemental's Force ran out, p.142) has not
      // finished yet — blocks recasting it until cleanup completes.
      pendingExpireSpellUuid: new fields.StringField({ initial: "", blank: true }),
      // Automatic Combat Turn countdown for a sustain (0.97.0). The clock is the
      // combat's monotonic boundary counter, never its editable round label.
      sustainInstanceId: new fields.StringField({ initial: "", blank: true }),
      sustainCombatId: new fields.StringField({ initial: "", blank: true }),
      // The partial Combat Turn a sustain starts in is not charged.
      sustainFreePending: new fields.BooleanField({ initial: false }),
      sustainChargedSeq: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
      // Identity of the current Aid Sorcery service (Spell Defense reservations
      // are valid only for the service they were made under).
      aidInstanceId: new fields.StringField({ initial: "", blank: true }),

      // Derived from Force
      body: SR2EDataModel.attributeField(1),
      quickness: SR2EDataModel.attributeField(1),
      strength: SR2EDataModel.attributeField(1),
      charisma: SR2EDataModel.attributeField(1),
      intelligence: SR2EDataModel.attributeField(1),
      willpower: SR2EDataModel.attributeField(1),
      essence: new fields.SchemaField({
        value: new fields.NumberField({ initial: 1, min: 0 }),
        max: new fields.NumberField({ initial: 1, min: 0 })
      }),
      reaction: new fields.SchemaField({
        base: new fields.NumberField({ integer: true, initial: 1, min: 0 }),
        mod: new fields.NumberField({ integer: true, initial: 0 }),
        value: new fields.NumberField({ integer: true, initial: 1, min: 0 })
      }),

      conditionMonitor: new fields.SchemaField({
        physical: SR2EDataModel.conditionMonitorField(),
        stun: SR2EDataModel.conditionMonitorField(),
        // Parent-level overflow, which applyDamage reads and writes when damage
        // exceeds the physical monitor. Without it that path computed
        // `undefined + n` on a spirit. (The per-monitor `overflow` inside
        // conditionMonitorField is a different, unused-here field.)
        overflow: new fields.NumberField({ required: true, integer: true, initial: 0, min: 0 })
      }),

      initiative: new fields.SchemaField({
        base: new fields.NumberField({ integer: true, initial: 1, min: 0 }),
        dice: new fields.NumberField({ integer: true, initial: 1, min: 1 }),
        mod: new fields.NumberField({ integer: true, initial: 0 }),
        value: new fields.NumberField({ integer: true, initial: 1, min: 0 })
      }),

      powers: new fields.ArrayField(new fields.StringField()),
      weaknesses: new fields.ArrayField(new fields.StringField()),
      notes: new fields.HTMLField({ initial: "" })
    };
  }

  /** @override */
  prepareDerivedData() {
    // Attributes come from the spirit's STAT PROFILE, not flatly from Force
    // (SR2E Critter Statistics Table, p.234–235). Both elementals and nature
    // spirits name their element/domain in `domain`, so one lookup serves both;
    // an unknown domain falls back to the fire profile, which is the "average"
    // of the four and matches Of Man.
    // An elemental's Force is REDUCED by Aid Sorcery dice and sustained turns
    // (p.141–142), and Force drives everything it is — so everything derives
    // from the effective Force. A nature spirit never uses Force this way.
    this.effectiveForce = Math.max(0, (this.force ?? 0) - (this.forceUsed ?? 0));
    this.depleted = this.effectiveForce === 0;
    const f = this.effectiveForce;
    const key = CONFIG.SR2E?.spiritDomainProfile?.[this.domain] ?? "fire";
    const profile = CONFIG.SR2E?.spiritProfiles?.[key];
    const a = spiritAttributes(profile, f);

    for (const attr of ["body", "quickness", "strength", "charisma", "intelligence", "willpower"]) {
      this[attr].base = a[attr];
      this[attr].value = Math.max(1, a[attr] + this[attr].mod);
    }
    this.essence.value = a.essence;
    this.essence.max = a.essence;

    this.reaction.base = a.reaction;
    this.reaction.value = Math.max(1, a.reaction + this.reaction.mod);

    // Initiative follows the PROFILE'S Reaction, not raw Force — the roll path
    // uses reaction.value, so deriving these from Force let the stored value
    // disagree with what actually got rolled.
    this.initiative.base = this.reaction.value;
    this.initiative.value = Math.max(1, this.reaction.value + this.initiative.mod);

    // Movement multiplier for the in-combat movement limiter, which otherwise
    // falls back to the metatype table and treats a raceless spirit as human ×3.
    this.moveMult = a.moveMult;

    // Standard 10-box monitors. The previous `Force × 2` had no citation and
    // fought the hard-coded 1/3/6/10 wound thresholds — below Force 5 a spirit
    // could never reach Deadly, above Force 5 it had boxes beyond it.
    this.conditionMonitor.physical.max = 10;
    this.conditionMonitor.stun.max = 10;

    // The profile's attack descriptor, for rollSpiritAttack and the sheet.
    // null for air, whose printed Attacks entry is "as Powers".
    this.attackProfile = profile?.attack ?? null;
    this.profileKey = key;
  }
}

/**
 * Data model for IC (Intrusion Countermeasures) in the Matrix.
 */
export class ICData extends SR2EDataModel {
  static defineSchema() {
    const fields = foundry.data.fields;
    return {
      icType: new fields.StringField({ initial: "white" }),
      rating: new fields.NumberField({ integer: true, initial: 1, min: 1 }),

      // The Security Code of the node this IC defends drives its Reaction Time
      // (SR2E p.169). The alert state applies the +50% IC-rating boost (p.168).
      // When hostUuid links a Host actor, its Security Code + alert are pushed
      // here automatically (set once on the host; see the updateActor sync hook).
      hostUuid: new fields.StringField({ initial: "" }),
      securityCode: new fields.StringField({ initial: "green", choices: {
        blue: "blue", green: "green", orange: "orange", red: "red"
      }}),
      alert: new fields.StringField({ initial: "none", choices: {
        none: "none", passive: "passive", active: "active"
      }}),

      // IC Persona attributes
      bod: new fields.NumberField({ integer: true, initial: 1, min: 0 }),
      evasion: new fields.NumberField({ integer: true, initial: 1, min: 0 }),
      masking: new fields.NumberField({ integer: true, initial: 1, min: 0 }),
      sensor: new fields.NumberField({ integer: true, initial: 1, min: 0 }),
      attack: new fields.NumberField({ integer: true, initial: 1, min: 0 }),

      conditionMonitor: new fields.SchemaField({
        value: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
        max: new fields.NumberField({ integer: true, initial: 10, min: 0 })
      }),

      initiative: new fields.SchemaField({
        base: new fields.NumberField({ integer: true, initial: 1, min: 0 }),
        dice: new fields.NumberField({ integer: true, initial: 1, min: 1 }),
        value: new fields.NumberField({ integer: true, initial: 1, min: 0 })
      }),

      specialAbilities: new fields.ArrayField(new fields.StringField()),
      notes: new fields.HTMLField({ initial: "" }),

      // VR2.0 (docs/archive/plans/PLAN-vr2-part2.md §3): the IC program, which sets its class; its
      // defensive options (p.50); and a generation bumped on every crash, so a reset IC
      // starts with no maneuver records.
      program: new fields.StringField({ initial: "", blank: true, choices: () => ({ "": "—", ...CONFIG.SR2E.icPrograms }) }),
      // Part 3 (docs/archive/plans/PLAN-vr2-part3.md §2): the program's variant, its trap link (the hidden
      // gray/black IC it triggers), an exploding scramble's bomb, and what it protects.
      psychotropic: new fields.StringField({ initial: "", blank: true, choices: () => CONFIG.SR2E.icPsychotropic }),
      scramble: new fields.StringField({ initial: "", blank: true, choices: () => CONFIG.SR2E.icScramble }),
      worm: new fields.StringField({ initial: "", blank: true, choices: () => CONFIG.SR2E.icWorm }),
      trapFor: new fields.StringField({ initial: "", blank: true }),
      bombUuid: new fields.StringField({ initial: "", blank: true }),
      protects: new fields.StringField({ initial: "", blank: true }),
      defense: new fields.StringField({ initial: "", blank: true, choices: { "": "—", shield: "Shield", shift: "Shift" } }),
      armorDefense: new fields.BooleanField({ initial: false }),
      generation: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
      // Part 4a (docs/archive/plans/PLAN-vr2-part4.md): the optional IC (p.51–53). Expert: + shifts dice from damage
      // resistance to attack, − the other way (1–3). Cascading: misses and neutralized hits raise its SV /
      // rating (derived from the deckers' records); the epoch is bumped to start it over. Party: a
      // cluster id and its ORIGINAL size N.
      expert: new fields.NumberField({ integer: true, initial: 0, min: -3, max: 3 }),
      cascading: new fields.BooleanField({ initial: false }),
      cascadeEpoch: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
      party: new fields.SchemaField({
        id: new fields.StringField({ initial: "", blank: true }),
        size: new fields.NumberField({ integer: true, initial: 0, min: 0 })
      }),
      // Part 4b (docs/archive/plans/PLAN-vr2-part4b.md): a construct — one icon, one monitor, several IC programs (p.52).
      // Component ids are set once when a row is added; effects are keyed `uuid#gen/<id>`.
      construct: new fields.SchemaField({
        enabled: new fields.BooleanField({ initial: false }),
        threat: new fields.NumberField({ integer: true, initial: 0, min: 0, max: 3 }),
        components: new fields.ArrayField(new fields.SchemaField({
          id: new fields.StringField({ initial: "", blank: true }),
          program: new fields.StringField({ initial: "", blank: true }),
          rating: new fields.NumberField({ integer: true, initial: 1, min: 1 }),
          psychotropic: new fields.StringField({ initial: "", blank: true }),
          scramble: new fields.StringField({ initial: "", blank: true }),
          worm: new fields.StringField({ initial: "", blank: true })
        }))
      })
    };
  }

  /** @override */
  prepareDerivedData() {
    this.icClass = icClass(this.program, this.icType);
    // When this IC defends a Host, the host is the single source of truth for
    // the Security Code and alert — derive them live so the two can never drift
    // (set them once on the host; see the IC-refresh hook in sr2e.mjs).
    if (this.hostUuid) {
      let host = null;
      try { host = fromUuidSync(this.hostUuid); } catch { /* unresolved link */ }
      if (host?.type === "host") {
        this.securityCode = host.system.securityCode;
        this.alert = host.system.alert;
      }
    }

    if (isVR2()) {
      // VR2.0: no alert boost; every icon has 10 boxes (p.123); Initiative =
      // (Blue 1 … Red 4)D6 + IC Rating (p.120).
      this.effectiveRating = this.rating;
      this.conditionMonitor.max = 10;
      // A construct's Initiative uses its LOWEST component rating (p.52, p.120).
      this.isConstruct = !!this.construct?.enabled;
      const comps = this.isConstruct ? this.construct.components.map(c => c.rating).filter(r => r > 0) : [];
      this.initiative.base = comps.length ? Math.min(...comps) : this.rating;
      this.initiative.dice = icInitiativeDice(this.securityCode);
    } else {
      // Active/passive alerts boost all IC ratings by +50% (SR2E p.168).
      this.effectiveRating = alertAdjustedRating(this.rating, this.alert);
      this.conditionMonitor.max = 10;   // "ten boxes" crash IC (p.179); was Rating × 2, which no page prints
      // Reaction Time = Security-Code base + (effective) Rating, then 1D6 (p.169).
      this.initiative.base = icReactionBase(this.securityCode) + this.effectiveRating;
      this.initiative.dice = 1;
    }
    this.initiative.value = this.initiative.base;
  }
}

/**
 * Data model for a Matrix host / node (SR2E p.164–168). One host actor
 * represents one node: a Security Code (color) and a numeric System Rating.
 * The System Rating is the target number for any system operation; the
 * Security Code's color sets how many successes the decker must beat.
 */
export class HostData extends SR2EDataModel {
  static defineSchema() {
    const fields = foundry.data.fields;
    return {
      // Security Rating = Security Code (color) + System Rating (TN). p.165.
      securityCode: new fields.StringField({ initial: "blue", choices: {
        blue: "blue", green: "green", orange: "orange", red: "red"
      }}),
      systemRating: new fields.NumberField({ integer: true, initial: 2, min: 1 }),
      // VR2.0 Sensitive utilities (p.104) work only on their maker's mainframes.
      manufacturer: new fields.StringField({ initial: "", blank: true }),

      // Intrusion tracking (p.167–168): attempts so far this run drive the
      // alert roll and the escalating +2 TN; alert escalates none→passive→active.
      attempts: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
      alert: new fields.StringField({ initial: "none", choices: {
        none: "none", passive: "passive", active: "active"
      }}),

      // --- Virtual Realities 2.0 subsystems (ACIFS, p.16) ---
      // Used only when the Matrix ruleset is "vr2"; the core-book Matrix ignores
      // them. Each host rates five subsystems — Access, Control, Index, Files,
      // Slave — and each System Test targets the relevant one. The Security
      // Value (dump-shock Power, IC/host Damage Resistance) is GM-set; when left
      // at 0 it falls back to the System Rating (see securityValue getter).
      subsystems: new fields.SchemaField({
        access:  new fields.NumberField({ integer: true, initial: 2, min: 0 }),
        control: new fields.NumberField({ integer: true, initial: 2, min: 0 }),
        index:   new fields.NumberField({ integer: true, initial: 2, min: 0 }),
        files:   new fields.NumberField({ integer: true, initial: 2, min: 0 }),
        slave:   new fields.NumberField({ integer: true, initial: 2, min: 0 })
      }),
      securityValueOverride: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
      // VR2.0 part 7a, grid topology (inert unless the vr2Topology setting is on): what kind of place this is,
      // the grid it hangs from, its host↔host links (undirected), a PLTG's entry-point LTGs, an unpublished
      // address, and the optional Variable LTG Ratings shift (p.14–30).
      kind: new fields.StringField({ initial: "host", blank: false, choices: { host: "Host", ltg: "LTG", rtg: "RTG", pltg: "PLTG", satellite: "Satellite" } }),
      grid: new fields.DocumentUUIDField({ type: "Actor", nullable: true, initial: null }),
      links: new fields.ArrayField(new fields.DocumentUUIDField({ type: "Actor" })),
      entryPoints: new fields.ArrayField(new fields.DocumentUUIDField({ type: "Actor" })),
      unlisted: new fields.BooleanField({ initial: false }),
      ratingShift: new fields.NumberField({ integer: true, initial: 0, min: -1, max: 1 }),
      // Part 7b: the subsystem a hub hides its second-tier connections in (p.36).
      hubSubsystem: new fields.StringField({ initial: "access", blank: false, choices: { access: "Access", control: "Control", index: "Index", files: "Files", slave: "Slave" } }),
      // VR2.0: probe IC on the host (p.42) and its security sheaf (p.150; PLAN-vr2-part2 §10).
      probe: new fields.NumberField({ integer: true, initial: 0, min: 0 }),
      sheaf: new fields.ArrayField(new fields.SchemaField({
        id: new fields.StringField({ initial: "" }),
        step: new fields.NumberField({ integer: true, initial: 1, min: 1 }),
        event: new fields.StringField({ initial: "", blank: true, choices: { "": "—", ic: "IC activates",
          passive: "Passive alert", active: "Active alert", shutdown: "Shutdown", other: "Other" } }),
        note: new fields.StringField({ initial: "" })
      })),

      notes: new fields.HTMLField({ initial: "" })
    };
  }

  /**
   * Successes a decker must beat to make this node execute an operation
   * (Security Code color, SR2E p.165).
   */
  get successesNeeded() {
    return CONFIG.SR2E.securityCodes[this.securityCode]?.successes ?? 1;
  }

  /**
   * VR2.0 Security Value (p.19): the host's dice for opposed System/Damage
   * Resistance tests and the dump-shock Power. GM-set; defaults to the System
   * Rating when not overridden. Inert in the core-book Matrix.
   */
  get securityValue() {
    const v = this.securityValueOverride > 0 ? this.securityValueOverride : this.systemRating;
    return this.ratingShift && variableLTGOn() ? shifted(v, this.ratingShift) : v;
  }

  /**
   * Rating of one ACIFS subsystem (VR2.0 p.16), the TN for a VR2.0 System Test.
   * Falls back to the System Rating for an unknown key. Inert in the core-book
   * Matrix.
   * @param {"access"|"control"|"index"|"files"|"slave"} key
   * @returns {number}
   */
  subsystemRating(key) {
    const v = this.subsystems?.[key] ?? this.systemRating;
    return this.ratingShift && variableLTGOn() ? shifted(v, this.ratingShift) : v;
  }
}

/**
 * VR2.0 part 6a-2a: a running frame (docs/archive/plans/PLAN-vr2-part6-frames.md, "6a-2a in detail"; VR2.0 pp.105–107). Written ONCE
 * by the GM's client from the sequencer's upload snapshot; its loaded programs are locked embedded program items. Its
 * monitor, and whether it has ended, are derived from the owner's records (module/frames.mjs `frameState`).
 */
export class FrameData extends SR2EDataModel {
  static defineSchema() {
    const fields = foundry.data.fields;
    const n = () => new fields.NumberField({ integer: true, initial: 0, min: 0 });
    return {
      // Part 6b: "sk", a semi-autonomous knowbot (pp.140–141): coreRating = MPCP, dinab = Computer, uploadId = its id.
      kind: new fields.StringField({ initial: "dumb", blank: false, choices: { dumb: "Dumb", smart: "Smart", sk: "SK" } }),
      nativeHostUuid: new fields.StringField({ initial: "", blank: true }),
      pool: n(),
      coreRating: n(), bod: n(), evasion: n(), masking: n(), sensor: n(), initPoints: n(), dinab: n(),
      ownerUuid: new fields.StringField({ initial: "", blank: true }),
      coreUuid: new fields.StringField({ initial: "", blank: true }),
      uploadId: new fields.StringField({ initial: "", blank: true }),
      hostUuid: new fields.StringField({ initial: "", blank: true }),
      conn: new fields.NumberField({ integer: true, nullable: true, initial: null }),
      sessionId: new fields.StringField({ initial: "", blank: true }),
      notes: new fields.HTMLField({ initial: "" })
    };
  }

  /** @override */
  prepareDerivedData() {
    // Part 6a-2b §6: attribute losses are card-keyed facts on the OWNER's log (records are its embedded effects, so
    // they're there whatever order the actors prepare in). Rebuilt from scratch each pass.
    let owner = null;
    try { owner = this.ownerUuid ? fromUuidSync(this.ownerUuid) : null; } catch (e) { owner = null; }
    const upload = this.uploadId || this.parent?.id;
    // Part 6b: an SK's facts are on itself, folded in order with its repairs (§5).
    const lost = this.kind === "sk" ? skCondition(this.parent ? eventsOf(this.parent) : []).lost
      : owner ? frameAttrLosses(eventsOf(owner), upload) : { bod: 0, evasion: 0, masking: 0, sensor: 0 };
    // Persona-shaped (p.105: "the Core Rating is used in place of an MPCP Rating"), so persona readers use one accessor.
    this.matrixPersona = Object.fromEntries(["bod", "evasion", "masking", "sensor"].map(k => [k, Math.max(0, this[k] - lost[k])]));
    this.mpcp = this.coreRating;
    // Part 6b: an SK's Initiative points, from its latest allocation (p.141).
    this.skInit = this.kind === "sk" && this.parent
      ? (eventsOf(this.parent).filter(e => e.type === "skAlloc").sort((a, b) => (a.rev ?? 0) - (b.rev ?? 0)).at(-1)?.init ?? 0) : 0;
    // Core DINAB left (§5): one point per failed run, worn on this frame.
    this.dinabLeft = coreDinabLeft(this.dinab, this.parent?.flags?.sr2e?.coreDinabWear, upload);
  }
}

/**
 * The Computer skill a decker rolls: the skill item (a slotted chip already overwrote its rating) or, with no item, a
 * chipped Computer (skillwires, or an encephalon under VR2.0 p.19). `actor` is an Actor or its system data.
 */
export function computerSkillOf(actor) {
  const sys = actor?.system ?? actor;
  const item = sys?.parent?.items?.find(i => i.type === "skill" && i.name.toLowerCase() === "computer");
  const chips = (sys?.chippedSkills ?? []).filter(c => c.name.toLowerCase() === "computer" && c.system?.category === "active");
  return { rating: Math.max(Number(item?.system?.rating) || 0, ...chips.map(c => Number(c.system?.rating) || 0)), item: item ?? null };
}
