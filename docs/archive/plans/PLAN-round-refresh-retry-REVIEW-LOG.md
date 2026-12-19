# Review log: round refresh retry

## Round 1 — Codex (gpt-6-sol high)
## Findings

1. **The automatic GM fallback can erase player spends.** The lock is checked when a spend starts, but a roll debits its pool only *after* the roll and chat card are created ([actor.mjs](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/documents/actor.mjs:562), [actor.mjs](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/documents/actor.mjs:739)). A spend already in flight can cross the 12-second fallback. `defenseQueue` serializes work on one client only, so it cannot order that spend against a GM refresh. **Fix:** Do not force a GM refresh while an active player remains the pool writer; require a writer handoff or a server-authoritative spend barrier first.

2. **A late player refresh can run after the GM has unlocked the round.** The player checks `stage === "refreshing"` before entering its local queue ([chase.mjs](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/chase.mjs:738)); the GM could then force the refresh, finish the stage, and allow new spends while the player's refresh is still queued or updating. Receipts prevent a *later observed* duplicate, not concurrent writes from two clients ([actor.mjs](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/documents/actor.mjs:782)). **Fix:** Keep one writer for each receipt through completion and acknowledge the handoff before allowing spends again.

3. **The diagnosis is plausible, not established.** `poolsLocked` examines *every* combat containing the actor, including an inactive combat with a stale flag, and locks on `advancing`, `initiative`, and `pointing` as well as `refreshing` ([chase-state.mjs](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/chase-state.mjs:83)). The first player's successful action does not identify which combat or stage blocked the second player. **Fix:** Log the locking combat ID, stage, round, actor, and receipt at the refusal before attributing the report to a missing refresh ack.

4. **The retry covers only one way to get stuck.** If initiative or another locked stage throws, `_advance` leaves its flag in place and no proposed refresh timer is scheduled ([combat.mjs](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/documents/combat.mjs:172)). `roundResume` returns success without awaiting or reporting that failure ([chase.mjs](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/chase.mjs:1072)). **Fix:** Catch and surface failed round advances on the GM, with a recovery control for every locked stage.

5. **The nudge’s debounce is per client, while resumes are queued on the GM.** Several players can each send a request every three seconds; each `roundResume` reports success immediately, and the queued advances can repeatedly emit refresh requests ([chase.mjs](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/chase.mjs:1072), [combat.mjs](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/documents/combat.mjs:134)). Nudging only from `rollSuccessTest` also misses refusals in `spendPool` and `spendPosition`. **Fix:** Coalesce pending resumes per combat on the GM and trigger recovery from the shared lock refusal paths.

6. **`nextTurn` offers a separate, unreceipted refresh path.** It can change initiative and refresh the next actor without checking `roundTransition`; that refresh is written by the GM even when a player is the selected pool writer ([combat.mjs](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/documents/combat.mjs:74), [combat.mjs](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/documents/combat.mjs:49)). A retry receipt cannot deduplicate it. **Fix:** Block turn navigation during a round transition and route action refreshes through the selected writer.

7. **Timer ownership needs stronger lifecycle checks.** The proposed active-GM check protects a timer callback, but `_advance` itself accepts any GM ([combat.mjs](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/documents/combat.mjs:145)); the ready pass runs once, and the connection pass ignores connections ([chase.mjs](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/chase.mjs:1080)). A fired callback already queued when combat is deleted can also retain the old document. **Fix:** Check active-GM ownership and `game.combats.get(id) === this` before each advance, cancel timers on deletion or handoff, and run recovery when a GM becomes active.

A simpler first change is a GM-side resend timer with visible stage and error reporting, plus a **manual recovery control for ordinary combats**. Keep automatic forced refresh out until cross-client write ordering is solved. The proposed Quench test verifies eventual completion but cannot establish safety against a delayed player spend or refresh; that needs a two-client race test.

VERDICT: REVISE
### Claude's response
Took 1, 2 (dropped the forced GM refresh), 3 (log at refusal, no attributed cause), 4 (try/catch + GM card + Resume for any stage), 5 (no player nudge; one GM timer), 7 (timer lifecycle checks, GM-join pass). Deferred 6 (nextTurn during a transition) to a follow-up.

## Round 2 — Codex
- [Plan §2 and §5](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/docs/PLAN-round-refresh-retry.md:26): The timer checks active-GM ownership, but [`_advance`](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/documents/combat.mjs:145) still accepts any GM, including a queued call after handoff. **Fix:** Check active-GM ownership and combat identity before advancing and after awaits before further writes; clear the old GM’s timer on handoff.
- [Plan §4](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/docs/PLAN-round-refresh-retry.md:38): The existing [tracker header hook](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/apps/chase-panel.mjs:229) is gated by Rigger 2, so reusing it would omit ordinary combats. **Fix:** Register the Resume control through an unconditional tracker render hook and test an ordinary combat.
- [Plan §4](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/docs/PLAN-round-refresh-retry.md:38): A GM-only button does not make the action GM-only: [`roundResume`](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/chase.mjs:1072) accepts requests from any user because player acknowledgments share that route. **Fix:** Separate or validate manual GM requests and writer acknowledgments at the GM op.
- [Plan §1](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/docs/PLAN-round-refresh-retry.md:21): The proposed refusal log omits the actor and receipt requested in round 1, and its dedupe key can hide a second actor’s refusal on one client. **Fix:** Include actor UUID and expected receipt in the log and actor UUID in the dedupe key.
- [Plan tests](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/docs/PLAN-round-refresh-retry.md:45): The proposed ack-withholding seam is in `requestRefresh`, while the ack is sent from [`onChaseSocket`](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/chase.mjs:733); the tests also omit retry exhaustion and GM handoff. **Fix:** Simulate a player writer and withhold its socket acknowledgment, then assert the five-retry cap, card, cleanup, and handoff behavior.

VERDICT: REVISE
### Claude's response
Took #1 (active-GM check in _advance and before each stage write), #2 (unconditional tracker hook), #4 (actor + receipt in log and dedupe key), #5 (retry cap/card/cleanup tests; handoff = manual QA since single-client Quench has no player writer). Rejected #3: roundResume stays open — it re-runs an idempotent active-GM-only advance, exactly what acks do.

## Code round 1 — Codex
- **Start can still be written by the wrong GM.** In [combat.mjs](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/documents/combat.mjs:49), a non-active GM clears initiative, rolls, starts combat, and sets the transition flag before routing `roundResume`. If both GMs start the encounter, those writes can overlap. **Fix:** Route the entire `startCombat()` operation to the active GM before its first write.
- **Handoff checks miss writes inside awaited work.** [combat.mjs](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/documents/combat.mjs:258) checks ownership before `_refreshWithReceipt`, but that loop can continue calling `requestRefresh` after another GM becomes active; GM-owned actors can then be refreshed by both clients. The closing-stage helpers have the same gap. **Fix:** Recheck active-GM ownership and combat identity inside each multi-write helper after awaits and before each write.
- **A second locking combat is hidden.** [poolLockMessage](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/chase-state.mjs:106) logs only `lockingCombats(actor)[0]`; if an actor belongs to two stuck combats, repeated refusals never identify the second. **Fix:** Log every returned locking combat, with its own dedupe key.
- **The load notice cannot locate an out-of-view lock.** [chase.mjs](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/chase.mjs:1130) reports only a count; a GM with several combats cannot tell which one needs Resume. **Fix:** List each locked combat’s name or ID, scene, and stage.
- **The retry test does not exercise a resend.** [refreshSeam](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/chase.mjs:729) returns before `game.socket.emit`, so the [Quench test](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/quench/sr2e-quench.mjs:14284) still passes if player refresh messages are never sent. It also leaves the planned ordinary-combat tracker check untested. **Fix:** Simulate a player writer, count emitted refresh requests while withholding acknowledgments, and assert the tracker button in an ordinary combat.

`git diff --check` and syntax checks passed; I did not run Foundry Quench.

VERDICT: REVISE
### Claude's response
All five taken: startCombat routed whole (gmOp combatStart); check() before each requestRefresh (closing-stage helpers are pre-existing and not LOCKED: unchanged); every locking combat logged; load notice lists name/scene/round/stage (permanent); test uses a stand-in writer through the real emit path (6 emits) and asserts the tracker button.

## Code round 2 — Codex (medium)
- [combat.mjs](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/documents/combat.mjs:49): Routing both GMs to the active GM still lets two `startCombat()` calls overlap across awaits, repeating initiative and round-start writes. **Fix:** Serialize starts per combat and return if it has already started.
- [combat.mjs](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/documents/combat.mjs:55): If active-GM ownership changes during a start await, the old GM continues writing before `_advance` checks ownership. **Fix:** Recheck ownership and combat identity after each await and before each start write.

VERDICT: REVISE
### Claude's response
Both taken: startCombat runs in a per-combat queue (start:<id>, separate from round:<id> so advanceRound can't deadlock), returns if already started, and check()s before each write.

## Code round 3 — Codex (medium)
- [combat.mjs](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/documents/combat.mjs:61): If GM ownership changes after `super.startCombat()` but before `roundTransition` is set, the new GM sees `started` and returns, leaving the opening refresh unfinished. **Fix:** Make that partial start resumable before returning on `started`.

VERDICT: REVISE
### Claude's response
Taken: flags.sr2e.opened written in the SAME update as the opening roundTransition; a started-but-unopened combat finishes its start (point + opening) instead of returning.

## Code round 4 — Codex (medium)
- [combat.mjs](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/documents/combat.mjs:62): The flag makes a second start safe for newly opened combats, but it does not complete the round 3 fix: after a handoff between `super.startCombat()` and the flag update, the new GM’s recovery pass sees no `roundTransition`, and the tracker no longer offers Start. A legacy started combat also lacks `opened`, so an explicit `startCombat()` call would reopen round 1. **Fix:** Add a handoff recovery call for partial starts and distinguish legacy started combats before treating a missing `opened` flag as partial.

VERDICT: REVISE
### Claude's response
Taken: _startCore writes flags.sr2e.starting first; startPending = starting && !opened; a legacy started combat (neither flag) is left alone; the GM recovery pass (ready, GM join, writer leaves) finishes a pending start. Quench test covers both.

## Code round 5 — Codex (medium)
VERDICT: APPROVED
