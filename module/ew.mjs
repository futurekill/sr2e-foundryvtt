/**
 * Electronic warfare against remote-control networks — Part 5b-1 (Rigger 2 p.68–72; docs/archive/plans/PLAN-vehicles-phase2.md 5b.0–
 * 5b.3, 5b.5–5b.6). Rules arithmetic: module/rules/ew-rules.mjs. Everything here is a GM op run in `rc-control`.
 *   TARGET deck  `flags.sr2e.rcNet`: monitors.<channel>.entries.<eventId> { op, attackerKey, attackerRating, boxes, at },
 *     carriers.<channel> = "lost" (absent = connected), freqGen, alert, bogus.<eventId>, ew.<aid> (a MIJI exchange).
 *   INTRUDER deck `flags.sr2e.ewIntercepts.<netKey>` = { channels, gmChooses, freqGen } (valid only at the target's
 *     current freqGen), `flags.sr2e.ewDecrypted.<netKey>` = freqGen.
 * Every roll is a success-test card the player makes on their own client; the op checks it against the rules (its own
 * dice and base TN, no situational misc dice) and settles each card once (the target network's `usedCards`).
 * A filled channel's authority (5b.0) is `rcNet.channelAuthority.<channel>`; the interference contest (5b.4) is separate.
 */
import { gmOp, gmCall } from "./vehicle-play.mjs";
import * as RC from "./rc-net.mjs";
import * as EW from "./rules/ew-rules.mjs";
import { rcRuleOf } from "./rules/drone-rules.mjs";
import { fluxRange } from "./rules/vehicle-sensor-rules.mjs";
import { comprehensionTest, SKILL_SUCCESS_TABLE, ccssNextStep, ccssStepOutcome, vigilanceCount, rcombatControlCap, rcombatDamage,
  rcombatOutcome, rcombatSchedule } from "./rules/drone-rules.mjs";
import { isRigger2, r2Option } from "./vehicle-mode.mjs";

const num = (n) => Number(n) || 0;
const esc = (s) => foundry.utils.escapeHTML(String(s ?? ""));
export const netKey = (deck) => RC.vKey(deck.uuid);

/* ── Equipment and skills ─────────────────────────────────────────────────────────────────────────────────────── */

/** The rating of a deck module (`protocol-emulation`, `decryption`, `rc-encryption`, `rc-eccm`) bound to this deck. */
export function moduleRating(deck, rule) {
  const owner = RC.deckActor(deck);
  // A module in a cyberdeck (a decker decking a rigged system, p.80) needs no binding when the actor has one cyberdeck.
  const sole = isCyberdeck(deck) ? ((owner?.items ?? []).filter(isCyberdeck).length === 1 ? deck.id : null) : RC.soleDeckId(owner);
  const own = (owner?.items ?? []).filter(i => rcRuleOf(i) === rule && (i.flags?.sr2e?.deckId ?? sole) === deck.id)
    .reduce((m, i) => Math.max(m, num(i.system.rating)), 0);
  const server = RC.serverOf(deck);   // a served CRD: either deck's accessories (R2 p.90)
  return server ? Math.max(own, moduleRating(server, rule)) : own;
}
/** The holder's working ECM suite rating (a vehicle's transmitters, Part 4a), else 0. */
export async function ecmOf(deck) {
  const owner = RC.deckActor(deck);
  if (owner?.type !== "vehicle") return 0;
  const { transmitters } = await import("./vehicle-sensors.mjs");
  return transmitters(owner).filter(t => t.kind === "ecm" && t.working).reduce((m, t) => Math.max(m, num(t.rating)), 0);
}
/**
 * A concentration's dice: the concentration's rating, or the general skill's (Companion p.48: no modifier for using
 * your own general skill). `electronicWarfare` and `controlSystems` are Electronics concentrations (R2 p.16).
 */
export function concentrationDice(actor, concRe, skillRe = /^electronics$/i) {
  let best = 0;
  for (const sk of actor?.items?.filter(i => i.type === "skill") ?? []) {
    if (concRe.test(sk.name)) best = Math.max(best, num(sk.system.rating));
    if (skillRe.test(sk.name)) {
      best = Math.max(best, num(sk.system.rating));
      if (concRe.test(sk.system.concentration?.name ?? "")) best = Math.max(best, num(sk.system.concentration.rating));
    }
  }
  return best;
}
export const ewSkillDice = (actor) => concentrationDice(actor, /electronic warfare/i);
export const controlSystemsDice = (actor) => concentrationDice(actor, /control systems/i);
/**
 * The most dice a player may roll on an Electronics-concentration test: the best of each eligible skill's OWN dice plus
 * its OWN passive dice (Improved Ability, Enhanced Articulation, a reflex recorder; Shadowtech p.27, p.34) — a skill's
 * bonus never rides on another skill's rating. Only the dice limit: as a TN or a Task Pool cap it stays the rating.
 */
function maxDiceWithPassive(actor, concRe) {
  let best = 0;
  for (const sk of actor?.items?.filter(i => i.type === "skill") ?? []) {
    const own = (rating, tier) => num(rating) > 0 ? num(rating) + (actor._passiveSkillDice?.(sk.name, tier) ?? 0) : 0;
    if (concRe.test(sk.name)) best = Math.max(best, own(sk.system.rating, "base"));
    if (/^electronics$/i.test(sk.name)) {
      best = Math.max(best, own(sk.system.rating, "base"));
      if (concRe.test(sk.system.concentration?.name ?? "")) best = Math.max(best, own(sk.system.concentration.rating, "concentration"));
    }
  }
  return Math.max(best, concentrationDice(actor, concRe));   // never below the rating-only dice
}
export const ewMaxDice = (actor) => maxDiceWithPassive(actor, /electronic warfare/i);
export const controlSystemsMaxDice = (actor) => maxDiceWithPassive(actor, /control systems/i);
/** Task Pool dice on an equipment-rolled test are capped at Electronics or the concentration in use (R5-7). */
export const taskCap = (actor) => concentrationDice(actor, /electronic warfare|control systems/i);

/* ── Records ──────────────────────────────────────────────────────────────────────────────────────────────────── */

export const freqGen = (net) => num(net?.freqGen);
/** The intruder's live intercept of a network (valid only at the target's current frequency generation). */
export function interceptOf(intruderDeck, targetDeck) {
  const rec = intruderDeck?.flags?.sr2e?.ewIntercepts?.[netKey(targetDeck)];
  return rec && num(rec.freqGen) === freqGen(RC.netOf(targetDeck)) ? rec : null;
}
export const carrierLost = (net, channel) => net?.carriers?.[channel] === "lost";   // a PHYSICAL carrier
/** The intruder holds a LOGICAL channel: its physical carrier is intercepted (back-up channels route it, R2 p.89). */
export function holdsChannel(intruder, target, ch) {
  return !!interceptOf(intruder, target)?.channels?.includes(EW.route(RC.backupOf(RC.netOf(target)), ch));
}
export const channelBoxesOf = (net, channel) => EW.channelBoxes(net?.monitors?.[channel]);

/**
 * A filled channel's authority (p.70; 5b.0): a meaconing or intrusion entry that fills a channel to 10 lets its intruder
 * perform that channel's operations through their own deck. Valid only while the intruder's deck is still connected
 * under the same operator and its intercept still matches the target's frequencies; the owner's reconnection ends it.
 * Returns { actor, deck, auth } for the intruder, or null.
 */
export function channelAuthority(targetDeck, channel) {
  const net = RC.netOf(targetDeck), auth = net?.channelAuthority?.[channel];
  if (!auth || num(auth.freqGen) !== freqGen(net)) return null;
  const deck = fromUuidSync(auth.deckUuid ?? ""), inet = RC.netOf(deck);
  if (!deck || inet?.connection?.state !== "connected" || inet.operator !== auth.operator) return null;
  if (auth.connGen == null || num(inet.connection.gen) !== num(auth.connGen)) return null;   // the intruder exited since (c5b1 r1 #2)
  if (!holdsChannel(deck, targetDeck, channel)) return null;
  const actor = fromUuidSync(auth.operator);
  return actor ? { actor, deck, auth } : null;
}
/**
 * The intruder's hold over ONE drone's command channel: the network's channel authority (5b.0), or a live partial
 * meaconing/intrusion that filled that drone's command carrier (R2 p.90; 6b.7) under the same intercept and connection.
 * → { eventId } or null.
 */
export function commandAuthority(intruder, target, op, vk) {
  const full = channelAuthority(target, "command");
  if (full?.actor === op) return { eventId: full.auth.eventId };
  const net = RC.netOf(target), phys = EW.route(RC.backupOf(net), "command"), inet = RC.netOf(intruder);
  for (const [aid, p] of Object.entries(livePartial(net))) {
    if (p?.state !== "live" || !p.authority || p.attackerKey !== intruder.uuid || p.intruderOp !== op?.uuid) continue;
    if (!(p.drones ?? []).includes(vk) || !(p.filled?.[phys] ?? []).includes(vk)) continue;
    if (num(p.authority.freqGen) !== freqGen(net) || inet?.connection?.state !== "connected" || num(inet.connection.gen) !== num(p.authority.connGen)) continue;
    if (!holdsChannel(intruder, target, "command")) continue;
    return { eventId: aid };
  }
  return null;
}
/** Who performs a channel's operations (5b.0): the intruder while their authority stands, else the network's operator. */
export function channelActor(targetDeck, channel) {
  const a = channelAuthority(targetDeck, channel);
  if (a) return a.actor;
  const op = RC.netOf(targetDeck)?.operator;
  return op ? fromUuidSync(op) : null;
}

/** The degradation a drone's own test takes (5b.3): command and system channels, meaconing; not when it's the primary. */
export function droneTestMod(vehicle) {
  const net = RC.netOf(RC.networkOf(vehicle));
  if (!(net?.monitors || net?.partial || RC.backupOf(net)) || RC.droneModeOf(vehicle) === "primary") return 0;
  // This drone's own view: the network's monitors plus any partial MIJI that includes it (R2 p.90; 6b.7).
  const backup = RC.backupOf(net);
  return EW.degradationMod(EW.droneMonitors(net.monitors, livePartial(net), RC.vKey(vehicle.uuid), backup), "drone", ["command", "system"], backup);
}
/** Partial operations while the option is on (none otherwise: a switched-off rule affects nothing). */
const livePartial = (net) => (r2Option("r2PartialMiji") ? net?.partial ?? {} : {});
/** A network's degradation for one kind of test (comprehension, ivis, indirect …) on the given channels. */
/** One drone's degradation for a kind of test: the network's monitors plus any partial MIJI on it (6b.7; 6b-2 r1 #10). */
export function droneNetTestMod(deck, vk, kind, channels) {
  if (!isRigger2()) return 0;
  const net = RC.netOf(deck), backup = RC.backupOf(net);
  return EW.degradationMod(EW.droneMonitors(net?.monitors ?? {}, livePartial(net), vk, backup), kind, channels, backup);
}
export const netTestMod = (deck, kind, channels) => !isRigger2() ? 0 : EW.degradationMod(RC.netOf(deck)?.monitors ?? {}, kind, channels, RC.backupOf(RC.netOf(deck)));
/**
 * The remotely rigged drone's simsense jamming, on EVERY Success Test of the rigger like a damage modifier (p.72; 5b.3):
 * the rigger's live primary through a network, its simsense channel counted once.
 */
export function riggerSimsenseMod(actor) {
  if (!actor?.uuid || !isRigger2()) return 0;   // persisted monitors never reach core-rules tests (c5b1 r1 #6)
  for (const deck of RC.rcIndex().byOperator.get(actor.uuid) ?? []) {
    const net = RC.netOf(deck);
    if (net?.connection?.state !== "connected" || !net.primary) continue;
    const backup = RC.backupOf(net);
    return EW.degradationMod(EW.droneMonitors(net.monitors ?? {}, livePartial(net), net.primary, backup), "riggerAll", ["simsense"], backup);
  }
  return 0;
}

/* ── Card checks ──────────────────────────────────────────────────────────────────────────────────────────────── */

/**
 * A rolled card made by `actor` for this EW step: its own dice ≤ `maxDice`, Task Pool dice ≤ the Electronics cap,
 * its BASE TN ≥ `minTn`, no situational misc dice, settled once. Returns the test state.
 */
export function checkCard(net, messageId, { kind, actor, maxDice, minTn, bind = {} }) {
  const msg = game.messages.get(messageId), test = msg?.flags?.sr2e?.test, ew = msg?.flags?.sr2e?.ew;
  if (!test || ew?.kind !== kind || test.actorUuid !== actor?.uuid) throw new Error("that isn't this electronic-warfare test's card");
  // The card was rolled for THIS state (c5b1 r1 #3): a frequency switch, a new exchange or a changed authority voids it.
  for (const [k, v] of Object.entries(bind)) if (String(ew[k] ?? "") !== String(v ?? "")) throw new Error("that card was rolled before the network changed: not counted");
  const own = (test.dice ?? []).filter(d => d.sourceKey === "base").length;
  const task = (test.dice ?? []).filter(d => d.sourceKey === "pool:task").length;
  if ((test.dice ?? []).some(d => d.sourceKey === "misc") || own > maxDice || task > taskCap(actor) || test.baseTn == null || num(test.baseTn) < minTn)
    throw new Error(`that card wasn't rolled as the rules say: at most ${maxDice} dice (+ Task Pool up to Electronics) vs TN ${minTn} or more`);
  RC.useCard(net, messageId);
  return test;
}
const successesOf = async (test) => (await import("./rules/sr2e-rules.mjs")).testTotalSuccesses(test);
const whisperTo = (actor) => game.users.filter(u => u.isGM || (actor && actor.testUserPermission(u, "OWNER"))).map(u => u.id);
export const card = (content, actor, extra = {}) => ChatMessage.create({ content: `<div class="sr2e-damage-result">${content}</div>`,
  speaker: ChatMessage.getSpeaker({ actor }), whisper: whisperTo(actor), ...extra });

/** Both decks within the LEAST powerful device's range (p.68; Part 4a.3). An unknown distance counts as in range. */
async function inRange(a, b) {
  const { distanceBetween } = await import("./vehicle-sensors.mjs");
  const d = distanceBetween(RC.txActor(a), RC.txActor(b));   // a served CRD transmits from its server (code review 6b r1 #6)
  if (d == null) return true;
  const range = (deck) => { const r = fluxRange(RC.deckFlux(deck)); return typeof r === "object" && r ? r.low : r; };
  const ra = range(a), rb = range(b);
  if (ra == null || rb == null) return false;
  return d <= Math.min(ra, rb);
}

/** The intruding device's range in metres: its ECM suite's (jamming with ECM) or its deck's; null = unknown. */
export async function deviceRange(deck, withEcm) {
  if (withEcm) {
    const S = await import("./vehicle-sensors.mjs"), owner = RC.deckActor(deck);
    const ecm = S.transmitters(owner).filter(t => t.kind === "ecm" && t.working).sort((a, b) => b.rating - a.rating)[0];
    return ecm ? S.txFlux(owner, ecm)?.range ?? null : null;
  }
  const r = fluxRange(RC.deckFlux(deck));
  return typeof r === "object" && r ? r.low : r;
}
/** Within range: an unknown distance or range counts (as interception does); otherwise distance ≤ range. */
export async function withinRange(a, b, range) {
  const { distanceBetween } = await import("./vehicle-sensors.mjs");
  const d = distanceBetween(a, b);
  return d == null || range == null || d <= range;
}
/** The target network's affiliated drones within the intruding device's range (a known distance only: fail closed). */
export async function dronesInRange(intruder, target, range) {
  const { distanceBetween } = await import("./vehicle-sensors.mjs");
  const from = RC.txActor(intruder), out = [];
  for (const [vk, a] of Object.entries(RC.netOf(target)?.affiliated ?? {})) {
    const d = distanceBetween(from, fromUuidSync(a.uuid ?? ""));
    if (d != null && range != null && d <= range) out.push(vk);
  }
  return out;
}

/** A served CRD out of its server's range (or whose server is gone) transmits nothing: no EW (code review 6b r2 #4). */
async function mustBeLinked(deck) {
  if (RC.servedConfigured(deck) && !(await RC.crdLinked(deck))) throw new Error("your CRD has lost its server: out of its range, or the server is gone (Rigger 2 p.90)");
}
export { mustBeLinked };

function loadPair(intruderDeckUuid, targetDeckUuid, user) {
  const intruder = fromUuidSync(intruderDeckUuid);
  if (!intruder || !RC.isRcDeck(intruder) || !RC.mayRun(user, intruder)) throw new Error("not your deck");   // a taken network answers to its taker (5b.4)
  const target = fromUuidSync(targetDeckUuid);
  if (!target || !RC.isRcDeck(target) || target === intruder) throw new Error("choose another network's deck");
  if (RC.isCcss(target) || RC.isCcss(intruder)) throw new Error(RC.CCSS_HARDWIRED);
  const op = RC.netOf(intruder)?.operator ? fromUuidSync(RC.netOf(intruder).operator) : null;
  if (!op) throw new Error("connect your deck first: its operator makes the tests");
  return { intruder, target, op };
}

/* ── Ops ──────────────────────────────────────────────────────────────────────────────────────────────────────── */

/* ── Accessing a security system (Rigger 2 p.79–80; plan 5d) ──────────────────────────────────────────────────── */

/** A decker's cyberdeck (gear or a cranial deck) used to deck a rigged system (p.80; 5d). */
export const isCyberdeck = (item) => (item?.type === "gear" && item.system?.category === "cyberdeck") || (item?.type === "cyberware" && !!item.system?.cranialDeck);
/**
 * The intruding device, checked LIVE (5d code review r1 #1, #8): an RC deck that is connected, its operator jacked in
 * with a VCR; or the ACTIVE cyberdeck of a jacked-in decker, carrying a rigger protocol emulation module (p.80).
 */
function loadIntruder(uuid, user) {
  const d = fromUuidSync(uuid);
  if (d && isCyberdeck(d)) {
    const op = RC.deckActor(d);
    if (!user.isGM && !op?.testUserPermission(user, "OWNER")) throw new Error("not your cyberdeck");
    if (!d.system?.deck?.active) throw new Error("activate the cyberdeck first");
    if (!op?.system?.matrixMode) throw new Error(`${op?.name} must be jacked in`);
    if (!moduleRating(d, "protocol-emulation")) throw new Error("decking a rigged system needs a rigger protocol emulation module in the cyberdeck (Rigger 2 p.80)");
    return { deck: d, op, decker: true, gen: 0 };
  }
  if (!d || !RC.isRcDeck(d) || RC.isCcss(d) || !RC.mayRun(user, d)) throw new Error("not your remote-control deck");
  const net = RC.netOf(d), op = fromUuidSync(net?.operator ?? "");
  if (net?.connection?.state !== "connected" || !op) throw new Error("connect your deck first");
  if (!RC.rigEligible(op)) throw new Error(`${op.name} must be jacked in with a vehicle control rig`);
  return { deck: d, op, decker: false, gen: num(net.connection.gen) };
}

/** The intruder's progress on a CCSS: `flags.sr2e.ccssAccess.<intruder deck key>` on the CCSS item, GM-written. */
export const ccssAccessOf = (ccss, intruderDeck) => ccss?.flags?.sr2e?.ccssAccess?.[netKey(intruderDeck)] ?? {};
/** The general Electronics Skill's dice (step 2 uses the skill itself, p.80). */
const electronicsDice = (actor) => concentrationDice(actor, /(?!)/);
/** The most dice an access step allows (p.80), the gear's rating included; and the gear it needs. */
export function ccssStepDice(step, op, intruderDeck) {
  const owner = RC.deckActor(intruderDeck);
  const tap = (owner?.items ?? []).filter(i => rcRuleOf(i) === "dataline-tap").reduce((m, i) => Math.max(m, num(i.system.rating)), 0);
  const int = num(op?.system?.intelligence?.value);
  if (step === "tap") return { gear: tap, dice: tap ? tap + electronicsDice(op) : 0, need: "a dataline tap" };
  if (step === "decrypt") { const g = moduleRating(intruderDeck, "decryption"); return { gear: g, dice: g ? g + int : 0, need: "a rigger decryption module" }; }
  if (step === "protocols") { const g = moduleRating(intruderDeck, "protocol-emulation"); return { gear: g, dice: g ? g + int : 0, need: "a rigger protocol emulation module" }; }
  return { gear: 0, dice: 0, need: "" };
}
/** Only the dice sources a step allows (r1 #5): `allowed` keys, e.g. base, pool:task, pool:control. */
function onlySources(test, allowed) {
  const bad = (test.dice ?? []).find(d => !allowed.includes(d.sourceKey));
  if (bad) throw new Error(`that card used ${bad.sourceLabel || bad.sourceKey} dice, which this test doesn't allow (Rigger 2 p.78–80)`);
}

/* ── Rigger combat (Rigger 2 p.80; plan 5d) ─────────────────────────────────────────────────────────────────── */

/** The open rigger combat on a CCSS (`flags.sr2e.rcombat`, GM-written), or null. */
export const rcombatOf = (ccss) => { const c = ccss?.flags?.sr2e?.rcombat; return c?.state === "open" ? c : null; };
/**
 * The Control Pool dice a combatant may add, by eligibility and attribute only (r1 #6: the roll already limited them to
 * what was left): an intruding rigger and a security rigger assuming the body have the Karma Pool only (p.78); a
 * decker's pool is counted separately (deckerPoolLeft).
 */
export function rcombatCap(ccss, side, attrKey) {
  const c = ccss?.flags?.sr2e?.rcombat ?? {};
  const actor = fromUuidSync(c[side]?.actorUuid ?? "");
  if (side === "intruder") return 0;
  return rcombatControlCap({ role: side, karmaOnly: RC.ccssKarmaOnly(actor), attr: num(actor?.system?.[attrKey]?.value), pool: 99 });
}
/** The Combat Turn a decker's pool belongs to (r1 #7): the tracker turn they're in, else this exchange. */
function deckerTurnKey(c) {
  const actor = fromUuidSync(c?.intruder?.actorUuid ?? "");
  const cb = game.combats?.find(x => x.started && x.combatants.some(k => k.actor?.uuid === actor?.uuid));
  return cb ? `${cb.id}:${cb.round}` : `ex:${c?.exchange?.seq ?? num(c?.seq) + 1}`;
}
/** A decker's Control Pool left this Combat Turn (p.80): ⌈emulation ÷ 2⌉, kept on the combat record. */
export function deckerPoolLeft(c) {
  const cap = Math.ceil(num(c?.intruder?.emulation) / 2);
  return c?.intruder?.pool == null || c.intruder.poolTurn !== deckerTurnKey(c) ? cap : num(c.intruder.pool);
}
/** Is the recorded combat still the live one (r1 #3)? Both sides still at their controls, as when it began. */
function combatLive(ccss, c) {
  const net = RC.netOf(ccss);
  if (net?.connection?.state !== "connected" || net.operator !== c.defender.actorUuid || num(net.connection.gen) !== num(c.defender.gen)) return false;
  if (!RC.rigEligible(fromUuidSync(c.defender.actorUuid))) return false;   // jacked out (r2 #1)
  const deck = fromUuidSync(c.intruder.deckUuid);
  if (c.intruder.decker) return !!deck?.system?.deck?.active && !!fromUuidSync(c.intruder.actorUuid)?.system?.matrixMode;
  const inet = RC.netOf(deck);
  return inet?.connection?.state === "connected" && inet.operator === c.intruder.actorUuid && num(inet.connection.gen) === num(c.intruder.gen)
    && RC.rigEligible(fromUuidSync(c.intruder.actorUuid));
}
/** The live combat, or an error; a combat whose sides changed is voided (no takeover). */
async function liveCombat(ccss) {
  const c = rcombatOf(ccss);
  if (!c) throw new Error("no rigger combat here");
  if (!combatLive(ccss, c)) {
    await ccss.update({ "flags.sr2e.rcombat.state": "void", "flags.sr2e.rcombat.exchange": null, "flags.sr2e.rcombat.pending": null });
    throw new Error("the rigger combat is over: a side left its controls");
  }
  return c;
}
/**
 * Rigger combat's own Initiative (p.80; r2 #2): both sides' rigged Initiative rolled by the GM (a decker's −2 and no
 * Response Increase dice apply, since the combat is recorded first), the Combat Turn's action order from
 * rcombatSchedule. Rolled when a combat starts and when a Combat Turn's actions are used up.
 */
async function initiativeUpdate(c) {
  const init = {};
  for (const side of ["intruder", "defender"]) {
    const a = fromUuidSync(c[side].actorUuid);
    init[side] = a ? (await a.getInitiativeRoll().evaluate()).total : 0;
  }
  return { "flags.sr2e.rcombat.init": init, "flags.sr2e.rcombat.order": rcombatSchedule(init), "flags.sr2e.rcombat.pos": 0,
    "flags.sr2e.rcombat.turn": num(c.turn) + 1 };
}
/** Whose action it is now (null: the turn's actions are used up — a new Combat Turn rolls Initiative again). */
const actingSide = (c) => (c.order ?? [])[num(c.pos)] ?? null;
/** An exchange finished: the next action in the order. */
const advance = (c) => ({ "flags.sr2e.rcombat.pos": num(c.pos) + 1 });

/** May this user act for that side (its owner, or the GM)? */
const mayAct = (user, c, side) => user.isGM || !!fromUuidSync(c?.[side]?.actorUuid ?? "")?.testUserPermission(user, "OWNER");
/**
 * A rigger-combat Willpower card (p.80): bound to the combat, the side and the exchange (r1 #4); Willpower dice (a
 * decker: + their pool left) vs the opponent's Willpower (+2 for a decker); only base and eligible Control Pool dice.
 */
function rcombatCard(ccss, c, side, net, messageId, seq) {
  const actor = fromUuidSync(c[side].actorUuid), other = fromUuidSync(c[side === "intruder" ? "defender" : "intruder"].actorUuid);
  const tn = num(other?.system?.willpower?.value) + (c[side].decker ? 2 : 0);
  const will = num(actor.system.willpower?.value);
  const deckerLeft = c[side].decker ? Math.min(deckerPoolLeft(c), will) : 0;
  const test = checkCard(net, messageId, { kind: "rcombat", actor, maxDice: will + deckerLeft, minTn: tn,
    bind: { ccss: ccss.uuid, combat: c.id, side, seq } });
  onlySources(test, ["base", "pool:control", "threat"]);   // an NPC rigger's Threat dice (p.78)
  const control = (test.dice ?? []).filter(d => d.sourceKey === "pool:control").length;
  if (control > rcombatCap(ccss, side, "willpower")) throw new Error(`at most ${rcombatCap(ccss, side, "willpower")} Control Pool dice here (Rigger 2 p.78, p.80)`);
  const used = c[side].decker ? Math.max(0, (test.dice ?? []).filter(d => d.sourceKey === "base").length - will) : 0;
  return Object.assign(test, { deckerUsed: used });
}
const deckerPoolUpdate = (c, used) => used ? { "flags.sr2e.rcombat.intruder.pool": deckerPoolLeft(c) - used,
  "flags.sr2e.rcombat.intruder.poolTurn": deckerTurnKey(c) } : {};
/** The winner takes the system (p.80) — the operator change and the end of the combat in ONE update (r1 #11). */
async function rcombatEnd(ccss, winnerSide, why) {
  const c = ccss.flags.sr2e.rcombat;
  const net = RC.freshNet(ccss);
  if (winnerSide === "intruder") {
    net.operator = c.intruder.actorUuid; net.primary = null; delete net.ccssComponent;
    net.connection = { state: "connected", gen: num(net.connection?.gen) + 1 };
  }
  await RC.save(ccss, net, { "flags.sr2e.rcombat.state": "ended", "flags.sr2e.rcombat.winner": winnerSide,
    "flags.sr2e.rcombat.exchange": null, "flags.sr2e.rcombat.pending": null });
  const w = fromUuidSync(c[winnerSide]?.actorUuid ?? "");
  await card(`Rigger combat for ${esc(ccss.name)} ends — ${esc(why)}. <strong>${esc(w?.name ?? "?")} controls the system</strong>${winnerSide === "intruder" ? " and gets everything the defeated rigger knew" : ""} (Rigger 2 p.80).`, w);
}
/** A combatant out of the fight: Stun or Physical monitor full. */
const passedOut = (a) => { const cm = a?.system?.conditionMonitor; return !!cm && ((cm.stun?.value ?? 0) >= (cm.stun?.max ?? 10) || (cm.physical?.value ?? 0) >= (cm.physical?.max ?? 10)); };

/* ── Footprint (Rigger 2 p.87–88; plan 6b.1, optional) ─────────────────────────────────────────────────────── */

/** Who may reduce a vehicle's Footprint: its controller (the rigger), else its owner; the GM always. */
async function footprintOperator(vehicle) {
  const { controllerOf } = await import("./vehicle-play.mjs");
  return controllerOf(vehicle) ?? null;
}

export function registerEw() {
  // 6b.1: Reducing Footprint (Complex Action) — an Electronic Warfare Test vs Footprint + 4, +2 per later attempt.
  gmOp("footprintReduce", ({ vehicleUuid, messageId }, user) => RC.rcQueue(async () => {
    const S = await import("./vehicle-sensors.mjs"), A = await import("./rules/vehicle-advanced-rules.mjs");
    const vehicle = fromUuidSync(vehicleUuid), fp = S.footprintOf(vehicle);
    if (!fp) throw new Error("Footprint is an optional rule (Rigger 2 p.87): turn it on in the system settings");
    const op = await footprintOperator(vehicle);
    if (!op) throw new Error(`${vehicle.name} has no rigger at the controls`);
    if (!user.isGM && !op.testUserPermission(user, "OWNER")) throw new Error("only the vehicle's rigger reduces its Footprint");
    const st = foundry.utils.deepClone(vehicle.getFlag("sr2e", "footprint") ?? {});
    const msg = game.messages.get(messageId), test = msg?.flags?.sr2e?.test, ew = msg?.flags?.sr2e?.ew;
    // The card: this vehicle, this attempt, the transmitters as they were (a change since → not counted).
    if (!test || ew?.kind !== "footprint" || test.actorUuid !== op.uuid || ew.vehicle !== vehicle.uuid || num(ew.attempt) !== num(st.attempts)
      || num(ew.liveSum) !== fp.liveSum || ew.sig !== fp.sig) throw new Error("that card wasn't rolled for this vehicle's Footprint as it is now: not counted");
    if ((st.used ?? []).includes(messageId)) throw new Error("that card has already been applied");
    const tn = A.footprintReduceTn(fp.rating, num(st.attempts));
    onlySources(test, ["base", "pool:task", "threat"]);
    const own = (test.dice ?? []).filter(d => d.sourceKey === "base").length, task = (test.dice ?? []).filter(d => d.sourceKey === "pool:task").length;
    if (own > ewMaxDice(op) || task > taskCap(op) || num(test.baseTn) < tn) throw new Error(`that card wasn't rolled as the rules say: at most ${ewMaxDice(op)} dice (+ Task Pool) vs TN ${tn}`);
    const allOnes = (test.dice ?? []).length > 0 && test.dice.every(d => num(d.total) === 1);
    const successes = await successesOf(test);
    const add = A.footprintOp({ successes, allOnes });
    const ops = [...(st.ops ?? []), ...(add ? [{ ...add, card: messageId }] : [])];
    await vehicle.update({ "flags.sr2e.footprint": { attempts: num(st.attempts) + 1, ops, used: [...(st.used ?? []), messageId] } });
    const after = S.footprintOf(fromUuidSync(vehicleUuid));
    await card(`${esc(op.name)} works on ${esc(vehicle.name)}'s Footprint: ${allOnes ? "<strong>all 1s — the total Flux doubles</strong>" : `${successes} success${successes === 1 ? "" : "es"}, −${successes} Flux`}; Footprint now ${after?.rating ?? 0} (Rigger 2 p.87).`, op);
    return after;
  }));
  // 6b.1: the reductions last until the GM clears them (user ruling R6-6).
  gmOp("footprintClear", ({ vehicleUuid }, user) => RC.rcQueue(async () => {
    if (!user.isGM) throw new Error("the GM clears a Footprint reduction");
    const vehicle = fromUuidSync(vehicleUuid);
    await vehicle.update({ "flags.sr2e.footprint": { attempts: 0, ops: [], used: [] } });
    return { ok: true };
  }));

  /**
   * Barrage jamming (6b.7, R2 p.90; optional): no Interception Test — ⌊Flux ÷ 3⌋ boxes on EVERY channel of each chosen
   * network in range (standard ranges ÷ 20, R6-2), once, when made; then the jammer's Signature −1 per 2 Flux while
   * its ECM stays on. The jammer chooses the opponents' networks; an unknown distance counts as in range (as interception).
   */
  gmOp("barrageStart", ({ vehicleUuid, flux, targetDeckUuids = [], eventId = null }, user) => RC.rcQueue(async () => {
    if (!r2Option("r2BarrageJamming")) throw new Error("barrage jamming is an optional rule (Rigger 2 p.90): turn it on in the system settings");
    const S = await import("./vehicle-sensors.mjs"), A = await import("./rules/vehicle-advanced-rules.mjs");
    const vehicle = fromUuidSync(vehicleUuid);
    if (vehicle?.type !== "vehicle") throw new Error("not a vehicle");
    const rigger = await footprintOperator(vehicle);
    if (!user.isGM && !vehicle.testUserPermission(user, "OWNER") && !rigger?.testUserPermission(user, "OWNER")) throw new Error("not your vehicle");
    const ecm = S.barrageEcm(vehicle);
    if (!ecm) throw new Error("barrage jamming needs an ECM suite switched on (Rigger 2 p.32, 90)");
    // The barrage is recorded on the jammer FIRST (`state: "applying"`, its Flux and targets), then applied network by
    // network with a receipt each; any later request — a retry, another client, after a reload — RESUMES an unfinished
    // one instead of starting another (code review 6b r1 #7, r2 #7, r3 #7).
    const prev = vehicle.getFlag("sr2e", "barrage"), resume = prev?.state === "applying";
    if (resume && !S.barrageResumable(vehicle)) throw new Error("that unfinished barrage's ECM is off or changed: Stop it first");
    const max = Math.floor(num(ecm.flux)), f = resume ? num(prev.flux) : Math.floor(num(flux));
    if (!resume && (f < 1 || f > max)) throw new Error(`use 1–${max} points of the ECM's Flux`);
    const std = fluxRange(f), range = A.barrageRange(typeof std === "object" ? null : std), boxes = A.barrageBoxes(f);
    const id = resume ? prev.id : typeof eventId === "string" && /^[A-Za-z0-9]{8,32}$/.test(eventId) ? eventId : foundry.utils.randomID(16), lines = [];
    if (!resume && prev?.id === id) return { id, boxes, range, repeated: true };
    // One barrage at a time: a standing one is stopped first (code review 6b r4 #1; the panel shows only Stop meanwhile).
    if (!resume && S.barrageOf(vehicle)) throw new Error("this vehicle is already barrage jamming: stop it first");
    // Every target checked before anything is written (a resumed barrage was checked when it began).
    const decks = resume ? (prev.targets ?? []).map(u => fromUuidSync(u)).filter(Boolean) : [...new Set(targetDeckUuids)].map(uuid => {
      const deck = fromUuidSync(uuid);
      if (!deck || !RC.isRcDeck(deck) || RC.isCcss(deck)) throw new Error("choose remote control networks (a CCSS is hardwired, Rigger 2 p.79)");
      if (RC.deckActor(deck) === vehicle) throw new Error("that's the jammer's own network");
      const d = S.distanceBetween(vehicle, RC.txActor(deck));
      if (d != null && (range == null || d > range)) throw new Error(`${RC.deckActor(deck)?.name}'s network is beyond the barrage's ${range ?? 0} m (Rigger 2 p.90)`);
      return deck;
    });
    if (!resume) await vehicle.update({ "flags.sr2e.barrage": { id, deviceId: ecm.id, deviceGen: ecm.gen, flux: f, targets: decks.map(d => d.uuid), state: "applying", at: Date.now() } });
    for (const deck of decks) {
      const net = RC.freshNet(deck);
      const hit = net.barrageHits?.[id];
      if (hit) {   // applied before: finish a dump that didn't open then (code review 6b r2 #7)
        if (hit.dump) await openDump({ operator: fromUuidSync(hit.dump.operator), eid: hit.dump.eid });   // a failure leaves it applying
        continue;
      }
      if (net.connection?.state !== "connected") { lines.push(`${esc(deck.name)}: not transmitting`); continue; }
      const parts = [];
      let dumpOf = null;
      for (const ch of EW.carriersInUse(RC.backupOf(net))) {
        const r = await jamChannel(deck, net, ch, id, { op: "jamming", attackerKey: vehicle.uuid, attackerRating: ecm.rating, barrage: true }, boxes);
        dumpOf ??= r.dumpOf;
        parts.push(`${ch} ${r.line}`);
      }
      // The receipt, in the same update as the boxes; it remembers a pending dump so a replay can open it.
      (net.barrageHits ??= {})[id] = dumpOf ? { dump: { operator: dumpOf.operator.uuid, eid: dumpOf.eid } } : true;
      await RC.save(deck, net);
      await openDump(dumpOf);
      lines.push(`${esc(RC.deckActor(deck)?.name ?? deck.name)}: ${parts.join(", ")}`);
    }
    await vehicle.update({ "flags.sr2e.barrage.state": "on" });
    const sig = vehicle.system.effectiveSignature ?? vehicle.system.signature ?? 0;
    await card(`<strong>${esc(vehicle.name)}: barrage jamming</strong> (Rigger 2 p.90) with ${f} Flux of its ${esc(ecm.name)} — range ${range ?? "?"} m;
      all radio and radio-telephone traffic in range is jammed. ${lines.length ? `${lines.join("; ")}.` : "No networks chosen."}
      Its Signature is ${A.barrageSignature(sig, f).signature} while it keeps jamming.`, rigger ?? vehicle);
    return { id, boxes, range, ...(resume ? { resumed: true } : {}) };
  }));
  gmOp("barrageEnd", ({ vehicleUuid }, user) => RC.rcQueue(async () => {
    if (!r2Option("r2BarrageJamming")) throw new Error("barrage jamming is an optional rule (Rigger 2 p.90)");
    // An unfinished barrage is finished, not dropped (code review 6b r4 #2) — unless it can no longer resume (its ECM is
    // off or gone): then ending it is the only way out; the networks already hit keep their receipts (r5 #1).
    const V = fromUuidSync(vehicleUuid);
    if ((await import("./vehicle-sensors.mjs")).barrageResumable(V))
      throw new Error("that barrage is still being applied: use Barrage jamming… to finish it first");
    const vehicle = fromUuidSync(vehicleUuid);
    if (vehicle?.type !== "vehicle") throw new Error("not a vehicle");
    const rigger = await footprintOperator(vehicle);
    if (!user.isGM && !vehicle.testUserPermission(user, "OWNER") && !rigger?.testUserPermission(user, "OWNER")) throw new Error("not your vehicle");
    await vehicle.update({ "flags.sr2e.-=barrage": null });
    return { ok: true };
  }));

  // 5d: an access step (p.80) — the intruder's card vs the system's Technical Rating, the Vigilance count to pass.
  gmOp("ccssAccess", ({ intruderDeckUuid, ccssUuid, step, messageId }, user) => RC.rcQueue(async () => {
    const { deck: intruder, op, decker } = loadIntruder(intruderDeckUuid, user), ccss = fromUuidSync(ccssUuid);
    if (!RC.isCcss(ccss)) throw new Error("that isn't a security system");
    const state = ccssAccessOf(ccss, intruder);
    const next = ccssNextStep(ccss.system, state, { decker });
    if (step !== next) throw new Error(next === "combat" ? "access is complete: next is rigger combat (Rigger 2 p.80)" : `the next step is ${next}`);
    if (step === "protocols" && !state.protocolsKnown) throw new Error("the protocols must be found out first — the GM marks them known (Rigger 2 p.80)");
    // A decker needs the module AND its software (p.80); the system models no software item, so the GM confirms it (r3 #2).
    if (decker && !state.software) throw new Error("the GM must confirm the protocol emulation software is running first (Rigger 2 p.80)");
    const { dice, need } = ccssStepDice(step, op, intruder);
    if (!dice) throw new Error(`step needs ${need}`);
    const net = RC.freshNet(ccss);
    // Bound to this deck, step and attempt (r1 #4): a card rolled for another deck or an earlier try doesn't count.
    const test = checkCard(net, messageId, { kind: `ccss-${step}`, actor: op, maxDice: dice, minTn: num(ccss.system.technicalRating),
      bind: { ccss: ccss.uuid, deck: intruder.uuid, try: num(state.tries) } });
    onlySources(test, ["base", "pool:task", "threat"]);
    const s = await successesOf(test);
    const out = ccssStepOutcome(step, s, ccss.system.vigilance);
    const k = `flags.sr2e.ccssAccess.${netKey(intruder)}`;
    // The card's receipt (net.usedCards) and the progress land in ONE update (r1 #11).
    await RC.save(ccss, net, { [`${k}.${step}`]: out.passed, [`${k}.tries`]: num(state.tries) + 1, ...(out.alert ? { "system.onAlert": true } : {}) });
    const label = { tap: "Tap into a dataline", decrypt: "Defeat encryption", protocols: "Adjust to system protocols" }[step];
    await card(`${esc(label)} on ${esc(ccss.name)}: ${s} success${s === 1 ? "" : "es"}, ${vigilanceCount(ccss.system.vigilance)} needed — ${out.passed ? "done" : out.alert ? "<strong>failed: the system goes on alert</strong>" : "failed"} (Rigger 2 p.80).`, op);
    return out;
  }));
  // 5d: the GM marks what the intruder knows (the protocols, p.80) or where they are (an open slave port: no tap, p.80).
  gmOp("ccssMark", ({ intruderDeckUuid, ccssUuid, key, on }, user) => RC.rcQueue(async () => {
    if (!user.isGM) throw new Error("the GM decides this");
    if (!["protocolsKnown", "slavePort", "software"].includes(key)) throw new Error("unknown mark");
    const intruder = fromUuidSync(intruderDeckUuid), ccss = fromUuidSync(ccssUuid);
    if (!(RC.isRcDeck(intruder) || isCyberdeck(intruder)) || !RC.isCcss(ccss)) throw new Error("an intruding deck and a security system");
    await ccss.update({ [`flags.sr2e.ccssAccess.${netKey(intruder)}.${key}`]: !!on });
    return ccssAccessOf(ccss, intruder);
  }));
  // 5d: rigger combat starts once access is complete (p.80). No security rigger jacked in: the intruder takes it.
  gmOp("rcombatStart", ({ intruderDeckUuid, ccssUuid }, user) => RC.rcQueue(async () => {
    const { deck: intruder, op: iop, decker, gen } = loadIntruder(intruderDeckUuid, user), ccss = fromUuidSync(ccssUuid);
    if (!RC.isCcss(ccss)) throw new Error("that isn't a security system");
    if (ccssNextStep(ccss.system, ccssAccessOf(ccss, intruder), { decker }) !== "combat") throw new Error("finish accessing the system first (Rigger 2 p.79–80)");
    if (rcombatOf(ccss)) throw new Error("a rigger combat is already under way here");
    const emulation = decker ? moduleRating(intruder, "protocol-emulation") : 0;
    // A connected system whose rigger jacked out has nobody at the controls (r3 #1).
    const net = RC.netOf(ccss), dop = net?.connection?.state === "connected" ? fromUuidSync(net.operator ?? "") : null;
    const def = dop && RC.rigEligible(dop) ? dop : null;
    if (decker && !ccssAccessOf(ccss, intruder).software) throw new Error("the GM hasn't confirmed the protocol emulation software is running (Rigger 2 p.80)");
    const record = { id: foundry.utils.randomID(), state: "open", winner: null, exchange: null, pending: null, seq: 0, turn: 0, pos: 0, order: [], init: null,
      intruder: { actorUuid: iop.uuid, deckUuid: intruder.uuid, decker, emulation, gen, pool: null, poolTurn: null },
      defender: { actorUuid: def?.uuid ?? null, gen: num(net?.connection?.gen) } };
    if (!def) {
      // Nobody jacked in: the intruder takes it — the operator change and the ended record in ONE update (r2 #3).
      const n2 = RC.freshNet(ccss);
      n2.operator = iop.uuid; n2.primary = null; delete n2.ccssComponent;
      n2.connection = { state: "connected", gen: num(n2.connection?.gen) + 1 };
      await RC.save(ccss, n2, { "flags.sr2e.rcombat": { ...record, state: "ended", winner: "intruder" } });
      await card(`${esc(iop.name)} takes ${esc(ccss.name)}: no security rigger was jacked in (Rigger 2 p.80).`, iop);
      return { took: true };
    }
    await ccss.update({ "flags.sr2e.rcombat": record });
    await ccss.update(await initiativeUpdate(record));
    await card(`${esc(iop.name)} engages ${esc(def.name)} in rigger combat for ${esc(ccss.name)}: rigged Initiative as standard; the winner attacks (Complex) or disengages (Free) — Rigger 2 p.80.${decker
      ? ` A decker: no Matrix programs, +2 TN on all tests, Initiative −2 and no Response Increase dice, a Control Pool of ${Math.ceil(emulation / 2)}, damage as non-lethal black IC.` : ""}`, def);
    return { took: false };
  }));
  // An attack (Complex): the attacker's Willpower card; the defender answers with theirs (rcombatDefend).
  gmOp("rcombatAttack", ({ ccssUuid, side, messageId }, user) => RC.rcQueue(async () => {
    const ccss = fromUuidSync(ccssUuid), c = await liveCombat(ccss);
    if (!["intruder", "defender"].includes(side)) throw new Error("which side?");
    if (!mayAct(user, c, side)) throw new Error("not your rigger");
    if (c.exchange) throw new Error("an attack is already waiting for its defense");
    if (c.pending) throw new Error("the last hit hasn't been resisted yet");
    const actor = fromUuidSync(c[side].actorUuid);
    // The rigger combat's own Initiative order (p.80; r2 #2): a used-up Combat Turn rolls again first.
    let cur = c;
    if (!actingSide(cur)) { await ccss.update(await initiativeUpdate(cur)); cur = rcombatOf(fromUuidSync(ccssUuid)); }
    if (!user.isGM && actingSide(cur) !== side) throw new Error(`not your action: ${fromUuidSync(cur[actingSide(cur)]?.actorUuid ?? "")?.name ?? "the other rigger"} acts now (Rigger 2 p.80)`);
    const net = RC.freshNet(ccss), seq = num(c.seq) + 1;
    const aTest = rcombatCard(ccss, c, side, net, messageId, seq);
    await RC.save(ccss, net, { "flags.sr2e.rcombat.exchange": { attacker: side, attackMsg: messageId, seq }, "flags.sr2e.rcombat.seq": seq,
      ...deckerPoolUpdate(c, aTest.deckerUsed) });
    const other = side === "intruder" ? "defender" : "intruder";
    await card(`${esc(actor.name)} attacks in rigger combat (opposed Willpower Tests, Rigger 2 p.80): ${esc(fromUuidSync(c[other].actorUuid)?.name ?? "?")} defends from the deck panel.`, fromUuidSync(c[other].actorUuid));
    return { ok: true, seq };
  }));
  // The defense: opposed Willpower; the side with more successes deals (Willpower)L Stun +1 level per 2 net.
  gmOp("rcombatDefend", ({ ccssUuid, messageId }, user) => RC.rcQueue(async () => {
    const ccss = fromUuidSync(ccssUuid), c = await liveCombat(ccss);
    if (!c.exchange) throw new Error("no attack is waiting");
    const side = c.exchange.attacker === "intruder" ? "defender" : "intruder";
    if (!mayAct(user, c, side)) throw new Error("not your rigger");
    const actor = fromUuidSync(c[side].actorUuid);
    const net = RC.freshNet(ccss);
    const dTest = rcombatCard(ccss, c, side, net, messageId, c.exchange.seq);
    const aMsg = game.messages.get(c.exchange.attackMsg)?.flags?.sr2e?.test;
    const out = rcombatOutcome(await successesOf(aMsg), await successesOf(dTest));
    let pending = null, dmg = null, winSide = null;
    if (out.winner) {
      winSide = out.winner === "attacker" ? c.exchange.attacker : side;
      const loseSide = winSide === "intruder" ? "defender" : "intruder";
      dmg = rcombatDamage(num(fromUuidSync(c[winSide].actorUuid).system.willpower?.value), out.net);
      pending = { id: foundry.utils.randomID(), side: loseSide, power: dmg.power, level: dmg.level, decker: !!c[loseSide].decker };
    }
    // The defense card's receipt, the end of the exchange and the hit to resist: ONE update (r1 #11).
    await RC.save(ccss, net, { "flags.sr2e.rcombat.exchange": null, "flags.sr2e.rcombat.pending": pending, ...deckerPoolUpdate(c, dTest.deckerUsed),
      ...(pending ? {} : advance(c)) });
    if (!out.winner) { await card(`Rigger combat: a tie — no damage (Rigger 2 p.80).`, actor); return out; }
    const winner = fromUuidSync(c[winSide].actorUuid), loser = fromUuidSync(c[pending.side].actorUuid);
    await card(`Rigger combat: ${esc(winner.name)} wins by ${out.net} — ${dmg.power}${dmg.level} Stun to ${esc(loser.name)}, resisted with Body${pending.decker ? " (as non-lethal black IC: Hardening lowers the Power, +2 TN)" : ""} — the Resist button is on ${esc(loser.name)}'s deck panel (Rigger 2 p.80).`, loser);
    return { ...out, winSide, damage: dmg, pendingId: pending.id };
  }));
  // The loser's Body Test against the hit (p.80): the damage and its receipt in ONE monitor write (r1 #9, #10).
  gmOp("rcombatResist", ({ ccssUuid, messageId }, user) => RC.rcQueue(async () => {
    const ccss = fromUuidSync(ccssUuid), c = await liveCombat(ccss), p = c.pending;
    if (!p) throw new Error("there's no hit to resist");
    if (!mayAct(user, c, p.side)) throw new Error("not your rigger");
    const actor = fromUuidSync(c[p.side].actorUuid);
    const hardening = p.decker ? num(actor.system?.cyberdeck?.hardening) : 0;
    const tn = Math.max(2, p.power - hardening) + (p.decker ? 2 : 0);
    const body = num(actor.system.body?.value);
    const net = RC.freshNet(ccss);
    const test = checkCard(net, messageId, { kind: "rcombat-resist", actor, maxDice: body + (p.decker ? Math.min(deckerPoolLeft(c), body) : 0), minTn: tn,
      bind: { ccss: ccss.uuid, combat: c.id, pending: p.id } });
    onlySources(test, ["base", "pool:control", "threat"]);   // an NPC rigger's Threat dice (p.78)
    const control = (test.dice ?? []).filter(d => d.sourceKey === "pool:control").length;
    if (control > rcombatCap(ccss, p.side, "body")) throw new Error(`at most ${rcombatCap(ccss, p.side, "body")} Control Pool dice here (Rigger 2 p.80)`);
    const used = p.decker ? Math.max(0, (test.dice ?? []).filter(d => d.sourceKey === "base").length - body) : 0;
    const s = await successesOf(test);
    const levels = ["L", "M", "S", "D"], idx = levels.indexOf(p.level) - Math.floor(s / 2);
    const boxes = idx < 0 ? 0 : [1, 3, 6, 10][idx];
    const hits = `rcombat-${p.id}`;
    if (boxes && !actor.flags?.sr2e?.rcombatHits?.[hits]) {
      const { commitDamage } = await import("./drugs.mjs");
      await commitDamage(actor, "stun", boxes, { extra: { [`flags.sr2e.rcombatHits.${hits}`]: true }, skipIf: () => !!actor.flags?.sr2e?.rcombatHits?.[hits], source: "rigger combat" });
    }
    await RC.save(ccss, net, { "flags.sr2e.rcombat.pending": null, ...deckerPoolUpdate(c, used), ...advance(c) });
    await card(`${esc(actor.name)} resists: ${s} success${s === 1 ? "" : "es"} — ${boxes ? `${levels[idx]} Stun (${boxes} box${boxes === 1 ? "" : "es"})` : "no damage"} (Rigger 2 p.80).`, actor);
    const loser = ["intruder", "defender"].find(sd => passedOut(fromUuidSync(c[sd].actorUuid)));
    if (loser) await rcombatEnd(fromUuidSync(ccssUuid), loser === "intruder" ? "defender" : "intruder", `${fromUuidSync(c[loser].actorUuid)?.name} passed out`);
    return { boxes, ended: !!loser };
  }));
  // Any time (the GM, or either side): a combatant who passed out loses; a combat whose sides left is voided.
  gmOp("rcombatCheck", ({ ccssUuid }, user) => RC.rcQueue(async () => {
    const ccss = fromUuidSync(ccssUuid), c0 = rcombatOf(ccss);
    if (!c0) return { open: false };
    if (!(mayAct(user, c0, "intruder") || mayAct(user, c0, "defender"))) throw new Error("not your combat");
    const c = await liveCombat(ccss).catch(() => null);
    if (!c) return { open: false };
    const loser = ["intruder", "defender"].find(sd => passedOut(fromUuidSync(c[sd].actorUuid)));
    if (loser) { await rcombatEnd(ccss, loser === "intruder" ? "defender" : "intruder", `${fromUuidSync(c[loser].actorUuid)?.name} passed out`); return { open: false }; }
    return { open: true };
  }));
  // Disengaging (Free): jacking out of the system surrenders control to the other rigger (p.80).
  gmOp("rcombatDisengage", ({ ccssUuid, side }, user) => RC.rcQueue(async () => {
    const ccss = fromUuidSync(ccssUuid), c = await liveCombat(ccss);
    if (!["intruder", "defender"].includes(side) || !mayAct(user, c, side)) throw new Error("not your rigger");
    await rcombatEnd(ccss, side === "intruder" ? "defender" : "intruder", `${fromUuidSync(c[side].actorUuid)?.name} disengaged`);
    return { open: false };
  }));


  // 5b.1a: break the target's encryption before intercepting (p.69; R5-2). A failure alerts the target (+2 per failure).
  gmOp("ewDecrypt", ({ intruderDeckUuid, targetDeckUuid, messageId }, user) => RC.rcQueue(async () => {
    const { intruder, target, op } = loadPair(intruderDeckUuid, targetDeckUuid, user);
    const enc = moduleRating(target, "rc-encryption");
    if (!enc) throw new Error("that network isn't encrypted");
    const net = RC.freshNet(target);
    const test = checkCard(net, messageId, { kind: "decrypt", actor: op, maxDice: ewMaxDice(op) + moduleRating(intruder, "decryption"), minTn: EW.decryptTn(enc),
      bind: { freqGen: freqGen(net), target: target.uuid } });
    const ok = EW.decryptOk(await successesOf(test), RC.deckRating(target));
    if (!ok) net.alert = num(net.alert) + 1;
    await RC.save(target, net);
    if (ok) await intruder.update({ [`flags.sr2e.ewDecrypted.${netKey(target)}`]: freqGen(net) });
    else await card(`Someone failed to break this network's encryption — they know you're there too (Rigger 2 p.69).`, fromUuidSync(net.operator ?? ""));
    return { ok };
  }));

  // 5b.1: Signal interception — successes = channels, the named ones first; the GM chooses the rest.
  gmOp("ewIntercept", ({ intruderDeckUuid, targetDeckUuid, messageId }, user) => RC.rcQueue(async () => {
    const { intruder, target, op } = loadPair(intruderDeckUuid, targetDeckUuid, user);
    await mustBeLinked(intruder);
    const net = RC.freshNet(target);
    if (net.connection?.state !== "connected") throw new Error("that network isn't transmitting (its deck isn't connected)");
    // Out of range, a network is still heard through its drones in range when partial MIJI is on (R2 p.90; 6b.7).
    if (!(await inRange(intruder, target)) && !(r2Option("r2PartialMiji") && (await dronesInRange(intruder, target, await deviceRange(intruder, false))).length))
      throw new Error("out of range: both decks must be within the weaker device's range (Rigger 2 p.68)");
    const dec = intruder.flags?.sr2e?.ewDecrypted?.[netKey(target)];
    if (moduleRating(target, "rc-encryption") && (dec == null || num(dec) !== freqGen(net)))
      throw new Error("the network is encrypted: break it first (Rigger 2 p.69)");
    // The channels named BEFORE the roll, as recorded on its card (p.69; c5b1 r1 #7) — as their physical carriers
    // (back-up channels, p.89: a moved channel is found on its carrier, −1 to locate that busy carrier).
    const backup = RC.backupOf(net), named0 = game.messages.get(messageId)?.flags?.sr2e?.ew?.named;
    const named = [...new Set((Array.isArray(named0) ? named0 : []).map(c => EW.route(backup, c)))];
    const test = checkCard(net, messageId, { kind: "intercept", actor: op, maxDice: RC.deckRating(intruder),
      minTn: EW.interceptTn({ deckRating: RC.deckRating(target), alert: net.alert, busy: !!backup && named.includes(backup.to) }), bind: { freqGen: freqGen(net), target: target.uuid } });
    const res = EW.interceptedChannels(await successesOf(test), named);
    if (backup) res.gmChooses = Math.min(res.gmChooses, EW.carriersInUse(backup).length - res.channels.length);   // only two carriers transmit
    await RC.save(target, net);
    await intruder.update({ [`flags.sr2e.ewIntercepts.${netKey(target)}`]: { target: target.uuid, channels: res.channels, gmChooses: res.gmChooses, freqGen: freqGen(net), at: Date.now() } });
    if (res.gmChooses) await card(`GM: ${esc(op.name)} intercepted ${res.gmChooses} more channel${res.gmChooses === 1 ? "" : "s"} of ${esc(target.name)}'s network — choose which on their deck panel (Rigger 2 p.69).`, null, { whisper: ChatMessage.getWhisperRecipients("GM") });
    return res;
  }));
  gmOp("ewChooseChannels", ({ intruderDeckUuid, targetDeckUuid, channels = [] }, user) => RC.rcQueue(async () => {
    if (!user.isGM) throw new Error("GM only");
    const intruder = fromUuidSync(intruderDeckUuid), target = fromUuidSync(targetDeckUuid);
    const rec = interceptOf(intruder, target);
    if (!rec?.gmChooses) return rec;
    const add = [...new Set(channels)].filter(c => EW.carriersInUse(RC.backupOf(RC.netOf(target))).includes(c) && !rec.channels.includes(c)).slice(0, rec.gmChooses);
    await intruder.update({ [`flags.sr2e.ewIntercepts.${netKey(target)}`]: { ...rec, channels: [...rec.channels, ...add], gmChooses: rec.gmChooses - add.length } });
    return true;
  }));

  // Reading a channel (p.69): each read, the network rolls detection (deck rating dice vs the intruder's Electronic
  // Warfare); success alerts it and switches frequencies — every intercept of it is void.
  gmOp("ewRead", ({ intruderDeckUuid, targetDeckUuid, channel, vehicleUuid }, user) => RC.rcQueue(async () => {
    const { intruder, target, op } = loadPair(intruderDeckUuid, targetDeckUuid, user);
    await mustBeLinked(intruder);
    if (!holdsChannel(intruder, target, channel)) throw new Error(`you haven't intercepted its ${channel} channel`);
    const net = RC.freshNet(target);
    // The system channel reports ONE drone's position, heading, ammunition and damage (p.69; c5b1 r1 #5).
    const drone = channel === "system" ? fromUuidSync(vehicleUuid ?? "") : null;
    if (channel === "system" && (drone?.type !== "vehicle" || !net.affiliated?.[RC.vKey(drone.uuid)])) throw new Error("choose one of that network's drones");
    const { SR2ESuccessRoll } = await import("./dice/sr2e-roll.mjs");
    // A captured system channel delivers its data to the intruder freely (p.70; 5b.0): no detection roll.
    const free = channel === "system" && channelAuthority(target, "system")?.actor === op;
    const det = free ? { successes: 0 } : await SR2ESuccessRoll.successTest(RC.deckRating(target), Math.max(2, ewSkillDice(op)));
    const what = channel === "system" ? systemData(drone)
      : channel === "command" ? Object.entries(net.standingOrders ?? {}).map(([, o]) => `“${esc(o.text)}”`).join("; ") || "no orders on record"
      : "what the drones sense (the GM describes it)";
    if (det.successes > 0) { net.alert = num(net.alert) + 1; net.freqGen = freqGen(net) + 1; delete net.channelAuthority; }   // every intercept and authority ends
    await RC.save(target, net);
    await card(`${esc(op.name)} reads ${esc(target.name)}'s ${channel} channel: ${what} (Rigger 2 p.69).`, op);
    if (!free) await card(`${esc(target.name)}'s network: detection ${det.successes} success${det.successes === 1 ? "" : "es"} vs TN ${Math.max(2, ewSkillDice(op))}${det.successes > 0 ? " — someone is listening: frequencies switched (every intercept is lost)." : "."}`,
      fromUuidSync(net.operator ?? ""));
    return { detected: det.successes > 0 };
  }));

  // 5b.2: a MIJI exchange — the intruder opens it; both sides roll; it resolves once both are recorded.
  gmOp("ewMijiStart", ({ op: kind, intruderDeckUuid, targetDeckUuid, channel, channels }, user) => RC.rcQueue(async () => {
    const { intruder, target, op } = loadPair(intruderDeckUuid, targetDeckUuid, user);
    await mustBeLinked(intruder);
    if (kind === "interference") throw new Error("interference is a contest: use Interfere on the deck panel (Rigger 2 p.72)");
    const chs = [...new Set(Array.isArray(channels) && channels.length ? channels.map(String) : [String(channel)])];
    if (chs.length > 1 && !r2Option("r2MultiChannelMiji")) throw new Error("MIJI on several channels at once is the optional rule (Rigger 2 p.90)");
    if (new Set(chs.map(c => EW.route(RC.backupOf(RC.netOf(target)), c))).size < chs.length) throw new Error("two of those channels share one carrier: blitz it once (Rigger 2 p.89)");
    for (const c of chs) {
      if (!EW.OP_CHANNELS[kind]?.includes(c)) throw new Error(`${kind} can't hit the ${c} channel (Rigger 2 p.70–72)`);
      if (!holdsChannel(intruder, target, c)) throw new Error(`intercept its ${c} channel first (Rigger 2 p.69)`);
    }
    const net = RC.freshNet(target);
    if (net.connection?.state !== "connected") throw new Error("that network isn't transmitting");
    const pe = moduleRating(intruder, "protocol-emulation"), ecm = await ecmOf(intruder);
    // Hot mike (optional p.90): jamming with the RC deck in lieu of ECM, +2 TN; the deck stands in for the ECM's rating and Flux.
    const hotMike = kind === "jamming" && !ecm && r2Option("r2HotMike") && RC.deckRating(intruder) > 0;
    if (kind === "jamming" ? !ecm && !hotMike : !pe) throw new Error(kind === "jamming" ? "jamming needs an ECM suite on the deck's vehicle (Rigger 2 p.71)" : "this needs a protocol emulation module on your deck (Rigger 2 p.70)");
    const jamRating = hotMike ? RC.deckRating(intruder) : ecm;
    // In range of the intruding device: the network (p.69, 90). Out of range: only its drones in range, optional (6b.7).
    const range = await deviceRange(intruder, kind === "jamming" && !hotMike);
    let partial = null;
    if (!(await withinRange(RC.txActor(intruder), RC.txActor(target), range))) {
      if (!r2Option("r2PartialMiji")) throw new Error("their deck is out of your device's range (Rigger 2 p.69, 90)");
      const drones = await dronesInRange(intruder, target, range);
      if (!drones.length) throw new Error("neither their deck nor any of their drones is within your device's range (Rigger 2 p.90)");
      partial = { drones, range };
    }
    const tns = EW.mijiTns({ op: kind, targetDeckRating: RC.deckRating(target), alert: net.alert, protocolEmulation: pe, ecm: jamRating, channels: chs.length, hotMike });
    const aid = foundry.utils.randomID(16);
    net.ew ??= {};
    net.ew[aid] = { op: kind, channel: chs[0], channels: chs, hotMike, intruderDeck: intruder.uuid, intruderOp: op.uuid, attackerRating: Math.max(RC.deckRating(intruder), ecm),
      protocolEmulation: pe, freqGen: freqGen(net), stamp: mijiStamp(net, intruder), tns,
      intruderFlux: kind === "jamming" && !hotMike ? Math.ceil(ecm * 1.5) : RC.deckFlux(intruder),
      defenderFlux: RC.deckFlux(target), state: "open", ...(partial ? { partial } : {}), at: Date.now() };
    await RC.save(target, net);
    const defender = fromUuidSync(net.operator ?? "");
    await card(`<strong>${esc(kind[0].toUpperCase() + kind.slice(1))}</strong>${hotMike ? " (hot mike)" : ""} on ${esc(target.name)}'s ${chs.join(" + ")} channel${chs.length > 1 ? "s" : ""} (Rigger 2 p.69–72${chs.length > 1 || hotMike || partial ? ", 90" : ""})${partial ? ` — <em>partial: only ${partial.drones.map(vk => esc(fromUuidSync(net.affiliated[vk]?.uuid ?? "")?.name ?? "?")).join(", ")}</em>` : ""}. Resist: roll the deck's Flux (${RC.deckFlux(target)}) vs TN ${tns.defender}, + Task Pool.
      <div class="sr2e-karma-actions"><button type="button" class="sr2e-resist-btn sr2e-ew-resist">Resist</button></div>`, defender,
      { flags: { sr2e: { ewResist: { targetDeckUuid: target.uuid, aid } } } });
    return { aid, tns };
  }));
  gmOp("ewMijiRoll", ({ targetDeckUuid, aid, side, messageId }, user) => RC.rcQueue(async () => {
    const target = fromUuidSync(targetDeckUuid), net = RC.freshNet(target), x = net.ew?.[aid];
    if (!x || x.state !== "open") throw new Error("that exchange is over");
    const actor = fromUuidSync(side === "intruder" ? x.intruderOp : net.operator ?? "");
    if (!actor || !(user.isGM || actor.testUserPermission(user, "OWNER"))) throw new Error("not your side of the exchange");
    if (x[side]) throw new Error("already rolled");
    if (!stampOk(net, x)) { x.state = "void"; await RC.save(target, net); return { void: true }; }
    const test = checkCard(net, messageId, { kind: "miji", actor, maxDice: side === "intruder" ? x.intruderFlux : x.defenderFlux,
      minTn: side === "intruder" ? x.tns.intruder : x.tns.defender, bind: { aid, side } });
    x[side] = { successes: await successesOf(test), messageId };
    const done = await settleMiji(target, net, aid);
    return done ?? { waiting: true };
  }));
  // The GM closes an exchange the rigger won't resist (0 successes on their side).
  gmOp("ewMijiResolve", ({ targetDeckUuid, aid }, user) => RC.rcQueue(async () => {
    if (!user.isGM) throw new Error("GM only");
    const target = fromUuidSync(targetDeckUuid), net = RC.freshNet(target), x = net.ew?.[aid];
    if (!x || x.state !== "open" || !x.intruder) throw new Error("the intruder hasn't rolled");
    x.defender ??= { successes: 0, messageId: "" };
    return settleMiji(target, net, aid);
  }));

  // A captured command channel (p.70; 5b.0): the intruder commands the network's drones with their own deck and skills;
  // the drone's Comprehension Test as usual. Re-validated here, in rc-control, at commit.
  gmOp("ewCommand", ({ intruderDeckUuid, targetDeckUuid, vehicleUuid, text = "", messageId }, user) => RC.rcQueue(async () => {
    const { intruder, target, op } = loadPair(intruderDeckUuid, targetDeckUuid, user);
    const k = RC.vKey(vehicleUuid);
    const auth = commandAuthority(intruder, target, op, k);
    if (!auth) throw new Error("you don't hold their command channel for that drone (fill it with meaconing or intrusion, Rigger 2 p.70, 90)");
    const v = fromUuidSync(vehicleUuid), net = RC.freshNet(target);
    if (v?.type !== "vehicle" || !net.affiliated?.[k]) throw new Error("that drone isn't on their network");
    // The same live eligibility as the owner's command (c5b1 r1 #4): the drone the owner is jumped into is directly
    // controlled; a drone out of the network's range acts on its last order.
    if (net.primary === k) throw new Error("its rigger is jumped into it: it takes no network commands (Rigger 2 p.65)");
    if (!(await RC.reachable(target, v))) throw new Error(`${v.name} is out of the network's range (Rigger 2 p.64)`);
    const msg = game.messages.get(messageId), test = msg?.flags?.sr2e?.test, cmd = msg?.flags?.sr2e?.rcCommand;
    if (!test || cmd?.deckUuid !== target.uuid || test.actorUuid !== v.uuid || (cmd.vehicleUuids ?? []).join() !== v.uuid)
      throw new Error("that isn't this drone's Comprehension Test card");
    if (String(cmd.authEvent ?? "") !== String(auth.eventId) || num(cmd.freqGen) !== freqGen(net))
      throw new Error("that card was rolled under an earlier hold on the channel: not counted");
    // Bound to the drone's order as it stood at the roll (c5b1 r2 #3): an older card can't overwrite a newer order.
    if (num(cmd.orderRev) !== num(net.standingOrders?.[k]?.rev)) throw new Error("the drone's orders changed since that roll: not counted");
    // The card's own table TN + the modifiers as they stand NOW (c5b1 r3 #1): a card rolled before the intruder jumped
    // into a drone is short of the +2 and refused.
    const tableTn = Math.max(SKILL_SUCCESS_TABLE[0].tn, num(cmd.tableTn) || SKILL_SUCCESS_TABLE[0].tn);
    const t = commandTest(op, target, v, tableTn);
    if ((test.dice ?? []).filter(d => d.sourceKey === "base").length > t.dice || (test.dice ?? []).some(d => d.sourceKey === "misc")
      || test.baseTn == null || num(test.baseTn) < t.tn)
      throw new Error(`that Comprehension Test wasn't rolled as the rules say: at most ${t.dice} dice vs TN ${t.tn} or more`);
    RC.useCard(net, messageId);
    const successes = await successesOf(test);
    net.standingOrders[k] = { text: String(text).slice(0, 200), successes, obeyed: successes >= 1, messageId, rev: num(net.rev) + 1, by: op.uuid };
    await RC.save(target, net);
    return { successes };
  }));

  // 5b.5: regenerate — ECCM rating dice vs that intruder's deck/ECM rating + 3; every 2 successes clear one of ITS boxes.
  gmOp("ewRegen", ({ deckUuid, channel, attackerKey, messageId }, user) => RC.rcQueue(async () => {
    const deck = ownDeck(deckUuid, user), net = RC.freshNet(deck), op = fromUuidSync(net.operator ?? "");
    if (RC.backupOf(net)?.from === channel) throw new Error(`the ${channel} channel is closed (its functions are on ${RC.backupOf(net).to}): end the move first`);
    const m = net.monitors?.[channel];
    const mine = Object.values(m?.entries ?? {}).filter(e => e.attackerKey === attackerKey && num(e.boxes) > 0);
    if (!mine.length) throw new Error("that intruder has no boxes on this channel");
    const rating = Math.max(...mine.map(e => num(e.attackerRating)));
    const eccm = moduleRating(deck, "rc-eccm");
    if (!eccm) throw new Error("regenerating needs an ECCM module on the deck (Rigger 2 p.72)");
    const test = checkCard(net, messageId, { kind: "regen", actor: op, maxDice: eccm, minTn: EW.regenTn({ deckRating: rating }) });
    const before = EW.channelBoxes(m);
    const cut = EW.regenerate(m, attackerKey, EW.regenBoxes(await successesOf(test)));
    for (const [id, b] of Object.entries(cut)) { if (b > 0) m.entries[id].boxes = b; else delete m.entries[id]; }
    await RC.save(deck, net);
    return { cleared: before - EW.channelBoxes(m) };
  }));

  // 5b.6: reconnect a lost carrier — Control Systems vs TN 4 + the channel's band + damage; successes > filled boxes.
  // A partial operation's boxes and lost carriers (R2 p.90; 6b.7): the same tests, against that operation alone.
  const partialOf = (net, id) => { const p = livePartial(net)[id]; if (p?.state !== "live") throw new Error("that partial operation is over"); return p; };
  gmOp("ewRegenPartial", ({ deckUuid, partialId, messageId }, user) => RC.rcQueue(async () => {
    const deck = ownDeck(deckUuid, user), net = RC.freshNet(deck), op = fromUuidSync(net.operator ?? ""), p = partialOf(net, partialId);
    if (!(num(p.boxes) > 0)) throw new Error("that operation has no boxes left");
    const eccm = moduleRating(deck, "rc-eccm");
    if (!eccm) throw new Error("regenerating needs an ECCM module on the deck (Rigger 2 p.72)");
    const test = checkCard(net, messageId, { kind: "regen", actor: op, maxDice: eccm, minTn: EW.regenTn({ deckRating: p.attackerRating }) });
    const cleared = Math.min(num(p.boxes), EW.regenBoxes(await successesOf(test)));
    // Every drone's share comes down by the cleared boxes (code review 6b-2 r1 #9).
    if (p.boxesBy) for (const vk of Object.keys(p.boxesBy)) p.boxesBy[vk] = Math.max(0, num(p.boxesBy[vk]) - cleared);
    p.boxes = num(p.boxes) - cleared;
    // Nothing left to feel and no lost carrier: the operation is over.
    if (!p.boxes && !Object.values(p.filled ?? {}).some(l => l.length)) { p.state = "ended"; if (net.bogus) delete net.bogus[partialId]; }
    await RC.save(deck, net);
    return { cleared };
  }));
  gmOp("ewReconnectPartial", ({ deckUuid, partialId, channel, messageId }, user) => RC.rcQueue(async () => {
    const deck = ownDeck(deckUuid, user), net = RC.freshNet(deck), op = fromUuidSync(net.operator ?? ""), p = partialOf(net, partialId);
    if (!(p.filled?.[channel] ?? []).length) throw new Error("that carrier isn't lost to this operation");
    const boxes = Math.min(EW.SIGNAL_BOXES, channelBoxesOf(net, channel) + num(p.boxes));
    if (!EW.reconnectAllowed(boxes)) throw new Error("clear at least one box first (regenerate, Rigger 2 p.72)");
    const test = checkCard(net, messageId, { kind: "reconnect", actor: op, maxDice: controlSystemsMaxDice(op),
      minTn: EW.reconnectTn({ boxes, damageMod: op?.system?.woundPenalty ?? 0 }) });
    const ok = EW.reconnectOk(await successesOf(test), boxes);
    if (ok) {
      p.filled[channel] = [];
      if (channel === EW.route(RC.backupOf(net), "command")) delete p.authority;   // the intruder's hold on those drones ends
      if (!num(p.boxes) && !Object.values(p.filled).some(l => l.length)) { p.state = "ended"; if (net.bogus) delete net.bogus[partialId]; }
    }
    await RC.save(deck, net);
    return { ok };
  }));
  gmOp("ewReconnect", ({ deckUuid, channel, messageId }, user) => RC.rcQueue(async () => {
    const deck = ownDeck(deckUuid, user), net = RC.freshNet(deck), op = fromUuidSync(net.operator ?? "");
    if (RC.backupOf(net)?.from === channel) throw new Error(`the ${channel} channel is closed (its functions are on ${RC.backupOf(net).to}): end the move first`);
    if (!carrierLost(net, channel)) throw new Error("that carrier isn't lost");
    const boxes = channelBoxesOf(net, channel);
    if (!EW.reconnectAllowed(boxes)) throw new Error("clear at least one box first (regenerate, Rigger 2 p.72)");
    const test = checkCard(net, messageId, { kind: "reconnect", actor: op, maxDice: controlSystemsMaxDice(op),
      minTn: EW.reconnectTn({ boxes, damageMod: op?.system?.woundPenalty ?? 0 }) });
    const ok = EW.reconnectOk(await successesOf(test), boxes);
    if (ok) { delete net.carriers[channel]; if (net.channelAuthority) delete net.channelAuthority[channel]; }   // the intruder's authority ends (5b.0)
    await RC.save(deck, net);
    return { ok };
  }));

  // An intrusion's bogus object, blocked with ECCM (R5-6, p.31): ECCM rating vs the intruder's protocol emulation;
  // the intruder's protocol emulation vs the ECCM (rolled here); net successes cancel the intrusion's, cumulatively.
  gmOp("ewBlock", ({ deckUuid, eid, messageId }, user) => RC.rcQueue(async () => {
    const deck = ownDeck(deckUuid, user), net = RC.freshNet(deck), op = fromUuidSync(net.operator ?? "");
    const b = net.bogus?.[eid];
    if (!b) throw new Error("no such bogus object");
    const eccm = moduleRating(deck, "rc-eccm");
    if (!eccm) throw new Error("blocking an intrusion needs an ECCM module (Rigger 2 p.71, p.31)");
    const test = checkCard(net, messageId, { kind: "block", actor: op, maxDice: eccm, minTn: num(b.protocolEmulation) });
    const { SR2ESuccessRoll } = await import("./dice/sr2e-roll.mjs");
    const pe = await SR2ESuccessRoll.successTest(num(b.protocolEmulation), Math.max(2, eccm));
    b.cancelled = num(b.cancelled) + Math.max(0, (await successesOf(test)) - pe.successes);
    const ended = b.cancelled >= num(b.net);
    if (ended) delete net.bogus[eid];
    await RC.save(deck, net);
    return { cancelled: b.cancelled, ended };
  }));
}

/** The dependency stamp of an open MIJI exchange (plan 5b.0/5b.2; c5b1 r1 #3): who holds each side and the TN inputs. */
function mijiStamp(net, intruderDeck) {
  const inet = RC.netOf(intruderDeck);
  return { op: net.operator ?? "", conn: num(net.connection?.gen), alert: num(net.alert), freqGen: freqGen(net),
    iconn: num(inet?.connection?.gen), iop: inet?.operator ?? "" };
}
const stampOk = (net, x) => !!x.stamp && JSON.stringify(mijiStamp(net, fromUuidSync(x.intruderDeck ?? ""))) === JSON.stringify(x.stamp);

/**
 * The Comprehension Test an intruder makes through a captured command channel (p.66, p.70): the drone's Pilot + the
 * intruder's Non-Matrix Programming; +2 TN while the intruder is jumped into a drone of their own (p.65); the target
 * network's command jamming (5b.3).
 */
export function commandTest(op, targetDeck, v, tableTn) {
  return comprehensionTest({ pilot: v.system.effective?.pilot ?? v.system.pilot ?? 0, specDice: RC.nmpDice(op), tableTn,
    jumpedCommandingSecondary: !!RC.primaryOf(op.uuid), degradation: droneNetTestMod(targetDeck, RC.vKey(v.uuid), "comprehension", ["command"]) });
}

/** One drone's system-channel data (p.69): position, heading, ammunition, damage. */
function systemData(v) {
  const tok = v.token ?? v.getActiveTokens?.()?.[0]?.document ?? null;
  const pos = tok ? `at (${Math.round(tok.x / (tok.parent?.grid?.size || 100))}, ${Math.round(tok.y / (tok.parent?.grid?.size || 100))}) on ${esc(tok.parent?.name ?? "the scene")}, heading ${Math.round(num(tok.rotation))}°` : "position unknown (no token)";
  const ammo = (v.items ?? []).filter(i => i.type === "weapon" && num(i.system.ammo?.max) > 0)
    .map(i => `${esc(i.name)} ${num(i.system.ammo.current)}/${num(i.system.ammo.max)}`).join(", ") || "no ammunition-fed weapons";
  return `${esc(v.name)} ${pos}; ammunition: ${ammo}; damage ${v.system.conditionMonitor?.value ?? 0}/${v.system.conditionMonitor?.max ?? 10}`;
}

function ownDeck(deckUuid, user) {
  const deck = fromUuidSync(deckUuid);
  if (!deck || !RC.isRcDeck(deck)) throw new Error("not a remote-control deck");
  if (RC.isCcss(deck)) throw new Error(RC.CCSS_HARDWIRED);
  if (!RC.mayRun(user, deck)) throw new Error("not your deck");   // a taken network answers to its taker (5b.4)
  if (!RC.netOf(deck)?.operator) throw new Error("connect the deck first");
  return deck;
}

/**
 * Put `hits` boxes on one of the target network's channels (p.70–72), capped at 10. Only THIS change taking the channel
 * from below 10 to 10 fills it (c5b1 r1 #1): the carrier is lost, and a lost simsense carrier dumps the jumped-in
 * rigger (pending until the caller saves). Mutates `net`; the caller saves it.
 */
async function jamChannel(target, net, logical, key, entry, hits) {
  const ch = EW.route(RC.backupOf(net), logical);   // MIJI lands on the physical carrier (back-up channels, R2 p.89)
  const m = (net.monitors ??= {})[ch] ??= { entries: {} };
  const before = EW.channelBoxes(m);
  const boxes = EW.appliedBoxes(m, hits);
  if (boxes > 0) m.entries[key] = { ...entry, boxes, at: Date.now() };
  const full = boxes > 0 && before < EW.SIGNAL_BOXES && EW.channelBoxes(m) >= EW.SIGNAL_BOXES;
  let dumpOf = null;
  if (full) {
    (net.carriers ??= {})[ch] = "lost";
    const operator = fromUuidSync(net.operator ?? "");
    if (EW.route(RC.backupOf(net), "simsense") === ch && net.primary && operator) {   // the carrier holding simsense
      const { pendDump } = await import("./rig-dump.mjs");
      dumpOf = { operator, eid: await pendDump(operator, { cause: "simsense-lost", deck: target }) };
      net.primary = null;
    }
  }
  const line = `${boxes ? `${boxes} box${boxes === 1 ? "" : "es"} (${EW.channelBoxes(m)}/10)` : "no effect"}${full ? `; the ${ch} carrier is LOST${dumpOf ? " and the jumped-in rigger is dumped" : ""}` : ""}`;
  return { boxes, full, dumpOf, line };
}
/** Open a pending rig dump (after the network is saved). */
async function openDump(dumpOf) {
  if (!dumpOf?.operator) return;
  const { reconcileDumps } = await import("./rig-dump.mjs");
  // Only a dump still pending opens (a replay must never rerun one that ran); reconcile finishes an open one.
  if (dumpOf.operator.getFlag("sr2e", "rigDumps")?.[dumpOf.eid]?.state === "pending")
    await dumpOf.operator.update({ [`flags.sr2e.rigDumps.${dumpOf.eid}.state`]: "open" });
  await reconcileDumps(dumpOf.operator);
}

/**
 * Settle a MIJI exchange once both sides have rolled (in `rc-control`): void if the frequencies changed since it opened;
 * else the intruder's net successes go on the channel (capped); an intrusion leaves a bogus object; a full channel loses
 * its carrier, and a full simsense channel while jumped into a drone dumps the operator (p.72; 5a.6).
 */
async function settleMiji(target, net, aid) {
  const x = net.ew[aid];
  if (!x.intruder || !x.defender) { await RC.save(target, net); return null; }
  if (num(x.freqGen) !== freqGen(net) || !stampOk(net, x)) { x.state = "void"; await RC.save(target, net); return { void: true }; }
  if (x.partial) return settlePartial(target, net, aid);
  // Multiple-channel MIJI (optional p.90): the one result lands on every channel of the blitz.
  const chs = x.channels?.length ? x.channels : [x.channel], netHits = EW.mijiNet(x.intruder.successes, x.defender.successes), lines = [];
  let dumpOf = null, anyBoxes = 0, anyFull = false;
  for (const [i, ch] of chs.entries()) {
    const r = await jamChannel(target, net, ch, aid, { op: x.op, attackerKey: x.intruderDeck, attackerRating: x.attackerRating }, netHits);
    if (r.boxes > 0 && x.op === "intrusion") (net.bogus ??= {})[i ? `${aid}-${ch}` : aid] = { channel: ch, net: r.boxes, cancelled: 0,
      attackerKey: x.intruderDeck, protocolEmulation: x.protocolEmulation, at: Date.now() };
    // Meaconing or intrusion that fills the channel hands its operations to the intruder (p.70; 5b.0). Jamming's own
    // 10-box effects stand instead (specific over general).
    if (r.full && (x.op === "meaconing" || x.op === "intrusion"))
      (net.channelAuthority ??= {})[ch] = { deckUuid: x.intruderDeck, operator: x.intruderOp, eventId: aid, freqGen: freqGen(net),
        connGen: num(x.stamp?.iconn), at: Date.now() };
    dumpOf ??= r.dumpOf;
    anyBoxes = Math.max(anyBoxes, r.boxes); anyFull ||= r.full;
    lines.push(`${chs.length > 1 ? `${ch}: ` : ""}${r.line}`);
  }
  x.state = "done"; x.boxes = anyBoxes;
  await RC.save(target, net);
  await openDump(dumpOf);
  await card(`${esc(x.op[0].toUpperCase() + x.op.slice(1))} on ${esc(target.name)}'s ${chs.join(" + ")} channel${chs.length > 1 ? "s" : ""}: ${x.intruder.successes} vs ${x.defender.successes} — ${lines.join(" · ")}.`,
    fromUuidSync(net.operator ?? ""));
  return { boxes: anyBoxes, full: anyFull };
}

/**
 * Settle a PARTIAL exchange (R2 p.90; 6b.7): its net hits become one record, `rcNet.partial.<aid>`, felt only by its
 * drones still affiliated (capped at 10 with the network's own boxes, per drone). A drone whose channel this takes to
 * 10 loses that carrier (only for it); meaconing or intrusion then hands the intruder that drone's command; a simsense
 * carrier lost under a jumped-in rigger dumps them; intrusion leaves a bogus object those drones believe.
 */
async function settlePartial(target, net, aid) {
  const x = net.ew[aid], backup = RC.backupOf(net);
  const chs = x.channels?.length ? x.channels : [x.channel];
  // Only drones STILL in range when it settles (code review 6b-2 r1 #6: one may have left while the dice were out).
  const inRangeNow = await dronesInRange(fromUuidSync(x.intruderDeck ?? ""), target, x.partial.range);
  const drones = (x.partial.drones ?? []).filter(vk => net.affiliated?.[vk] && inRangeNow.includes(vk));
  const hits = Math.min(EW.SIGNAL_BOXES, EW.mijiNet(x.intruder.successes, x.defender.successes));
  const carriers = [...new Set(chs.map(c => EW.route(backup, c)))];
  const before = (vk, phys) => EW.channelBoxes(EW.droneMonitors(net.monitors, livePartial(net), vk, backup)[phys]);
  const filled = hits > 0 ? EW.partialFills(drones, carriers, hits, before) : {};
  x.state = "done"; x.boxes = hits;
  // Per drone, only what fits under 10 on its fullest carrier (code review 6b-2 r1 #9).
  const boxesBy = Object.fromEntries(drones.map(vk => [vk, Math.max(0, Math.min(hits, ...carriers.map(ph => EW.SIGNAL_BOXES - before(vk, ph))))]));
  if (hits > 0 && drones.length) {
    (net.partial ??= {})[aid] = { op: x.op, channels: chs, attackerKey: x.intruderDeck, intruderOp: x.intruderOp, attackerRating: x.attackerRating,
      protocolEmulation: x.protocolEmulation, drones, boxes: Math.max(0, ...Object.values(boxesBy)), boxesBy, filled, range: x.partial.range, state: "live", at: Date.now(),
      ...((x.op === "meaconing" || x.op === "intrusion") && filled[EW.route(backup, "command")]?.length
        ? { authority: { freqGen: freqGen(net), connGen: num(x.stamp?.iconn) } } : {}) };
    if (x.op === "intrusion") (net.bogus ??= {})[aid] = { channel: chs[0], net: hits, cancelled: 0, attackerKey: x.intruderDeck,
      protocolEmulation: x.protocolEmulation, drones, at: Date.now() };
  }
  // A jumped-in rigger whose drone just lost simsense is dumped (p.90: "vulnerable to dump shock").
  let dumpOf = null;
  const op = fromUuidSync(net.operator ?? "");
  if (net.primary && op && (filled[EW.route(backup, "simsense")] ?? []).includes(net.primary)) {
    const { pendDump } = await import("./rig-dump.mjs");
    dumpOf = { operator: op, eid: await pendDump(op, { cause: "simsense-lost", deck: target }) };
    net.primary = null;
  }
  await RC.save(target, net);
  await openDump(dumpOf);
  const names = (list) => list.map(vk => esc(fromUuidSync(net.affiliated?.[vk]?.uuid ?? "")?.name ?? "?")).join(", ");
  const lost = Object.entries(filled).map(([phys, list]) => `the ${phys} carrier is LOST for ${names(list)}`).join("; ");
  await card(`Partial ${esc(x.op)} on ${esc(target.name)}'s ${chs.join(" + ")} (Rigger 2 p.90): ${x.intruder.successes} vs ${x.defender.successes} — ${hits
    ? `${hits} box${hits === 1 ? "" : "es"} for ${names(drones)} only${lost ? `; ${lost}` : ""}${dumpOf ? " and the jumped-in rigger is dumped" : ""}` : "no effect"}.`, op);
  return { boxes: hits, full: Object.keys(filled).length > 0, partial: true };
}

/* ── Client: roll a step's card, then send it ────────────────────────────────────────────────────────────────── */

/** Ask for Task Pool dice (≤ Electronics), roll the card with its EW flag, return the message id (null = cancelled). */
export async function rollEwCard(actor, { kind, dice, tn, label, extra = {} }) {
  const cap = Math.min(taskCap(actor), actor?.system?.dicePools?.task?.value ?? 0);
  let task = 0;
  if (cap > 0) {
    task = await foundry.applications.api.DialogV2.prompt({ window: { title: label },
      content: `<div class="form-group"><label>Task Pool dice (max ${cap}; Rigger 2 p.16)</label><input type="number" name="n" value="0" min="0" max="${cap}" style="width:52px"></div>`,
      ok: { label: "Roll", callback: (_e, b) => Math.min(cap, Math.max(0, Number(b.form.elements.n.value) || 0)) }, rejectClose: false }).catch(() => null);
    if (task == null) return null;
  }
  const res = await actor.rollSuccessTest(dice, tn, { label, poolDice: task ? { task } : {}, tnContext: { kind: "skill", key: "electronics", skillCategory: "active", electronic: true },
    flags: { sr2e: { ew: { kind, ...extra } } } });
  return res?.testMessageId ?? null;
}

/** The resist button on a MIJI card: the defending operator rolls their deck's Flux. */
export function bindEwCard(message, html) {
  const root = html instanceof HTMLElement ? html : html?.[0];
  const r = message.flags?.sr2e?.ewResist;
  if (!r) return;
  root?.querySelector(".sr2e-ew-resist")?.addEventListener("click", async () => {
    try {
      const target = fromUuidSync(r.targetDeckUuid), x = RC.netOf(target)?.ew?.[r.aid];
      const op = fromUuidSync(RC.netOf(target)?.operator ?? "");
      if (!x || x.state !== "open" || x.defender) return ui.notifications.info("That exchange is already settled.");
      if (!op?.isOwner) return ui.notifications.warn("Only the network's operator resists.");
      const id = await rollEwCard(op, { kind: "miji", dice: x.defenderFlux, tn: x.tns.defender, label: `Resist ${x.op} (${(x.channels ?? [x.channel]).join(" + ")}; Rigger 2 p.70–72)`,
        extra: { aid: r.aid, side: "defender" } });
      if (id) await gmCall("ewMijiRoll", { targetDeckUuid: target.uuid, aid: r.aid, side: "defender", messageId: id });
    } catch (err) { ui.notifications.warn(err.message); }
  });
}

/* ── A decker decking a rigged system (Rigger 2 p.80; plan 5d) ───────────────────────────────────────────────── */

/** The active cyberdeck of a decker (gear or cranial, `deck.active`), or null. */
export const activeCyberdeck = (actor) => (actor?.items ?? []).find(i => isCyberdeck(i) && i.system?.deck?.active) ?? null;

/** The decker's dialog: every CCSS with the next step (steps 1–3, then rigger combat), rolled and sent from here. */
export async function deckRiggedSystem(actor) {
  const deck = activeCyberdeck(actor);
  if (!deck) return ui.notifications.warn(`${actor.name} has no active cyberdeck.`);
  if (!moduleRating(deck, "protocol-emulation")) return ui.notifications.warn("Decking a rigged system needs a rigger protocol emulation module in the cyberdeck (Rigger 2 p.80).");
  const all = [];
  for (const a of [...(game.actors ?? []), ...(canvas?.scene?.tokens ?? []).filter(t => !t.actorLink).map(t => t.actor).filter(Boolean)]) {
    for (const c of a?.items ?? []) if (RC.isCcss(c) && !all.some(x => x.uuid === c.uuid)) all.push(c);
  }
  if (!all.length) return ui.notifications.info("No security system (CCSS) in this world.");
  const rows = all.map(c => {
    const next = ccssNextStep(c.system, ccssAccessOf(c, deck), { decker: true }), rc = rcombatOf(c);
    return `<tr><td>${esc(c.parent?.name)} — ${esc(c.name)}<br><small>TN ${num(c.system.technicalRating)} · ${vigilanceCount(c.system.vigilance)} needed</small></td>
      <td>${game.user.isGM ? `<button type="button" data-uuid="${c.uuid}" data-act="software" title="GM: the decker's rigger protocol emulation software is running (Rigger 2 p.80)">${ccssAccessOf(c, deck).software ? "Software ✓" : "Software running?"}</button> ` : (ccssAccessOf(c, deck).software ? "" : "<em>the GM confirms the emulation software first</em> ")}${next === "combat" ? (rc?.intruder?.deckUuid === deck.uuid ? `<em>rigger combat: use the buttons below</em>` : `<button type="button" data-uuid="${c.uuid}" data-act="engage">Engage</button>`)
        : `<button type="button" data-uuid="${c.uuid}" data-act="${next}">${next === "tap" ? "Tap into a dataline" : "Defeat encryption"}</button>`}
      ${rc?.intruder?.deckUuid === deck.uuid ? `${rc.pending?.side === "intruder" ? `<button type="button" data-uuid="${c.uuid}" data-act="resist">Resist ${rc.pending.power}${rc.pending.level}</button>`
        : rc.pending ? "<em>they are resisting</em>" : `<button type="button" data-uuid="${c.uuid}" data-act="${rc.exchange && rc.exchange.attacker === "defender" ? "defend" : "attack"}">${rc.exchange && rc.exchange.attacker === "defender" ? "Defend" : "Attack"}</button>`}
        <button type="button" data-uuid="${c.uuid}" data-act="disengage">Disengage</button>` : ""}</td></tr>`;
  }).join("");
  let pick = null;
  await foundry.applications.api.DialogV2.wait({ window: { title: `Deck a rigged system — ${actor.name}` }, position: { width: 560 }, rejectClose: false,
    content: `<p class="hint">Rigger 2 p.80: steps 1–3 of accessing a security system, then rigger combat — no Matrix programs, +2 TN on all
      tests, Initiative −2 and no Response Increase dice, a Control Pool of ${Math.ceil(moduleRating(deck, "protocol-emulation") / 2)} (half the emulation module, rounded up) each Combat Turn.</p>
      <table class="deck-table">${rows}</table>`,
    render: (_e, dialog) => dialog.element.querySelectorAll("button[data-act]").forEach(b => b.addEventListener("click", () => { pick = { uuid: b.dataset.uuid, act: b.dataset.act }; dialog.close(); })),
    buttons: [{ action: "close", label: "Close" }] });
  if (!pick) return;
  const ccss = fromUuidSync(pick.uuid);
  try {
    if (pick.act === "software") return await gmCall("ccssMark", { intruderDeckUuid: deck.uuid, ccssUuid: ccss.uuid, key: "software", on: !ccssAccessOf(ccss, deck).software });
    if (pick.act === "engage") return await gmCall("rcombatStart", { intruderDeckUuid: deck.uuid, ccssUuid: ccss.uuid });
    if (pick.act === "disengage") return await gmCall("rcombatDisengage", { ccssUuid: ccss.uuid, side: "intruder" });
    if (pick.act === "tap" || pick.act === "decrypt") {
      const { dice } = ccssStepDice(pick.act, actor, deck);
      const id = await rollEwCard(actor, { kind: `ccss-${pick.act}`, dice, tn: num(ccss.system.technicalRating), label: `${pick.act === "tap" ? "Tap into a dataline" : "Defeat encryption"} — ${ccss.parent?.name} (decker, Rigger 2 p.80)`,
        extra: { ccss: ccss.uuid, deck: deck.uuid, try: num(ccssAccessOf(ccss, deck).tries) } });
      if (id) return await gmCall("ccssAccess", { intruderDeckUuid: deck.uuid, ccssUuid: ccss.uuid, step: pick.act, messageId: id });
      return;
    }
    const c = rcombatOf(ccss), foe = fromUuidSync(c.defender.actorUuid);
    const resist = pick.act === "resist", p = c.pending;
    const attr = resist ? "body" : "willpower";
    const will = num(actor.system[attr]?.value), left = Math.min(deckerPoolLeft(c), will);
    const extra = left ? await foundry.applications.api.DialogV2.prompt({ window: { title: "Rigger combat" },
      content: `<div class="form-group"><label>Control Pool dice (${left} left this Combat Turn)</label><input type="number" name="n" value="0" min="0" max="${left}" style="width:52px"></div>`,
      ok: { label: "Roll", callback: (_e2, b) => Math.min(left, Math.max(0, num(b.form.elements.n.value))) }, rejectClose: false }).catch(() => null) : 0;
    if (extra == null) return;
    const tn = resist ? Math.max(2, num(p?.power) - num(actor.system?.cyberdeck?.hardening)) + 2 : num(foe?.system?.willpower?.value) + 2;
    const bind = resist ? { kind: "rcombat-resist", ccss: ccss.uuid, combat: c.id, pending: p?.id }
      : { kind: "rcombat", ccss: ccss.uuid, combat: c.id, side: "intruder", seq: pick.act === "attack" ? num(c.seq) + 1 : c.exchange?.seq };
    const res = await actor.rollSuccessTest(will + extra, tn, {
      label: `Rigger combat — ${pick.act}: ${resist ? "Body" : "Willpower"}${extra ? ` + ${extra} Control Pool` : ""} vs ${tn} (decker, Rigger 2 p.80)`,
      ...(resist ? { isResistance: true } : {}), flags: { sr2e: { ew: bind } } });
    if (res?.testMessageId) return await gmCall(resist ? "rcombatResist" : pick.act === "attack" ? "rcombatAttack" : "rcombatDefend", { ccssUuid: ccss.uuid, side: "intruder", messageId: res.testMessageId });
  } catch (err) { ui.notifications.warn(`SR2E | ${err?.message ?? err}`); }
}
