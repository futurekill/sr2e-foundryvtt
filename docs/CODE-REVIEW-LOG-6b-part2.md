# Code review log: Part 6b, second half (6b.7 partial MIJI, 6b.3 extended-range missiles)

## Round 1 — Codex (gpt-6-sol, high), 2026-12-02

## Findings

1. [module/vehicle-missiles.mjs:521](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/vehicle-missiles.mjs:521): A target can reserve a lock-breaking Hide attempt, then the missile’s Ram can resolve first. `strikeFromTest` does not check the reserved attempt or `lockBroken`, so the warhead can hit before the admitted defense is settled. **Fix:** serialize the Ram’s terminal resolution with lock-break attempts and settle those attempts before damage.

2. [module/chase.mjs:468](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/chase.mjs:468): A Ram with zero successes sets the distance to zero but creates no terminal effect. The missed missile remains in the chase and can Ram again on later turns. **Fix:** settle a failed Ram as a miss and remove the missile.

3. [module/vehicle-missiles.mjs:370](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/vehicle-missiles.mjs:370): If a client stops after ammunition is spent, Phase 0 recovery records the launch without calling `maybeExtend`. A launch over 2 km then receives an immediate Phase 0 strike. **Fix:** run recoverable extension admission before Phase 0 processes every recorded launch.

4. [module/vehicle-missiles.mjs:327](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/vehicle-missiles.mjs:327): If actor, chase-entry, or pair creation succeeds but a later extension write fails, the error is swallowed and Phase 0 handles the launch while a temporary missile remains in play. A retry can also encounter the existing entry before `launch.extended` exists. **Fix:** journal or reconcile extension creation before allowing either strike path.

5. [module/chase.mjs:855](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/chase.mjs:855): Removing a target from the chase deletes its missile pursuit pair, but leaves the missile’s launch `launched` and `extended`. It can no longer Ram, and Phase 0 skips it indefinitely. **Fix:** settle or cancel missiles whose designated target leaves the chase.

6. [module/ew.mjs:1049](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/ew.mjs:1049) and [module/ew-contest.mjs:329](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/ew-contest.mjs:329): Both settlements use drones captured when the exchange opened. A drone that leaves range before either side finishes rolling can still receive boxes or be taken over; the range sweep has no live partial record to remove yet. **Fix:** recheck each drone’s range at settlement before writing effects.

7. [module/ew-contest.mjs:194](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/ew-contest.mjs:194): If the defender disconnects during a partial contest, `onControlChange` calls the full-network `takeStep`. The intruder gains out-of-range drones as well. **Fix:** give partial contests a scoped exit outcome instead of full-network takeover.

8. [module/rc-net.mjs:324](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/rc-net.mjs:324): Returning a taken drone writes its removal from the winner before writing its home affiliation. If the second save fails, a later sweep finds no `taken` entry to retry, leaving the drone without a network. **Fix:** journal both affiliation changes with receipts and replay unfinished returns.

9. [module/ew.mjs:1050](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/ew.mjs:1050): Partial MIJI stores all net hits as overlay boxes without capping against each drone’s existing boxes. A drone at 9/10 hit for four boxes carries 13/10 and must regenerate four overlay boxes where only one should have applied. **Fix:** store applied boxes per drone and carrier, capped by that drone’s remaining capacity.

10. [module/apps/deck-panel.mjs:509](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/apps/deck-panel.mjs:509): An owner issuing a command to a drone under partial command jamming rolls its Comprehension Test with network-only degradation. The partial boxes affecting that drone are omitted. **Fix:** calculate the test modifier from that drone’s combined monitors; use the same calculation for captured-drone commands.

VERDICT: REVISE
### Claude's response
All ten taken.
1. strikeFromTest honours a broken lock (the flight ends lost) and voids any lock-break attempt still unrolled: the Ram resolved first, so the Hide came too late.
2. A missed Ram is a `missileMiss` effect: the flight ends (`lost`) and the missile leaves play.
3. The closing stage extends a launch it records from an admission (a stopped client), before Phase 0.
4. `extended: { pending, distance, speed }` is written FIRST; actor, entry and pair creation are idempotent (found before created); Phase 0 skips a pending one; every closing stage resumes pending extensions with their recorded distance; a pending one whose target left the chase ends lost.
5. Removing a chase entry ends the flight of a missile that is that entry or targets it (`missileGone`).
6. Both settlements re-check which drones are in range at settlement (`dronesInRange`).
7. A partial contest's exit: the defender leaving hands over only the contested drones still in range (`partialTakeStep`, shared with the exchange); the intruder leaving withdraws it.
8. A returning drone is written to its home network first, then removed from the taker; a failure in between leaves the `taken` entry for the next sweep.
9. Partial boxes are stored per drone (`boxesBy`), capped by each drone's free boxes when the operation lands; regeneration clears every drone's share.
10. Commands use the drone's own degradation (`droneNetTestMod`): single commands, captured-drone commands, and a group's worst drone.
Quench r2-advanced + vehicle-chase 64/64 (a missed-Ram test added); Vitest 1930.

## Round 2 — Codex (gpt-6-sol, medium, fix-only), 2026-12-02

| Finding | Status |
|---|---|
| 1. Reserved Hide before Ram | **Open** |
| 2. Missed Ram remains in chase | Fixed |
| 3. Stopped client bypasses extension | **Open** |
| 4. Partial extension creation | **Open** |
| 5. Target leaves chase | Fixed for completed extensions |
| 6. Drone leaves range before settlement | Fixed |
| 7. Defender exits partial contest | Fixed |
| 8. Drone return loses affiliation | **Incomplete; introduces dual control** |
| 9. Per-drone box cap | Fixed |
| 10. Command degradation | Fixed |

- [module/vehicle-missiles.mjs:532](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/vehicle-missiles.mjs:532): A target reserves Hide before the Ram, but the Ram voids that reservation and can apply damage; a Hide result arriving during the check can also break the lock before damage. **Fix:** serialize Ram resolution with lock-break settlement and wait for reserved attempts.

- [module/vehicle-missiles.mjs:361](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/vehicle-missiles.mjs:361): If the client stops after recording a launch as `launched` but before `maybeExtend`, `resumePending` ignores it because no pending marker exists; Phase 0 then offers an immediate strike beyond 2 km. **Fix:** run extension admission for every recorded, nonterminal launch before Phase 0.

- [module/extended-missiles.mjs:43](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/extended-missiles.mjs:43): If creation stops after the missile actor or chase entry is made but before `extended` is finalized, and the target then leaves, `missileGone` marks the launch lost while the pending record lacks the IDs needed to remove those objects. **Fix:** reconcile pending objects by launch ID and remove them when ending the flight.

- [module/rc-net.mjs:332](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/rc-net.mjs:332): If the home save succeeds and the taker save fails, both networks remain affiliated with the drone until another sweep; both operators can issue commands. **Fix:** journal the two affiliation writes with receipts and make control reads honor the committed transfer state.

VERDICT: REVISE
### Claude's response
- #1: a missile can't begin a Ram while a lock-break attempt is reserved (chase begin); the strike's check and its `struck` write share a per-launch queue `lockbreak:<launchId>` with the lock-break settlement (lock order round → lockbreak → holder). NOT the round queue: the round change holds it while the chase's closing stage can resolve a Ram — that would deadlock. A settlement after the strike is refused ("too late").
- #2: every recorded launch carries `extendCheck: "pending"` while the option is on; maybeExtend decides it once (`done` or `no`); resumePending finishes owed decisions before Phase 0, and a decision still owed makes the Turn wait rather than strike or skip.
- #3: removal finds the missile by the launch id (the actor's id) and its chase entry by that actor, so a pending extension's pieces are removed too.
- #8: the network index lets a home entry marked `returned` beat the taker's stale `taken` entry, and the owner's command ops (order, group order, program run, jump) act only on drones the index assigns to their deck — no dual control in the window between the two saves.
Quench r2-advanced + vehicle-chase + sensors 92/92; Vitest 1930.

## Round 3 — Codex (gpt-6-sol, medium, delta only), 2026-12-02

Round 2 **#1 remains open; #2 is incomplete. #3 and #8 are fixed** by this diff.

- [module/vehicle-missiles.mjs:543](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/vehicle-missiles.mjs:543) — **#1:** A Ram can begin before Hide is reserved. If Hide is reserved while the Ram roll is in flight, the strike voids that reservation and applies damage before Hide settles. **Fix:** Defer the strike whenever a Hide is reserved, then resume it after that attempt settles.

- [module/vehicle-missiles.mjs:105](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/vehicle-missiles.mjs:105) — **#2:** If extension admission fails, an authorized gunner can still call `missileArm` while `extendCheck` is `pending` and roll an immediate Phase 0 attack beyond 2 km; recovery can subsequently create the extended missile. **Fix:** Reject Phase 0 arming until the extension decision is complete and says the launch is not extended.

VERDICT: REVISE
### Claude's response
- #1: closed by mutual exclusion rather than deferral. A lock-break attempt is admitted under round → chase → holder (`withMissileRam`) and refused while the missile has a Ram in flight; a Ram is refused while an attempt is reserved (chase begin). Both checks run under the chase queue, so neither can land while the other is pending; the strike's void of a reserved attempt is now unreachable except by GM-forced states.
- #2: `missileArm` refuses an extended launch and a launch whose extension decision is still owed (option on).
Quench r2-advanced + vehicle-chase + sensors 92/92.

## Round 4 — Codex (gpt-6-sol, medium, delta only), 2026-12-02

Both Round 3 findings are fixed. Hide admission and Ram admission are serialized through the chase queue, and Phase 0 arming rejects an extended launch or an extension decision still pending. I found no regression in the reviewed paths.

VERDICT: APPROVED
Converged after 4 rounds. Released as 0.176.0.
