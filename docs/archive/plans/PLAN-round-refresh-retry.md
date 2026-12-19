# Plan: a round change can't stay stuck silently
_Round 3 (revised after Codex round 1; log in PLAN-round-refresh-retry-REVIEW-LOG.md)_

## The report (2026-12-18, live game)
A player in combat got "SR2E | The Combat Turn is changing — try again in a moment." on EVERY attack for the
whole turn. He was second in initiative; the first player acted normally (most likely without pool dice: only
pool-dice rolls are refused). Nothing cleared it.

## What we know
`poolsLocked(actor)` (chase-state.mjs:89) is true while ANY combat the actor belongs to has
`flags.sr2e.roundTransition.stage` in LOCKED (`advancing`, `initiative`, `pointing`, `refreshing`). A transition
that stops in a LOCKED stage stays there until something calls `resumeRound()`: the writer's ack after a refresh,
the GM client's `ready` pass, `userConnected(false)`, chase panel Resume (chases only), missile rolls. Candidate
causes (not established — Codex r1 #3): a lost/ignored `chaseWriter/refresh` socket message (stage
`refreshing`), an exception in a stage (`initiative` etc.: `_advance` throws, the flag stays, `roundResume`
doesn't report it), or a stale flag on ANOTHER combat containing the actor. Ordinary combats give the GM no
way to see or fix any of these short of reloading.

## Fix (no automatic forced refresh — Codex r1 #1/#2: a GM write can't be ordered against an in-flight player
spend, so the player stays the only writer)
1. **Diagnose at the refusal.** New `lockingCombats(actor)` in chase-state.mjs (poolsLocked uses it). Every
   refusal site (actor.mjs rollSuccessTest, vehicle-play spendPool/spendPosition, chase.mjs:665) logs once per
   (combat, stage, round, actor uuid) per client: `console.warn("SR2E | pools locked for <actor uuid> by combat
   <id> (<scene>) round <r> stage <stage>, receipt <combatId>:<to>, has it: <bool>")`, and the warning text names the combat's stage ("…changing (refreshing pools) — the GM can
   resume it from the combat tracker").
2. **Resend while waiting.** In `_advance`'s refreshing stage, when `_refreshWithReceipt` returns false, the
   active GM arms ONE timer per combat (a module Map keyed by combat id, replaced not stacked): after 4 s, if
   `game.users.activeGM?.isSelf`, `game.combats.get(id) === this`, and the flag is still `refreshing` for the
   same `to`, it calls `resumeRound()` (re-sends only to actors missing the receipt; `requestRefresh` skips the
   rest). Up to 5 resends, each logged (`console.warn` naming the user and actor). After the 5th it posts one
   GM-whispered card: "Round change waiting for <user>'s client to refresh <actor>'s pools — they should reload,
   or use Resume in the tracker." Timers are cleared when the stage changes, on `deleteCombat`, and the callback
   re-checks everything (a stale callback is a no-op). Resends are coalesced on the GM by that single timer, so
   no player nudge is added (Codex r1 #5).
2b. **Active GM only, all the way.** `_advance` returns unless `game.users.activeGM?.isSelf` (was: any GM), and
   the `stage()` helper re-checks that and `game.combats.get(this.id) === this` before each write, stopping
   (flag left, resumable) if either fails. On `userConnected` / active-GM change, a client that is no longer the
   active GM clears its timers.
3. **Surface stage failures.** Wrap the body of `_advance` in try/catch: on error, `console.error` and a
   GM-whispered card "Round change stopped at <stage>: <message>. Fix the cause, then Resume in the tracker." The
   flag stays (resumable), as now.
4. **Manual recovery for every combat.** A GM-only "Resume round change" button in the combat tracker header
   whenever the viewed combat has a `roundTransition` flag, from a NEW unconditional `renderCombatTracker` hook
   (the chase panel's header hook is Rigger 2-gated, Codex r2 #2); it calls `chaseResume(combat)` (gmCall
   `roundResume`). Also: a GM-only notice on load listing any combat (viewed or not) with a LOCKED transition,
   so a stale one in another combat is visible.
5. **GM handoff.** Run the existing recovery `pass()` also on `userConnected(u, true)` when `u.isGM` (a GM
   joining becomes the active GM; the ready pass only ran on the old one).

Not changed (Codex r2 #3): `roundResume` stays open to combatants. It only re-runs an idempotent, active-GM-only
`_advance`; writers' acks already use it, and a player pressing it can do nothing an ack can't.

## Tests
- Quench `sr2e.combat`: (a) a combat with a forced `roundTransition {stage:"refreshing"}` and an actor treated as
  having an unanswering player writer (seam `_testWithholdAck` in requestRefresh: it returns false as if the emit
  went unanswered — a single-client Quench run has no player client to withhold the real ack; `RETRY_MS` = 50 ms):
  the timer re-sends up to 5 times, then posts exactly one GM card and stops; clearing the seam and resuming
  finishes the stage; deleting the combat mid-wait clears the timer (no later write). GM handoff is a two-client
  manual QA step in QA-PLAN. (b)
  `lockingCombats` returns the locking combat; the refusal warning names its stage. (c) `_advance` with a seam
  that throws in `initiative` posts the GM card and leaves the flag. (d) the tracker shows the Resume button only
  with a flag, only to a GM.

## Out of scope
- `nextTurn` during a transition (Codex r1 #6): a separate issue; noted for a follow-up plan.
- A forced GM refresh (needs a cross-client write barrier).
