/**
 * Extended-range missiles (Rigger 2 p.89; docs/archive/plans/PLAN-vehicles-phase2.md 6b.3, optional `r2ExtendedMissiles`).
 *
 * A guided missile launched at a target more than 2 km away (ruling 2026-12-02: the launch distance decides, the system
 * has no missile-range field) flies as a chase participant whose one goal is to close and collide: Handling 4,
 * Initiative = Intelligence + 2D6, a FIXED speed of 1,000 m/turn (anti-surface) or 5,000 m/turn (anti-air: an aircraft
 * target, ruling 2026-12-02), its Intelligence standing in for the driver's skill everywhere (R6-8), no pools.
 *
 * Owned by the launch record: `launches.<id>.extended = { actorUuid, eid, pid, speed, distance }`. The GM creates ONE
 * temporary vehicle actor (`_id` = the launch id, so a retry can't duplicate; `flags.sr2e.missile`), joins it to the
 * chase paired with its target and to the Combat. It moves its speed ONCE per Turn: a successful closing (Accelerate)
 * test spends the Turn's budget at once (`chase.turns.<r>.<eid>.moved`), the closing stage moves only what is left; it
 * may Ram once the budget left covers the distance (or at contact), the Ram spending that distance. A Ram that lands is
 * the missile's hit: the warhead's damage from the launch payload (R6-7), staged by the Ram test's successes through
 * the Part 4b missile path — never ram damage. Hit, broken lock or cancel: the launch is terminal and the GM removes
 * the missile (entry, pairs, combatant, actor); `reconcileExtended` finishes a removal a reload interrupted.
 */
import { r2Option } from "./vehicle-mode.mjs";
import { chaseOf } from "./chase-state.mjs";

export const EXTENDED_RANGE = 2000;   // metres (p.89: "an extended range greater than 2 kilometers")
const SPEEDS = { surface: 1000, air: 5000 };   // m/turn (p.89)
const AIRCRAFT = /wing|rotor|vtol|stol|lta|aircraft|plane|heli|copter|zeppelin|blimp|airship|vector/i;
const esc = (s) => foundry.utils.escapeHTML(String(s ?? ""));

/** Anti-air against an aircraft target, anti-surface otherwise (ruling 2026-12-02). */
export const missileSpeedFor = (target) => (target?.type === "vehicle" && AIRCRAFT.test(String(target.system?.vehicleType ?? "")) ? SPEEDS.air : SPEEDS.surface);

/** The chase entry id of a document in this combat's chase, or null. */
const entryOf = (ch, uuid) => Object.keys(ch?.entries ?? {}).find(k => ch.entries[k]?.uuid === uuid) ?? null;

/**
 * GM, right after a launch is recorded: make it an extended-range flight when the option is on, the combat holds a chase
 * with the target in it, and the target is more than 2 km away. Idempotent (the actor id and the launch record).
 */
export async function maybeExtend(holder, launchId, combat) {
  if (!r2Option("r2ExtendedMissiles") || !game.user.isGM) return null;
  const { launchesOf } = await import("./vehicle-missiles.mjs");
  const l = launchesOf(holder)[launchId];
  if (!l || (l.extended && !l.extended.pending) || ["resolved", "lost", "cancelled"].includes(l.state)) return l?.extended?.pending ? null : l?.extended ?? null;
  // Decided once: not extended → `extendCheck: "no"` (Phase 0 then strikes as usual).
  const notExtended = async () => { if (l.extendCheck === "pending" && !l.extended) await holder.update({ [`flags.sr2e.launches.${launchId}.extendCheck`]: "no" }); return null; };
  const ch = chaseOf(combat), tEid = entryOf(ch, l.targetUuid);
  if (!tEid) {
    if (l.extended?.pending) await missileGone({ holderUuid: holder.uuid, launchId, why: "loses its target: it left the chase" });
    return notExtended();
  }
  const S = await import("./vehicle-sensors.mjs");
  const source = fromUuidSync(l.sourceVehicleUuid), target = fromUuidSync(l.targetUuid);
  let d = l.extended?.pending ? Number(l.extended.distance) : S.distanceBetween(source, target);   // a pending one keeps its decision
  if (d == null) {   // no shared scene: the chase's own distance between the shooter and the target
    const sEid = entryOf(ch, l.sourceVehicleUuid);
    const p = Object.values(ch.pairs ?? {}).find(x => x && ((x.pursuer === sEid && x.quarry === tEid) || (x.quarry === sEid && x.pursuer === tEid)));
    d = p ? Number(p.distance) : null;
  }
  if (!(d > EXTENDED_RANGE)) return notExtended();
  const intelligence = Number(l.payload?.guided?.intelligence) || 0, speed = missileSpeedFor(target);
  // Recorded FIRST (code review 6b-2 r1 #4): Phase 0 skips a pending extension, and every step below is resumable.
  if (!l.extended) await holder.update({ [`flags.sr2e.launches.${launchId}.extended`]: { pending: true, distance: Math.round(d), speed } });
  const actor = game.actors.get(launchId) ?? await Actor.create({ _id: launchId, name: `${l.payload?.ammoName ?? "Missile"} (in flight)`, type: "vehicle",
    img: "icons/svg/explosion.svg",
    system: { vehicleType: "missile", handling: 4, speed, acceleration: 0, body: 1, armor: 0, signature: 2, pilot: intelligence },
    flags: { sr2e: { missile: { launchId, holderUuid: holder.uuid } } } }, { keepId: true });
  const { gmCall } = await import("./vehicle-play.mjs");
  const eid = entryOf(chaseOf(combat), actor.uuid)
    ?? (await gmCall("chaseAddEntry", { combatId: combat.id, uuid: actor.uuid, speed, missile: { launchId, holderUuid: holder.uuid, intelligence, speed } })).eid;
  const pid = Object.keys(chaseOf(combat).pairs ?? {}).find(k => chaseOf(combat).pairs[k]?.pursuer === eid)
    ?? await gmCall("chasePair", { combatId: combat.id, pursuer: eid, quarry: tEid, distance: Math.round(d) });
  if (!combat.combatants.some(c => c.actorId === actor.id)) {
    const r = await new Roll("2d6").evaluate();
    await combat.createEmbeddedDocuments("Combatant", [{ actorId: actor.id, initiative: intelligence + r.total, hidden: false }]);
  }
  const extended = { actorUuid: actor.uuid, eid, pid, speed, distance: Math.round(d) };
  await holder.update({ [`flags.sr2e.launches.${launchId}.extended`]: extended, [`flags.sr2e.launches.${launchId}.extendCheck`]: "done" });
  await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor: holder }), content: `<div class="sr2e-damage-result"><strong>🚀 ${esc(l.payload?.ammoName)}
    flies as an extended-range missile</strong> (Rigger 2 p.89): ${Math.round(d)} m to ${esc(target?.name)} at ${speed} m/turn
    (${speed === SPEEDS.air ? "anti-air" : "anti-surface"}), Handling 4, Intelligence ${intelligence}. It joins the chase to close and ram; it strikes
    when its Ram lands.</div>` });
  return extended;
}

/** Remove an extended missile from play (GM): its chase entry and pairs, its combatant, its actor. Idempotent. */
export async function removeMissile(launch, combat) {
  const ext = launch?.extended;
  if (!ext || !game.user.isGM) return;
  const { gmCall } = await import("./vehicle-play.mjs");
  // By the launch id (the actor's id), so a PENDING extension's pieces are found too (6b-2 r2 #3).
  const id = launch.id ?? fromUuidSync(ext.actorUuid ?? "")?.id ?? String(ext.actorUuid ?? "").split(".").pop();
  const eid = ext.eid ?? (game.actors.get(id) ? entryOf(chaseOf(combat), game.actors.get(id).uuid) : null);
  if (combat && eid && chaseOf(combat)?.entries?.[eid]) await gmCall("chaseRemoveEntry", { combatId: combat.id, eid }).catch(err => console.warn("SR2E | missile entry", err));
  const cbs = combat?.combatants.filter(c => c.actorId === id).map(c => c.id) ?? [];
  if (cbs.length) await combat.deleteEmbeddedDocuments("Combatant", cbs).catch(() => null);   // a parallel removal may have won
  if (game.actors.get(id) && !(eid && chaseOf(combat)?.entries?.[eid])) await game.actors.get(id).delete().catch(() => null);
}

/**
 * A missile Ram that landed (from the chase's resolve, GM): the warhead resolves through the Part 4b missile path from
 * the Ram card's successes; the launch is then terminal. The chase removes the missile once the action is done.
 */
export async function missileHit({ holderUuid, launchId, messageId }) {
  const { strikeFromTest } = await import("./vehicle-missiles.mjs");
  await strikeFromTest(holderUuid, launchId, messageId);
}

/** GM, on load and on each launch update: remove every missile whose launch is terminal (a removal cut short). */
export async function reconcileExtended() {
  if (!game.user.isGM) return;
  for (const a of game.actors.filter(x => x.getFlag("sr2e", "missile"))) {
    const m = a.getFlag("sr2e", "missile"), holder = fromUuidSync(m.holderUuid ?? "");
    const l = holder?.getFlag("sr2e", "launches")?.[m.launchId];
    if (!l || ["resolved", "lost", "cancelled"].includes(l.state)) await removeMissile(l ?? { extended: { actorUuid: a.uuid } }, game.combats.get(l?.combatId));
  }
}

/**
 * The flight ends without a hit (a missed Ram, its target or itself gone from the chase, GM): the launch is `lost` and
 * the missile leaves play (code review 6b-2 r1 #2, #5).
 */
export async function missileGone({ holderUuid, launchId, why = "misses" }) {
  const { launchesOf, settleExtended } = await import("./vehicle-missiles.mjs");
  const holder = fromUuidSync(holderUuid), l = launchesOf(holder)[launchId];
  if (!l?.extended) return;
  await settleExtended(holderUuid, launchId, "lost", why);
}
/** GM, each closing stage: finish any extension a stopped client left pending (6b-2 r1 #3, #4). */
export async function resumePending(combat) {
  if (!game.user.isGM || !r2Option("r2ExtendedMissiles")) return;
  for (const [id, x] of Object.entries(combat.getFlag("sr2e", "launchAdmit") ?? {}).flatMap(([, r]) => Object.entries(r ?? {}))) {
    const holder = fromUuidSync(x.holderUuid ?? ""), l = holder?.getFlag("sr2e", "launches")?.[id];
    if (l?.extended?.pending || l?.extendCheck === "pending") await maybeExtend(holder, id, combat).catch(err => console.error("SR2E | extended missile", err));
  }
}
