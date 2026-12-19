/**
 * Custom Combat class implementing SR2E multiple actions (p.78–79).
 *
 * The SR2E Combat Turn: everyone rolls Initiative, then Combat Phases count
 * down from the highest total. When a character finishes acting, their
 * Initiative total drops by 10; if the result is still above 0 they act
 * again later in the Turn, at their new total. The next actor is always
 * whoever currently holds the highest total above 0 — so Initiative 21 acts
 * at 21 and 11 before Initiative 5 acts at all. When nobody is above 0, a
 * new Combat Turn begins and everyone re-rolls Initiative.
 *
 * Foundry mapping: round = Combat Turn; "next turn" = resolve the current
 * actor (−10) and jump to the highest remaining total. The tracker's
 * descending sort keeps the visible order correct as totals fall.
 */
import { spendInitiative, nextEligibleTurnIndex, livingCombatantIds } from "../rules/sr2e-rules.mjs";
import { processCombatBoundary, postCountCards } from "../elementals.mjs";
import { nextPhaseSeq, enqueueAttack } from "../engagement.mjs";
import { gmCall } from "../vehicle-play.mjs";
import { chaseOf, chaseUnion } from "../chase-state.mjs";
import { chaseCloseStage, chaseOpenStage, requestRefresh, hasChase, playerWriterOf } from "../chase.mjs";
import { missileCloseStage } from "../vehicle-missiles.mjs";

/**
 * A round change waiting on players' pool refreshes re-sends them (docs/archive/plans/PLAN-round-refresh-retry.md §2): one timer
 * per combat on the active GM, `max` resends `ms` apart, then one GM card. `ms` is a Quench seam.
 */
export const ROUND_RETRY = { ms: 4000, max: 5 };
const retries = new Map();   // combatId → { to, n, timer, carded }
export function clearRoundRetry(combatId) {
  const r = retries.get(combatId);
  if (r?.timer) clearTimeout(r.timer);
  retries.delete(combatId);
}
/** Quench: the resends made so far for a combat's waiting round change. */
export const roundRetryCount = (combatId) => retries.get(combatId)?.n ?? 0;
// A client that stops being the active GM drops its timers (§2b); a deleted combat drops its own.
Hooks.on("userConnected", () => { if (!game.users.activeGM?.isSelf) for (const id of [...retries.keys()]) clearRoundRetry(id); });
Hooks.on("deleteCombat", (combat) => clearRoundRetry(combat.id));

/** Thrown inside a round change when this client is no longer allowed to write it; the flag stays, resumable. */
class RoundStopped extends Error {}

const gmWhisper = (content) => ChatMessage.create({ whisper: ChatMessage.getWhisperRecipients("GM").map(u => u.id), content });

export class SR2ECombat extends Combat {

  /** @override Roll initiative for the living who haven't rolled, then begin. */
  async startCombat() {
    // Only the active GM starts and runs a round change (docs/archive/plans/PLAN-round-refresh-retry.md §2b): another GM hands
    // the whole start over before writing anything. Starts are serialized per combat; a second one is a no-op.
    if (!game.users.activeGM?.isSelf) return gmCall("combatStart", { combatId: this.id });
    return enqueueAttack(`start:${this.id}`, () => this._start());
  }

  /** @private */
  async _start() {
    const check = () => { if (!game.users.activeGM?.isSelf || game.combats.get(this.id) !== this) throw new RoundStopped(); };
    try {
      check();
      // A start cut off by a GM change is `starting` without `opened`: finish it. Anything else already started
      // (opened, or started before 0.184.1 with neither flag) is done.
      if (this.started && !this.startPending) return this;
      if (!this.started) await this._startCore(check);
      check();
      // Don't trust super's turn pointer (it can land on a corpse): point at the
      // highest living total, or clear it if nobody can act.
      await this._pointAtFirstLiving();
      check();
      // SR2E p.84: all Dice Pools are full at the first step of the first Combat Turn of an encounter (unless
      // auto-refresh is off), plus a chase's drivers, passengers and pedestrians; then the chase opens round 1.
      // `opened` lands in the SAME update, so a start is either fully opened or resumable.
      await this.update({ "flags.sr2e.roundTransition": { from: 0, to: 1, seq: this.getFlag("sr2e", "boundarySeq") ?? 0, stage: "refreshing", start: true },
        "flags.sr2e.opened": true });
    } catch (err) {
      if (err instanceof RoundStopped) return this;
      throw err;
    }
    return this.advanceRound(0);
  }

  /** A start that began (`starting`) but never wrote its opening (`opened`). */
  get startPending() { return !!this.getFlag("sr2e", "starting") && !this.getFlag("sr2e", "opened"); }

  /** @private The start's writes before the opening: clear the defeated, roll the unrolled, begin. */
  async _startCore(check) {
    await this.setFlag("sr2e", "starting", true);
    check();
    // Clear stale initiative on the defeated so a corpse can't sort first and
    // capture the opening turn; roll only for the living who haven't rolled.
    await this._clearDefeatedInitiative();
    check();
    const unrolled = this.combatants.filter(c => !c.isDefeated && !c.heldOut && c.initiative === null).map(c => c.id);
    if (unrolled.length) await this.rollInitiative(unrolled, { updateTurn: false });
    check();
    await super.startCombat();
  }

  /** Configured pool-refresh behaviour: "action" (RAW), "round", or "off". */
  _poolRefreshMode() {
    try { return game.settings.get("sr2e", "combatPoolRefresh"); }
    catch { return "action"; }
  }

  /** Refresh the acting combatant's refreshable pools (SR2E p.84). GM-side. */
  async _refreshActorPools(combatant) {
    if (!game.user.isGM) return;
    await combatant?.actor?.refreshDicePools?.();
  }

  /** Set initiative to null on every defeated combatant that still holds one. */
  async _clearDefeatedInitiative() {
    const updates = this.combatants
      .filter(c => (c.isDefeated || c.heldOut) && c.initiative !== null)
      .map(c => ({ _id: c.id, initiative: null }));
    if (updates.length) await this.updateEmbeddedDocuments("Combatant", updates);
  }

  /** Point the tracker at the highest living total above 0, or clear it (null). */
  async _pointAtFirstLiving() {
    return this.update({ turn: nextEligibleTurnIndex(this.turns) });
  }

  /**
   * @override
   * Resolve the current combatant's action: subtract 10 from their
   * Initiative, then hand the spotlight to the highest remaining total
   * above 0. When no one remains, start a new Combat Turn.
   */
  async nextTurn() {
    const current = this.combatant;
    // Rigger 2 chase: the departing driver's ram entitlements from earlier phases end with this action (p.45).
    if (current?.actor && hasChase(this)) {
      gmCall("chaseExpireRam", { combatId: this.id, actorUuid: current.actor.uuid, seq: Number(this.getFlag("sr2e", "phaseSeq")) || 0 })
        .catch(err => console.error("SR2E | ram entitlement", err));
    }
    if (current) {
      // Remember the actor for a one-step previousTurn undo
      await this.setFlag("sr2e", "lastActorId", current.id);
      // Floor at 0 — SR2 (p.78) simply stops you acting at ≤0; never show negatives.
      await current.update({ initiative: spendInitiative(current.initiative) });
    }

    // this.turns is re-sorted (descending initiative) after the update;
    // the first combatant above 0 is the next Combat Phase.
    const next = nextEligibleTurnIndex(this.turns);
    if (next === null) return this.nextRound();
    // A new Combat Phase even when the same combatant stays on top and `turn`
    // does not change — the phase counter is what expires recoil and targets.
    const result = await this.update({ turn: next, "flags.sr2e.phaseSeq": nextPhaseSeq(this) });
    // RAW (p.84): pools refresh at the START of each character's action, so the
    // combatant now taking the spotlight gets theirs back.
    if (this._poolRefreshMode() === "action") await this._refreshActorPools(this.combatant);
    return result;
  }

  /**
   * @override
   * One-step undo: give the last actor their 10 points back and return
   * the spotlight to them.
   */
  async previousTurn() {
    const lastId = this.getFlag("sr2e", "lastActorId");
    const last = lastId ? this.combatants.get(lastId) : null;
    if (!last) {
      ui.notifications.warn("SR2E | No action to rewind — adjust Initiative totals manually if needed.");
      return this;
    }
    await last.update({ initiative: (last.initiative ?? 0) + 10 });
    await this.unsetFlag("sr2e", "lastActorId");
    const idx = this.turns.findIndex(c => c.id === last.id);
    return this.update({ turn: Math.max(0, idx), "flags.sr2e.phaseSeq": nextPhaseSeq(this) });
  }

  /**
   * @override
   * A new Combat Turn (SR2E p.78): everyone re-rolls Initiative, and the countdown restarts from the new highest
   * total. Runs as ONE staged, resumable round change (docs/archive/plans/PLAN-vehicles-phase2.md 3.0) on the active GM.
   */
  async nextRound() {
    if (!game.users.activeGM?.isSelf) return gmCall("roundAdvance", { combatId: this.id, from: this.round });
    return this.advanceRound(this.round);
  }

  /**
   * The staged round change from round `from`: closing (chase) → advancing → initiative → pointing → refreshing →
   * opening (chase). Each stage is idempotent and recorded in flags.sr2e.roundTransition, so a resume (GM reload, a
   * writer's ack) continues where it stopped. A no-op unless the combat is on `from` or a change from it is underway.
   */
  advanceRound(from) {
    return enqueueAttack(`round:${this.id}`, () => this._advance(from));
  }

  /** Resume an unfinished round change (the GM's ready pass, a writer's ack). */
  resumeRound() {
    const t = this.getFlag("sr2e", "roundTransition");
    return t ? this.advanceRound(t.from) : null;
  }

  /** @private Only the active GM writes a round change (§2b); a failure is reported and stays resumable (§3). */
  async _advance(from) {
    if (!game.users.activeGM?.isSelf) return this;
    try {
      return await this._advanceStages(from);
    } catch (err) {
      if (err instanceof RoundStopped) return this;
      const stage = this.getFlag("sr2e", "roundTransition")?.stage ?? "?";
      console.error(`SR2E | round change stopped at ${stage}`, err);
      if (game.users.activeGM?.isSelf) {
        await gmWhisper(`<div class="sr2e-item-card"><strong>Round change stopped at "${foundry.utils.escapeHTML(stage)}"</strong>:
          ${foundry.utils.escapeHTML(err?.message ?? String(err))}. Pool dice are refused until it finishes. Fix the cause, then use
          <em>Resume round change</em> in the combat tracker.</div>`).catch(() => {});
      }
      return this;
    }
  }

  /** @private The stages; `check()` before every write stops a client that lost the right to write (§2b). */
  async _advanceStages(from) {
    const check = () => { if (!game.users.activeGM?.isSelf || game.combats.get(this.id) !== this) throw new RoundStopped(); };
    let t = this.getFlag("sr2e", "roundTransition");
    if (t && t.from !== from) return this;
    if (!t) {
      if (this.round !== from) return this;
      t = { from, to: from + 1, seq: (this.getFlag("sr2e", "boundarySeq") ?? 0) + 1,
            stage: "closing" };   // every combat: Phase 0 missiles (R2 p.59), then the chase's close
      check();
      await this.setFlag("sr2e", "roundTransition", t);
    }
    const stage = async (next) => { check(); t = { ...t, stage: next }; await this.setFlag("sr2e", "roundTransition", t); };

    if (t.stage === "closing") {
      check();
      // Phase 0 (R2 p.59): every missile launched this Turn strikes first — before the chase's distances change.
      const m = await missileCloseStage(this, t.from);
      if (!m.done) return this;   // waiting on Missile Attack Tests; each card's roll resumes the round change
      // Fuel (R2 p.81–82, optional): this Turn's chase burn, and coasting vehicles' metres instead of their speed.
      const F = await import("../vehicle-fuel.mjs");
      const coast = await F.fuelChaseStage(this, t.from);
      const r = await chaseCloseStage(this, t.from, { coast });
      if (r.done) {
        await F.fuelAdvanceStage(this, t.from);
        await (await import("../vehicle-subsystems.mjs")).subsystemLeakStage(this, t.from);   // a leaking tank (R2 p.87)
      }
      if (!r.done) return this;   // waiting on players' rolls or acks; the panel lists them, the GM resumes
      await stage("advancing");
    }
    if (t.stage === "advancing") {
      check();
      await this.unsetFlag("sr2e", "lastActorId");
      // Re-roll ONLY the living: the defeated stay out with null initiative.
      await this._clearDefeatedInitiative();
      // Elementals sustaining spells spend Force at the boundary (SR2E p.142), deduplicated by `seq`, which is
      // stored before the call so a resume reuses it.
      const failures = t.from >= 1 ? await processCombatBoundary(this, t.seq, t.from) : [];
      check();
      if (this.round !== t.to) {
        await this.update({ round: t.to, turn: null, "flags.sr2e.boundarySeq": t.seq, "flags.sr2e.phaseSeq": nextPhaseSeq(this) });
      }
      if (failures.length) await postCountCards(this, t.seq, t.from, failures);
      await stage("initiative");
    }
    if (t.stage === "initiative") {
      // A resume rolls only the living still missing this round's roll (SR2ECombatant stamps initRound).
      const missing = livingCombatantIds(this.combatants).filter(id => this.combatants.get(id)?.getFlag("sr2e", "initRound") !== t.to);
      check();
      if (missing.length) await this.rollInitiative(missing, { updateTurn: false });
      check();
      const key = `${this.id}:${t.to}`;
      if (!game.messages.some(m => m.getFlag("sr2e", "roundCard") === key)) {
        await ChatMessage.create({ flags: { sr2e: { roundCard: key } }, content: `<div class="sr2e-item-card">
          <strong>Combat Turn ${t.to}</strong> — Initiative re-rolled.
          Phases count down from the highest total; each action costs 10 Initiative.
        </div>` });
      }
      await stage("pointing");
    }
    if (t.stage === "pointing") {
      check();
      await this._pointAtFirstLiving();
      await stage("refreshing");
    }
    if (t.stage === "refreshing") {
      // "round" refreshes everyone; "action" the combatant opening the Turn (the rest get theirs in nextTurn); a
      // chase also refreshes every driver, passenger and pedestrian (R2 p.42), whatever the mode.
      const mode = this._poolRefreshMode();
      const actors = t.start ? (mode === "off" ? [] : this._combatantActors())
        : mode === "round" ? this._combatantActors() : mode === "action" ? [this.combatant?.actor].filter(Boolean) : [];
      check();
      const waiting = await this._refreshWithReceipt(actors, t.to, check);
      if (waiting.length) { this._armRoundRetry(t.to, waiting); return this; }   // a player's client is refreshing; it resumes us
      clearRoundRetry(this.id);
      await stage(hasChase(this) ? "opening" : "done");
    }
    if (t.stage === "opening") {
      check();
      await chaseOpenStage(this, t.to);
    }
    check();
    await this.unsetFlag("sr2e", "roundTransition");
    return this;
  }

  /** Every distinct combatant actor (by uuid: unlinked tokens sharing a base actor keep their own pools). */
  _combatantActors() {
    const seen = new Map();
    for (const c of this.combatants) if (c.actor) seen.set(c.actor.uuid, c.actor);
    return [...seen.values()];
  }

  /**
   * Refresh `actors` plus the chase union exactly once each for round `to` (receipt flags.sr2e.poolRefresh), each
   * through its pool writer. True when every one carries the receipt; false while a player's client still owes one.
   * @private
   */
  async _refreshWithReceipt(actors, to, check = () => {}) {
    const receipt = `${this.id}:${to}`;
    const all = new Map(actors.map(a => [a.uuid, a]));
    for (const uuid of chaseUnion(chaseOf(this))) {
      const a = fromUuidSync(uuid);
      if (a) all.set(a.uuid, a);
    }
    const waiting = [];
    for (const actor of all.values()) {
      check();   // each request may write (a GM-written actor): re-check the right to write after every await
      if (!await requestRefresh(actor, receipt, this.id)) waiting.push(actor);
    }
    return waiting;   // the actors whose writer hasn't refreshed yet (empty = done)
  }

  /**
   * Re-send the refreshes in `to`'s round change after ROUND_RETRY.ms if it is still waiting (§2). One timer per
   * combat, replaced, never stacked; each callback re-checks everything, so a stale one does nothing.
   */
  _armRoundRetry(to, waiting) {
    const prev = retries.get(this.id);
    if (prev?.timer) clearTimeout(prev.timer);
    const same = prev?.to === to;
    const rec = { to, n: same ? prev.n : 0, timer: null, carded: same && prev.carded };
    retries.set(this.id, rec);
    const who = waiting.map(a => `${playerWriterOf(a)?.name ?? "the GM"} (${a.name})`).join(", ");
    if (rec.n >= ROUND_RETRY.max) {
      if (!rec.carded) {
        rec.carded = true;
        gmWhisper(`<div class="sr2e-item-card"><strong>Round change waiting</strong> for ${foundry.utils.escapeHTML(who)} to
          refresh Dice Pools. Pool dice are refused until then. That player should reload, or use <em>Resume round
          change</em> in the combat tracker.</div>`).catch(() => {});
      }
      return;
    }
    rec.timer = setTimeout(() => {
      if (retries.get(this.id) !== rec) return;
      rec.timer = null;
      const t = this.getFlag("sr2e", "roundTransition");
      if (!game.users.activeGM?.isSelf || game.combats.get(this.id) !== this || t?.stage !== "refreshing" || t.to !== to) {
        return clearRoundRetry(this.id);
      }
      rec.n += 1;
      console.warn(`SR2E | round change ${this.id}:${to}: no pool-refresh answer from ${who}; re-sending (${rec.n}/${ROUND_RETRY.max})`);
      this.resumeRound();
    }, ROUND_RETRY.ms);
  }

  /**
   * @override Snapshot the combatant actors before deletion so combat-end can
   * refresh their pools — `this.combatants` is empty by the time _onDelete runs.
   */
  async _preDelete(options, user) {
    const seen = new Map();
    // Key by uuid, not actor.id: distinct UNLINKED tokens can share a base Actor
    // id yet hold independent pools (ActorDelta), so id-dedup would drop all but one.
    for (const c of this.combatants) if (c.actor) seen.set(c.actor.uuid, c.actor);
    this._sr2eActorsAtDelete = [...seen.values()];
    return super._preDelete(options, user);
  }

  /** @override Combat ended — refresh everyone's pools for the next encounter. */
  _onDelete(options, userId) {
    super._onDelete(options, userId);
    const actors = this._sr2eActorsAtDelete;
    this._sr2eActorsAtDelete = null;
    // Only the client that ran _preDelete has the snapshot; deleting a combat
    // requires GM, so that client can update the actors.
    if (!actors || !game.user.isGM || this._poolRefreshMode() === "off") return;
    // The encounter is over: the Karma Pool returns too (p.191), and so does the Team Karma Pool.
    const receipt = `${this.id}:end`;
    Promise.all(actors.map(actor => actor.refreshDicePools?.({ karma: true, receipt })))
      .then(() => CONFIG.SR2E.refreshTeamKarma?.())
      .catch(err => console.error("SR2E | encounter refresh", err));
  }

  /** @override Rewinding a whole Combat Turn cannot restore spent passes. */
  async previousRound() {
    ui.notifications.warn("SR2E | Previous round is not supported — Initiative re-rolls each Combat Turn.");
    return this;
  }
}
