// The Karma Pool's one writer (docs/archive/plans/PLAN-karma-writer.md): the update builders, the Team Karma Pool model (core p.191),
// and greps that keep every bucket write and every test close in karma.mjs.
import { describe, it, expect } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { karmaDebitUpdate, karmaRefundUpdate, teamPoolOf, teamAvailable, teamPoolMigrate, teamDraw, teamBurn } from "../module/rules/sr2e-rules.mjs";

describe("Karma Pool debits (p.191)", () => {
  it("borrowed Team Karma goes first; a temporary spend fills `spent`", () => {
    const r = karmaDebitUpdate({ drawn: 1, spent: 2, burned: 0 }, 3);
    expect(r.update).toEqual({ "system.karma.drawn": 0, "system.karma.spent": 4 });
    expect(r.paid).toEqual({ fromDrawn: 1, fromSpent: 2, fromBurned: 0 });
  });
  it("buying a success is permanent: `burned`, never `spent`", () => {
    const r = karmaDebitUpdate({ drawn: 0, spent: 1, burned: 2 }, 1, { permanent: true });
    expect(r.update).toEqual({ "system.karma.burned": 3 });
    expect(r.paid).toEqual({ fromDrawn: 0, fromSpent: 0, fromBurned: 1 });
  });
  it("a refund gives back exactly what was paid", () => {
    const k = { drawn: 0, spent: 4, burned: 3 };
    expect(karmaRefundUpdate(k, { fromDrawn: 1, fromSpent: 2 })).toEqual({ "system.karma.drawn": 1, "system.karma.spent": 2 });
    expect(karmaRefundUpdate(k, { fromBurned: 1 })).toEqual({ "system.karma.burned": 2 });
  });
});

describe("Team Karma Pool (p.191: refreshes every encounter; bought successes are lost)", () => {
  it("a draw takes only what is available this encounter", () => {
    const p = teamPoolOf({ full: 5, used: 3 });
    expect(teamAvailable(p)).toBe(2);
    const { pool, grant } = teamDraw(p, 4);
    expect(grant).toBe(2);
    expect(pool).toMatchObject({ full: 5, used: 5 });
  });
  it("a drawn point that buys a success leaves the pool for good, once per tx", () => {
    const p = teamPoolOf({ full: 5, used: 2 });
    const once = teamBurn(p, "tx1", 1);
    expect(once).toMatchObject({ full: 4, used: 1, burnt: { tx1: 1 } });
    expect(teamBurn(once, "tx1", 1)).toEqual(once);   // a retried burn is a no-op
    expect(teamAvailable(once)).toBe(teamAvailable(p)); // nothing new to draw this encounter
  });
  it("migration keeps the points characters hold now (they return at the refresh)", () => {
    expect(teamPoolMigrate(3, 2)).toMatchObject({ full: 5, used: 2 });
    expect(teamPoolOf(null)).toEqual({ full: 0, used: 0, burnt: {} });
  });
});

describe("one Karma writer", () => {
  const files = readdirSync("module", { recursive: true }).filter(f => f.endsWith(".mjs") && !f.includes("quench"));
  it("no module writes the Karma buckets except karma.mjs, the rules builders and the migrations", () => {
    const ok = ["karma.mjs", "rules/sr2e-rules.mjs", "migrations.mjs"];
    const offenders = files.filter(f => /["']system\.karma\.(spent|drawn|burned)["']/.test(readFileSync(`module/${f}`, "utf8"))
      && !ok.includes(f.replaceAll("\\", "/")));
    expect(offenders).toEqual([]);
  });
  it("no module writes a whole test state back (only leaf keys, in karma.mjs / the spend)", () => {
    const offenders = files.filter(f => /["']flags\.sr2e\.test["']\s*:/.test(readFileSync(`module/${f}`, "utf8")));
    expect(offenders).toEqual([]);
  });
  it("no module writes the Team Karma setting except karma.mjs", () => {
    const offenders = files.filter(f => /settings\.set\(\s*["']sr2e["']\s*,\s*["']teamKarma/.test(readFileSync(`module/${f}`, "utf8"))
      && !f.endsWith("karma.mjs"));
    expect(offenders).toEqual([]);
  });
});
