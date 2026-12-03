# Plan Review Log: Karma writer
Started 2026-12-03. MAX_ROUNDS=5.

## Round 1 — Codex
The plan needs revision. The single writer queue addresses same-client spends, but these paths remain unsafe:

- **Refresh can skip half its work.** The plan splits Karma clearing from `_refreshDicePools` while reusing its `poolRefresh` receipt; whichever step stamps the receipt first can make the other skip. Fix: use separate receipts for Karma and dice pools, and stamp the overall refresh complete only after both finish. [Plan](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/docs/archive/plans/PLAN-karma-writer.md:37) · [actor.mjs](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/documents/actor.mjs:782)

- **A round transition can stall with two owners.** K1 sorts owners for `isPoolClient`, but chase `playerWriter` still takes the first user in collection order; it can send refresh to a client that `onChaseSocket` rejects. Fix: make chase routing use the same writer selection. [Plan](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/docs/archive/plans/PLAN-karma-writer.md:72) · [chase.mjs](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/chase.mjs:56)

- **The actor’s writer may lack permission to close its test message.** A player who becomes writer cannot necessarily update a message another player or the GM authored; existing code explicitly checks message update permission. Fix: assign message update authority separately, or have an authorized client perform the close under a fenced request. [Plan](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/docs/archive/plans/PLAN-karma-writer.md:42) · [astral-combat.mjs](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/astral-combat.mjs:113)

- **Writer changes can restore the cross-client race.** Writer selection is dynamic, so an operation already running on the former writer can overlap one started on a newly selected writer; retrying on `notWriter` does not fence the old operation. Fix: pin an operation to a writer epoch and reject or reconcile writes from an older epoch. [Plan](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/docs/archive/plans/PLAN-karma-writer.md:53) · [moneyWriterFor](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/vehicle-customize.mjs:324)

- **A timed-out Team Karma draw can mint points.** The proposed refresh prunes `teamKarmaTx`; if credit landed, refresh removes its receipt, and the GM’s delayed timeout check sees no receipt and returns the grant to the setting. Fix: retain transaction receipts until the GM durably marks the transfer settled. [Plan](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/docs/archive/plans/PLAN-karma-writer.md:61)

- **A contribution can burn Karma without crediting the team.** `teamBurn` commits on the actor before the GM updates the setting; a failed setting write leaves the burn stamped, while retrying the GM step can also credit twice. Fix: give the setting side its own durable transaction state and recovery path. [Plan](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/docs/archive/plans/PLAN-karma-writer.md:65)

- **The Oops path can deadlock the new queue.** `applyKarmaToTest` currently awaits `decideOops`, which calls `applyKarmaToTest` again; wrapping the outer call in `karmaQueue` makes it await itself. Fix: route the unclaimed Oops decision before entering the queue, and queue only its claimed spend. [actor.mjs](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/documents/actor.mjs:949) · [combat-spells.mjs](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/combat-spells.mjs:605)

- **Other closers still bypass the claimed closure guarantee.** Treatment’s GM close and `decideOops` update whole test states outside the writer queue; the latter can overwrite a newer spend or closure despite the plan’s leaf-key change to Karma writes. Fix: route these closes through the writer or make their updates conditional on the current test version. [treatment.mjs](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/treatment.mjs:369) · [combat-spells.mjs](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/combat-spells.mjs:622)

- **Pre-roll debit has an unhandled partial failure.** Foundry document updates can resolve without a document when a hook cancels them; a failed or ambiguous debit must not be followed by a Karma-enhanced roll, and a lost reply after message creation cannot safely trigger a refund. Fix: verify the debit landed and give the roll/message a durable receipt before compensating. [Plan](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/docs/archive/plans/PLAN-karma-writer.md:32) · [money.mjs](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/money.mjs:34)

- **Driving resolution still has a one-shot failure gap.** `once(drive:…)` is claimed before Stress is committed, while the resolver’s `closesTests` message is posted later by the caller; failure in either interval leaves a closed test that a retry cannot finish. Fix: persist a resumable driving outcome and post the resolution record from the GM operation with an idempotent identifier. [vehicle-play.mjs](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/vehicle-play.mjs:581) · [vehicle-play.mjs](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/vehicle-play.mjs:1020)

VERDICT: REVISE
### Claude response
Accepted all 10 except #4 in part: no server compare-and-set exists, so writer change is a documented residual (K5) with a re-check before every write. #5/#6: replaced the tx design by a writer-initiated exchange that can lose points on a lost reply but never mint them (GM is whispered). #10: resumable outcome record + GM-posted card. Draft 2.

## Round 2 — Codex
Draft 2 fixes the refresh receipt collision and the Oops queue reentry, but these blockers remain:

- **Writer handoff still races.** If a lower-ID player owner connects, the previous player writer remains online and can finish an update while the new writer starts one; K5’s “only a GM mid-flight” rationale is wrong. [Plan](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/docs/archive/plans/PLAN-karma-writer.md:93) · [writer selection](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/vehicle-customize.mjs:324). **Fix:** Fence writes across writer changes, including player-to-player handoffs.

- **A lost message-create reply can refund a successful Karma-dice roll.** Absence of `karmaTx` in the local `game.messages` collection does not prove the server did not create the card. [Plan](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/docs/archive/plans/PLAN-karma-writer.md:36). **Fix:** Refund only when failure is known to precede message creation; retain ambiguous debits for reconciliation.

- **The sheet Refresh button retains a cross-client pool race.** Draft 2 has a non-writer refresh dice locally while the player writer may be spending Control Pool dice. [Plan](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/docs/archive/plans/PLAN-karma-writer.md:43) · [refresh update](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/documents/actor.mjs:782). **Fix:** Route the entire sheet refresh through the pool writer.

- **A test closer is missing.** `finalizeOverflow` closes and reads a Better Off Dead test outside the Karma queue, so a concurrent spend can change the result it records. [Plan’s closer list](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/docs/archive/plans/PLAN-karma-writer.md:56) · [cybermancy](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/cybermancy.mjs:390). **Fix:** Close through `closeTestForKarma` and use its returned successes.

- **A cancelled Driving outcome update can still produce a resolution card.** The proposed record-and-Stress update is not verified before publication; Foundry hooks can cancel an update without throwing. [Plan](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/docs/archive/plans/PLAN-karma-writer.md:65). **Fix:** Verify the outcome record and Stress landed before posting the card.

- **Concurrent Driving retries can post duplicate resolution cards.** The vehicle queue protects the outcome record, but the stated card existence check and post occur afterward. [Plan](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/docs/archive/plans/PLAN-karma-writer.md:67). **Fix:** Serialize publication or claim a deterministic card ID.

- **A Driving crash prompt can be lost or duplicated.** A retry skips it when the resolution card exists; if retried, `vfollowCrash` generates a fresh ID without a supplied `fid`. [Plan](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/docs/archive/plans/PLAN-karma-writer.md:70) · [follow-up ID](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/vehicle-damage.mjs:650). **Fix:** Give the prompt a deterministic Driving ID and recover it independently of the resolution card.

VERDICT: REVISE
### Claude response
All 7 accepted. #1 fenced with re-check before write + a 3 s handoff grace (no CAS exists; residual documented). #2 refund only before create. #3 whole refresh on the writer. #4 finalizeOverflow added; grep found vr2ic sequencer closers too, switched to leaf writes (K4). #5–#7 verified record, card stamped in queue, deterministic crash fid. Draft 3.

## Round 3 — Codex
Draft 3 still has material gaps:

- **Writer handoff remains unsafe.** A write sent by the old writer can land after the new writer’s three-second grace period and overwrite its balance. Fix: use a single stable authority or an acknowledged handoff before the new writer writes. [Plan](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/docs/archive/plans/PLAN-karma-writer.md:100)
- **Sheet refresh can deadlock.** `writerCall` says it wraps local operations in `karmaQueue`, while refresh then enters `defenseQueue → karmaQueue` and waits on its own outer queue entry. Fix: dispatch refresh outside that wrapper and let it acquire the queues in the stated order. [Plan](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/docs/archive/plans/PLAN-karma-writer.md:42)
- **Driving crash publication can deadlock.** The plan calls `postCrashTestDue` inside `vdmg:<vehicle>`; its GM handler enters that same queue. Fix: record the deterministic follow-up inside the queue and deliver it after releasing the queue. [Plan](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/docs/archive/plans/PLAN-karma-writer.md:74) · [handler](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/vehicle-damage.mjs:650)
- **The GM refresh macro is a missed Karma writer.** It directly clears `spent` and `drawn` for every character, including characters whose player is writing Karma. Fix: route each refresh through that actor’s writer. [Macro](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/macros/refresh-karma-pool.js:75)
- **The Team Karma GM macro bypasses `_teamKarmaChain`.** Its direct setting write can race `teamTake` or `teamGive` and lose a change. Fix: put macro changes through the same GM setting queue. [Macro](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/macros/team-karma.js:65)
- **Card spends lack the debit check added for rolls.** A hook-cancelled actor update can leave an enhanced card with no Karma paid; a failed card update can leave Karma paid with no enhancement. Fix: verify both writes and add a durable receipt for recovery between them. [Plan](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/docs/archive/plans/PLAN-karma-writer.md:28) · [current debit](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/documents/actor.mjs:831)
- **Test closure is not verified.** If a hook cancels the message update, `closeTestForKarma` can return successes to a resolver while the test remains open for another spend. Fix: confirm the live `closed` flag before returning successes. [Plan](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/docs/archive/plans/PLAN-karma-writer.md:47)

VERDICT: REVISE
### Claude response
REDESIGN (draft 4): #1 is right — a moving writer cannot be fenced without a server CAS. The writer is now the active GM (stable authority; GM always present). This also removes the message-permission issue, writerCall, the handoff grace and Team Karma round trips. #2 refresh Karma clear is its own GM op outside defenseQueue. #3 crash prompt delivered after leaving the vehicle queue. #4/#5 macros routed through the API. #6/#7 verified writes + tx receipts; closure verified. While planning found a RAW bug (p.191): Karma cleared on every per-action pool refresh; fixed in scope (K6).

## Round 4 — Codex
Core p.191 supports the plan’s fix for personal Karma: an action refresh should not restore Karma during the same encounter. Draft 4 still needs these changes:

- **Team Karma does not refresh.** A draw permanently lowers the `teamKarma` setting, while the proposed refresh only clears the actor’s `drawn` bucket. Fix: restore temporary Team Karma use at the next encounter, while keeping points spent buying successes permanently lost. [Plan](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/docs/archive/plans/PLAN-karma-writer.md:84) · [Team Karma writer](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/sr2e.mjs:831)
- **Opponent tests cannot be closed by a player resolver.** The proposed `close` op requires ownership of the roller, but spell and astral defenders must close an attacker’s test. Fix: authorize a close through its validated resolution context, or have a GM resolver invoke it. [Plan](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/docs/archive/plans/PLAN-karma-writer.md:27) · [spell resistance](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/combat-spells.mjs:424)
- **Astral outcomes still read successes before closure.** `astralDefend` uses `defense.successes`, and `astralResist` uses `res.successes` before closing those tests, so a concurrent spend can be paid but omitted from the outcome. Fix: close each decisive test first and calculate from the returned successes. [astral-combat.mjs](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/astral-combat.mjs:300)
- **Treatment Apply can reject a paid spend.** Removing `testQueue` lets the player’s request snapshot differ from the successes the GM obtains when it later closes the test; the existing mismatch branch refuses treatment after Karma was spent. Fix: close before posting the request and include the returned successes. [Plan](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/docs/archive/plans/PLAN-karma-writer.md:50) · [treatment.mjs](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/treatment.mjs:260)
- **Driving crash delivery cannot be retried as described.** Once the GM posts the resolution card, `resolveDrivingTest` refuses another click before calling `drivingResolve`; a failed crash-prompt delivery therefore has no proposed retry path. Fix: let the GM’s idempotent op handle repeat clicks, including prompt recovery. [Plan](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/docs/archive/plans/PLAN-karma-writer.md:80) · [vehicle-play.mjs](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/vehicle-play.mjs:1022)
- **A Team Karma draw can be lost during refresh.** The plan puts the actor credit in `karmaQueue` but leaves the setting debit afterward; refresh can clear the credit between those writes while the setting still decreases. Fix: serialize both sides with refresh and retain a durable transfer receipt for recovery. [Plan](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/docs/archive/plans/PLAN-karma-writer.md:84) · [sr2e.mjs](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/sr2e.mjs:837)
- **The Team Karma macro’s proposed API does not exist and cannot perform “Set To.”** The existing public API is `SR2E.changeTeamKarma(delta)`, while the macro also needs an absolute setting operation. Fix: add a queued absolute-set operation and call the actual queued API for deposits. [Plan](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/docs/archive/plans/PLAN-karma-writer.md:86) · [macro](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/macros/team-karma.js:28)
- **Active-GM handoff remains unfenced.** An old GM’s in-flight write can land after a second GM begins its own queue, recreating the balance race the redesign aims to remove. Fix: fence or reconcile in-flight Karma operations across active-GM changes. [Plan](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/docs/archive/plans/PLAN-karma-writer.md:34)

VERDICT: REVISE
### Claude response
Accepted #1–#7 (#1: Team Karma refresh is a pre-existing RAW gap — new teamKarmaUsed setting; #2 any user may close; #3 rule: resolvers read successes only from closeTestForKarma; #4 close before posting the treatment request; #5 client refusal dropped; #6 team draw serialized chain→karmaQueue; #7 real API + setTeamKarma). Rejected #8: one GM user at this table; active GM changes only on disconnect (writes fail) — re-check before write, documented residual. Draft 5.

## Round 5 — Codex (delta; user checkpoint: stop after this round)
- **Any-user close can block another player’s Karma spend.** Draft 5 lets any connected user close any test, including one they are not resolving. Fix: authorize close through a validated resolution context or a GM resolver. [Plan](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/docs/archive/plans/PLAN-karma-writer.md:29)
- **The new Team Karma Refresh button can make points available twice.** It resets `teamKarmaUsed` without clearing points actors still hold in `drawn`, so another actor can draw those same points. Fix: clear outstanding draws in the same serialized refresh. [Plan](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/docs/archive/plans/PLAN-karma-writer.md:105)
- **A failed permanent Team Karma debit can restore a bought success.** Buying a success debits the actor before a separate queued setting change; no durable receipt recovers that change if it fails. The point can return at refresh. Fix: record and reconcile the permanent team debit by transaction ID. [Plan](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/docs/archive/plans/PLAN-karma-writer.md:100)

VERDICT: REVISE
### Claude response (proposed, not yet in the plan)
1. close: the caller passes the resolving card id; the GM checks that card names the test (testMessageId / closes) and that the user owns that card's defender, or owns the roller, or is GM.
2. Team refresh clears every character's `drawn` in the same chain step (unused borrowed points evaporate, as the actor refresh already does).
3. Permanent team debit: the burn update stamps `flags.sr2e.teamBurnTx.<tx> = n`; the chain step applies it and removes the stamp; the team refresh and GM load reconcile pending stamps first.
All round-4 findings confirmed fixed (no re-raise). Waiting for the user.

### Round 5 fixes applied (user: "add the three fixes") — draft 6.

## Round 6 — Codex (delta on the r5 fixes)
- **Close authorization:** A player can create a card that names another player’s test and an actor they own. Require a GM-authored or test-roller-authored resolver card, and validate its test and defender links. [Plan](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/docs/archive/plans/PLAN-karma-writer.md:29)
- **Team refresh:** A drawn-point burn can stamp its actor after refresh’s initial reconciliation but before `teamKarmaUsed` resets. Put drawn-point burns in the team chain before the actor queue, so refresh waits for them. [Plan](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/docs/archive/plans/PLAN-karma-writer.md:112)
- **Permanent debit recovery:** If the setting debit succeeds but stamp removal fails, reconciliation debits the team again. Store an applied transaction receipt on the setting side and check it before retrying. [Plan](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/docs/archive/plans/PLAN-karma-writer.md:103)

VERDICT: REVISE
### Claude response
All 3 accepted. #1 resolver card author must be GM or a roller owner. #2 one world-wide Karma queue (team chain merged into it). #3 Team Karma moved into one Object setting teamKarmaPool {full, used, burnt}; burns idempotent by tx on the setting side; migration from the Number setting by value. Draft 7.

## Round 7 — Codex (delta)
- **Close authorization:** [Draft 7](</Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/docs/archive/plans/PLAN-karma-writer.md:69>) still defines `closeTestForKarma(messageId)` without the `resolverCardId` required by its new defender check. Fix: pass the existing attacker-authored resolver card ID through the helper and defender call sites.
- **Setting migration:** [Draft 7](</Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/docs/archive/plans/PLAN-karma-writer.md:103>) initializes `full` from the old available balance while actors may still hold drawn points, so those points disappear at refresh. Fix: initialize `full = old balance + outstanding drawn` and `used = outstanding drawn`.

VERDICT: REVISE
### Claude response
Both accepted (draft 8). Plan rounds closed; coding per the user.

## Code review round 1 — Codex (gpt-6-sol, high)
The code needs revision. These are concrete failures against the plan:

1. [module/karma.mjs:108](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/karma.mjs:108) — `mayClose` treats a missing user as a GM. A socket request with an unknown `userId` reaches the GM with `user === undefined` and can close another player’s test. **Fix:** reject a missing user; only `user.isGM` should bypass ownership checks.

2. [module/combat-spells.mjs:428](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/combat-spells.mjs:428) and [module/nets.mjs:119](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/nets.mjs:119) — If closing is denied or its update is cancelled, both resolvers catch the error and use a pre-close success count. The test remains open, so later Karma can change a result already applied. **Fix:** stop resolution when `closeTestForKarma` fails.

3. [module/karma.mjs:188](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/karma.mjs:188) — Migration, burn reconciliation, and team refresh iterate only `game.actors`. An unlinked token character can draw Team Karma, retain `drawn` through team refresh, and leave those same points available for another draw. **Fix:** include active token actors, deduplicated by UUID, in those operations.

4. [module/karma.mjs:261](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/karma.mjs:261) — Setting the team pool below `used` silently reduces `used` while actors still hold the loans. For example, set a fully drawn pool of 5 to 0, then add 5: five new points become available while the original five remain held. **Fix:** reconcile outstanding draws atomically when lowering `full`.

5. [module/karma.mjs:74](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/karma.mjs:74) — A dependent-card update can throw after the Karma debit and test-card update commit. The caller then reports “Karma not spent”; clicking again uses a new transaction and debits again. **Fix:** log post-commit synchronization failures separately and return the committed spend result.

6. [module/karma.mjs:166](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/karma.mjs:166) — Refresh deletes all `karmaTx` receipts. A delayed retry of the same dice transaction after refresh is charged again, contrary to the transaction’s retry contract. **Fix:** retain receipts for outstanding transactions across refresh.

7. [module/sheets/sheet-actions.mjs:3657](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/sheets/sheet-actions.mjs:3657) — The sheet’s Refresh button calls `refreshDicePools()` without `karma: true`, so it never restores personal Karma despite the plan naming that button as an encounter refresh. **Fix:** pass `{ karma: true }` for that button.

8. [module/quench/sr2e-quench.mjs:5830](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/quench/sr2e-quench.mjs:5830) — Existing Quench cases still mock the removed `_spendKarmaPool` method (also at 5949 and 10436). Those mocks no longer intercept payment, so the cases exercise a different path and can debit real test actors. **Fix:** rewrite them around the new Karma GM operation and its receipts.

No files were modified. I did not run Foundry or Quench; the findings come from tracing the code and callers.

VERDICT: REVISE

### Claude's response
Fixed 1 (missing user refused), 2 (close before commit/roll; a failed close aborts), 3 (unlinked token characters
included), 4 (lowering the pool keeps `used`), 5 (post-commit sync failure logged, spend result returned), 8 (mocks
replaced by real pools). Rejected 6: receipts must clear at the encounter refresh or they grow without bound; a tx
retry is only for a lost reply inside one request. Rejected 7: the sheet's Reset Pools is dice-only by decision
(Rulings). Also found and fixed while running Quench: second-hand settle, vehicle ram, Missile Parry, missile miss,
Matrix resistance and Matrix maneuvers read successes before closing.

## Code review round 2 — Codex (gpt-6-sol, medium, fix-only)
- [module/combat-spells.mjs:418](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/combat-spells.mjs:418): If the cast test is missing, close returns `test: null` and resistance commits using a stale success count. Fix: abort when `r.test` is null.
- [module/nets.mjs:122](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/nets.mjs:122): A missing attack test still permits a resistance roll and outcome using captured successes. Fix: require `atk.test` before rolling.
- [module/vehicle-play.mjs:376](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/vehicle-play.mjs:376): A missing ram test falls back to `st.successes`, so the claim proceeds without a closed test. Fix: abort when `c.test` is null.
- [module/vr2.mjs:1512](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/vr2.mjs:1512): Matrix resistance ignores a null close result and can resolve from the card’s captured successes. Fix: require a returned test before resisting.
- [module/adept-powers.mjs:267](/Users/jcandalino/Code/foundryvtt/shadowrun/sr2e-foundryvtt/module/adept-powers.mjs:267): The protector fallback also swallows close write failures, allowing an outcome while the attack remains open to Karma. Fix: fall back only for the documented permission refusal; abort on other close errors.

VERDICT: REVISE

### Claude's response
Fixed 5 (only a permission refusal falls back). Rejected 1–4: a deleted test card can take no more Karma, so its
captured successes are already final; aborting would leave the resolution blocked for ever.

## Code review round 3 — Codex (gpt-6-sol, medium, fix-only)
The round 2 fix is correct. The permission refusal is the only close error that reaches the live-total fallback; other close errors abort the parry outcome. I found no new bug in this change. No files were modified.

VERDICT: APPROVED
