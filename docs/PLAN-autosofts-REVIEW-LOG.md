# Plan Review Log: drone autosofts (R2 p.99–100)
Started 2026-12-03. MAX_ROUNDS=5. Codex: gpt-6-sol, high effort for plan rounds.

## Round 1 — Codex (gpt-6-sol high)
11 findings, VERDICT: REVISE. (1) Indirect Fire + area-effect rollers compute Gunnery directly; (2) only item.mjs gets missiles;
(3) designed flying drones are rotor/vectored_thrust; (4) itemWorking private + misses custDelivery removal; (5) subsystem damage
reduces ratings; (6) Relocate still rolled as the operator; (7) rollSuccessTest lacks vehicle damageTnMod; (8) robot Threat +
askDronePools omitted for drone Perception; (9) generator needs MODS + DESIGN + CUSTOM; (10) gmDP doesn't override maxRating;
(11) chargen needs both pins advanced.

### Claude's response
All 11 accepted. Draft 2: shared droneGunneryDice used by four rollers; isDrone predicate (vehicleType or chassis drone trait);
autosoftRatings over state/removed/itemOperable/operableRating; Relocate rolled as the vehicle; explicit damageTnMod; Threat +
askDronePools; three generator sources, JSONs hand-written; over-band ratings only as hand-made non-design copies; both chargen pins.

## Round 2 — Codex (gpt-6-sol high)
4 findings, REVISE: (1) customizeContext's drone flag misses designed rotor/vector drones; (2) promptIndirectFire needs a
controller, so an autonomous drone never reaches it; (3) pilot-only Relocate also needs the panel + begin validation + inputs;
(4) gen-sensors.mjs still emits the gear autosofts.

### Claude's response
All accepted (draft 3): customizeContext uses isDrone; an autonomous drone rolls its own Indirect Fire; Relocate fixed in panel,
validation and inputs; gen-sensors entries removed.

## Round 3 — Codex (gpt-6-sol high)
3 findings, REVISE: (1) captain/secondary drones have a controller (the operator) so "no controller" isn't the test — pick the
roller by firing mode; (2) the failed-Indirect-Fire area-effect action has an empty gunnerUuid; (3) robot Threat only in item.mjs.

### Claude's response
All accepted (draft 4): Indirect Fire roller = networkGunner → controllerOf → the autonomous drone; gunnerUuid stored; Threat
moved into droneGunneryDice and removed from item.mjs's own addition.

## Round 4 — Codex (gpt-6-sol high, delta)
2 findings, REVISE: (1) the failed-test card knows the spotter's roller, but the missile may be another actor's: storing it as
gunnerUuid assigns the area-effect attack to the wrong firer; (2) areaEffectAttack requires gunner.isOwner, rejecting a
captain-mode drone fired by a network operator who doesn't own it.

### Claude's response
Both accepted (draft 5): R3 #2 withdrawn (gunnerUuid stays empty, the firer's token is selected); a selected vehicle dispatches
through networkGunner, an autonomous drone fires as itself with droneGunneryDice; permission = owner or the drone's network
controller's owner. Round 5 is the user checkpoint (codex review cost rules).

## Round 5 — Codex (gpt-6-sol high, delta; user chose one more round at the checkpoint)
VERDICT: APPROVED. Plan approved at draft 5.
