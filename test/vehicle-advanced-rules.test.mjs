// Rigger 2 advanced options, Part 6b (R2 p.87–90 rendered 2026-11-27; docs/archive/plans/PLAN-vehicles-phase2.md 6b).
import { describe, it, expect } from "vitest";
import { footprintFlux, footprintRating, footprintReduceTn, footprintOp, barrageBoxes, barrageRange, barrageSignature, preprogramCost, preprogramTnRefusal } from "../module/rules/vehicle-advanced-rules.mjs";

describe("Footprint (R2 p.87–88)", () => {
  it("Josie: an RC deck (Flux 8) and a radio (Flux 6): (8 + 6) ÷ 10 = 1.4 → Footprint 1", () => {
    expect(footprintRating(footprintFlux(14))).toBe(1);
  });
  it("Josie's reduction as printed: total Flux 10 → 7 (3 successes, still 1) → 4 (3 more: 0)", () => {
    const ops = [footprintOp({ successes: 3 })];
    expect(footprintRating(footprintFlux(10, ops))).toBe(1);
    ops.push(footprintOp({ successes: 3 }));
    expect([footprintFlux(10, ops), footprintRating(footprintFlux(10, ops))]).toEqual([4, 0]);
  });
  it("the TN: Footprint + 4, +2 per attempt after the first", () => {
    expect([footprintReduceTn(1, 0), footprintReduceTn(1, 1), footprintReduceTn(0, 2)]).toEqual([5, 7, 8]);
  });
  it("all 1s doubles the total Flux; ops apply in order on the LIVE sum; never below 0", () => {
    expect(footprintOp({ allOnes: true })).toEqual({ kind: "double" });
    expect(footprintOp({ successes: 0 })).toBeNull();
    expect(footprintFlux(14, [{ kind: "cut", n: 3 }, { kind: "double" }])).toBe(22);
    expect(footprintFlux(20, [{ kind: "cut", n: 3 }])).toBe(17, "a radio switched on: the earned cut persists on the new sum");
    expect(footprintFlux(2, [{ kind: "cut", n: 5 }])).toBe(0);
  });
});

describe("Barrage jamming (R2 p.90)", () => {
  it("1 box per 3 Flux; range = standard ÷ 20 (R6-2: Flux 10 → 30 km → 1,500 m = 500 + 10 × 100)", () => {
    expect([barrageBoxes(2), barrageBoxes(3), barrageBoxes(8), barrageBoxes(9)]).toEqual([0, 1, 2, 3]);
    expect(barrageRange(30000)).toBe(1500);
    expect(barrageRange(null)).toBeNull();
  });
  it("Signature −1 per 2 Flux, floor 2; the floored part offsets Signature-raising modifiers", () => {
    expect(barrageSignature(6, 5)).toEqual({ signature: 4, excess: 0 });
    expect(barrageSignature(4, 9)).toEqual({ signature: 2, excess: 2 });
    expect(barrageSignature(1, 4)).toEqual({ signature: 1, excess: 2 });
  });
});

describe("Pre-programmed drone commands (R2 p.89)", () => {
  it("(TN² × 100) ÷ successes Mp; TN ÷ successes hours; 0 successes = failure", () => {
    expect(preprogramCost(4, 2)).toEqual({ mp: 800, hours: 2 });
    expect(preprogramCost(6, 4)).toEqual({ mp: 900, hours: 1.5 });
    expect(preprogramCost(6, 0)).toBeNull();
  });
  it("complexity no higher than the deck's rating", () => {
    expect(preprogramTnRefusal(4, 4)).toBeNull();
    expect(preprogramTnRefusal(5, 4)).toMatch(/rating/);
    expect(preprogramTnRefusal(1, 4)).toMatch(/at least 2/);
  });
});
