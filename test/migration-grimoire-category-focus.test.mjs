// 0.182.0: the Grimoire module's Spell Category Focus shipped without its subtype or price, so copies of it acted as
// SPECIFIC foci at 0¥ (docs/archive/plans/PLAN-spell-category-foci.md 9). The repair matches the exact compendium source, never the
// name, and detects its own work by value. Documents carry every schema default, as `toObject()` gives them
// (CLAUDE.md: never guard on `=== undefined`).
import { describe, it, expect } from "vitest";
import { MIGRATIONS, GRIMOIRE_CATEGORY_FOCUS } from "../module/migrations.mjs";

const migrate = MIGRATIONS.find(m => m.version === "0.182.0").migrateItem;
const focus = (system = {}, source = GRIMOIRE_CATEGORY_FOCUS, name = "Spell Category Focus") => ({
  type: "focus", name, _stats: { compendiumSource: source },
  system: { focusType: "spell", force: 2, bondingCost: 3, bonded: true, active: false, spellSubtype: "specific",
    spellCategory: "", boundSpellId: "abc", spent: 0, expendable: false, costPerForce: 0, cost: 0, ...system }
});

describe("0.182.0 — repair copies of the Grimoire Spell Category Focus", () => {
  it("makes a copy a category focus at the book's price and bonding cost", () => {
    expect(migrate(focus())).toEqual({ "system.spellSubtype": "category", "system.boundSpellId": "",
      "system.costPerForce": 75000, "system.bondingCost": 6 });
  });

  it("changes nothing on a second run", () => {
    const once = focus();
    for (const [k, v] of Object.entries(migrate(once))) once.system[k.slice(7)] = v;
    expect(migrate(once)).toBeNull();
  });

  it("keeps a price the GM set", () => {
    expect(migrate(focus({ costPerForce: 60000 }))["system.costPerForce"]).toBeUndefined();
  });

  it("never touches another item, whatever its name", () => {
    expect(migrate(focus({}, null))).toBeNull();
    expect(migrate(focus({}, "Compendium.sr2e.foci.Item.11519515c88e8801"))).toBeNull();
    expect(migrate({ ...focus(), type: "spell" })).toBeNull();
    expect(migrate(focus({ expendable: true }))).toBeNull();
  });
});
