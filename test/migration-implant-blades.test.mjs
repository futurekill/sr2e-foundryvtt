import { describe, it, expect } from "vitest";
import { implantBladeRepair, MIGRATIONS } from "../module/migrations.mjs";

const ware = (name, system) => ({ type: "cyberware", name, system: { isWeapon: true, ...system } });
describe("0.183.1: spurs (Str)M and implant blades on Unarmed Combat (core p.101, p.70)", () => {
  it("fixes the shipped spur damage and skill", () => {
    expect(implantBladeRepair(ware("Retractable Spur", { damageCode: "(Str+2)L", skill: "armed combat" })))
      .toEqual({ "system.damageCode": "(Str)M", "system.skill": "unarmed_combat" });
    expect(implantBladeRepair(ware("Spur", { damageCode: "(Str+2)M", skill: "unarmed_combat" }))).toEqual({ "system.damageCode": "(Str)M" });
    expect(implantBladeRepair(ware("Oral Spur", { damageCode: "(Str+2)M", skill: "unarmed_combat" }))).toEqual({ "system.damageCode": "(Str)M" });
    expect(implantBladeRepair(ware("Hand Razors", { damageCode: "(Str)L", skill: "armed combat" }))).toEqual({ "system.skill": "unarmed_combat" });
  });
  it("rewrites the shipped note, never another", () => {
    const n = "SR2E p.246 (table p.261). Retractable forearm blade — (Str+2)L damage. Essence .3, 11,500¥.";
    expect(implantBladeRepair(ware("Retractable Spur", { damageCode: "(Str)M", skill: "unarmed_combat", notes: n }))["system.notes"]).toMatch(/\(Str\)M damage/);
    expect(implantBladeRepair(ware("Retractable Spur", { damageCode: "(Str)M", skill: "unarmed_combat", notes: "my note" }))).toBe(null);
  });
  it("keeps a GM's edit, other items, and is idempotent", () => {
    expect(implantBladeRepair(ware("Retractable Spur", { damageCode: "(Str+1)M", skill: "armed combat" }))).toEqual({ "system.skill": "unarmed_combat" });
    expect(implantBladeRepair(ware("Retractable Spur", { damageCode: "(Str)M", skill: "unarmed_combat" }))).toBe(null);
    expect(implantBladeRepair(ware("Hand Blade", { damageCode: "(Str+3)L", skill: "armed combat" }))).toBe(null);
    expect(implantBladeRepair({ type: "weapon", name: "Spur", system: { damageCode: "(Str+2)M", skill: "armed combat" } })).toBe(null);
    expect(implantBladeRepair({ type: "cyberware", name: "Spur", system: { isWeapon: false, damageCode: "(Str+2)M", skill: "armed combat" } })).toBe(null);
    expect(MIGRATIONS.find(m => m.version === "0.183.1").migrateItem(ware("Spur", { damageCode: "(Str+2)M" }))).toEqual({ "system.damageCode": "(Str)M" });
  });
});
