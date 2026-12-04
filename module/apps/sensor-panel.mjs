/**
 * The Sensors panel (docs/archive/plans/PLAN-vehicles-phase2.md Part 4a): one window per vehicle, from its sheet (Rigger 2 only).
 * Shows each transmitter's Flux and range with its conditions, the ECM/ECCM/ED/ECD toggles, the GM's Flux boosts,
 * the sensor components and footage guidance, the vehicle's locks and the EW that bears on it. Every change is a GM op
 * (module/vehicle-sensors.mjs).
 */
import { gmCall, riggedInto } from "../vehicle-play.mjs";
import { isDroneSystem, dronePerceptionDice } from "../rules/drone-rules.mjs";
import { networkControllerOf } from "../rc-net.mjs";
import { transmitters, txFlux, componentsOf, lockOn, ewTermOf, edRuleOn, promptSensorTest, toggleEw, boostContext,
  hasSensors, BUILTIN, portsOf, footprintOf, barrageOf, barrageEcm, barrageResumable, baseSignature } from "../vehicle-sensors.mjs";
import { r2Option } from "../vehicle-mode.mjs";
import { boostProblems } from "../rules/vehicle-sensor-rules.mjs";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;
const esc = (t) => foundry.utils.escapeHTML(String(t ?? ""));
const warn = (err) => ui.notifications.warn(`SR2E | ${err?.message ?? err}`);
const KIND_LABEL = { sensor: "Sensors", ecm: "ECM", eccm: "ECCM", ed: "ED", ecd: "ECD", rcDeck: "Remote-control deck", radio: "Radio" };
const COMPONENT_LABEL = { rangefinder: "rangefinders", ultrasound: "ultrasound", laserProximity: "laser proximity detectors",
  proximity: "proximity detectors", video: "video cameras (2D)", radar: "basic radar", signatureRecognition: "signature-recognition software",
  lowLight: "low-light", telescopic: "telescopic magnification", thermographic: "thermographic imaging", flareCompensation: "flare compensation" };
const CONDITIONS = [["highElevation", "High elevation +4"], ["electricalStorm", "Electrical storm −2"], ["encryption", "Encryption −0.5"],
  ["humidAir", "Humid air −0.5"], ["urban", "Urban −1"]];
const fmtRange = (m) => (m == null ? "no usable range" : m >= 1000 ? `${m / 1000} km` : `${m} m`);

export class SensorPanel extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    classes: ["sr2e", "sr2e-sensors"], tag: "div",
    window: { title: "Sensors", icon: "fas fa-satellite-dish", resizable: true },
    position: { width: 620, height: 640 },
    actions: { test: SensorPanel.#test, perception: SensorPanel.#perception, toggle: SensorPanel.#toggle, condition: SensorPanel.#condition, boosts: SensorPanel.#boosts,
      clear: SensorPanel.#clear, upgrade: SensorPanel.#upgrade, port: SensorPanel.#port, indirect: SensorPanel.#indirect,
      footprint: SensorPanel.#footprint, footprintClear: SensorPanel.#footprintClear, barrage: SensorPanel.#barrage, barrageEnd: SensorPanel.#barrageEnd }
  };
  static PARTS = { body: { template: "systems/sr2e/templates/apps/sensor-panel.hbs", scrollable: [".sensor-body"] } };

  static #open = new Map();
  static open(vehicle) {
    const app = SensorPanel.#open.get(vehicle.uuid) ?? new SensorPanel(vehicle);
    SensorPanel.#open.set(vehicle.uuid, app);
    return app.render({ force: true });
  }

  constructor(vehicle, options = {}) {
    super({ ...options, id: `sr2e-sensors-${vehicle.id}-${foundry.utils.randomID(4)}` });
    this.vehicle = vehicle;
    const rerender = () => this.render();
    this._hooks = [["updateActor", Hooks.on("updateActor", rerender)], ["updateItem", Hooks.on("updateItem", rerender)],
      ["updateCombat", Hooks.on("updateCombat", rerender)], ["updateToken", Hooks.on("updateToken", rerender)]];
  }

  get title() { return `Sensors — ${this.vehicle.name}`; }

  async close(options) {
    for (const [h, id] of this._hooks) Hooks.off(h, id);
    SensorPanel.#open.delete(this.vehicle.uuid);
    return super.close(options);
  }

  async _prepareContext() {
    const v = this.vehicle, gm = game.user.isGM, owner = v.isOwner;
    const alloc = v.getFlag("sr2e", "fluxBoosts") ?? {};
    const boostIssues = boostProblems(alloc, boostContext(v));
    const conds = v.getFlag("sr2e", "txConditions") ?? {};
    const rows = transmitters(v).map(t => {
      const f = txFlux(v, t);
      const toggled = ["ecm", "eccm", "ed", "ecd"].includes(t.kind);
      return { id: t.id, name: t.item?.name ?? "Sensors (stock)", kind: KIND_LABEL[t.kind] ?? t.kind, rating: t.rating, working: t.working,
        on: t.on, toggled, edOff: ["ed", "ecd"].includes(t.kind) && !edRuleOn(), ported: t.ported,
        base: f?.base, flux: f?.flux, range: fmtRange(f?.range), used: (f?.used ?? []).join(", "),
        conditions: CONDITIONS.map(([k, label]) => ({ k, label, checked: !!conds[t.id]?.[k] })),
        boost: { engine: alloc[t.id]?.engine ?? 0, amps: Object.values(alloc[t.id]?.amplifiers ?? {}).reduce((a, b) => a + (Number(b) || 0), 0) } };
    });
    const comp = componentsOf(v);
    const locks = Object.values(v.getFlag("sr2e", "locks") ?? {}).map(l => {
      const target = fromUuidSync(l.targetUuid);
      return { name: target?.name ?? "?", successes: l.successes, valid: !!(target && lockOn(v, target)), deviceId: l.deviceId, targetUuid: l.targetUuid };
    });
    const affecting = [];
    for (const l of locks) {
      const target = fromUuidSync(l.targetUuid);
      if (target) { const ew = ewTermOf(v, target); if (ew.total) affecting.push({ name: target.name, ecm: ew.ecm, ed: gm ? ew.ed : null }); }
    }
    const storage = v.items.filter(i => /memory|computer|recorder|remote.control/i.test(i.name)).map(i => i.name);
    const fp = footprintOf(v), bOn = barrageOf(v), bEcm = r2Option("r2BarrageJamming") ? barrageEcm(v) : null;
    const bRec = r2Option("r2BarrageJamming") ? v.getFlag("sr2e", "barrage") : null;
    // An unfinished barrage that can't resume (its ECM is off or changed) offers only Stop (code review 6b r6).
    const stuck = bRec?.state === "applying" && !barrageResumable(v);
    const barrage = bOn ? { on: true, flux: bOn.flux, signature: baseSignature(v) } : stuck ? { stuck: true } : bEcm ? { on: false } : null;
    return { barrage, footprint: fp ? { ...fp, flux: Math.round(fp.flux * 10) / 10, liveSum: Math.round(fp.liveSum * 10) / 10, reduced: fp.ops.length > 0 } : null,
      gm, owner, rows, hasSensors: hasSensors(v), perception: !!SensorPanel.#perceiver(v), components: comp ? comp.components.map(k => COMPONENT_LABEL[k] ?? k) : [],
      magnification: comp?.magnification ?? 0, rating: v.system.effective?.sensor ?? v.system.sensor ?? 0,
      footage: { possible: (v.system.effective?.sensor ?? 0) >= 1, storage, enlarge: (v.system.effective?.sensor ?? 0) * 20 },
      locks, affecting, boostIssues, edRule: edRuleOn(), builtin: rows.some(r => r.id === BUILTIN),
      ports: portsOf(v).map(p => ({ ...p, options: rows.filter(r => r.working).map(r => ({ id: r.id, name: r.name, selected: r.id === p.device })) })) };
  }

  static #test() { return promptSensorTest(this.vehicle); }

  /**
   * Who makes a Perception Test through this vehicle (R2 p.67, p.100; docs/archive/plans/PLAN-autosofts.md step 6): the user's
   * character rigged into it, else the drone itself (its owner, its network operator's owner, or the GM). Null = none.
   */
  static #perceiver(v) {
    // A selected rigger first, then the assigned character (code review c1 #3).
    const cands = [...(canvas?.tokens?.controlled ?? []).map(t => t.actor).filter(a => a?.type === "character" || a?.type === "npc"), game.user.character];
    const me = cands.find(a => a && riggedInto(a, v));
    if (me) return { rigger: me };
    if (!isDroneSystem(v.system, CONFIG.SR2E.vehicleDesignTables)) return null;
    return game.user.isGM || v.isOwner || !!networkControllerOf(v)?.isOwner ? { rigger: null } : null;
  }

  /** A Perception Test through the vehicle: Pilot (or the rigger's Intelligence) + IPA ClearSight unless combat-related. */
  static async #perception() {
    const v = this.vehicle, who = SensorPanel.#perceiver(v);
    if (!who) return warn("only a drone, or a rigger jacked into this vehicle, makes a Perception Test here");
    const r = who.rigger, inCombat = !!game.combat?.started && game.combat.combatants.some(c => c.actorId === v.id || (r && c.actorId === r.id));
    const res = await foundry.applications.api.DialogV2.prompt({ window: { title: `Perception Test — ${v.name}` },
      content: `<p>${r ? `${esc(r.name)} perceives through the vehicle's sensors: Intelligence` : "The drone on its own: Pilot (Rigger 2 p.67)"};
        IPA ClearSight adds its Rating${r ? ", up to the rigger's Intelligence" : ""}, never on a combat-related test (p.100).</p>
        <div class="form-group"><label>Target number:</label><input type="number" name="tn" value="4" min="2" style="width:60px"></div>
        <div class="form-group"><label><input type="checkbox" name="combat" ${inCombat ? "checked" : ""}> Combat-related</label></div>`,
      ok: { label: "Roll", callback: (_e, b) => new foundry.applications.ux.FormDataExtended(b.form).object }, rejectClose: false }).catch(() => null);
    if (!res) return;
    // The rigger's own Perception dice while rigging (R2 p.17 improved datajack; CSH p.104 Enhanced Perception).
    const extra = r ? (r.improvedDatajackDice?.() ?? 0) + (Number(r.system?.enhancedPerception) || 0) : 0;
    const d = dronePerceptionDice({ sys: v.system, rigger: r ? { intelligence: r.system?.intelligence?.value } : null, combat: !!res.combat, extra });
    // The vehicle's damage modifier (R2 p.28 "sensing vehicle damaged"): rollSuccessTest adds only the roller's wounds.
    const dmg = Number(v.system.damageTnMod) || 0;
    const tn = Math.max(2, (Number(res.tn) || 4) + dmg);
    const dp = r ? { n: 0, label: "" } : await (await import("../learning-pool.mjs")).askDronePools(v, { scopedOk: game.user.isGM }) ?? { n: 0, label: "" };
    return (r ?? v).rollSuccessTest(d.dice + dp.n, tn, {
      label: `Perception Test through ${esc(v.name)}: ${d.note}${extra ? ` + ${extra} rigging Perception dice` : ""}${dmg ? `; +${dmg} TN vehicle damage` : ""}${dp.label}`,
      sourceLabel: "Perception", tnContext: { kind: "perception", key: "perception", skillCategory: "attribute" }, ...(dp.flags ? { flags: dp.flags } : {}) });
  }
  /** Reducing Footprint (R2 p.87; 6b.1): the rigger's Electronic Warfare Test (+ Task Pool) vs Footprint + 4 (+2 per attempt). */
  static async #footprint() {
    const v = this.vehicle, fp = footprintOf(v);
    const { controllerOf } = await import("../vehicle-play.mjs"), EWX = await import("../ew.mjs"), A = await import("../rules/vehicle-advanced-rules.mjs");
    const op = controllerOf(v);
    if (!fp) return;
    if (!op) return warn(`${v.name} has no rigger at the controls`);
    const tn = A.footprintReduceTn(fp.rating, fp.attempts);
    const id = await EWX.rollEwCard(op, { kind: "footprint", dice: EWX.ewMaxDice(op), tn, label: `Reduce ${v.name}'s Footprint (Electronic Warfare vs ${tn}, Rigger 2 p.87)`,
      extra: { vehicle: v.uuid, attempt: fp.attempts, liveSum: fp.liveSum, sig: fp.sig } });
    if (id) return gmCall("footprintReduce", { vehicleUuid: v.uuid, messageId: id }).catch(warn);
  }
  /** Barrage jamming (R2 p.90; 6b.7): how much of the ECM's Flux, and which opponents' networks (in range). */
  static async #barrage() {
    const v = this.vehicle, ecm = barrageEcm(v);
    if (!ecm) return warn("switch an ECM suite on first (Rigger 2 p.32)");
    const RC = await import("../rc-net.mjs");
    const decks = new Map();
    for (const a of [...game.actors, ...(canvas?.scene?.tokens ?? []).map(t => t.actor).filter(Boolean)])
      for (const d of a.items) if (RC.isRcDeck(d) && !RC.isCcss(d) && a !== v && RC.netOf(d)?.connection?.state === "connected") decks.set(d.uuid, d);
    const max = Math.floor(ecm.flux), esc = foundry.utils.escapeHTML;
    const pick = await foundry.applications.api.DialogV2.prompt({ window: { title: `Barrage jamming — ${v.name}` },
      content: `<p>No Interception Test (Rigger 2 p.90): every 3 Flux puts 1 box on every channel of each network you choose; every 2 Flux
        lowers ${esc(v.name)}'s Signature by 1 (not below 2) while you keep jamming. Range: the standard range ÷ 20.</p>
        <div class="form-group"><label>Flux used (max ${max})</label><input type="number" name="flux" value="${max}" min="1" max="${max}" style="width:60px"></div>
        ${[...decks.values()].map(d => `<label style="display:block"><input type="checkbox" name="d" value="${d.uuid}"> ${esc(RC.deckActor(d)?.name ?? "")}: ${esc(d.name)}</label>`).join("") || "<p>No other network is transmitting.</p>"}`,
      ok: { label: "Jam", callback: (_e, b) => ({ flux: Number(b.form.elements.flux.value) || 0,
        targetDeckUuids: [...b.form.querySelectorAll('input[name="d"]:checked')].map(i => i.value) }) }, rejectClose: false }).catch(() => null);
    if (!pick) return;
    // An unfinished barrage on the vehicle is resumed by the GM whatever this request says (code review 6b r3 #7).
    return gmCall("barrageStart", { vehicleUuid: v.uuid, ...pick, eventId: foundry.utils.randomID(16) })
      .then(r => r?.resumed && ui.notifications.info("An unfinished barrage was completed instead.")).catch(warn);
  }
  static #barrageEnd() { return gmCall("barrageEnd", { vehicleUuid: this.vehicle.uuid }).catch(warn); }
  static #footprintClear() { return gmCall("footprintClear", { vehicleUuid: this.vehicle.uuid }).catch(warn); }
  static async #indirect() { return (await import("../vehicle-indirect.mjs")).promptIndirectFire(this.vehicle); }
  static #toggle(_e, el) { return toggleEw(this.vehicle, el.dataset.device, el.dataset.on === "1"); }
  static #condition(_e, el) {
    const id = el.dataset.device, row = this.element.querySelectorAll(`[data-cond-for="${id}"]`);
    const conditions = Object.fromEntries([...row].map(i => [i.dataset.cond, i.checked]));
    const gmRange = this.element.querySelector(`[data-gmrange-for="${id}"]`)?.value;
    if (gmRange) conditions.halfRange = Number(gmRange);
    return gmCall("txConditions", { vehicleUuid: this.vehicle.uuid, deviceId: id, conditions }).catch(warn);
  }
  static async #boosts() {
    const v = this.vehicle, ctx = boostContext(v), amps = Object.keys(ctx.amplifiers);
    const cur = v.getFlag("sr2e", "fluxBoosts") ?? {};
    const rows = transmitters(v).filter(t => t.working).map(t => `<tr><td>${foundry.utils.escapeHTML(t.item?.name ?? "Sensors (stock)")}</td>
      <td><input type="number" min="0" name="${t.id}.engine" value="${cur[t.id]?.engine ?? 0}" style="width:50px" ${t.ported ? "" : "disabled title='needs an Electronics Port'"}></td>
      ${amps.map(a => `<td><input type="number" min="0" name="${t.id}.amp.${a}" value="${cur[t.id]?.amplifiers?.[a] ?? 0}" style="width:50px"></td>`).join("")}</tr>`).join("");
    const res = await foundry.applications.api.DialogV2.prompt({ window: { title: `Flux boosts — ${v.name}` },
      content: `<p>Engine: ≤ ⌊Body ÷ 2⌋ = ${Math.floor(ctx.body / 2)} per device, ≤ Body ${ctx.body} in total, only through an Electronics
        Port. Amplifiers: each ≤ its rating (Rigger 2 p.30).</p><table><tr><th>Device</th><th>Engine</th>${amps.map(a => `<th>${foundry.utils.escapeHTML(v.items.get(a)?.name)} (${ctx.amplifiers[a]})</th>`).join("")}</tr>${rows}</table>`,
      ok: { label: "Save", callback: (_e, b) => new foundry.applications.ux.FormDataExtended(b.form).object } }).catch(() => null);
    if (!res) return;
    const alloc = {};
    for (const [k, val] of Object.entries(res)) {
      const n = Number(val) || 0;
      if (!n) continue;
      const [id, kind, amp] = k.split(".");
      alloc[id] ??= {};
      if (kind === "engine") alloc[id].engine = n;
      else (alloc[id].amplifiers ??= {})[amp] = n;
    }
    return gmCall("fluxBoost", { vehicleUuid: v.uuid, alloc }).catch(warn);
  }
  static #port(_e, el) {
    const sel = this.element.querySelector(`select[data-port="${el.dataset.port}"]`);
    return gmCall("portBind", { vehicleUuid: this.vehicle.uuid, portId: el.dataset.port, deviceId: sel?.value ?? "" }).catch(warn);
  }
  static #clear(_e, el) { return gmCall("ewClear", { vehicleUuid: this.vehicle.uuid, deviceId: el.dataset.device, recipientUuid: el.dataset.target }).catch(warn); }
  static async #upgrade() { return this.vehicle.sheet?.render?.(true) && ui.notifications.info("SR2E | Buy a \"Sensor Upgrade\" from the vehicle's Customize window (Rigger 2 p.27)."); }
}
