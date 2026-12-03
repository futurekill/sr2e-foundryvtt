import { describe, it, expect } from "vitest";
import { sectionLayout, SETTING_SECTIONS } from "../module/settings-sections.mjs";

describe("settings sections", () => {
  it("lists every key once", () => {
    const all = SETTING_SECTIONS.flatMap(([, ks]) => ks);
    expect(new Set(all).size).toBe(all.length);
  });
  it("keeps section order, drops empty sections, puts unknown keys under Other", () => {
    expect(sectionLayout(["newThing", "ruleOfSix", "theme"])).toEqual([
      ["Display", ["theme"]], ["Dice and combat", ["ruleOfSix"]], ["Other", ["newThing"]],
    ]);
  });
});
