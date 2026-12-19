/**
 * Read-only lookups over Rigger 2 chases (docs/archive/plans/PLAN-vehicles-phase2.md 3.0). Kept apart from chase.mjs so
 * vehicle-play.mjs and actor.mjs can read chase state without an import cycle. Writes live in chase.mjs (GM only).
 */
import * as RCN from "./rc-net.mjs";
import { isRigger2 } from "./vehicle-mode.mjs";

/** A combat's chase record, or null. */
export const chaseOf = (combat) => combat?.getFlag?.("sr2e", "chase") ?? null;

/** Every combat holding a chase (only under Rigger 2). */
export function activeChases() {
  if (!isRigger2()) return [];
  return (game.combats?.contents ?? []).filter(c => chaseOf(c)?.entries);
}

/** The chase entry for this vehicle or pedestrian uuid: {combat, eid, entry}, or null. */
export function findEntry(uuid) {
  if (!uuid) return null;
  for (const combat of activeChases()) {
    for (const [eid, entry] of Object.entries(chaseOf(combat).entries ?? {})) if (entry?.uuid === uuid) return { combat, eid, entry };
  }
  return null;
}

/** The chase entry this character is aboard (as driver or passenger), or null. */
export function findAboard(uuid) {
  if (!uuid) return null;
  for (const combat of activeChases()) {
    for (const [eid, entry] of Object.entries(chaseOf(combat).entries ?? {})) {
      if (entry?.kind === "vehicle" && (entry.driver === uuid || (entry.aboard ?? []).includes(uuid))) return { combat, eid, entry };
    }
  }
  return null;
}

/** The entry this character DRIVES in an active chase, or null (Initiative step 5, p.44). */
export function drivenEntry(uuid) {
  const hit = findAboard(uuid);
  if (hit?.entry?.driver === uuid) return hit;
  // A hardwired network vehicle's live operator, physically aboard, drives it (R2 p.64; 5a.7, round 9 #1); a remote
  // captain or secondary-drone operator isn't driving here.
  return hit && !hit.entry.driver && (hit.entry.aboard ?? []).includes(uuid) && operatorOf(hit.entry) === uuid && hardwiredEntry(hit.entry) ? hit : null;
}
const hardwiredEntry = (entry) => {
  const v = fromUuidSync(entry.uuid), deck = v ? RCN.networkOf(v) : null;
  return !!RCN.netOf(deck)?.affiliated?.[RCN.vKey(v.uuid)]?.hardwired;
};

/** The driver of a vehicle under Rigger 2: the chase entry's driver, else `fallback(vehicle)` (controllerOf). */
export function chaseDriverUuid(vehicle) {
  return findEntry(vehicle?.uuid)?.entry?.driver ?? null;
}

/**
 * Rigger 2 networks (Part 5.0 chase integration): a networked vehicle's entry has no crew driver; its ACTION AUTHORITY
 * and dice come from the live network operator — read every time, never cached in the chase, so a takeover or a
 * disconnect is seen at once. Physical reads (who is aboard, occupant snapshots) keep `entry.driver` / `entry.aboard`.
 */
export function operatorOf(entry) {
  if (entry?.kind !== "vehicle" || entry.driver) return null;
  const v = fromUuidSync(entry.uuid);
  return (v && RCN.networkControllerOf(v)?.uuid) || null;
}
/** Who acts for a chase entry: its crew driver, else the network operator (5.0 `actingActorOf`). */
// An extended-range missile (R2 p.89; 6b.3) has no driver: it acts as itself (GM-owned), its Intelligence its skill.
export const actingActorOf = (entry) => (entry?.missile ? entry.uuid : entry?.driver || operatorOf(entry));

/** Every actor uuid a chase's round change refreshes (p.42): drivers, aboard characters, pedestrians. */
export function chaseUnion(chase) {
  const set = new Set();
  for (const e of Object.values(chase?.entries ?? {})) {
    if (!e) continue;
    if (e.kind === "pedestrian") set.add(e.uuid);
    if (e.driver) set.add(e.driver);
    const op = operatorOf(e);   // a network operator, once however many vehicles they run (Set)
    if (op) set.add(op);
    for (const u of e.aboard ?? []) set.add(u);
  }
  return [...set];
}

const LOCKED = new Set(["advancing", "initiative", "pointing", "refreshing"]);

/** Is this combat between "advancing" and the end of "refreshing" (3.0 step 5)? */
export const poolsLockedIn = (combat) => LOCKED.has(combat?.getFlag?.("sr2e", "roundTransition")?.stage);

/** Pool spends are refused for a participant of a combat whose turn is changing (3.0 step 5). */
export function poolsLocked(actor) {
  return lockingCombats(actor).length > 0;
}

/** Every combat whose staged round change locks this actor's pools (docs/archive/plans/PLAN-round-refresh-retry.md §1). */
export function lockingCombats(actor) {
  const uuid = actor?.uuid;
  if (!uuid) return [];
  return (game.combats?.contents ?? []).filter(c => poolsLockedIn(c)
    && (c.combatants.some(cb => cb.actor?.uuid === uuid) || chaseUnion(chaseOf(c)).includes(uuid)));
}

const lockLogged = new Set();
/**
 * The refusal text for a locked pool spend, logging (once per combat/stage/round/actor on this client) which
 * combat and stage hold the lock, so a stuck round change can be diagnosed (§1).
 */
export function poolLockMessage(actor) {
  const locks = lockingCombats(actor);
  for (const c of locks) {
    const lt = c.getFlag("sr2e", "roundTransition");
    const key = `${c.id}:${lt.stage}:${lt.to}:${actor.uuid}`;
    if (lockLogged.has(key)) continue;
    lockLogged.add(key);
    const receipt = `${c.id}:${lt.to}`;
    console.warn(`SR2E | pools locked for ${actor.uuid} by combat ${c.id} (${c.scene?.name ?? "no scene"}) round ${c.round} stage ${lt.stage}, receipt ${receipt}, has it: ${actor.getFlag("sr2e", "poolRefresh") === receipt}`);
  }
  const t = locks[0]?.getFlag("sr2e", "roundTransition");
  return `The Combat Turn is changing${t ? ` (${t.stage})` : ""} — try again in a moment. If it doesn't clear, the GM can use "Resume round change" in the combat tracker.`;
}

/** A chase action / slot record by id (3.0), or null. */
export const actionOf = (combatId, aid) => chaseOf(game.combats?.get(combatId))?.actions?.[aid] ?? null;
