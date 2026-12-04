import { isRigger2 } from "../vehicle-mode.mjs";
import { RC_ITEM_SOURCES, isDroneSystem } from "../rules/drone-rules.mjs";
import { classOf } from "../chase.mjs";
import { VEHICLE_POINTS, R2_CLASS_LABELS } from "../rules/vehicle-combat-rules.mjs";
import { shiftView } from "../shapeshift.mjs";
import { skInitDice } from "../rules/vr2-frames.mjs";
import { PROFESSIONAL_RATINGS, npcThreat } from "../rules/npc-rules.mjs";
import { shapeshifterOf, SHAPESHIFTER_PRIORITIES, SPECIES_CHOICES, weaponUsable, activeFormOf, humanFormMod } from "../rules/shapeshift-rules.mjs";
import { qualityAudit } from "../rules/quality-rules.mjs";
import { mbwOn, mbwFold, stuckSeizures } from "../mbw.mjs";
import { cymOn, cymFold, cymSurgery, proposeOperation } from "../cybermancy.mjs";
import { cyberDamageOn } from "../cyberdamage.mjs";
import { accessoryKindOf, eyeHostAt, fitEyeAccessory, withSource } from "../eye-accessories.mjs";
import { CCSS_ROWS } from "../rules/mbw-rules.mjs";
import { wareCtx, physicalLimbs, sourcesOf, fullCyberlimbs, muscleFactor, MUSCLE, ceil2 } from "../rules/ware-rules.mjs";
import { streetPrice, chargenBudget, vehicleReceipt, focusBondingCost, attributeEdgeViolations, overstressPenalty, itemBaseCost, derivedItemCost, purchasePromptFields, strengthMinWeaponStats, personaBudgetOver, surgeryEssencePct, surgeonTN, surgeryCategory, secondhandPriceMultiplier, gradeEssenceCost, surgicalEssence, effectiveBodyCost, metavariantFrom, racialProfile, metavariantNotes, ONI_SOURCE, BP_NUYEN_TIERS } from "../rules/sr2e-rules.mjs";
import { phaseKey, currentRecoil } from "../engagement.mjs";
import { moneyQueue, created as createdDocs, deleted as deletedDocs, updated, adjustNuyen, hasRefundableStock, queuedQuantityEdit } from "../money.mjs";
import { isVR2, utilityOptionsOn, topologyOn } from "../vr2-mode.mjs";
import { gridSheetContext, gridEdit } from "../grids.mjs";
import { liveSession, isCompressed, dinabLeft, optionOf, currentPlace, topoSnapshot, atSatUplink } from "../vr2.mjs";
import { disconnectTarget } from "../rules/vr2-grids.mjs";
import { taskOf, doneOf, writingOf, unfinished, loadingState, pendingUpgrade } from "../programming.mjs";
import { designVehicle } from "../rules/vehicle-design.mjs";
import { programUnusable } from "../data/actor-data.mjs";
import { deckerContext, hostShutdown } from "../vr2ic.mjs";
import { elementalHolderOf, spellBlockedByElemental, boundElementals, aidReservation, liveBoundSpirits } from "../elementals.mjs";
import { statusOf, presentDays, spendService, startFight, standDown, callElemental, sendAway, chargeDays } from "../spirit-services.mjs";
import { limbModel, limbIdentity, limbLabel, SIDED } from "../rules/limb-rules.mjs";
import { activeDrugs, drugOf, substanceRows, unfinishedDoses, commitDamage } from "../drugs.mjs";
import { calendarDate } from "../calendaria.mjs";

/** The sheet's substance rows, with calendar dates when Calendaria is active. */
function substanceContext(actor) {
  const s = substanceRows(actor);
  for (const r of s.rows) r.nextDate = calendarDate(r.nextT);
  return s;
}
import { elementalAidsCategory, spiritAttackSummary } from "../rules/sr2e-rules.mjs";
import { headerBanter } from "../banter.mjs";
import { clockView } from "../healing-clock.mjs";
import { canEndStabilization } from "../treatment.mjs";
import { permView } from "../permanent-damage.mjs";
import { bioView } from "../bioware-damage.mjs";
import { attributeBreakdown } from "../util/attribute-breakdown.mjs";
import {
  SHARED_ACTIONS, detectAttackTarget, promptWeaponAttackOptions,
  onAddItem, onDeleteItem, onEditItem,
  onRollAttribute, onRollSkill, onRollInitiative, onRollWeapon,
  onMatrixAttack, onMatrixPerception, onResetHostTally, onVR2Maneuver, onVR2Redetect, onHostSheafAdd, onHostSheafRemove, onVr2Ic
} from "./sheet-actions.mjs";
const RC_DECK_SOURCES = new Set(Object.entries(RC_ITEM_SOURCES).filter(([, r]) => r === "rc-deck").map(([u]) => u));

const { HandlebarsApplicationMixin } = foundry.applications.api;
const { ActorSheetV2 } = foundry.applications.sheets;


// =========================================================================
// BASE ACTOR SHEET
// =========================================================================

/**
 * Read a drop's JSON. Malformed JSON warns (it used to vanish); a drop with no
 * text payload (a file, a foreign drag) is ignored quietly.
 * @returns {object|null}
 */
function readDrop(event) {
  const raw = event?.dataTransfer?.getData("text/plain") ?? "";
  if (!raw) return null;
  try { return JSON.parse(raw); }
  catch (e) {
    console.warn(`SR2E | unreadable drop payload (${raw.length} chars)`);
    ui.notifications.warn("That drop couldn't be read — drag an item or actor from a sheet, the sidebar or a compendium.");
    return null;
  }
}

/**
 * Shared base class for all SR2E actor sheets.
 *
 * Centralizes the V13 ApplicationV2 boilerplate — part context, drag-drop,
 * prose-mirror auto-save and per-field saves — so every sheet
 * (not just the character sheet) gets the same data-loss protections.
 */
/**
 * A dropped cyberlimb option always arrives unattached: its link points into the actor
 * it came from, and a clone with the same limb id must not silently adopt it. Whole-
 * actor copies, imports and tokens don't drop, so they keep their links
 * (docs/archive/plans/PLAN-cybertechnology-phase2.md).
 */
function unattachDroppedOption(itemData) {
  // Its recorded placement facts belong to the old placement too (Phase 3 §4).
  if (itemData?.type === "cyberware" && itemData.system?.limbOption) {
    itemData.system = { ...itemData.system, linkedLimbId: "", limbSurcharge: false, limbAdjacent: false };
  }
}

/**
 * The cyberlimb section shared by the character and NPC sheets: rows for EVERY limb and
 * option item (installed or not), the model's reasons, and attach choices limited to
 * installed limbs (docs/archive/plans/PLAN-cybertechnology-phase2.md §4).
 */
export function cyberlimbContext(actor) {
  const plain = actor.items.filter(i => i.type === "cyberware").map(i => ({
    id: i.id, name: i.name, installed: !!i.system.installed, system: i.system, flags: i.flags,
    source: i._stats?.compendiumSource ?? i.flags?.core?.sourceId ?? null }));
  const model = limbModel(plain);
  const limbInfo = new Map(model.limbs.map(l => [l.id, l]));
  const orphanInfo = new Map(model.orphans.map(o => [o.id, o]));
  const parents = model.limbs.map(l => ({ id: l.id, label: limbLabel(l) }));
  const rejected = new Map((actor.system.limbs?.rejected ?? []).map(r => [r.id, r.reason]));
  const limbs = [], options = [];
  for (const p of plain) {
    const ident = p.system.limbIdentity ?? limbIdentity(p.system, p.flags, p.source);
    if (ident?.role === "limb") {
      const m = limbInfo.get(p.id);
      limbs.push({ id: p.id, name: p.name, installed: p.installed, type: ident.type, via: ident.via,
        limbType: p.system.limbType, side: p.system.side, sided: !ident.type || SIDED.has(ident.type),
        coverage: ident.coverage, reasons: m?.reasons ?? (p.installed ? [] : ["not installed: not counted"]),
        overlap: model.unresolvedOverlap.some(u => u.ids.includes(p.id)) });
    } else if (ident?.role === "option") {
      const o = orphanInfo.get(p.id);
      const link = p.system.linkedLimbId ?? "";
      const attached = !!link && parents.some(x => x.id === link);
      options.push({ id: p.id, name: p.name, installed: p.installed, kind: ident.optionKind, limbOptionKind: p.system.limbOptionKind,
        link, attached,
        // A link that isn't a valid choice is shown as a selected placeholder, so the
        // select always tells the truth and picking anything fires a change.
        placeholder: link && !attached ? `⚠ ${actor.items.get(link)?.name ?? "missing limb"} (${o?.reason ?? "not a valid limb"})` : null,
        reason: o?.reason ?? rejected.get(p.id) ?? (!p.installed ? "not installed: not counted" : null),
        essence: p.installed ? actor.items.get(p.id)?.system.actualEssenceCost ?? null : null,
        cost: (actor.items.get(p.id)?.system.cost ?? 0).toLocaleString("en-US"),
        surcharge: !!p.system.limbSurcharge, adjacent: !!p.system.limbAdjacent });
    }
  }
  // The rule numbers (characters only: an NPC's authored stats already include its
  // limbs, so nothing is computed for it; docs/archive/plans/PLAN-cybertechnology-phase3.md §2).
  const L = actor.type === "character" ? actor.system.limbs : null;
  const stats = L && (L.anyCyber || L.pairBody || L.handPower || L.laceReplacements || L.coordinationTN) ? {
    positions: L.anyCyber ? L.positions.map(p => ({ label: `${p.side} ${p.family}`, cyber: p.cyber, strength: p.strength, quickness: p.quickness })) : [],
    avgStrength: L.avgStrength, avgQuickness: L.avgQuickness,
    caps: L.caps.map(c => `${c.attr} average ${c.was} capped at ${c.cap}`),
    pairBody: L.pairBody, handPower: L.handPower, laceReplacements: L.laceReplacements, coordinationTN: L.coordinationTN
  } : null;
  return { limbs, options, parents, stats, any: limbs.length + options.length > 0,
    unresolvedOverlap: model.unresolvedOverlap.length > 0 };
}

/**
 * The cyberware condition block (optional; docs/archive/plans/PLAN-cybertechnology-phase5.md): damaged
 * items, plating/sheathing losses, scars. Shown with the setting on or any state set.
 */
function cyberConditionContext(actor) {
  const ware = actor.items.filter(i => i.type === "cyberware");
  const damaged = ware.filter(i => (i.system.conditions ?? []).length).map(i => ({ id: i.id, name: i.name,
    delta: i.system.grade === "delta", conditions: i.system.conditions }));
  const skins = ware.filter(i => ["dermal-plating", "dermal-sheath"].includes(i.system.wareRule) && (i.system.skinMissed || i.system.skinLoss))
    .map(i => ({ id: i.id, name: i.name, missed: i.system.skinMissed, loss: i.system.skinLoss,
      price: (i.system.wareRule === "dermal-sheath" ? 6500 : 2000 * Math.max(1, i.system.skinLoss)).toLocaleString("en-US") }));
  const scars = (actor.getFlag("sr2e", "scars") ?? []).map(s => {
    const current = s.treatedTo ?? s.severity;
    return { ...s, current, procedures: current === "Terrible" ? [{ to: "Minor", label: "minor invasive → Minor" }]
      : current !== "removed" ? [{ to: "removed", label: "minor cosmetic → removed" }] : [] };
  });
  const on = cyberDamageOn();
  if (!on && !damaged.length && !skins.length && !scars.length) return null;
  return { on, isGM: game.user.isGM, damaged, skins, scars };
}

/**
 * The move-by-wire & reflexes panel (docs/archive/plans/PLAN-cybertechnology-phase4.md): the derived
 * numbers, everything pending, and (GM) the records that can be voided.
 */
function mbwContext(actor) {
  const m = actor.system.mbw;
  if (!m) return null;
  const complications = mbwOn();
  const f = mbwFold(actor);
  const rowLabel = (i) => i.recovery ? (CCSS_ROWS[i.recovery.row]?.label ?? "") : "";
  const label = (e) => ({ test: `Test ${e.manual ? "(stress)" : `#${e.n}`}: ${e.successes} successes`, outcome: `Result: ${e.result}`,
    tleTreatment: `TLE-x treatment (${e.tn}): ${e.success ? "success" : "failure"}`, episode: `Episode ${e.on ? `on (−${e.reactionLoss})` : "off"}`,
    seizureResult: `Seizure: ${e.stun} Stun`, ccssTreatment: `CCSS treatment: ${e.weeks} weeks`, ccssRecovery: `CCSS recovery: row ${e.row}` }[e.type] ?? e.type);
  const show = !!(m.level || m.conflicts.length || m.enhancerExcess || m.reflexDice || f.occurrences.length || f.incidents.length);
  return { ...m, show, complications, isGM: game.user.isGM, treatTN: f.nextTreat ? (f.nextTreat.number === 1 ? 8 : 10) : null,
    canEpisode: f.active || f.chronic,
    incidents: f.incidents.map(i => ({ ...i, rowLabel: rowLabel(i), treatment: i.treatment ? { ...i.treatment, cost: (i.treatment.cost ?? 0).toLocaleString("en-US") } : null })),
    seizures: stuckSeizures(actor), records: f.voidable.map(e => ({ key: e.key, label: label(e) })) };
}

/**
 * The cybermancy panel (docs/archive/plans/PLAN-cybertechnology-phase6.md): the consequences, everything
 * pending (the durable fallback for every notice), and (GM) the records that can be voided.
 */
function cymContext(actor) {
  if (!cymOn()) return null;
  const f = cymFold(actor);
  if (!f.ops.size) return null;
  const c = actor.system.cym ?? {};
  const days = (wt) => wt == null ? "" : `${Math.round((wt - game.time.worldTime) / 86400)} days`;
  const label = (e) => ({ opRoll: `Doctor's test: ${e.successes} successes`, refill: `Refill #${e.n}: ${e.outcome}`, cds: `CDS test #${e.n}: ${e.failed ? "failed" : "passed"}`,
    cdsTreat: `CDS treatment: ${e.outcome}`, overflowOut: `Better Off Dead: ${e.outcome}` }[e.type] ?? e.type);
  const r = actor.flags?.sr2e?.cymReceipts ?? {};
  return { ...c, isGM: game.user.isGM, active: f.active, dead: f.dead, suspended: f.active && (f.suspended || !c.neg),
    signed: actor.system.essence?.signed, manual: (() => { try { return !game.settings.get("sr2e", "autoEssence"); } catch (e) { return false; } })(),
    manualSigned: actor.system.essence?.manualSigned,
    overflowWarn: (actor.system.conditionMonitor?.overflow ?? 0) >= (c.overflowMax ?? Infinity),
    willpowerBefore: f.established?.willpowerBefore, refillDue: f.refillDue, cdsDue: f.cdsDue,
    nextRefill: f.refillDue ? "" : days(f.nextRefill), nextCds: f.cdsDue ? "" : days(f.nextCds),
    cdsDeath: f.cds ? days(f.cds.deathAt) : "", cdsDeathPassed: !!f.cds && f.cds.deathAt <= game.time.worldTime,
    recovery: f.recoveryUntil && f.recoveryUntil > game.time.worldTime ? days(f.recoveryUntil) : "",
    cdsSince: f.cds?.since, cdsTreatTN: f.cds ? 8 - Math.min(6, f.treatments) : null,
    ops: [...f.ops.values()].filter(o => !o.done && !o.cancelled).map(o => ({ opId: o.opId, rolled: !!o.roll, survived: o.roll?.survived,
      charged: !!r[o.opId]?.charged, cancelling: o.cancelIntent, name: o.proposal.snapshot.items[0]?.data?.name ?? "implant", tn: o.proposal.snapshot.tn })),
    cares: f.cares.filter(x => !f.overflowOut(x.receipt)).map(x => ({ receipt: x.receipt, tn: 2 * x.overflowBefore })),
    cancer: f.cancer.length, records: f.voidable.map(e => ({ key: e.key, label: label(e) })) };
}

class SR2EBaseActorSheet extends HandlebarsApplicationMixin(ActorSheetV2) {

  /** @override */
  static DEFAULT_OPTIONS = {
    classes: ["sr2e", "sheet", "actor"],
    window: {
      resizable: true
    },
    // Portrait click-to-edit for EVERY actor sheet. AppV2 deep-merges
    // DEFAULT_OPTIONS.actions down the class chain, so putting editImage here
    // gives npc/vehicle/spirit/ic/host their portrait picker without repeating it
    // (previously only the character header wired data-action="editImage").
    actions: {
      editImage: SHARED_ACTIONS.editImage,
      exportJson: SHARED_ACTIONS.exportJson,
      // Rigger 2 indirect fire (docs/archive/plans/PLAN-vehicles-phase2.md 4b.5): the spotter's Indirect Fire Test.
      r2IndirectFire: async function () { (await import("../vehicle-indirect.mjs")).promptIndirectFire(this.document); },
      healClock: SHARED_ACTIONS.healClock,
      permDamage: SHARED_ACTIONS.permDamage,
      // Treating the wounded (docs/archive/plans/PLAN-treatment.md): every actor sheet can treat, ask, and (GM) end a stabilization.
      firstAid: SHARED_ACTIONS.firstAid,
      askTreatment: SHARED_ACTIONS.askTreatment,
      endStabilization: SHARED_ACTIONS.endStabilization
    },
    // V13: register DragDrop so _onDragOver/_onDrop/_onDragStart are bound.
    // Without this, dragover never calls preventDefault(), letting the browser's
    // native drop behaviour fire on form <select> elements and corrupt their values.
    dragDrop: [{ dragSelector: "[data-item-id]", dropSelector: null }]
  };

  /**
   * Add "Export to JSON" to the sheet's header menu, for every actor type.
   *
   * APPENDS to whatever the parent offers rather than declaring
   * `window.controls` in DEFAULT_OPTIONS — that key is an ARRAY, and the option
   * merge replaces arrays wholesale, which would silently drop the inherited
   * Configure Sheet / Prototype Token / artwork entries.
   * @override
   */
  _getHeaderControls() {
    const controls = super._getHeaderControls();
    controls.push({
      icon: "fa-solid fa-file-arrow-down",
      label: "SR2E.Sheet.ExportJson",
      action: "exportJson"
    });
    return controls;
  }

  /** @override */
  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    context.actor    = this.document;
    context.system   = this.document.system;
    context.config   = CONFIG.SR2E;
    context.editable = this.isEditable;
    context.isGM     = game.user.isGM;
    context.healClock = clockView(this.document);   // healing on the game clock (Calendaria)
    context.permDmg = permView(this.document);      // permanent damage from Deadly wounds (p.113–114)
    // Clock off, a GM ends a stabilization by hand (p.115; with the clock on, "Care ends" does it).
    context.treatment = { canEndStabilization: game.user.isGM && canEndStabilization(this.document) };
    context.shift = shiftView(this.document);        // shapeshifters and forms (Companion pp.36–38)
    context.speciesChoices = SPECIES_CHOICES;
    context.vr2      = isVR2();
    context.attrBreakdown = this._buildAttrBreakdown();
    // Recoil still in force this Combat Phase (keyed; module/engagement.mjs).
    context.recoilInForce = currentRecoil(this.document, phaseKey(this.document));
    return context;
  }

  /**
   * Per-attribute augmentation breakdown for the sheet tooltip: names every
   * cyberware / bioware / adept power / Active Effect moving the attribute,
   * instead of the old generic "cyberware / magic / adept power". Formatted as a
   * multi-line `title` (a summary line, then one line per source) so it reads
   * everywhere without depending on a rich-tooltip renderer.
   * @returns {Record<string,{summary:string, title:string}>}
   * @private
   */
  _buildAttrBreakdown() {
    const sys = this.document.system ?? {};
    const provenance = sys.attributeSources ?? {};
    const esc = foundry.utils.escapeHTML;
    const out = {};
    for (const attr of ["body", "quickness", "strength", "charisma", "intelligence", "willpower"]) {
      const a = sys[attr];
      if (!a) continue;
      const b = attributeBreakdown({ base: a.base ?? 0, value: a.value ?? 0, sources: provenance[attr] ?? [] });
      const label = game.i18n.localize(CONFIG.SR2E.attributes[attr] ?? attr);
      const rows = b.sources.map((s) => {
        const up = s.value > 0;
        return `<li><span class="bd-delta ${up ? "up" : "down"}">${up ? "+" : "−"}${Math.abs(s.value)}</span>` +
               `<span class="bd-nm">${esc(s.name)}</span></li>`;
      }).join("");
      const total = b.count
        ? `<div class="bd-total ${b.up ? "up" : "down"}">${b.up ? "+" : "−"}${Math.abs(b.modTotal)} net</div>`
        : "";
      out[attr] = {
        summary: b.summary,
        // Rich HTML for Foundry's themed tooltip (styled via .sr2e-attr-bd).
        tt: `<div class="sr2e-attr-bd"><div class="bd-head"><span class="bd-name">${esc(label)}</span>` +
            `<span class="bd-val">${b.value}</span></div><div class="bd-base">base ${b.base}</div>` +
            `<ul class="bd-src">${rows}</ul>${total}</div>`
      };
    }
    // Reaction gets the same chrome, minus the itemised sources (not tracked yet).
    const r = sys.reaction;
    if (r) {
      const rl = game.i18n.localize("SR2E.Attributes.Reaction");
      const mod = r.mod ?? 0;
      const modLine = mod
        ? `<div class="bd-total ${mod > 0 ? "up" : "down"}">${mod > 0 ? "+" : "−"}${Math.abs(mod)} modifier</div>`
        : "";
      out.reaction = {
        tt: `<div class="sr2e-attr-bd"><div class="bd-head"><span class="bd-name">${esc(rl)}</span>` +
            `<span class="bd-val">${r.value ?? 0}</span></div><div class="bd-base">base ${r.base ?? 0}</div>${modLine}</div>`
      };
    }
    return out;
  }

  /**
   * @override
   * V13 signature: _preparePartContext(partId, context, options)
   */
  async _preparePartContext(partId, context, options) {
    context.partId = `${this.id}-${partId}`;
    context.tab = context.tabs?.[partId];
    return context;
  }

  /* -----------------------------------------------------------------------
   * Drag-and-Drop
   * V13 ApplicationV2: dragover must preventDefault to allow drops;
   * _onDrop parses the transfer payload and dispatches to _onDropItem.
   * ----------------------------------------------------------------------- */

  /** @override */
  _onDragOver(event) {
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
  }

  /** @override */
  _onDragStart(event) {
    const li = event.currentTarget.closest("[data-item-id]");
    if (!li) return;
    const item = this.document.items.get(li.dataset.itemId);
    if (!item) return;
    event.dataTransfer.setData("text/plain", JSON.stringify({ type: "Item", uuid: item.uuid }));
  }

  /** @override */
  async _onDrop(event) {
    event.preventDefault();
    const data = readDrop(event);
    if (data?.type === "Item") return this._onDropItem(event, data);
  }

  /**
   * Handle dropping an Item onto the actor sheet.
   * Supports compendium browser, world sidebar, and inter-actor drops.
   */
  async _onDropItem(event, data) {
    if (!this.document.isOwner) return false;
    let itemData;
    const eyeHost = eyeHostAt(this.document, event);   // an eye accessory onto a cybereye row
    if (data.uuid) {
      const item = await fromUuid(data.uuid);
      if (!item) return false;
      if (item.parent?.uuid === this.document.uuid) {
        if (eyeHost && eyeHost.id !== item.id && accessoryKindOf(item.toObject())) return fitEyeAccessory(this.document, eyeHost, item.toObject(), { source: item });
        return false;
      }
      itemData = withSource(item);
    } else if (data.data) {
      itemData = data.data;
    } else {
      return false;
    }
    if (eyeHost && accessoryKindOf(itemData)) return fitEyeAccessory(this.document, eyeHost, itemData, { free: true });
    unattachDroppedOption(itemData);
    return this.document.createEmbeddedDocuments("Item", [itemData]);
  }

  /**
   * @override
   * After every render, wire up prose-mirror editors and hidden-tab inputs
   * for reliable saves.
   *
   * Problem 1: HTMLProseMirrorElement only commits its content on an explicit
   * save gesture (Ctrl+S / toolbar button). It does NOT auto-save on blur,
   * so content typed without an explicit save is silently lost when the sheet
   * closes or re-renders. Fix: save on focusout.
   *
   * Problem 2: the form never submits as a whole (see _prepareSubmitData), so
   * every named field saves itself. Fix: explicit change listeners.
   */
  _onRender(context, options) {
    super._onRender?.(context, options);
    // An unfinished dose becomes force-finishable at a set time: re-render then.
    clearTimeout(this._doseTimer);
    const waits = (context.unfinishedDoses ?? []).filter(d => game.user.isGM && !d.overridable).map(d => d.msUntil);
    if (waits.length) this._doseTimer = setTimeout(() => { if (this.rendered) this.render(); }, Math.min(...waits) + 250);
    if (!this.isEditable) return;

    // Prose-mirror blur → auto-save (biography, notes, etc.)
    for (const pm of this.element.querySelectorAll("prose-mirror[name]")) {
      pm.addEventListener("focusout", (event) => {
        if (pm.contains(event.relatedTarget)) return;
        const name = pm.getAttribute("name");
        const value = pm.value ?? "";
        if (name) this.document.update({ [name]: value });
      });
    }

    // Every named Actor field saves itself on change — on EVERY sheet. This once
    // covered only .tab-content and .sr2e-sheet-header, which left the NPC and
    // spirit sheets (no tabs, no header class) with nothing that saved: damage
    // typed on an NPC was gone when the sheet reopened. Inputs inside
    // [data-item-id] belong to embedded Items (below); names outside the
    // document (the spirit sheet's `spiritPower` picker) are UI state.
    for (const input of this.element.querySelectorAll("input[name], select[name], textarea[name]")) {
      if (input.closest("[data-item-id]")) continue;
      if (input.name !== "name" && !input.name.startsWith("system.") && !input.name.startsWith("flags.sr2e.")) continue;
      // NPC Essence: a blank or non-numeric entry saves nothing (the generic path would write 0, which
      // the substance rules read as death), and a refused update re-renders (docs/archive/plans/PLAN-npc-essence.md).
      if (input.name === "system.essence.value") {
        input.addEventListener("change", (event) => {
          event.stopPropagation();
          const v = input.value.trim() === "" ? NaN : Number(input.value);
          if (!Number.isFinite(v) || v < 0) {
            if (input.value.trim() !== "") ui.notifications.warn("Essence must be 0 or more — not changed.");
            return this.render();
          }
          this.document.update({ [input.name]: v }).catch(() => { ui.notifications.warn("Essence not changed."); this.render(); });
        });
        continue;
      }
      input.addEventListener("change", (event) => {
        event.stopPropagation();
        let value = input.value;
        // `data-nullable`: an emptied box means "no rating" (e.g. off-road Handling), not 0.
        if (input.type === "number")   value = input.dataset.nullable !== undefined && value.trim() === "" ? null : parseFloat(value) || 0;
        if (input.type === "checkbox") value = input.checked;
        this.document.update({ [input.name]: value });
      });
    }

    // Inline embedded-item field changes (e.g. skill rating inputs). These use
    // data-field instead of name because they belong to an embedded Item, not
    // the Actor, so the actor-field wiring above never touches them.
    for (const input of this.element.querySelectorAll("[data-item-id] [data-field]")) {
      input.addEventListener("change", (event) => {
        event.stopPropagation();
        const itemId = input.closest("[data-item-id]")?.dataset.itemId;
        const field  = input.dataset.field;
        if (!itemId || !field) return;
        const item = this.document.items.get(itemId);
        if (!item) return;
        let value = input.value;
        if (input.type === "number")   value = parseFloat(value) || 0;
        if (input.type === "checkbox") value = input.checked;
        if (field === "system.quantity" && hasRefundableStock(item)) {
          return queuedQuantityEdit(item, Number(input.defaultValue), value).then(ok => { if (!ok) this.render(); });
        }
        item.update({ [field]: value });
      });
    }

    // Make item rows draggable to the hotbar. V13's ActorSheetV2 binds its own
    // DragDrop to the `.draggable` CLASS (and handles drops onto the whole sheet
    // — that's why dropping items IN works). Our rows are keyed by [data-item-id]
    // and never get that class, and the `dragDrop` DEFAULT_OPTIONS entry is an
    // AppV1-only no-op in V2 — so nothing was draggable OUT. Wire it explicitly:
    // set draggable + fire our _onDragStart (which writes {type:"Item", uuid} for
    // the hotbarDrop hook to turn into an item.roll() macro).
    // Cybereye rows light up while something is dragged over them (eye accessories).
    for (const el of this.element.querySelectorAll("[data-eye-host]")) {
      el.addEventListener("dragenter", () => el.classList.add("eye-drop-target"));
      el.addEventListener("dragleave", (ev) => { if (!el.contains(ev.relatedTarget)) el.classList.remove("eye-drop-target"); });
      el.addEventListener("drop", () => el.classList.remove("eye-drop-target"));
    }
    for (const el of this.element.querySelectorAll("[data-item-id]")) {
      el.setAttribute("draggable", "true");
      el.addEventListener("dragstart", this._onDragStart.bind(this));
    }
  }

  /**
   * @override
   * The actor form never submits as a whole: every field saves itself
   * (_onRender), and a whole-form submit would write DISPLAYED values back to
   * source — an NPC's armor already includes its worn items and an IC's
   * Security Code comes from its host, so the next prepare would add on top.
   *
   * This was an `async _processFormData` override until 0.93.1. Foundry calls
   * that method synchronously, so it received a Promise and every submit sent
   * update({}): submitOnChange never saved anything on any actor sheet, and
   * the per-field wiring above was the only thing that ever did.
   */
  _prepareSubmitData() {
    return {};
  }
}

// =========================================================================
// CHARACTER SHEET
// =========================================================================

/**
 * Character Sheet for Shadowrun 2E player characters.
 * Uses the V13 ApplicationV2 framework with HandlebarsApplicationMixin.
 */
/**
 * Points and nuyen spent in character creation vs the chosen priorities (SR2E p.44–45).
 * Purely informational on the sheet; finishing creation converts what's left of the
 * Resources (p.47).
 */
/**
 * Link a vehicle to a character and, for a creation purchase, record its receipt (SR2E p.46, p.264; chargen S9). A
 * compendium vehicle has no world presence, so a world copy is created first (a GM, or a player with "Create New
 * Actors"). Both arrays are read after every await, then written in ONE update; if that fails, a copy made for this
 * call is deleted again. Exported for the Quench tests (the sheet asks Buy / Link only first).
 * @returns {Promise<Actor|false>}
 */
export async function addVehicle(actor, dropped, { buy = false } = {}) {
  let vehicleUuid = dropped.uuid, imported = null;
  if (dropped.pack) {
    if (!game.sr2e?.canCreateActor?.()) {
      ui.notifications.warn("Can't add this vehicle: importing it needs the “Create New Actors” permission. Ask your GM.");
      return false;
    }
    try {
      vehicleUuid = imported = await game.sr2e.createActorViaGM(dropped.toObject());
    } catch (err) {
      console.error("SR2E | Could not import vehicle:", err);
      ui.notifications.error("The vehicle could not be added. See the console.");
      return false;
    }
  }
  const current = actor.system.linkedVehicles ?? [];
  if (!vehicleUuid || current.includes(vehicleUuid)) return false; // failed, or already linked (never a second Buy, r2)
  const update = { "system.linkedVehicles": [...current, vehicleUuid] };
  if (buy) update["system.chargen.vehicles"] = [...(actor.system.chargen?.vehicles ?? []).map((v) => ({ ...v })), vehicleReceipt(dropped)];
  try {
    const done = await actor.update(update);
    if (!done) throw new Error("the update was refused");   // a preUpdateActor veto resolves without throwing
    return done;
  } catch (err) {
    if (imported) await fromUuidSync(imported)?.delete().catch(() => {});
    console.error("SR2E | Could not add the vehicle:", err);
    ui.notifications.error("The vehicle could not be added. See the console.");
    return false;
  }
}

/** The priority table: the Shapeshifter Character Creation Table for a shapeshifter (Companion p.36). */
export const priorityTableFor = (system) => shapeshifterOf("character", system) ? SHAPESHIFTER_PRIORITIES : CONFIG.SR2E.priorities;

export function chargenBudgetOf(actor) {
  let vr2 = false;
  try { vr2 = game.settings.get("sr2e", "matrixRuleset") === "vr2"; } catch (e) { /* core */ }
  // The calculation is the pure chargenBudget (rules/sr2e-rules.mjs), shared with the standalone character generator.
  return chargenBudget({ system: actor.system, items: [...actor.items], table: priorityTableFor(actor.system), vr2 });
}

/** A program row's part-5b state (plan 5b §5). */
function programBadges(actor, i) {
  const task = taskOf(i), writing = writingOf(i);
  const opts = utilityOptionsOn();
  const pending = !!pendingUpgrade(i);
  return { task: { done: doneOf(task), period: task?.period ?? null, writing,
      unwritten: !writing && unfinished(i),
      // Upgrading (VR2.0 p.107): the target, and whether the row offers Upgrade or Apply upgrade.
      upgradeTo: writing && task?.upgrade ? task.design.rating : null, pending,
      canUpgrade: pending || (!writing && !unfinished(i) && !i.system.isCore && !i.system.commandSet && !loadingState(i).writing) },
    compressed: opts && i.system.loaded && isCompressed(i), dinab: opts && optionOf(i, "dinab") ? dinabLeft(i) : null,
    hasDinab: !!(opts && optionOf(i, "dinab")),
    spent: opts && !!optionOf(i, "oneShot") && i.system.loaded && programUnusable(actor, i),
    // Part 6a-1: a frame core's row (p.105–106).
    core: i.system.isCore ? (() => { const lt = taskOf(i, "load:");
      return { kind: i.system.frameCore.kind, rating: i.system.rating, size: i.system.frameSize,
        copies: (i.system.activeLoad?.copies ?? []).map(c => `${c.name} ${c.system?.rating}`).join(", "),
        void: i.system.activeLoad?.void ?? "", written: i.system.coreWritten,
        squeezed: (i.system.activeOpts ?? []).some(o => o.kind === "squeeze") || (i.system.activeLoad?.copies ?? []).some(c => (c.system?.options ?? []).some(o => o.kind === "squeeze")),
        loading: loadingState(i).writing ? { done: doneOf(lt), period: lt?.period ?? null } : null }; })() : null };
}

export class SR2ECharacterSheet extends SR2EBaseActorSheet {

  /** @override */
  static DEFAULT_OPTIONS = {
    classes: ["sr2e", "sheet", "actor", "character"],
    position: { width: 800, height: 700 },
    actions: SHARED_ACTIONS
  };

  /** @override */
  static PARTS = {
    header: { template: "systems/sr2e/templates/actor/parts/actor-header.hbs" },
    tabs: { template: "systems/sr2e/templates/actor/parts/actor-tabs.hbs" },
    attributes: { template: "systems/sr2e/templates/actor/parts/actor-attributes.hbs" },
    skills: { template: "systems/sr2e/templates/actor/parts/actor-skills.hbs" },
    combat: { template: "systems/sr2e/templates/actor/parts/actor-combat.hbs" },
    magic: { template: "systems/sr2e/templates/actor/parts/actor-magic.hbs" },
    matrix: { template: "systems/sr2e/templates/actor/parts/actor-matrix.hbs" },
    gear: { template: "systems/sr2e/templates/actor/parts/actor-gear.hbs" },
    vehicles: { template: "systems/sr2e/templates/actor/parts/actor-vehicles.hbs" },
    contacts: { template: "systems/sr2e/templates/actor/parts/actor-contacts.hbs" },
    bio: { template: "systems/sr2e/templates/actor/parts/actor-bio.hbs" }
  };

  /** @override */
  tabGroups = {
    primary: "attributes"
  };

  /**
   * True while an external drag is hovering over this sheet.
   * Used to suppress spurious "change" events that browsers may fire on
   * <select> elements when a dragged item passes over them — those events
   * would trigger submitOnChange and corrupt magic.type / tradition before
   * the actual drop is processed.
   */
  _isDragging = false;

  /* -----------------------------------------------------------------------
   * Drag-and-Drop — extends the base behaviour with race-drop-zone styling
   * and protection of <select> elements during external drags.
   * ----------------------------------------------------------------------- */

  /** @override */
  _onDragOver(event) {
    super._onDragOver(event);
    this._isDragging = true;
    // Disable pointer events on selects so browsers can't fire spurious
    // "change" events on them as the dragged item passes over the sheet.
    this.element?.classList.add("sr2e-dragging");
    // Highlight race drop zone when something is being dragged over the sheet
    const zone = this.element?.querySelector(".race-drop-zone");
    if (zone) zone.classList.add("drag-over");
  }

  /** Clear drag-over highlight when drag leaves the sheet */
  _onDragLeave(event) {
    const zone = this.element?.querySelector(".race-drop-zone");
    if (zone) zone.classList.remove("drag-over");
  }

  /** @override */
  async _onDrop(event) {
    this._isDragging = false;
    this.element?.classList.remove("sr2e-dragging");
    event.preventDefault();
    // Clear drag-over highlight
    const zone = this.element?.querySelector(".race-drop-zone");
    if (zone) zone.classList.remove("drag-over");

    const data = readDrop(event);
    if (!data?.type) return;
    if (data.type === "Item") return this._onDropItem(event, data);
    if (data.type === "Actor") return this._onDropActor(event, data);
  }

  /**
   * Handle dropping an Actor (vehicle/drone) onto the character sheet.
   * Adds the actor's UUID to system.linkedVehicles if it is a vehicle type
   * and is not already linked.
   */
  async _onDropActor(event, data) {
    if (!this.document.isOwner) return false;
    if (!data.uuid) return false;
    const dropped = await fromUuid(data.uuid);
    if (!dropped || dropped.type !== "vehicle") return false;
    // Don't link an actor to itself
    if (dropped.uuid === this.document.uuid) return false;
    // Already linked: nothing to add, and a second Buy would charge the same vehicle again (code review S9 r1 #2).
    if ((this.document.system.linkedVehicles ?? []).includes(dropped.uuid)) {
      ui.notifications.info(`${dropped.name} is already linked. To buy it at creation instead, unlink it and drop it again.`);
      return false;
    }
    // During creation, ask BEFORE any import whether this is a purchase (p.46; S9). A linked vehicle is not a buy.
    let buy = false;
    if (this.document.system.chargen?.inProgress) {
      const receipt = vehicleReceipt(dropped);
      const esc = foundry.utils.escapeHTML;
      const action = await foundry.applications.api.DialogV2.wait({
        window: { title: `Add ${dropped.name}` },
        rejectClose: false,
        content: receipt.cost > 0
          ? `<p>Buy <strong>${esc(dropped.name)}</strong> with this character's Resources at its list price, <strong>${receipt.cost.toLocaleString("en-US")}¥</strong> (SR2E p.46, p.264)? Or only link it (a vehicle someone else owns).</p>`
          : `<p><strong>${esc(dropped.name)}</strong> has no list price (the book prints “Restricted”, p.264), so it can't be bought at creation. You can still link it.</p>`,
        buttons: [
          ...(receipt.cost > 0 ? [{ action: "buy", label: "Buy at creation", default: true }] : []),
          { action: "link", label: "Link only", default: !(receipt.cost > 0) },
          { action: "cancel", label: "Cancel" }
        ]
      });
      if (action !== "buy" && action !== "link") return false;
      buy = action === "buy";
    }
    return addVehicle(this.document, dropped, { buy });
  }

  /**
   * Handle dropping an Item onto the actor sheet.
   * Supports compendium browser, world sidebar, and inter-actor drops.
   * Race items are handled specially: they set the actor's race and apply
   * racial stat adjustments rather than being added to the inventory.
   * @override
   */
  async _onDropItem(event, data) {
    // ONE error boundary around the whole drop: a failure anywhere (resolving
    // the item, the Buy dialog, creating, charging) is shown, never swallowed.
    const progress = { created: null };
    try {
      return await this._dropItemWorkflow(event, data, progress);
    } catch (err) {
      console.error("SR2E | item drop failed", err);
      const esc = foundry.utils.escapeHTML;
      const name = progress.created?.name;
      const why = esc(String(err?.message ?? err));
      ui.notifications.error(name
        ? `${esc(name)} was added, but the purchase didn't finish (${why}) — check its price and ${esc(this.document.name)}'s nuyen.`
        : `That item couldn't be added: ${why} — see the console (F12).`);
      return null;
    }
  }

  /** @private The drop, inside _onDropItem's error boundary. */
  async _dropItemWorkflow(event, data, progress) {
    if (!this.document.isOwner) return false;
    let itemData;
    // An eye accessory dropped on a cybereye's row is fitted into that eye
    // (docs/archive/plans/PLAN-money-queue-and-eye-accessories.md, B) — including one already owned.
    const eyeHost = eyeHostAt(this.document, event);
    if (data.uuid) {
      const item = await fromUuid(data.uuid);
      if (!item) return false;
      if (item.parent?.uuid === this.document.uuid) {
        if (eyeHost && eyeHost.id !== item.id && accessoryKindOf(item.toObject())) return fitEyeAccessory(this.document, eyeHost, item.toObject(), { source: item });
        return false;
      }
      itemData = withSource(item);
    } else if (data.data) {
      itemData = data.data;
    } else {
      return false;
    }

    unattachDroppedOption(itemData);

    // --- Race drop handling ---
    if (itemData.type === "race") return this._onDropRace(itemData);

    // --- Tradition drop handling ---
    if (itemData.type === "tradition") return this._onDropTradition(itemData);

    if (eyeHost && accessoryKindOf(itemData)) return fitEyeAccessory(this.document, eyeHost, itemData, { free: !!event?.altKey });
    // A configured eye arrives with ITS rows, which this character didn't buy: nothing in
    // them is refundable or counted in creation. shortcut: the rows come free with a copied
    // eye (the shipped compendium eyes have none since 0.116.2); the GM's call otherwise.
    if (itemData.type === "cyberware" && itemData.system?.modules?.length) {
      itemData.system.modules = itemData.system.modules.map(r => ({ ...r, id: r.id || foundry.utils.randomID(), paid: 0, listValue: 0 }));
    }

    // --- Weapon focus: bond to an existing melee weapon on drop (SR2E p.126),
    // which prices it (Reach + Force) and auto-bonds/activates it. ---
    if (itemData.type === "focus" && itemData.system?.focusType === "weapon") {
      if (!(await this._bondWeaponFocusOnDrop(itemData))) return null;
    }

    // Purchase options: for a chargeable character drop, let the buyer pick the
    // Rating and Grade before it's created/charged (any item with a rating table
    // or quality grades). Alt-drop (free) and the setting-off path skip the prompt.
    const isCharacter = this.document.type === "character";
    let autoCharge = true;
    try { autoCharge = game.settings.get("sr2e", "autoChargePurchases"); } catch (e) { /* default on */ }
    if (isCharacter && autoCharge && !event?.altKey && this.constructor._hasPurchaseOptions(itemData)) {
      const isSoft = itemData.type === "gear" && itemData.system?.category === "skillsoft";
      const srcSkill = String(itemData.system?.grantedSkill ?? "").trim();
      const srcCat = itemData.system?.grantedSkillCategory ?? "active";
      const opts = isSoft ? {
        suggestions: await this.constructor._skillsoftSuggestions(this.document),
        // A configured chip keeps its slot state; a blank one defaults to slotted.
        prefill: { skill: srcSkill, slotted: srcSkill ? !!itemData.system.slotted : true,
                   // A configured chip's slot state is the seller's choice: no auto-default.
                   slotTouched: !!srcSkill }
      } : {};
      // Installing cyberware in play is surgery (Cybertechnology p.53; core p.114):
      // not in character creation (p.59), not on a free drop, not for a spare.
      const inChargen = !!this.document.system.chargen?.inProgress;
      if (itemData.type === "cyberware" && !inChargen && this._candidateItem(itemData).system.installed) {
        opts.surgery = { preview: (pick) => this._surgeryPreview(itemData, pick),
          cym: cymOn() && game.user.isGM ? (pv) => cymSurgery(this.document, pv) : null };
      }
      let chosen = await this.constructor._promptPurchaseOptions(itemData, this.document, opts);
      while (chosen?.retry) {                           // Buy with no skill: ask again, prefilled
        if (chosen.prefill.rating != null) itemData.system.rating = chosen.prefill.rating;
        chosen = await this.constructor._promptPurchaseOptions(itemData, this.document, { ...opts, prefill: chosen.prefill });
      }
      if (chosen === null) return null;                 // cancelled the purchase
      if (isSoft) this._applySkillsoftChoice(itemData, chosen, { srcSkill, srcCat, suggestions: opts.suggestions });
      if (chosen.rating != null) itemData.system.rating = chosen.rating;
      if (chosen.grade != null) itemData.system.grade = chosen.grade;
      if (chosen.grantedSkillCategory != null) itemData.system.grantedSkillCategory = chosen.grantedSkillCategory;
      if (chosen.force != null) {
        itemData.system.force = chosen.force;
        // The Focus Bonding Table (p.137) at the chosen Force; a weapon/expendable focus keeps its authored cost.
        if (itemData.type === "focus") itemData.system.bondingCost = focusBondingCost(itemData.system) ?? itemData.system.bondingCost;
      }
      if (chosen.secondhandDiscount != null) itemData.system.secondhandDiscount = chosen.secondhandDiscount;
      if (chosen.secondhand != null) itemData.system.secondhand = chosen.secondhand;
      if (chosen.surgery) return this._surgeryPurchase(itemData, chosen.surgery);
      if (chosen.strengthMinimum != null) {
        itemData.system.strengthMinimum = chosen.strengthMinimum;
        // Bake the Str-Min price and damage into the SOURCE so the authored
        // fields on the sheet match what the bow actually is. prepareDerivedData
        // recomputes the same values, so this stays consistent either way.
        const scaled = strengthMinWeaponStats(itemData.system);
        if (scaled) Object.assign(itemData.system, scaled);
      }
    }

    // Creation through payment is ONE money-queue entry, so a sale, a reprice or another
    // purchase on this client can't land between the item appearing and its charge.
    const actor = this.document;
    const created = await moneyQueue(actor, async () => {
      const [created] = await createdDocs(actor, actor.createEmbeddedDocuments("Item", [itemData]), 1, "item drop") ?? [];
      if (!created) { ui.notifications.warn(`${foundry.utils.escapeHTML(itemData.name)} couldn't be added.`); return null; }
      progress.created = created;

      // Auto-charge purchases: characters pay the street price (base cost × Street
      // Index) for dropped items, where base cost accounts for the chosen Rating AND
      // Grade (SSC p.98 / Shadowtech p.7). The paid amount is remembered on the item
      // so the sell button and the Rating/Grade-change hook can refund/re-price it.
      // Hold ALT while dropping to add it for FREE (no charge, no `paid` flag).
      if (created && isCharacter && autoCharge) {
        // Price with the SAME context the purchase hook uses, or an authored DataSoft
        // is re-derived at the Mp fallback (charged the wrong price) and a bonded
        // weapon focus is priced off costPerForce instead of its weapon's Reach.
        let vr2 = false;
        try { vr2 = game.settings.get("sr2e", "matrixRuleset") === "vr2"; } catch (e) { /* core */ }
        const bondedReach = created.system.bondedWeaponId
          ? (this.document.items.get(created.system.bondedWeaponId)?.system.reach ?? null)
          : null;
        // Ware context (Cybertechnology p.45, p.57): the limbs BEFORE this item counts as one.
        const base = itemBaseCost(
          { type: created.type, ...created.system },
          { authoredCost: created._source.system?.cost ?? 0, vr2, bondedWeaponReach: bondedReach,
            ...wareCtx(this.document.items.filter(i => i.id !== created.id), created) });
        if (event?.altKey) {
          if (base > 0) ui.notifications.info(`${foundry.utils.escapeHTML(created.name)} added to ${foundry.utils.escapeHTML(this.document.name)} for free (Alt-drop — no charge).`);
        } else if (base > 0) {
          // During character creation, gear is bought at LIST price — the
          // Street Index markup only applies to in-play purchases.
          const inChargen = !!this.document.system.chargen?.inProgress;
          const price = Math.round(inChargen ? base : streetPrice(base, created.system.streetIndex));
          const nuyen = this.document.system.nuyen ?? 0;
          if (nuyen >= price) {
            // Write the purchase flags in ONE update so they can't partially land —
            // ammo left with `paid` but no basis would fall back to the old
            // full-refund. Ammo depletes as it's fired, so it also records the
            // acquisition basis: how many rounds and what list value it bought.
            // Sell-back then refunds proportionally to what's left, and chargen
            // counts the bundle value — not `cost × rounds` (see proportionalRefund
            // / chargenItemCost).
            const flags = { paid: price };
            if (created.type === "ammo" || drugOf(created)) {
              flags.acquiredQuantity = created.system.quantity ?? 0;
              flags.acquiredListValue = base;
            }
            // Flags first, then the money: if either write fails (throws, or resolves to
            // nothing) the item goes, so nothing is ever kept unpaid or paid-for-but-unrecorded.
            let failed = !(await updated(created.update({ "flags.sr2e": flags }), "purchase flags"));
            const fresh = this.document.system.nuyen ?? 0;   // re-read: the flag write was a round trip
            if (!failed && fresh < price) {
              if (!(await deletedDocs(actor, created.delete(), [created.id]))) ui.notifications.error(`${foundry.utils.escapeHTML(created.name)} is on ${foundry.utils.escapeHTML(actor.name)} unpaid — remove it or charge ${price}¥ by hand.`, { permanent: true });
              ui.notifications.warn(`${foundry.utils.escapeHTML(this.document.name)} can't afford ${foundry.utils.escapeHTML(created.name)} (${price}¥ > ${fresh}¥) — not added.`);
              return null;
            }
            if (!failed) failed = !(await adjustNuyen(actor, -price));
            if (failed) {
              if (await deletedDocs(actor, created.delete(), [created.id])) {
                ui.notifications.warn(`Couldn't buy ${foundry.utils.escapeHTML(created.name)} — nothing was charged and it wasn't added.`);
              } else {
                ui.notifications.error(`${foundry.utils.escapeHTML(created.name)} was added to ${foundry.utils.escapeHTML(this.document.name)} but not paid for — remove it or charge ${price}¥ by hand.`, { permanent: true });
              }
              return null;
            }
            ui.notifications.info(`${foundry.utils.escapeHTML(this.document.name)} buys ${foundry.utils.escapeHTML(created.name)} for ${price}¥${inChargen ? " (list — character creation)" : (price !== base ? ` (${base}¥ list)` : "")} — ${actor.system.nuyen ?? 0}¥ left.`);
          } else {
            if (!(await deletedDocs(actor, created.delete(), [created.id]))) ui.notifications.error(`${foundry.utils.escapeHTML(created.name)} is on ${foundry.utils.escapeHTML(actor.name)} unpaid — remove it.`, { permanent: true });
            ui.notifications.warn(`${foundry.utils.escapeHTML(this.document.name)} can't afford ${foundry.utils.escapeHTML(created.name)} (${price}¥ > ${nuyen}¥) — not added. Alt-drop to add it for free.`);
            return null;
          }
        }
      }
      return created;
    }, "item drop");
    if (!created) return null;

    // Ammo stacks on drop: fold the new box into a matching pile (same shape and
    // same money provenance) instead of leaving a duplicate line. Reuses the
    // safe, provenance-aware consolidation — an emptied/tracked box and a free
    // one still stay separate. Quiet: the purchase was already announced.
    if (created?.type === "ammo" && created.parent && game.sr2e?.consolidateAmmo) {
      const res = await game.sr2e.consolidateAmmo(this.document, { quiet: true, itemId: created.id });
      // The new box may have merged into another pile and been deleted; hand the
      // caller the surviving pile (consolidateAmmo reports its id) rather than a
      // dead document.
      if (!this.document.items.get(created.id)) {
        return this.document.items.get(res?.groups?.[0]?.survivorId) ?? null;
      }
    }
    return created;
  }

  /** @private An unembedded, prepared copy of dropped item data (its derived Essence, installed state…). */
  _candidateItem(itemData, over = {}) {
    const data = foundry.utils.mergeObject(foundry.utils.deepClone(itemData), over, { inplace: false });
    delete data._id;
    return new Item.implementation(data, { parent: this.document });
  }

  /**
   * @private What a cybersurgery would do (Cybertechnology p.53): the surgeon's TN from
   * the Essence the character ends with BEFORE the surgeon's change (so the test's own
   * result can't move its TN), the Essence after it, and the procedure's category.
   */
  _surgeryPreview(itemData, { rating, grade, successes = 2, others = 0 } = {}) {
    const sys = { ...(rating != null ? { rating } : {}), ...(grade ? { grade } : {}) };
    const pct = surgeryEssencePct(successes);
    const { discount, credit } = this._surgeryWareAdjust(itemData);
    const essenceOf = (p) => {
      const c = this._candidateItem(itemData, { system: { ...sys, surgeryEssencePct: p } });
      if (discount != null) c.system.limbDiscount = discount;   // muscle with cyberlimbs (p.57)
      return c.system.actualEssenceCost;
    };
    const plain = essenceOf(0), cost = essenceOf(pct);
    // A limb going in changes the Essence of muscle already installed (`credit`).
    // Signed Essence (Phase 6): the same as the clamped value for anyone not below 0.
    const ess = this.document.system.essence ?? {};
    const now = (Number(ess.signed ?? ess.value) || 0) + credit;
    return { pct, cost, plain, now, tn: surgeonTN(now - plain), end: now - cost, category: surgeryCategory(cost + (Number(others) || 0)) };
  }

  /**
   * @private Cybertechnology p.57 for a surgery candidate: its own muscle discount from
   * the character's full cyberlimbs, and, when the candidate is itself a limb, the
   * Essence existing installed muscle gives back (or takes) in the HYPOTHETICAL
   * post-installation inventory (an overlapping limb can lower the count).
   */
  _surgeryWareAdjust(itemData) {
    const actor = this.document, items = [...actor.items];
    const cand = { ...itemData, id: "zzcandidate00000", _source: { system: { ...itemData.system, installed: true } } };
    const before = fullCyberlimbs(physicalLimbs(sourcesOf(items)));
    const after = fullCyberlimbs(physicalLimbs(sourcesOf([...items, cand])));
    const discount = MUSCLE.has(wareCtx([], itemData).wareRule) && before > 0 ? muscleFactor(before) : null;
    let credit = 0;
    if (before !== after) {
      const awakened = actor.system.magic?.type && actor.system.magic.type !== "none";
      const at = (v, n) => n > 0 ? ceil2(v * muscleFactor(n)) : v;
      for (const i of items) {
        if (!i.system.installed || !MUSCLE.has(wareCtx([], i).wareRule)) continue;
        if (i.type === "cyberware") {
          const e = (n) => surgicalEssence(gradeEssenceCost(at(i.system.limbEssence ?? i.system.essenceCost, n), i.system.grade), i.system.surgeryEssencePct);
          credit += e(before) - e(after);
        } else if (i.type === "bioware" && awakened) {
          credit += effectiveBodyCost(at(i.system.bodyCost, before), i.system.grade, i.system.bodySystem)
            - effectiveBodyCost(at(i.system.bodyCost, after), i.system.grade, i.system.bodySystem);
        }
      }
    }
    return { discount, credit };
  }

  /**
   * @private Buy and install cyberware with its surgery (docs/archive/plans/PLAN-cybersurgery-grades.md):
   * in a per-actor queue, re-check Essence and nuyen, debit item + fee in ONE update,
   * create the item carrying its `paid` flag (refund if that fails), then the wound
   * and the card.
   */
  _surgeryPurchase(itemData, pick) {
    const actor = this.document, esc = foundry.utils.escapeHTML;
    return moneyQueue(actor, async () => {
      const pv = this._surgeryPreview(itemData, { rating: itemData.system.rating, grade: itemData.system.grade, ...pick });
      const cand = this._candidateItem(itemData, { system: { surgeryEssencePct: pv.pct } });
      const base = itemBaseCost({ type: cand.type, ...cand.system }, { authoredCost: itemData.system?.cost ?? 0,
        ...wareCtx(actor.items, itemData) });
      const price = base > 0 ? Math.round(streetPrice(base, cand.system.streetIndex)) : 0;
      const fee = pick.fee ? pv.category.fee : 0;
      // Cybermancy (Phase 6): a delta clinic the GM authorized proposes the operation instead.
      if (pick.delta && cymOn() && game.user.isGM && cymSurgery(actor, pv).cybermancy) {
        await proposeOperation(actor, { itemData, pv, pick, price, fee });
        return null;
      }
      if (pv.end < 0) {
        ui.notifications.warn(`The surgery would leave ${esc(actor.name)} below 0 Essence: it's aborted (the character survives with Essence 0 — GM; Cybertechnology p.53). Nothing was bought.`);
        return null;
      }
      const nuyen = actor.system.nuyen ?? 0;
      if (nuyen < price + fee) {
        ui.notifications.warn(`${esc(actor.name)} can't afford ${esc(itemData.name)} and its surgery (${price + fee}¥ > ${nuyen}¥) — nothing bought.`);
        return null;
      }
      if (price + fee > 0 && !(await adjustNuyen(actor, -(price + fee)))) {
        ui.notifications.warn(`Couldn't charge ${esc(actor.name)} for ${esc(itemData.name)} — nothing bought.`);
        return null;
      }
      const data = foundry.utils.deepClone(itemData);
      data.system.surgeryEssencePct = pv.pct;
      data.flags = foundry.utils.deepClone(data.flags ?? {});
      data.flags.sr2e = { ...(data.flags.sr2e ?? {}) };
      delete data.flags.sr2e.acquiredQuantity; delete data.flags.sr2e.acquiredListValue;
      if (price > 0) data.flags.sr2e.paid = price; else delete data.flags.sr2e.paid;
      const [created] = await createdDocs(actor, actor.createEmbeddedDocuments("Item", [data]), 1, "cyberware purchase") ?? [];
      if (!created) {
        if (price + fee > 0 && !(await adjustNuyen(actor, price + fee))) {
          ui.notifications.error(`${esc(itemData.name)} couldn't be added and the ${price + fee}¥ couldn't be refunded: add it to ${esc(actor.name)} by hand.`, { permanent: true });
        } else ui.notifications.error(`${esc(itemData.name)} couldn't be added; ${price + fee}¥ was refunded.`);
        return null;
      }
      const notes = [];
      if (pick.wound) {
        try { await commitDamage(actor, "physical", pv.category.boxes); }
        catch (err) { console.error("SR2E | surgery wound", err); notes.push("The surgery wound couldn't be applied: GM, mark it by hand."); }
      }
      const clinic = { alpha: 50, beta: 50, delta: 200 }[data.system.grade];
      if (clinic) notes.push(`At a ${data.system.grade} clinic, doctor's fees and hospitalization while it heals are ×${clinic} (Cybertechnology p.44).`);
      if (pv.category.key === "drastic" && (actor.system.magic?.max ?? 0) > 0) notes.push("A magician checks for Magic loss after healing (p.114).");
      try {
        await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor }), content: `<div class="sr2e-damage-result">
          <strong>${esc(actor.name)}: ${esc(created.name)} installed</strong> — ${esc(pv.category.label)} surgery (p.114).
          <br>Essence ${pv.pct ? `${pv.pct > 0 ? "+" : ""}${pv.pct}% → ${pv.cost}` : `${pv.cost}`} (surgeon's ${Number(pick.successes) || 0} success${Number(pick.successes) === 1 ? "" : "es"} vs TN ${pv.tn}, Cybertechnology p.53).
          <br>${price ? `${price}¥ for the implant` : "No charge for the implant"}${fee ? `, ${fee}¥ for the surgery` : ""}; ${pick.wound ? `a ${esc(pv.category.wound)} wound` : "no wound applied"}.
          ${notes.map(n => `<br><em>${esc(n)}</em>`).join("")}</div>` });
      } catch (err) { console.error("SR2E | surgery card", err); }
      return created;
    });
  }

  /**
   * Apply the Buy dialog's skillsoft choice to the item data (p.243): the
   * skill, slot state, linked attribute (an owned skill before the compendium;
   * changed only when the skill or type changed, or the chip was blank) and a
   * generic name made readable ("Firearms ActiveSoft").
   * @private
   */
  _applySkillsoftChoice(itemData, chosen, { srcSkill, srcCat, suggestions }) {
    const sys = itemData.system;
    const cat = chosen.grantedSkillCategory ?? sys.grantedSkillCategory ?? "active";
    const skill = cat === "data" ? "" : String(chosen.grantedSkill ?? "").trim();
    sys.grantedSkill = skill;
    sys.slotted = !!chosen.slotted;
    const changed = !srcSkill || skill.toLowerCase() !== srcSkill.toLowerCase() || cat !== srcCat;
    if (skill && changed) {
      const hit = (suggestions?.[cat] ?? []).find(e => e.name.toLowerCase() === skill.toLowerCase());
      if (hit?.attribute) sys.grantedSkillAttribute = hit.attribute;
    }
    const label = { active: "ActiveSoft", knowledge: "KnowSoft", language: "LinguaSoft", data: "DataSoft" }[cat] ?? "Skillsoft";
    if (/^(New Gear|New Item|ActiveSoft|KnowSoft|LinguaSoft|DataSoft)$/.test((itemData.name ?? "").trim())) {
      itemData.name = skill ? `${skill} ${label}` : label;
    }
  }

  /** True if a dropped item has any cost-driving field worth prompting for. */
  static _hasPurchaseOptions(itemData) {
    return purchasePromptFields({ type: itemData.type, ...itemData.system }).length > 0;
  }

  /**
   * Ask the buyer which Rating and Grade to purchase. Returns `{rating, grade}`
   * (either may be undefined if not applicable) or `null` if cancelled.
   */
  static async _promptPurchaseOptions(itemData, actor, opts = {}) {
    const sys = itemData.system ?? {};
    const fields = purchasePromptFields({ type: itemData.type, ...sys });
    if (!fields.length) return {};
    const soft = fields.includes("grantedSkill");
    const pre = opts.prefill ?? {};
    const rows = [...(sys.ratingStats ?? [])].sort((a, b) => a.rating - b.rating);
    // Built from the shared grade tables rather than restated here — this dialog
    // used to carry its own hand-written copy of the multipliers, which is how it
    // came to advertise a ×2 alphaware price the rules module didn't charge.
    const describeGrade = (key, g, discount = sys.secondhandDiscount) => {
      const label = game.i18n.localize(CONFIG.SR2E.cyberwareGrades[key]?.label
                                    ?? CONFIG.SR2E.biowareGrades[key]?.label ?? key);
      const bits = [];
      if (g.secondhand) bits.push(`−${Math.round((1 - secondhandPriceMultiplier(discount)) * 100)}% ¥, same Body Cost`);
      else if (g.costMultiplier !== 1)  bits.push(`×${g.costMultiplier} ¥`);
      if (g.essenceMultiplier != null && g.essenceMultiplier !== 1)
        bits.push(`×${g.essenceMultiplier} Essence`);
      if (g.bodyCostMultiplier != null && g.bodyCostMultiplier !== 1)
        bits.push(`×${g.bodyCostMultiplier} Body Cost`);
      return bits.length ? `${label} (${bits.join(", ")})` : label;
    };
    const gradeTable = itemData.type === "cyberware" ? CONFIG.SR2E.cyberwareGrades
                     : itemData.type === "bioware"   ? CONFIG.SR2E.biowareGrades
                     : null;
    const gradeChoices = gradeTable
      ? Object.fromEntries(Object.entries(gradeTable).map(([k, g]) => [k, describeGrade(k, g)]))
      : null;
    // Rating: a select when there's a real rating table, else a number input
    // (skillsoft chips 1–10, programs 1+). Only shown when it drives cost.
    let ratingSel = "";
    if (fields.includes("rating")) {
      if (rows.length > 1) {
        ratingSel = `<div class="form-group"><label>Rating:</label>
          <select name="rating" style="flex:1;">${rows.map(r =>
            `<option value="${r.rating}"${r.rating === (sys.rating ?? 1) ? " selected" : ""}>Rating ${r.rating} — ${r.cost}¥ list</option>`).join("")}</select></div>`;
      } else {
        const max = (itemData.type === "gear" && sys.category === "skillsoft") ? 10 : 100;
        ratingSel = `<div class="form-group"><label>Rating:</label>
          <input type="number" name="rating" value="${sys.rating ?? 1}" min="1" max="${max}" style="width:70px;"></div>`;
      }
    }
    const startCat = pre.category ?? sys.grantedSkillCategory ?? "active";
    const catSel = fields.includes("grantedSkillCategory") ? `<div class="form-group"><label>Skill Type:</label>
      <select name="grantedSkillCategory" style="flex:1;">${["active", "knowledge", "language", "data"].map(c =>
        `<option value="${c}"${c === startCat ? " selected" : ""}>${c.charAt(0).toUpperCase() + c.slice(1)}</option>`).join("")}</select></div>` : "";
    // The skill the chip grants (p.243). Names are set through the DOM in the
    // render callback, never interpolated into this HTML.
    const listId = `sr2e-soft-skills-${foundry.utils.randomID()}`;
    const skillSel = soft ? `<div class="form-group sr2e-soft-skill"><label>Skill:</label>
        <input type="text" name="grantedSkill" list="${listId}" style="flex:1;" placeholder="Firearms, English, Corporate Politics…"></div>
      <datalist id="${listId}"></datalist>
      <div class="form-group sr2e-soft-slot"><label><input type="checkbox" name="slotNow"> Slot it now</label>
        <span class="hint sr2e-soft-dupe" style="margin-left:6px;"></span></div>
      ${pre.warning ? `<p class="sr2e-soft-warn" style="color:#c84;margin:4px 0;"></p>` : ""}` : "";
    const forceSel = fields.includes("force") ? `<div class="form-group"><label>Force:</label>
      <input type="number" name="force" value="${sys.force ?? 1}" min="1" max="6" style="width:70px;"></div>` : "";
    // Bows are bought at a chosen Strength Minimum, which sets price AND damage
    // (p.96). Cap at 20: the table's "1+" has no printed ceiling.
    const strMinSel = fields.includes("strengthMinimum") ? `<div class="form-group"><label>Strength Min:</label>
      <input type="number" name="strengthMinimum" value="${sys.strengthMinimum || 1}" min="1" max="20" style="width:70px;">
      <span style="opacity:.7;margin-left:6px;">${sys.costPerStrengthMin}¥ each, damage (Str Min +${sys.strMinDamageBonus ?? 0})</span></div>` : "";
    const gradeSel = fields.includes("grade") && gradeChoices ? `<div class="form-group"><label>Grade:</label>
      <select name="grade" style="flex:1;">${Object.entries(gradeChoices).map(([k, lbl]) =>
        `<option value="${k}"${k === (sys.grade ?? "standard") ? " selected" : ""}>${lbl}</option>`).join("")}</select></div>
      ${itemData.type === "bioware" ? `<div class="form-group sr2e-secondhand"><label>Secondhand discount (%):</label>
        <input type="number" name="secondhandDiscount" value="${sys.secondhandDiscount ?? 50}" min="40" max="60" style="width:70px;">
        <span class="hint" style="margin-left:6px;">40–60% off; +1 on its damage tests (Shadowtech p.12)</span></div>` : ""}
      ${itemData.type === "cyberware" ? `<div class="form-group sr2e-secondhand-cyber"><label title="Comes in standard, alpha and beta grades, never delta (Cybertechnology p.42). Once per adventure the GM may call a 5-die Resistance Test; a failed part must be replaced (SSC p.100).">
        <input type="checkbox" name="secondhand"${sys.secondhand && sys.grade !== "delta" ? " checked" : ""}> Second-hand (−50% ¥, same Essence; SSC p.100)</label></div>` : ""}` : "";
    const surgery = fields.includes("surgery") && opts.surgery;
    const surgerySel = surgery ? `<fieldset class="sr2e-surgery" style="margin-top:6px;"><legend>Cybersurgery (Cybertechnology p.53)</legend>
      <div class="form-group"><label>Surgeon's successes:</label>
        <input type="number" name="surgerySuccesses" value="2" min="0" style="width:60px;">
        <span class="hint sr2e-surgery-tn" style="margin-left:6px;"></span></div>
      <div class="form-group"><label>Other implants, same surgery (Essence):</label>
        <input type="number" name="surgeryOthers" value="0" min="0" step="0.01" style="width:70px;"></div>
      <div class="form-group"><label><input type="checkbox" name="surgeryFee" checked> Charge the surgery fee</label>
        <label style="margin-left:10px;"><input type="checkbox" name="surgeryWound" checked> Apply the surgery wound</label></div>
      ${surgery.cym ? `<div class="form-group"><label title="Below 0 Essence only at a delta clinic, if the GM allows cybermancy at all (Cybertechnology p.79)"><input type="checkbox" name="surgeryDelta"> Delta clinic: cybermancy authorized</label></div>` : ""}
      <p class="hint sr2e-surgery-out" style="margin:2px 0;"></p>
      <p class="hint" style="margin:2px 0;">Several implants in one surgery: buy the earlier ones with the fee and wound unticked, then the last with the others' Essence. Delta grade needs a delta clinic (GM).</p></fieldset>` : "";

    let result = null, failure = null;
    await foundry.applications.api.DialogV2.wait({
      window: { title: `Buy ${itemData.name}` },
      rejectClose: false,
      content: `<div>
        <p style="margin:0 0 8px;">Choose what ${foundry.utils.escapeHTML(actor.name)} is buying. Price is charged on purchase (street price in play, list in character creation). Alt-drop instead to add it for free.</p>
        ${ratingSel}${catSel}${skillSel}${forceSel}${strMinSel}${gradeSel}${surgerySel}
      </div>`,
      render: (event, dialog) => {
        try {
          if (soft) this._wireSkillsoftFields(dialog.element, actor, opts);
          this._wireGradeFields(dialog.element, itemData, surgery ? opts.surgery : null, describeGrade);
        } catch (err) { failure = err; dialog.close(); }
      },
      buttons: [
        { action: "buy", label: "Buy", default: true, callback: (e, b) => {
          // Caught here and rethrown after the dialog closes: an exception in a
          // button callback must never read as Cancel.
          try {
            const f = b.form.elements;
            const intOr = (el, d) => { const n = parseInt(el?.value); return Number.isFinite(n) ? Math.max(1, n) : d; };
            result = {
              rating: f.rating ? intOr(f.rating, sys.rating ?? 1) : undefined,
              grade: f.grade ? f.grade.value : undefined,
              grantedSkillCategory: f.grantedSkillCategory ? f.grantedSkillCategory.value : undefined,
              force: f.force ? intOr(f.force, sys.force ?? 1) : undefined,
              strengthMinimum: f.strengthMinimum ? intOr(f.strengthMinimum, sys.strengthMinimum || 1) : undefined
            };
            // Second-hand cyberware: true OR false travels, so the caller always copies it;
            // never with delta (Cybertechnology p.42).
            if (f.secondhand) result.secondhand = !!f.secondhand.checked && (result.grade ?? sys.grade) !== "delta";
            if (f.secondhandDiscount && result.grade === "secondhand") {
              const d = parseInt(f.secondhandDiscount.value);
              result.secondhandDiscount = Math.min(60, Math.max(40, Number.isFinite(d) ? d : 50));
            }
            if (surgery) {
              // 0 successes is a real result (+15%), so this isn't intOr's clamp to 1.
              const n = Number(f.surgerySuccesses?.value);
              const o = Number(f.surgeryOthers?.value);
              result.surgery = { successes: Number.isFinite(n) && n >= 0 ? Math.floor(n) : 2,
                others: Number.isFinite(o) && o > 0 ? o : 0, fee: !!f.surgeryFee?.checked, wound: !!f.surgeryWound?.checked,
                delta: !!f.surgeryDelta?.checked };
            }
            if (soft) {
              const cat = result.grantedSkillCategory ?? startCat;
              const skill = String(f.grantedSkill?.value ?? "").trim();
              result.grantedSkill = cat === "data" ? "" : skill;
              result.slotted = !!f.slotNow?.checked;
              // An empty skill (whitespace counts) re-opens the dialog, prefilled.
              if (cat !== "data" && !skill) {
                result = { retry: true, prefill: { category: cat, skill: "", slotted: result.slotted, rating: result.rating,
                                                    slotTouched: b.form.dataset.slotTouched === "1",
                                                    warning: "Choose the skill this chip grants." } };
              }
            }
          } catch (err) { failure = err; result = null; }
        } },
        { action: "cancel", label: "Cancel" }
      ]
    });
    if (failure) throw failure;
    return result;
  }

  /**
   * Grade fields in the Buy dialog: the secondhand discount shows only for that grade
   * and re-labels it; the cybersurgery preview (TN, resulting Essence, category)
   * follows the rating, grade and successes. Text only, via the DOM.
   * @private
   */
  static _wireGradeFields(root, itemData, surgery, describeGrade) {
    const form = root.querySelector("form") ?? root;
    const grade = form.querySelector('[name="grade"]');
    const disc = form.querySelector('[name="secondhandDiscount"]');
    const discRow = form.querySelector(".sr2e-secondhand");
    const refresh = () => {
      if (discRow) discRow.style.display = grade?.value === "secondhand" ? "" : "none";
      const shRow = form.querySelector(".sr2e-secondhand-cyber");
      if (shRow) {
        shRow.style.display = grade?.value === "delta" ? "none" : "";
        if (grade?.value === "delta") shRow.querySelector("input").checked = false;
      }
      const opt = grade?.querySelector('option[value="secondhand"]');
      if (opt && disc) opt.textContent = describeGrade("secondhand", CONFIG.SR2E.biowareGrades.secondhand, disc.value);
      if (!surgery) return;
      const num = (n, d) => { const v = Number(form.querySelector(`[name="${n}"]`)?.value); return Number.isFinite(v) ? v : d; };
      const pv = surgery.preview({ rating: form.querySelector('[name="rating"]') ? num("rating", undefined) : undefined,
        grade: grade?.value, successes: Math.max(0, Math.floor(num("surgerySuccesses", 2))), others: Math.max(0, num("surgeryOthers", 0)) });
      form.querySelector(".sr2e-surgery-tn").textContent = `The GM rolls the surgeon (Biotech) against TN ${pv.tn}.`;
      form.querySelector(".sr2e-surgery-out").textContent = `${pv.category.label}: a ${pv.category.wound} wound, ${pv.category.fee.toLocaleString()}¥. `
        + `Essence ${pv.pct ? `${pv.pct > 0 ? "+" : ""}${pv.pct}% → ` : ""}${pv.cost}, leaving ${Math.round(pv.end * 100) / 100}${pv.end < 0 ? " — aborted (below 0)" : ""}.`;
      const cs = surgery.cym?.(pv);
      if (cs?.cybermancy && form.querySelector('[name="surgeryDelta"]')?.checked) {
        form.querySelector(".sr2e-surgery-tn").textContent = "Rolled on the proposal card: these successes aren't used.";
        form.querySelector(".sr2e-surgery-out").textContent = `Cybermancy: intended Essence ${cs.intended}${cs.ims ? " (with the IMS)" : ""}; `
          + `the doctor's test vs TN ${cs.tn}, failure is death (p.79–80). The operation is proposed to you, not bought yet.`;
      }
    };
    form.addEventListener("input", refresh);
    form.addEventListener("change", refresh);
    refresh();
  }

  /**
   * Skillsoft fields in the Buy dialog: the suggestion list follows the Skill
   * Type (actor-owned skills first, then the skills compendium), a DataSoft
   * hides the skill, and a chip that duplicates a running one defaults to
   * unslotted — unless the buyer already chose. All names go through the DOM.
   * @private
   */
  static _wireSkillsoftFields(root, actor, opts) {
    const pre = opts.prefill ?? {};
    const form = root.querySelector("form") ?? root;
    const cat = form.querySelector('[name="grantedSkillCategory"]');
    const skill = form.querySelector('[name="grantedSkill"]');
    const slot = form.querySelector('[name="slotNow"]');
    const note = form.querySelector(".sr2e-soft-dupe");
    const list = form.querySelector("datalist");
    const box = form.querySelector(".sr2e-soft-skill");
    const warn = form.querySelector(".sr2e-soft-warn");
    if (!skill || !slot || !list) return;
    skill.value = pre.skill ?? "";
    slot.checked = pre.slotted ?? true;
    if (pre.slotTouched) form.dataset.slotTouched = "1";
    if (warn) warn.textContent = pre.warning ?? "";
    slot.addEventListener("change", () => { form.dataset.slotTouched = "1"; });
    const running = (c, name) => actor.items.some(i => i.type === "gear" && i.system.category === "skillsoft"
      && i.system.slotted && (i.system.grantedSkillCategory || "active") === c
      && (i.system.grantedSkill ?? "").trim().toLowerCase() === name.toLowerCase());
    const refresh = () => {
      const c = cat?.value ?? "active";
      const data = c === "data";
      if (box) box.style.display = data ? "none" : "";
      list.replaceChildren(...(opts.suggestions?.[c] ?? []).map(s => {
        const o = document.createElement("option"); o.value = s.name; return o;
      }));
      const name = skill.value.trim();
      const dupe = !data && name && running(c, name);
      note.textContent = dupe ? `${actor.name} already runs a ${name} chip.` : "";
      if (form.dataset.slotTouched !== "1") slot.checked = dupe ? false : (pre.slotted ?? true);
    };
    cat?.addEventListener("change", refresh);
    skill.addEventListener("input", refresh);
    refresh();
  }

  /**
   * Suggestions for a skillsoft's skill, per chip category: the actor's own
   * skills first (they also supply the linked attribute), then the skills
   * compendium. ActiveSofts list active skills only — the chip's category has
   * no build_repair, and matching is exact.
   * @private
   */
  static async _skillsoftSuggestions(actor) {
    const { SR2EItemSheet } = await import("./item-sheet.mjs");
    const out = {};
    for (const c of ["active", "knowledge", "language"]) {
      const seen = new Set();
      const add = (name, attribute) => {
        const key = String(name ?? "").trim().toLowerCase();
        if (!key || seen.has(key)) return null;
        seen.add(key);
        return { name: String(name).trim(), attribute };
      };
      const own = actor.items.filter(i => i.type === "skill" && i.system.category === c)
        .map(i => add(i.name, i.system.linkedAttribute)).filter(Boolean);
      const cat = (await SR2EItemSheet._skillCatalog([c])).map(e => add(e.name, e.attribute)).filter(Boolean);
      out[c] = [...own, ...cat];
    }
    return out;
  }

  /**
   * A weapon focus must bond to an existing melee weapon on drop (SR2E p.126):
   * prompt for one, then stamp bond fields + the derived price onto `itemData`
   * (mutated in place) before it's created and charged. Returns false to abort
   * the drop (no melee weapon on the actor, or the user cancelled).
   * @param {object} itemData  focus item source data (mutated)
   * @private
   */
  async _bondWeaponFocusOnDrop(itemData) {
    const actor = this.document;
    const weapons = actor.items.filter(i => i.isWeaponLike && i.system.weaponType === "melee");
    if (!weapons.length) {
      ui.notifications.warn("Add a melee weapon first — a weapon focus must be bonded to one (SR2E p.126).");
      return false;
    }
    const force = itemData.system.force ?? 1;
    const opts = weapons.map(w =>
      `<option value="${w.id}">${foundry.utils.escapeHTML(w.name)} — Reach ${w.system.reach ?? 0}, ${foundry.utils.escapeHTML(w.system.damageCode ?? "")}</option>`).join("");
    let chosen = null, chosenForce = force;
    const action = await foundry.applications.api.DialogV2.wait({
      window: { title: `Bond ${itemData.name}` },
      rejectClose: false,
      content: `<div>
        <p style="margin:0 0 8px;">A weapon focus bonds to one melee weapon and adds its Force in dice to that weapon's attacks — on the physical and astral planes. Price = <strong>(Reach + 1) × 100,000¥ + Force × 90,000¥</strong>.</p>
        <div class="form-group"><label>Force:</label>
          <input type="number" name="force" value="${force}" min="1" max="6" style="width:60px;"></div>
        <div class="form-group"><label>Bond to:</label>
          <select name="weapon" autofocus style="flex:1;">${opts}</select></div>
      </div>`,
      buttons: [
        { action: "bond", label: "Bond & Activate", default: true, callback: (e, b) => {
          chosen = b.form.elements.weapon.value;
          chosenForce = Math.max(1, parseInt(b.form.elements.force.value) || force);
        } },
        { action: "cancel", label: "Cancel" }
      ]
    });
    if (action !== "bond" || !chosen) return false;
    const weapon = actor.items.get(chosen);
    itemData.system.force = chosenForce;
    itemData.system.bondedWeaponId = chosen;
    itemData.system.bonded = true;
    itemData.system.active = true;
    // Shared derivation (site 5 of 5) — the same helper the prepare pass and the
    // purchase hook use, so a bonded focus prices identically wherever it's read.
    itemData.system.cost = derivedItemCost(
      { type: "focus", focusType: "weapon", force: chosenForce,
        costPerForce: itemData.system.costPerForce ?? 0 },
      { bondedWeaponReach: weapon?.system.reach ?? 0 }) ?? itemData.system.cost;
    return true;
  }

  /**
   * Apply a dropped race item to the actor.
   * Sets system.race to the race key. Racial modifiers and maximums are read
   * from CONFIG.SR2E.racialModifiers / racialMaximums during data preparation.
   * @param {object} itemData  Plain object from item.toObject()
   * @private
   */
  async _onDropRace(itemData) {
    const actor = this.document;
    if (actor.type !== "character") {
      return ui.notifications.warn("SR2E | Races can only be applied to Player Characters.");
    }

    const raceKey = itemData.system?.raceKey ?? "human";
    const currentRace = actor.system.race;

    // Confirm if replacing an existing non-human race.
    // Use i18n with English fallbacks so the dialog is readable even if the
    // language file hasn't loaded yet.
    if (currentRace && currentRace !== "human" && (currentRace !== raceKey || (actor.system.metavariant?.name ?? "") !== metavariantFrom(itemData).name)) {
      const currentLabel = (() => {
        const key = CONFIG.SR2E.races[currentRace];
        if (!key) return currentRace.charAt(0).toUpperCase() + currentRace.slice(1);
        const loc = game.i18n.localize(key);
        return (loc && loc !== key) ? loc : currentRace.charAt(0).toUpperCase() + currentRace.slice(1);
      })();
      const confirmed = await foundry.applications.api.DialogV2.confirm({
        window: { title: "Change Metatype?" },
        content: `<p>This character is currently a <strong>${foundry.utils.escapeHTML(currentLabel)}</strong>.
          Replace with <strong>${foundry.utils.escapeHTML(itemData.name)}</strong>?
          Racial attribute modifiers and maximums will be updated.</p>`,
        rejectClose: false
      });
      if (!confirmed) return false;
    }

    // Set system.race — the CONFIG table handles all modifiers and maximums.
    const updateData = {
      "system.race": raceKey,
      // A metavariant (Companion p.39–44) carries its own modifiers and abilities; a core race item clears it.
      "system.metavariant": metavariantFrom(itemData),
      // A shapeshifter race item names its species (Companion p.36); any other race clears it.
      "system.shapeshifter.species": raceKey === "shapeshifter" ? (itemData.system?.species ?? "") : ""
    };
    if (actor.system.shapeshifter?.form !== "human") updateData["system.shapeshifter.form"] = "human";

    await actor.update(updateData);
    ui.notifications.info(`${itemData.name} applied to ${actor.name}.`);
    return true;
  }

  /**
   * Apply a dropped Tradition item to the actor.
   * Sets system.magic.type and system.magic.tradition from the item's data.
   * If the actor already has a tradition set, prompts for confirmation first.
   * @param {object} itemData  Plain object from item.toObject()
   * @private
   */
  async _onDropTradition(itemData) {
    const actor = this.document;
    if (actor.type !== "character") {
      return ui.notifications.warn("SR2E | Traditions can only be applied to Player Characters.");
    }

    const currentType = actor.system.magic?.type ?? "none";
    if (currentType !== "none") {
      const currentLabel = game.i18n.localize(CONFIG.SR2E.magicTypes[currentType] ?? currentType);
      const confirmed = await foundry.applications.api.DialogV2.confirm({
        window: { title: "Change Tradition?" },
        content: `<p>This character already has the <strong>${foundry.utils.escapeHTML(currentLabel)}</strong> tradition set.
          Replace with <strong>${foundry.utils.escapeHTML(itemData.name)}</strong>?</p>`,
        rejectClose: false
      });
      if (!confirmed) return false;
    }

    await actor.update({
      "system.magic.type":      itemData.system.magicType,
      "system.magic.tradition": itemData.system.tradition,
      "system.magic.skill":     itemData.system.skill ?? "both"
    });
    ui.notifications.info(`${itemData.name} applied to ${actor.name}.`);
    return true;
  }

  /** @override */
  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    const actor = this.document;
    const system = actor.system;
    // A metavariant (Companion p.39–44): its name beside the race, its notes in the tooltip.
    const mv = racialProfile(system, CONFIG.SR2E);
    context.metavariant = mv.variant ? { name: mv.variant, notes: metavariantNotes(system, CONFIG.SR2E).join(" ") } : null;

    // Organize items by type
    context.skills = actor.items.filter(i => i.type === "skill").sort((a, b) => a.name.localeCompare(b.name))
      .concat(actor.system.chippedSkills ?? []); // synthetic skills from slotted skillsofts
    // Reflex recorders (Shadowtech p.27): a badge on each skill that gets the die, for its base or concentration roll.
    const recs = actor._recorders?.() ?? [];   // one snapshot for every skill
    context.recorderBySkill = Object.fromEntries((recs.length ? context.skills : []).filter(sk => sk.id)
      .map(sk => [sk.id, actor._recorderDice(sk, "base", recs) ? "Reflex recorder: +1 die (Shadowtech p.27)"
        : actor._recorderDice(sk, "concentration", recs) ? `Reflex recorder: +1 die on ${sk.system.concentration?.name || "its concentration"} (Shadowtech p.27)` : ""])
      .filter(([, v]) => v));
    context.weapons = actor.items.filter(i => i.isWeaponLike);
    context.armors = actor.items.filter(i => i.type === "armor");
    context.spells = actor.items.filter(i => i.type === "spell");
    // Elemental Spell Defense reservation (SR2E p.141), shown with the pool.
    const res = aidReservation(actor);
    context.defenseAid = res ? { name: res.spirit?.name ?? "elemental", dice: res.dice, valid: res.valid } : null;
    // Elemental Spell Sustaining (SR2E p.142): who holds each spell, and for
    // how many more Combat Turns; or why it is blocked from being recast.
    context.spellElementals = Object.fromEntries(context.spells.map(sp => {
      const holder = elementalHolderOf(sp);
      const blocked = spellBlockedByElemental(sp);
      return [sp.id, {
        holderName: holder?.name ?? "", turnsLeft: holder?.system.effectiveForce ?? 0,
        blocked: blocked ?? "",
        canHandOff: sp.system.sustaining && !holder && !blocked && !sp.system.spellLocked
          && !sp.system.quickened && boundElementals(actor).some(e =>
            elementalAidsCategory(e.system.domain, sp.system.category))
      }];
    }));
    context.cyberware = actor.items.filter(i => i.type === "cyberware");
    context.cyberlimb = cyberlimbContext(actor);
    // Cybertechnology's optional social penalties (p.58): shown only when the world rule is on.
    let cyberSocial = false;
    try { cyberSocial = game.settings.get("sr2e", "cyberSocial"); } catch (e) { /* off */ }
    context.cyberSocial = cyberSocial ? actor.system.social : null;
    context.mbw = mbwContext(actor);
    context.cym = cymContext(actor);
    context.essenceShown = actor.system.cym ? (actor.system.essence.signed ?? actor.system.essence.value) : actor.system.essence.value;
    context.cyberCondition = cyberConditionContext(actor);
    // Bioware, sorted by body system so same-system implants group together
    // (Shadowtech). config.bodySystems gives the template localized labels.
    context.bioware = actor.items.filter(i => i.type === "bioware")
      .sort((a, b) => (a.system.bodySystem ?? "").localeCompare(b.system.bodySystem ?? "")
                   || a.name.localeCompare(b.name));
    context.bodySystems = CONFIG.SR2E.bodySystems;
    context.bioViews = Object.fromEntries(context.bioware.map(i => [i.id, bioView(actor, i)]));   // Shadowtech p.6
    context.bodyIndexOver = (actor.system.bodyIndex?.value ?? 0) > (actor.system.bodyIndex?.max ?? 0);
    context.bodyIndexOverstress = overstressPenalty(actor.system.bodyIndex?.value, actor.system.bodyIndex?.max);
    context.gear = actor.items.filter(i => i.type === "gear" && i.system.category !== "skillsoft");
    context.activeDrugs = activeDrugs(actor);
    context.unfinishedDoses = unfinishedDoses(actor);
    context.substances = substanceContext(actor);
    context.isGM = game.user.isGM;
    context.skillsofts = actor.items.filter(i => i.type === "gear" && i.system.category === "skillsoft");
    context.skillsoftCapacity = actor.system.skillsoft ?? { skillwiresRating: 0, activeUsed: 0, accessPorts: 0, knowAccess: false, memCapacity: 0, memUsed: 0 };
    context.programs = actor.items.filter(i => i.type === "program")
      .map(i => ({ id: i.id, name: i.name, img: i.img, system: i.system, isMedic: /^medic/i.test(i.name),
        isRestore: /^restore/i.test(i.name), isEvaluate: /^evaluate/i.test(i.name),
        // Part 5b badges: programming progress (VR2.0 only), and the options' live state.
        ...(isVR2() ? programBadges(actor, i) : {}) }));
    context.adeptPowers = actor.items.filter(i => i.type === "adept_power");
    const allContacts = actor.items.filter(i => i.type === "contact");
    context.contacts = allContacts.filter(i => i.system.contactType !== "enemy");
    context.enemies  = allContacts.filter(i => i.system.contactType === "enemy");
    context.lifestyles = actor.items.filter(i => i.type === "lifestyle");
    context.ammo = actor.items.filter(i => i.type === "ammo");
    context.foci = actor.items.filter(i => i.type === "focus");
    // Edges & Flaws (qualities), split for display; total point value for the bio tab.
    context.qualities = actor.items.filter(i => i.type === "quality")
      .sort((a, b) => a.name.localeCompare(b.name));
    context.qualityPointTotal = context.qualities.reduce((sum, q) => sum + (q.system.pointValue || 0), 0);

    // Resolve linked vehicles (Actor UUIDs → actor objects with their weapons)
    const linkedUuids = system.linkedVehicles ?? [];
    const vehicleActors = [];
    for (const uuid of linkedUuids) {
      const vActor = await fromUuid(uuid);
      if (vActor) {
        vehicleActors.push({
          uuid,
          id: vActor.id,
          name: vActor.name,
          img: vActor.img,
          system: vActor.system,
          weapons: vActor.items.filter(i => i.type === "weapon"),
          controlled: (system.controlledVehicles ?? []).includes(uuid),
          r2: (await import("../vehicle-play.mjs")).r2Context(vActor),
          kph: Math.round((vActor.system.effectiveSpeed ?? 0) * 1.2),   // m/CT × 1.2 = km/h (p.104)
          hasAutopilot: ((vActor.system.vehicleType === "drone" ? vActor.system.effective?.pilot : vActor.system.effective?.autonav) ?? 0) > 0
        });
      }
    }
    context.linkedVehicles = vehicleActors;

    // Resolve bound/summoned spirits (Actor UUIDs → spirit actors)
    const spiritActors = [];
    for (const sActor of liveBoundSpirits(this.document)) {
      spiritActors.push({ uuid: sActor.uuid, id: sActor.id, name: sActor.name, img: sActor.img, system: sActor.system });
    }
    context.boundSpirits = spiritActors;

    // Tab state
    context.tabs = this._getTabs();

    // Enriched HTML fields
    context.enrichedBiography = await foundry.applications.ux.TextEditor.implementation.enrichHTML(system.biography || "", {
      secrets: this.document.isOwner,
      rollData: actor.getRollData(),
      async: true,
      relativeTo: this.document
    });
    context.enrichedNotes = await foundry.applications.ux.TextEditor.implementation.enrichHTML(system.notes || "", {
      secrets: this.document.isOwner,
      rollData: actor.getRollData(),
      async: true,
      relativeTo: this.document
    });

    // Derived display values
    context.woundPenalty = system.woundPenalty;
    context.woundLevel = system.woundLevel;
    context.sustainPenalty = system.sustainPenalty;
    // When an installed VCR cyberware item governs the rig level, the
    // vehicles-tab field becomes a read-only display of it
    context.vcrFromCyberware = actor.items.some(
      i => i.type === "cyberware" && i.system.installed && i.system.isVcr
    );
    // Bio-Rejection rejects the rig too (Rigger 2 p.14): warned, never blocked.
    context.bioRejectionVcr = context.vcrFromCyberware && !!actor.qualityValues()["bio-rejection"];
    context.hasVertigo = !!actor.qualityValues()["simsense-vertigo"];
    context.rigger2 = isRigger2();
    // Rigger 2 remote-control decks (Part 5a.8): each opens its network panel.
    context.rcDecks = context.rigger2 ? actor.items.filter(i => i.flags?.sr2e?.rule === "rc-deck" || RC_DECK_SOURCES.has(i._stats?.compendiumSource ?? ""))
      .map(i => ({ id: i.id, name: i.name, rating: i.system.rating ?? 0, connected: i.flags?.sr2e?.rcNet?.connection?.state === "connected",
        affiliated: Object.keys(i.flags?.sr2e?.rcNet?.affiliated ?? {}).length })) : [];
    context.isMagical = system.isMagical;
    context.isDecker = system.isDecker;
    // The deck block and persona are DERIVED in place (active deck, loaded programs, VR2.0
    // icon damage): edit them at their authored values, or submitOnChange re-authors the
    // derived numbers (CLAUDE.md, derived state).
    context.authoredDeck = actor._source.system?.cyberdeck ?? {};
    // Decks owned but none active: the numbers below are the manual ones (GitHub #22).
    const decks = actor.items.filter(i => (i.type === "gear" && i.system.category === "cyberdeck") || (i.type === "cyberware" && i.system.cranialDeck));
    context.deckInactiveHint = decks.length > 0 && !decks.some(i => i.system.deck?.active);
    context.authoredPersona = actor._source.system?.matrixPersona ?? {};
    if (context.vr2 && system.isDecker) {
      // VR2.0: the security tally of the live session, and the persona budget (p.84).
      context.vr2Session = liveSession(actor);
      context.vr2LastSession = actor.flags?.sr2e?.lastSession ?? null;
      const p = system.matrixPersona ?? {};
      const bems = (p.bod ?? 0) + (p.evasion ?? 0) + (p.masking ?? 0) + (p.sensor ?? 0);
      const over = personaBudgetOver(bems, system.cyberdeck?.mpcp ?? 0);
      context.personaBudget = over ? { bems, cap: 3 * (system.cyberdeck?.mpcp ?? 0), over } : null;
      context.vr2Suppressed = Object.entries(context.vr2Session?.suppressed ?? {}).map(([key, e]) => ({ key, ...e }));
      context.vr2Improvised = context.vr2Session?.improvised ?? null;
      context.vr2LostSight = Object.keys(actor.flags?.sr2e?.vr2Maneuvers?.lostSight ?? {}).length;
      context.vr2ic = deckerContext(actor);
      // Part 6a-2a: the frames this decker is running.
      { const F = await import("../frames.mjs"); const sync = (u) => { try { return u ? fromUuidSync(u) : null; } catch (e) { return null; } };
        const decoy = F.liveDecoyFrameOf(actor)?.frame;
        // Part 6c: this decker's command sets, and the buttons to leave one (VR2.0, in the Matrix).
        { const C = await import("../command-sets.mjs"); context.vr2CsOn = !!actor.system.vr2Conn; context.vr2CommandSets = actor.system.vr2Conn
          ? C.setsOf(actor).filter(s => !["executed", "purged", "cancelled"].includes(s.state.status)).map(s => ({ name: s.open.name, host: s.host.name, status: s.state.status,
            next: s.state.status === "pending" ? CONFIG.SR2E.vr2Subsystems?.[s.state.nextSub] ?? s.state.nextSub : "", arg: `${s.host.uuid}|${s.open.id}`,
            left: s.state.status === "loaded" ? C.hoursText((s.state.purgeAt - game.time.worldTime) / 3600) : "" })) : null; }
        context.vr2Frames = F.framesOf(actor).map(f => ({ id: f.id, name: f.name, kind: f.system.kind, host: sync(f.system.hostUuid)?.name ?? "?", monitor: F.frameState(f).monitor,
          decoy: decoy === (f.system.uploadId || f.id) })); }
      // Part 7a: where the decker is on the grids, and (GM) the unlisted addresses he knows (p.114).
      if (topologyOn()) {
        const at = currentPlace(actor), topo = topoSnapshot();
        const known = actor.flags?.sr2e?.vr2Known ?? {};
        context.vr2Topo = { place: at?.name ?? null, connected: !!system.vr2Conn,
          disconnect: !!(at && disconnectTarget(at.uuid, topo)), satUplink: atSatUplink(actor),
          known: game.actors.filter(a => a.type === "host" && a.system.unlisted).map(a => ({ id: a.id, name: a.name, known: !!known[a.id] })) };
      }
    }
    context.isRigger = system.isRigger;

    // Localized labels for the magic tradition display (read-only when set via drag-drop)
    const magicType = system.magic?.type ?? "none";
    const magicTrad = system.magic?.tradition ?? "none";
    const magicSkill = system.magic?.skill ?? "none";

    // Compute a human-readable label combining type + tradition + skill
    const _ml = key => game.i18n.localize(key);
    if (magicType === "full_magician") {
      context.magicLabel = magicTrad === "shamanic" ? _ml("SR2E.Magic.Shaman") : _ml("SR2E.Magic.HermeticMagician");
    } else if (magicType === "physical_adept") {
      context.magicLabel = _ml("SR2E.Magic.PhysicalAdept");
    } else if (magicType === "shamanic_adept") {
      context.magicLabel = _ml("SR2E.Magic.ShamanicAdept");
    } else if (magicType === "magical_adept") {
      if (magicTrad === "shamanic") {
        context.magicLabel = magicSkill === "conjuring" ? _ml("SR2E.Magic.ShamanicConjurer") : _ml("SR2E.Magic.ShamanicSorcerer");
      } else {
        context.magicLabel = magicSkill === "conjuring" ? _ml("SR2E.Magic.HermeticConjurer") : _ml("SR2E.Magic.HermeticSorcerer");
      }
    } else {
      context.magicLabel = "";
    }

    // Skill access label (shown as a sub-line on the magic tab)
    context.magicSkillLabel = magicSkill !== "none"
      ? game.i18n.localize(`SR2E.Magic.Skill${magicSkill.charAt(0).toUpperCase() + magicSkill.slice(1)}`) : "";

    // Astral access: full magicians and shamanic adepts only
    context.hasAstral = magicType === "full_magician" || magicType === "shamanic_adept";

    // Sorcery access: can cast spells
    context.hasSorcery = magicType === "full_magician" || magicType === "shamanic_adept"
      || (magicType === "magical_adept" && magicSkill === "sorcery");

    // Conjuring access: can summon spirits (full magicians, or magical adepts
    // with the conjuring skill). Shamanic adepts conjure nature spirits too.
    context.hasConjuring = magicType === "full_magician" || magicType === "shamanic_adept"
      || (magicType === "magical_adept" && magicSkill === "conjuring");
    // Shamans summon nature spirits; hermetics summon elementals
    context.conjuresElementals = magicTrad === "hermetic";

    // Adept powers: physical adepts and shamanic adepts. The section also
    // renders whenever the character holds adept_power items so a dragged-on
    // power is never invisible (GitHub #2) — with a warning if the magic
    // type doesn't actually grant powers.
    context.isAdept = magicType === "physical_adept" || magicType === "shamanic_adept";
    context.hasAdeptPowers = context.isAdept || context.adeptPowers.length > 0;

    // Keep legacy labels for any other templates still using them
    context.magicTypeLabel      = context.magicLabel;
    context.magicTraditionLabel = "";

    // Attribute lists for template iteration
    context.physicalAttributes = ["body", "quickness", "strength"];
    context.mentalAttributes = ["charisma", "intelligence", "willpower"];

    // --- Character-creation priority dropdowns (SR2E p.54) ---
    // Build labelled A–E options per category so the player can see what each
    // grade grants, and flag duplicate grades (each letter is used exactly once).
    const prio = priorityTableFor(system);
    const chosen = system.chargen?.priorities ?? {};
    const nuyen = (n) => n == null ? "—" : "" + n.toLocaleString("en-US") + "¥";
    const magicLabels = {
      full_magician: "Full Magician", adept_or_meta_magician: "Aspected / Adept",
      meta_adept: "Adept", adept: "Adept", none: "Mundane"
    };
    const raceLabels = { metahuman: "Any metatype", human: "Human only", shapeshifter: "Shapeshifter" };
    const desc = {
      // A magical oni may take Race B with Resources A and Magic C, at the GM's discretion (Companion p.42).
      race:       (g) => (prio[g].race === "human" && g === "B" && racialProfile(system, CONFIG.SR2E).source === ONI_SOURCE
        ? "Human, or a magical Oni (GM, Companion p.42)" : raceLabels[prio[g].race] ?? "—"),
      magic:      (g) => magicLabels[prio[g].magic] ?? "Mundane",
      attributes: (g) => prio[g].attributes == null ? "—" : `${prio[g].attributes} points`,
      skills:     (g) => prio[g].skills == null ? "—" : `${prio[g].skills} points`,
      resources:  (g) => nuyen(prio[g].resources)
    };
    // Count how many categories picked each grade, to mark collisions.
    const counts = {};
    for (const cat of Object.keys(desc)) {
      const g = chosen[cat];
      if (g) counts[g] = (counts[g] ?? 0) + 1;
    }
    context.priorityOptions = {};
    for (const cat of Object.keys(desc)) {
      context.priorityOptions[cat] = ["A", "B", "C", "D", "E"].map((g) => ({
        grade: g,
        label: `${g} — ${desc[cat](g)}`,
        selected: chosen[cat] === g
      }));
    }
    // Grades that appear more than once (duplicates) and grades never used.
    context.priorityDuplicates = Object.keys(counts).filter((g) => counts[g] > 1).sort();
    context.priorityUnused = ["A", "B", "C", "D", "E"].filter((g) => !counts[g]);

    // Validity depends on the method (Companion p.20). Standard: each A–E once
    // (no duplicates). Sum-to-10: the grade point values (A=4…E=0) may "not exceed
    // 10" — duplicates allowed (the book's own example: 3, 3, 3, 1, 0).
    const method = system.chargen?.priorityMethod ?? "standard";
    const GRADE_PTS = { A: 4, B: 3, C: 2, D: 1, E: 0 };
    context.prioritySum = Object.keys(desc).reduce((s, cat) => s + (GRADE_PTS[chosen[cat]] ?? 0), 0);
    context.priorityMethod = method;
    context.priorityValid = method === "sumto10"
      ? context.prioritySum <= 10
      : context.priorityDuplicates.length === 0;
    // Shapeshifter creation (Companion pp.36–38): reported, not enforced, like the rest of this panel.
    // Under point-based design the priority rules don't apply: the Building Points row reports a shapeshifter instead.
    context.shapeshifterChargen = shapeshifterOf("character", system) && method !== "points" ? [
      chosen.race !== "A" ? "A shapeshifter must put Race at Priority A." : "",
      method === "sumto10" ? "The Shapeshifter Character Creation Table has no Sum-to-10 option — use Standard." : "",
      system.magic?.type === "full_magician" && chosen.magic !== "B" ? "A shapeshifter magician needs Magic at Priority B." : "",
      ["physical_adept", "shamanic_adept", "magical_adept"].includes(system.magic?.type) && chosen.magic !== "C" ? "A shapeshifter adept needs Magic at Priority C." : "",
      system.magic?.type !== "none" && ["D", "E"].includes(chosen.magic) ? "Magic at D or E is mundane for a shapeshifter." : "",
      "No free starting contacts: buy them with Resources (Companion p.38)."
    ].filter(Boolean) : [];

    // Reopening creation is GM-only (it restores list-price buying), so a player
    // looking at a finished character gets the box disabled rather than a click
    // the preUpdateActor veto silently undoes.
    context.chargenReopenLocked = !game.user.isGM && !system.chargen?.inProgress;
    context.chargenBudget = chargenBudgetOf(actor);
    // Vehicles bought at creation (S9): each receipt, removable (the refund) by the owner while creation is open.
    context.chargenVehicles = (system.chargen?.vehicles ?? []).map((v) => ({ name: v.name, costFmt: (Number(v.cost) || 0).toLocaleString("en-US") }));
    context.chargenCanEditVehicles = actor.isOwner && !!system.chargen?.inProgress;
    // The Companion's two hard limits on the Attribute Edges (p.24). Reported
    // beside the budget, not enforced — like everything else in this panel.
    context.attributeEdges = attributeEdgeViolations(
      actor.items.filter((i) => i.type === "quality").map((i) => ({
        attribute: i.system.attribute,
        attributeBonus: i.system.attributeBonus,
        maximumBonus: i.system.maximumBonus
      }))
    );
    // Point-based design (Companion p.20–21): the Building Points row and the nuyen tiers.
    context.buildingPoints = context.chargenBudget.buildingPoints ?? null;
    context.bpTiers = Object.entries(BP_NUYEN_TIERS).map(([v, bp]) => ({ value: Number(v), label: `${Number(v).toLocaleString("en-US")}¥ (${bp > 0 ? "+" : ""}${bp} BP)`, selected: Number(v) === Number(system.chargen?.nuyenTier ?? 500) }));
    // Edges and Flaws (Companion p.22–35): the same audit the standalone generator runs — balance, values, copies.
    const maxes = racialProfile(system, CONFIG.SR2E).maxes;
    context.qualityAudit = qualityAudit({ system, items: [...actor.items],
      natural: (a) => (system[a]?.base ?? 0) + (system[a]?.racial ?? 0) + humanFormMod(system, a), maximum: (a) => maxes[a] ?? 6 });
    // Thousands separators for the ¥ figures (they climb toward 1,000,000).
    for (const k of ["spent", "total", "remaining"]) {
      context.chargenBudget.resources[`${k}Fmt`] = context.chargenBudget.resources[k].toLocaleString("en-US");
    }
    // Force Points go to magicians only (SR2E p.46); an adept is one (p.124).
    const mt = system.magic?.type ?? "none";
    context.chargenShowForce = mt !== "none";   // every magician, physical adepts too (p.46, p.124)

    // Shared Team Karma Pool total (SR2E p.246) — shown on every character sheet.
    // Available / full value: drawn points come back with the next encounter (p.191).
    { const t = CONFIG.SR2E.teamPool(); context.teamKarma = `${t.available} / ${t.full}`; }

    // Shadowtalk header line (null when banter is off) — rotates daily.
    context.shadowtalk = headerBanter(this.document);

    return context;
  }

  /**
   * @override
   * Adds the race-drop-zone dragleave handling on top of the base sheet's
   * prose-mirror / hidden-tab input wiring.
   */
  _onRender(context, options) {
    // Bind dragleave on the sheet element to clear race-drop-zone highlight
    // (dragleave fires when the drag leaves the entire sheet window)
    if (this.element) {
      this.element.addEventListener("dragleave", (event) => {
        // Only clear when leaving the sheet itself (relatedTarget outside element)
        if (!this.element.contains(event.relatedTarget)) {
          this._isDragging = false;
          this.element.classList.remove("sr2e-dragging");
          const zone = this.element.querySelector(".race-drop-zone");
          if (zone) zone.classList.remove("drag-over");
        }
      }, { passive: true });

      // Character-creation priority grades must form a permutation of A–E
      // (SR2E p.54). When one dropdown changes to a grade already used by
      // another category, swap them so every grade stays assigned exactly once.
      const prioSelects = this.element.querySelectorAll(
        'select[name^="system.chargen.priorities."]'
      );
      for (const sel of prioSelects) {
        sel.addEventListener("change", (event) => {
          // Sum-to-10 (Companion p.20) allows repeated grades: no swap, the field just saves.
          if ((this.actor.system.chargen?.priorityMethod ?? "standard") === "sumto10") return;
          const changed = event.currentTarget;
          const newGrade = changed.value;
          const prev = this.actor.system.chargen?.priorities ?? {};
          const changedKey = changed.name.split(".").pop();
          const oldGrade = prev[changedKey];
          // Find the sibling category that currently holds the new grade.
          let other = null;
          for (const s of prioSelects) {
            if (s === changed) continue;
            if ((prev[s.name.split(".").pop()] ?? s.value) === newGrade) { other = s; break; }
          }
          if (!other || oldGrade == null || oldGrade === newGrade) return;
          // Give the displaced category the grade we just vacated. Update its
          // DOM value first so the form's submit-on-change reads the swapped
          // permutation rather than re-introducing the duplicate, then persist.
          const otherKey = other.name.split(".").pop();
          other.value = oldGrade;
          this.actor.update({
            [`system.chargen.priorities.${changedKey}`]: newGrade,
            [`system.chargen.priorities.${otherKey}`]: oldGrade
          });
        });
      }
    }

    super._onRender(context, options);
  }

  /**
   * Build tab configuration.
   * @returns {object}
   * @private
   */
  _getTabs() {
    const tabs = {
      attributes: { id: "attributes", label: "SR2E.Tabs.Attributes", icon: "fas fa-user", group: "primary", active: false },
      skills: { id: "skills", label: "SR2E.Tabs.Skills", icon: "fas fa-book", group: "primary", active: false },
      combat: { id: "combat", label: "SR2E.Tabs.Combat", icon: "fas fa-fist-raised", group: "primary", active: false },
      magic: { id: "magic", label: "SR2E.Tabs.Magic", icon: "fas fa-hat-wizard", group: "primary", active: false },
      matrix: { id: "matrix", label: "SR2E.Tabs.Matrix", icon: "fas fa-laptop-code", group: "primary", active: false },
      gear: { id: "gear", label: "SR2E.Tabs.Gear", icon: "fas fa-toolbox", group: "primary", active: false },
      vehicles: { id: "vehicles", label: "SR2E.Tabs.Vehicles", icon: "fas fa-car", group: "primary", active: false },
      contacts: { id: "contacts", label: "SR2E.Tabs.Contacts", icon: "fas fa-address-book", group: "primary", active: false },
      bio: { id: "bio", label: "SR2E.Tabs.Bio", icon: "fas fa-id-card", group: "primary", active: false }
    };

    const activeTab = this.tabGroups.primary || "attributes";
    if (tabs[activeTab]) tabs[activeTab].active = true;

    return tabs;
  }
}

// =========================================================================
// NPC SHEET
// =========================================================================

/**
 * NPC Sheet - simplified version of the character sheet.
 */
export class SR2ENPCSheet extends SR2EBaseActorSheet {

  /** @override */
  static DEFAULT_OPTIONS = {
    classes: ["sr2e", "sheet", "actor", "npc"],
    position: { width: 650, height: 550 },
    actions: {
      rollAttribute: onRollAttribute,
      rollSkill: onRollSkill,
      rollInitiative: onRollInitiative,
      rollWeapon: onRollWeapon,
      // Awakened NPCs (Craft, Stone and Pride in Queen Euphoria) need to cast and
      // to drop what they sustain. Both come off SHARED_ACTIONS: castSpell is not
      // exported under that name, and toggleSustain is an inline function on the
      // shared map with no standalone binding at all.
      castSpell: SHARED_ACTIONS.castSpell,
      toggleSustain: SHARED_ACTIONS.toggleSustain,
      // Dual-natured critters fight in astral space too (SR2E p.148), and
      // Awakened NPCs perceive and project (p.145–147).
      astralAttack: SHARED_ACTIONS.astralAttack,
      toggleAstral: SHARED_ACTIONS.toggleAstral,
      useDose: SHARED_ACTIONS.useDose,
      endDrug: SHARED_ACTIONS.endDrug,
      forceFinishDose: SHARED_ACTIONS.forceFinishDose,
      repostDrugCard: SHARED_ACTIONS.repostDrugCard,
      extendDose: SHARED_ACTIONS.extendDose,
      beginRecovery: SHARED_ACTIONS.beginRecovery,
      cleanseSubstance: SHARED_ACTIONS.cleanseSubstance,
      editSubstance: SHARED_ACTIONS.editSubstance,
      importSubstance: SHARED_ACTIONS.importSubstance,
      editItem: onEditItem,
      deleteItem: onDeleteItem,
      addItem: onAddItem,
      // Forms and shapeshifting (core p.227–229; docs/archive/plans/PLAN-shapeshifters.md)
      shiftForm: SHARED_ACTIONS.shiftForm,
      regenerate: SHARED_ACTIONS.regenerate,
      deathCheck: SHARED_ACTIONS.deathCheck,
      clearDeath: SHARED_ACTIONS.clearDeath,
      deathMagic: SHARED_ACTIONS.deathMagic,
      addForm: SHARED_ACTIONS.addForm,
      deleteForm: SHARED_ACTIONS.deleteForm
    }
  };

  /** @override */
  static PARTS = {
    npc: { template: "systems/sr2e/templates/actor/npc-sheet.hbs" }
  };


  /** @override */
  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    const actor = this.document;

    context.skills = actor.items.filter(i => i.type === "skill");
    // The Professionalism Rating's name and withdrawal point (core p.187); 0, 5 and 6 aren't the book's.
    const pr = PROFESSIONAL_RATINGS[actor.system.professionalRating];
    context.threatMode = npcThreat(actor.type, actor.system) > 0;   // p.187: pools shown as not used
    context.prInfo = pr ? game.i18n.localize(`SR2E.NPC.PR.${pr.key}`) + " · " + game.i18n.localize(`SR2E.NPC.Withdraw.${pr.withdraw ?? "never"}`) : "";
    // Weapons this form can't use stay listed (to edit) but marked (Companion p.36, core p.234).
    context.weapons = actor.items.filter(i => i.isWeaponLike)
      .map(w => ({ id: w.id, name: w.name, system: w.system, otherForm: !weaponUsable(actor.type, actor.system, w.system) }));
    context.gear = actor.items.filter(i => i.type === "gear");
    context.drugs = context.gear.filter(i => drugOf(i));
    context.activeDrugs = activeDrugs(actor);
    context.cyberlimb = cyberlimbContext(actor);
    context.unfinishedDoses = unfinishedDoses(actor);
    context.substances = substanceContext(actor);
    context.isGM = game.user.isGM;
    context.showDrugs = context.drugs.length > 0 || context.activeDrugs.length > 0 || context.unfinishedDoses.length > 0 || context.substances.rows.length > 0;
    context.spells = actor.items.filter(i => i.type === "spell");
    context.foci = actor.items.filter(i => i.type === "focus");
    // The armor inputs edit the stat-block base; system.armor is base + worn.
    // An active form sets the base (its inputs are locked), so worn armor compares against the form.
    const form = activeFormOf(actor.system);
    context.armorBase = form ? { ballistic: form.ballistic, impact: form.impact } : actor._source.system.armor;
    context.armorWorn = actor.system.armor.ballistic !== context.armorBase.ballistic
      || actor.system.armor.impact !== context.armorBase.impact;

    context.enrichedBiography = await foundry.applications.ux.TextEditor.implementation.enrichHTML(actor.system.biography || "", {
      secrets: this.document.isOwner,
      async: true,
      relativeTo: this.document
    });

    return context;
  }

  /** Form rows edit the authored array directly (no named inputs: an ArrayField of objects). */
  _onRender(context, options) {
    super._onRender?.(context, options);
    this.element.querySelectorAll("[data-form-field]").forEach(el => el.addEventListener("change", async (ev) => {
      ev.stopPropagation();
      const i = Number(el.dataset.formIndex), f = el.dataset.formField;
      const forms = foundry.utils.deepClone(this.document._source.system.forms ?? []);
      if (!forms[i]) return;
      if (f === "key" && forms[i].key && forms[i].key === this.document.system.activeForm) {
        el.value = forms[i].key;
        return ui.notifications.warn("Shift out of that form before renaming its key.");
      }
      if (f === "key" && (!el.value.trim() || forms.some((x, j) => j !== i && x.key === el.value.trim()))) {
        el.value = forms[i].key;
        return ui.notifications.warn("A form needs its own key — blank and duplicate keys are refused.");
      }
      forms[i][f] = el.type === "number" ? (parseInt(el.value) || 0) : el.value.trim();
      await this.document.update({ "system.forms": forms });
    }));
  }
}

// =========================================================================
// VEHICLE SHEET
// =========================================================================

/**
 * Whether a vehicle_mod takes a player-chosen Rating (so the sheet shows a Rating
 * editor): it has a rating-based Design-Point rule, or a non-zero current rating.
 * @param {object} s  vehicle_mod system data
 */
function isModRated(s = {}) {
  return (Array.isArray(s.dpTable) && s.dpTable.length > 0)
    || (Number(s.dpPerLevel) || 0) > 0
    || (Number(s.rating) || 0) > 0;
}

/**
 * Fire a weapon mounted on this vehicle from the vehicle sheet.
 *
 * Vehicle weapons are fired by a gunner (a character) using Gunnery (SR2E p.105) —
 * a vehicle has no skills of its own, so a gunner is REQUIRED. The gunner is
 * resolved from the user's context: a controlled character/NPC token first
 * (explicit choice — lets a GM pick the gunner), then the user's assigned
 * character. With none resolved the shot is refused (a vehicle can't fire itself).
 * We roll the gunner's Gunnery (defaulting to Intelligence +4 TN untrained);
 * range is measured from the vehicle's token. Opens the same attack dialog as the
 * character sheet.
 * @this {ApplicationV2}
 */
async function onFireVehicleWeapon(event, target) {
  event.preventDefault();
  const weaponId = target.closest("[data-item-id]")?.dataset.itemId;
  const vehicle = this.document;
  const weapon = vehicle.items.get(weaponId);
  if (!weapon) return;

  // Resolve the gunner: a controlled character/NPC token, else the assigned char.
  const controlled = canvas?.tokens?.controlled
    ?.map(t => t.actor)
    .find(a => a && (a.type === "character" || a.type === "npc"));
  // A network drone (Rigger 2 p.65): the operator fires its primary; any other drone fires on its own Pilot.
  const net = (await import("../rc-net.mjs")).networkGunner(vehicle);
  if (net?.refused) return ui.notifications?.warn(net.refused);
  // A drone with no controller fires on its own Pilot + TAPS (R2 p.67, p.100; code review autosofts c1 #1).
  // Only its owner or the GM fires it; nobody else may man it (code review c2 #1, c3 #1).
  const autonomous = !net && isDroneSystem(vehicle.system, CONFIG.SR2E.vehicleDesignTables)
    && !(await import("../vehicle-play.mjs")).controllerOf(vehicle);
  if (autonomous && !game.user.isGM && !vehicle.isOwner) return ui.notifications?.warn(`${vehicle.name} fires on its own: only its owner or the GM rolls it (Rigger 2 p.67).`);
  const gunner = net?.gunner ?? (autonomous ? vehicle : controlled ?? game.user?.character ?? null);
  if (!gunner) {
    ui.notifications?.warn(game.i18n.localize("SR2E.Vehicle.NoGunner"));
    return;
  }

  // Gunnery, defaulting through the Skill Web untrained (shared with
  // sheet-actions.rollVehicleWeapon so the two handlers can't diverge).
  const { skillCap, baseDice, defaultingPenalty } = gunner._gunneryAttackDice();

  // Distance is measured from the vehicle's token (the weapon mount).
  const presets = detectAttackTarget(vehicle, weapon);

  const opts = await promptWeaponAttackOptions(gunner, weapon, skillCap,
                                               baseDice, defaultingPenalty, presets);
  if (!opts) return;
  return weapon.roll({ ...opts, gunner });

}

/**
 * Vehicle Sheet.
 */
export class SR2EVehicleSheet extends SR2EBaseActorSheet {

  static DEFAULT_OPTIONS = {
    classes: ["sr2e", "sheet", "actor", "vehicle"],
    position: { width: 600, height: 600 },
    actions: {
      switchTab: SHARED_ACTIONS.switchTab,
      openWorkshop: async function () { (await import("../apps/vehicle-workshop.mjs")).openVehicleWorkshop(this.document); },
      toggleTrait: async function (event, target) {
        const t = target.dataset.trait, d = this.document.system.design;
        if (t === "transport") return this.document.update({ "system.design.transport": !d.transport });
        const set = new Set(d.traits ?? []);
        set.has(t) ? set.delete(t) : set.add(t);
        return this.document.update({ "system.design.traits": [...set] });
      },
      customize: async function () { (await import("../apps/vehicle-customize-app.mjs")).openVehicleCustomize(this.document); },
      installTest: async function (event, target) {
        const item = this.document.items.get(target.closest("[data-item-id]")?.dataset.itemId);
        if (!item) return;
        const workers = game.actors.filter(a => a.type === "character" && a.isOwner);
        if (!workers.length) return ui.notifications.warn("You need a character to do the work.");
        const options = workers.map(a => `<option value="${a.uuid}">${foundry.utils.escapeHTML(a.name)}</option>`).join("");
        const uuid = await foundry.applications.api.DialogV2.prompt({ window: { title: `Install ${item.name}` },
          content: `<p>Who does the work? (A mechanic contact: the GM rolls for them.)</p><select name="worker">${options}</select>`,
          ok: { label: "Roll", callback: (event, button) => button.form.elements.worker.value } });
        if (uuid) (await import("../vehicle-customize.mjs")).installationTest(this.document, item, fromUuidSync(uuid));
      },
      finishInstall: async function (event, target) {
        const item = this.document.items.get(target.closest("[data-item-id]")?.dataset.itemId);
        if (item) (await import("../vehicle-customize.mjs")).finishInstallation(this.document, item);
      },
      reapplyDesign: async function () { (await import("../vehicle-base.mjs")).reapplyDesign(this.document); },
      keepAsEdited: async function () {
        const ok = await foundry.applications.api.DialogV2.confirm({ window: { title: "Keep as edited?" },
          content: "<p>The vehicle becomes a production vehicle with the stats it has now. Its design is dropped (it can't be reopened in the Workshop as a design) and its design mods become factory equipment.</p>" });
        if (ok) (await import("../vehicle-base.mjs")).keepAsEdited(this.document);
      },
      fireWeapon: onFireVehicleWeapon,
      editItem: onEditItem,
      // A bought customization is removed with its terminal record first, so recovery never brings it back (plan C3.6).
      deleteItem: async function (event, target) {
        const item = this.document.items.get(target.closest("[data-item-id]")?.dataset.itemId);
        if (!item?.system?.custom?.receipt?.id) return onDeleteItem.call(this, event, target);
        const ok = await foundry.applications.api.DialogV2.confirm({ window: { title: `Remove ${item.name}?` },
          content: "<p>It was bought as a customization. Removing it is final (no refund: the GM's call).</p>" });
        if (ok) (await import("../vehicle-customize.mjs")).removeCustomization(this.document, item);
      },
      addItem: onAddItem,
      // Rigger 2 standard operations (docs/archive/plans/PLAN-vehicles-phase2.md Part 2a).
      r2Drive: async function () { const vp = await import("../vehicle-play.mjs"); return vp.rollDrivingTest(null, this.document, await vp.promptDrivingTest(null, this.document)); },
      r2Sensors: async function () { (await import("../apps/sensor-panel.mjs")).SensorPanel.open(this.document); },
      // Special operations (5c, R2 p.33–36).
      r2Pull: async function () { return (await import("../vehicle-ops.mjs")).pullDialog(this.document); },
      r2ArmTest: async function () { return (await import("../vehicle-ops.mjs")).armTestDialog(this.document); },
      r2ArmSkill: async function () { return (await import("../vehicle-ops.mjs")).armSkillDialog(this.document); },
      r2ArmMelee: async function () { return (await import("../vehicle-ops.mjs")).armMelee(this.document); },
      r2Flight: async function () { return (await import("../vehicle-ops.mjs")).flightDialog(this.document); },
      r2FuelDialog: async function () { (await import("../vehicle-fuel.mjs")).fuelDialog(this.document); },
      r2Exceed: async function () { (await import("../vehicle-play.mjs")).exceedSpeed(this.document); },
      r2StressTest: async function () { (await import("../vehicle-play.mjs")).gmStressTest(this.document); },
      r2StressAdjust: async function (event, target) {
        (await import("../vehicle-play.mjs")).adjustStress(this.document, parseInt(target.dataset.delta) || 0, { reason: "edited on the sheet" })
          .catch(err => ui.notifications.warn(err.message));
      },
      r2Overhaul: async function () { (await import("../vehicle-play.mjs")).overhaulFlow(this.document); },
      r2Repair: async function () { (await import("../vehicle-play.mjs")).repairFlow(this.document); },
      r2Engine: async function () {
        const ok = await foundry.applications.api.DialogV2.confirm({ window: { title: "Fit a factory engine?" },
          content: "<p>Every engine customization goes, and with it the permanent Stress it caused (Rigger 2 p.120).</p>" });
        if (ok) (await import("../vehicle-play.mjs")).replaceEngine(this.document);
      },
      r2LegacyEngine: async function () { (await import("../vehicle-play.mjs")).adjudicateLegacyEngines(this.document); }
    }
  };

  static PARTS = {
    tabs:     { template: "systems/sr2e/templates/actor/parts/actor-tabs.hbs" },
    overview: { template: "systems/sr2e/templates/actor/vehicle-sheet.hbs" },
    design:   { template: "systems/sr2e/templates/actor/parts/vehicle-design.hbs" }
  };

  /** @override */
  tabGroups = { primary: "overview" };

  /** @returns {object} tab config for the nav + content active states. */
  _getTabs() {
    const tabs = {
      overview: { id: "overview", label: "SR2E.Tabs.Overview", icon: "fas fa-car",               group: "primary", active: false },
      design:   { id: "design",   label: "SR2E.Tabs.Design",   icon: "fas fa-drafting-compass", group: "primary", active: false }
    };
    const active = this.tabGroups.primary || "overview";
    if (tabs[active]) tabs[active].active = true;
    return tabs;
  }

  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    context.weapons = this.document.items.filter(i => i.isWeaponLike);
    context.mods = this.document.items
      .filter(i => i.type === "vehicle_mod")
      .map(i => {
        const c = i.system.custom ?? {}, st = c.state ?? "";
        const label = { parts: "parts bought", tested: `test passed: ${c.attempt?.hours ?? "?"} ${c.attempt?.unit ?? "hours"}`, factory: "factory" }[st] ?? "";
        // A purchase's levels are fixed (a new purchase adds more); the GM may still correct them.
        const locked = ["parts", "tested"].includes(st) || (!!c.receipt?.id && !game.user.isGM);
        return { id: i.id, name: i.name, rating: i.system.rating ?? 0, rated: isModRated(i.system) && !locked,
          stateLabel: label, stateTitle: st === "factory" ? "Part of the vehicle as built: already in its stats" : "Not working yet (customization, Rigger 2 p.118)",
          canTest: this.isEditable && st === "parts" && !!c.receipt?.id, canFinish: this.isEditable && st === "tested" };
      });
    context.tabs = this._getTabs();
    context.design = this._prepareDesign();
    context.tireChoices = this.document.system.schema.fields.tires.choices;
    // GM inputs a production vehicle's customization needs (plan C2.8, ruling 8): body category, traits, plant cost.
    const d = this.document.system.design;
    context.custGM = game.user.isGM && d.version !== 2 ? {
      categories: { "": "From its skill", bike: "Bike", car: "Car", hovercraft: "Hovercraft", boat: "Boat", fixedWing: "Fixed-wing", rotor: "Rotorcraft", vector: "Vector thrust", special: "Special" },
      category: d.category, plantCost: this.document.system.plantCost,
      traits: ["drone", "transport", "tractor", "truck", "zeppelin", "electricAircraft"].map(t => ({ key: t, on: (d.traits ?? []).includes(t) || (t === "transport" && d.transport) }))
    } : null;
    // Rigger 2 vehicle combat (p.42): the Vehicle Points class; blank = derived from the design or type.
    if (isRigger2()) {
      const derived = classOf({ system: { ...this.document.system.toObject(), r2Class: "" } });
      context.r2Classes = Object.entries(VEHICLE_POINTS).map(([key, vp]) => ({ key, label: `${R2_CLASS_LABELS[key]} (${vp >= 0 ? "+" : ""}${vp})` }));
      context.r2ClassDerived = derived ? R2_CLASS_LABELS[derived] : "none (set one)";
    }
    context.baseConvert = game.user.isGM && !this.document.system.baseConverted ? this.document.getFlag("sr2e", "baseConvert") : null;
    context.r2 = (await import("../vehicle-play.mjs")).r2Context(this.document);
    // Rigger 2 fuel (6a.1, optional): any of the three fuel options shows the Fuel button.
    const { r2Option } = await import("../vehicle-mode.mjs");
    if (["r2Fuel", "r2FlightFuel", "r2FuelGrades"].some(r2Option)) {
      const F = await import("../vehicle-fuel.mjs");
      context.r2Fuel = { left: Math.round(F.fuelLeft(this.document) * 100) / 100, size: Number(this.document.system.fuelSize) || 0, out: !!F.fuelOutOf(this.document) };
    }
    return context;
  }

  /**
   * The Design tab: a summary of the Workshop design (docs/archive/plans/PLAN-vehicle-builder.md §1c), with a live re-check against
   * the vehicle's current modifications, and the button that opens the Workshop.
   * @private
   */
  _prepareDesign() {
    const sys = this.document.system, d = sys.design ?? {};
    const tables = CONFIG.SR2E.vehicleDesignTables ?? { chassis: {} };
    const haveTables = Object.keys(tables.chassis ?? {}).length > 0;
    if (d.version !== 2) return { haveTables, v1: !!d.chassisKey, none: !d.chassisKey };
    const mods = this.document.items.filter(i => i.type === "vehicle_mod")
      .map(i => ({ ...i.system, name: i.name, design: !!i.getFlag("sr2e", "designMod") }));
    const live = haveTables ? designVehicle(d.choices ?? {}, tables, { mods }) : null;
    return { haveTables, v2: true, chassis: tables.chassis?.[d.chassisKey]?.name ?? d.chassisKey,
      plant: (p => p ? `${p.label.replace(/^[^:]+: /, "")} (${p.engine.replace(/([A-Z])/g, " $1").toLowerCase()})` : d.powerPlantKey)(tables.powerPlants?.[d.powerPlantKey]),
      dp: sys.designPointValue, price: sys.cost,
      problems: live?.problems ?? [], changed: !!live && (live.dp !== sys.designPointValue) };
  }
}

// =========================================================================
// SPIRIT SHEET
// =========================================================================

/**
 * Spirit Sheet.
 */
export class SR2ESpiritSheet extends SR2EBaseActorSheet {

  static DEFAULT_OPTIONS = {
    classes: ["sr2e", "sheet", "actor", "spirit"],
    position: { width: 520, height: 560 },
    actions: {
      editItem: onEditItem,
      deleteItem: onDeleteItem,
      addItem: onAddItem,
      rollInitiative: onRollInitiative,
      spiritAttack: function(event) { event.preventDefault(); return this.document.rollSpiritAttack(); },
      // Astral combat (SR2E p.147): spirits fight in astral space with their Force.
      astralAttack: SHARED_ACTIONS.astralAttack,
      useSpiritPower: function(event, target) {
        event.preventDefault();
        const key = target.closest("form, section")?.querySelector("[name='spiritPower']")?.value
                 ?? target.dataset.power;
        if (key) return this.document.useSpiritPower(key);
      },
      // Elemental Aid Sorcery / Spell Sustaining transitions (SR2E p.141–142)
      elementalAction: function(event, target) {
        event.preventDefault();
        const kind = target.dataset.kind;
        return this.document.elementalTransition(kind, kind === "sustainTurn" ? { n: 1 } : {});
      },
      adjustServices: function(event, target) {
        event.preventDefault();
        const delta = parseInt(target.dataset.delta) || 0;
        // −1 spends, +1 refunds (a GM ruling) — both through the services queue.
        return spendService(this.document, -delta, { reason: "adjusting by hand" });
      },
      fightForMe: function(event) { event.preventDefault(); return startFight(this.document); },
      standDown: function(event) { event.preventDefault(); return standDown(this.document); },
      callElemental: function(event) { event.preventDefault(); return callElemental(this.document); },
      sendAway: function(event) { event.preventDefault(); return sendAway(this.document); },
      chargeDays: function(event) { event.preventDefault(); return chargeDays(this.document); }
    }
  };

  static PARTS = {
    spirit: { template: "systems/sr2e/templates/actor/spirit-sheet.hbs" }
  };

  /** @override */
  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    // THIS spirit's powers, not the global catalogue. `system.powers` is an
    // ArrayField(StringField) of power keys, populated at summoning from
    // CONFIG.SR2E.spiritDomainPowers[domain] — so it must be mapped to
    // {key,label} pairs. Iterating the array directly in the template would
    // make the array INDEX the action key, which is why the select previously
    // used the catalogue object instead.
    context.spiritPowers = (this.document.system.powers ?? []).map(key => ({
      key,
      label: game.i18n.localize(CONFIG.SR2E.spiritPowers[key] ?? key)
    }));
    context.spiritDomains = CONFIG.SR2E.spiritDomains;
    context.isElemental = this.document.system.spiritType === "elemental";
    // The Attack button's tooltip from the same summary the roll uses (spiritAttackSummary).
    {
      const a = spiritAttackSummary(this.document.system);
      context.attackTitle = !a ? "No manifest attack: its attacks are its Powers (SR2E p.234)"
        : `Manifest attack: ${a.dice} ${a.diceFrom === "reaction" ? "Reaction" : "Force"} dice, ${a.power}${a.level}${a.stun ? " Stun" : ""}`
          + `${a.powerFrom === "strength" ? " (Power = Strength)" : ""}, ${a.mode === "ranged" ? `ranged ${a.range} m` : `melee${a.reach ? ` +${a.reach} Reach` : ""}`}`;
    }
    // Service status (SR2E p.139–142): see module/spirit-services.mjs.
    {
      const doc = this.document;
      const status = statusOf(doc);
      const since = doc.getFlag("sr2e", "presentSince");
      context.svc = {
        status, fighting: !!doc.getFlag("sr2e", "fighting"),
        controlled: status !== "uncontrolled" && status !== "departed",
        present: Number.isFinite(since), days: presentDays(doc),
        unknownPresence: context.isElemental && status === "engaged" && !Number.isFinite(since),
        label: { departed: "Departed", uncontrolled: "Uncontrolled — answers to no one", engaged: "Performing a service",
                 bondEnded: "Owes no more services — no longer bound; it departs (p.141)", bound: "Bound" }[status]
      };
    }
    if (context.isElemental) {
      const sys = this.document.system;
      const spellName = (u) => { try { return fromUuidSync(u)?.name ?? "a spell that no longer exists"; } catch (e) { return "a spell"; } };
      context.elementalStatus =
          sys.pendingExpireSpellUuid ? `Ending ${spellName(sys.pendingExpireSpellUuid)} — press Finish.`
        : sys.service === "sustain" ? (sys.depleted
            ? `Its Force is spent — ${spellName(sys.sustainingSpellUuid)} ends. Expire it.`
            : `Sustaining ${spellName(sys.sustainingSpellUuid)}: ${sys.effectiveForce} Combat Turn(s) left. Hand it back before it runs out, or the spell ends.`)
        : sys.service === "aid" ? `Aiding sorcery — ${sys.effectiveForce} dice left.`
        : sys.depleted ? "Vanished (Force spent). Re-call it for 1 service."
        : "Idle — can aid or sustain spells of its element (1 service to start).";
    }
    // Resolve the conjurer for a back-link
    const cuid = this.document.system.conjurerUuid;
    if (cuid) {
      const conjurer = await fromUuid(cuid);
      if (conjurer) context.conjurerName = conjurer.name;
    }
    return context;
  }
}

// =========================================================================
// IC SHEET
// =========================================================================

/**
 * IC (Intrusion Countermeasures) Sheet.
 */
export class SR2EICSheet extends SR2EBaseActorSheet {

  static DEFAULT_OPTIONS = {
    classes: ["sr2e", "sheet", "actor", "ic"],
    position: { width: 400, height: "auto" },
    actions: {
      editItem: onEditItem,
      deleteItem: onDeleteItem,
      addItem: onAddItem,
      matrixAttack: onMatrixAttack,
      matrixPerception: onMatrixPerception,
      vr2Maneuver: onVR2Maneuver,
      vr2Redetect: onVR2Redetect,
      vr2ic: onVr2Ic,
      // Part 4b: construct programs (p.52). Rows keep their id for life — effects are keyed by it.
      addComponent: async function(event) {
        event.preventDefault();
        const rows = foundry.utils.deepClone(this.document._source.system.construct?.components ?? []);
        rows.push({ id: foundry.utils.randomID(), program: "killer", rating: 1, psychotropic: "", scramble: "", worm: "" });
        return this.document.update({ "system.construct.components": rows });
      },
      deleteComponent: async function(event, target) {
        event.preventDefault();
        const rows = (this.document._source.system.construct?.components ?? []).filter(c => c.id !== target.dataset.compId);
        return this.document.update({ "system.construct.components": rows });
      }
    }
  };

  static PARTS = {
    ic: { template: "systems/sr2e/templates/actor/ic-sheet.hbs" }
  };

  /** Component rows edit the authored array by id (an ArrayField of objects; ids never change). */
  _onRender(context, options) {
    super._onRender?.(context, options);
    this.element.querySelectorAll("[data-comp-field]").forEach(el => el.addEventListener("change", async (ev) => {
      ev.stopPropagation();
      const rows = foundry.utils.deepClone(this.document._source.system.construct?.components ?? []);
      const row = rows.find(c => c.id === el.dataset.compId);
      if (!row) return;
      row[el.dataset.compField] = el.type === "number" ? Math.max(1, parseInt(el.value) || 1) : el.value;
      if (el.dataset.compField === "program" && el.value === "scramble" && !row.scramble) row.scramble = "poison";   // the only construct scramble
      await this.document.update({ "system.construct.components": rows });
    }));
  }

  /** @override */
  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    // Plain {uuid, name} objects — `uuid` is a prototype getter that does not
    // render reliably in Handlebars option values, so expose it as own data.
    context.hosts = game.actors
      .filter(a => a.type === "host")
      .map(h => ({ uuid: h.uuid, name: h.name }));
    const host = this.document.system.hostUuid ? fromUuidSync(this.document.system.hostUuid) : null;
    context.linkedHost = host ? { uuid: host.uuid, name: host.name } : null;
    // Part 4a (p.51–53): eligibility, the live cascade bonus, and party membership.
    const Y = await import("../vr2ic.mjs");
    const { isProactive } = await import("../rules/vr2ic-rules.mjs");
    const ic = this.document;
    const construct = Y.isConstruct(ic);
    context.optionalIC = { proactive: construct || isProactive(ic.system.program), construct,
      cascade: !construct && ic.system.cascading && host?.type === "host" ? Y.cascadeOf(ic, host) : null,
      party: Y.partyOf(ic), partyId: ic.system.party?.id ?? "" };
    // Part 4b: the construct editor and its budget (p.52); a construct can't be a hidden trap (R8).
    if (construct) {
      const { CONSTRUCT_PROGRAMS } = await import("../rules/vr2ic-rules.mjs");
      const b = Y.constructProblems(ic);
      context.construct = { budget: b, threatCap: { blue: 0, green: 1, orange: 2, red: 3 }[ic.system.securityCode] ?? 0,
        programs: [...CONSTRUCT_PROGRAMS].map(k => ({ key: k, label: CONFIG.SR2E.icPrograms[k] ?? k })),
        rows: ic.system.construct.components.map(c => ({ ...c, available: Y.compAvailable(ic, c.id),
          tar: /^tar-/.test(c.program), label: CONFIG.SR2E.icPrograms[c.program] ?? c.program })) };
    }
    const linked = ic.system.trapFor ? fromUuidSync(ic.system.trapFor) : null;
    context.trapIsConstruct = Y.isConstruct(linked);
    return context;
  }
}

/**
 * Sheet for a Matrix host / node (SR2E p.164–168).
 */
export class SR2EHostSheet extends SR2EBaseActorSheet {

  static DEFAULT_OPTIONS = {
    classes: ["sr2e", "sheet", "actor", "host"],
    position: { width: 400, height: "auto" },
    actions: {
      resetHostTally: onResetHostTally,
      hostSheafAdd: onHostSheafAdd,
      hostSheafRemove: onHostSheafRemove,
      vr2ic: onVr2Ic,
      grid: onGridEdit
    }
  };

  static PARTS = {
    host: { template: "systems/sr2e/templates/actor/host-sheet.hbs" }
  };

  /** @override */
  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    context.successesNeeded = this.document.system.successesNeeded;
    if (context.vr2) {
      // Live tallies of deckers whose session names this host (edited on the decker).
      const uuid = this.document.uuid;
      context.subsystems = Object.entries(CONFIG.SR2E.vr2Subsystems).map(([key, label]) =>
        ({ key, label, value: this.document.system.subsystems?.[key] ?? 0 }));
      context.sheaf = (this.document.system.sheaf ?? []).map(r => ({ ...r, label: CONFIG.SR2E.vr2SheafEvents[r.event] || "Other" }));
      // Part 7a: an RTG's tally lives on its LTG sessions too (the scope's owner).
      context.tallies = game.actors.filter(a => liveSession(a)?.hostUuid === uuid || liveSession(a)?.owner === uuid)
        .map(a => ({ name: a.name, tally: liveSession(a).tally ?? 0 }));
      if (topologyOn()) context.grid = gridSheetContext(this.document);
      // Part 6c: the command sets left on this host (the GM's view).
      context.commandSets = (await import("../command-sets.mjs")).hostSetsContext(this.document);
      const run = hostShutdown(this.document);
      context.shutdown = run ? { left: run.left, turns: run.turns, warning: run.warning, offline: run.offline, manual: !!run.clock?.manual } : null;
    }
    return context;
  }
}

/** Part 7a: a place's links and entry points, Create LTG, the variable-ratings roll (module/grids.mjs). */
async function onGridEdit(event, target) {
  event.preventDefault();
  const pick = target.dataset.op?.startsWith("add") ? target.previousElementSibling?.value : target.dataset.arg;
  return gridEdit(this.document, target.dataset.op, pick);
}

/**
 * VR2.0 part 6a-2a: a running frame (docs/archive/plans/PLAN-vr2-part6-frames.md, "6a-2a in detail"). Read-only: everything on it
 * was written once from the upload; its monitor and whether it has ended are derived (module/frames.mjs).
 */
export class SR2EFrameSheet extends SR2EBaseActorSheet {
  static DEFAULT_OPTIONS = {
    classes: ["sr2e", "sheet", "actor", "frame"],
    position: { width: 420, height: "auto" },
    // Part 6a-2c: a smart frame acts, fires triggers and releases suppressions from here.
    actions: { vr2ic: onVr2Ic }
  };

  static PARTS = {
    frame: { template: "systems/sr2e/templates/actor/frame-sheet.hbs" }
  };

  /** @override */
  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    const { frameState, triggersOf, orderOf } = await import("../frames.mjs");
    const Y = await import("../vr2ic.mjs");
    const { programUnusable } = await import("../data/actor-data.mjs");
    const s = this.document.system, st = frameState(this.document);
    const sync = (u) => { try { return u ? fromUuidSync(u) : null; } catch (e) { return null; } };
    context.frame = { state: st, boxes: Array.from({ length: 10 }, (_, i) => i < st.monitor), initDice: s.kind === "sk" ? skInitDice(s.skInit) : 1 + (s.initPoints ?? 0),
      owner: sync(s.ownerUuid)?.name ?? "(gone)", host: sync(s.hostUuid)?.name ?? "(gone)",
      programs: this.document.items.filter(i => i.type === "program").map(i => ({ name: i.name, rating: i.system.rating, effective: i.system.effectiveRating,
        crashed: programUnusable(this.document, i) })),
      // Part 6a-2b: the attributes after crippler losses, core DINAB left, and event triggers (the GM fires them).
      attrs: s.matrixPersona ?? {}, dinabLeft: s.dinabLeft ?? 0, isGM: game.user.isGM,
      // Part 6a-2c: a smart frame acts from here, with its own tally, latest order and Slow suppressions.
      smart: s.kind !== "dumb", canAct: s.kind !== "dumb" && this.document.isOwner && !st.ended && !!s.hostUuid,
      // Part 6b: an SK's pool, place and repair.
      sk: s.kind === "sk" ? (() => {
        const recs = Y.recordsOf(this.document);
        const a = recs.filter(e => e.type === "skAlloc").sort((x, y) => (x.rev ?? 0) - (y.rev ?? 0)).at(-1);
        const used = (a?.items ?? []).reduce((n, i) => n + i.rating * (/^(black hammer|killjoy)/i.test(i.name) ? 2 : 1), 0) + (a?.init ?? 0);
        return { pool: s.pool, used, free: s.pool - used, items: a?.items ?? [], init: a?.init ?? 0, isGM: game.user.isGM && !st.ended,
          native: sync(s.nativeHostUuid)?.name ?? "(gone)", here: s.hostUuid ? (sync(s.hostUuid)?.name ?? "?") : "",
          onNative: !!s.hostUuid && s.hostUuid === s.nativeHostUuid, damaged: st.monitor > 0 || Object.values(s.matrixPersona ?? {}).some((v, i) => v < [s.bod, s.evasion, s.masking, s.sensor][i]) };
      })() : null,
      tally: this.document.flags?.sr2e?.vr2Session?.tally ?? 0, order: orderOf(this.document)?.text ?? "",
      suppressions: Y.allIC().flatMap(ic => Y.slowSuppressions(ic).filter(e => e.deckerUuid === this.document.uuid).map(e => ({ name: ic.name, arg: `${e.card}|${ic.uuid}` }))),
      triggers: triggersOf(this.document).map(t => ({ key: t.key, note: t.note, watch: { host: "host events", users: "users", both: "host events and users" }[t.watch] ?? t.watch })) };
    return context;
  }
}

