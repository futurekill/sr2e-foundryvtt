import { describe, it, expect } from "vitest";
import { signalBand, channelBoxes, appliedBoxes, interceptTn, interceptedChannels, decryptTn, decryptOk, mijiTns, mijiNet,
  regenTn, regenBoxes, regenerate, reconnectTn, reconnectAllowed, reconnectOk, affects, degradationMod, route, carriersInUse, carrierLostOf, backupRefusal, droneMonitors, droneCarrierLost, partialFills } from "../module/rules/ew-rules.mjs";

const mon = (...entries) => ({ entries: Object.fromEntries(entries.map((e, i) => [`e${i}`, { at: i, ...e }])) });

describe("Signal Monitor (R2 p.70)", () => {
  it("bands: Light from 1 (+1), Moderate from 3 (+2), Serious from 6 (+3), 10 disengaged", () => {
    expect([0, 1, 2, 3, 5, 6, 9, 10].map(b => signalBand(b).tn)).toEqual([0, 1, 1, 2, 2, 3, 3, 3]);
    expect(signalBand(10).full).toBe(true);
    expect(signalBand(9).full).toBe(false);
  });
  it("an entry applies at most the remaining capacity, so a channel never passes 10", () => {
    const m = mon({ boxes: 8 });
    expect(appliedBoxes(m, 5)).toBe(2);
    expect(appliedBoxes(mon({ boxes: 10 }), 3)).toBe(0);
    expect(channelBoxes(mon({ boxes: 3 }, { boxes: 4 }))).toBe(7);
  });
});

describe("Interception and encryption (p.68–69)", () => {
  it("TN = deck rating + 3, +2 per alert", () => {
    expect(interceptTn({ deckRating: 4 })).toBe(7);
    expect(interceptTn({ deckRating: 4, alert: 2 })).toBe(11);
  });
  it("successes take channels, the named ones first; none named → the GM chooses", () => {
    expect(interceptedChannels(2, ["system", "command"])).toEqual({ channels: ["system", "command"], gmChooses: 0 });
    expect(interceptedChannels(3, ["simsense"])).toEqual({ channels: ["simsense"], gmChooses: 2 });
    expect(interceptedChannels(2, [])).toEqual({ channels: [], gmChooses: 2 });
    expect(interceptedChannels(9, [])).toEqual({ channels: [], gmChooses: 3 });
  });
  it("decryption: TN encryption + 4; success needs MORE than half the deck rating, rounded up (R5-2)", () => {
    expect(decryptTn(3)).toBe(7);
    expect(decryptOk(3, 5)).toBe(false);   // ⌈5 ÷ 2⌉ = 3: needs 4
    expect(decryptOk(4, 5)).toBe(true);
    expect(decryptOk(3, 4)).toBe(true);    // ⌈4 ÷ 2⌉ = 2
  });
});

describe("MIJI (p.69–72)", () => {
  it("intruder vs deck rating + alert; defender vs protocol emulation, or ECM for jamming", () => {
    expect(mijiTns({ op: "meaconing", targetDeckRating: 4, alert: 1, protocolEmulation: 5, ecm: 3 })).toEqual({ intruder: 6, defender: 5 });
    expect(mijiTns({ op: "jamming", targetDeckRating: 4, protocolEmulation: 5, ecm: 3 })).toEqual({ intruder: 4, defender: 3 });
    // Rigger 2 p.90 options: +3 per extra channel, +2 hot mike.
    expect(mijiTns({ op: "meaconing", targetDeckRating: 4, protocolEmulation: 5, channels: 2 })).toEqual({ intruder: 7, defender: 5 });
    expect(mijiTns({ op: "jamming", targetDeckRating: 4, ecm: 6, channels: 3, hotMike: true })).toEqual({ intruder: 12, defender: 6 });
  });
  it("net successes; a tie or a defender win is 0", () => {
    expect(mijiNet(4, 1)).toBe(3);
    expect(mijiNet(2, 2)).toBe(0);
    expect(mijiNet(1, 3)).toBe(0);
  });
});

describe("Regeneration and reconnection (p.72)", () => {
  it("regeneration TN = the higher of deck and ECM rating + 3; 2 successes clear a box", () => {
    expect(regenTn({ deckRating: 4, ecm: 6 })).toBe(9);
    expect([0, 1, 2, 3, 5].map(regenBoxes)).toEqual([0, 0, 1, 1, 2]);
  });
  it("clears ONE intruder's boxes on the channel, oldest entry first (R5-5)", () => {
    const m = mon({ attackerKey: "A", boxes: 2 }, { attackerKey: "B", boxes: 3 }, { attackerKey: "A", boxes: 4 });
    expect(regenerate(m, "A", 3)).toEqual({ e0: 0, e2: 3 });
    expect(regenerate(m, "B", 9)).toEqual({ e1: 0 });
  });
  it("reconnection needs a clear box; TN 4 + band + damage; successes must exceed the filled boxes", () => {
    expect(reconnectAllowed(10)).toBe(false);
    expect(reconnectAllowed(9)).toBe(true);
    expect(reconnectTn({ boxes: 6, damageMod: 1 })).toBe(8);
    expect(reconnectOk(6, 6)).toBe(false);
    expect(reconnectOk(7, 6)).toBe(true);
  });
});

describe("Applying degradation (plan 5b.3)", () => {
  it("meaconing reaches drone and IVIS tests, not Comprehension", () => {
    expect(affects("meaconing", "command", "drone")).toBe(true);
    expect(affects("meaconing", "command", "comprehension")).toBe(false);
    expect(affects("jamming", "command", "comprehension")).toBe(true);
    expect(affects("jamming", "simsense", "riggerAll")).toBe(true);
    expect(affects("intrusion", "command", "drone")).toBe(false);
  });
  it("each channel counted once, banded by its TOTAL boxes, only when an affecting entry is present", () => {
    const monitors = {
      command: mon({ op: "intrusion", boxes: 4 }, { op: "meaconing", boxes: 2 }),   // 6 boxes → Serious +3 (meaconing present)
      system: mon({ op: "meaconing", boxes: 1 }),                                    // Light +1
      simsense: mon({ op: "jamming", boxes: 5 })                                     // not a drone-test effect
    };
    expect(degradationMod(monitors, "drone")).toBe(4);
    expect(degradationMod(monitors, "comprehension")).toBe(0);
    expect(degradationMod(monitors, "drone", ["system"])).toBe(1);
    expect(degradationMod({ command: mon({ op: "meaconing", boxes: 0 }) }, "drone")).toBe(0);
  });
});

describe("Back-up channels (R2 p.89; 6b.5)", () => {
  const backup = { from: "command", to: "system" };
  it("a moved channel reads its carrier; the carrier counts once; +2 on both channels (Otto)", () => {
    const monitors = { system: { entries: { a: { op: "jamming", boxes: 3 } } }, command: { entries: { b: { op: "jamming", boxes: 9 } } } };
    expect(route(backup, "command")).toBe("system");
    expect(route(backup, "simsense")).toBe("simsense");
    // Command jamming affects comprehension: the SYSTEM carrier's 3 boxes now (the closed command monitor waits), + 2.
    expect(degradationMod(monitors, "comprehension", ["command"], backup)).toBe(signalBand(3).tn + 2);
    expect(degradationMod(monitors, "comprehension", ["command", "system"], backup)).toBe(signalBand(3).tn + 2, "one carrier, counted once");
    expect(degradationMod({}, "indirect", ["system"], backup)).toBe(2, "indirect fire on the system channel: +2");
    expect(degradationMod({}, "perception", ["simsense"], backup)).toBe(0, "the third channel is untouched");
  });
  it("carriers in use, lost carriers, moves", () => {
    expect(carriersInUse(backup)).toEqual(["simsense", "system"]);
    expect(carrierLostOf({ backup, carriers: { system: "lost" } }, "command")).toBe(true);
    expect(carrierLostOf({ backup, carriers: { command: "lost" } }, "command")).toBe(false, "the closed channel's own state waits");
    expect(backupRefusal({}, "command", "command")).toMatch(/onto another/);
    expect(backupRefusal({ carriers: { system: "lost" } }, "command", "system")).toMatch(/lost/);
    expect(backupRefusal({}, "command", "system")).toBeNull();
  });
});

describe("Partial MIJI (R2 p.90; 6b.7)", () => {
  const partial = { a1: { state: "live", op: "jamming", channels: ["command"], drones: ["d1"], boxes: 4, attackerKey: "x", filled: {} } };
  it("only the drones in the operation see its boxes", () => {
    const monitors = { command: { entries: { n: { op: "jamming", boxes: 2 } } } };
    expect(channelBoxes(droneMonitors(monitors, partial, "d1").command)).toBe(6);
    expect(channelBoxes(droneMonitors(monitors, partial, "d2").command)).toBe(2);
    expect(degradationMod(droneMonitors(monitors, partial, "d1"), "comprehension", ["command"])).toBe(signalBand(6).tn);
    expect(channelBoxes(droneMonitors({}, { ...partial, a1: { ...partial.a1, state: "ended" } }, "d1").command)).toBe(0, "an ended operation is gone");
  });
  it("each drone carries only its own applied boxes (capped when the operation landed)", () => {
    const p = { a1: { ...partial.a1, drones: ["d1", "d2"], boxes: 4, boxesBy: { d1: 1, d2: 4 } } };
    expect(channelBoxes(droneMonitors({}, p, "d1").command)).toBe(1);
    expect(channelBoxes(droneMonitors({}, p, "d2").command)).toBe(4);
  });
  it("a filled carrier is lost for its drones only; the fill is the hit that reaches 10", () => {
    const net = { partial: { a1: { ...partial.a1, filled: { command: ["d1"] } } } };
    expect(droneCarrierLost(net, "d1", "command")).toBe(true);
    expect(droneCarrierLost(net, "d2", "command")).toBe(false);
    expect(partialFills(["d1", "d2"], ["command"], 4, (vk) => (vk === "d1" ? 7 : 2))).toEqual({ command: ["d1"] });
    expect(partialFills(["d1"], ["command"], 4, () => 10)).toEqual({}, "already full: not this operation's fill");
  });
});
