/**
 * Rigger 2 remote-control networks (R2 p.62–67; docs/archive/plans/PLAN-vehicles-phase2.md Part 5.0 / 5a). Under the Rigger 2 ruleset only.
 *   - A network = a deck item (rule `rc-deck`) + its record `flags.sr2e.rcNet = { rev, operator, connection: { state, gen },
 *     subscribers: [vehicleUuid], affiliated: { <vKey>: { since, hardwired } }, primary, standingOrders, … }`.
 *   - ONE control truth: an affiliated, reachable vehicle of a CONNECTED network is controlled by that network's operator
 *     (`controllerOf` in vehicle-play.mjs asks `networkControllerOf` first). Affiliation and Part 1 crew control exclude
 *     each other both ways.
 *   - Every write runs on the active GM in the world-wide queue `rc-control` (Part 1's `vehicle-control` op shares it);
 *     each op writes ONE deck update and bumps `rev`.
 */
import { gmOp, gmCall, followId } from "./vehicle-play.mjs";
import { enqueueAttack, setPhaseOwner } from "./engagement.mjs";
import { isRigger2, r2Option } from "./vehicle-mode.mjs";
import { preprogramCost, preprogramTnRefusal } from "./rules/vehicle-advanced-rules.mjs";
import { carrierLostOf, backupRefusal, droneCarrierLost } from "./rules/ew-rules.mjs";
import { rcRuleOf, deckLimits, networkCapable, droneMode, poolBalance, ccssMode, ccssComponentRefusal } from "./rules/drone-rules.mjs";
import { baseFlux, fluxRange } from "./rules/vehicle-sensor-rules.mjs";
import { computerSkillOf } from "./data/actor-data.mjs";

const RC = "rc-control";
/**
 * Interference contests (5b.4, module/ew-contest.mjs) hook in here without an import cycle: `view(deck)` is the
 * network as the contest journal last COMMITTED it (while a step is unapplied), `recover()` re-applies unapplied journal
 * steps, `onControlChange(deck, kind)` resolves contests when a deck's control changes.
 */
let CONTEST = null;
export function setContestHooks(h) { CONTEST = h; invalidate(); }
/** Every network op runs in `rc-control`, after any pending contest recovery (5b.4: dependent actions wait for it). */
export const rcQueue = (fn) => enqueueAttack(RC, async () => {
  if (CONTEST?.recover && game.users.activeGM?.isSelf) await CONTEST.recover();
  return fn();
});
/** The network record control reads use: the contest journal's committed state while one of its steps is unapplied. */
export const viewNet = (deck) => (CONTEST?.view ? CONTEST.view(deck) : netOf(deck));
export const vKey = (uuid) => followId(uuid);
export const netOf = (deck) => deck?.flags?.sr2e?.rcNet ?? null;
export const isRcDeck = (item) => isCcss(item) || rcRuleOf(item) === "rc-deck";
/** A closed-circuit simsense security system (R2 p.77–80; 5d): its own deck, a HARDWIRED network (no radio, p.79). */
export const isCcss = (item) => item?.type === "ccss";
export const CCSS_HARDWIRED = "a security system (CCSS) is hardwired: no Signal Interception or MIJI against it (Rigger 2 p.79)";
const num = (n) => Number(n) || 0;

/* ── The index (5.0): every deck with a record, by affiliated vehicle and by operator ─────────────────────────────── */

let INDEX = null;
const invalidate = () => { INDEX = null; };
export const invalidateIndex = invalidate;
function allActors() {
  const out = [...(game.actors ?? [])];
  for (const s of game.scenes ?? []) for (const t of s.tokens) if (!t.actorLink && t.actor) out.push(t.actor);
  return out;
}
/** `{ byVehicle: Map<vKey, deck>, byOperator: Map<actorUuid, deck[]>, decks: deck[] }`, rebuilt lazily after any change. */
export function rcIndex() {
  if (INDEX) return INDEX;
  const byVehicle = new Map(), byOperator = new Map(), decks = [];
  for (const a of allActors()) for (const i of a.items ?? []) {
    const net = netOf(i);
    if (!net || !isRcDeck(i)) continue;
    decks.push(i);
    for (const k of Object.keys(net.affiliated ?? {})) {
      // At most one network per vehicle: the earlier `since` wins (an imported duplicate is reported by the GM pass).
      const prior = byVehicle.get(k);
      // A drone returned home from a partial interference (6b.7) belongs to its home even while the taker's stale
      // `taken` entry is still being cleared (code review 6b-2 r2 #8); otherwise the earlier `since` wins.
      const mine = net.affiliated[k], theirs = netOf(prior)?.affiliated?.[k];
      const back = (x, other, otherDeck) => !!x?.returned && !!other?.taken && x.returned.from === otherDeck?.uuid;
      if (!prior || back(mine, theirs, prior) || (!back(theirs, mine, i) && sinceOrder(mine) < sinceOrder(theirs))) byVehicle.set(k, i);
    }
    const op = viewNet(i)?.operator;   // a takeover being recovered: the journal's operator (5b.4)
    if (op) byOperator.set(op, [...(byOperator.get(op) ?? []), i]);
  }
  return (INDEX = { byVehicle, byOperator, decks });
}
const sinceOrder = (a) => num(a?.at);
export function registerRcIndexHooks() {
  for (const h of ["createItem", "updateItem", "deleteItem", "createActor", "deleteActor", "updateActor", "createToken",
    "deleteToken", "updateToken", "createScene", "deleteScene", "canvasReady"]) Hooks.on(h, invalidate);
}

/* ── Derived reads ─────────────────────────────────────────────────────────────────────────────────────────────── */

export const deckActor = (deck) => deck?.parent ?? null;
/** The deck's transmitter Flux (p.30; 5a.1): an RC deck is Flux 2, raised by a signal amplifier bound to it (R2 p.99). */
export function deckFlux(deck) {
  if (isCcss(deck)) return 0;   // hardwired: no transmitter (p.79)
  const server = serverOf(deck);
  if (server) return deckFlux(server);   // a CRD on a server: the server's Flux (R2 p.90)
  const owner = deckActor(deck);
  // A deck on a vehicle is one of its transmitters (4a.3): engine boosts through its Electronics Port (≤ ⌊Body ÷ 2⌋,
  // R2 p.64), amplifiers and conditions all come from the vehicle's one Flux reader.
  if (owner?.type === "vehicle" && TX) { const f = TX.txFlux(owner, TX.transmitterOf(owner, deck.id))?.flux; if (Number.isFinite(f)) return f; }
  const amp = (owner?.items ?? []).filter(i => rcRuleOf(i) === "signal-amplifier" && (i.flags?.sr2e?.deckId ?? soleDeckId(owner)) === deck.id)
    .reduce((m, i) => Math.max(m, num(i.system.rating)), 0);
  return baseFlux("rcDeck", num(deck?.system?.rating)) + amp;
}
export const soleDeckId = (actor) => { const d = (actor?.items ?? []).filter(isRcDeck); return d.length === 1 ? d[0].id : null; };

/** Reachability (5a.1): the vehicle within the deck's range from its holder; an unknown distance counts as reachable. */
export async function reachable(deck, vehicle) {
  // A served CRD out of its server's range, or whose server is gone, reaches nothing (R2 p.90; code review 6b r1 #3, #4).
  if (servedConfigured(deck) && !(await crdLinked(deck))) return false;
  const holder = txActor(deck);   // a served CRD's range is centred on the server (R2 p.90)
  if (!holder || !vehicle || holder === vehicle || isCcss(deck)) return true;   // a CCSS reaches its whole site
  const { distanceBetween } = await import("./vehicle-sensors.mjs");
  const d = distanceBetween(holder, vehicle);
  if (d == null) return true;
  const r = fluxRange(deckFlux(deck));
  const range = typeof r === "object" && r ? r.low : r;
  return range == null ? false : d <= range;
}
/** Synchronous variant for hot paths (controllerOf): the last value the GM's range sweep recorded, default reachable. */
const reachKnown = (deck, vehicle) => netOf(deck)?.unreachable?.[vKey(vehicle.uuid)] !== true;

/** The network a vehicle is affiliated with (any connection state), or null. */
export const networkOf = (vehicle) => (vehicle?.uuid ? rcIndex().byVehicle.get(vKey(vehicle.uuid)) ?? null : null);

/** The live controller through a network (5.0): the operator of the CONNECTED network, the vehicle reachable; else null. */
export function networkControllerOf(vehicle) {
  if (!isRigger2()) return null;
  const deck = networkOf(vehicle);
  const net = viewNet(deck);
  if (!net || net.connection?.state !== "connected" || !net.operator || !reachKnown(deck, vehicle)) return null;
  return fromUuidSync(net.operator) ?? null;
}
/* ── BattleTac IVIS (5a.5, R2 p.66–67) ─────────────────────────────────────────────────────────────────────── */

/** The deck carries a bound IVIS master unit (a module counts for its `deckId` deck, or the actor's only deck). */
export const hasIvisMaster = (deck) => (deckActor(deck)?.items ?? []).some(i => rcRuleOf(i) === "ivis-master"
  && (i.flags?.sr2e?.deckId ?? soleDeckId(deckActor(deck))) === deck.id) || (!!serverOf(deck) && hasIvisMaster(serverOf(deck)));
/** The drone carries a working IVIS receiver module. */
export const hasIvisReceiver = (v) => (v?.items ?? []).some(i => i.type === "vehicle_mod" && (i.system.modKey === "ivis-receiver" || rcRuleOf(i) === "ivis-receiver")
  && ["", "done", "factory"].includes(i.system.custom?.state ?? ""));
/** The IVIS group a drone belongs to: { deck, gid, group } or null. A drone is in at most one active group. */
export function ivisGroupOf(vehicle) {
  const deck = networkOf(vehicle), k = vehicle ? vKey(vehicle.uuid) : null;
  for (const [gid, g] of Object.entries(netOf(deck)?.ivis ?? {})) if (g?.drones?.includes(k)) return { deck, gid, group: g };
  return null;
}
/** The pool refreshes at the end of each Combat Turn: spends count under the current Turn (outside combat, per test). */
const ivisKey = () => { const c = game.combat; return c?.started ? `${c.id}:${c.round}` : null; };
/** IVIS Pool dice a drone may draw now (never while jumped into it, p.67). */
export function ivisBalance(vehicle) {
  const hit = ivisGroupOf(vehicle);
  if (!hit || droneModeOf(vehicle) === "primary") return 0;
  const key = ivisKey();
  return key ? poolBalance(hit.group.pool, hit.group.spends, key) : num(hit.group.pool);
}
/** Remove drones from every IVIS group of a network record (a new order or task, p.67); an emptied group ends. */
function leaveGroups(net, keys) {
  for (const [gid, g] of Object.entries(net.ivis ?? {})) {
    g.drones = (g.drones ?? []).filter(d => !keys.includes(d));
    if (!g.drones.length) delete net.ivis[gid];
  }
}

/**
 * Who fires a network drone's weapon (p.65; 5a.2/5a.8): its operator when it's the primary (rigged, Combat Pool through
 * the link); otherwise the DRONE itself on its Pilot — the captain's "Fire a weapon system" on any single drone, or a
 * secondary carrying out its command (the jumped-in rigger can't fire a secondary directly). Null for a vehicle not on
 * a connected network (the usual gunner rules apply). `{ gunner, note }` or `{ refused }`.
 */
export function networkGunner(vehicle) {
  const op = networkControllerOf(vehicle);
  if (!op) return null;
  if (sitsOut(vehicle) && !game.user.isGM) return { refused: `${vehicle.name}: ${SIT_OUT}` };
  const mode = droneModeOf(vehicle);
  if (mode === "primary") return { gunner: op, note: "" };
  if (mode === "secondary" && !netOf(networkOf(vehicle))?.standingOrders?.[vKey(vehicle.uuid)]?.obeyed && !game.user.isGM)
    return { refused: `${vehicle.name} is a secondary drone: command it first — a jumped-in rigger can't fire it directly (Rigger 2 p.65)` };
  return { gunner: vehicle, note: "the drone's Pilot (Rigger 2 p.65)" };
}

/** Is the vehicle hardwired to its network's deck (5a.7)? */
export const hardwiredTo = (vehicle) => !!netOf(networkOf(vehicle))?.affiliated?.[vKey(vehicle.uuid)]?.hardwired;
/** Is the vehicle affiliated with any network (Part 1 crew control is then refused, and vice versa)? */
export const isAffiliated = (vehicle) => isRigger2() && !!networkOf(vehicle);

/** The operator's primary drone key across every network they run (one primary per rigger, 5a.2), or null. */
export function primaryOf(operatorUuid) {
  for (const d of rcIndex().byOperator.get(operatorUuid) ?? []) if (viewNet(d)?.primary) return viewNet(d).primary;
  return null;
}
/** A drone's mode for its live operator (5a.2): primary / secondary / captain, or null when not network-controlled. */
export function droneModeOf(vehicle) {
  const op = networkControllerOf(vehicle);
  return op ? droneMode({ droneKey: vKey(vehicle.uuid), primaryKey: primaryOf(op.uuid) }) : null;
}
/** Rigged into a networked vehicle (5a.7 dispatch): it is the operator's primary AND the operator is still eligible. */
export function riggedIntoNetworked(character, vehicle) {
  const op = networkControllerOf(vehicle);
  return !!op && op === character && primaryOf(op.uuid) === vKey(vehicle.uuid) && rigEligible(op);
}
/**
 * A security rigger "assuming the body" of a CCSS (p.78): jacked in as its connected operator, jumped into neither a
 * drone nor a component — Karma Pool only. Jumped into a drone, room or corridor, the pools return.
 */
export function ccssKarmaOnly(actor) {
  if (!actor?.uuid || !actor.system?.rigging || !isRigger2()) return false;
  return (rcIndex().byOperator.get(actor.uuid) ?? []).some(d => isCcss(d) && viewNet(d)?.connection?.state === "connected"
    && ccssMode(viewNet(d)) === "body");
}
export const CCSS_KARMA_ONLY = "assuming the body of a security system: Karma Pool only — jump into a drone, room or corridor for your pools (Rigger 2 p.78)";
/** The CCSS component the operator is jumped into, or null. */
export const ccssComponentOf = (deck) => (deck?.system?.components ?? []).find(c => c.id === viewNet(deck)?.ccssComponent) ?? null;

/** Jacked in with an active VCR (R2 p.16): what jumping and rigging need. */
export const rigEligible = (actor) => !!actor?.system?.rigging && num(actor.system.vehicleControlRig) > 0;

/* ── The ops (GM, queue `rc-control`) ──────────────────────────────────────────────────────────────────────────── */

// The REQUESTING user's permission (ops run on the GM's client, where `isOwner` is always true — c5a r1 #1).
export const mayRun = (user, deck) => {
  if (user?.isGM) return true;
  const net = netOf(deck), op = net?.operator ? fromUuidSync(net.operator) : null;
  // A network taken in an interference contest answers only to its taker (and the GM) until the taker lets it go
  // (disconnects) — its owner can't simply reconnect it (5b.4; c5b4 r1 #1).
  if (net?.takenBy) return !!op?.testUserPermission?.(user, "OWNER");
  return !!(deck?.testUserPermission?.(user, "OWNER") || deckActor(deck)?.testUserPermission?.(user, "OWNER")
    || op?.testUserPermission?.(user, "OWNER"));
};
/** Lock order chase-membership → rc-control (5.0): affiliation and chase driver assignment can't interleave (c5a r1 #2). */
const membership = (fn) => enqueueAttack("chase-membership", fn);
/** A vehicle already has a crew controller: Part 1 control, or a chase entry with a driver (c5a r1 #2). */
async function crewControlled(v) {
  if (game.actors.some(a => a.type === "character" && (a.system.controlledVehicles ?? []).includes(v.uuid))) return true;
  const { findEntry } = await import("./chase-state.mjs");
  return !!findEntry(v.uuid)?.entry?.driver;
}
/** R5-1: a drone affiliated during THIS Combat Turn sits the rest of it out (c5a r1 #5: every drone action path asks). */
export function sitsOut(vehicle, c = game.combat) {   // c = the combat the drone acts in (a chase's own)
  const a = netOf(networkOf(vehicle))?.affiliated?.[vKey(vehicle.uuid)];
  return !!(a?.since && c?.started && a.since.combatId === c.id && a.since.round === c.round);
}
export const SIT_OUT = "affiliated this Combat Turn: it can't act until the next (ruling R5-1, Rigger 2 p.64)";
/** A card may settle one command only (c5a r1 #13). */
export function useCard(net, ...ids) {
  net.usedCards ??= {};
  for (const id of ids.filter(Boolean)) {
    if (net.usedCards[id]) throw new Error("that card has already been applied");
    net.usedCards[id] = true;
  }
}
export const freshNet = (deck) => foundry.utils.deepClone(netOf(deck) ?? { rev: 0, operator: null, connection: { state: "disconnected", gen: 0 },
  subscribers: [], affiliated: {}, primary: null, standingOrders: {} });
export async function save(deck, net, extra = {}) {
  net.rev = num(net.rev) + 1;
  // `extra` lands in the SAME update as the network record (5d code review r1 #11: a card receipt and its state change
  // are one write).
  await deck.update({ ...extra, "flags.sr2e.==rcNet": net });
  invalidate();
  return net;
}

/**
 * A decker fighting in a rigged system (Rigger 2 p.80): Initiative −2 and no dice from the deck's Response Increase.
 * Scans the open rigger combats (CCSS items) for this actor as the decker intruder.
 */
export function deckerInRiggerCombat(actor) {
  if (!actor?.uuid || !isRigger2()) return false;
  const docs = [...(game.actors ?? []), ...(canvas?.scene?.tokens ?? []).filter(t => !t.actorLink).map(t => t.actor).filter(Boolean)];
  return docs.some(a => (a.items ?? []).some(i => isCcss(i) && i.flags?.sr2e?.rcombat?.state === "open"
    && i.flags.sr2e.rcombat.intruder?.decker && i.flags.sr2e.rcombat.intruder.actorUuid === actor.uuid));
}
function load(deckUuid, user) {
  const deck = fromUuidSync(deckUuid);
  if (!isRigger2()) throw new Error("remote-control networks are Rigger 2 rules");
  if (!deck || !isRcDeck(deck)) throw new Error("not a remote-control deck");
  if (!mayRun(user, deck)) throw new Error("not your deck");
  return deck;
}
const combatNow = () => { const c = game.combat; return c?.started ? { combatId: c.id, round: c.round } : null; };

/**
 * The range sweep (5a.1): when a deck's holder or one of its affiliated vehicles moves, the GM records which vehicles
 * are now out of the deck's range (`rcNet.unreachable.<vKey>`), so the synchronous control reads see it. Out of range
 * a drone can't be commanded or observed and acts on its last order or holds; no Signal Monitor changes.
 */
export async function rangeSweep(actor) {
  if (!game.users.activeGM?.isSelf || !isRigger2() || !actor) return;
  const decks = rcIndex().decks.filter(d => deckActor(d) === actor || (serverOf(d) && deckActor(serverOf(d)) === actor)
    || Object.values(netOf(d)?.affiliated ?? {}).some(a => a.uuid === actor.uuid)
    // a partial MIJI's intruder moved (R2 p.90; 6b.7)
    || Object.values(netOf(d)?.partial ?? {}).some(p => p?.state === "live" && txActor(fromUuidSync(p.attackerKey ?? "")) === actor));
  for (const deck of decks) await rcQueue(async () => {
    const net = freshNet(deck), out = {};
    // A CRD out of its server's range loses the network (R2 p.90): every drone out of reach, a jumped-in rigger dumped.
    const lost = servedConfigured(deck) && !(await crdLinked(deck));
    for (const [k, a] of Object.entries(net.affiliated)) {
      const v = fromUuidSync(a.uuid);
      if (v && (lost || !(await reachable(deck, v)))) out[k] = true;
    }
    // Partial MIJI (R2 p.90; 6b.7): "if a drone leaves the intruding device's range, it is free from the effects of MIJI";
    // an operation with no drones left ends.
    let partialChanged = false;
    if (r2Option("r2PartialMiji")) for (const [aid, p] of Object.entries(net.partial ?? {})) {
      if (p?.state !== "live") continue;
      const from = txActor(fromUuidSync(p.attackerKey ?? ""));
      const keep = [];
      for (const vk of p.drones ?? []) {
        const v = fromUuidSync(net.affiliated?.[vk]?.uuid ?? "");
        if (!v || !from) continue;
        const d = (await import("./vehicle-sensors.mjs")).distanceBetween(from, v);
        if (d == null || p.range == null || d <= p.range) keep.push(vk);
      }
      if (keep.length === (p.drones ?? []).length) continue;
      partialChanged = true;
      p.drones = keep;
      for (const phys of Object.keys(p.filled ?? {})) p.filled[phys] = p.filled[phys].filter(vk => keep.includes(vk));
      if (!keep.length) { p.state = "ended"; if (net.bogus) delete net.bogus[aid]; }
    }
    // Drones taken by a PARTIAL interference go home when they leave the taker's range (R2 p.90; 6b.7).
    const goHome = [];
    if (r2Option("r2PartialMiji")) for (const [vk, a] of Object.entries(net.affiliated ?? {})) {
      if (!a?.taken) continue;
      const v = fromUuidSync(a.uuid ?? ""), from = txActor(deck);
      const d = v && from ? (await import("./vehicle-sensors.mjs")).distanceBetween(from, v) : null;
      if (d != null && a.taken.range != null && d > a.taken.range) goHome.push([vk, a]);
    }
    for (const [vk] of goHome) { delete net.affiliated[vk]; if (net.standingOrders) delete net.standingOrders[vk]; if (net.primary === vk) net.primary = null; partialChanged = true; }
    const op = lost && net.primary && net.operator ? fromUuidSync(net.operator) : null;
    // A server that is gone ends the CRD's network outright (code review 6b r2 #4): nothing left to transmit through.
    const gone = lost && !serverOf(deck) && net.connection?.state === "connected";
    if (JSON.stringify(out) === JSON.stringify(net.unreachable ?? {}) && !op && !gone && !partialChanged) return;
    net.unreachable = out;
    if (gone) net.connection = { state: "disconnected", gen: num(net.connection.gen) + 1 };
    let eid = null;
    if (op) { const { pendDump } = await import("./rig-dump.mjs"); eid = await pendDump(op, { cause: "crd-out-of-range", deck }); net.primary = null; }
    // Home first, then off the taker (code review 6b-2 r1 #8): a failure in between leaves the `taken` entry for the next
    // sweep to retry; the home write is idempotent.
    for (const [vk, a] of goHome) {
      const home = fromUuidSync(a.taken.from ?? "");
      if (!home || !isRcDeck(home)) continue;
      const hNet = freshNet(home);
      hNet.affiliated[vk] = { uuid: a.uuid, since: null, at: Date.now(), returned: { from: deck.uuid, at: Date.now() } };
      if (!(hNet.subscribers ?? []).includes(a.uuid)) hNet.subscribers = [...(hNet.subscribers ?? []), a.uuid];
      await save(home, hNet);
    }
    await save(deck, net);
    if (eid) { const { reconcileDumps } = await import("./rig-dump.mjs"); await op.update({ [`flags.sr2e.rigDumps.${eid}.state`]: "open" }); await reconcileDumps(op); }
  });
}

let TX = null;   // vehicle-sensors.mjs, loaded once (it imports the play layer; a static import would be circular)
/**
 * Eligibility and availability after any change to an actor or its items (c5a r1 #6, #7), on the active GM in
 * `rc-control`: an operator who lost an active VCR or jacked out returns to the captain's chair (primary cleared); an
 * implanted deck no longer installed disconnects (records kept); a changed transmitter re-runs the range sweep.
 * (A carried gear deck's `equipped` is not availability — it defaults to false for every carried item.)
 */
export async function rcValidate(actor) {
  if (!game.users.activeGM?.isSelf || !isRigger2() || !actor) return;
  const asOperator = rcIndex().byOperator.get(actor.uuid) ?? [];
  const held = rcIndex().decks.filter(d => deckActor(d) === actor);
  // A served CRD whose server is gone loses its network at once (code review 6b r1 #4): sweep its holder.
  for (const crd of rcIndex().decks.filter(d => servedConfigured(d) && !serverOf(d) && deckActor(d) && deckActor(d) !== actor))
    await rangeSweep(deckActor(crd));
  if (!asOperator.length && !held.length) return;
  await rcQueue(async () => {
    for (const deck of asOperator) {
      if (!(netOf(deck)?.primary || netOf(deck)?.ccssComponent) || rigEligible(actor)) continue;
      const net = freshNet(deck); net.primary = null; delete net.ccssComponent; await save(deck, net);
    }
    for (const deck of held) {
      if (deck.type !== "cyberware" || deck.system.installed !== false || netOf(deck)?.connection?.state !== "connected") continue;
      // An uninstalled implant can't run for anyone: its live contests are void, journalled first (c5b4 r1 #4).
      if (CONTEST?.onControlChange) await CONTEST.onControlChange(deck, "removed");
      const net = freshNet(deck); net.connection = { state: "disconnected", gen: num(net.connection.gen) + 1 }; net.primary = null;
      delete net.takenBy;   // an uninstalled implant runs for no one; reinstalled, it's its owner's (c5b4 r2 #1)
      await save(deck, net);
    }
  });
  if (held.length) await rangeSweep(actor);
}

/** The operator's Vehicle Tactics specialization dice (Tactics Concentration, SRComp; R2 p.66), 0 when none. */
export function vehicleTacticsDice(actor) {
  for (const sk of actor?.items?.filter(i => i.type === "skill") ?? []) {
    const sp = sk.system?.specialization;
    if (/vehicle tactics/i.test(sp?.name ?? "")) return Number(sp.rating) || 0;
    if (/vehicle tactics/i.test(sk.name)) return Number(sk.system.rating) || 0;
  }
  return 0;
}

/** The operator's Non-Matrix Programming specialization dice (Computer skill; p.67), 0 when none. */
export function nmpDice(actor) {
  const sk = actor?.items?.find(i => i.type === "skill" && /^computer$/i.test(i.name));
  const sp = sk?.system?.specialization;
  return /non.?matrix programming/i.test(sp?.name ?? "") ? Number(sp.rating) || 0 : 0;
}
/**
 * The legal IVIS Test paths (R2 p.66: "Skill Web modifiers apply if the rigger must default to the Tactics
 * Concentration or Military Theory Skill"; SRComp p.48: a Specialization is half a dot (+1) from its Concentration, a
 * Concentration one dot (+2) from its general skill): Vehicle Tactics at TN 5, the Tactics Concentration at TN 6,
 * Military Theory at TN 8. R2's own instruction wins over p.48's "no modifier for your own general skill" (c5a r3 #1).
 */
export function ivisPaths(actor) {
  const paths = [], add = (label, dice, tn) => { if (dice > 0) paths.push({ label, dice, tn }); };
  add("Vehicle Tactics", vehicleTacticsDice(actor), 5);
  let conc = 0, gen = 0;
  for (const sk of actor?.items?.filter(i => i.type === "skill") ?? []) {
    const s = sk.system ?? {};
    if (/^tactics$/i.test(s.concentration?.name ?? "")) conc = Math.max(conc, Number(s.concentration.rating) || 0);
    if (/^tactics$/i.test(sk.name)) conc = Math.max(conc, Number(s.rating) || 0);
    if (/^military theory$/i.test(sk.name)) gen = Math.max(gen, Number(s.rating) || 0);
  }
  add("Tactics (default, +1 TN)", conc, 6);
  add("Military Theory (default, +3 TN)", gen, 8);
  return paths;
}
/** Is an IVIS Test card legal: its own dice and base TN fit one path, with no situational misc dice? */
// The path's TN is checked against the card's BASE TN: a wound or other modifier in the effective TN can't stand in for
// the Skill Web default (c5a r4). A card without baseTn (rolled before 0.156.0) can't prove its path: refused.
export const ivisCardLegal = (actor, test) => !tookMisc(test) && test?.baseTn != null
  && ivisPaths(actor).some(p => ownDice(test) <= p.dice && num(test.baseTn) >= p.tn);
/** A test card's own dice (not Karma Pool dice) and whether it took situational misc dice. */
const ownDice = (test) => (test?.dice ?? []).filter(d => d.sourceKey === "base").length;
const tookMisc = (test) => (test?.dice ?? []).some(d => d.sourceKey === "misc");

export function registerRcNet() {
  const validate = (a) => rcValidate(a).catch(err => console.error("SR2E | rc validate", err));
  Hooks.on("updateActor", (a) => validate(a));
  for (const h of ["createItem", "updateItem", "deleteItem"]) Hooks.on(h, (i) => { if (i.parent instanceof Actor) validate(i.parent); });
  // A deleted actor may have held a CRD's server: the served-CRD check at the top of rcValidate runs for any actor
  // (code review 6b r3 #4).
  Hooks.on("deleteActor", (a) => validate(a));
  registerRcIndexHooks();
  import("./vehicle-sensors.mjs").then(m => { TX = m; });
  setPhaseOwner((v) => networkControllerOf(v));
  // A non-robot network drone has no Initiative (p.65; 5a.4): it acts in its operator's phases. Players are refused;
  // the GM is warned and may add it anyway.
  Hooks.on("preCreateCombatant", (cb, data, options, userId) => {
    const a = cb.actor;
    if (a?.type !== "vehicle" || a.system.isRobot || !isAffiliated(a) || userId !== game.user.id) return;
    const msg = `${a.name} is a network drone: it has no Initiative and acts in its operator's phases (Rigger 2 p.65)`;
    if (!game.user.isGM) { ui.notifications.warn(msg); return false; }
    ui.notifications.warn(`${msg} — added on the GM's say-so.`);
  });
  Hooks.on("updateToken", (tok, ch) => {
    if (!("x" in ch || "y" in ch || "elevation" in ch)) return;
    rangeSweep(tok.actor).catch(err => console.error("SR2E | rc range sweep", err));
  });

  // Subscribe / unsubscribe (p.62): ≤ 2 × rating; editing the list is not an action. Unsubscribing disaffiliates.
  gmOp("rcSubscribe", ({ deckUuid, vehicleUuid, on }, user) => rcQueue(async () => {
    const deck = load(deckUuid, user), v = fromUuidSync(vehicleUuid);
    if (v?.type !== "vehicle") throw new Error("not a vehicle");
    const net = freshNet(deck), k = vKey(v.uuid);
    if (on) {
      if (net.subscribers.includes(v.uuid)) return net;
      if (net.subscribers.length >= netLimits(deck).subscribers) throw new Error(`a Rating ${deckRating(deck)} deck holds ${netLimits(deck).subscribers} subscribers (Rigger 2 p.62${serverOf(deck) ? ", one fewer on a server, p.89" : ""})`);
      net.subscribers.push(v.uuid);
    } else {
      if (net.affiliated[k]?.hardwired) throw new Error("a hardwired vehicle can't be removed (Rigger 2 p.64)");
      net.subscribers = net.subscribers.filter(u => u !== v.uuid);
      delete net.affiliated[k];
      if (net.primary === k) net.primary = null;
    }
    return save(deck, net);
  }));

  // Affiliate / disaffiliate (p.64): a Simple Action each; ≤ rating; network-capable; one network per vehicle; never a
  // vehicle under Part 1 crew control; R5-1 — affiliated this Combat Turn, it sits out the rest of the Turn.
  gmOp("rcAffiliate", ({ deckUuid, vehicleUuid, on }, user) => membership(() => rcQueue(async () => {
    const deck = load(deckUuid, user), v = fromUuidSync(vehicleUuid);
    if (v?.type !== "vehicle") throw new Error("not a vehicle");
    const net = freshNet(deck), k = vKey(v.uuid);
    if (!on) {
      if (!net.affiliated[k]) return net;
      if (net.affiliated[k].hardwired) throw new Error("a hardwired vehicle stays affiliated (Rigger 2 p.64)");
      delete net.affiliated[k];
      if (net.primary === k) net.primary = null;
      return save(deck, net);
    }
    if (net.affiliated[k]) return net;
    if (!net.subscribers.includes(v.uuid)) throw new Error("subscribe the vehicle first (Rigger 2 p.62)");
    if (Object.keys(net.affiliated).length >= netLimits(deck).affiliated) throw new Error(`a Rating ${deckRating(deck)} deck affiliates ${netLimits(deck).affiliated} vehicles at once (Rigger 2 p.64${serverOf(deck) ? ", one fewer on a server, p.89" : ""})`);
    const { riggerAdapted } = await import("./vehicle-play.mjs");
    if (!networkCapable({ adapted: riggerAdapted(v), pilot: v.system.effective?.pilot ?? v.system.pilot })) throw new Error(`${v.name} isn't network-capable: it needs rigger adaptation and a Pilot Rating (Rigger 2 p.65)`);
    const other = networkOf(v);
    if (other && other !== deck) throw new Error(`${v.name} is already affiliated with another network`);
    if (await crewControlled(v)) throw new Error(`${v.name} is under a crew's control or has a chase driver (Rigger 2 p.64)`);
    if (!(await reachable(deck, v))) throw new Error(`${v.name} is out of the deck's range (Rigger 2 p.64)`);
    net.affiliated[k] = { since: combatNow(), at: Date.now(), hardwired: false, uuid: v.uuid };
    return save(deck, net);
  })));

  // Connect / disconnect (5.0): the only operator transitions. A disconnect keeps subscribers and affiliations and
  // clears the primary (the drones act on their last order or hold).
  gmOp("rcConnect", ({ deckUuid, operatorUuid }, user) => rcQueue(async () => {
    const deck = load(deckUuid, user), op = fromUuidSync(operatorUuid);
    if (!op || !["character", "npc"].includes(op.type)) throw new Error("the operator must be a character or an NPC");
    if (!user.isGM && !op.testUserPermission(user, "OWNER")) throw new Error("not your character");
    const holder = deckActor(deck);
    if (!isCcss(deck) && holder?.type !== "vehicle" && holder !== op) throw new Error("only its owner runs a carried or implanted deck");
    if (rcIndex().decks.some(d => d !== deck && serverOf(d) === deck)) throw new Error("this deck is a CRD's server: it runs no network of its own (Rigger 2 p.89)");
    // A control transfer voids the deck's live interference contests (5b.4), journalled before this write.
    if (CONTEST?.onControlChange && netOf(deck)?.operator !== op.uuid) await CONTEST.onControlChange(deck, "transfer");
    const net = freshNet(deck);
    // A new operator never inherits the old one's primary; one primary per rigger stays true (c5a r1 #4).
    const primaryElsewhere = (rcIndex().byOperator.get(op.uuid) ?? []).some(d => d !== deck && netOf(d)?.primary);
    if (net.operator !== op.uuid || primaryElsewhere) net.primary = null;
    if (net.operator !== op.uuid) delete net.ccssComponent;
    if (net.operator !== op.uuid) delete net.takenBy;   // only the taker or the GM gets here on a taken network (mayRun)
    net.operator = op.uuid; net.connection = { state: "connected", gen: num(net.connection?.gen) + 1 };
    return save(deck, net);
  }));
  gmOp("rcDisconnect", ({ deckUuid }, user) => rcQueue(async () => {
    const deck = load(deckUuid, user);
    if (netOf(deck)?.connection?.state !== "connected") return netOf(deck);
    // An exit from a live interference contest: the side that stays takes this network (5b.4) — then it's handled.
    if (CONTEST?.onControlChange && (await CONTEST.onControlChange(deck, "exit"))?.handled) return netOf(deck);
    const net = freshNet(deck);
    net.connection = { state: "disconnected", gen: num(net.connection.gen) + 1 }; net.primary = null;
    delete net.ccssComponent;
    delete net.takenBy;   // the taker lets it go: the network is its owner's again (5b.4)
    return save(deck, net);
  }));

  // Jump into a drone / return to the captain's chair (p.65): Simple Actions; one primary per rigger across all
  // networks; jumping needs the operator jacked in with a VCR.
  gmOp("rcJump", ({ deckUuid, vehicleUuid }, user) => rcQueue(async () => {
    const deck = load(deckUuid, user), v = fromUuidSync(vehicleUuid);
    if (v?.type !== "vehicle") throw new Error("not a vehicle");
    const net = freshNet(deck), k = vKey(v.uuid);
    if (net.connection?.state !== "connected" || !net.operator) throw new Error("connect the deck first");
    if (lostFor(net, k, "simsense")) throw new Error("the simsense carrier is lost: reconnect it first (Rigger 2 p.72)");
    if (!net.affiliated[k] || networkOf(v) !== deck) throw new Error("affiliate the drone first");
    if (!(await reachable(deck, v))) throw new Error(`${v.name} is out of the deck's range (Rigger 2 p.64)`);
    const op = fromUuidSync(net.operator);
    if (!rigEligible(op)) throw new Error(`${op?.name} must be jacked in with a vehicle control rig to jump in (Rigger 2 p.65)`);
    const elsewhere = (rcIndex().byOperator.get(op.uuid) ?? []).find(d => d !== deck && netOf(d)?.primary);
    if (elsewhere) throw new Error(`${op.name} is already jumped into a drone on another network — return first (Rigger 2 p.65)`);
    net.primary = k;
    delete net.ccssComponent;   // one jump at a time: a drone, a component, or the body (5d, p.78)
    return save(deck, net);
  }));
  // A command's result (p.66–67; 5a.3): the drone's Comprehension Test card → its standing order (≥ 1 success obeys;
  // successes = latitude). The primary needs no command.
  gmOp("rcOrder", ({ deckUuid, vehicleUuid, text = "", messageId }, user) => rcQueue(async () => {
    const deck = load(deckUuid, user), v = fromUuidSync(vehicleUuid);
    if (v?.type !== "vehicle") throw new Error("not a vehicle");
    const net = freshNet(deck), k = vKey(v.uuid);
    if (net.connection?.state !== "connected" || !net.affiliated[k] || networkOf(v) !== deck) throw new Error("the drone must be affiliated with a connected network");
    if (lostFor(net, k, "command")) throw new Error(LOST_CMD(v.name));
    if (net.primary === k) throw new Error("you're jumped into it: the primary needs no command (Rigger 2 p.65)");
    if (!(await reachable(deck, v))) throw new Error(`${v.name} is out of the deck's range: it acts on its last order or holds (Rigger 2 p.64)`);
    const msg = game.messages.get(messageId), test = msg?.flags?.sr2e?.test, cmd = msg?.flags?.sr2e?.rcCommand;
    // The card must be THIS drone's Comprehension Test for THIS deck, used once (c5a r1 #13).
    if (!test || test.actorUuid !== v.uuid || cmd?.deckUuid !== deck.uuid) throw new Error("that isn't this drone's Comprehension Test card");
    useCard(net, messageId);
    const { testTotalSuccesses } = await import("./rules/sr2e-rules.mjs");
    const successes = testTotalSuccesses(test);
    net.standingOrders[k] = { text: String(text).slice(0, 200), successes, obeyed: successes >= 1, messageId, rev: num(net.rev) + 1 };
    if (net.ivis) leaveGroups(net, [k]);   // a new order for one drone takes it out of its IVIS group (p.67)
    return save(deck, net);
  }));

  // Eligibility loss is a control transition (5a.7, round 14 #2): jacking in or out runs here, so the primary is cleared
  // (a return to the captain's chair — a voluntary jack-out is never a dump, p.64) in the same queue as every jump.
  gmOp("rcEligibility", ({ operatorUuid, rigging }, user) => rcQueue(async () => {
    const op = fromUuidSync(operatorUuid);
    if (!op || !["character", "npc"].includes(op.type)) throw new Error("not a character");
    if (!user.isGM && !op.testUserPermission(user, "OWNER")) throw new Error("not your character");
    if (!rigging) for (const deck of rcIndex().byOperator.get(op.uuid) ?? []) {
      const net = freshNet(deck);
      if (!net.primary && !net.ccssComponent) continue;
      net.primary = null; delete net.ccssComponent;
      await save(deck, net);
    }
    await op.update({ "system.rigging": !!rigging });
    return true;
  }));

  // Deleting a CONNECTED deck dumps its operator (5a.6, R2 p.64): the pending dump first, then the deletion, then the
  // GM's reconcile verifies the deck is gone and opens the dump (an interrupted deletion is retried there).
  gmOp("rcDeleteDeck", ({ deckUuid }, user) => rcQueue(async () => {
    const deck = fromUuidSync(deckUuid);
    if (!deck || !isRcDeck(deck)) return true;
    if (!user.isGM && !deck.testUserPermission(user, "OWNER") && !deckActor(deck)?.testUserPermission?.(user, "OWNER")) throw new Error("not your deck");   // the requester, not the GM running this (c5a r2 #1)
    const net = netOf(deck), op = net?.connection?.state === "connected" && net.operator ? fromUuidSync(net.operator) : null;
    const { pendDump, reconcileDumps } = await import("./rig-dump.mjs");
    if (CONTEST?.onControlChange) await CONTEST.onControlChange(deck, "removed");   // its contests end (5b.4)
    if (op) await pendDump(op, { cause: "deck-removed", deck });
    await deck.delete({ sr2eRcDelete: true });
    invalidate();
    if (op) await reconcileDumps(op);
    return true;
  }));

  // Hardwiring (R2 p.64; 5a.7): a deck carried BY a rigger-adapted vehicle, connected through one of its Electronics
  // Ports, is permanently subscribed and affiliated with it (counted against both limits; never disaffiliated). The GM's
  // un-hardwire (or deleting the deck) ends it.
  gmOp("rcHardwire", ({ deckUuid, on = true }, user) => membership(() => rcQueue(async () => {
    const deck = load(deckUuid, user), v = deckActor(deck);
    if (v?.type !== "vehicle") throw new Error("hardwire a deck installed in the vehicle itself (Rigger 2 p.64)");
    const net = freshNet(deck), k = vKey(v.uuid);
    if (!on) {
      if (!user.isGM) throw new Error("GM only");
      if (!net.affiliated[k]?.hardwired) return net;
      delete net.affiliated[k];
      if (net.primary === k) net.primary = null;
      return save(deck, net);
    }
    if (net.affiliated[k]?.hardwired) return net;
    const { riggerAdapted } = await import("./vehicle-play.mjs"), { ported } = await import("./vehicle-sensors.mjs");
    if (!riggerAdapted(v)) throw new Error(`${v.name} must be adapted for rigger control (Rigger 2 p.64)`);
    if (!ported(v, deck.id)) throw new Error(`connect the deck through one of ${v.name}'s Electronics Ports first (Rigger 2 p.64, p.139)`);
    const other = networkOf(v);
    if (other && other !== deck) throw new Error(`${v.name} is already affiliated with another network`);
    if (await crewControlled(v)) throw new Error(`${v.name} is under a crew's control or has a chase driver (Rigger 2 p.64)`);
    const lim = netLimits(deck);
    if (!net.subscribers.includes(v.uuid)) {
      if (net.subscribers.length >= lim.subscribers) throw new Error(`a Rating ${deckRating(deck)} deck holds ${lim.subscribers} subscribers (Rigger 2 p.62)`);
      net.subscribers.push(v.uuid);
    }
    if (!net.affiliated[k] && Object.keys(net.affiliated).length >= lim.affiliated) throw new Error(`a Rating ${deckRating(deck)} deck affiliates ${lim.affiliated} vehicles at once (Rigger 2 p.64)`);
    net.affiliated[k] = { ...(net.affiliated[k] ?? { since: combatNow(), at: Date.now() }), hardwired: true, uuid: v.uuid };
    return save(deck, net);
  })));

  // A group command (p.66–67; 5a.3/5a.5): ONE Comprehension Test card for an identical command to several drones, its
  // result each drone's standing order; with an IVIS Test card, the unassigned successes become the group's IVIS Pool
  // and the drones a new group (any earlier group membership ends; a new task ends the old group).
  gmOp("rcGroupOrder", ({ deckUuid, vehicleUuids = [], text = "", messageId }, user) => rcQueue(async () => {
    const deck = load(deckUuid, user), net = freshNet(deck);
    if (net.connection?.state !== "connected") throw new Error("connect the deck first");
    if (carrierLostOf(net, "command", backupOf(net))) throw new Error(LOST_CMD());
    const vs = vehicleUuids.map(u => fromUuidSync(u));
    if (!vs.length || vs.some(v => v?.type !== "vehicle")) throw new Error("choose the group's drones");
    const keys = vs.map(v => vKey(v.uuid));
    const cut = vs.find(v => lostFor(net, vKey(v.uuid), "command"));
    if (cut) throw new Error(LOST_CMD(cut.name));
    if (vs.some(v => !net.affiliated[vKey(v.uuid)] || networkOf(v) !== deck)) throw new Error("every drone must be affiliated with this network");
    if (keys.includes(net.primary)) throw new Error("the primary needs no command (Rigger 2 p.65)");
    if (keys.length > deckRating(deck)) throw new Error(`a group is at most ${deckRating(deck)} drones (the deck's rating)`);
    for (const v of vs) if (!(await reachable(deck, v))) throw new Error(`${v.name} is out of the deck's range (Rigger 2 p.64)`);
    // The card is bound to this deck and exactly these drones; the IVIS Pool is DERIVED from the operator's verified IVIS
    // Test card less what was put on this test — never a requested number — and each card settles once (c5a r1 #13).
    const msg = game.messages.get(messageId), test = msg?.flags?.sr2e?.test, cmd = msg?.flags?.sr2e?.rcCommand;
    if (!test || cmd?.deckUuid !== deck.uuid || !vs.some(v => v.uuid === test.actorUuid)
      || [...(cmd.vehicleUuids ?? [])].sort().join() !== vs.map(v => v.uuid).sort().join()) throw new Error("that isn't this group's Comprehension Test card");
    const { testTotalSuccesses } = await import("./rules/sr2e-rules.mjs");
    const successes = testTotalSuccesses(test);
    let ivis = null;
    if (cmd.ivisMessageId) {
      const im = game.messages.get(cmd.ivisMessageId), it = im?.flags?.sr2e?.test;
      if (!it || im.flags.sr2e.rcIvis?.deckUuid !== deck.uuid || it.actorUuid !== net.operator) throw new Error("that isn't the operator's IVIS Test card");
      // Rolled as the rules say (c5a r2 #2, r3 #1): dice and TN together on one legal path, no situational misc dice.
      const opActor = fromUuidSync(net.operator);
      if (!ivisCardLegal(opActor, it)) throw new Error("that IVIS Test wasn't rolled on a legal path: Vehicle Tactics at TN 5, or a Skill Web default to Tactics (TN 6) or Military Theory (TN 8) (Rigger 2 p.66, SRComp p.48)");
      const toTest = Math.max(0, num(cmd.ivisToTest)), s = testTotalSuccesses(it);
      if (toTest > s) throw new Error("more IVIS successes on the test than the IVIS Test rolled");
      ivis = { pool: s - toTest, messageId: cmd.ivisMessageId };
    }
    // The Comprehension card holds no more dice than the group's Pilot (+ Non-Matrix Programming, up to Pilot) plus the
    // IVIS successes it declares — so IVIS dice can't be on the test AND in the pool (c5a r2 #2).
    const { comprehensionTest, groupPilot } = await import("./rules/drone-rules.mjs");
    const allowed = comprehensionTest({ pilot: groupPilot(vs.map(v => v.system.effective?.pilot ?? v.system.pilot ?? 0)),
      specDice: nmpDice(fromUuidSync(net.operator)), ivis: ivis ? num(cmd.ivisToTest) : 0 }).dice;
    if (ownDice(test) > allowed || tookMisc(test)) throw new Error("that Comprehension Test has more dice than the group's Pilot and its IVIS successes allow (Rigger 2 p.66)");
    useCard(net, messageId, cmd.ivisMessageId);
    for (const k of keys) net.standingOrders[k] = { text: String(text).slice(0, 200), successes, obeyed: successes >= 1, messageId, rev: num(net.rev) + 1, group: true };
    net.ivis ??= {};
    leaveGroups(net, keys);
    if (ivis && num(ivis.pool) > 0) {
      if (!hasIvisMaster(deck)) throw new Error("the deck needs a BattleTac IVIS master unit (Rigger 2 p.66)");
      const missing = vs.filter(v => !hasIvisReceiver(v));
      if (missing.length) throw new Error(`${missing.map(v => v.name).join(", ")} lack an IVIS receiver module (Rigger 2 p.66)`);
      net.ivis[foundry.utils.randomID(8)] = { drones: keys, task: String(text).slice(0, 200), pool: num(ivis.pool), spends: {}, messageId: ivis.messageId ?? "" };
    }
    return save(deck, net);
  }));
  // An IVIS Pool draw (any drone of the group, any action; p.67), receipted under the Turn's key.
  gmOp("rcIvisSpend", ({ vehicleUuid, n }, user) => rcQueue(async () => {
    const v = fromUuidSync(vehicleUuid), hit = ivisGroupOf(v);
    if (!hit) return { n: 0 };
    if (!user.isGM && !v.testUserPermission(user, "OWNER") && !(networkControllerOf(v)?.testUserPermission(user, "OWNER"))) throw new Error("not your drone");
    const spend = Math.min(Math.max(0, Math.floor(num(n))), ivisBalance(v));
    if (!spend) return { n: 0 };
    const net = freshNet(hit.deck), id = foundry.utils.randomID(16);
    net.ivis[hit.gid].spends[id] = { key: ivisKey() ?? `free:${id}`, n: spend, vehicle: vKey(v.uuid) };
    await save(hit.deck, net);
    return { n: spend, eventId: id };
  }));
  // The task is done (or abandoned): the group and its pool end (p.67).
  gmOp("rcIvisEnd", ({ deckUuid, gid }, user) => rcQueue(async () => {
    const deck = load(deckUuid, user), net = freshNet(deck);
    if (!net.ivis?.[gid]) return net;
    delete net.ivis[gid];
    return save(deck, net);
  }));

  gmOp("rcReturn", ({ deckUuid }, user) => rcQueue(async () => {
    const deck = load(deckUuid, user), net = freshNet(deck);
    if (!net.primary && !net.ccssComponent) return net;
    net.primary = null; delete net.ccssComponent;   // back to the captain's chair — at a CCSS, assuming the body (p.78)
    return save(deck, net);
  }));

  // Control a Room (R2 p.78): a Complex Action — the security rigger jumps into ONE room, corridor section or device
  // group of their CCSS (perception shifts there, its devices operable, pools return). Leaves any drone.
  gmOp("ccssControl", ({ deckUuid, componentId }, user) => rcQueue(async () => {
    const deck = load(deckUuid, user), net = freshNet(deck);
    if (!isCcss(deck)) throw new Error("not a security system");
    if (net.connection?.state !== "connected" || !net.operator) throw new Error("connect the system first");
    const op = fromUuidSync(net.operator);
    // Only the jacked-in operator moves themself (or the GM) — never the system's holder (5d code review r1 #2).
    if (!user.isGM && !op?.testUserPermission(user, "OWNER")) throw new Error("only the security rigger at the controls jumps");
    if (!rigEligible(op)) throw new Error(`${op?.name} must be jacked in with a vehicle control rig (Rigger 2 p.77)`);
    const c = (deck.system.components ?? []).find(x => x.id === componentId);
    if (!c) throw new Error("no such component");
    const why = ccssComponentRefusal(c);
    if (why) throw new Error(`${c.name || c.kind}: ${why}`);
    if (net.ccssComponent === c.id && !net.primary) return net;
    net.primary = null; net.ccssComponent = c.id;
    return save(deck, net);
  }));

  /* ── Pre-programmed drone commands (Rigger 2 p.89; 6b.4, optional) ─────────────────────────────────────────────
   * `rcNet.programs.<id> = { text, tn, state: proposed|set|programming|ready, successes, mp, hours, messageId }`. The
   * rigger proposes a command; the GM sets its target number (the rigger may ask for a simpler one first); the
   * Non-Matrix Programming card reserves its memory on the deck's Storage Memory; the GM marks it ready once the hours
   * have passed; a Free Action makes it the chosen drones' standing order with no Comprehension Test. */
  const programsOn = () => { if (!r2Option("r2Preprogrammed")) throw new Error("pre-programmed commands are an optional rule (Rigger 2 p.89): turn it on in the system settings"); };
  // Acting on a CONNECTED network is the live operator's (or the GM's), not merely the deck's owner's (code review 6b r1 #5).
  const operatorOnly = (net, user) => { if (!user.isGM && !fromUuidSync(net.operator ?? "")?.testUserPermission(user, "OWNER")) throw new Error("only the network's operator does that"); };
  const programOf = (net, id) => { const p = net.programs?.[id]; if (!p) throw new Error("no such program"); return p; };
  gmOp("rcProgramPropose", ({ deckUuid, text = "" }, user) => rcQueue(async () => {
    programsOn();
    const deck = load(deckUuid, user), net = freshNet(deck);
    if (isCcss(deck)) throw new Error("a security system's commands aren't pre-programmed this way");
    if (!storageMp(deck)) throw new Error("the deck needs Storage Memory (Rigger 2 p.89)");
    const t = String(text).trim().slice(0, 200);
    if (!t) throw new Error("say what the command does — one specific task (Rigger 2 p.89)");
    const id = foundry.utils.randomID(16);
    (net.programs ??= {})[id] = { text: t, tn: 0, state: "proposed", at: Date.now() };
    await save(deck, net);
    return { id };
  }));
  gmOp("rcProgramTn", ({ deckUuid, id, tn }, user) => rcQueue(async () => {
    programsOn();
    if (!user.isGM) throw new Error("the GM sets a command's target number (Rigger 2 p.89)");
    const deck = fromUuidSync(deckUuid), net = freshNet(deck), p = programOf(net, id);
    if (!["proposed", "set"].includes(p.state)) throw new Error("that command is already programmed");
    const why = preprogramTnRefusal(tn, deckRating(deck));
    if (why) throw new Error(why);
    Object.assign(p, { tn: num(tn), state: "set" });
    return save(deck, net);
  }));
  gmOp("rcProgramRoll", ({ deckUuid, id, messageId }, user) => rcQueue(async () => {
    programsOn();
    const deck = load(deckUuid, user), net = freshNet(deck), p = programOf(net, id);
    if (p.state !== "set") throw new Error(p.state === "proposed" ? "the GM sets its target number first" : "that command is already programmed");
    const roller = programmer(deck, net);
    const msg = game.messages.get(messageId), test = msg?.flags?.sr2e?.test, bind = msg?.flags?.sr2e?.rcProgram;
    if (!test || !roller || test.actorUuid !== roller.uuid || bind?.deckUuid !== deck.uuid || bind.id !== id || num(bind.tn) !== num(p.tn)
      || num(test.baseTn) < num(p.tn) || ownDice(test) > programmingDice(roller) || tookMisc(test))
      throw new Error(`that isn't ${roller?.name ?? "the rigger"}'s Non-Matrix Programming Test for this command at TN ${p.tn}`);
    useCard(net, messageId);
    const { testTotalSuccesses } = await import("./rules/sr2e-rules.mjs");
    const successes = testTotalSuccesses(test), cost = preprogramCost(p.tn, successes);
    if (!cost) { delete net.programs[id]; await save(deck, net); return { failed: true }; }   // 0 successes: no program
    const used = Object.entries(net.programs).filter(([k, q]) => k !== id && ["programming", "ready"].includes(q.state)).reduce((n, [, q]) => n + num(q.mp), 0);
    if (used + cost.mp > storageMp(deck)) throw new Error(`it needs ${cost.mp} Mp; the deck's Storage Memory has ${storageMp(deck) - used} Mp free (Rigger 2 p.89)`);
    Object.assign(p, { state: "programming", successes, mp: cost.mp, hours: cost.hours, messageId });
    await save(deck, net);
    return { ...cost, successes };
  }));
  gmOp("rcProgramReady", ({ deckUuid, id }, user) => rcQueue(async () => {
    programsOn();
    if (!user.isGM) throw new Error("the GM says when the programming time has passed");
    const deck = fromUuidSync(deckUuid), net = freshNet(deck), p = programOf(net, id);
    if (p.state !== "programming") throw new Error("that command isn't being programmed");
    p.state = "ready";
    return save(deck, net);
  }));
  gmOp("rcProgramErase", ({ deckUuid, id }, user) => rcQueue(async () => {
    programsOn();
    const deck = load(deckUuid, user), net = freshNet(deck);
    programOf(net, id);
    delete net.programs[id];
    return save(deck, net);
  }));
  // Activation: a Free Action; the deck directs the drones automatically — their standing order, no Comprehension Test.
  gmOp("rcProgramRun", ({ deckUuid, id, vehicleUuids = [] }, user) => rcQueue(async () => {
    programsOn();
    const deck = load(deckUuid, user), net = freshNet(deck), p = programOf(net, id);
    if (p.state !== "ready") throw new Error("that command isn't ready");
    if (net.connection?.state !== "connected") throw new Error("connect the deck first");
    operatorOnly(net, user);
    if (carrierLostOf(net, "command", backupOf(net))) throw new Error(LOST_CMD());
    const vs = vehicleUuids.map(u => fromUuidSync(u));
    if (!vs.length || vs.some(v => v?.type !== "vehicle")) throw new Error("choose the drones");
    for (const v of vs) {
      const k = vKey(v.uuid);
      if (lostFor(net, k, "command")) throw new Error(LOST_CMD(v.name));
      if (!net.affiliated[k] || networkOf(v) !== deck) throw new Error(`${v.name} isn't affiliated with this network`);
      if (net.primary === k) throw new Error(`${v.name} is the primary: it takes no network commands (Rigger 2 p.65)`);
      if (!(await reachable(deck, v))) throw new Error(`${v.name} is out of the deck's range (Rigger 2 p.64)`);
    }
    const keys = vs.map(v => vKey(v.uuid));
    leaveGroups(net, keys);
    for (const k of keys) net.standingOrders[k] = { text: p.text, successes: num(p.successes), obeyed: true, program: id, rev: num(net.rev) + 1 };
    return save(deck, net);
  }));

  // Back-up channels (R2 p.89; 6b.5): the operator closes one channel and carries its functions on another (one move at
  // most), or ends the move. The closed channel's monitor and carrier wait unchanged.
  gmOp("rcBackup", ({ deckUuid, from = null, to = null }, user) => rcQueue(async () => {
    if (!r2Option("r2BackupChannels")) throw new Error("back-up channels are an optional rule (Rigger 2 p.89): turn it on in the system settings");
    const deck = load(deckUuid, user), net = freshNet(deck);
    if (isCcss(deck)) throw new Error("a security system is hardwired: no radio channels (Rigger 2 p.79)");
    if (net.connection?.state !== "connected") throw new Error("connect the deck first");
    operatorOnly(net, user);
    if (from) {
      const why = backupRefusal(net, from, to);
      if (why) throw new Error(why);
      net.backup = { from, to, at: Date.now() };
    } else delete net.backup;
    return save(deck, net);
  }));

  // A CRD on a server (R2 p.89–90; 6b.6): set or cleared while the CRD's network is disconnected. The server is a
  // conventional deck the same user may run, not itself connected or serving another CRD.
  gmOp("rcServe", ({ deckUuid, serverUuid = null }, user) => rcQueue(async () => {
    if (!r2Option("r2CrdServer")) throw new Error("the server system for CRDs is an optional rule (Rigger 2 p.89): turn it on in the system settings");
    const crd = load(deckUuid, user), net = freshNet(crd);
    if (!isCrd(crd)) throw new Error("only a cranial remote deck runs on a server (Rigger 2 p.89)");
    if (net.connection?.state === "connected") throw new Error("disconnect the CRD first");
    if (serverUuid) {
      const server = fromUuidSync(serverUuid);
      if (!server || !isRcDeck(server) || isCcss(server) || isCrd(server)) throw new Error("the server is a conventional remote-control deck (Rigger 2 p.89)");
      if (!mayRun(user, server)) throw new Error("not your deck");
      if (netOf(server)?.connection?.state === "connected") throw new Error("the server deck is running its own network: disconnect it first");
      if (rcIndex().decks.some(d => d !== crd && netOf(d)?.server === server.uuid)) throw new Error("that deck already serves another CRD");
      net.server = server.uuid;
    } else delete net.server;
    return save(crd, net);
  }));
}

/** Client helpers. */
export const rc = (op, args) => gmCall(op, args);

/** The deck's Storage Memory in Mp (Rigger 2 p.89, p.99: the accessory's rating), every unit bound to this deck. */
export function storageMp(deck) {
  const owner = deckActor(deck), sole = soleDeckId(owner);
  const own = (owner?.items ?? []).filter(i => rcRuleOf(i) === "storage-memory" && (i.flags?.sr2e?.deckId ?? sole) === deck.id).reduce((n, i) => n + num(i.system.rating), 0);
  return own + (serverOf(deck) ? storageMp(serverOf(deck)) : 0);   // a served CRD uses either deck's accessories (p.90)
}
/** Who programs the deck before the run: the character carrying it, else the network's operator. */
export function programmer(deck, net = netOf(deck)) {
  const holder = deckActor(deck);
  return holder?.type === "character" ? holder : (net?.operator ? fromUuidSync(net.operator) : null);
}
/** Non-Matrix Programming dice: the Computer skill's specialization, else the Computer skill itself. */
export function programmingDice(actor) {
  const sk = actor?.items?.find(i => i.type === "skill" && /^computer$/i.test(i.name));
  return nmpDice(actor) || num(sk?.system?.rating) || computerSkillOf(actor).rating;   // a chip-only Computer
}

/* ── The server system for CRDs (Rigger 2 p.89–90; 6b.6, optional) ──────────────────────────────────────────────
 * A cranial remote deck runs its network as a super-subscriber of a conventional deck: `rcNet.server` on the CRD's
 * network. The network's rating is the lower of the two; either deck's accessories count; its Flux and range are the
 * server's, centred on the server; the server controls one drone fewer; out of the server's range the CRD is dumped. */
export const isCrd = (deck) => deck?.type === "cyberware" && rcRuleOf(deck) === "rc-deck";
/** The live server of a CRD's network, or null (the option off, or the server gone). */
export function serverOf(deck) {
  const id = deck ? netOf(deck)?.server : null;
  if (!id || !r2Option("r2CrdServer")) return null;
  const s = fromUuidSync(id);
  return s && isRcDeck(s) && !isCcss(s) && !isCrd(s) && s !== deck ? s : null;
}
/** The network's effective rating: the lower of a served CRD's and its server's. */
export const deckRating = (deck) => { const r = num(deck?.system?.rating), s = serverOf(deck); return s ? Math.min(r, num(s.system.rating)) : r; };
/** Subscribers and affiliations the network allows: the effective rating's, one fewer each on a server (the CRD is one). */
export function netLimits(deck) {
  const l = deckLimits(deckRating(deck));
  return serverOf(deck) ? { subscribers: Math.max(0, l.subscribers - 1), affiliated: Math.max(0, l.affiliated - 1) } : l;
}
/** A CRD configured to run on a server while the option is on (the server may be gone). */
export const servedConfigured = (deck) => !!netOf(deck)?.server && r2Option("r2CrdServer");
/** Where a network transmits from: a served CRD's server, else the deck's holder (R2 p.90). */
export const txActor = (deck) => deckActor(serverOf(deck) ?? deck);
/**
 * The CRD's holder within its server's range (an unknown distance counts as in range, as everywhere in Part 5). A
 * configured server that is gone (deleted, or no longer a deck) is no link at all (code review 6b r1 #4).
 */
export async function crdLinked(deck) {
  if (!servedConfigured(deck)) return true;
  const server = serverOf(deck);
  if (!server) return false;
  const { distanceBetween } = await import("./vehicle-sensors.mjs");
  const d = distanceBetween(deckActor(deck), deckActor(server));
  if (d == null) return true;
  const r = fluxRange(deckFlux(server)), range = typeof r === "object" && r ? r.low : r;
  return range != null && d <= range;
}

/** The network's back-up channel move (R2 p.89; 6b.5) while the option is on, else null. */
export const backupOf = (net) => (net?.backup?.from && r2Option("r2BackupChannels") ? net.backup : null);

/** A logical channel's carrier is lost for THIS drone: the network's own, or a partial MIJI that filled it (R2 p.90; 6b.7). */
export const lostFor = (net, vk, ch) => (r2Option("r2PartialMiji") ? droneCarrierLost(net, vk, ch, backupOf(net)) : carrierLostOf(net, ch, backupOf(net)));
const LOST_CMD = (name) => `the command carrier is lost${name ? ` for ${name}` : ""}: it keeps its last orders until you reconnect (Rigger 2 p.71–72, 90)`;
