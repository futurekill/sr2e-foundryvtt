import { describe, it, expect } from "vitest";
import { encephalonIntelligence, taskPoolParts, taskPoolDice, mathSpuSkillDice, vr2PoolIntelligence, carrySpent } from "../module/rules/sr2e-rules.mjs";

describe("Encephalon (Shadowtech p.49)", () => {
  it("Intelligence +1/+1/+2/+2 by level, 0 without", () => {
    expect([0, 1, 2, 3, 4, 5].map(encephalonIntelligence)).toEqual([0, 1, 1, 2, 2, 2]);
  });
  it("Task dice —/1/2/3; the booster's die is a separate part", () => {
    expect([1, 2, 3, 4].map(e => taskPoolParts({ encephalon: e }).encephalon)).toEqual([0, 1, 2, 3]);
    expect(taskPoolParts({ encephalon: 4, cerebralBooster: 2 })).toEqual({ encephalon: 3, booster: 1 });
    expect(taskPoolDice({ encephalon: 4, cerebralBooster: 2 })).toBe(4);
  });
});

describe("Math SPU skill dice (Shadowtech p.52)", () => {
  it("full rating on Mathematics, half (down) on Technical, B/R and Sciences, none elsewhere", () => {
    expect(mathSpuSkillDice(5, { name: "Mathematics" })).toBe(5);
    expect(mathSpuSkillDice(5, { name: "Computer" })).toBe(2);
    expect(mathSpuSkillDice(5, { name: "Electronics (B/R)", category: "build_repair" })).toBe(2);
    expect(mathSpuSkillDice(5, { name: "physical_sciences", category: "knowledge" })).toBe(2);
    expect(mathSpuSkillDice(5, { name: "Firearms", category: "active" })).toBe(0);
    expect(mathSpuSkillDice(0, { name: "Mathematics" })).toBe(0);
  });
});

describe("VR2.0 Hacking Pool Intelligence (p.18–19)", () => {
  // Value 9 holds two ware bonuses (+1, +2) and a spell (+1).
  it("without Multiple Improvements every bonus adds, plus half the SPU", () => {
    expect(vr2PoolIntelligence({ value: 9, improvements: [1, 2, 1], spuHalf: 2 })).toBe(11);
  });
  it("with the rule only the largest improvement (or the SPU half) counts", () => {
    expect(vr2PoolIntelligence({ value: 9, improvements: [1, 2, 1], spuHalf: 0, multiple: true })).toBe(7);
    expect(vr2PoolIntelligence({ value: 9, improvements: [1, 2, 1], spuHalf: 3, multiple: true })).toBe(8);
    expect(vr2PoolIntelligence({ value: 5, improvements: [-1], spuHalf: 0, multiple: true })).toBe(5);   // a loss is no improvement
    expect(vr2PoolIntelligence({ value: 1, improvements: [3], multiple: true })).toBe(1);               // floor 1, last
  });
});

describe("carrySpent (VR2.0 p.19 move)", () => {
  it("spent dice above the shrunk pool stay spent in the other pool, at most the moved dice", () => {
    const task = { max: 0, value: 0 }, hack = { max: 8, value: 8 };
    expect(carrySpent(task, hack, 2, 3)).toBe(2);
    expect(hack.value).toBe(6);
    const t2 = { max: 1, value: 1 }, h2 = { max: 5, value: 5 };
    expect(carrySpent(t2, h2, 9, 3)).toBe(3);
    expect(h2.value).toBe(2);
    expect(carrySpent({ max: 3, value: 3 }, { max: 5, value: 5 }, 2, 3)).toBe(0);
  });
});
