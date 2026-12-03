import { describe, it, expect } from "vitest";
import { existsSync } from "node:fs";
import { SR2E } from "../module/config.mjs";

describe("Spirit portrait variants", () => {
  it("every counted variant ships its file (the count IS the contract)", () => {
    const missing = [];
    for (const [key, n] of Object.entries(SR2E.spiritPortraitVariants)) {
      for (let i = 1; i <= n; i++) {
        const f = `assets/spirit_portraits/${key}-${i}.webp`;
        if (!existsSync(f)) missing.push(f);
      }
    }
    expect(missing).toEqual([]);
  });

  it("every printed nature-spirit domain has art (core p.234–235)", () => {
    for (const d of ["mist", "storm"]) expect(SR2E.spiritPortraitVariants[d]).toBeGreaterThan(0);
  });
});
