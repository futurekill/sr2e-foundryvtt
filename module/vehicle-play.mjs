/**
 * Vehicles in play, core rulebook (docs/archive/plans/PLAN-vehicles-phase2.md Part 1): who controls a vehicle, the ONE vehicle
 * damage commit (the active GM's per-vehicle queue) with its crash triggers, and Control Pool spends.
 */
import * as LP from "./learning-pool.mjs";
import { itemOperable } from "./rules/vehicle-subsystem-rules.mjs";
import * as RC from "./rc-net.mjs";
import * as EWM from "./ew.mjs";
import { guidanceDrivingMod } from "./vehicle-missiles.mjs";
import { enqueueAttack } from "./engagement.mjs";
import { defenseQueue } from "./spell-defense.mjs";
import { once } from "./claims.mjs";
import { claimId } from "./rules/claim-rules.mjs";
import { crashTrigger, woundLevelOf, impactDamage, reservedControl, levelBelow } from "./rules/vehicle-play-rules.mjs";
import { resolveBarrier } from "./rules/sr2e-rules.mjs";
import { r2Speed, engineFailureStress, permanentStress, repairQuote, repairHours, drivingTN, stressDice, ruleOfOne, drivingStressOutcome, overhaul } from "./rules/vehicle-r2-rules.mjs";
import { takeoffLanding, ltProfileOf, hasLegs, legsRunning } from "./rules/vehicle-ops-rules.mjs";
import { isRigger2, vehicleQuality, r2Option } from "./vehicle-mode.mjs";
import { poolsLocked, actionOf, chaseDriverUuid, findEntry } from "./chase-state.mjs";
import { brRound, installTime } from "./rules/vehicle-custom.mjs";
import { stressPatch, mechanicLabour } from "./rules/vehicle-overhead-rules.mjs";
import { SR2ESuccessRoll } from "./dice/sr2e-roll.mjs";
import { isCardResolved } from "./astral-combat.mjs";

const esc = (s) => foundry.utils.escapeHTML(String(s ?? ""));
const isActiveGM = () => !!game.users.activeGM?.isSelf;

/* ── GM calls over the system socket (request → the active GM → reply) ─────────────────────────────────────── */

const pending = new Map();
const GM_OPS = {};
/** Register a GM op from another module (vehicle-overhead.mjs). */
export function gmOp(name, fn) { GM_OPS[name] = fn; }
/** A registered GM op's handler (Quench: calling it as a given user, to test its permission checks). */
export const gmOpHandler = (name) => GM_OPS[name];
/** This month's Stress so far (R2 p.18), raised by every Stress writer through stressPatch. */
export const overheadCounter = (vehicle) => Number(vehicle.getFlag("sr2e", "overhead")?.stress) || 0;

/** Run `op` on the active GM's client (here when this IS the active GM) and return its result. */
export function gmCall(op, args) {
  // Always a promise (a synchronous op or throw too), run synchronously as before.
  if (isActiveGM()) { try { return Promise.resolve(GM_OPS[op](args, game.user)); } catch (err) { return Promise.reject(err); } }
  if (!game.users.activeGM) {
    ui.notifications.error("A GM must be connected for this (vehicle damage and control are written by the GM).");
    return Promise.reject(new Error("no active GM"));
  }
  const reqId = foundry.utils.randomID(16);
  return new Promise((resolve, reject) => {
    pending.set(reqId, { resolve, reject });
    setTimeout(() => { if (pending.delete(reqId)) reject(new Error(`GM didn't answer ${op}`)); }, 30000);
    game.socket.emit("system.sr2e", { type: "vehiclePlay", op, args, reqId, userId: game.user.id });
  });
}

/** sr2e.mjs routes the system socket's vehiclePlay messages here. */
export function onVehicleSocket(data) {
  if (data.type === "vehiclePlay" && isActiveGM() && GM_OPS[data.op]) {
    // shortcut: the system socket doesn't say who sent a message, so `userId` is trusted (as for teamKarmaDelta).
    const user = game.users.get(data.userId);
    const reply = (payload) => game.socket.emit("system.sr2e", { type: "vehiclePlayReply", reqId: data.reqId, to: data.userId, ...payload });
    Promise.resolve().then(() => GM_OPS[data.op](data.args, user))
      .then(result => reply({ result }), err => { console.error("SR2E | vehicle", data.op, err); reply({ error: String(err?.message ?? err) }); });
  } else if (data.type === "vehiclePlayReply" && data.to === game.user.id) {
    const p = pending.get(data.reqId);
    if (!p) return;
    pending.delete(data.reqId);
    data.error ? p.reject(new Error(data.error)) : p.resolve(data.result);
  }
}

/* ── Control (plan: "Foundation: who controls a vehicle") ───────────────────────────────────────────────────── */

/** The character controlling this vehicle (driving or rigging it), if any. */
export function controllerOf(vehicle) {
  const uuid = vehicle?.uuid;
  if (!uuid) return null;
  // Rigger 2 networks (Part 5.0): an affiliated vehicle is controlled ONLY through its network — the operator of the
  // connected network while it's reachable, else nobody (it acts on its last order or holds).
  if (RC.isAffiliated(vehicle)) return RC.networkControllerOf(vehicle);
  // Rigger 2 chase: the entry's driver (a character or NPC, token actors allowed) drives it (plan 3.0 driverOf).
  const chaseDriver = chaseDriverUuid(vehicle);
  if (chaseDriver) return fromUuidSync(chaseDriver) ?? null;
  return game.actors.find(a => a.type === "character" && (a.system.controlledVehicles ?? []).includes(uuid)) ?? null;
}

/** The worst damage Initiative modifier among the vehicles this character controls (p.106, p.109). */
export function worstControlledInitMod(character) {
  let mod = -EWM.riggerSimsenseMod(character);   // simsense jamming on a remotely rigged drone, like damage (R2 p.72; 5b.3)
  for (const uuid of character?.system?.controlledVehicles ?? []) {
    const m = globalThis.fromUuidSync?.(uuid)?.system?.damageInitMod ?? 0;
    if (m < mod) mod = m;
  }
  return mod;
}

/**
 * The one client that spends this actor's pools: its active player owner, else the active GM (code review #5), so
 * a GM and a player never debit the same pool at once.
 */
export function isPoolClient(actor) {
  if (!actor) return false;
  const player = game.users.find(u => u.active && !u.isGM && actor.testUserPermission(u, "OWNER"));
  return player ? player.isSelf : !!game.users.activeGM?.isSelf;
}

/** Is this character jacked into this vehicle through a VCR (rigging AND controlling it)? */
export function riggedInto(character, vehicle) {
  // Dispatch by affiliation (Part 5a.7): a networked vehicle is rigged only as its operator's live primary; direct
  // rigging of an unaffiliated vehicle is suspended while the character has a network primary anywhere (one selection).
  if (RC.isAffiliated(vehicle)) return RC.riggedIntoNetworked(character, vehicle);
  if (isRigger2() && character?.uuid && RC.primaryOf(character.uuid)) return false;
  if (!(character?.system?.rigging && (character.system.vehicleControlRig ?? 0) > 0)) return false;
  // A chase driver takes precedence over a stale `controlledVehicles` entry (plan 3.0 driverOf).
  const chaseDriver = chaseDriverUuid(vehicle);
  return chaseDriver ? chaseDriver === character.uuid : (character.system.controlledVehicles ?? []).includes(vehicle?.uuid);
}

/** Take or give up control of a linked vehicle (the GM writes it, clearing every other controller). */
export function setControl(character, vehicleUuid, on) {
  return gmCall("control", { characterUuid: character.uuid, vehicleUuid, on: !!on });
}

GM_OPS.control = ({ characterUuid, vehicleUuid, on }, user) => RC.rcQueue(async () => {   // one queue with the networks (5.0)
  const character = fromUuidSync(characterUuid);
  if (on && RC.isAffiliated(fromUuidSync(vehicleUuid))) throw new Error("that vehicle is affiliated with a remote-control network: control it from the deck (Rigger 2 p.64)");
  if (character?.type !== "character") throw new Error("not a character");
  if (!user?.isGM && !character.testUserPermission(user, "OWNER")) throw new Error(`${user?.name} doesn't own ${character.name}`);
  if (on && !(character.system.linkedVehicles ?? []).includes(vehicleUuid)) throw new Error("link the vehicle first");
  for (const a of game.actors.filter(a => a.type === "character" && a !== character && (a.system.controlledVehicles ?? []).includes(vehicleUuid)))
    await a.update({ "system.controlledVehicles": a.system.controlledVehicles.filter(u => u !== vehicleUuid) });
  const mine = (character.system.controlledVehicles ?? []).filter(u => u !== vehicleUuid);
  await character.update({ "system.controlledVehicles": on ? [...mine, vehicleUuid] : mine });
  return true;
});

/* ── The one vehicle damage commit (plan: "Foundation: one vehicle damage commit") ──────────────────────────── */

/** May this user commit damage to this vehicle: the GM, an owner, or the owner of its current controller. */
function mayCommit(user, vehicle) {
  return !!(user?.isGM || vehicle.testUserPermission(user, "OWNER") || controllerOf(vehicle)?.testUserPermission(user, "OWNER"));
}

/**
 * The Combat Phase key a Serious-wound Crash Test is deduplicated by (one per vehicle per phase, p.107): the
 * system's phase sequence of the combat the vehicle or its driver is in (else the current one), null out of combat.
 */
function phaseKeyFor(vehicle) {
  const inIt = (c, a) => a && c.combatants.some(cb => cb.actor?.uuid === a.uuid);
  const started = [game.combat, ...(game.combats?.contents ?? [])].filter(c => c?.started);
  const driver = controllerOf(vehicle);
  const c = started.find(c => inIt(c, vehicle) || inIt(c, driver)) ?? (game.combat?.started ? game.combat : null);
  return c ? `${c.id}:${Number(c.getFlag("sr2e", "phaseSeq")) || 0}:${c.round}` : null;
}

/**
 * Damage a vehicle. Every automated vehicle damage path calls this; the active GM serializes it per vehicle.
 * @param {Actor} vehicle
 * @param {number} boxes
 * @param {object} o
 * @param {"weapon"|"spell"|"crash"|"collision"} o.source
 * @param {string} [o.eventId]     - idempotency key; the receipt lands at flags.sr2e.vdmg.<eventId>
 * @param {{path:string, value:*}} [o.receipt] - a caller's own receipt path instead (under flags.sr2e.)
 * @param {string} [o.woundLevel]  - the staged level of this application (else from the boxes)
 * @returns {Promise<{landedBoxes:number, skipped?:boolean, trigger?:string|null}>}
 */
export function commitVehicleDamage(vehicle, boxes, { source = "weapon", eventId = null, receipt = null, woundLevel = null, ruleset = null, speed = null, attempt = null, attack = null } = {}) {
  return gmCall("damage", { vehicleUuid: vehicle.uuid, boxes, source, eventId: eventId ?? foundry.utils.randomID(16), receipt, woundLevel,
    ruleset: ruleset ?? (isRigger2() ? "rigger2" : "core"), speed, attempt, attack });
}

/** chase.mjs's damage route (lock order chase-membership → chase:<combatId> → vdmg:<uuid>); null = direct. */
let chaseRoute = null;
export function setChaseRoute(fn) { chaseRoute = fn; }
/** vehicle-damage.mjs's follow-up delivery (posts each pending follow-up card once). */
let deliverFollowups = null;
export function setFollowupDelivery(fn) { deliverFollowups = fn; }
/** A follow-up id: the event id with only key-safe characters. */
export const followId = (eventId) => String(eventId).replace(/[^\w-]/g, "_");

GM_OPS.damage = async ({ vehicleUuid, boxes, source, eventId, receipt, woundLevel, ruleset = "core", speed = null, attempt = null, attack = null }, user) => {
  const vehicle = fromUuidSync(vehicleUuid);
  if (vehicle?.type !== "vehicle") throw new Error("not a vehicle");
  const path = receipt?.path ?? `flags.sr2e.vdmg.${eventId}`;
  if (!path.startsWith("flags.sr2e.")) throw new Error("bad receipt path");
  const r2 = ruleset === "rigger2";
  const commit = () => enqueueAttack(`vdmg:${vehicleUuid}`, async () => {
    // Validated at commit time (control may have changed while this waited; code review #8).
    if (!mayCommit(user, vehicle)) throw new Error(`${user?.name} may not damage ${vehicle.name}`);
    if (foundry.utils.getProperty(vehicle, path) != null) return { landedBoxes: 0, skipped: true };
    // A Rigger 2 resistance attempt that was replaced (a GM takeover) can't land its damage (vehicle-damage.mjs vresist).
    if (attempt && vehicle.getFlag("sr2e", "vresist")?.[followId(eventId)]?.id !== attempt) return { landedBoxes: 0, skipped: true, stale: true };
    const phase = phaseKeyFor(vehicle);
    const cm = vehicle.system.conditionMonitor;
    const before = cm.value ?? 0, max = cm.max ?? 10;
    const preSpeed = vehicle.system.effectiveSpeed ?? vehicle.system.speed ?? 0;   // 0 once destroyed: snapshot first
    const value = Math.min(before + Math.max(0, boxes), max);
    const staged = woundLevel ?? woundLevelOf(boxes), destroyedNow = before < max && value >= max;
    const upd = { [path]: receipt?.value ?? boxes, "system.conditionMonitor.value": value };
    // Follow-ups are recorded in the SAME update as the damage, then posted once by the GM's delivery
    // (docs/archive/plans/PLAN-vehicles-phase2.md 3b.1, 3b.3).
    const follow = {};
    if (r2) {
      // Rigger 2: the speed is the chase entry's (else the caller's; else parked); each qualifying EVENT is its own.
      const snap = speed ?? findEntry(vehicleUuid)?.entry?.speed ?? null;   // null: not in a chase, entered on the roll
      const drv = controllerOf(vehicle);
      if (drv && riggedInto(drv, vehicle) && (destroyedNow || staged === "S"))
        follow.feedback = { rigger: drv.uuid, power: 6, level: destroyedNow ? "S" : "M", state: "pending" };   // p.49
      if (source !== "crash") {
        const attack = source === "weapon" || source === "spell";
        if (destroyedNow) follow.crash = { kind: attack ? "auto" : "test", speed: snap, ruleset, state: "pending" };   // p.53 / p.51
        else if (source === "ram" || (attack && staged === "S")) follow.crash = { kind: "test", speed: snap, ruleset, state: "pending" };
      }
    } else {
      // Core p.107: one Crash Test per vehicle per Combat Phase (deduplicated here, in the vehicle queue).
      const t = crashTrigger({ source, woundLevel: staged, destroyedNow, inCombat: !!phase });
      if (t === "autoCrash") follow.crash = { kind: "auto", speed: speed ?? preSpeed, ruleset, state: "pending" };
      else if (t === "crashTest" && vehicle.getFlag("sr2e", "crashPhase") !== phase) {
        follow.crash = { kind: "test", speed: speed ?? preSpeed, ruleset, state: "pending" };
        upd["flags.sr2e.crashPhase"] = phase;
      }
    }
    // Subsystem damage (R2 p.85, optional): Moderate or worse from ONE source → a roll follow-up in this same update,
    // carrying the immutable attack context (Power after armour etc.) the Control Box and compartment rows need.
    if (r2 && r2Option("r2Subsystems") && ["M", "S", "D"].includes(staged) && source !== "passenger" && !vehicle.getFlag("sr2e", "missile"))
      follow.subsystem = { level: staged, attack: attack ?? null, source, state: "pending" };
    if (Object.keys(follow).length) upd[`flags.sr2e.vfollow.${followId(eventId ?? path)}`] = follow;
    await vehicle.update(upd);
    return { landedBoxes: value - before, follow: Object.keys(follow), crash: follow.crash?.kind ?? null };
  });
  const r = chaseRoute ? await chaseRoute(vehicle, commit) : await commit();
  // Posted after the queued step, never inside it (a crash commits through this same queue).
  if (r.follow?.length && deliverFollowups) await deliverFollowups(vehicle);
  return { landedBoxes: r.landedBoxes, skipped: !!r.skipped, stale: !!r.stale, trigger: r.crash === "auto" ? "autoCrash" : r.crash === "test" ? "crashTest" : null };
};

/**
 * A once-only step on a vehicle, claimed on the GM's client (players may not own the vehicle; code review #7). The
 * claim is refused unless `driverUuid` (or "" for none) still controls it and the user may act for that driver, so a
 * dialog left open across a change of control can't take the step (code review R2).
 */
export function claimOnVehicle(vehicle, key, driverUuid = "") {
  return gmCall("claim", { vehicleUuid: vehicle.uuid, key, driverUuid });
}
GM_OPS.claim = async ({ vehicleUuid, key, driverUuid = "" }, user) => {
  const vehicle = fromUuidSync(vehicleUuid);
  if (vehicle?.type !== "vehicle") throw new Error("not a vehicle");
  const now = controllerOf(vehicle);
  if ((now?.uuid ?? "") !== driverUuid) return false;
  if (!user?.isGM && !now?.testUserPermission(user, "OWNER")) return false;
  return once(vehicle, key);
};

/* ── Crashes (p.107) ─────────────────────────────────────────────────────────────────────────────────────────── */

/**
 * "Crash Test required" (core p.107 / Rigger 2 p.51): one crash follow-up, posted by the GM's delivery and resolved as a
 * recoverable crash transaction (vehicle-damage.mjs).
 */
export function postCrashTestDue(vehicle, why = "took Serious damage", { ruleset = null, cardId = null, speed = null, cause = null, fid = null } = {}) {
  return gmCall("vfollowCrash", { vehicleUuid: vehicle.uuid, kind: "test", why, speed, cardId, cause, fid, ruleset: ruleset ?? (isRigger2() ? "rigger2" : "core") });
}

/**
 * The vehicle crashes (a failed Crash Test; destroyed by an attack): a crash follow-up straight at the vehicle's
 * Damage Resistance Test, then its occupants (vehicle-damage.mjs). `speed` defaults to the chase speed / cruising.
 */
export function resolveCrash(vehicle, { speed = null, auto = false, ruleset = null } = {}) {
  return gmCall("vfollowCrash", { vehicleUuid: vehicle.uuid, kind: "auto", why: auto ? "" : "failed its Crash Test", speed,
    ruleset: ruleset ?? (isRigger2() ? "rigger2" : "core") });
}

/** A per-actor "Resist" button for occupants (each actor resolves once). */
export function passengerButton({ power, level, key, mode = "impact", poolOk = false }) {
  if (!level) return "";
  return `<div class="sr2e-karma-actions"><button type="button" class="sr2e-resist-btn sr2e-passenger-resist-btn"
    data-power="${power}" data-level="${level}" data-key="${key}" data-mode="${mode}" data-pool="${poolOk ? 1 : 0}"
    title="Select your token (or use your character), then resist">🛡 Resist (occupant)</button></div>`;
}

/* ── Control Pool spends (plan Part 1 #6, #7) ─────────────────────────────────────────────────────────────────── */

const TURN_CHANGING = "The Combat Turn is changing — try again in a moment.";

/** Debit up to `n` dice of a pool on this client, in the actor's one pool queue; returns what was debited. */
export function spendPool(actor, key, n) {
  return defenseQueue(actor.uuid, async () => {
    if (poolsLocked(actor)) throw new Error(TURN_CHANGING);
    if (RC.ccssKarmaOnly(actor)) throw new Error(RC.CCSS_KARMA_ONLY);
    const pool = actor.system.dicePools?.[key];
    const d = Math.max(0, Math.min(Math.floor(Number(n) || 0), pool?.value ?? 0));
    if (d) await actor.update({ [`system.dicePools.${key}.value`]: pool.value - d, [`system.dicePools.${key}.max`]: pool.max });
    return d;
  });
}

/**
 * Control Pool dice held for the rest of the turn (p.105; Rigger 2 Driver Points, p.44): debited AND recorded under
 * `testId` in one queued update, so a refresh can never land between the two. Idempotent by test id: a recorded
 * amount is returned, never debited again; a "void" receipt (a cancelled slot, plan 3a.2) refuses the spend. With
 * `combatId` the reservation belongs to that combat (default: the current one) and a chase slot must still be
 * "rolling" in the GM's record. Returns the dice paid.
 */
export function spendPosition(rigger, n, testId = foundry.utils.randomID(12), { combatId = null, round = null } = {}) {
  const c = combatId ? game.combats.get(combatId) : game.combat;
  return defenseQueue(rigger.uuid, async () => {
    if (poolsLocked(rigger)) throw new Error(TURN_CHANGING);
    if (RC.ccssKarmaOnly(rigger)) throw new Error(RC.CCSS_KARMA_ONLY);
    const rnd = round ?? c?.round;
    const cur = rigger.getFlag("sr2e", "positionReserve");
    const same = c?.started && cur?.combatId === c.id && cur?.round === rnd;
    const prior = same ? cur.byTest?.[testId] : undefined;
    if (prior === "void") return 0;
    if (prior != null) return Number(prior) || 0;
    if (combatId && actionOf(combatId, testId)?.state !== "rolling") return 0;
    const pool = rigger.system.dicePools?.control;
    const d = Math.max(0, Math.min(Math.floor(Number(n) || 0), pool?.value ?? 0));
    if (!d) return 0;
    const upd = { "system.dicePools.control.value": pool.value - d, "system.dicePools.control.max": pool.max };
    if (c?.started) {
      if (same) upd[`flags.sr2e.positionReserve.byTest.${testId}`] = d;
      else {
        // A new round replaces the record: unset first, since a flag update merges and would keep old tests.
        if (cur) await rigger.update({ "flags.sr2e.-=positionReserve": null });
        upd["flags.sr2e.positionReserve"] = { combatId: c.id, round: rnd, byTest: { [testId]: d } };
      }
    }
    await rigger.update(upd);
    return d;
  });
}

/** Control Pool dice still held by the current round of the reservation's OWN combat. */
export function positionReserved(rigger) {
  const r = rigger?.getFlag("sr2e", "positionReserve");
  const c = r ? game.combats?.get(r.combatId) : null;
  return c?.started ? reservedControl(r, c.id, c.round) : 0;
}

/* ── Ramming (p.107): the opposed card ────────────────────────────────────────────────────────────────────────── */

export function renderVehicleRamCard(st) {
  const terr = game.i18n.localize(CONFIG.SR2E.vehicleTerrains[st.terrain] ?? st.terrain);
  return `<div class="sr2e-damage-result"><strong>${esc(st.rammerVehicleName)} rams ${esc(st.oppName)}</strong>
    — ${st.successes} success${st.successes === 1 ? "" : "es"} (${esc(terr)} terrain).
    <br><em>The other driver rolls Vehicle Skill + Body + ½ armour − Handling against ${esc(st.rammerVehicleName)}'s
    Body + ½ armour − terrain; Control Pool applies. Fewer successes must make a Crash Test; a tie, no crash (SR2E p.107).</em>
    ${st.resolution ?? ""}
    ${st.resolved ? "" : `<div class="sr2e-karma-actions"><button type="button" class="sr2e-resist-btn sr2e-vram-resist-btn"
      title="The other vehicle's driver (or the GM) rolls">🚗 Resist ram</button></div>`}</div>`;
}

export async function resistVehicleRam(message) {
  const st = message.getFlag("sr2e", "vehicleRam");
  if (!st || isCardResolved(message, "vehicleRam")) return ui.notifications.warn("That ram has already been resolved.");
  const oppVehicle = st.oppVehicleUuid ? fromUuidSync(st.oppVehicleUuid) : null;
  const driver = oppVehicle ? controllerOf(oppVehicle) : null;
  if (driver && !driver.isOwner) return ui.notifications.warn(`${driver.name} drives ${oppVehicle.name}: their player (or the GM) rolls.`);
  if (!driver && !game.user.isGM) return ui.notifications.warn(`Nobody controls ${st.oppName}: the GM rolls for it.`);

  // The defending driver's dice: their own skill and pool, or the GM's figure for an NPC driver.
  const sk = driver ? driver._vehicleSkill(oppVehicle) : null;
  const body = (oppVehicle?.system.effective?.body ?? oppVehicle?.system.body) ?? st.oppBody, armor = oppVehicle?.system.effectiveArmor ?? st.oppArmor;
  const handling = oppVehicle?.system.effectiveHandling ?? st.oppHandling;
  const terrainMod = CONFIG.SR2E.vehicleTerrainMods.ram[st.terrain] ?? 0;
  const cap = isPoolClient(driver) ? Math.min(driver?.system.dicePools?.control?.value ?? 0, sk?.cap ?? 0) : 0;
  const form = await foundry.applications.api.DialogV2.prompt({
    window: { title: `Resist ram: ${st.oppName}` }, rejectClose: false,
    content: `<div>${sk ? `<p style="margin:0 0 4px;">${esc(driver.name)}: ${sk.dice} dice${esc(sk.note)}.</p>`
      : `<div class="form-group"><label>NPC driver's Vehicle Skill:</label><input type="number" name="skill" value="3" min="0" style="width:52px;"></div>`}
      ${cap > 0 ? `<div class="form-group"><label>Control Pool (max ${cap}):</label><input type="number" name="pool" value="0" min="0" max="${cap}" style="width:52px;"></div>` : ""}</div>`,
    ok: { label: "Roll", callback: (ev, button) => ({ skill: parseInt(button.form.elements.skill?.value) || 0, pool: parseInt(button.form.elements.pool?.value) || 0 }) }
  });
  if (!form) return;
  // The rammer's FINAL successes: closed in the one Karma queue before the claim (docs/archive/plans/PLAN-karma-writer.md 4).
  let mine;
  try { const { closeTestForKarma } = await import("./karma.mjs"); const c = await closeTestForKarma(st.testMessageId, { resolverCardId: message.id }); mine = c.test ? c.successes : st.successes; }
  catch (err) { return ui.notifications.warn(`SR2E | The ram could not be closed to Karma: ${err.message}`); }
  const claimant = driver ?? oppVehicle ?? fromUuidSync(st.rammerUuid);
  if (!await once(claimant, `vram:${message.id}`)) return ui.notifications.warn("That ram is already being resolved.");

  const skillDice = sk ? sk.dice : form.skill, penalty = sk ? sk.penalty : 0;
  const dice = Math.max(1, skillDice + body + Math.floor(armor / 2) - handling);
  const tn = Math.max(2, st.rammerBody + Math.floor(st.rammerArmor / 2) - terrainMod + (oppVehicle?.system.damageTnMod ?? 0) + penalty);
  const paid = driver && form.pool > 0 ? await spendPool(driver, "control", Math.min(form.pool, cap)) : 0;
  const label = `${st.oppName} resists the ram (TN ${tn})`;
  const res = driver ? await driver.rollSuccessTest(dice, tn, { label, paidPoolDice: paid ? { control: paid } : undefined, closed: true })
    : oppVehicle ? await oppVehicle.rollSuccessTest(dice, tn, { label, closed: true })
    : await SR2ESuccessRoll.successTest(dice, tn);
  const theirs = res?.successes ?? 0;

  let verdict, loser = null;
  if (mine === theirs) verdict = "Tie: no crash (SR2E p.107).";
  else if (mine < theirs) { verdict = `${st.rammerVehicleName} loses and must make a Crash Test.`; loser = fromUuidSync(st.rammerVehicleUuid); }
  else { verdict = `${st.oppName} loses and must make a Crash Test.`; loser = oppVehicle; }
  const resolution = `<br><strong>${esc(st.rammerVehicleName)} ${mine} vs ${esc(st.oppName)} ${theirs}: ${esc(verdict)}</strong>
    ${mine !== theirs && !loser ? "<br><em>The losing vehicle isn't an actor: run its Crash Test by hand.</em>" : ""}`;
  await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor: claimant }), content: `<div class="sr2e-damage-result">${resolution}</div>`,
    flags: { sr2e: { resolves: message.id, closesTests: [st.testMessageId].filter(Boolean), ...(loser ? { vramLoser: loser.uuid } : {}) } } });
  if (message.isOwner) await message.update({ content: renderVehicleRamCard({ ...st, resolved: true, resolution }), "flags.sr2e.vehicleRam.resolved": true });
  // The core ram card authorizes the loser's Crash Test on the GM, whoever resolved it; it stays core.
  if (loser) await postCrashTestDue(loser, "lost the ram", { ruleset: message.flags?.sr2e?.vehicleRuleset ?? "core", cardId: message.id });
}

/* ── Crash Test button, occupants ─────────────────────────────────────────────────────────────────────────────── */

export async function crashTestFromCard(message) {
  const vehicle = fromUuidSync(message.getFlag("sr2e", "crashTestDue")?.vehicleUuid ?? "");
  if (!vehicle) return;
  if (game.messages.some(m => m.flags?.sr2e?.resolves === message.id)) return ui.notifications.warn("That Crash Test has been made.");
  const driver = controllerOf(vehicle);
  if (driver && !driver.isOwner) return ui.notifications.warn(`${driver.name} drives ${vehicle.name}: their player (or the GM) makes the test.`);
  if (!driver && !game.user.isGM) return ui.notifications.warn(`Nobody controls ${vehicle.name}: the GM makes its Crash Test.`);

  let opts, npc = null;
  if (driver) {
    const { promptVehicleTestOptions } = await import("./sheets/sheet-actions.mjs");
    opts = await promptVehicleTestOptions(driver, vehicle, { testType: "crash" });
  } else {
    // No controlling character: the GM enters the NPC driver's skill (no Control Pool).
    npc = await foundry.applications.api.DialogV2.prompt({ window: { title: `Crash Test: ${vehicle.name}` }, rejectClose: false,
      content: `<div><div class="form-group"><label>NPC driver's Vehicle Skill:</label><input type="number" name="skill" value="3" min="0" style="width:52px;"></div>
        <div class="form-group"><label>Terrain:</label><select name="terrain">${Object.entries(CONFIG.SR2E.vehicleTerrains)
          .map(([k, l]) => `<option value="${k}" ${k === "normal" ? "selected" : ""}>${game.i18n.localize(l)}</option>`).join("")}</select></div></div>`,
      ok: { label: "Roll", callback: (ev, b) => ({ skill: parseInt(b.form.elements.skill.value) || 0, terrain: b.form.elements.terrain.value }) } });
    opts = npc;
  }
  if (!opts) return;
  // Exactly once whoever drives by then: claimed on the vehicle (by the GM), and a PUBLIC receipt.
  if (!await claimOnVehicle(vehicle, `crashTest:${message.id}`, driver?.uuid ?? ""))
    return ui.notifications.warn("That Crash Test is already being made, or the driver changed: click again.");
  await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor: driver ?? vehicle }),
    content: `<div class="sr2e-damage-result"><em>${esc(driver?.name ?? "The NPC driver")} makes ${esc(vehicle.name)}'s Crash Test.</em></div>`,
    flags: { sr2e: { resolves: message.id } } });
  const ruleset = message.flags?.sr2e?.vehicleRuleset ?? "core";   // an old card resolves by its own rules
  if (driver) return driver.rollVehicleTest(vehicle, { ...opts, ruleset });
  const tn = Math.max(2, (vehicle.system.effectiveHandling ?? 0) + (CONFIG.SR2E.vehicleTerrainMods.crash[npc.terrain] ?? 0) + (vehicle.system.damageTnMod ?? 0));
  const res = await vehicle.rollSuccessTest(Math.max(1, npc.skill), tn, { label: `${vehicle.name}: Crash Test (TN ${tn})` });
  if ((res?.successes ?? 0) === 0) await resolveCrash(vehicle, { ruleset });
  return res;
}

/** May the clicking user resist for this actor (an owner; for a vehicle, also its controller's owner). */
export function mayResistFor(actor) {
  return !!(actor?.isOwner || (actor?.type === "vehicle" && controllerOf(actor)?.isOwner));
}

export async function occupantResist(btn, who = null) {
  const actor = who ?? canvas.tokens?.controlled?.[0]?.actor ?? game.user?.character;
  if (!actor || actor.type === "vehicle") return ui.notifications.warn("Select your character's token (or assign a character) to resist.");
  if (!actor.isOwner) return ui.notifications.warn(`Only ${actor.name}'s owner or the GM can resist for them.`);
  const { power, level, key, mode } = btn.dataset;
  const mana = mode === "mana";
  const claimKey = `occupant:${key}`;
  if (actor.effects.has(claimId(claimKey))) return ui.notifications.warn(`${actor.name} has already resisted this.`);
  return actor.rollDamageResistance(Number(power), level, "impact", "physical", {
    noCombatPool: !(btn.dataset.pool === "1"), armorCalc: mana ? "none" : "impact",
    beforeRoll: async () => (await once(actor, claimKey)) || (ui.notifications.warn(`${actor.name} has already resisted this.`), false)
  });
}

/* ── Hitting walls and barriers (p.109) ───────────────────────────────────────────────────────────────────────── */

/**
 * A vehicle hits an object: Power = speed ÷ 10, level by the Impact Table. A wall/physical barrier: the vehicle resists
 * like a crash, the barrier takes the hit (as a blast, p.97); reduced to 0 → the driver's Crash Test, otherwise the
 * occupants take the same Power one level less. A mana barrier ignores the vehicle; an exposed rider hits it as a wall
 * (no armour; Combat Pool only if aware).
 */
export async function hitObjectFlow(driver, vehicle) {
  // Rigger 2 replaces this with its own walls, barriers and pedestrians (p.52–54).
  if (isRigger2()) return (await import("./vehicle-damage.mjs")).r2HitObject(driver, vehicle);
  const speed0 = vehicle.system.effectiveSpeed ?? 0;
  const f = await foundry.applications.api.DialogV2.prompt({
    window: { title: `${vehicle.name} hits an object` }, rejectClose: false,
    content: `<div>
      <div class="form-group"><label>Speed (m/CT):</label><input type="number" name="speed" value="${speed0}" min="0" style="width:64px;"
        title="Cruising speed in combat; the vehicle's actual speed otherwise (top speed is in its notes)"></div>
      <div class="form-group"><label>Object:</label><select name="kind"><option value="wall">Wall / physical barrier</option>
        <option value="mana">Mana barrier spell</option></select></div>
      <div class="form-group"><label>Barrier Rating / Force:</label><input type="number" name="rating" value="6" min="0" style="width:52px;"></div>
      <label style="font-size:12px;"><input type="checkbox" name="exposed"> Rider exposed (bike, open vehicle)</label>
      <label style="font-size:12px;"><input type="checkbox" name="aware"> Rider saw it coming (may add Combat Pool)</label>
      <p style="font-size:10px;color:#aaa1c0;margin:4px 0 0;">Power = speed ÷ 10; Damage Level by speed (Impact Table, SR2E p.107, p.109).</p></div>`,
    ok: { label: "Resolve", callback: (ev, b) => { const e = b.form.elements;
      return { speed: parseInt(e.speed.value) || 0, kind: e.kind.value, rating: parseInt(e.rating.value) || 0, exposed: e.exposed.checked, aware: e.aware.checked }; } }
  });
  if (!f) return;
  const { power, level } = impactDamage(f.speed);
  const key = foundry.utils.randomID(12);
  const barrier = resolveBarrier({ baseRating: f.rating, barrierMode: "break", comparisonPower: power, attackKind: "blast" });
  const broken = barrier.newBaseRating <= 0;
  const head = `${esc(vehicle.name)} hits ${f.kind === "mana" ? "a mana barrier" : "a barrier"} (rating ${f.rating}) at ${f.speed} m/CT: <strong>${power}${level}</strong>`;

  if (f.kind === "mana") {
    const lines = [`${head}. The vehicle passes through unaffected (SR2E p.109).`,
      broken ? "The barrier is knocked down." : `The barrier drops to ${barrier.newBaseRating} and rebuilds on its caster's next action.`];
    if (f.exposed) lines.push(`The exposed rider hits it as a wall: <strong>${power}${level}</strong>, no armour${f.aware ? ", Combat Pool allowed" : ""}.`
      + passengerButton({ power, level, key, mode: "mana", poolOk: f.aware }));
    return ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor: vehicle }), content: `<div class="sr2e-damage-result">${lines.join("<br>")}</div>` });
  }

  // The vehicle resists like a crash (p.109: "makes its Damage Resistance Test with its Body dice, plus one-half … armor").
  const armor = vehicle.system.effectiveArmor ?? 0, body = vehicle.system.effective?.body ?? vehicle.system.body ?? 1;
  const resist = await vehicle.rollSuccessTest(body + Math.floor(armor / 2), Math.max(2, power - armor), {
    label: `${vehicle.name} resists the impact (${power}${level})`, isResistance: true });
  const stages = ["L", "M", "S", "D"];
  const idx = stages.indexOf(level) - Math.floor((resist?.successes ?? 0) / 2);
  if (idx >= 0) await commitVehicleDamage(vehicle, [1, 3, 6, 10][idx], { source: "collision", woundLevel: stages[idx],
    attack: { power, powerAfterArmor: Math.max(0, power - armor), level: stages[idx], sourceKind: "collision" } });
  const lines = [`${head}. ${idx >= 0 ? `The vehicle takes ${stages[idx]} damage.` : "The vehicle resists all damage."}`];
  if (broken) lines.push("The barrier breaks: the driver must make a Crash Test (SR2E p.107).");
  else {
    const occ = levelBelow(level);
    lines.push(`The barrier holds (now ${barrier.newBaseRating}). ${occ ? `Occupants take <strong>${power}${occ}</strong> (one level less).` : "Occupants are unhurt."}`
      + (occ ? passengerButton({ power, level: occ, key, mode: "impact" }) : ""));
  }
  await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor: vehicle }), content: `<div class="sr2e-damage-result">${lines.join("<br>")}</div>` });
  if (broken) await postCrashTestDue(vehicle, "broke through a barrier", { ruleset: "core" });
}

/* ── Chat card buttons ────────────────────────────────────────────────────────────────────────────────────────── */

/** Bind this module's chat card buttons (called from the system's chat render hook). */
export function bindVehicleCardButtons(message, html) {
  const on = (sel, fn) => html.querySelectorAll?.(sel).forEach(btn => btn.addEventListener("click", (ev) => { ev.preventDefault(); fn(btn); }));
  on(".sr2e-vram-resist-btn", () => resistVehicleRam(message));
  on(".sr2e-crash-test-btn", () => crashTestFromCard(message));
  on(".sr2e-passenger-resist-btn", (btn) => occupantResist(btn));
  on(".sr2e-driving-resolve-btn", () => resolveDrivingTest(message));
}

/* ── Rigger 2 standard operations (docs/archive/plans/PLAN-vehicles-phase2.md Part 2a) ──────────────────────────────────────── */

/** Working equipment: a factory item, a Workshop design mod, or an installed customization with one of these keys. */
export function hasWorkingMod(vehicle, ...keys) {
  if (keys.includes("rigger-adaptation") && ["S", "D"].includes(vehicle?.system?.subsysControlBox)) keys = keys.filter(k => k !== "rigger-adaptation");
  return !!vehicle?.items?.some(i => i.type === "vehicle_mod" && keys.includes(i.system.modKey)
    && ["", "done", "factory"].includes(i.system.custom?.state ?? "") && itemOperable(i));
}
/** Adapted for rigger control (R2 p.21): a drone, or Rigger Adaptation. */
export const riggerAdapted = (v) => v?.system?.vehicleType === "drone" || hasWorkingMod(v, "rigger-adaptation");
/** The effective Rigger 2 Speed Rating and maximum (p.22): off-road halves it for a ground vehicle without off-road suspension. */
export function r2SpeedOf(vehicle, offRoad = false) {
  return r2Speed(vehicle.system.effectiveSpeed ?? 0, { offRoad: offRoad && vehicle.system.vehicleType === "ground",
    suspension: hasWorkingMod(vehicle, "off-road-suspension") });
}
const ENGINE_KEYS = ["engine-custom-speed", "engine-custom-acceleration", "engine-custom-load"];
export const isEngineCustomization = (item) => item?.type === "vehicle_mod" && ENGINE_KEYS.includes(item.system.modKey);

/** A driver may act on a vehicle: the vehicle's or its controller's owner, the GM, or the owner of a character it's linked to. */
function mayDrive(user, vehicle, driverUuid) {
  if (mayCommit(user, vehicle)) return true;
  const d = driverUuid ? fromUuidSync(driverUuid) : null;
  return !!(d?.testUserPermission(user, "OWNER") && [...(d.system.linkedVehicles ?? []), ...(d.system.controlledVehicles ?? [])].includes(vehicle.uuid));
}

/**
 * Change a vehicle's Stress by `delta` (never below its permanent part), once per event id. `overhaul: successes`
 * instead removes what an overhaul with that many successes removes from the LIVE Stress (R2 p.26).
 */
export function adjustStress(vehicle, delta, { eventId = foundry.utils.randomID(16), reason = "", driverUuid = "", overhaulSuccesses = null } = {}) {
  return gmCall("stress", { vehicleUuid: vehicle.uuid, delta: Math.trunc(Number(delta) || 0), eventId, reason, driverUuid, overhaulSuccesses });
}
GM_OPS.stress = async ({ vehicleUuid, delta, eventId, driverUuid, overhaulSuccesses }, user) => {
  const vehicle = fromUuidSync(vehicleUuid);
  if (vehicle?.type !== "vehicle") throw new Error("not a vehicle");
  return enqueueAttack(`vdmg:${vehicleUuid}`, async () => {
    if (!mayDrive(user, vehicle, driverUuid)) throw new Error(`${user?.name} may not change ${vehicle.name}'s Stress`);
    const path = `flags.sr2e.vstress.${eventId}`;
    if (foundry.utils.getProperty(vehicle, path) != null) return { skipped: true, stress: vehicle.system.stressRating };
    const before = vehicle.system.stressRating ?? 0, permanent = vehicle.system.stressPermanent ?? 0;
    const after = overhaulSuccesses != null ? overhaul({ stress: before, permanent, successes: overhaulSuccesses }).stress
      : Math.max(permanent, before + delta, 0);
    await vehicle.update({ [path]: after - before, ...stressPatch({ before, after, counter: overheadCounter(vehicle) }) });
    return { before, stress: after, removed: before - after };
  });
};

/**
 * A Driving Test resolved exactly once, by the GM against the LIVE Stress (R2 p.26): the driver's owner, the vehicle's
 * or controller's owner, or the GM may ask (plan R2 #2). Resumable and idempotent (docs/archive/plans/PLAN-karma-writer.md 5): the
 * test is closed to Karma in the one Karma queue FIRST (outside the vehicle queue — never wait while holding it) and
 * ITS total is used; the outcome record `flags.sr2e.drive.<messageId>` and the Stress land in ONE verified update; the
 * resolution card and the system-failure crash prompt are posted from the record, so any repeat click finishes
 * whatever a failure left undone and posts nothing twice.
 */
GM_OPS.drivingResolve = async ({ messageId }, user) => {
  const message = game.messages.get(messageId), st = message?.flags?.sr2e?.drivingTest;
  const vehicle = st && fromUuidSync(st.vehicleUuid);
  if (vehicle?.type !== "vehicle") throw new Error("not a Driving Test");
  if (!mayDrive(user, vehicle, st.driverUuid)) throw new Error(`${user?.name} may not resolve ${vehicle.name}'s Driving Test`);
  const { closeTestForKarma } = await import("./karma.mjs");
  const closed = vehicle.getFlag("sr2e", "drive")?.[messageId] ? null : await closeTestForKarma(st.testMessageId);
  const rec = await enqueueAttack(`vdmg:${vehicle.uuid}`, async () => {
    let r = vehicle.getFlag("sr2e", "drive")?.[messageId];
    if (!r) {
      const { testTotalSuccesses } = await import("./rules/sr2e-rules.mjs");
      const test = closed?.test;
      const successes = test ? testTotalSuccesses(test) : 0;
      const ones = (test?.dice ?? []).filter(d => d.total === 1).length;
      // Rule of One: the 1s against the skill (Pilot); a defaulting driver against the dice rolled (ruling).
      const threshold = st.defaulted ? (test?.dice?.length ?? 0) : st.skill;
      const failed = successes === 0;
      const stress = vehicle.system.stressRating ?? 0;
      const stressRoll = failed ? (await new Roll("2d6").evaluate()).total : null;
      const ruleRoll = ruleOfOne(ones, threshold) ? (await new Roll("1d6").evaluate()).total : null;
      const out = drivingStressOutcome({ failed, stress, body: st.body, ones, skill: threshold, stressRoll, ruleRoll,
        stressTn: (await vehicleQuality(vehicle)).stressTn });
      r = { successes, ones, threshold, failed, stress, stressRoll, ruleRoll, out, crash: !!out.failure, card: "" };
      const upd = { [`flags.sr2e.drive.${messageId}`]: r };
      if (out.addStress) {
        const after = stress + out.addStress;   // adding never meets the permanent floor
        Object.assign(upd, { [`flags.sr2e.vstress.rule1-${messageId}`]: out.addStress, ...stressPatch({ before: stress, after, counter: overheadCounter(vehicle) }) });
      }
      if (!await vehicle.update(upd) || !vehicle.getFlag("sr2e", "drive")?.[messageId]) throw new Error("the Driving Test's outcome was not saved");
      if (out.addStress) import("./vehicle-quality.mjs").then(m => m.hiddenStressPrompt(vehicle, "a Stress Rule of One")).catch(() => {});   // R2 p.84
    }
    if (!r.card) {
      const posted = game.messages.find(m => m.flags?.sr2e?.resolves === messageId)
        ?? await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor: vehicle }), content: drivingCardContent(vehicle, st, r),
          flags: { sr2e: { resolves: messageId, closesTests: [st.testMessageId].filter(Boolean) } } });
      if (posted) await vehicle.update({ [`flags.sr2e.drive.${messageId}.card`]: posted.id });
    }
    return vehicle.getFlag("sr2e", "drive")?.[messageId] ?? r;
  });
  // After leaving the vehicle queue (the follow-up's handler enters it): deterministic id, so a repeat is a no-op.
  if (rec.crash) await postCrashTestDue(vehicle, "suffered a system failure", { ruleset: "rigger2", fid: `drive-${messageId}` });
  return rec;
};

/** The resolution card's text from the outcome record. */
function drivingCardContent(vehicle, st, r) {
  const { successes, ones, threshold, failed, stress, stressRoll, ruleRoll, out } = r;
  const lines = [`${successes} success${successes === 1 ? "" : "es"}, ${ones} one${ones === 1 ? "" : "s"}.`];
  if (failed) lines.push(`Failed: the GM's Stress Test rolls ${stressRoll} against Stress ${stress}${out.failure === "stressTest" ? " — <strong>a system fails</strong>" : ": no effect"}.`);
  if (ruleRoll != null) lines.push(`Stress Rule of One (${ones} ones ≥ ${threshold}${st.defaulted ? ", the dice rolled" : ""}): +${ruleRoll} Stress, now ${stress + ruleRoll}${out.failure === "ruleOfOne" ? ` ≥ 2 × Body ${st.body}: <strong>a system fails</strong>` : ""}.`);
  if (out.failure) lines.push("The GM picks the major system (brakes, steering, transmission…).");
  return `<div class="sr2e-damage-result"><strong>${esc(vehicle.name)}: Driving Test resolved</strong><br>${lines.join("<br>")}</div>`;
}

/* Multi-skill Installation Tests (R2 p.14): one round committed by the GM in the vehicle queue. */

/** Commit one round of an Installation Test; throws when the attempt changed since it was read. */
export function installRound(vehicle, item, args) {
  return gmCall("installRound", { vehicleUuid: vehicle.uuid, itemId: item.id, ...args });
}
GM_OPS.installRound = async ({ vehicleUuid, itemId, prevId = "", fresh, spec, worker, skills, rolls, combine, unit }, user) => {
  const vehicle = fromUuidSync(vehicleUuid);
  if (vehicle?.type !== "vehicle" || !vehicle.items.get(itemId)) throw new Error("no such customization");
  if (!mayCommit(user, vehicle)) throw new Error(`${user?.name} may not work on ${vehicle.name}`);
  return enqueueAttack(`vdmg:${vehicleUuid}`, async () => {
    const item = vehicle.items.get(itemId), c = item?.system.custom ?? {};
    if (!item || c.state !== "parts") throw new Error("it is no longer waiting to be installed");
    if ((c.partialId ?? "") !== prevId) throw new Error("another Installation Test changed this attempt; roll again");
    const passed = fresh ? {} : (c.partial?.[prevId]?.passed ?? {});
    const out = brRound({ skills, passed, rolls, worker });
    const upd = {};
    for (const [k, r] of Object.entries(out.records)) if (!c.brFails?.[k]) upd[`system.custom.brFails.${k}`] = r;
    // Every committed round gets a NEW attempt revision: a client that read the old one is refused (no stale retry).
    if (prevId) upd[`system.custom.partial.-=${prevId}`] = null;
    if (out.complete) {
      const hours = installTime(spec.baseTime, out.results, combine);
      Object.assign(upd, { "system.custom.state": "tested", "system.custom.partialId": "",
        "system.custom.attempt": { id: foundry.utils.randomID(), by: worker, results: out.results, ok: true, hours, unit, spec } });
      await item.update(upd);
      return { ...out, hours };
    }
    if (out.disaster || out.failed) upd["system.custom.partialId"] = "";
    else {
      const id = foundry.utils.randomID(16);
      Object.assign(upd, { "system.custom.partialId": id, [`system.custom.partial.${id}`]: { spec, passed: out.passed } });
    }
    await item.update(upd);
    return out;
  });
};

/* Engine customization (R2 p.120): the secret test, recorded with its Stress in ONE actor update. */

/**
 * The GM's secret Build/Repair Test for a finished engine customization: the installer's skill vs 2 × the Installation
 * TN. Failure → ⌈1D6 ÷ 2⌉ permanent Stress. Keyed by the installation attempt: never rolled twice.
 */
export function engineCheckForInstall(vehicle, item) {
  return gmCall("engineInstall", { vehicleUuid: vehicle.uuid, itemId: item.id });
}
GM_OPS.engineInstall = async ({ vehicleUuid, itemId, legacy = false }, user) => {
  const vehicle = fromUuidSync(vehicleUuid), item = vehicle?.items.get(itemId);
  if (!isEngineCustomization(item)) throw new Error("not an engine customization");
  if (!mayCommit(user, vehicle)) throw new Error(`${user?.name} may not finish work on ${vehicle.name}`);
  const a = item.system.custom?.attempt ?? {};
  if (!a.ok || !a.id) throw new Error("no passed Installation Test");
  const worker = a.by ? fromUuidSync(a.by) : null;
  const skill = a.results?.[0]?.skill ?? "";
  const trained = worker?.items.find(i => i.type === "skill" && i.name.toLowerCase() === skill.toLowerCase() && (i.system.rating ?? 0) > 0);
  const web = trained ? null : worker?._webDefault?.({ name: skill, id: null, system: { rating: 0 } });
  const dice = trained ? trained.system.rating : (web?.dice ?? 1);
  const tn = 2 * (Number(a.spec?.tn) || 0) + (trained ? 0 : (web?.penalty ?? CONFIG.SR2E.defaultingPenalty));
  const { finishProblem } = await import("./vehicle-customize.mjs");
  return recordEngineCheck(vehicle, a.id, { source: item.id, label: `${item.name} (installed by ${worker?.name ?? "?"}, ${skill} ${dice} vs TN ${tn})`, dice, tn,
    // Inside the queue: the finish checks against the live vehicle, then the item is finished with its record. A legacy
    // engine (installed before the checks) is only adjudicated.
    precheck: async () => {
      const live = vehicle.items.get(itemId);   // re-read: a replacement queued ahead may have removed it
      if (!live || live.system.custom?.attempt?.id !== a.id) return `${item.name} is no longer waiting on that installation.`;
      if (legacy && user?.isGM) return null;
      const p = await finishProblem(vehicle, live);
      if (p?.reset) await live.update({ "system.custom.state": "parts", "system.custom.attempt": {} });
      return p?.msg ?? null;
    },
    finalize: legacy ? null : () => finishEngineItem(vehicle, item.id) });
};

async function finishEngineItem(vehicle, itemId) {
  const it = vehicle.items.get(itemId);
  if (it?.system.custom?.state !== "tested") return;
  try { await it.update({ "system.custom.state": "done" }); }
  catch (err) { if (vehicle.items.get(itemId)) throw err; }   // removed meanwhile (a factory engine): nothing to finish
}

/** Resolve a pending Workshop engine check (6 dice vs TN 6, design). */
async function resolveDesignCheck(vehicle, id, pending) {
  await recordEngineCheck(vehicle, id, { source: "design", levels: pending.addedLevels, label: `Workshop engine customization (+${pending.addedLevels} level${pending.addedLevels === 1 ? "" : "s"}, 6 dice vs TN 6)`, dice: 6, tn: 6,
    extra: { [`flags.sr2e.pendingEngineChecks.-=${id}`]: null } });
}

function recordEngineCheck(vehicle, id, { source, levels = null, label, dice, tn, extra = {}, precheck = null, finalize = null }) {
  return enqueueAttack(`vdmg:${vehicle.uuid}`, async () => {
    if (vehicle.getFlag("sr2e", "engineStress")?.[id]) {
      if (Object.keys(extra).length) await vehicle.update(extra);
      await finalize?.();
      return { skipped: true };
    }
    const problem = await precheck?.();
    if (problem) throw new Error(problem);
    const roll = await SR2ESuccessRoll.successTest(Math.max(1, dice), Math.max(2, tn));
    const ok = (roll?.successes ?? 0) > 0;
    const d6 = ok ? 0 : (await new Roll("1d6").evaluate()).total;   // hidden: the result goes to the GM's whisper only
    const points = ok ? 0 : engineFailureStress(d6);
    const before = vehicle.system.stressRating ?? 0;
    await vehicle.update({ ...extra, [`flags.sr2e.engineStress.${id}`]: { source, levels, successes: roll?.successes ?? 0, d6, points, at: Date.now() },
      ...stressPatch({ before, after: before + points, counter: overheadCounter(vehicle) }) });
    await ChatMessage.create({ whisper: ChatMessage.getWhisperRecipients("GM").map(u => u.id), speaker: ChatMessage.getSpeaker({ actor: vehicle }),
      content: `<div class="sr2e-damage-result"><strong>Secret engine check: ${esc(vehicle.name)}</strong> — ${esc(label)}:
        ${roll?.successes ?? 0} success${roll?.successes === 1 ? "" : "es"}. ${ok ? "The engine holds." : `It will fail: +${points} permanent Stress (1D6 = ${d6}, ÷ 2 rounded up; R2 p.120).`}</div>` });
    await finalize?.();
    return { points };
  });
}

/** The GM's pass: pending Workshop checks and engine installs whose record exists but whose item wasn't finalized. */
export async function gmEnginePass(vehicle) {
  if (!isActiveGM() || vehicle?.type !== "vehicle") return;
  for (const [id, p] of Object.entries(vehicle.getFlag("sr2e", "pendingEngineChecks") ?? {})) await resolveDesignCheck(vehicle, id, p);
  const recs = vehicle.getFlag("sr2e", "engineStress") ?? {};
  for (const it of vehicle.items.filter(i => isEngineCustomization(i) && i.system.custom?.state === "tested" && recs[i.system.custom?.attempt?.id])) await finishEngineItem(vehicle, it.id);
}

/** GM: fit a factory-standard engine (R2 p.120): every engine customization goes, and with it the permanent Stress. */
export async function replaceEngine(vehicle) {
  if (!game.user.isGM) return ui.notifications.warn("The GM replaces an engine.");
  const r = await gmCall("replaceEngine", { vehicleUuid: vehicle.uuid });
  if (r?.error) return ui.notifications.warn(r.error);
  return ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor: vehicle }),
    content: `<div class="sr2e-damage-result"><strong>${esc(vehicle.name)} gets a factory-standard engine.</strong> Its engine customizations are gone, and with them ${r.points} permanent Stress (R2 p.120).</div>` });
}
GM_OPS.replaceEngine = async ({ vehicleUuid }, user) => {
  if (!user?.isGM) throw new Error("only a GM replaces an engine");
  const vehicle = fromUuidSync(vehicleUuid);
  if (vehicle?.type !== "vehicle") throw new Error("not a vehicle");
  await gmEnginePass(vehicle);   // no pending check may be skipped
  return enqueueAttack(`vdmg:${vehicle.uuid}`, async () => {
    // Everything read live, here: a second replacement finds nothing left to take off.
    if (Object.keys(vehicle.getFlag("sr2e", "pendingEngineChecks") ?? {}).length) return { error: `${vehicle.name} has an engine check pending; try again.` };
    const items = vehicle.items.filter(isEngineCustomization).map(i => i.id);
    const points = permanentStress(vehicle.getFlag("sr2e", "engineStress") ?? {});
    // Workshop engine levels go through the Workshop's own design maths, so the baked Speed/Acceleration/Load fall back.
    let designUpdate = {};
    const levels = Object.values(vehicle.system.design?.choices?.engineCustom ?? {}).reduce((t, l) => t + (Number(l) || 0), 0);
    if (levels) {
      const { VehicleWorkshop, workshopUpdate } = await import("./apps/vehicle-workshop.mjs");
      const ws = new VehicleWorkshop({ actor: vehicle });
      ws.design.engineCustom = { speed: 0, acceleration: 0, load: 0 };
      const r = ws.result(), ch = ws.tables.chassis[ws.design.chassisKey], pp = ws.tables.powerPlants[ws.design.powerPlantKey];
      if (!ch || !pp || !r.valid) return { error: `${vehicle.name}'s design can't be recomputed without its engine customization: open it in the Workshop.` };
      designUpdate = workshopUpdate(ws.design, r, ch, pp, vehicle.name);
    }
    if (items.length) await vehicle.deleteEmbeddedDocuments("Item", items);
    // A new engine is a new instance (6a.4, Codex 6a r1 #3): its subsystem records go inert and are retired.
    const engineGen = { "flags.sr2e.subsysGen.engine": (Number(vehicle.getFlag("sr2e", "subsysGen")?.engine) || 0) + 1,
      // A new engine ends a dead-engine episode; on a fuel episode it clears the marker — and the whole episode when the
      // tank is no longer empty (refuelled meanwhile; Codex 6a r3 #1).
      ...(vehicle.getFlag("sr2e", "fuelOut")?.cause === "engine" ? { "flags.sr2e.-=fuelOut": null }
        : vehicle.getFlag("sr2e", "fuelOut")?.engineDead
          ? ((vehicle.system.fuelLevel == null || Number(vehicle.system.fuelLevel) > 0) ? { "flags.sr2e.-=fuelOut": null } : { "flags.sr2e.fuelOut.-=engineDead": null })
          : {}) };
    for (const [id, r] of Object.entries(vehicle.getFlag("sr2e", "subsystems") ?? {}))
      if (r?.target?.kind === "builtin" && r.target.id === "engine" && r.state === "active") engineGen[`flags.sr2e.subsystems.${id}.state`] = "retired";
    await vehicle.update({ ...designUpdate, ...engineGen, "flags.sr2e.-=engineStress": null,
      ...stressPatch({ before: vehicle.system.stress ?? 0, after: Math.max(0, (vehicle.system.stress ?? 0) - points), counter: overheadCounter(vehicle) }) });
    return { points };
  });
};

/* Repairs (R2 p.26): a job on the vehicle, every step through the GM queue. */

/** The vehicle's total cost incl. modifications: its cost (design and factory equipment included) + each installed aftermarket purchase once. */
export function vehicleValue(vehicle) {
  let v = Number(vehicle.system.cost) || 0;
  for (const i of vehicle.items) {
    const c = i.system.custom ?? {};
    if (i.type === "vehicle_mod" && c.state === "done" && c.receipt?.id) v += Number(c.receipt.amount) || 0;
  }
  return v;
}

export function repairOp(vehicle, action, data = {}) {
  return gmCall("repair", { vehicleUuid: vehicle.uuid, action, data, jobId: data.jobId ?? null });
}
GM_OPS.repair = async ({ vehicleUuid, action, data, jobId }, user) => {
  const vehicle = fromUuidSync(vehicleUuid);
  if (vehicle?.type !== "vehicle") throw new Error("not a vehicle");
  return enqueueAttack(`vdmg:${vehicleUuid}`, async () => {
    const job = vehicle.getFlag("sr2e", "repairJob") ?? null;
    const repairer = (job?.repairerUuid || data.repairerUuid) ? fromUuidSync(job?.repairerUuid || data.repairerUuid) : null;
    const may = user?.isGM || vehicle.testUserPermission(user, "OWNER") || controllerOf(vehicle)?.testUserPermission(user, "OWNER")
      || repairer?.testUserPermission(user, "OWNER");
    if (!may) throw new Error(`${user?.name} may not repair ${vehicle.name}`);
    if (action !== "quote" && (!job || job.id !== jobId)) return { stale: true };
    const set = (patch) => vehicle.update({ "flags.sr2e.repairJob": { ...job, ...patch } });
    switch (action) {
      case "quote": {
        if (job && job.state !== "done") return { stale: true };
        if (job) await vehicle.update({ "flags.sr2e.-=repairJob": null });
        // A subsystem repair (R2 p.87, optional; 6a.4): a discriminated target, priced from the damaged part.
        if (data.target?.kind === "subsystem") {
          const sq = subsystemRepairQuote(vehicle, data.target.recordId);
          if (sq.refused) throw new Error(sq.refused);
          const nj = { id: foundry.utils.randomID(12), state: "parts", boxes: sq.boxes, tn: sq.tn + vehicleQuality(vehicle).brTn, baseHours: sq.baseHours,
            parts: sq.parts, target: { kind: "subsystem", recordId: data.target.recordId }, label: sq.label,
            availability: vehicle.system.availability ?? "", streetIndex: vehicle.system.streetIndex ?? 1, repairerUuid: data.repairerUuid ?? "", hoursLeft: null, successes: null };
          await vehicle.update({ "flags.sr2e.repairJob": nj });
          return nj;
        }
        const boxes = Math.max(1, Math.min(Number(data.boxes) || 0, vehicle.system.conditionMonitor.value ?? 0));
        const q = repairQuote({ boxes, value: vehicleValue(vehicle) });
        // Quality Factors (R2 p.84–85, optional): Streamlined Layout / Complex Chassis on every Build/Repair Test.
        const nj = { id: foundry.utils.randomID(12), state: "parts", boxes, tn: q.tn + vehicleQuality(vehicle).brTn, baseHours: q.baseHours, parts: q.parts,
          availability: vehicle.system.availability ?? "", streetIndex: vehicle.system.streetIndex ?? 1, repairerUuid: data.repairerUuid ?? "",
          hoursLeft: null, successes: null };
        await vehicle.update({ "flags.sr2e.repairJob": nj });
        return nj;
      }
      case "partsArrived": if (job.state !== "parts") return { stale: true }; await set({ state: "test" }); return { ok: true };
      case "tested": {
        if (job.state !== "test") return { stale: true };
        const s = Math.floor(Number(data.successes) || 0);
        const hours = repairHours(job.baseHours, s);
        if (hours == null) return { failed: true };
        await set({ state: "working", successes: s, hoursLeft: hours, repairerUuid: data.repairerUuid ?? job.repairerUuid });
        return { hours };
      }
      case "interrupt": if (job.state !== "working") return { stale: true }; await set({ state: "paused", hoursLeft: Math.max(0, Number(data.hoursLeft ?? job.hoursLeft) || 0) }); return { ok: true };
      case "resume": if (job.state !== "paused") return { stale: true }; await set({ state: "working" }); return { ok: true };
      case "finish": {
        if (job.state !== "working") return { stale: true };
        const cm = vehicle.system.conditionMonitor;
        // A subsystem job marks THAT record repaired and never touches the main monitor (6a.4).
        if (job.target?.kind === "subsystem") {
          await vehicle.update({ [`flags.sr2e.subsystems.${job.target.recordId}.state`]: "repaired", "flags.sr2e.repairJob": { ...job, state: "done" } });
          return { repaired: job.boxes };
        }
        await vehicle.update({ "system.conditionMonitor.value": Math.max(0, (cm.value ?? 0) - job.boxes), "flags.sr2e.repairJob": { ...job, state: "done" } });
        return { repaired: job.boxes };
      }
      case "cancel": await vehicle.update({ "flags.sr2e.-=repairJob": null }); return { ok: true };
    }
    throw new Error(`unknown repair action ${action}`);
  });
};

// The GM finishes engine checks wherever they're pending: a new or updated vehicle, and everything on load.
globalThis.Hooks?.on("createActor", (a) => gmEnginePass(a));
globalThis.Hooks?.on("updateActor", (a, change) => {
  if (foundry.utils.hasProperty(change, "flags.sr2e.pendingEngineChecks") || foundry.utils.hasProperty(change, "flags.sr2e.engineStress")) gmEnginePass(a);
});
globalThis.Hooks?.once("ready", () => {
  for (const a of game.actors.filter(a => a.type === "vehicle")) gmEnginePass(a);
  // Rigger 2 rules without the Rigger 2 module: the rules work, but vehicles keep their own compendium stats.
  if (game.user.isGM && isRigger2() && !game.modules.get("sr2e-rigger-2")?.active)
    ui.notifications.info("Vehicle ruleset: Rigger 2. The Rigger 2 module isn't active, so vehicles keep their own stats (its Vehicle List supplies the Rigger 2 ones).");
});

/* ── The Rigger 2 Driving Test (R2 p.20–21, p.23, p.26) ──────────────────────────────────────────────────────── */

const hasDatajack = (c) => !!c?.items?.some(i => i.type === "cyberware" && /datajack/i.test(i.name));

/** The modes a driver can use on this vehicle, best first (plan 2a.2). */
export function drivingModes(driver, vehicle) {
  if (!driver) return ["drone"];
  // A networked drone (Part 5a.2): its operator rigs the primary; a secondary or captain-controlled drone runs on its
  // own Pilot (p.65). A remote operator isn't aboard: no datajack or manual controls.
  if (RC.isAffiliated(vehicle)) {
    if (riggedInto(driver, vehicle)) return ["rigged"];
    // Onboard hardwired driving (p.64; 5a.7): the operator aboard a hardwired vehicle, not rigging it, drives it by
    // datajack or manual controls (in a chase: when its entry lists them aboard; outside one the GM's call).
    if (RC.hardwiredTo(vehicle) && RC.networkControllerOf(vehicle) === driver && aboardOrUnknown(driver, vehicle)) {
      const out = hasDatajack(driver) ? ["datajack", "manual"] : ["manual"];
      return [...out, "drone"];
    }
    return ["drone"];
  }
  const out = [];
  if (riggedInto(driver, vehicle) && riggerAdapted(vehicle)) out.push("rigged");
  if (hasDatajack(driver) && (hasWorkingMod(vehicle, "datajack-port") || riggerAdapted(vehicle))) out.push("datajack");
  out.push("manual");
  return out;
}

function aboardOrUnknown(actor, vehicle) {
  const e = findEntry(vehicle.uuid)?.entry;
  return !e || (e.aboard ?? []).includes(actor.uuid);
}

/** The Driving Test dialog; `driver` null = a drone driving itself on its Pilot. */
export async function promptDrivingTest(driver, vehicle, { flight = null } = {}) {
  const modes = drivingModes(driver, vehicle);
  // 5c (R2 p.35–36): an ACV can't climb a significant slope (the GM decides which count) and has its own terrain table;
  // a takeoff/landing (flight = "takeoff" | "landing") uses base TN 3 / 4 and its own modifiers; a rail vehicle's test is
  // the speed change that throws off an attacker's aim.
  const acv = (await import("./vehicle-damage.mjs")).isAcv(vehicle);
  const rail = !!vehicle.getFlag?.("sr2e", "rail");
  const ground = vehicle.system.vehicleType === "ground";
  const offRoadRating = vehicle.system.effectiveHandlingOffRoad;
  const sk = driver ? driver._vehicleSkill(vehicle) : null;
  const poolMax = driver && isPoolClient(driver) ? Math.min(driver.system.dicePools?.control?.value ?? 0, sk.cap) : 0;
  const maxStressDice = driver ? stressDice(99, vehicle.system.effective?.body ?? vehicle.system.body).dice : 0;
  const learnMax = modes.includes("drone") && LP.learningUsable(vehicle) ? LP.learningBalance(vehicle) : 0;
  const ivisMax = modes.includes("drone") ? RC.ivisBalance(vehicle) : 0;
  const sel = (name, opts, v = "") => `<select name="${name}">${opts.map(([k, l]) => `<option value="${k}" ${k === v ? "selected" : ""}>${l}</option>`).join("")}</select>`;
  const label = { rigged: "Rigged (VCR)", datajack: "Datajack (−1)", manual: "Manual", drone: "The drone itself (Pilot)" };
  return foundry.applications.api.DialogV2.prompt({
    window: { title: `Driving Test: ${vehicle.name}` }, rejectClose: false,
    content: `<div style="display:grid;grid-template-columns:1fr 1fr;gap:4px 12px;">
      ${flight ? `<p style="grid-column:1/-1;margin:0;"><strong>${flight === "landing" ? "Landing" : "Takeoff"}</strong> on an unusual surface, in adverse weather or in combat (Rigger 2 p.36): base TN ${flight === "landing" ? 4 : 3} in place of Handling.</p>
        <div class="form-group"><label>Cross winds:</label>${sel("winds", [["", "None"], ["cross", "Cross winds (+2)"], ["heavy", "Heavy cross winds (+3)"]])}</div>
        <label style="font-size:12px;" title="Not a smooth but irregular surface such as a carrier deck, calm water or asphalt"><input type="checkbox" name="rough"> Rough or uneven surface (+1; 6L to the aircraft)</label>
        ${flight === "landing" ? `<label style="font-size:12px;"><input type="checkbox" name="crashNet"> Crash net (−1)</label>
          <label style="font-size:12px;" title="Only an aircraft with a tailhook can use an arrestor cable"><input type="checkbox" name="arrestor"> Arrestor cable, with a tailhook (−1)</label>` : ""}` : ""}
      ${rail ? `<p style="grid-column:1/-1;margin:0;font-size:12px;">A rail vehicle can't steer: this test is speeding up or slowing down — throwing off an attacker's aim or maneuver (Rigger 2 p.36). Use the highest Handling among the train's powered engines.</p>` : ""}
      ${acv ? `<label style="grid-column:1/-1;font-size:12px;" title="ACVs slide down any significant slope (Rigger 2 p.35); the GM decides which slopes count"><input type="checkbox" name="slope"> The route climbs or crosses a significant slope</label>
        <p style="grid-column:1/-1;margin:0;font-size:10px;color:#aaa1c0;">ACV terrain (p.35): Open — flat areas, calm or slightly choppy water, swamps and marshes; Normal — scattered moderate obstacles, brush, creek beds, mild slopes; Restricted — suburban streets, winding roads, hills, woods; Tight — urban settings, badlands, dense woods, stormy seas.</p>` : ""}
      <div class="form-group"><label>Control:</label>${sel("mode", modes.map(m => [m, label[m]]))}</div>
      <div class="form-group"><label>Terrain:</label>${sel("terrain", [["open", "Open (−1)"], ["normal", "Normal"], ["restricted", "Restricted (+1)"], ["tight", "Tight (+3)"]], "normal")}</div>
      <div class="form-group"><label>Situation:</label>${sel("situation", [["", "—"], ["calm", "Non-stressful (−1)"], ["stress", "Stressful (+3)"]])}</div>
      <div class="form-group"><label>Weather:</label>${sel("weather", [["", "Normal"], ["bad", "Bad (+2)"], ["terrible", "Terrible (+4)"]])}</div>
      <div class="form-group"><label>Size of type:</label>${sel("size", [["", "Normal"], ["large", "Large (+2)"], ["veryLarge", "Very large (+3)"]])}</div>
      <div class="form-group"><label>Other mod:</label><input type="number" name="otherMod" value="0" style="width:52px;"></div>
      <label style="font-size:12px;"><input type="checkbox" name="unfamiliar"> Unfamiliar vehicle (+1)</label>
      <label style="font-size:12px;"><input type="checkbox" name="combat"> During combat (+2)</label>
      ${ground ? `<label style="font-size:12px;"><input type="checkbox" name="offRoad"> Off-road</label>
        ${offRoadRating == null ? `<div class="form-group"><label>Off-road Handling:</label><input type="number" name="offRoadHandling" placeholder="GM" style="width:52px;"></div>` : "<span></span>"}` : ""}
      ${driver?.qualityValues()["vehicle-empathy"] ? `<label style="font-size:12px;" title="Vehicle Empathy (Rigger 2 p.16): Handling −1 in physical contact — manual controls, or jacked into this vehicle itself; never rigging a drone remotely"><input type="checkbox" name="contact" checked> In physical contact (Empathy)</label>` : ""}
      ${poolMax ? `<div class="form-group"><label>Control Pool (rigged, max ${poolMax}):</label><input type="number" name="control" value="0" min="0" max="${poolMax}" style="width:52px;"></div>` : ""}
      ${learnMax ? `<div class="form-group"><label title="The drone's own test only (Rigger 2 p.67)">Learning Pool (the drone itself, max ${learnMax}):</label><input type="number" name="learning" value="0" min="0" max="${learnMax}" style="width:52px;"></div>
        ${vehicle.system.learningPool?.scope ? `<label style="font-size:12px;"><input type="checkbox" name="inScope"> This test is within “${esc(vehicle.system.learningPool.scope)}” (the GM may veto)</label>` : ""}` : ""}
      ${ivisMax ? `<div class="form-group"><label title="The group's shared pool; the drone's own test only (Rigger 2 p.67)">IVIS Pool (max ${ivisMax}):</label><input type="number" name="ivis" value="0" min="0" max="${ivisMax}" style="width:52px;"></div>` : ""}
      ${maxStressDice ? `<div class="form-group"><label>Push it: +dice (2 Stress each, max ${maxStressDice}):</label><input type="number" name="stressDice" value="0" min="0" max="${maxStressDice}" style="width:52px;"></div>` : ""}
      <p style="grid-column:1/-1;font-size:10px;color:#aaa1c0;margin:4px 0 0;">Rigger 2 p.20–21: Handling + the Driving Test Modifiers Table; the vehicle's Autonav adds dice.
        Control Pool dice here can't resist damage. A failed test or many 1s can cost Stress (p.26).</p></div>`,
    ok: { label: "Roll", callback: (ev, b) => {
      const e = b.form.elements;
      return { mode: e.mode.value, terrain: e.terrain.value, situation: e.situation.value, weather: e.weather.value, size: e.size.value,
        otherMod: parseInt(e.otherMod.value) || 0, unfamiliar: e.unfamiliar.checked, combat: e.combat.checked, offRoad: !!e.offRoad?.checked,
        offRoadHandling: e.offRoadHandling?.value === "" || e.offRoadHandling == null ? null : parseInt(e.offRoadHandling.value),
        contact: e.contact ? e.contact.checked : true,
        control: parseInt(e.control?.value) || 0, stressDice: parseInt(e.stressDice?.value) || 0,
        learning: parseInt(e.learning?.value) || 0, inScope: !!e.inScope?.checked, ivis: parseInt(e.ivis?.value) || 0,
        slope: !!e.slope?.checked,
        ...(flight ? { flight, winds: e.winds.value, rough: !!e.rough?.checked, crashNet: !!e.crashNet?.checked, arrestor: !!e.arrestor?.checked } : {}) };
    } }
  });
}

/** Roll a Driving Test (R2 p.20). Stress bought for dice is committed before the roll; Resolve applies the rest. */
export async function rollDrivingTest(driver, vehicle, o) {
  if (!o) return null;
  const sys = vehicle.system;
  // The drone's own Pilot: no driver, or an operator commanding a secondary / captain-controlled drone (Part 5a.2: Pilot
  // replaces the skill; no Combat, Control or Task Pool).
  const drone = !driver || o.mode === "drone";
  const sk = drone ? { key: null, dice: sys.effective?.pilot ?? sys.pilot ?? 0, penalty: 0, cap: 0, note: " (Pilot)" } : driver._vehicleSkill(vehicle, { mode: o.mode });
  // Vehicle Empathy (p.16): physical contact = manual controls or jacked into this vehicle; rigging a drone never is.
  const empathy = !drone && !!driver.qualityValues()["vehicle-empathy"] && o.contact !== false
    && (o.mode !== "rigged" || sys.vehicleType !== "drone");
  if (drone && !(sk.dice > 0)) return ui.notifications.warn(`${vehicle.name} has no Pilot rating to drive itself.`);
  if (RC.sitsOut(vehicle) && !game.user.isGM) return ui.notifications.warn(`${vehicle.name}: ${RC.SIT_OUT}`);
  if (!driver && controllerOf(vehicle)) return ui.notifications.warn(`${vehicle.name} is under ${controllerOf(vehicle).name}'s control: the rigger drives it.`);
  if (o.slope && (await import("./vehicle-damage.mjs")).isAcv(vehicle))
    return ui.notifications.warn(`${vehicle.name} is an air-cushion vehicle: it can't climb or cross a significant slope — it slides down it (Rigger 2 p.35).`);
  // A takeoff/landing (R2 p.36): base TN 3 / 4 in place of Handling, + its own modifiers (the aircraft's L/T profile).
  const fl = o.flight ? takeoffLanding({ landing: o.flight === "landing", winds: o.winds, rough: o.rough, crashNet: o.crashNet,
    arrestor: o.arrestor, tailhook: o.arrestor, profile: ltProfileOf(sys.ltProfile) }) : null;
  const handling = fl ? fl.base : o.offRoad ? (sys.effectiveHandlingOffRoad ?? o.offRoadHandling) : sys.effectiveHandling;
  if (handling == null || !Number.isFinite(handling)) return ui.notifications.warn(`${vehicle.name} has no off-road Handling: enter the GM's rating.`);
  const { tn: dtn, parts } = drivingTN({ handling, unfamiliar: o.unfamiliar, situation: o.situation, size: o.size, weather: o.weather,
    terrain: o.terrain, combat: o.combat, mode: o.mode, vcr: driver?.system.vehicleControlRig ?? 0, damageMod: sys.damageTnMod ?? 0,
    empathy: empathy && !fl,   // Empathy lowers Handling (p.16); a takeoff/landing's base TN replaces Handling (5c review #1)
    otherMod: (o.otherMod ?? 0) + sk.penalty + guidanceDrivingMod(vehicle)    // continuous missile lock +2 (R2 p.59)
      + (drone ? EWM.droneTestMod(vehicle) : 0) });
  let tn = dtn;
  if (fl) {   // each Takeoff and Landing Modifier is its own line; the base replaces Handling
    parts[0][0] = o.flight === "landing" ? "Landing base TN" : "Takeoff base TN";
    parts.push(...fl.parts);
    tn = Math.max(2, parts.reduce((t, [, m]) => t + m, 0));
  }                             // meaconing on its network (R2 p.70; 5b.3)
  const autonav = Math.max(0, sys.effective?.autonav ?? sys.autonav ?? 0);
  const paid = o.mode === "rigged" && driver ? await driver._payControl(o.control, sk.cap) : 0;
  const push = drone ? { dice: 0, stress: 0 } : stressDice(o.stressDice, sys.effective?.body ?? sys.body);
  if (push.stress) {
    await adjustStress(vehicle, push.stress, { reason: "extra Driving Test dice", driverUuid: driver?.uuid ?? "" });
    (await import("./vehicle-quality.mjs")).hiddenStressPrompt(vehicle, "pushed with Stress dice").catch(() => {});   // R2 p.84
  }
  const roller = drone ? vehicle : driver;   // a drone's own test carries none of its operator's modifiers (5.0 droneCtx)
  // The drone's Learning Pool (p.67; 5a.4): its own test only; a scoped pool only on a declared in-scope test.
  const scope = sys.learningPool?.scope ?? "";
  const learn = drone && o.learning > 0 && (!scope || o.inScope) ? await LP.spendLearning(vehicle, o.learning, { scope }) : { n: 0 };
  const ivis = drone && o.ivis > 0 ? await gmCall("rcIvisSpend", { vehicleUuid: vehicle.uuid, n: o.ivis }) : { n: 0 };
  // A robot's Threat Rating: permanent extra dice on its own tests, as an NPC's (R2 p.67; core p.187). The GM sets 0 to waive.
  const threat = drone && sys.isRobot ? Math.max(0, sys.threatRating ?? 0) : 0;
  const label = `${vehicle.name}: ${fl ? (o.flight === "landing" ? "Landing" : "Takeoff") : "Driving"} Test (${parts.map(([n, m], i) => `${n} ${m > 0 && i > 0 ? "+" : ""}${m}`).join(", ")})${sk.note ?? ""}`
    + `${autonav ? `, +${autonav} Autonav` : ""}${push.dice ? `, +${push.dice} pushed (${push.stress} Stress)` : ""}`;
  // A simsense interface (datajack, rig) is an electronic device: Computer Illiterate (p.15).
  const res = await roller.rollSuccessTest(sk.dice + autonav + push.dice + learn.n + ivis.n + threat, tn, { label: label + (learn.n ? `, +${learn.n} Learning Pool${scope ? ` (declared: ${scope})` : ""}` : "")
    + (ivis.n ? `, +${ivis.n} IVIS Pool` : "") + (threat ? `, +${threat} Threat` : ""),
    paidPoolDice: paid ? { control: paid } : undefined,
    ...(learn.n ? { flags: { sr2e: { learningSpend: { vehicleUuid: vehicle.uuid, eventId: learn.eventId, n: learn.n, scope } } } } : {}),
    tnContext: { kind: "skill", key: sk.key ?? "", skillCategory: "active", electronic: o.mode === "rigged" || o.mode === "datajack" },
  });
  if (!res) return null;
  // A takeoff or landing on a rough, uneven surface (R2 p.36): the aircraft resists 6L, whatever the test's result —
  // one impact crash record (no occupants), resolved by the crash flow.
  if (fl?.roughDamage) await gmCall("vfollowCrash", { vehicleUuid: vehicle.uuid, kind: "impact", why: `${o.flight === "landing" ? "lands" : "takes off"} on a rough surface`,
    speed: null, ruleset: "rigger2", fid: `rough-${res.testMessageId}`, impact: { ...fl.roughDamage, source: "landing", stop: false, noOccupants: true } })
    .catch(err => ui.notifications.warn(`The rough-surface damage couldn't be opened: ${err.message}`));
  const st = { vehicleUuid: vehicle.uuid, driverUuid: driver?.uuid ?? "", testMessageId: res.testMessageId ?? "", skill: sk.dice, defaulted: !drone && !!sk.defaulted, body: sys.effective?.body ?? sys.body ?? 0, resolved: false };
  await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor: roller }), flags: { sr2e: { drivingTest: st } },
    content: `<div class="sr2e-damage-result"><strong>${esc(vehicle.name)}: Driving Test</strong> — spend Karma first if you will, then Resolve.
      <div class="sr2e-karma-actions"><button type="button" class="sr2e-resist-btn sr2e-driving-resolve-btn">✔ Resolve (Stress, R2 p.26)</button></div></div>` });
  return res;
}

/** Resolve a Driving Test card: every click goes to the GM's idempotent op, which finishes anything left undone. */
export async function resolveDrivingTest(message) {
  const st = message.getFlag("sr2e", "drivingTest");
  if (!st || !fromUuidSync(st.vehicleUuid)) return ui.notifications.warn("That Driving Test's vehicle is gone.");
  let r;
  try { r = await gmCall("drivingResolve", { messageId: message.id }); }
  catch (err) { return ui.notifications.warn(`That Driving Test can't be resolved: ${err.message}`); }
  return r?.out;
}

/** The GM's Stress Test (R2 p.26): 2D6 against the Stress Rating, "any time the vehicle is running". */
export async function gmStressTest(vehicle) {
  if (!game.user.isGM) return ui.notifications.warn("The GM makes Stress Tests.");
  const stress = vehicle.system.stressRating ?? 0;
  const roll = (await new Roll("2d6").evaluate()).total;
  const q = (await vehicleQuality(vehicle)).stressTn;   // Ruggedness / Fragility (p.84)
  const fails = roll < stress + q;
  await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor: vehicle }), content: `<div class="sr2e-damage-result"><strong>${esc(vehicle.name)}: Stress Test</strong>
    2D6 = ${roll} against Stress ${stress}${q ? ` (${q > 0 ? "+" : ""}${q} Quality Factors, p.84)` : ""}: ${fails ? "<strong>a major system fails</strong> (GM's pick)" : "no failure"} (R2 p.26).</div>` });
  if (fails) await postCrashTestDue(vehicle, "suffered a system failure", { ruleset: "rigger2" });
  return { roll, fails };
}

/* ── Sheet flows (Rigger 2 only) ──────────────────────────────────────────────────────────────────────────────── */

/** The vehicle's Build/Repair skill name (car/bike → Ground Vehicles (B/R), boats, aircraft). */
export async function brSkillFor(vehicle) {
  const { customizeContext } = await import("./vehicle-customize.mjs");
  const { installSkills } = await import("./rules/vehicle-custom.mjs");
  return installSkills(["vehicleBR"], customizeContext(vehicle).traits)[0];
}

/** What a mechanic charges for the work (R2 p.19), quoted on the card; parts are separate. Days = 8-hour working days. */
export function labourQuote(time, unit = "hours") {
  const hours = (Number(time) || 0) * (unit === "days" ? 8 : 1);
  const f = (l) => mechanicLabour(l, hours).cost.toLocaleString();
  return `<br><em>Mechanic labour (R2 p.19), ${hours} h at 8 h a day, 5 days a week: Level 1 ${f(1)}¥ (plus the contact fee; faster = overtime at ×1.5), Level 2 ${f(2)}¥, Level 3 ${f(3)}¥ (or free, the GM's call).</em>`;
}

/** Pick a character the user owns to do the work. */
async function pickWorker(title, extra = "") {
  const workers = game.actors.filter(a => a.type === "character" && a.isOwner);
  if (!workers.length) { ui.notifications.warn("You need a character to do the work."); return null; }
  return foundry.applications.api.DialogV2.prompt({ window: { title }, rejectClose: false,
    content: `<div class="form-group"><label>Who does the work?</label><select name="worker">${workers.map(a => `<option value="${a.uuid}">${esc(a.name)}</option>`).join("")}</select></div>${extra}`,
    ok: { label: "Roll", callback: (ev, b) => ({ worker: fromUuidSync(b.form.elements.worker.value), elements: b.form.elements }) } });
}

/** +1 Stress for pushing past the Speed Rating (R2 p.22, p.25). */
export async function exceedSpeed(vehicle) {
  const { rating, max } = r2SpeedOf(vehicle);
  const r = await adjustStress(vehicle, 1, { reason: "past its Speed Rating" });
  return ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor: vehicle }), content: `<div class="sr2e-damage-result">${esc(vehicle.name)} goes past its Speed Rating ${rating} (at most ${max}): +1 Stress, now ${r?.stress ?? "?"} (R2 p.25).</div>` });
}

/** Maintenance overhaul (R2 p.26): in a Vehicle Facility; B/R vs Stress + 4; 2 successes a point. */
export async function overhaulFlow(vehicle) {
  const stress = vehicle.system.stressRating ?? 0, permanent = vehicle.system.stressPermanent ?? 0;
  if (stress <= Math.max(1, permanent)) return ui.notifications.info(`${vehicle.name}'s Stress (${stress}) can't come down any further${permanent ? ` (${permanent} is permanent)` : ""}.`);
  const skill = await brSkillFor(vehicle);
  const f = await pickWorker(`Overhaul ${vehicle.name}`, `<label style="font-size:12px;"><input type="checkbox" name="facility"> In a Vehicle Facility (SRII p.244, p.259)</label>
    <p style="font-size:10px;color:#aaa1c0;">${esc(skill)} against Stress ${stress} + 4 = ${stress + 4}; every 2 successes remove 1 (never below 1, never the permanent ${permanent}); parts 50¥ a point.</p>`);
  if (!f?.worker) return;
  if (!f.elements.facility.checked) return ui.notifications.warn("A maintenance overhaul needs a Vehicle Facility (R2 p.26).");
  const qb = vehicleQuality(vehicle).brTn;   // Streamlined Layout −1 / Complex Chassis +2 (R2 p.84–85, optional)
  const res = await f.worker.rollNamedSkill(skill, stress + 4 + qb, { label: `${skill}: overhauling ${vehicle.name}${qb ? ` (Quality Factors ${qb > 0 ? "+" : ""}${qb})` : ""}` });
  if (!res) return;
  const o = await adjustStress(vehicle, 0, { eventId: `overhaul-${res.testMessageId ?? foundry.utils.randomID(8)}`, reason: "overhaul", overhaulSuccesses: res.successes ?? 0 });
  const removed = o?.removed ?? 0;
  return ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor: f.worker }), content: `<div class="sr2e-damage-result"><strong>${esc(vehicle.name)} overhauled</strong>:
    ${removed ? `−${removed} Stress (now ${o.stress}); parts ${(removed * 50).toLocaleString()}¥` : "no Stress removed"} (R2 p.26).</div>` });
}

/** Repairs (R2 p.26), one step per click by the job's state. */
export async function repairFlow(vehicle) {
  const job = vehicle.getFlag("sr2e", "repairJob");
  const say = (html) => ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor: vehicle }), content: `<div class="sr2e-damage-result">${html}</div>` });
  const dmg = vehicle.system.conditionMonitor.value ?? 0;
  if (!job || job.state === "done") {
    // Repairable subsystem damage (R2 p.87, optional): not Deadly (replace), never an Armor-Defeating Hit.
    const SS = r2Option("r2Subsystems") ? await import("./rules/vehicle-subsystem-rules.mjs") : null;
    const subs = SS ? Object.entries(SS.subsystemsOf(vehicle)).filter(([, r]) => SS.recordLive(vehicle, r) && r.level !== "D" && r.key !== "armor") : [];
    if (!dmg && !subs.length) return ui.notifications.info(`${vehicle.name} isn't damaged.`);
    const workers = game.actors.filter(a => a.type === "character" && a.isOwner);
    const f = await foundry.applications.api.DialogV2.prompt({ window: { title: `Repair ${vehicle.name}` }, rejectClose: false,
      content: `${subs.length ? `<div class="form-group"><label>Repair:</label><select name="what"><option value="">${dmg ? "the vehicle's damage" : "—"}</option>
          ${subs.map(([id, r]) => `<option value="${id}">${esc(r.label)} (${r.level})</option>`).join("")}</select></div>` : ""}
        <div class="form-group"><label>Boxes to repair:</label><input type="number" name="boxes" value="${dmg}" min="1" max="${dmg}" style="width:52px;"></div>
        <div class="form-group"><label>Repairer:</label><select name="worker"><option value="">(decide later)</option>${workers.map(a => `<option value="${a.uuid}">${esc(a.name)}</option>`).join("")}</select></div>`,
      ok: { label: "Quote", callback: (ev, b) => ({ boxes: parseInt(b.form.elements.boxes.value) || 0, repairerUuid: b.form.elements.worker.value,
        ...(b.form.elements.what?.value ? { target: { kind: "subsystem", recordId: b.form.elements.what.value } } : {}) }) } });
    if (!f) return;
    if (f.target) {
      const q = await repairOp(vehicle, "quote", f).catch(err => ui.notifications.warn(`SR2E | ${err.message}`));
      if (!q || q.stale) return;
      return say(`<strong>Repair quoted: ${esc(vehicle.name)} — ${esc(q.label)}</strong>: TN ${q.tn}, ${q.baseHours} hours base; parts ${q.parts.toLocaleString()}¥
        (Rigger 2 p.87). The repair can't start until the parts arrive.`);
    }
    const q = await repairOp(vehicle, "quote", f);
    if (q?.stale) return ui.notifications.warn("A repair is already under way.");
    return say(`<strong>Repair quoted: ${esc(vehicle.name)}</strong>, ${q.boxes} box${q.boxes === 1 ? "" : "es"}: TN ${q.tn}, ${q.baseHours} hours base;
      parts ${q.parts.toLocaleString()}¥ (Availability ${esc(q.availability || "as the vehicle")}, Street Index ${q.streetIndex}; acquired with Vehicle B/R).
      The repair can't start until the parts arrive (R2 p.26).`);
  }
  if (job.state === "parts") {
    const ok = await foundry.applications.api.DialogV2.confirm({ window: { title: "Parts arrived?" }, content: `<p>Have the parts for ${esc(vehicle.name)} arrived (${job.parts.toLocaleString()}¥)?</p>` });
    if (ok) { await repairOp(vehicle, "partsArrived", { jobId: job.id }); return say(`Parts for ${esc(vehicle.name)} are in: the repair can start.`); }
    return;
  }
  if (job.state === "test") {
    const skill = await brSkillFor(vehicle);
    const f = await pickWorker(`Repair ${vehicle.name}`, `<p style="font-size:10px;color:#aaa1c0;">${esc(skill)} against TN ${job.tn}.</p>`);
    if (!f?.worker) return;
    const res = await f.worker.rollNamedSkill(skill, job.tn, { label: `${skill}: repairing ${vehicle.name}` });
    if (!res) return;
    const r = await repairOp(vehicle, "tested", { jobId: job.id, successes: res.successes ?? 0, repairerUuid: f.worker.uuid });
    return say(r?.failed ? `No success: the repair of ${esc(vehicle.name)} doesn't get anywhere; try again.`
      : `${esc(vehicle.name)} is in the shop for <strong>${r.hours} hours</strong> (${job.baseHours} ÷ ${res.successes}); it can't be used meanwhile. Finish it when the time has passed.${labourQuote(r.hours)}`);
  }
  const choice = await foundry.applications.api.DialogV2.wait({ window: { title: `Repair: ${vehicle.name}` }, rejectClose: false,
    content: `<p>${job.state === "working" ? `In the shop: ${job.hoursLeft} hours of work.` : `Taken back mid-repair: ${job.hoursLeft} hours left.`}</p>`,
    buttons: job.state === "working"
      ? [{ action: "finish", label: "Finish (time has passed)", default: true }, { action: "interrupt", label: "Take it back (1 h to make it run)" }, { action: "cancel", label: "Close" }]
      : [{ action: "resume", label: "Resume the repair", default: true }, { action: "cancel", label: "Close" }] });
  if (choice === "finish") { const r = await repairOp(vehicle, "finish", { jobId: job.id }); if (r?.repaired) return say(`${esc(vehicle.name)} is repaired: ${r.repaired} box${r.repaired === 1 ? "" : "es"} off.`); }
  if (choice === "interrupt") {
    const left = await foundry.applications.api.DialogV2.prompt({ window: { title: "Hours left" }, rejectClose: false,
      content: `<div class="form-group"><label>Hours of work left:</label><input type="number" name="h" value="${job.hoursLeft}" min="0" style="width:64px;"></div>`,
      ok: { callback: (ev, b) => parseFloat(b.form.elements.h.value) } });
    if (left == null) return;
    await repairOp(vehicle, "interrupt", { jobId: job.id, hoursLeft: left });
    return say(`${esc(vehicle.name)} is taken out of the shop mid-repair (an extra hour to make it run, not counted; ${left} hours left).`);
  }
  if (choice === "resume") { await repairOp(vehicle, "resume", { jobId: job.id }); return say(`${esc(vehicle.name)} goes back into the shop.`); }
}

/** GM: the secret check for engine customizations installed before 0.147.0 (no record yet). */
export async function adjudicateLegacyEngines(vehicle) {
  if (!game.user.isGM) return;
  const recs = vehicle.getFlag("sr2e", "engineStress") ?? {};
  for (const it of legacyEngines(vehicle, recs)) {
    const a = it.system.custom?.attempt;
    if (a?.ok && a.id) await GM_OPS.engineInstall({ vehicleUuid: vehicle.uuid, itemId: it.id, legacy: true }, game.user);
    else await recordEngineCheck(vehicle, `legacy-${it.id}`, { source: it.id, label: `${it.name} (no installation record: 6 dice vs TN 6)`, dice: 6, tn: 6,
      precheck: () => vehicle.items.get(it.id) ? null : `${it.name} is gone.` });
  }
}
/** Engine customizations working without an engine record (installed before the checks existed). Factory engines are standard. */
export function legacyEngines(vehicle, recs = vehicle.getFlag("sr2e", "engineStress") ?? {}) {
  return vehicle.items.filter(i => isEngineCustomization(i) && ["", "done"].includes(i.system.custom?.state ?? "")
    && !recs[i.system.custom?.attempt?.id] && !recs[`legacy-${i.id}`] && !i.getFlag("sr2e", "designMod"));
}

/** The Rigger 2 panel's context for a vehicle (null under the core rules). */
export function r2Context(vehicle) {
  if (!isRigger2()) return null;
  const job = vehicle.getFlag("sr2e", "repairJob");
  const sp = r2SpeedOf(vehicle);
  return { stress: vehicle.system.stressRating ?? 0, permanent: vehicle.system.stressPermanent ?? 0, speed: sp.rating, maxSpeed: sp.max, kph: Math.round(sp.rating * 1.2),
    drone: vehicle.system.vehicleType === "drone" && !controllerOf(vehicle), isGM: game.user.isGM,
    repair: job && job.state !== "done" ? { parts: "waiting for parts", test: "parts in: roll the repair", working: `in the shop (${job.hoursLeft} h)`, paused: `taken back (${job.hoursLeft} h left)` }[job.state] : null,
    legacyEngine: game.user.isGM && legacyEngines(vehicle).length > 0,
    engine: game.user.isGM && (vehicle.items.some(isEngineCustomization) || (vehicle.system.stressPermanent ?? 0) > 0),
    // Special operations (5c, R2 p.33–36): arms, legs (walking / running), aircraft takeoff and landing.
    arms: (vehicle.system.effective?.arms ?? []).map(a => `${a.name} (Strength ${a.strength})`).join(", "),
    legs: hasLegs(vehicle) ? { walk: sp.rating, run: legsRunning(sp.rating) } : null,
    flight: ["aircraft", "rotor", "vectored_thrust"].includes(vehicle.system.vehicleType),
    rail: !!vehicle.getFlag("sr2e", "rail") };
}

/**
 * A subsystem repair quote (R2 p.87): parts = damage boxes × .05 × the part's Parts Cost (engine: 40 % of the original
 * cost + engine customization spending, R6-3; fuel tank × .9 and Body × .6 of the original cost; target acquisition:
 * ½ the sensors' Parts Cost); TN by the level's boxes (the standard repair TN); base time = the part's installation
 * time when known, else the standard repair time. Deadly parts are replaced; Armor-Defeating Hits never repaired.
 */
export function subsystemRepairQuote(vehicle, recordId) {
  const r = vehicle.getFlag("sr2e", "subsystems")?.[recordId];
  if (!r || r.state !== "active") return { refused: "no such damage" };
  if (r.level === "D") return { refused: `${r.label} is destroyed: replace it (Rigger 2 p.86)` };
  if (r.key === "armor") return { refused: "armor lost to an Armor-Defeating Hit is gone for good: replace the armor (Rigger 2 p.87)" };
  const boxes = { L: 1, M: 3, S: 6 }[r.level];
  const original = Number(vehicle.system.cost) || 0;
  const engineCustom = vehicle.items.filter(i => i.type === "vehicle_mod" && i.system.modKey === "engine-customization")
    .reduce((t, i) => t + (Number(i.system.custom?.receipt?.amount ?? i.system.cost) || 0), 0);
  const item = r.target.kind === "item" ? vehicle.items.get(r.target.id) : null;
  const sensorCost = Number(vehicle.items.find(i => i.type === "vehicle_mod" && i.system.modKey === "sensors")?.system.cost) || 0;
  const base = r.key === "engine" ? 0.4 * (original + engineCustom) : r.key === "fuelTank" ? original * 0.9 : r.key === "body" ? original * 0.6
    : r.key === "targetAcquisition" ? sensorCost / 2 : Number(item?.system.cost) || 0;
  const q = repairQuote({ boxes, value: 0 });
  const install = Number(item?.system.custom?.baseTime) || null;
  return { boxes, tn: q.tn, baseHours: install ?? q.baseHours, parts: Math.round(boxes * 0.05 * base), label: r.label };
}

