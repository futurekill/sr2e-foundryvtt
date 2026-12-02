# Code review log: Part 6b (first release: 6b.1, 6b.2, 6b.4, 6b.5, 6b.6, 6b.7 multi/hot mike/barrage)

## Round 1 — Codex (gpt-6-sol, high), 2026-12-02

**Findings**

- **Broken missile locks can leave the turn waiting.** [module/vehicle-missiles.mjs:244](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/vehicle-missiles.mjs:244) records `lockBroken` but leaves the launch in `launched` and does not resume the closing round. After a successful Hide Test, the turn waits until the gunner or GM clicks the Phase 0 attack button. **Fix:** settle the launch as a miss and resume the round when the break succeeds.

- **Interference damage disappears when system rides another carrier.** [module/ew-contest.mjs:71](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/ew-contest.mjs:71) journals only `monitors.system`, while line 288 now writes to the routed carrier. With system moved to command, an interference win reports boxes or a takeover, but the boxes are never committed. **Fix:** journal the actual routed monitor path.

- **An out-of-range CRD can reconnect to its drones.** [module/rc-net.mjs:96](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/rc-net.mjs:96) checks server-to-drone distance but never CRD-to-server distance. After a range sweep dumps the rigger, `rcJump`, `rcOrder`, and program activation can pass `reachable()` while the CRD remains outside server range. **Fix:** make `reachable()` fail when a served CRD is not linked to its server.

- **Removing a server restores a connected CRD’s standalone network.** [module/rc-net.mjs:806](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/rc-net.mjs:806) returns `null` for a missing server, and `crdLinked()` then returns true. Deleting or replacing the server leaves its CRD connected with the CRD’s own rating and Flux instead of losing contact. **Fix:** distinguish a missing configured server from no configured server and disconnect or dump the served network.

- **A deck owner can issue another operator’s programmed orders.** [module/rc-net.mjs:726](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/rc-net.mjs:726) uses `load()`, whose `mayRun()` accepts deck or holder ownership. If A owns the vehicle containing a deck operated by B, A can run a ready program on B’s drones without B’s roll or consent; the same permission permits A to move B’s back-up channel at line 750. **Fix:** authorize connected-network actions against the requesting user’s ownership of the live operator, or the GM.

- **Served CRDs use the wrong position for EW range.** [module/ew.mjs:170](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/ew.mjs:170) measures interception to the CRD holder, and [line 406](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/ew.mjs:406) does the same for barrage. A nearby server with a distant CRD can be incorrectly immune, or a distant server with a nearby CRD can be hit. **Fix:** use the server’s position as a served network’s transmitter position.

- **A barrage retry can apply its boxes twice.** [module/ew.mjs:400](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/ew.mjs:400) creates a new ID inside every request and saves each target before recording the barrage on the jammer. If a later target update fails or the client retries after a timeout, earlier targets receive another set of boxes. **Fix:** accept a stable event ID and receipt each target’s application in its `RC.save()` update.

- **Missile Hide has no Complex Action admission.** [module/vehicle-missiles.mjs:212](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/vehicle-missiles.mjs:212) checks only that the turn is still open. A controller can finish one failed attempt and immediately start another in the same phase, repeating until the lock breaks. **Fix:** reserve and consume the controller’s Complex Action when admitting each attempt.

- **Footprint cards are not bound to transmitter changes.** [module/ew.mjs:359](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/ew.mjs:359) compares only the live Flux sum and attempt count. Replacing or switching transmitters while keeping the same total lets a card rolled for the old configuration apply, contrary to the plan’s generation requirement. **Fix:** bind the card to a transmitter generation and validate it at commit.

- **Several optional mutation handlers omit their setting gate.** [module/vehicle-missiles.mjs:231](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/vehicle-missiles.mjs:231), [module/rc-net.mjs:719](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/rc-net.mjs:719), and [module/ew.mjs:431](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/ew.mjs:431) can respectively settle a lock break, erase a program, or end a barrage after its option is disabled. **Fix:** re-check the corresponding `r2Option(key)` in each mutation handler.

VERDICT: REVISE
### Claude's response
All ten taken.
1. A successful Hide Test sets the launch `lost` in the same update as `lockBroken` and wakes any waiting round.
2. The interference journal records `monitors.<routed system carrier>`.
3. `reachable()` fails for a served CRD that isn't linked to its server.
4. A configured server that is gone is no link (`servedConfigured` vs `serverOf`); `rcValidate` sweeps such CRDs on any item change.
5. Running a program and moving a channel need the live operator (or the GM).
6. `txActor()` (the server's holder for a served CRD) is used for interception range and barrage distance.
7. Barrage takes a client event id; each target gets `barrageHits.<id>` in the same save; a repeat returns `repeated`.
8. Taken with a lighter admission: the system has no general Complex Action ledger, so an attempt must be on the controller's (or the target vehicle's) Initiative turn, one per turn; the GM may override.
9. Footprint cards bind to a transmitter signature (id, Flux, device generation).
10. Gates added to missileBreakRoll, rcProgramErase, barrageEnd; Phase 0 waits for a reserved attempt only while the option is on.
Quench: r2-advanced 41/41; vehicle-play/r2/chase/vehicles/sensors 97/97. Vitest 1927.

## Round 2 — Codex (gpt-6-sol, medium, fix-only), 2026-12-02

Seven findings are fixed: **#1, #2, #3, #5, #6, #9, and #10**. Findings **#4, #7, and #8** remain incomplete; the barrage receipt also introduces a stuck state.

- **#4 — [module/rc-net.mjs:832](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/rc-net.mjs:832):** If a CRD’s configured server is deleted, its network remains `connected`, while `txActor()` and `deckFlux()` fall back to the CRD. It can still participate in EW interception using standalone position and Flux. **Fix:** Disconnect a served network when its server is missing, and refuse EW actions while it is unlinked.
- **#7 — [module/apps/sensor-panel.mjs:121](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/apps/sensor-panel.mjs:121):** After a 30-second response timeout, clicking Jam again creates a new event ID; targets hit by the first request can take the boxes again. **Fix:** Retain the event ID for a pending barrage and reuse it on retry.
- **#7 regression — [module/ew.mjs:414](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/ew.mjs:414):** If `RC.save()` succeeds but `openDump()` fails, a retry skips the receipted target, leaving its rigger’s dump pending. **Fix:** Store the dump ID with the target receipt and finish pending dumps when replaying it.
- **#8 — [module/vehicle-missiles.mjs:223](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/vehicle-missiles.mjs:223):** The limit is per launch and does not spend a Complex Action. A controller can attempt Hide against two missiles on the same Initiative turn, or Hide and take another Complex Action. **Fix:** Reserve one shared Complex Action slot for the controller’s turn and check it across actions and launches.

VERDICT: REVISE
### Claude's response
- #4: the range sweep DISCONNECTS a served network whose server is gone; interception, reading, MIJI and interference refuse an intruder CRD that is unlinked (`mustBeLinked`).
- #7: the sensor panel keeps one event id per vehicle until the GM confirms; a target's receipt stores any pending dump, and a replay opens it — `openDump` opens only a dump still `pending`, so a replay never reruns one.
- #8: taken across launches — one Hide attempt per controller per Initiative turn over every launch in the combat. Rebutted in part: the system keeps no general Complex Action ledger (no other Complex Action is admitted this way); sharing the slot with unrelated actions stays the GM's call, as everywhere else.
Quench r2-advanced 41/41; Vitest 1927.

## Round 3 — Codex (gpt-6-sol, medium, fix-only), 2026-12-02

The round-2 fixes still leave **#4, #7, and #8 incomplete**. The seven findings marked fixed in the log remain fixed in this diff. I accept the logged limitation that unrelated Complex Actions are tracked by the GM; the #8 problem below is within Hide itself.

- **#4 — [module/rc-net.mjs:379](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/rc-net.mjs:379):** Deleting the *actor* holding a CRD’s server triggers no validation sweep, so the CRD can remain `connected` indefinitely and be treated as a transmitting EW target. **Fix:** sweep served CRDs on server actor deletion and disconnect those whose server is gone.
- **#7 — [module/apps/sensor-panel.mjs:124](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/apps/sensor-panel.mjs:124):** After a timeout, reloading the client loses the pending ID; clicking Jam creates a new ID and can apply boxes again to targets the first request hit. **Fix:** retain the pending request and event ID across reloads until its result is confirmed.
- **#7 regression — [module/ew.mjs:422](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/ew.mjs:422):** If reopening a receipted target’s pending dump fails on replay, the error is swallowed and the barrage can be marked complete; later retries return `repeated` before revisiting that dump. **Fix:** propagate the replay failure and finish all receipted dumps before marking the barrage complete.
- **#8 — [module/vehicle-missiles.mjs:224](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/vehicle-missiles.mjs:224):** Launches held by unlinked token actors outside the combat are absent from the scan. A controller can Hide against missiles from two such holders on the same Initiative turn. **Fix:** scan launch holders across scene token actors, or store the per-controller turn reservation on the combat.

VERDICT: REVISE
### Claude's response
- #4: `deleteActor` now runs rcValidate, whose served-CRD check (top of the function) sweeps every CRD whose server is gone, for any actor.
- #7: fixed at the root. The barrage is recorded on the jammer FIRST (`state: "applying"`, Flux and targets); networks are applied with receipts; then `state: "on"`. Any later request — retry, another client, after a reload — resumes an unfinished barrage (its own Flux and targets) instead of starting another; `barrageOf` ignores an applying record. A receipted target's pending dump is reopened on resume and a failure propagates (the barrage stays applying). The client-side pending map is gone.
- #8: the per-controller turn reservation lives on the Combat (`flags.sr2e.hideTurns.<actor>.<round>-<turn>`), written in the round queue — no holder scan.
Quench r2-advanced 41/41 (with a resume test); Vitest 1927.

## Round 4 — Codex (gpt-6-sol, medium, delta only), 2026-12-02

**#4 is fixed:** deleting a server actor now triggers validation of served CRDs. **#7’s pending-dump replay regression is fixed:** a dump failure now propagates and leaves the barrage in `applying`. **#8’s cross-launch limit is fixed**, but its new Combat reservation creates a stuck slot.

- [module/apps/sensor-panel.mjs:123](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/apps/sensor-panel.mjs:123): If a barrage reaches `on` but the response times out, Jam after a reload sends a new ID. The server treats it as a new barrage and can add boxes again. **Fix:** persist and reuse the request ID until the client confirms its result, including after reload.

- [module/ew.mjs:456](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/ew.mjs:456): Ending a partially applied barrage deletes its `applying` record. Starting it again uses a new ID and can add boxes again to targets already hit. **Fix:** finish or explicitly cancel the pending application before clearing its record.

- [module/vehicle-missiles.mjs:227](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/vehicle-missiles.mjs:227): Voiding an unrolled Hide attempt leaves the Combat slot occupied, so the controller cannot try another missile that turn. A failed launch-record update can also leave a slot with no attempt to void. **Fix:** release the slot on void or admission failure.

VERDICT: REVISE
### Claude's response
- Second barrage after a lost response: refused server-side while a barrage stands ("stop it first"), matching the panel, which shows only Stop then. A barrage after Stop is a new action, which the rules allow.
- Ending an applying barrage is refused; resuming finishes it.
- Hide slot: the attempt is written first, then the Combat slot (which records its attempt); Void releases the slot.
Quench r2-advanced 41/41; Vitest 1927. Round 5 is the user checkpoint.

## Round 5 — Codex (gpt-6-sol, medium, delta only), 2026-12-02 (after the user checkpoint: one more round)

Round 4 #1 is fixed: a second barrage start is refused while the first stands. #2 and #3 still have stuck states:

- [module/ew.mjs:454](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/ew.mjs:454): If an `applying` barrage fails and its ECM is then switched off or removed, `barrageEnd` refuses to clear it, while `barrageStart` requires an active ECM to resume it. **Fix:** allow an authorized end to safely cancel an application that cannot resume, while retaining receipts for targets already hit.
- [module/vehicle-missiles.mjs:235](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/vehicle-missiles.mjs:235): If the launch attempt write succeeds but the Combat slot write fails, a `reserved` attempt remains with no card to roll or void; another attempt is refused and the turn can wait indefinitely. **Fix:** roll back the attempt if the slot write fails, or make the two writes recoverable on retry.
- [module/vehicle-missiles.mjs:277](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/vehicle-missiles.mjs:277): If voiding the attempt succeeds but deleting its Combat slot fails, the slot remains occupied and the now `void` attempt cannot be voided again. **Fix:** make slot release retryable after the attempt is marked void.

VERDICT: REVISE
### Claude's response
All three taken (each a stuck state after a failed write):
- An applying barrage whose ECM is off or gone can be ended (it can't resume); the networks hit keep their receipts.
- A failed Combat-slot write rolls the attempt back.
- Voiding again retries a slot release left by a failed write.
Quench r2-advanced 41/41; Vitest 1927.

## Round 6 — Codex (gpt-6-sol, medium, delta only), 2026-12-02 (user: one more round)

The three Round 5 findings are **not fully fixed**:

- [module/ew.mjs:457](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/ew.mjs:457): If the ECM that began an `applying` barrage is switched off while another ECM remains on, `barrageEnd` still refuses to clear it. **Fix:** check whether the recorded ECM and generation can resume, rather than whether any ECM is active.
- [module/apps/sensor-panel.mjs:83](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/apps/sensor-panel.mjs:83): If all ECM is off during an `applying` barrage, the new server-side cancellation is available, but the panel hides both barrage controls, leaving the user no way to invoke it. **Fix:** show Stop for an unfinished barrage that cannot resume.
- [module/vehicle-missiles.mjs:238](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/vehicle-missiles.mjs:238): If the Combat slot write fails and the rollback write also fails, the `reserved` attempt remains without a card; if the slot write persisted before reporting failure, rollback instead leaves an orphan slot. **Fix:** reconcile the persisted attempt and slot on retry before admitting or rejecting another attempt.
- [module/vehicle-missiles.mjs:280](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/vehicle-missiles.mjs:280): After a successful Void releases the slot, another Hide attempt can claim that turn; clicking the old Void button again deletes the new attempt’s slot. **Fix:** release only a slot whose value still identifies this attempt, and clear the voided attempt’s slot reference after release.

VERDICT: REVISE
### Claude's response
Fixed at the root rather than patched again:
- Lock-break attempts and the broken-lock record now live on the COMBAT (`flags.sr2e.lockBreaks.<launch>.<n>`, `flags.sr2e.lockBroken.<launch>`), written only in its round queue: the attempt and the one-per-turn check are one document, so no slot can disagree with an attempt (the separate `hideTurns` slot is gone). Phase 0 reads the Combat's record; the launch's `lost` state follows it and is retried by Phase 0 if that write fails.
- Barrage: `barrageResumable` = the SAME recorded ECM, still on, same generation; resume requires it and Stop is refused only while it holds. The Sensors panel shows Stop for an unfinished barrage that can't resume.
Quench r2-advanced 41/41 (stuck-barrage Stop test added); Vitest 1927.

## Round 7 — Codex (gpt-6-sol, medium, delta only), 2026-12-02

The four Round 6 findings are fixed: ending a barrage checks the recorded ECM and generation, the panel shows Stop when an unfinished barrage cannot resume, and moving lock-break attempts onto the Combat removes both separate-slot failure cases.

- [module/vehicle-missiles.mjs:217](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/vehicle-missiles.mjs:217): **New race.** `missileBreakStart` no longer uses the launch holder’s queue, while `missileArm` still does. If both run together, the start can read `launched` while arm sees no reserved attempt; arm then sets `rolling` and the start records a reserved attempt too late, allowing the missile test despite that attempt. **Fix:** serialize break admission and missile arming through the same queue before either checks the launch state.

VERDICT: REVISE
### Claude's response
Taken: missileBreakStart takes the round queue and then the launch holder's queue (the one missileArm uses), as admission did before round 6 — the same lock order as launch admission. Quench r2-advanced 41/41.

## Round 8 — Codex (gpt-6-sol, medium, delta only), 2026-12-02

The Round 7 race is fixed. `missileBreakStart` now holds the launch holder’s queue while it checks the launch state and records the reserved attempt; `missileArm` uses that same queue. I found no deadlock path or regression introduced by this delta.

VERDICT: APPROVED
Converged after 8 rounds. Released as 0.175.0.
