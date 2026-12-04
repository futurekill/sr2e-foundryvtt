import { describe, it, expect } from "vitest";
import { SKILL_SUCCESS_TABLE, deckLimits, networkCapable, droneMode, comprehensionTest, groupPilot, robotReaction,
  robotInitiativeDice, poolBalance, ivisSplit, dumpDamage, dumpDuration } from "../module/rules/drone-rules.mjs";

describe("Rigger 2 networks and drones (R2 p.62–67; plan 5a)", () => {
  it("core p.68 Skill Success Table", () => {
    expect(SKILL_SUCCESS_TABLE.map(r => r.tn)).toEqual([2, 3, 4, 5, 6, 8, 9, 10]);
    expect(SKILL_SUCCESS_TABLE.find(r => r.key === "difficult").max).toBe(7);
  });
  it("deck limits: subscribers 2 × rating, affiliated ≤ rating", () => {
    expect(deckLimits(4)).toEqual({ subscribers: 8, affiliated: 4 });
  });
  it("network-capable = adapted and Pilot > 0", () => {
    expect(networkCapable({ adapted: true, pilot: 2 })).toBe(true);
    expect(networkCapable({ adapted: true, pilot: 0 })).toBe(false);
    expect(networkCapable({ adapted: false, pilot: 3 })).toBe(false);
  });
  it("modes: primary / secondary / captain, across networks", () => {
    expect(droneMode({ droneKey: "a", primaryKey: "a" })).toBe("primary");
    expect(droneMode({ droneKey: "b", primaryKey: "a" })).toBe("secondary");
    expect(droneMode({ droneKey: "b", primaryKey: null })).toBe("captain");
  });
  it("Comprehension Test: Pilot + spec (≤ Pilot) + IVIS; +2 commanding a secondary while jumped", () => {
    expect(comprehensionTest({ pilot: 3, specDice: 5, ivis: 2, tableTn: 4 })).toEqual({ dice: 3 + 3 + 2, tn: 4 });
    expect(comprehensionTest({ pilot: 2, tableTn: 5, jumpedCommandingSecondary: true, degradation: 1 }).tn).toBe(8);
    expect(groupPilot([4, 2, 3])).toBe(2);
  });
  it("robots: Reaction 2 × Pilot; Initiative dice Learning Pool + 1, max 4", () => {
    expect(robotReaction(3)).toBe(6);
    expect([0, 2, 3, 5].map(robotInitiativeDice)).toEqual([1, 3, 4, 4]);
  });
  it("pool balance under the current key only", () => {
    expect(poolBalance(3, { a: { key: "k1", n: 2 }, b: { key: "k0", n: 3 } }, "k1")).toBe(1);
  });
  it("IVIS successes split between the test and the pool", () => {
    expect(ivisSplit(4, 1)).toEqual({ test: 1, pool: 3 });
    expect(ivisSplit(2, 5)).toEqual({ test: 2, pool: 0 });
  });
  it("dump shock: (rating + 4)S Stun; disorientation ⌈⌈30 ÷ s⌉ ÷ 3⌉ Turns, 10 with no success", () => {
    expect(dumpDamage(6)).toEqual({ power: 10, level: "S", type: "stun" });
    expect([0, 1, 2, 3, 4, 10].map(dumpDuration)).toEqual([10, 10, 5, 4, 3, 1]);
  });
});

import { rcRuleOf } from "../module/rules/drone-rules.mjs";
describe("remote-control equipment identity", () => {
  it("rule key first, then the compendium source, never the name", () => {
    expect(rcRuleOf({ flags: { sr2e: { rule: "rc-deck" } } })).toBe("rc-deck");
    expect(rcRuleOf({ _stats: { compendiumSource: "Compendium.sr2e-rigger-2.r2-sensors.Item.8b1caacf6d618abf" } })).toBe("rc-deck");
    expect(rcRuleOf({ name: "Remote Control Deck" })).toBe("");
  });
});

// The security rigger (Rigger 2 p.77–80, read from 120-dpi renders; docs/archive/plans/PLAN-vehicles-phase2.md 5d).
import { VIGILANCE, vigilanceCount, ccssComponentRefusal, ccssMode, ccssPerceptionTn } from "../module/rules/drone-rules.mjs";
describe("CCSS (Rigger 2 p.77–80)", () => {
  it("Vigilance Code Criteria Table (p.79): Blue 1, Green 2, Amber 3, Red 4 successes; unknown → Green", () => {
    expect(["blue", "green", "amber", "red"].map(vigilanceCount)).toEqual([1, 2, 3, 4]);
    expect(vigilanceCount("mauve")).toBe(2);
    expect(Object.keys(VIGILANCE)).toEqual(["blue", "green", "amber", "red"]);
  });
  it("jump limits (p.78): a room under 100 m², a corridor under 25 m; a device group always", () => {
    expect(ccssComponentRefusal({ kind: "room", size: 99 })).toBeNull();
    expect(ccssComponentRefusal({ kind: "room", size: 100 })).toMatch(/100 square meters/);
    expect(ccssComponentRefusal({ kind: "room", size: 0 })).toMatch(/100/);
    expect(ccssComponentRefusal({ kind: "corridor", size: 24.5 })).toBeNull();
    expect(ccssComponentRefusal({ kind: "corridor", size: 25 })).toMatch(/25 meters/);
    expect(ccssComponentRefusal({ kind: "device", size: 0 })).toBeNull();
  });
  it("the rigger's mode: a drone, else a component, else assuming the body", () => {
    expect([ccssMode({ primary: "x" }), ccssMode({ ccssComponent: "c" }), ccssMode({}), ccssMode(null)]).toEqual(["drone", "component", "body", "body"]);
  });
  it("Rigger Perception Tests Table (p.78): door 5, tamper no alarm 3, tamper 3 × successes, destroyed 4, deactivated 6; alert −2; alarm no test", () => {
    expect(["door", "tamper-no-alarm", "destroyed", "deactivated"].map(e => ccssPerceptionTn(e))).toEqual([5, 3, 4, 6]);
    expect(ccssPerceptionTn("tamper-success", { tamperSuccesses: 3 })).toBe(9);
    expect(ccssPerceptionTn("door", { onAlert: true })).toBe(3);
    expect(ccssPerceptionTn("tamper-no-alarm", { onAlert: true })).toBe(2, "floor 2");
    expect(ccssPerceptionTn("alarm")).toBeNull();
    expect(ccssPerceptionTn("nonsense")).toBeNull();
  });
});

import { ccssEncrypted, ccssNextStep, ccssStepOutcome } from "../module/rules/drone-rules.mjs";
describe("Accessing a security system (R2 p.79–80)", () => {
  it("Amber and Red systems are always encrypted (p.79 Vigilance table)", () => {
    expect([ccssEncrypted({ vigilance: "green" }), ccssEncrypted({ vigilance: "green", encrypted: true }), ccssEncrypted({ vigilance: "amber" }), ccssEncrypted({ vigilance: "red" })])
      .toEqual([false, true, true, true]);
  });
  it("the step order: tap (not at an open slave port) → decrypt (if encrypted) → protocols → rigger combat", () => {
    const green = { vigilance: "green" }, red = { vigilance: "red" };
    expect(ccssNextStep(green, {})).toBe("tap");
    expect(ccssNextStep(green, { slavePort: true })).toBe("protocols");
    expect(ccssNextStep(red, { tap: true })).toBe("decrypt");
    expect(ccssNextStep(red, { tap: true, decrypt: true })).toBe("protocols");
    expect(ccssNextStep(red, { tap: true, decrypt: true, protocols: true })).toBe("combat");
  });
  it("a step passes at the Vigilance count; a failed decrypt or protocol test alerts the system, a failed tap does not", () => {
    expect(ccssStepOutcome("tap", 2, "green")).toEqual({ passed: true, alert: false });
    expect(ccssStepOutcome("tap", 1, "green")).toEqual({ passed: false, alert: false });
    expect(ccssStepOutcome("decrypt", 2, "amber")).toEqual({ passed: false, alert: true });
    expect(ccssStepOutcome("protocols", 4, "red")).toEqual({ passed: true, alert: false });
  });
});

import { rcombatControlCap, rcombatDamage, rcombatOutcome } from "../module/rules/drone-rules.mjs";
describe("Rigger combat (R2 p.80)", () => {
  it("Control Pool: none for an intruding rigger or a security rigger assuming the body; up to the attribute otherwise; a decker ⌈emulation ÷ 2⌉", () => {
    expect(rcombatControlCap({ role: "intruder", attr: 6, pool: 6 })).toBe(0);
    expect(rcombatControlCap({ role: "defender", karmaOnly: true, attr: 6, pool: 6 })).toBe(0);
    expect(rcombatControlCap({ role: "defender", attr: 4, pool: 6 })).toBe(4);
    expect(rcombatControlCap({ role: "intruder", decker: true, emulation: 5, attr: 6 })).toBe(3);
    expect(rcombatControlCap({ role: "intruder", decker: true, emulation: 8, attr: 2 })).toBe(2, "capped by the attribute");
  });
  it("damage: (Willpower)L Stun, +1 level per 2 net successes, Deadly the most", () => {
    expect([1, 2, 3, 4, 6, 9].map(n => rcombatDamage(5, n).level)).toEqual(["L", "M", "M", "S", "D", "D"]);
    expect(rcombatDamage(5, 1)).toEqual({ power: 5, level: "L", type: "stun" });
  });
  it("the opposed Willpower Tests: more successes wins by the difference; a tie, nothing", () => {
    expect([rcombatOutcome(4, 2), rcombatOutcome(1, 3), rcombatOutcome(2, 2)]).toEqual([{ winner: "attacker", net: 2 }, { winner: "defender", net: 2 }, { winner: null, net: 0 }]);
  });
});

import { rcombatSchedule } from "../module/rules/drone-rules.mjs";
it("rigger combat order (R2 p.80): every ten phases, highest first, ties to the defender", () => {
  expect(rcombatSchedule({ intruder: 23, defender: 12 })).toEqual(["intruder", "intruder", "defender", "intruder", "defender"]);
  expect(rcombatSchedule({ intruder: 8, defender: 8 })).toEqual(["defender", "intruder"]);
  expect(rcombatSchedule({ intruder: 0, defender: 5 })).toEqual(["defender"]);
});

import { isDroneSystem, autosoftRatings, droneGunneryDice, dronePerceptionDice } from "../module/rules/drone-rules.mjs";
import { modProblems, modDesignDP } from "../module/rules/vehicle-design.mjs";
import { customizationQuote } from "../module/rules/vehicle-custom.mjs";
import { readFileSync, readdirSync, existsSync } from "node:fs";
describe("Autosofts (Rigger 2 p.99–100; docs/archive/plans/PLAN-autosofts.md)", () => {
  const mod = (key, rating, extra = {}) => ({ id: extra.id ?? `${key}${rating}`, type: "vehicle_mod", system: { modKey: key, rating, custom: { state: extra.state ?? "" } } });
  it("a drone is its type, or a designed chassis with the drone trait (rotor/vector drones)", () => {
    expect(isDroneSystem({ vehicleType: "drone" })).toBe(true);
    const tables = { chassis: { rotoDrone: { drone: true }, heli: {} } };
    expect(isDroneSystem({ vehicleType: "rotor", design: { chassisKey: "rotoDrone" } }, tables)).toBe(true);
    expect(isDroneSystem({ vehicleType: "rotor", design: { chassisKey: "heli" } }, tables)).toBe(false);
    expect(isDroneSystem({ vehicleType: "ground" })).toBe(false);
  });
  it("the highest working autosoft per task; unfinished, removed and wrecked ones count for nothing; damage reduces", () => {
    const items = [mod("autosoft-taps", 2), mod("autosoft-taps", 1, { id: "low" }), mod("autosoft-clearsight", 3),
      mod("autosoft-taps", 5, { id: "parts", state: "parts" }), mod("autosoft-taps", 5, { id: "gone" }), mod("autosoft-clearsight", 5, { id: "wreck" })];
    expect(autosoftRatings(items, { removed: { gone: "removed" }, subsys: { wreck: "S" } })).toEqual({ gunnery: 2, perception: 3 });
    expect(autosoftRatings([mod("autosoft-taps", 3, { id: "a" })], { subsys: { a: "L" } }).gunnery).toBe(2);   // Light −1
    expect(autosoftRatings([mod("autosoft-taps", 5, { id: "a" })], { subsys: { a: "M" } }).gunnery).toBe(2);   // Moderate halved
    expect(autosoftRatings([{ type: "gear", system: { modKey: "autosoft-taps", rating: 4 } }])).toEqual({ gunnery: 0, perception: 0 });
  });
  it("a drone's own Gunnery: Pilot + TAPS + a robot's Threat, once", () => {
    expect(droneGunneryDice({ pilot: 3, effective: { pilot: 4, autosofts: { gunnery: 2 } } })).toMatchObject({ dice: 6, taps: 2 });
    expect(droneGunneryDice({ effective: { pilot: 3, autosofts: { gunnery: 1 } }, isRobot: true, threatRating: 2 }).dice).toBe(6);
    expect(droneGunneryDice({ pilot: 2 }).dice).toBe(2);
  });
  it("ClearSight: Pilot + Rating for the drone, capped at the rigger's Intelligence, never on a combat-related test", () => {
    const sys = { effective: { pilot: 3, autosofts: { perception: 5 } } };
    expect(dronePerceptionDice({ sys }).dice).toBe(8);
    expect(dronePerceptionDice({ sys, combat: true }).dice).toBe(3);
    expect(dronePerceptionDice({ sys, rigger: { intelligence: 4 }, extra: 1 })).toMatchObject({ dice: 9, clearSight: 4 });
    expect(dronePerceptionDice({ sys, rigger: { intelligence: 4 }, combat: true }).dice).toBe(4);
  });
  // The shipped Rigger 2 items (skipped when the sibling repo is absent).
  const dir = "../sr2e-rigger-2/packs-src/r2-vehicle-mods";
  const load = (re) => JSON.parse(readFileSync(`${dir}/${readdirSync(dir).find(f => re.test(f))}`, "utf8"));
  it.skipIf(!existsSync(dir))("design: drones only, Rating × 2,500 points in the priced band, nothing above it", () => {
    const taps = load(/^TAPS_Sharpshooter_Autosoft_/).system, cs = load(/^IPA_ClearSight_Autosoft_/).system;
    expect(modProblems({ ...taps, rating: 1 }, {}, { drone: false })).toContain("drones only");
    expect(modProblems({ ...taps, rating: 2 }, {}, { drone: true })).toEqual([]);
    expect(modDesignDP({ ...taps, rating: 2 })).toBe(5000);
    expect(modDesignDP({ ...cs, rating: 3 })).toBe(7500);
    expect(modProblems({ ...taps, rating: 3 }, {}, { drone: true }).join()).toMatch(/over the maximum 2/);
    expect(modProblems({ ...cs, rating: 4 }, {}, { drone: true }).join()).toMatch(/over the maximum 3/);
  });
  it.skipIf(!existsSync(dir))("customization: Rating × 250,000¥, CF 1, TN 6; no price above the band", () => {
    const taps = load(/^TAPS_Sharpshooter_Autosoft_/).system;
    const q2 = customizationQuote(taps, 2, { traits: new Set(["drone"]) });
    expect(q2.problems ?? []).toEqual([]);
    expect(q2).toMatchObject({ price: 500000 });
    const q3 = customizationQuote(taps, 3, { traits: new Set(["drone"]) });
    expect((q3.problems ?? []).join()).toMatch(/ratings 1–2/);
  });
});
