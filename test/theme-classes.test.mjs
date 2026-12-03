import { describe, it, expect } from "vitest";
import { themeClasses, THEME_CLASSES } from "../module/theme-classes.mjs";

describe("themeClasses (docs/archive/plans/PLAN-theme-skins.md 2)", () => {
  it("colours only is today's classes exactly", () => {
    expect(themeClasses("default", "colours")).toEqual([]);
    expect(themeClasses("chrome", "colours")).toEqual(["sr2e-theme-chrome"]);
    expect(themeClasses("terminal", "colours")).toEqual(["sr2e-theme-terminal", "sr2e-terminal-theme"]);
  });
  it("full skin adds sr2e-skin, default included; terminal ignores the style", () => {
    expect(themeClasses("default", "skin")).toEqual(["sr2e-skin"]);
    expect(themeClasses("rigger", "skin")).toEqual(["sr2e-theme-rigger", "sr2e-skin"]);
    expect(themeClasses("terminal", "skin")).toEqual(["sr2e-theme-terminal", "sr2e-terminal-theme"]);
  });
  it("every class it can add is one applyTheme clears", () => {
    for (const t of ["default", "terminal", "chrome", "matrix", "arcane", "rigger"])
      for (const s of ["colours", "skin"]) for (const c of themeClasses(t, s)) expect(THEME_CLASSES).toContain(c);
  });
});
