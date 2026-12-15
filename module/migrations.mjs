/**
 * World migration framework.
 *
 * When a schema change needs existing world data rewritten, register a
 * migration in MIGRATIONS below. On world load (GM client only, see the
 * ready hook in sr2e.mjs) every migration newer than the world's stamped
 * version runs over all world actors, world items, and unlinked token
 * actors, then the world is stamped with the current system version.
 *
 * IMPORTANT — reading old data: migrations receive each document's SOURCE
 * data (doc.toObject()). Fields removed from the schema survive in the
 * source until the document is next saved, which is why migrations run at
 * startup before anything else writes. Read the dead field from the source,
 * write the replacement via the returned update object.
 *
 * System compendia never need runtime migration — update packs-src/ and
 * rebuild instead (npm run build-packs).
 *
 * Migration entry shape:
 *   {
 *     version: "0.5.1",        // first system version that needs this change
 *     migrateActor(source) {   // optional; return update object or null
 *       if (source.type !== "character") return null;
 *       return { "system.newField": source.system.oldField ?? 0 };
 *     },
 *     migrateItem(source) {    // optional; covers world items AND embedded
 *       return null;           // items on actors (use parent-agnostic logic)
 *     }
 *   }
 */

/**
 * Every character can always punch: (Str)M Stun with the Unarmed Combat
 * skill (SR2E Melee Weapons table p.255, p.100–101). Embedded at character
 * creation (preCreateActor hook in sr2e.mjs) and backfilled onto existing
 * characters by the 0.26.0 migration (GitHub #3).
 */
import { limbModel } from "./rules/limb-rules.mjs";
import { RANGE_FIXES, rangesFor, ALL_RANGE_FIXES } from "./rules/weapon-ranges.mjs";
import { startingKarmaPool, karmaPoolCapacity, skillTiersFromAllocation, allocationFromLegacyRating, staleSubRatingRepair, gradeEssenceCost } from "./rules/sr2e-rules.mjs";
import { spellDamageType } from "./rules/spell-rules.mjs";

export const UNARMED_STRIKE_DATA = {
  name: "Unarmed Strike",
  type: "weapon",
  img: "icons/skills/melee/unarmed-punch-fist.webp",
  system: {
    weaponType: "melee", skill: "unarmed_combat",
    damageCode: "(Str)M", damageType: "stun",
    concealability: 0, reach: 0, cost: 0,
    notes: "SR2E Melee Weapons table (p.255), p.100–101: unarmed attacks do (Str)M Stun, resolved as opposed melee with the Unarmed Combat skill. Adepts with Killing Hands replace the damage per their power."
  }
};

/** Ordered list of migrations. Append new entries; never reorder. */
// Spell foci that came through the 0.89.0 migration with no spell bound. Filled
// during the run and reported once at the end — migrateItem only receives the
// item's own source, so it cannot name the actor an orphaned focus belongs to.
const UNBOUND_FOCI = [];
// Characters left mid-chargen by the 0.92.0 skill migration, reported to the GM
// so a stale or imported chargen flag surfaces instead of hiding.
const PENDING_CHARGEN = [];
// 0.109.0: implants carrying switched-off module rows, which now cost their Essence.
const INACTIVE_MODULES = [];
// 0.110.0: cyberlimb problems per actor (unclassified limbs, unknown sides, conflicts, orphans).
const LIMB_REPORT = [];
// 0.111.0: characters whose numbers the cyberlimb rules now change.
const LIMB_RULES_REPORT = [];
// 0.112.0: cybereyes, bioware with cyberware (Cybertechnology pp.45, 56–57).
const WARE_REPORT = [];
// 0.113.0: move-by-wire and reflex add-ons (Cybertechnology pp.38–39).
const MBW_REPORT = [];
// Which document the runner is migrating, for reports (a token's actor shares its base's name).
let CURRENT_LABEL = "";
// ...and the prepared document itself, for report-only entries that read derived values.
let CURRENT_ACTOR = null;
const CANDIDATE_SUBRATINGS = [];
const REPAIRED_KARMA = [];

/**
 * The signed offset that makes the derived Karma Pool capacity reproduce the
 * pool a character was actually using before it became derived (SR2E p.47,
 * p.191). Shared by 0.91.0 and its 0.92.1 repair so the two cannot disagree.
 *   capacity = grant + ceil(total / 10) + adjust - burned  ==  oldPool
 */
function legacyKarmaPoolAdjust(source, k) {
  const derived = Math.ceil(Math.max(0, Number(k.total) || 0) / 10);
  const burned = Math.max(0, Number(k.burned) || 0);
  let more = false;
  try { more = game.settings.get("sr2e", "moreMetahumans"); } catch (e) { /* default off */ }
  const grant = startingKarmaPool(source.system?.race, more);
  return (Number(k.pool) || 0) - grant - derived + burned;
}

export const MIGRATIONS = [
  // 0.92.1 — REPAIR for two migrations that could never do anything.
  //
  // 0.91.0 and 0.92.0 both guarded on `x === undefined` to detect "already
  // migrated". Documents reach a migration as doc.toObject(), which applies
  // SCHEMA DEFAULTS, and every field those guards tested is `required: true`
  // with an `initial`. The guards were therefore true for every document ever
  // written, and both migrations returned null for everything while still
  // stamping their version — so no world will ever run them again.
  //
  // What that cost, and what is recoverable:
  //
  //  - Karma: poolAdjust was never computed, so a pool maintained by hand was
  //    silently replaced by the derived capacity. Recoverable only while the
  //    legacy `karma.pool` is still in source; it is read defensively because
  //    whether a removed field survives toObject() is not worth betting on.
  //
  //  - Skills: a named Concentration or Specialization was DERIVED on every
  //    preparation under the old model and displayed at general+2 / general+4.
  //    0.92.0 stops deriving, so an unfrozen sub-rating now reads whatever
  //    stale number storage held. Characters lost dice on the skills they had
  //    specialized in.
  //
  // The sub-ratings are REPORTED, not repaired. `stored <= general` is the
  // signature of a rating that was never frozen — it is not where a purchase
  // lands, since chargen puts a Concentration at general+2 (p.70) and a later
  // one at general+1 (p.191, "Firearms 4 ... concentrate with Pistols at 5").
  // But it is only a signature: finalized tiers advance INDEPENDENTLY, so buying
  // Pistols 5 on Firearms 4 and then raising Firearms to 5 or 6 leaves a
  // perfectly legitimate concentration sitting at or below its general, and
  // nothing in the data tells the two apart. An earlier draft compared against
  // the chargen freeze and would have promoted every Karma-bought concentration;
  // this one would promote every advanced one. So the migration proposes and a
  // GM disposes, via game.sr2e.repairSubRatings().
  {
    version: "0.92.1",
    // Karma is REPORTED, never rewritten. 0.91.0's preservation never ran, so
    // every pool has been deriving from p.47 + p.191 ever since — which is the
    // rules-correct value, and is what these tables have actually been playing
    // with. Quietly restoring a pre-0.91.0 number now would move a pool that
    // nobody has lost, and a stored 0 means "never filled in" rather than a
    // deliberate zero: writing it back would hand every sample runner the 0/0
    // pool that was reported as a bug in the first place. The legacy field is
    // left in source as the only record of what was there, so a GM who does want
    // the old number can set poolAdjust themselves.
    migrateActor(source) {
      if (source.type !== "character") return null;

      // A world already stamped 0.92.0 never runs THAT entry's migrateActor, so
      // without this the characters 0.92.1 puts back into pending derivation are
      // never reported — and a stale or imported chargen flag would silently
      // reopen a finished character's skills, which is exactly what the report
      // exists to surface.
      if (source.system?.chargen?.inProgress === true
          && (source.items ?? []).some(i => i.type === "skill")) {
        PENDING_CHARGEN.push(source.name);
      }

      const k = source.system?.karma;
      if (!k || k.pool === undefined) return null;
      const derived = karmaPoolCapacity(k.total, k.burned, 0, source.system?.race,
        (() => { try { return game.settings.get("sr2e", "moreMetahumans"); }
                 catch (e) { return false; } })());
      if (derived !== (Number(k.pool) || 0)) {
        REPAIRED_KARMA.push(`${source.name} (was ${k.pool}, now ${derived})`);
      }
      return null;
    },
    migrateItem(source, parent) {
      if (source.type !== "skill") return null;
      const sys = source.system ?? {};
      const hasConc = !!sys.concentration?.name;
      const hasSpec = !!sys.specialization?.name;
      const general = Math.max(0, Number(sys.rating) || 0);

      // Stamp the lifecycle 0.92.0 failed to write. Without this a world already
      // stamped 0.92.0 leaves every mid-chargen character's skills on the schema
      // default of finalized, so they never derive from an allocation again.
      const inChargen = parent?.type === "character"
        && parent?.system?.chargen?.inProgress === true;
      const u = {};
      if (inChargen) {
        u["system.ratingsFinalized"] = false;
        u["system.allocated"] = allocationFromLegacyRating(general, hasConc, hasSpec);
        // Pending skills re-derive their tiers every preparation, so there is
        // nothing stale to repair and nothing to freeze.
        return u;
      }
      u["system.ratingsFinalized"] = true;
      if (sys.allocated === undefined || sys.allocated === null) u["system.allocated"] = null;

      // Sub-ratings are PROPOSED, never written here. `stored <= general` is the
      // signature of a rating that was never frozen, but it is not proof:
      // finalized tiers advance independently, so buying Pistols 5 on Firearms 4
      // (p.191) and later raising Firearms to 5 produces the same shape
      // legitimately. Silently promoting that to the chargen 7 would invent a
      // rating nobody bought, so a GM reads the list and applies it.
      const proposal = staleSubRatingRepair({ ...sys, ratingsFinalized: true });
      if (proposal) {
        CANDIDATE_SUBRATINGS.push(`${parent?.name ? parent.name + " / " : ""}${source.name}`);
      }
      return u;
    }
  },

  // 0.92.0 — Concentrations and Specializations get a lifecycle (SR2E p.70).
  //
  // p.70's +1/-1 and +2/-2 arithmetic is CREATION ONLY; p.191 then buys a
  // Concentration or Specialization outright at 1.5x / 1x the new rating,
  // reducing nothing, after which the three ratings advance independently. The
  // old model derived them from the general forever, so an independently
  // advanced sub-rating could not exist.
  //
  // Every legacy skill needs a lifecycle state — a plain one too, or its flag
  // falls to a schema default that cannot be right for both a chargen skill and
  // an NPC's. Classification by owner:
  //
  //   NPC / vehicle / anything not a character   -> finalized
  //   finished character                         -> finalized
  //   character still in chargen                 -> left PENDING, allocation
  //                                                 recovered by inverting p.70
  //
  // Nobody's numbers change: a finalized skill keeps exactly the ratings it had.
  {
    version: "0.92.0",
    migrateActor(source) {
      const skills = (source.items ?? []).filter(i => i.type === "skill");
      if (!skills.length) return null;
      const pending = source.type === "character" && source.system?.chargen?.inProgress === true;
      if (pending) PENDING_CHARGEN.push(source.name);
      return null;   // per-item work happens in migrateItem
    },
    migrateItem(source, parent) {
      if (source.type !== "skill") return null;
      const sys = source.system ?? {};
      // NO "already migrated" guard here. There WAS one, testing whether
      // ratingsFinalized and allocated were defined, and it disabled this entire
      // migration: documents arrive as doc.toObject(), which fills in schema
      // defaults, and those two fields default to `true` and `null`. The
      // condition was therefore true for every skill ever written, so every
      // skill was skipped. The runner already guarantees once-per-world through
      // systemMigrationVersion, and both branches below recompute from `rating`,
      // which this migration never changes — so re-running is harmless anyway.
      // See 0.92.1, which repairs the worlds this shipped broken.

      const hasConc = !!sys.concentration?.name;
      const hasSpec = !!sys.specialization?.name;
      // migrateItem is parent-agnostic in the general case; the runner passes
      // the owning actor's source where it has one. No parent (a world or
      // compendium item) means authored data -> finalized.
      const inChargen = parent?.type === "character"
        && parent?.system?.chargen?.inProgress === true;

      const u = {};
      if (inChargen) {
        // Keep deriving until they finish creation. Recover what they actually
        // spent by inverting the reduction they applied by hand.
        u["system.ratingsFinalized"] = false;
        u["system.allocated"] = allocationFromLegacyRating(sys.rating, hasConc, hasSpec);
        // Deliberately NOT stamping sub-ratings: that happens at finalization.
      } else {
        u["system.ratingsFinalized"] = true;
        u["system.allocated"] = null;
        // Freeze the ratings this skill effectively had, computed from SOURCE
        // rather than copied out of prepared state.
        if (hasConc || hasSpec) {
          const t = skillTiersFromAllocation(
            allocationFromLegacyRating(sys.rating, hasConc, hasSpec), hasConc, hasSpec);
          if (hasConc) u["system.concentration.rating"] = t.concentration;
          if (hasSpec) u["system.specialization.rating"] = t.specialization;
        }
      }
      return u;
    }
  },

  // 0.91.0 — The Karma Pool is derived, not stored (SR2E p.191). Capacity is
  // one-tenth of Career Karma ROUND UP less what has been permanently burned;
  // availability subtracts this encounter's spending. The old stored `pool` is
  // dropped: it was never derived, never refreshed, and could not tell a reroll
  // (returns next encounter) from a bought success (gone forever).
  //
  // EXISTING POOLS ARE PRESERVED. Deriving alone would quietly change numbers
  // the table is already using — most sharply for a character with no recorded
  // Career Karma and a pool maintained by hand, whose capacity would derive to
  // zero. So the old value is folded into `poolAdjust` as a signed offset, and
  // every character comes out of this migration with exactly the pool they had.
  // From then on, awarding Karma raises capacity per the rule.
  {
    version: "0.91.0",
    migrateActor(source) {
      // Gate on type: the runner visits every actor and unlinked token, and
      // these fields live only on CharacterData. Writing system.karma.* to a
      // vehicle, spirit, host or IC would be invalid.
      if (source.type !== "character") return null;
      const k = source.system?.karma ?? {};
      const u = {};
      if (k.burned === undefined) u["system.karma.burned"] = 0;
      if (k.spent  === undefined) u["system.karma.spent"]  = 0;
      if (k.drawn  === undefined) u["system.karma.drawn"]  = 0;

      if (k.pool !== undefined) {
        // Preserve the pool this character actually had: choose the offset that
        // makes the derived capacity reproduce it exactly. Derived capacity is
        // ceil(total/10) + poolAdjust, and `burned` starts at 0 here because
        // nothing was tracking permanent spends before this version.
        if (k.poolAdjust === undefined) {
          // Solve for the offset that makes derived capacity equal the pool the
          // character actually had:
          //   capacity = ceil(total/10) + adjust - burned  ==  oldPool
          // `burned` is 0 for genuinely legacy data, but a world part-way
          // through an earlier draft of this migration can carry a non-zero
          // value, and ignoring it would lose a point.
          const derived = Math.ceil(Math.max(0, Number(k.total) || 0) / 10);
          const burned = Math.max(0, Number(k.burned) || 0);
          // The starting grant (p.47: 1 human / 2 metahuman) is now supplied by
          // the derivation, so it must be subtracted here or a migrated
          // character keeps it twice.
          // Must use the SAME grant the derivation will use, or a world running
          // the More Metahumans optional rule preserves every metahuman's pool
          // one point short.
          void derived; void burned;   // kept for the comment above; the helper recomputes
          u["system.karma.poolAdjust"] = legacyKarmaPoolAdjust(source, k);
        }
        u["system.karma.-=pool"] = null;
      } else if (k.poolAdjust === undefined) {
        u["system.karma.poolAdjust"] = 0;
      }
      return Object.keys(u).length ? u : null;
    }
  },

  // 0.89.0 — Spell foci become a depleting pool bound to ONE spell (SR2E p.137).
  // Previously any active focus added its rating to EVERY spell, forever.
  //
  // Bindings are deliberately left EMPTY. Auto-binding would invent a mechanical
  // choice that belongs to the player, and "the first spell" is a guess. The cost
  // is that an existing focus grants nothing until bound — so this reports every
  // affected actor, and the sheets carry a persistent unbound warning that does
  // not disappear the way a notification does.
  {
    version: "0.89.0",
    migrateActor(source) {
      const foci = (source.items ?? []).filter(
        i => i.type === "focus" && i.system?.focusType === "spell" && !i.system?.expendable);
      if (!foci.length) return null;
      // Report through the run-scoped accumulator; migrateItem cannot do this
      // because it never sees the parent actor.
      for (const f of foci) {
        if (!f.system?.boundSpellId) UNBOUND_FOCI.push({ actor: source.name, focus: f.name });
      }
      return null;   // per-item fields are handled by migrateItem below
    },
    migrateItem(source) {
      if (source.type !== "focus") return null;
      if (source.system?.focusType !== "spell") return null;
      const u = {};
      if (source.system.spellSubtype === undefined) u["system.spellSubtype"] = "specific";
      if (source.system.boundSpellId === undefined) u["system.boundSpellId"] = "";
      if (source.system.spent === undefined) u["system.spent"] = 0;
      return Object.keys(u).length ? u : null;
    }
  },

  // 0.9.8 — PCs must use LINKED prototype tokens. Characters created before the
  // link default was added drop unlinked tokens on the canvas, so karma/damage
  // spent on a dragged-out token never reaches the sidebar actor. Link them.
  // (Does not relink tokens already placed on scenes — re-drag those.)
  {
    version: "0.9.8",
    migrateActor(source) {
      if (source.type !== "character") return null;
      if (source.prototypeToken?.actorLink) return null;
      return { "prototypeToken.actorLink": true };
    }
  },

  // 0.26.0 — Firearm accessory rework (SR2E p.240–241 verified):
  //  * Smartgun System items used the dead `requiresSmartgun` flag; they now
  //    GRANT smartgun capability to the attached weapon (`grantsSmartgun`).
  //  * Gyro mounts modelled as flat recoil comp become `gyroRating` (the
  //    rating also eats attacker movement modifiers, p.90).
  {
    version: "0.26.0",
    // Every character gets the default Unarmed Strike — (Str)M Stun with the
    // Unarmed Combat skill (Melee Weapons table p.255; GitHub #3). New
    // characters get it via the preCreateActor hook in sr2e.mjs.
    addItems(source) {
      if (source.type !== "character") return null;
      if ((source.items ?? []).some(i => i.name === "Unarmed Strike")) return null;
      return [UNARMED_STRIKE_DATA];
    },
    migrateItem(source) {
      if (source.type === "gear" && source.system?.weaponAccessory) {
        const update = {};
        if (source.system.requiresSmartgun && /smartgun/i.test(source.name)) {
          update["system.grantsSmartgun"] = true;
        }
        if (/^gyro mount/i.test(source.name) && (source.system.accessoryRecoilComp ?? 0) >= 5) {
          update["system.gyroRating"] = source.system.accessoryRecoilComp;
          update["system.accessoryRecoilComp"] = 0;
        }
        return Object.keys(update).length ? update : null;
      }

      // Cyberware audit fixes (core p.90/247/260/261): older compendium copies
      // of Smartlink carried no TN mod, Wired Reflexes lacked its +2 Reaction
      // per level, and several items had wrong essence costs (GitHub #4).
      if (source.type === "cyberware") {
        // Muscle Replacement/Augmentation: Quickness bonus must not feed
        // Reaction (SR2E p.249). Flag existing world copies.
        if (/muscle (replacement|augmentation)/i.test(source.name) &&
            !source.system?.noReactionBonus) {
          return { "system.noReactionBonus": true };
        }
        if (/^smartlink$/i.test(source.name) && !(source.system?.combatTnMod < 0)) {
          return { "system.combatTnMod": -2 };
        }
        if (/^wired reflexes/i.test(source.name) &&
            (source.system?.attributeMods?.reaction ?? 0) === 0) {
          const lvl = Math.max(1, source.system?.rating ?? 1);
          return {
            "system.attributeMods.reaction": 2 * lvl,
            "system.attributeMods.initiativeDice": lvl
          };
        }
        // Flat essence corrections (headware table p.260, bodyware p.261).
        // Rating-table items (VCR, Skillwires, Filtration) self-correct from
        // their ratingStats rows and are not listed here.
        const ESSENCE_FIX = {
          "chipjack": 0.2, "radio (headware)": 0.75, "radio receiver (headware)": 0.4,
          "cyberear replacement": 0.3, "ear modification": 0.1,
          "ear cosmetic modification": 0, "damper": 0.1,
          "high frequency hearing": 0.2, "low frequency hearing": 0.2,
          "low-light vision": 0.2, "retinal duplication": 0.1, "cortex bomb": 0,
          "data lock": 0.2, "fingertip compartment": 0.1, "hand razors": 0.1,
          "retractable razors": 0.2, "retractable spur": 0.3, "voice modulator": 0.2
        };
        const fix = ESSENCE_FIX[source.name?.toLowerCase()];
        if (fix !== undefined && source.system?.essenceCost !== fix) {
          return { "system.essenceCost": fix };
        }
      }
      return null;
    }
  },

  // 0.29.15 — normalize a legacy magic.type. Older imported/pregen data used
  // "adept" for what the schema now calls "physical_adept"; the invalid value
  // fails validation (Support → Document Issues) and stops the adept-power-point
  // logic from firing for that actor.
  {
    version: "0.29.15",
    migrateActor(source) {
      if (source.system?.magic?.type === "adept") {
        return { "system.magic.type": "physical_adept" };
      }
      return null;
    }
  },
  {
    // Skillwire Plus is now an explicit flag (system.skillwirePlus), not inferred
    // from the item name. Auto-flag any cyberware already named "…Skillwire…Plus…"
    // so existing characters keep their doubled ActiveSoft budget without a manual
    // edit. (A plain "Skillwires" the player MEANT as Plus still needs the box —
    // no migration can read that intent.)
    version: "0.52.0",
    migrateItem(source) {
      if (source.type === "cyberware" && !source.system?.skillwirePlus
          && /skillwire/i.test(source.name ?? "") && /plus/i.test(source.name ?? "")) {
        return { "system.skillwirePlus": true };
      }
      return null;
    }
  },

  {
    // Projectile Weapons Table corrections (SR2 p.96). The throwing rows were
    // imported with the wrong price AND damage, and the Bow was flattened to a
    // single 400¥/(Str+2)M entry — which also read the WIELDER's Strength, so a
    // troll hit harder with a weak bow. Bows now carry the Strength Minimum
    // they were bought at and derive both price and damage from it.
    //
    // Each fix is gated on the old wrong value, so a GM's deliberate house
    // price or a custom bow is left alone.
    version: "0.53.0",
    migrateItem(source) {
      if (source.type !== "weapon") return null;
      const sys = source.system ?? {};
      const name = source.name ?? "";

      // Bow: recover the Str Min the player actually paid for (400¥ → Str Min 4).
      // Gate on the mis-imported bow's EXACT old state (flat 400¥ + (Str+2)M) so
      // a GM's homebrew bow with a custom price/damage is left untouched — the
      // comment above promised this, but the name-only gate didn't deliver it.
      const wasMisImported = Number(sys.cost) === 400
        && /^\(Str\s*\+\s*2\)M$/i.test((sys.damageCode ?? "").trim());
      if (/\bbow\b/i.test(name) && !/crossbow/i.test(name)
          && !(sys.costPerStrengthMin > 0) && wasMisImported) {
        const strMin = Math.max(1, Math.round((Number(sys.cost) || 100) / 100));
        return {
          "system.strengthMinimum": sys.strengthMinimum || strMin,
          "system.costPerStrengthMin": 100,
          "system.strMinDamageBonus": 2,
          // prepareDerivedData recomputes both from Str Min; these keep the
          // stored source coherent for anything reading it raw.
          "system.cost": 100 * (sys.strengthMinimum || strMin),
          "system.damageCode": `${(sys.strengthMinimum || strMin) + 2}M`
        };
      }

      // Throwing weapons: flat price, (Str)L damage.
      const THROWN = { "shuriken": 30, "throwing knife": 20 };
      const book = THROWN[name.toLowerCase()];
      if (book !== undefined) {
        const update = {};
        if (Number(sys.cost) === 50) update["system.cost"] = book;      // the bad import
        if (/^\(Str\+1\)[LM]$/i.test(sys.damageCode ?? "")) update["system.damageCode"] = "(Str)L";
        return Object.keys(update).length ? update : null;
      }
      return null;
    }
  },

  {
    // 0.72.1 — Backfill `accessPorts` on chip readers implanted before the field
    // existed. 0.72.0 stopped detecting Know/LinguaSoft access by NAME, which is
    // what made a Shadowtech Softlink invisible — but the fix only reaches items
    // that DECLARE the field, and an already-embedded implant on a live PC does
    // not. Blackbriar has a Level 4 Softlink and still got "install a chipjack,
    // datajack, or headware memory".
    //
    // Repairing authored data by name is legitimate where detecting by name at
    // runtime was not: this runs once, over documents whose names were assigned
    // by us, and a device we do not know about is simply left for its own
    // sourcebook to declare.
    version: "0.72.1",
    migrateItem(source) {
      if (source.type !== "cyberware") return null;
      if ((source.system?.accessPorts ?? 0) > 0) return null;   // already declared
      const name = source.name ?? "";
      // Softlink ports equal its Level (Shadowtech p.46); a chipjack has one.
      if (/\bsoftlink\b/i.test(name)) {
        return { "system.accessPorts": Math.max(1, source.system?.rating ?? 1) };
      }
      if (/\bchipjack\b/i.test(name)) return { "system.accessPorts": 1 };
      return null;
    }
  },

  {
    // 0.95.0 — damaging manipulation spells deal damage (SR2E p.158), detected
    // by a Force damage code on a manipulation spell. Spark and Flame Bomb
    // shipped with an EMPTY damageCode, so copies already on characters would
    // cast and do nothing. Fill the book's "(F)M" — by VALUE (an empty string,
    // which is also the schema default) and by the exact names we shipped, so a
    // homebrew spell with its own name or its own code is never touched.
    version: "0.95.0",
    migrateItem(source) {
      if (source.type !== "spell") return null;
      if (!["Spark", "Flame Bomb", "Flamethrower"].includes(source.name)) return null;
      if (source.system?.category !== "manipulation") return null;
      if ((source.system?.damageCode ?? "").trim() !== "") return null;
      return { "system.damageCode": "(F)M" };
    }
  },
  {
    // 0.103.2: 15 core weapons shipped with range brackets from no row of the Weapon
    // Range Table (p.88), so shots at range took the wrong target number. Copies on
    // characters are fixed only while they still hold the exact wrong brackets they
    // shipped with: a hand-edited range is the GM's and stays.
    version: "0.103.2",
    migrateItem(source) {
      if (source.type !== "weapon") return null;
      const fix = RANGE_FIXES[source.name];
      if (!fix) return null;
      const r = source.system?.ranges ?? {};
      if ([r.short, r.medium, r.long, r.extreme].join() !== fix.was.join()) return null;
      const right = rangesFor(fix.cls);
      return Object.fromEntries(Object.entries(right).map(([k, v]) => [`system.ranges.${k}`, v]));
    }
  },
  {
    // 0.104.2: the same fix for content-module weapons (Street Samurai Catalog,
    // Corporate Security Handbook, Neo-Anarchists' Guide, Rigger 2), and the core list
    // again, for copies imported into a world after 0.103.2 had already run (a
    // compendium actor's weapons are never migrated). By name and exact old value: a
    // hand-edited range stays the GM's.
    version: "0.104.2",
    migrateItem(source) {
      if (source.type !== "weapon") return null;
      const r = source.system?.ranges ?? {};
      const now = [r.short, r.medium, r.long, r.extreme].join();
      const fix = ALL_RANGE_FIXES.find(f => f.name === source.name && f.was.join() === now);
      if (!fix) return null;
      const [short, medium, long, extreme] = fix.to;
      return { "system.ranges.short": short, "system.ranges.medium": medium, "system.ranges.long": long, "system.ranges.extreme": extreme };
    }
  },
  {
    // 0.104.3: three Sourcebook Updates guns (core p.279) shipped with pre-conversion
    // combat stats. Each field is corrected only while it still holds the exact value
    // it shipped with, so a GM's edit to any one of them stays.
    version: "0.104.3",
    migrateItem(source) {
      if (source.type !== "weapon") return null;
      const fixes = WEAPON_STAT_FIXES[source.name];
      if (!fixes) return null;
      const update = {};
      for (const [path, [was, to]] of Object.entries(fixes)) {
        if (foundry.utils.getProperty(source, path) === was) update[path] = to;
      }
      return Object.keys(update).length ? update : null;
    }
  },
  {
    // 0.109.0: an inactive cybereye/cyberear module used to cost no Essence. It now
    // does (installed is installed). Nothing is rewritten; the GM gets a list.
    version: "0.109.0",
    migrateItem(source, parent) {
      if (source.type !== "cyberware") return null;
      const off = (source.system?.modules ?? []).filter(m => m && m.active === false && (m.essenceCost ?? 0) > 0);
      if (off.length) INACTIVE_MODULES.push(`${parent?.name ? parent.name + " / " : ""}${source.name} (${off.map(m => m.name || "module").join(", ")})`);
      return null;
    }
  },
  {
    version: "0.110.0",
    // Report-only: the pure limb model over the actor's SOURCE items (the prepared
    // identity isn't in source). Nothing is written; sides and types are the GM's call.
    migrateActor(source) {
      const items = (source.items ?? []).filter(i => i.type === "cyberware").map(i => ({
        id: i._id, name: i.name, installed: !!i.system?.installed, system: i.system ?? {}, flags: i.flags ?? {},
        source: i._stats?.compendiumSource ?? i.flags?.core?.sourceId ?? null }));
      if (!items.length) return null;
      const m = limbModel(items);
      const bits = [
        ...m.limbs.filter(l => l.reasons.length).map(l => `${l.name}: ${l.reasons.join("; ")}`),
        ...m.orphans.map(o => `${o.name}: ${o.reason}`),
        ...(m.unresolvedOverlap.length ? ["set every limb's side to check for overlaps"] : [])];
      if (bits.length) LIMB_REPORT.push(`${CURRENT_LABEL || source.name} — ${bits.join("; ")}`);
      return null;
    }
  },
  {
    version: "0.111.0",
    // Report-only: what the cyberlimb rules now change, read from the PREPARED
    // character (docs/archive/plans/PLAN-cybertechnology-phase3.md §6). Nothing is written.
    migrateActor(source) {
      const a = CURRENT_ACTOR;
      if (source.type !== "character" || !a?.system?.limbs) return null;
      const L = a.system.limbs, bits = [];
      if (L.anyCyber) bits.push(`Strength ${L.avgStrength} and Quickness ${L.avgQuickness} (four-limb averages)`);
      if (L.pairBody) bits.push(`+${L.pairBody} Body from limb pairs`);
      if (L.handPower) bits.push(`+${L.handPower} unarmed Power from cyberhands/feet`);
      if (L.laceReplacements >= 3) bits.push(`bone lacing armor reduced (${L.laceReplacements} replacements)`);
      if (L.coordinationTN) bits.push(`+${L.coordinationTN} TN on Quickness tests (mismatched limbs)`);
      const ess = a.items.filter(i => i.type === "cyberware" && i.system.limbEssence != null
        && i.system.limbEssence !== i.system.essenceCost).map(i => `${i.name} ${i.system.essenceCost}→${i.system.limbEssence} Essence`);
      bits.push(...ess);
      if (bits.length) LIMB_RULES_REPORT.push(`${CURRENT_LABEL || source.name} — ${bits.join("; ")}`);
      return null;
    }
  },
  {
    version: "0.112.0",
    // Report-only (docs/archive/plans/PLAN-cybertechnology-phase3b.md §5), from the PREPARED actor.
    migrateActor(source) {
      const a = CURRENT_ACTOR;
      if (!a) return null;
      const bits = [];
      for (const i of a.items) {
        if (i.type !== "cyberware" || i.system.wareRule !== "cybereye-pair") continue;
        const sys = i.system, grade = sys.grade;
        if (grade && grade !== "standard" && (sys.capacityUsed ?? 0) > 0) {
          const old = gradeEssenceCost((sys.essenceCost ?? 0) + Math.max(0, Math.round(((sys.capacityUsed ?? 0) - (sys.capacity ?? 0)) * 100) / 100), grade);
          const now = sys.actualEssenceCost;
          if (Math.abs(old - now) > 1e-9) bits.push(`${i.name}: ${old} → ${now} Essence (the grade now applies before the .5 allowance, p.45)`);
        }
        for (const r of sys.eyeReports ?? []) if (!/unclassified/.test(r)) bits.push(`${i.name}: ${r}`);
      }
      if (source.type === "character") {
        for (const i of a.items) {
          if (i.system?.limbDiscount != null) bits.push(`${i.name}: ${Math.round((1 - i.system.limbDiscount) * 100)}% less Essence/Body Cost with cyberlimbs (p.57)`);
        }
        const srcs = Object.values(a.system.attributeSources ?? {}).flat().filter(x => /\(\d+%\)$/.test(x.name));
        for (const x of new Set(srcs.map(x => x.name))) bits.push(`${x}: weakened by cyberware (p.56–57)`);
        if (a.system.limbs?.articulation?.lost) bits.push(`Enhanced Articulation loses its Reaction (${a.system.limbs.articulation.why})`);
      }
      if (bits.length) WARE_REPORT.push(`${CURRENT_LABEL || source.name} — ${bits.join("; ")}`);
      return null;
    }
  },
  {
    version: "0.113.0",
    // Report-only (docs/archive/plans/PLAN-cybertechnology-phase4.md §10), from the PREPARED character.
    migrateActor(source) {
      const m = CURRENT_ACTOR?.system?.mbw;
      if (source.type !== "character" || !m) return null;
      const bits = [...m.conflicts];
      if (m.enhancerExcess) bits.push(`Reaction Enhancers over +6: ${m.enhancerExcess} ignored (p.38)`);
      if (m.hasTrigger && CURRENT_ACTOR.items.some(i => i.system?.isWiredReflexes)) bits.push("wired reflexes can now be switched off with the reflex trigger (gear tab)");
      if (m.level) bits.push(`move-by-wire ${m.level}: +${m.level} dice on Athletics and Stealth; complication tests start on today's date`);
      if (bits.length) MBW_REPORT.push(`${CURRENT_LABEL || source.name} — ${bits.join("; ")}`);
      return null;
    }
  },
  {
    version: "0.118.0",
    // Combat spells carry their damage type as data (docs/archive/plans/PLAN-combat-spells.md P1.2).
    // Detected by value: a blank field is the only thing it writes.
    migrateItem(source) {
      if (source.type !== "spell" || source.system?.category !== "combat" || source.system?.damageType) return null;
      return { "system.damageType": spellDamageType(source) };
    }
  },
  {
    version: "0.158.0",
    // SR2 has no Launch Weapons skill (a 3rd-edition skill shipped by the first scaffold; no book on hand prints it,
    // 2026-11-15): grenade launchers are a Firearms concentration, missile/rocket launchers (and mortars, heavy
    // weapons) Gunnery (core p.75). Detected by value: only a "launch_weapons" weapon is touched.
    migrateItem(source) {
      if (source.type !== "weapon" || source.system?.skill !== "launch_weapons") return null;
      return { "system.skill": launcherSkill(source.name) };
    }
  },
  {
    version: "0.158.1",
    // A vehicle explicitly set to the removed "pilot" skill falls back to its type's SR2 skill (c-post r1 #1). Its own
    // version, so worlds already stamped 0.158.0 run it (c-post r2 #1). Detected by value.
    migrateActor(source) {
      if (source.type !== "vehicle" || source.system?.skill !== "pilot") return null;
      return { "system.skill": "" };
    }
  },
  {
    version: "0.182.0",
    // The Grimoire module's Spell Category Focus shipped without its subtype or price (docs/archive/plans/PLAN-spell-category-foci.md
    // 9): copies of it acted as SPECIFIC foci at 0¥. Matched by its exact compendium source, never by name; detected
    // by value, so a re-run changes nothing.
    migrateItem: (source) => grimoireCategoryFocusRepair(source)
  },
  {
    version: "0.183.1",
    // Spurs shipped as (Str+2)M / (Str+2)L and the core implant blades on Armed Combat; core p.101 prints Spurs (Str)M,
    // and Unarmed Combat governs implant weapons (core p.70). Matched by name, detected by the exact shipped value, so a
    // GM's edit stays and a re-run changes nothing.
    migrateItem: (source) => implantBladeRepair(source)
  }
];

/** 0.183.1: name → the shipped damage code that was wrong (core p.101 prints Spurs (Str)M; the oral spur is "a cyberspur"). */
const SPUR_DAMAGE = { "Spur": "(Str+2)M", "Retractable Spur": "(Str+2)L", "Oral Spur": "(Str+2)M" };
const IMPLANT_BLADES = new Set(["Spur", "Retractable Spur", "Hand Razors", "Retractable Razors"]);
const SPUR_NOTES = {
  "SR2E p.249. Narrow blade anchored to bone. Non-retractable. (STR+2)M damage. Essence 0.1.":
    "SR2E p.249. Narrow blade anchored to bone. Non-retractable. (Str)M damage (melee table, p.101). Essence 0.1.",
  "SR2E p.246 (table p.261). Retractable forearm blade — (Str+2)L damage. Essence .3, 11,500¥.":
    "SR2E p.246 (table p.261). Retractable forearm blade, or three smaller blades on the back of the hand — (Str)M damage (melee table, p.101). Essence .3, 11,500¥."
};

/** 0.183.1: the repair for a spur or hand razor copy, or null when nothing needs it. */
export function implantBladeRepair(source) {
  if (source?.type !== "cyberware" || source.system?.isWeapon !== true) return null;
  const s = source.system, u = {};
  if (Object.hasOwn(SPUR_DAMAGE, source.name) && s.damageCode === SPUR_DAMAGE[source.name]) u["system.damageCode"] = "(Str)M";
  if (IMPLANT_BLADES.has(source.name) && s.skill === "armed combat") u["system.skill"] = "unarmed_combat";
  if (/Spur$/.test(source.name) && Object.hasOwn(SPUR_NOTES, s.notes ?? "")) u["system.notes"] = SPUR_NOTES[s.notes];
  return Object.keys(u).length ? u : null;
}

/** The Grimoire Spell Category Focus's compendium source (sr2e-grimoire packs-src/grim-foci). */
export const GRIMOIRE_CATEGORY_FOCUS = "Compendium.sr2e-grimoire.grim-foci.Item.f5425a0b32941f88";

/** 0.182.0: the repair for a copy of the Grimoire Spell Category Focus, or null when nothing needs it. */
export function grimoireCategoryFocusRepair(source) {
  if (source?.type !== "focus" || source._stats?.compendiumSource !== GRIMOIRE_CATEGORY_FOCUS) return null;
  const s = source.system ?? {};
  if (s.focusType !== "spell" || s.expendable) return null;
  const u = {};
  if (s.spellSubtype !== "category") { u["system.spellSubtype"] = "category"; u["system.boundSpellId"] = ""; }
  if (!s.costPerForce) u["system.costPerForce"] = 75000;   // core gear table: Spell Type Focus, Rating × 75,000¥
  const bond = 3 * Math.max(1, Math.floor(Number(s.force) || 1));   // core p.137: 3 × Rating
  if (s.bondingCost !== bond) u["system.bondingCost"] = bond;
  return Object.keys(u).length ? u : null;
}

/** A launcher's SR2 skill (core p.75): grenade launchers are Firearms; missile and rocket launchers, mortars, Gunnery. */
export const launcherSkill = (name = "") => (/grenade|\bMGL\b|mini-6/i.test(String(name)) ? "firearms" : "gunnery");

/** 0.104.3: field → [shipped value, printed value] (core p.279 and the Street Gear list). */
const WEAPON_STAT_FIXES = {
  "Colt M22A2":    { "system.firingModes.fa": [false, true] },
  "HK G12A3Z":     { "system.damageCode": ["8S", "8M"], "system.concealability": [99, 2], "system.ammo.max": [33, 32] },
  "Mossberg CMDT": { "system.damageCode": ["8S", "9S"], "system.firingModes.bf": [false, true] },
  // Copies the Sample Runners carried with the wrong stats (Street Gear p.254–255).
  "Katana":                { "system.damageCode": ["(Str+3)S", "(Str+3)M"], "system.concealability": [99, 3] },
  "Heckler & Koch HK227":  { "system.firingModes.fa": [false, true] },
  "Fichetti Security 500": { "system.concealability": [8, 7] },
  "Browning Max-Power":    { "system.concealability": [5, 6] },
  "Walther Palm Pistol":   { "system.concealability": [12, 9] },
  // Neo-Anarchists' Guide pp.30–33: the SR2 code is the bracketed one ("4L1 (5L)").
  "Fichetti Tiffani Needler": { "system.damageCode": ["4L", "5L"] },
  "Barton Arms Bracer":       { "system.damageCode": ["3M", "6L"], "system.concealability": [2, 7] },
  "Barton Arms Gun Cane":     { "system.damageCode": ["3M", "6L"] },
  "Morrissey Élan":           { "system.damageCode": ["4L", "5L"] },
  "Morrissey Elite":          { "system.damageCode": ["6M", "9M"] },
  "Morrissey Alta":           { "system.damageCode": ["6M", "9M"] },
  "Eichiro Hatamoto II":      { "system.damageCode": ["3M", "8S"], "system.concealability": [5, 6], "system.ammo.max": [5, 1],
    // Typed Shotgun (p.32): the shotgun row of core p.88.
    "system.ranges.short": [5, 10], "system.ranges.medium": [15, 20], "system.ranges.long": [30, 50], "system.ranges.extreme": [50, 100] },
  // Fields of Fire pp.35, 55.
  "Barret Model 121 Heavy Sniper Rifle": { "system.streetIndex": [4, 5] },
  "Cougar Fine Blade (Long)":            { "system.concealability": [6, 5] }
};

/* -------------------------------------------- */

/**
 * Does this world need migration work?
 * @param {string} lastMigrated - The stamped version ("" for never stamped).
 * @returns {object[]} The pending migrations, oldest first.
 */
export function pendingMigrations(lastMigrated) {
  const since = lastMigrated || "0.0.0";
  return MIGRATIONS
    .filter(m => foundry.utils.isNewerVersion(m.version, since))
    .sort((a, b) => (foundry.utils.isNewerVersion(a.version, b.version) ? 1 : -1));
}

/**
 * Build the update object for one document by running it through every
 * pending migration in order.
 * @param {object[]} migrations
 * @param {Document} doc
 * @param {"Actor"|"Item"} kind
 * @returns {object|null} Merged update data, or null when nothing to change.
 */
export function migrateDocumentData(migrations, doc, kind, parentSource = null) {
  const source = doc.toObject();
  const update = {};
  for (const m of migrations) {
    const fn = kind === "Actor" ? m.migrateActor : m.migrateItem;
    if (!fn) continue;
    // migrateItem receives the OWNING ACTOR's source as a second argument when
    // there is one. Skill lifecycle (0.92.0) needs it: whether a legacy skill
    // stays pending depends on the owner's chargen state, and an item has no
    // way to see that. A world or compendium item passes null, which those
    // migrations must treat as authored data rather than guessing.
    const changes = kind === "Actor" ? fn(source) : fn(source, parentSource);
    if (changes) foundry.utils.mergeObject(update, changes);
  }
  return foundry.utils.isEmpty(update) ? null : update;
}

/**
 * Migrate one actor: its own data plus its embedded items.
 * @returns {Promise<boolean>} Whether anything was updated.
 */
async function migrateActor(migrations, actor) {
  let changed = false;

  const actorUpdate = migrateDocumentData(migrations, actor, "Actor");
  if (actorUpdate) {
    await actor.update(actorUpdate, { diff: false });
    changed = true;
  }

  const itemUpdates = [];
  const actorSource = actor.toObject();
  for (const item of actor.items) {
    const u = migrateDocumentData(migrations, item, "Item", actorSource);
    if (u) itemUpdates.push({ _id: item.id, ...u });
  }
  if (itemUpdates.length) {
    await actor.updateEmbeddedDocuments("Item", itemUpdates, { diff: false, sr2eMigration: true });
    changed = true;
  }

  // Optional per-migration item ADDITIONS (e.g. backfilling the default
  // Unarmed Strike): addItems(source) returns an array of item data to embed.
  const newItems = [];
  const source = actor.toObject();
  for (const m of migrations) {
    if (m.addItems) newItems.push(...(m.addItems(source) ?? []));
  }
  if (newItems.length) {
    await actor.createEmbeddedDocuments("Item", newItems);
    changed = true;
  }
  return changed;
}

/**
 * Run all pending migrations over the world. GM client only.
 * Per-document failures are logged and skipped so one corrupt document
 * cannot abort the rest of the migration.
 */
export async function migrateWorld() {
  const stamped = game.settings.get("sr2e", "systemMigrationVersion");
  const pending = pendingMigrations(stamped);

  if (pending.length === 0) {
    // Nothing to do — stamp fresh/current worlds so future upgrades know
    // their starting point.
    if (stamped !== game.system.version) {
      await game.settings.set("sr2e", "systemMigrationVersion", game.system.version);
    }
    return;
  }

  ui.notifications.info(
    `SR2E | Migrating world data to system version ${game.system.version} — please don't close the world.`,
    { permanent: true }
  );
  console.log(`SR2E | Running ${pending.length} migration(s):`,
    pending.map(m => m.version).join(", "));
  let errors = 0;

  // World actors (and their embedded items)
  for (const actor of game.actors) {
    CURRENT_LABEL = actor.name; CURRENT_ACTOR = actor;
    try { await migrateActor(pending, actor); }
    catch (err) { errors++; console.error(`SR2E | Migration failed for Actor "${actor.name}":`, err); }
  }

  // World items
  for (const item of game.items) {
    try {
      const u = migrateDocumentData(pending, item, "Item");
      if (u) await item.update(u, { diff: false, sr2eMigration: true });
    }
    catch (err) { errors++; console.error(`SR2E | Migration failed for Item "${item.name}":`, err); }
  }

  // Unlinked token actors on every scene (their deltas hold old-schema data)
  for (const scene of game.scenes) {
    for (const token of scene.tokens) {
      if (token.actorLink || !token.actor) continue;
      CURRENT_LABEL = `${token.name} (token on ${scene.name})`; CURRENT_ACTOR = token.actor;
      try { await migrateActor(pending, token.actor); }
      catch (err) {
        errors++;
        console.error(`SR2E | Migration failed for Token "${token.name}" in Scene "${scene.name}":`, err);
      }
    }
  }

  await game.settings.set("sr2e", "systemMigrationVersion", game.system.version);
  ui.notifications.clear?.();
  if (errors > 0) {
    ui.notifications.warn(
      `SR2E | Migration finished with ${errors} error(s) — see the console (F12) for details.`,
      { permanent: true }
    );
  } else {
    ui.notifications.info(`SR2E | World migrated to system version ${game.system.version}.`);
  }

  // Spell foci that need a spell chosen before they do anything. Permanent on
  // purpose: a toast that auto-dismisses would leave an unexplained nerf, and the
  // sheets keep warning regardless of whether this was ever read.
  // Characters left mid-chargen by the 0.92.0 skill migration. Reported because
  // a stale or imported `chargen.inProgress` would otherwise silently keep a
  // finished character on the old derive-forever behaviour.
  if (REPAIRED_KARMA.length) {
    const names = [...new Set(REPAIRED_KARMA)];
    ChatMessage.create({
      whisper: ChatMessage.getWhisperRecipients("GM"),
      content: `<div class="sr2e-damage-result"><strong>Karma Pool notice (0.92.1)</strong>
        <p>0.91.0 shipped a guard that stopped its own migration running, so these
        characters' hand-maintained pools were never preserved as an offset and
        have been deriving from SR2E p.47 and p.191 instead:
        ${foundry.utils.escapeHTML(names.join(", "))}.</p>
        <p><em>Nothing has been changed.</em> The derived value is the rules-correct
        one and is what you have been playing with. If you want an old number back,
        set that character's Karma Pool adjustment by hand.</p></div>`
    });
    REPAIRED_KARMA.length = 0;
  }

  if (LIMB_REPORT.length) {
    ChatMessage.create({
      whisper: ChatMessage.getWhisperRecipients("GM"),
      content: `<div class="sr2e-damage-result"><strong>Cyberlimbs to check (0.110.0)</strong>
        <p>Limbs now record what they are and which side they're on. These need a look on
        the sheet's Cyberlimbs section (nothing was changed):</p>
        <ul>${[...new Set(LIMB_REPORT)].map(l => `<li>${foundry.utils.escapeHTML(l)}</li>`).join("")}</ul></div>`
    });
    LIMB_REPORT.length = 0;
  }

  if (LIMB_RULES_REPORT.length) {
    ChatMessage.create({
      whisper: ChatMessage.getWhisperRecipients("GM"),
      content: `<div class="sr2e-damage-result"><strong>Cyberlimb rules (0.111.0)</strong>
        <p>Cybertechnology's limb rules now apply to characters. A cyberlimb has a built-in
        Strength of 3, and Strength and Quickness become the average of the four limbs, so
        an unenhanced cyberarm can LOWER Strength. These characters' numbers change
        (nothing was written; see each sheet's Cyberlimbs section):</p>
        <ul>${[...new Set(LIMB_RULES_REPORT)].map(l => `<li>${foundry.utils.escapeHTML(l)}</li>`).join("")}</ul></div>`
    });
    LIMB_RULES_REPORT.length = 0;
  }

  if (MBW_REPORT.length) {
    ChatMessage.create({
      whisper: ChatMessage.getWhisperRecipients("GM"),
      content: `<div class="sr2e-damage-result"><strong>Move-by-wire and reflexes (0.113.0)</strong>
        <p>Cybertechnology's move-by-wire, reaction enhancer and reflex trigger rules now apply (nothing was written):</p>
        <ul>${[...new Set(MBW_REPORT)].map(l => `<li>${foundry.utils.escapeHTML(l)}</li>`).join("")}</ul></div>`
    });
    MBW_REPORT.length = 0;
  }

  if (WARE_REPORT.length) {
    ChatMessage.create({
      whisper: ChatMessage.getWhisperRecipients("GM"),
      content: `<div class="sr2e-damage-result"><strong>Cybereyes and bioware (0.112.0)</strong>
        <p>Cybertechnology's rules for graded cybereyes and for bioware alongside cyberware now
        apply. These change (nothing was written):</p>
        <ul>${[...new Set(WARE_REPORT)].map(l => `<li>${foundry.utils.escapeHTML(l)}</li>`).join("")}</ul></div>`
    });
    WARE_REPORT.length = 0;
  }

  if (INACTIVE_MODULES.length) {
    const names = [...new Set(INACTIVE_MODULES)];
    ChatMessage.create({
      whisper: ChatMessage.getWhisperRecipients("GM"),
      content: `<div class="sr2e-damage-result"><strong>Switched-off implant modules now cost Essence (0.109.0)</strong>
        <p>An installed module costs its Essence whether it's switched on or not; switching
        it off only stops its bonus. These had been costing nothing while off:
        ${foundry.utils.escapeHTML(names.join("; "))}.</p>
        <p>If a module isn't actually installed, delete its row.</p></div>`
    });
    INACTIVE_MODULES.length = 0;
  }

  if (CANDIDATE_SUBRATINGS.length) {
    const names = [...new Set(CANDIDATE_SUBRATINGS)];
    ChatMessage.create({
      whisper: ChatMessage.getWhisperRecipients("GM"),
      content: `<div class="sr2e-damage-result"><strong>Stale sub-ratings (0.92.1)</strong>
        <p>0.92.0 shipped a guard that stopped its own migration running, so these
        Concentrations and Specializations were never frozen and are now showing a
        stale rating instead of the one they used to display:
        ${foundry.utils.escapeHTML(names.join(", "))}.</p>
        <p><strong>Nothing has been changed.</strong> Each of these sits at or below
        its general skill, which usually means it was never set — but it can also
        happen legitimately, by buying a Concentration under p.191 and later raising
        the general past it. Only you can tell those apart.</p>
        <p>Review the list, then run <code>game.sr2e.repairSubRatings()</code> in the
        console to PREVIEW the exact changes, and
        <code>game.sr2e.repairSubRatings({ apply: true })</code> to write them.</p></div>`
    });
    CANDIDATE_SUBRATINGS.length = 0;
  }

  if (PENDING_CHARGEN.length) {
    const names = [...new Set(PENDING_CHARGEN)];
    console.warn("SR2E | Characters left in character creation:\n  " + names.join("\n  "));
    ui.notifications.info(
      `SR2E | ${names.length} character(s) are still in character creation, so their `
      + `concentrations and specializations keep deriving until you finish it: `
      + `${names.join(", ")}. Finish creation on each to lock their ratings (SR2E p.70).`,
      { permanent: true });
    PENDING_CHARGEN.length = 0;
  }

  if (UNBOUND_FOCI.length) {
    const lines = UNBOUND_FOCI.map(f => `${f.actor} — ${f.focus}`);
    console.warn("SR2E | Spell foci awaiting a bound spell:\n  " + lines.join("\n  "));
    ui.notifications.warn(
      `SR2E | ${UNBOUND_FOCI.length} spell focus/foci need a spell bound before they `
      + `grant dice (SR2E p.137). Open each focus and pick its spell — see the console `
      + `(F12) for the full list. Affected: ${[...new Set(UNBOUND_FOCI.map(f => f.actor))].join(", ")}.`,
      { permanent: true }
    );
    UNBOUND_FOCI.length = 0;
  }
}

/* -------------------------------------------- */
/*  Documents that failed to load               */
/* -------------------------------------------- */

/**
 * Foundry keeps a document that fails to load OUT of game.actors / game.items, so no
 * migration ever reaches it (0.29.15 was written for "Tiger"'s legacy magic.type and
 * never saw it). Repairing automatically isn't safe: old migrations can't be replayed on
 * old data, and V13 keeps a repaired document out until reload. So say which ones.
 * @param {{kind: string, id: string, name: string, parent?: string, error?: string}[]} records
 * @returns {{notice: string, lines: string[]}|null}
 */
export function invalidDocumentsReport(records) {
  if (!records.length) return null;
  const n = records.length, one = n === 1;
  const label = (r) => r.parent ? `${r.name} (on ${r.parent})` : r.name;
  const shown = records.slice(0, 5).map(label).join(", ") + (n > 5 ? ` and ${n - 5} more` : "");
  const notice = `SR2E | ${n} document${one ? "" : "s"} failed to load and ${one ? "is" : "are"} hidden `
    + `from the world: ${shown}. Migrations can't reach ${one ? "it" : "them"}. Keep `
    + `${one ? "it" : "them"} until you've checked why: see the console (F12)`
    + `${records.some(r => r.error) ? " and Support → Document Issues" : ""}. Importing the `
    + `entry again from its compendium makes a new copy; the original stays.`;
  const lines = records.map(r => `${r.kind} ${r.id}${r.parent ? ` on "${r.parent}"` : ""} "${r.name}": `
    + (r.error ?? "no validation error recorded — see the startup console"));
  return { notice, lines };
}

/** Every world actor/item, and item on a world actor, that failed to load. Read-only. */
export function collectInvalidDocuments() {
  const out = [];
  const oneLine = (e) => e?.message?.replace(/\s+/g, " ").trim();
  for (const [kind, coll, raw] of [["Actor", game.actors, game.data?.actors], ["Item", game.items, game.data?.items]]) {
    const fails = game.issues?.validationFailures?.[kind] ?? {};
    for (const id of coll?.invalidDocumentIds ?? []) {
      const f = fails[id];
      out.push({ kind, id, name: f?.name ?? raw?.find(d => d._id === id)?.name ?? "(unnamed)", error: oneLine(f?.error) });
    }
  }
  // Embedded failures aren't in validationFailures. Names come from the parent's source:
  // getInvalid() would construct the item, and that can throw too.
  for (const actor of game.actors ?? []) {
    try {
      for (const id of actor.items.invalidDocumentIds) {
        out.push({ kind: "Item", id, parent: actor.name,
          name: actor._source.items?.find(i => i._id === id)?.name ?? "(unnamed)" });
      }
    } catch (err) { console.error(`SR2E | Couldn't check "${actor.name}"'s items:`, err); }
  }
  return out;
}

/** Warn the GM, once per load, about documents that failed to load. */
export function reportInvalidDocuments() {
  const r = invalidDocumentsReport(collectInvalidDocuments());
  if (!r) return;
  console.warn("SR2E | Documents that failed to load:\n  " + r.lines.join("\n  "));
  ui.notifications.warn(r.notice, { permanent: true });
}

/**
 * Characters still holding a skill SR2 doesn't have (removed in 0.158.0): Launch Weapons (launchers are Firearms or
 * Gunnery) and Pilot (each vehicle type has its own skill). Which skill a rating stood for is the GM's call, so they're
 * reported on every GM load until replaced, never converted (c-post r1 #1).
 */
export function reportLegacySkills() {
  const hits = [];
  const scan = (a) => { for (const i of a?.items ?? []) if (i.type === "skill" && /^(launch weapons|pilot)$/i.test(i.name?.trim() ?? "")) hits.push(`${a.name}: ${i.name} ${i.system?.rating ?? 0}`); };
  for (const a of game.actors ?? []) scan(a);
  for (const sc of game.scenes ?? []) for (const t of sc.tokens) if (!t.actorLink) scan(t.actor);
  if (!hits.length) return;
  console.warn("SR2E | Skills SR2 doesn't have (0.158.0):\n  " + hits.join("\n  "));
  ui.notifications.warn(`${hits.length} character skill${hits.length === 1 ? "" : "s"} SR2 doesn't have (Launch Weapons, Pilot): replace each with Firearms / Gunnery or the vehicle skill it stood for. The console lists them.`, { permanent: true });
}

/** Ready-time GM work: migrate, then report, each in its own boundary so one failing can't skip the other. */
export async function migrateAndReport(migrate = migrateWorld, report = reportInvalidDocuments) {
  try { await migrate(); }
  catch (err) { console.error("SR2E | World migration failed:", err); }
  try { report(); }
  catch (err) { console.error("SR2E | Couldn't report documents that failed to load:", err); }
  try { if (report === reportInvalidDocuments) reportLegacySkills(); }
  catch (err) { console.error("SR2E | Couldn't report legacy skills:", err); }
}
