# Code Review Log: drone autosofts
Plan: docs/archive/plans/PLAN-autosofts.md. System commit 1a220906 (branch feat/autosofts); Rigger 2 commit 1add93b.

## Round 1 — Codex (gpt-6-sol high)
REVISE, 4 findings: (1) the vehicle-sheet weapon button never picks an autonomous drone off-network; (2) chargen pins not
advanced; (3) the Perception button checks the assigned character before a selected rigger; (4) an observer can roll an
unowned drone's Indirect Fire Test.

### Claude's response
(1) Fixed in actor-sheet.mjs: a drone with no controller and no network fires itself. The character-sheet
linked-vehicle button (sheet-actions rollVehicleWeapon) is kept: a vehicle linked to a character is controlled by them,
so they fire with their own Gunnery (direct control, no TAPS — p.100). (2) Accepted, scheduled for the release step
(both pins + sync + Workshop test), as the plan orders. (3) Fixed: selected riggers first. (4) Fixed: owner, network
operator's owner or GM only.

## Round 2 — Codex (gpt-6-sol medium, fix-only)
REVISE, 2 findings: (1) the new autonomous vehicle-sheet path lets an observer fire an unowned drone; (2) the
character-sheet reasoning is wrong: linkedVehicles means "may use", controlledVehicles records control.

### Claude's response
Both accepted. (1) The autonomous path needs the drone's owner or the GM. (2) The character-sheet button resolves the
network gunner, then a drone nobody controls fires itself (Pilot + TAPS), else the character as before.

## Round 3 — Codex (gpt-6-sol medium, fix-only)
REVISE, 2 findings: an observer (vehicle sheet) and a linked character (character sheet) can still fire an unowned,
uncontrolled drone. Accepted: both paths refuse the shot unless the user owns the drone or is the GM.

## Round 4 — Codex (gpt-6-sol medium, fix-only)
VERDICT: APPROVED.
