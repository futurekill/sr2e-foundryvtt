/**
 * The Karma Pool's ONE writer: the active GM (docs/archive/plans/PLAN-karma-writer.md).
 *
 * Every write of `system.karma.spent/drawn/burned` and of the Team Karma Pool happens here, inside ONE world-wide
 * queue on the active GM (`karmaQueue`), reached from any client through `karmaCall` (the `gmCall` request/reply).
 * Card spends, Karma dice, refreshes and every CLOSE of a test to Karma share that queue, so a spend either lands
 * before a close (and the close returns it) or sees the test closed and is refused.
 *
 * Lock order: `karmaQueue` is a LEAF — a step never enters another queue, never `gmCall`s, never waits on a player.
 * Callers holding another queue (`vdmg:`, the sequencers) may enter it.
 */
import { gmCall, gmOp } from "./vehicle-play.mjs";
import { karmaDebitUpdate, teamPoolOf, teamAvailable, teamPoolMigrate, teamDraw, teamBurn, testTotalSuccesses } from "./rules/sr2e-rules.mjs";

const esc = (s) => foundry.utils.escapeHTML(String(s ?? ""));

let chain = Promise.resolve();
/** Run `fn` in the world-wide Karma queue (the active GM's client only). */
export function karmaQueue(fn) {
  const run = chain.then(fn);
  chain = run.catch(() => {});
  return run;
}
/** Resolves once every queued Karma write on this client has landed (tests). */
export const karmaSettled = () => chain;

/** K5: abort a write if this client stopped being the active GM (the one residual: no server compare-and-set). */
export function assertWriter() {
  if (!game.users.activeGM?.isSelf) throw new Error("the active GM changed — try again");
}
/** An update that a hook cancelled resolves without a document: treat it as a failure (r3 #6). */
export async function checked(doc, update, what = "Karma") {
  assertWriter();
  const out = await doc.update(update);
  if (!out) throw new Error(`the ${what} update was cancelled`);
  return out;
}

/** Ask the active GM to run a Karma op; returns its result. */
export function karmaCall(op, args = {}) {
  return gmCall("karma", { op, ...args });
}

const OPS = {};
/** Register the GM op (sr2e.mjs at init — not at import, which can run inside an import cycle). */
export function registerKarmaOps() {
  gmOp("karma", ({ op, ...args } = {}, user) => {
    const fn = OPS[op];
    if (!fn) throw new Error(`unknown Karma op ${op}`);
    return fn(args, user);
  });
}

const owns = (user, actor) => !!user && (user.isGM || !!actor?.testUserPermission?.(user, "OWNER"));
async function actorOf(uuid) {
  const a = uuid ? await fromUuid(uuid).catch(() => null) : null;
  if (!a?.system?.karma) throw new Error("that actor has no Karma Pool");
  return a;
}

/* ── Card spends and Karma dice ─────────────────────────────────────────────────────────────────────────────── */

/** A Karma action on a test card (reroll / avoidGlitch / buySuccess), run on the GM (actor.mjs `_karmaSpendOnGM`). */
OPS.spend = async ({ messageId, action, tx, oopsClaimed = false }, user) => {
  const message = game.messages.get(messageId);
  const state = message?.flags?.sr2e?.test;
  if (!state) return { warn: "That card has no test." };
  const actor = await actorOf(state.actorUuid);
  if (!owns(user, actor)) throw new Error(`${user?.name} may not spend ${actor.name}'s Karma`);
  // A ritual's tests are the GM's (p.135): only the GM running it spends Karma on them.
  if (message.getFlag("sr2e", "ritualTest") && !user?.isGM) return { warn: "Karma on a ritual's tests is spent by the GM running the ritual." };
  const out = await karmaQueue(() => actor._karmaSpendOnGM(message, action, { tx, oopsClaimed }));
  // Dependent cards and the substance ledger don't touch Karma: outside the queue.
  if (out?.state) await actor._afterKarmaSpend(message, out.state).catch(err => console.error("SR2E | after a Karma spend", err));   // the spend is committed
  return out ? { warn: out.warn, done: !!out.state } : null;
};

/** Karma dice bought before a roll (Buy Additional Dice, p.191): debit min(n, pool, cap) and return what was paid. */
OPS.dice = async ({ actorUuid, n, cap, tx }, user) => {
  const actor = await actorOf(actorUuid);
  if (!owns(user, actor)) throw new Error(`${user?.name} may not spend ${actor.name}'s Karma`);
  return karmaQueue(async () => {
    const prior = actor.getFlag("sr2e", "karmaTx")?.[tx];
    if (prior != null) return Number(prior) || 0;   // a retried request
    const k = actor.system.karma;
    const paid = Math.max(0, Math.min(Math.floor(Number(n) || 0), Math.floor(Number(cap) || 0), k.pool ?? 0));
    if (!paid) return 0;
    const { update } = karmaDebitUpdate(k, paid);
    await checked(actor, { ...update, [`flags.sr2e.karmaTx.${tx}`]: paid });
    return paid;
  });
};

/** Pay `n` Karma dice for a roll from any client; 0 (with a warning) when it can't be paid. */
export async function payKarmaDice(actor, n, cap) {
  if (!(n > 0)) return 0;
  try { return await karmaCall("dice", { actorUuid: actor.uuid, n, cap, tx: foundry.utils.randomID(16) }); }
  catch (err) {
    ui.notifications.warn(`SR2E | Karma dice not added: ${err.message}`);
    return 0;
  }
}

/* ── Closing a test to Karma ────────────────────────────────────────────────────────────────────────────────── */

/** May `user` close this test? (r4 #2, r5 #1, r6 #1) */
function mayClose(user, state, messageId, resolverCardId) {
  if (!user) return false;
  if (user.isGM) return true;
  const roller = fromUuidSync(state.actorUuid);
  if (owns(user, roller)) return true;
  const card = resolverCardId ? game.messages.get(resolverCardId) : null;
  if (!card) return false;
  const author = card.author;
  if (!(author?.isGM || (roller && roller.testUserPermission(author, "OWNER")))) return false;
  const f = card.flags?.sr2e ?? {};
  const names = (o) => o && typeof o === "object" && (o.testMessageId === messageId || (o.closes ?? []).includes?.(messageId));
  if (!((f.closesTests ?? []).includes(messageId) || Object.values(f).some(names))) return false;
  // The defender on that card: a `…Uuid` field of the card naming an actor or token the user owns (the card's
  // author — the roller's owner or a GM — wrote those fields).
  const uuids = Object.values(f).flatMap(o => o && typeof o === "object"
    ? Object.entries(o).filter(([k, v]) => /uuid$/i.test(k) && typeof v === "string").map(([, v]) => v) : []);
  return uuids.some(u => owns(user, fromUuidSync(u)));
}

OPS.close = async ({ messageId, resolverCardId = null }, user) => {
  const message = game.messages.get(messageId);
  const state = message?.flags?.sr2e?.test;
  if (!state) return { successes: 0, test: null };
  // Re-closing a closed test changes nothing: anyone may read its final total.
  if (!state.closed && !mayClose(user, state, messageId, resolverCardId)) throw new Error(`${user?.name} may not close that test`);
  return karmaQueue(async () => {
    const live = game.messages.get(messageId);
    let st = live?.flags?.sr2e?.test;
    if (!st) return { successes: 0, test: null };
    if (!st.closed) {
      const { renderSuccessTestCard } = await import("./documents/actor.mjs");
      await checked(live, { content: renderSuccessTestCard({ ...st, closed: true }), "flags.sr2e.test.closed": true }, "test card");
      st = game.messages.get(messageId)?.flags?.sr2e?.test;
      if (!st?.closed) throw new Error("the test did not close");   // r3 #7
    }
    return { successes: testTotalSuccesses(st), test: st };
  });
};

/**
 * Close a test to Karma and read its FINAL successes (plan 4). A resolver that uses a test's successes reads them
 * from here, never from a value captured at roll time. A defender passes the card it resolves.
 * @returns {Promise<{successes:number, test:object|null}>}
 */
export function closeTestForKarma(messageId, { resolverCardId = null } = {}) {
  if (!messageId) return Promise.resolve({ successes: 0, test: null });
  return karmaCall("close", { messageId, resolverCardId });
}

/* ── Refresh (p.191: the Karma Pool returns with the next encounter) ───────────────────────────────────────── */

OPS.refresh = async ({ actorUuid, receipt = null }, user) => {
  const actor = await actorOf(actorUuid);
  if (!owns(user, actor)) throw new Error(`${user?.name} may not refresh ${actor.name}'s Karma Pool`);
  return karmaQueue(async () => {
    if (receipt && actor.getFlag("sr2e", "karmaRefresh") === receipt) return false;
    const k = actor.system.karma;
    const upd = {};
    if ((k.spent ?? 0) !== 0) upd["system.karma.spent"] = 0;
    if ((k.drawn ?? 0) !== 0) upd["system.karma.drawn"] = 0;
    if (actor.getFlag("sr2e", "karmaTx")) upd["flags.sr2e.-=karmaTx"] = null;
    if (receipt) upd["flags.sr2e.karmaRefresh"] = receipt;
    if (!foundry.utils.isEmpty(upd)) await checked(actor, upd);
    return true;
  });
};

/** Return this actor's Karma Pool for the next encounter (any client; the GM writes it). */
export function refreshKarma(actor, receipt = foundry.utils.randomID(16)) {
  return karmaCall("refresh", { actorUuid: actor.uuid, receipt });
}

/* ── The Team Karma Pool (p.191) ────────────────────────────────────────────────────────────────────────────── */

/** The pool as everyone reads it: `{ full, used, available, burnt }`. */
export function teamPool() {
  let raw = null;
  try { raw = game.settings.get("sr2e", "teamKarmaPool"); } catch { /* not registered yet */ }
  const p = teamPoolOf(raw);
  return { ...p, available: teamAvailable(p) };
}
const setPool = async (p) => { assertWriter(); await game.settings.set("sr2e", "teamKarmaPool", teamPoolOf(p)); };
/** Every character that can hold Team Karma: world actors and unlinked token actors (they keep their own `drawn`). */
const characters = () => {
  const seen = new Map();
  for (const a of game.actors) if (a.type === "character") seen.set(a.uuid, a);
  for (const s of game.scenes) for (const t of s.tokens) if (!t.actorLink && t.actor?.type === "character") seen.set(t.actor.uuid, t.actor);
  return [...seen.values()];
};
const chat = (content, extra = {}) => ChatMessage.create({ content, ...extra });

/** The active GM at `ready`: migrate the old Number setting once (by value), then finish stray burns. */
export async function teamKarmaReady() {
  if (!game.users.activeGM?.isSelf) return;
  await karmaQueue(async () => {
    if (game.settings.get("sr2e", "teamKarmaPool") == null) {
      const drawn = characters().reduce((s, a) => s + Math.max(0, a.system.karma?.drawn ?? 0), 0);
      await setPool(teamPoolMigrate(game.settings.get("sr2e", "teamKarma") ?? 0, drawn));
    }
    await reconcileTeamBurns();
  }).catch(err => console.error("SR2E | Team Karma ready", err));
}

/** Apply every `teamBurnTx` stamp not yet in `burnt`, remove the stamps, prune `burnt` (inside the queue). */
async function reconcileTeamBurns() {
  let pool = teamPoolOf(game.settings.get("sr2e", "teamKarmaPool"));
  const stamped = characters().filter(a => !foundry.utils.isEmpty(a.getFlag("sr2e", "teamBurnTx") ?? {}));
  for (const a of stamped) for (const [tx, n] of Object.entries(a.getFlag("sr2e", "teamBurnTx"))) pool = teamBurn(pool, tx, n);
  await setPool(pool);
  for (const a of stamped) await checked(a, { "flags.sr2e.-=teamBurnTx": null }).catch(err => console.error("SR2E | team burn stamp", err));
  const still = new Set(characters().flatMap(a => Object.keys(a.getFlag("sr2e", "teamBurnTx") ?? {})));
  const burnt = Object.fromEntries(Object.entries(pool.burnt).filter(([tx]) => still.has(tx)));
  if (Object.keys(burnt).length !== Object.keys(pool.burnt).length) await setPool({ ...pool, burnt });
}

/** Inside the queue: a drawn point bought a success (the spend's stamp is already on the actor). */
export async function applyTeamBurn(actor, tx, n) {
  await setPool(teamBurn(teamPoolOf(game.settings.get("sr2e", "teamKarmaPool")), tx, n));
  await checked(actor, { [`flags.sr2e.teamBurnTx.-=${tx}`]: null }).catch(err => console.error("SR2E | team burn stamp", err));
}

OPS.teamDraw = async ({ actorUuid, asked }, user) => {
  const actor = await actorOf(actorUuid);
  if (actor.type !== "character" || !owns(user, actor)) throw new Error(`${user?.name} may not draw for ${actor.name}`);
  return karmaQueue(async () => {
    const { pool, grant } = teamDraw(teamPoolOf(game.settings.get("sr2e", "teamKarmaPool")), asked);
    const name = esc(actor.name);
    if (grant < 1) { await chat(`The Team Karma Pool is empty: ${name} draws nothing.`, { whisper: [user.id] }); return 0; }
    await setPool(pool);
    try { await checked(actor, { "system.karma.drawn": (actor.system.karma.drawn ?? 0) + grant }); }
    catch (err) { await setPool({ ...pool, used: pool.used - grant }); throw err; }
    await chat(`<strong>${name}</strong> draws <strong>${grant}</strong> from the Team Karma Pool${grant < asked ? ` (asked for ${asked}; that was all it held)` : ""}.`,
      { speaker: ChatMessage.getSpeaker({ actor }) });
    return grant;
  });
};

OPS.teamGive = async ({ actorUuid, asked }, user) => {
  const actor = await actorOf(actorUuid);
  if (actor.type !== "character" || !owns(user, actor)) throw new Error(`${user?.name} may not contribute for ${actor.name}`);
  return karmaQueue(async () => {
    const k = actor.system.karma;
    // Only the character's OWN unspent capacity (p.191: gone for good).
    const give = Math.min(Math.floor(Number(asked) || 0), Math.max(0, (k.poolMax ?? 0) - (k.spent ?? 0)));
    if (give < 1) return 0;
    await checked(actor, { "system.karma.burned": (k.burned ?? 0) + give });
    const pool = teamPoolOf(game.settings.get("sr2e", "teamKarmaPool"));
    try { await setPool({ ...pool, full: pool.full + give }); }
    catch (err) { await checked(actor, { "system.karma.burned": k.burned ?? 0 }); throw err; }
    await chat(`<strong>${esc(actor.name)}</strong> contributes <strong>${give}</strong> Karma Pool to the Team Karma Pool.`,
      { speaker: ChatMessage.getSpeaker({ actor }) });
    return give;
  });
};

/** GM only: add to (or take from) the pool's value; or set it (`set`). */
OPS.teamAdjust = async ({ delta = 0, set = null }, user) => {
  if (!user?.isGM) throw new Error("only a GM changes the Team Karma Pool directly");
  return karmaQueue(async () => {
    const p = teamPoolOf(game.settings.get("sr2e", "teamKarmaPool"));
    const full = Math.max(0, set != null ? Math.floor(Number(set) || 0) : p.full + Math.floor(Number(delta) || 0));
    await setPool({ ...p, full });   // `used` stays: loans still held count until the refresh
    return full;
  });
};

/**
 * GM only: the Team Karma Pool returns for the next encounter (p.191) — one queue step: finish stray burns, clear
 * every character's drawn points (unused loans lapse), THEN free the used points (r5 #2).
 */
OPS.teamRefresh = async (_args, user) => {
  if (!user?.isGM) throw new Error("only a GM refreshes the Team Karma Pool");
  return karmaQueue(async () => {
    await reconcileTeamBurns();
    for (const a of characters()) if ((a.system.karma?.drawn ?? 0) > 0) await checked(a, { "system.karma.drawn": 0 });
    const p = teamPoolOf(game.settings.get("sr2e", "teamKarmaPool"));
    if (p.used) await setPool({ ...p, used: 0 });
    return true;
  });
};
