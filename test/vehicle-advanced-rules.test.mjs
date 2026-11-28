// Rigger 2 advanced options, Part 6b (R2 p.87–90 rendered 2026-11-27; docs/PLAN-vehicles-phase2.md 6b).
import { describe, it, expect } from "vitest";
import { footprintFlux, footprintRating, footprintReduceTn, footprintOp } from "../module/rules/vehicle-advanced-rules.mjs";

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
