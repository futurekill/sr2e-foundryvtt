// Foundry relays `system.<id>` socket messages only when the manifest sets "socket": true. Without it every
// player → GM request (gmCall, the chase writer, Team Karma) is silently dropped — it shipped that way until 0.176.1.
import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const files = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? files(join(dir, e.name)) : e.name.endsWith(".mjs") ? [join(dir, e.name)] : []);

describe("system socket", () => {
  it("system.json enables the socket the code listens and emits on", () => {
    const users = files("module").filter(f => /socket\.(on|emit)\("system\.sr2e"/.test(readFileSync(f, "utf8")));
    expect(users.length).toBeGreaterThan(0);
    expect(JSON.parse(readFileSync("system.json", "utf8")).socket).toBe(true);
  });
});
