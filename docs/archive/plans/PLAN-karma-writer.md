# Plan: the active GM is the one Karma writer; tests close to Karma in its queue
_Draft 8 — Claude, after Codex round 7 (two r7 fixes; APPROVED for code by the user's "go"). After round 6 (r6 changes marked; r5 fixes marked; r4 changes marked r4). Draft 4 was a redesign after round 3 (log in -REVIEW-LOG.md). REDESIGN: r3 #1 showed a writer that moves between
clients can't be fenced without a server compare-and-set, so the writer is now the ONE stable authority the system
already relies on: the active GM (`sr2e-gm-always-present`). Backlog item "Karma on a Driving Test can race its
resolution" (docs/BACKLOG.md)._

## Goal
1. **Pool races.** `system.karma.{spent,drawn,burned}` are written read-modify-write from several clients:
   `applyKarmaToTest` (`_spendKarmaPool` / `_burnKarmaPool` / `_refundKarma`, actor.mjs ~831–870), `rollSuccessTest`'s
   Karma dice debit (~745), Team Karma (sr2e.mjs `_applyTeamKarmaDelta`), `_refreshDicePools`, and two macros
   (`macros/refresh-karma-pool.js` ~75, `macros/team-karma.js` ~65 — r3 #4, #5). Two spends from 1 point can both
   pass; one client's absolute write overwrites another's.
2. **Closure races.** A GM-resolved test (Driving Test, chase, crash, …) is read while a spend runs on another client
   (the `karma:<messageId>` queue is client-local); the spend can land after the read, and its whole-state card write
   can re-open a closed test. Some resolvers read a successes value captured at roll time (astral `astralDefend`
   `defense.successes`, `astralResist` `res.successes` — r4 #3), not the live card at all.
3. **Rules bug found while planning (core p.191, read 2026-12-03):** "the full value… returns with the next
   encounter"; Team Karma "refreshes every scene or encounter". `_refreshDicePools` clears `karma.spent/drawn` on
   EVERY dice-pool refresh — including the per-action (`_refreshActorPools`, combat.mjs ~50) and per-round/chase
   refreshes — so in combat the Karma Pool comes back every action. And the reverse for the Team Karma Pool (r4 #1):
   p.191 says it "refreshes every scene or encounter, in the same way as a personal Karma Pool", but a draw lowers the
   `teamKarma` setting for good, so used Team Karma never returns.

## Approach
1. **One writer: the active GM.** New `module/karma.mjs`:
   - `karmaCall(op, args)` = `gmCall("karma", {op, …args})` (vehicle-play.mjs's request/reply: runs locally on the
     active GM, else over the system socket, 30 s bounded). No GM → Karma is unavailable ("a GM must be connected"),
     like every other GM op.
   - `GM_OPS.karma` dispatches to the op handlers; each runs in ONE world-wide queue on the GM, `karmaQueue(fn)`
     (r6 #2: one chain for every actor's Karma AND the Team Karma Pool — the old `_teamKarmaChain` becomes it — so a
     team refresh always waits for a running spend, and no lock order exists to get wrong; a table's Karma traffic
     is a few ops a minute), reading `actor.system.karma` live. Permission: the requesting user must own the
     actor (GM always may), checked on the GM like other ops — EXCEPT `close` (r4 #2, r5 #1): a defender closes the
     attacker's test (spell resistance, astral defence). The request names the resolving card
     (`karmaCall("close", {messageId, resolverCardId})`); the GM accepts it from (a) the GM, (b) an owner of the
     roller, or (c) an owner of the DEFENDER on that resolving card, and only when that card names the test (its
     `testMessageId`, or the test is in its `closes` / `closesTests`) AND the card's `author` is a GM or an owner of
     the roller (r6 #1: Foundry makes a player's own messages carry that player as author, so a player can't forge a
     card that passes). Any other close is refused, so a player can't
     close another player's test to block their Karma. `userId` is trusted as for every `gmCall` (documented
     shortcut). Callers that run on the GM (sequencers, GM ops) pass no card (rule a).
   - **Every** write of `system.karma.spent/drawn/burned` happens inside a `karma` op. A vitest greps the module tree
     for those paths outside karma.mjs (the `stressPatch` pattern) — the data model, migrations and chargen are
     whitelisted (they write `total`/`poolAdjust`, not the buckets, or run before play).
   - Lock order: `karmaQueue` is a leaf — its steps never enter another queue, never `gmCall`, never wait on a
     player. Callers holding another queue (`vdmg:`, sequencers) may enter it; nothing inside it calls out.
   - GM change: the only handoff (K5).
2. **Card spends.** `applyKarmaToTest(message, action)` on any owner's client: (a) a spell's unclaimed Avoid-an-Oops
   goes to `decideOops` first, outside everything (r1 #7); (b) otherwise `karmaCall("spend", {messageId, action, tx})`.
   The GM op (in `karmaQueue`): re-read the live message; refuse if closed (`state.closed`, `isTestClosed`,
   learning/substance/ritual/area checks — moved from today's method unchanged); compute the cost; roll the reroll
   dice ON THE GM (they show on every client); then
   - the debit, verified: `actor.update({buckets…, "flags.sr2e.karmaTx.<tx>": cost})`; an update that resolves
     without a document (hook-cancelled) → stop, nothing changed (r3 #6);
   - the card update, LEAF keys only (`flags.sr2e.test.dice`, `.rerolls`, `.glitchAvoided`, `.boughtSuccesses`,
     `.karmaTx.<tx>`, `content`, `rolls`) — never the whole state, so it can't revert `closed`; verified the same way;
     a definite failure → refund in the queue (remove `karmaTx.<tx>`); a hang/timeout leaves both tx stamps for the GM
     to see (the card's `karmaTx` says whether it took effect).
   - A retry with the same `tx` (a lost reply) finds `flags.sr2e.karmaTx.<tx>` and returns the recorded result.
   The GM can update any message, so the r1 #3 permission problem is gone. Substance reconciliation and
   `_syncDependentCards` stay after the card update (they run on the GM now; both already work there — verify).
   The treatment gate (`treatmentKarmaGate`, medic-writer + `testQueue`) is removed: treatment's Apply closes through
   step 4 instead, which is what the gate existed for.
3. **Karma dice on a roll** (`rollSuccessTest`, K3). Before rolling: `karmaCall("dice", {actorUuid, n, cap, tx})` →
   the GM debits `min(n, live pool, cap)` with `flags.sr2e.karmaTx.<tx>` in one verified update and returns the paid
   amount (a retried tx returns the recorded amount). The roll uses the PAID amount; the post-roll debit is removed.
   No refund path: the dice were paid before the roll and the roll only fails on a programming error (then the GM's
   tx record shows the payment; the GM can refund by hand) (r2 #2).
4. **Closing a test.** `closeTestForKarma(messageId, { resolverCardId })` = `karmaCall("close", {messageId, resolverCardId})` (r7 #1: defender call sites pass the attacker-authored card they resolve) → in `karmaQueue`:
   re-read the live message; if not closed write `flags.sr2e.test.closed = true` + re-rendered content (leaf keys);
   **verify** the live flag is now `closed` (r3 #7) — else throw; return `{ successes: testTotalSuccesses(live),
   test: live }`. Every spend and every close of one roller's tests run in the same GM queue, so a spend either landed
   before the close (and is in the returned successes) or sees `closed` and is refused.
   **Rule (r4 #3): a resolver that USES a test's successes reads them from `closeTestForKarma`, never from a value
   captured at roll time or a card read before the close.** Switched to it: `drivingResolve`, astral `astralDefend`
   (close the attack and defence tests first, then `meleeOutcome` on the returned totals) and `astralResist`, chase Apply and `readCard` (GM close pass), `crashApply`, vehicle-damage's
   `closeTest`, programming.mjs:326's freeze, treatment's Apply (r4 #4: the medic's client calls `closeTestForKarma`
   BEFORE posting the request and puts the returned successes in it, so the GM's later check sees the same total),
   astral-combat `closeTests`, cybermancy `finalizeOverflow` (r2 #4), `decideOops`'s "declined" close, and the vr2ic
   sequencer closers (~377, ~841, ~869: they run on the GM, so entering `karmaQueue` from the sequencer is a leaf
   wait, no player involved — K4 of draft 3 is gone). Found by grepping `closed: true` / `...st, closed` /
   `"flags.sr2e.test"`; the vitest above also fails on a new whole-state `"flags.sr2e.test":` write outside karma.mjs
   and the card's own creation.
   The `closesTests`-message closers that only RECORD (combat-spell resistance, nets, frames, ritual, treatment)
   keep their records; they are all created after the resolver read the test — those reads switch to
   `closeTestForKarma` where they read successes (combat-spells ~424 `liveSuccesses`, astral-combat
   `liveSuccesses`, nets ~137); a record-only closer with no read needs nothing.
5. **Driving Test, resumable.** `resolveDrivingTest` (client) drops its local "already resolved" refusal: every
   click goes to the idempotent GM op, which returns the record and recovers anything missing (r4 #5).
   `drivingResolve` (GM op): `closeTestForKarma` first (a leaf wait; before the vehicle
   queue anyway), then in `vdmg:<vehicle>`:
   - `flags.sr2e.drive.<messageId>` exists → resume with it; else compute from the returned successes and write the
     outcome record AND the Stress in ONE update, verified (r2 #5). The `once(drive:…)` claim is dropped (the GM queue
     serializes; the record is the idempotency).
   - Still in the queue: no `card` on the record → find a card with `resolves === messageId`, else post it; stamp
     `flags.sr2e.drive.<id>.card` (r2 #6).
   - The crash prompt for a system failure (r3 #3): the record carries `crash: true`; AFTER leaving the vehicle queue
     the op calls `postCrashTestDue(vehicle, …, { fid: "drive-<messageId>" })` (its handler enters `vdmg:` itself;
     vfollow reconciles by fid, so a retry never duplicates and a crash between the record and the prompt is resumed
     by the next Resolve click, which finds the record and re-delivers).
6. **Team Karma (r4 #1, #6, #7; r6 #3).** Model per p.191, in ONE world setting so every change is one atomic write:
   `teamKarmaPool = { full, used, burnt: { <tx>: n } }` (Object, GM-written, default `null`). The old Number setting
   `teamKarma` stays registered (hidden) only to migrate: the active GM at `ready`, when `teamKarmaPool` is `null`,
   writes `{ full: teamKarma + D, used: D, burnt: {} }`, D = the sum of every character's `drawn` (r7 #2: points held now stay
   counted and return at the refresh) (detected by VALUE, never a schema default). Every reader (the
   sheet's Team Karma line, the draw dialog, the macro) reads `teamPool()` = `{ full, used, available: full − used }`.
   - Draw: in `karmaQueue` (one step, both sides serialized with the actor's refresh and
     spends): `grant = min(asked, available)`; `used += grant`; actor `drawn += grant` (verified; on failure
     `used −= grant` in the same step). A crash between the two writes can only leave the team pool short
     (never mint); the chat line says what was granted.
   - A drawn point that BUYS a success is gone forever (p.191) (r5 #3, r6 #3): the spend op's actor debit, when
     `fromDrawn` burns, ALSO stamps `flags.sr2e.teamBurnTx.<tx> = n` in the same verified update. In the same queue
     step the burn is applied to the pool in ONE setting write `{ full − n, used − n, burnt: {…, <tx>: n} }`, then
     the actor stamp is removed. `applyTeamBurn(tx, n)` skips a tx already in `burnt` (idempotent on the setting side),
     so a failure anywhere in between is finished by `reconcileTeamBurns()` (at `ready` and at the start of every team
     refresh, in the queue): for each actor stamp, apply if not in `burnt`, then remove the stamp; finally prune
     `burnt` keys no actor still stamps. A bought point never returns and is never debited twice.
     Drawn points spent temporarily (rerolls, Oops) and unused ones return with the team refresh.
   - Contribute: in `karmaQueue`: burn `give` from the actor's own unspent pool (verified), then
     `full += give` (on failure un-burn in the same step).
   - Team refresh (r5 #2), one chain step: `reconcileTeamBurns()`; then every character holding `drawn > 0` has it
     cleared, inside the same step (unused borrowed points evaporate, as the actor refresh already does); then
     `used = 0`. The whole refresh is one queue step, so no spend or burn can interleave (r6 #2). So no point is both
     held by a character and available to draw. Run at combat end and from
     the refresh macro / the team-karma macro's new "Refresh" button. The per-actor sheet button does not refresh the
     team pool. A `drawn` clear that fails stops the step before the reset (the GM is told, retry the refresh).
   - The team-karma macro calls `SR2E.changeTeamKarma(delta)` for Add/Remove and a new queued
     `SR2E.setTeamKarma(n)` for "Set To" (`full = n`, `used = min(used, n)`); it never writes the setting itself.
7. **Refresh (and the personal p.191 fix).** `refreshDicePools({receipt, karma})`: the Karma clear happens ONLY when `karma`
   is true — the sheet's Refresh button, combat END (`_onDelete`, "next encounter"), and the refresh macro (r3 #4,
   rewritten to call `karmaCall("refresh", {actorUuid})` per character). Per-action, per-round and chase refreshes
   pass no `karma`, so they never touch Karma (rules fix; CHANGELOG Fixed + Rulings). The Karma clear is
   `karmaCall("refresh", {actorUuid, receipt})` — outside `defenseQueue`, never nested (r3 #2) — with its own receipt
   `flags.sr2e.karmaRefresh` (a retried request is a no-op). The dice-pool half stays where it runs today.

## Key decisions & tradeoffs
- **K1** The GM is the only Karma writer. Cost: a spend is one round trip; Karma needs a connected GM (it always is
  at this table). Gain: no writer handoff, no message-permission problem, closes and spends share one queue.
- **K2** Rerolls are rolled on the GM. Dice So Nice shows them to everyone, so the player still sees their dice.
- **K3** Karma dice are paid before rolling.
- **K5** GM handoff (r4 #8 — not fenced, by decision). The active GM changes only when the GM's client disconnects
  (its writes then fail — no socket) or a second GM user becomes active. This table has one GM user. Every op
  re-checks `game.users.activeGM?.isSelf` immediately before each write and aborts if it lost the role. No CAS exists
  to do more; documented in Rulings as the one residual.
- **K6** The p.191 fix is in scope because the new refresh op has to decide when Karma clears anyway.

## Risks / open questions
- `applyKarmaToTest` callers that ran on the GM inside another queue (`decideOops` via the claimed spend) now
  `gmCall` → on the GM that's a local call into `karmaQueue` (a leaf), no deadlock.
- Old clients: everyone reloads with the system.

## Tests
- Vitest: spend/refund update builders (drawn first; burned vs spent); the bucket-path grep; the
  whole-state-test-write grep; the Driving record builder.
- Quench `sr2e.karma-writer` (GM client): two spends from 1 point in parallel → one; spend and close interleaved →
  counted or refused, never re-opened; same-tx retry returns the first result; Avoid-an-Oops on a spell; Karma dice +
  card spend from 1 point in parallel → one; hook-cancelled debit → nothing changes; Driving Test spend + Resolve
  together → resolution successes = final card successes; Resolve interrupted after the record → retry posts the card
  and the crash prompt once; a combat action refresh leaves Karma alone, combat end clears it; Team Karma draw /
  contribute; a drawn point used for a reroll returns at the team refresh, a drawn point that bought a success does
  not; draw racing an actor refresh loses nothing; refresh with one receipt twice clears once; astral defence with a
  defender spend landing before Resolve uses the new total; a close from a player who neither owns the roller nor the
  resolving card's defender is refused; the team refresh clears every `drawn` before freeing the points; a
  `teamBurnTx` stamp left by a failed chain step is applied at the next team refresh and the point never returns. Two-client checks (player spends, GM resolves) in QA-PLAN.

## Out of scope
An authenticated socket.
