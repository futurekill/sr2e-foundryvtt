// Weapons on Rigger 2 mounts (R2 p.131–135, pages rendered 2026-11-26; sr2e-chargen docs/PLAN-workshop-mounts.md).
import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { R2_MOUNTS, CONVERSION_KITS, WEAPON_CLASS, WEAPON_CLASSES, NOT_MOUNTABLE, sourceKey, weaponClassOf, fitProblem, kitFor,
  mountProblems, mountUse, removalProblem, MISSILE_PAYLOADS, ROLL_BARS } from "../module/rules/vehicle-mounts-r2.mjs";
import { designVehicle } from "../module/rules/vehicle-design.mjs";
import { vehicleEffective } from "../module/rules/vehicle-workshop-rules.mjs";

const read = (dir) => readdirSync(new URL(dir, import.meta.url)).filter(f => f.endsWith(".json")).map(f => JSON.parse(readFileSync(new URL(dir + f, import.meta.url), "utf8")));
// The Rigger 2 module is a sibling checkout locally; CI checks out only this repo, so its pack tests skip there.
const hasR2 = existsSync(new URL("../../sr2e-rigger-2/packs-src/r2-vehicle-mods/", import.meta.url));
const coreWeapons = read("../packs-src/weapons/"), r2Mods = hasR2 ? read("../../sr2e-rigger-2/packs-src/r2-vehicle-mods/") : [], r2Weapons = hasR2 ? read("../../sr2e-rigger-2/packs-src/r2-vehicle-weapons/") : [];
const folders = Object.fromEntries(coreWeapons.filter(d => d._key?.startsWith("!folders!")).map(d => [d._id, d]));
const pathOf = (fid) => { const out = []; for (let f = folders[fid]; f; f = folders[f.folder]) out.unshift(f.name); return out.join("/"); };

describe("the tables against the packs", () => {
  it.skipIf(!hasR2)("R2_MOUNTS is EXACTLY the designable mods with mount points, by name", () => {
    const want = r2Mods.filter(d => d.system?.designable && d.system?.mountPoints > 0).map(d => [`sr2e-rigger-2.r2-vehicle-mods.${d._id}`, d.name]);
    expect(Object.entries(R2_MOUNTS).map(([k, v]) => [k, v.name]).sort()).toEqual(want.sort());
    expect(Object.keys(R2_MOUNTS)).toHaveLength(21);
  });
  it.skipIf(!hasR2)("the conversion kits are the four kit mods", () => {
    for (const [cls, key] of Object.entries(CONVERSION_KITS)) expect(r2Mods.find(d => key.endsWith(d._id))?.name, cls).toMatch(/^Firearm Conversion Kit/);
  });
  it("every core firearm and heavy weapon is classed or excluded, never both; classes follow the folders", () => {
    const byFolder = { "Hold-Out Pistols": "pistol", "Light Pistols": "pistol", "Heavy Pistols": "pistol", Tasers: "pistol", "Submachine Guns": "smg",
      "Assault Rifles": "rifle", "Sport Rifles": "rifle", "Sniper Rifles": "rifle", Shotguns: "shotgun", "Light Machine Guns": "lmg" };
    const vehicle = { "3384fb676d8924f5": "autocannon", "40cf40b8a58e4f42": "vehicleLauncher", "9c67c3aea5c5a4d2": "waterCannon" };
    for (const d of coreWeapons.filter(d => d.type === "weapon" && ["firearm", "heavy"].includes(d.system.weaponType))) {
      const key = `sr2e.weapons.${d._id}`, cls = WEAPON_CLASS[key], folder = pathOf(d.folder).split("/").pop();
      expect(!!cls !== NOT_MOUNTABLE.has(key), `${d.name}: exactly one of classed / not mountable`).toBe(true);
      if (vehicle[d._id]) expect(cls, d.name).toBe(vehicle[d._id]);
      else if (byFolder[folder]) expect(cls, d.name).toBe(byFolder[folder]);
    }
    if (hasR2) for (const k of Object.keys(WEAPON_CLASS).filter(k => k.startsWith("sr2e-rigger-2."))) expect(r2Weapons.some(d => k.endsWith(d._id)), k).toBe(true);
  });
  it("every Weapon Value and kit row (p.135, p.131) and every turret's value (p.135; pop-up 1 lower; remote = house)", () => {
    expect(Object.fromEntries(Object.entries(WEAPON_CLASSES).map(([k, c]) => [k, [c.point, c.wv, c.kit, c.mph]]))).toEqual({
      pistol: ["firmpoint", null, "pistol", false], smg: ["firmpoint", 1, "smg", false], rifle: ["firmpoint", 1, "rifle", false],
      shotgun: ["firmpoint", null, "rifle", false], lmg: ["firmpoint", 1.5, "rifle", false], mmg: ["hardpoint", 2, "heavy", true],
      hmg: ["hardpoint", 2, "heavy", true], assaultCannon: ["hardpoint", 3, "heavy", true], missileLauncher: ["hardpoint", 2, "heavy", true],
      autocannon: ["hardpoint", 3, null, false], vehicleLauncher: ["hardpoint", 2, null, false], waterCannon: ["hardpoint", 3, null, false],
      minigun: ["hardpoint", 2.5, null, false],
      // Part 3b (p.135 rows Vindicator 2, Vehicle Laser 3, Ballista 4, Mortar 4; p.131 FireLance no kit).
      vindicator: ["hardpoint", 2, "heavy", true], vehicleLaser: ["hardpoint", 3, null, false], manPortableLaser: ["hardpoint", null, "heavy", true],
      ballista: ["hardpoint", 4, "heavy", true], mortar: ["hardpoint", 4, "heavy", true],
      grenadeLauncherPistol: ["firmpoint", null, "pistol", false], grenadeLauncherRifle: ["firmpoint", null, "rifle", false],
      payload: ["firmpoint", null, null, false] });
    expect(Object.values(R2_MOUNTS).filter(m => m.kind === "turret").map(m => [m.name, m.wv, !!m.house])).toEqual([
      ["Turret (Mini)", 2, false], ["Turret (Small)", 3, false], ["Turret (Medium)", 6, false],
      ["Anti-Aircraft Turret (Mini)", 2, false], ["Anti-Aircraft Turret (Small)", 3, false], ["Anti-Aircraft Turret (Medium)", 6, false],
      ["Pop-Up Turret (Mini)", 1, false], ["Pop-Up Turret (Small)", 2, false], ["Pop-Up Turret (Medium)", 5, false],
      ["Remote Turret (Micro)", 1, false], ["Remote Turret (Mini)", 2, true], ["Remote Turret (Small)", 3, true], ["Remote Turret (Medium)", 6, true]]);
  });
  it("Weapon Values (p.135) and kits (p.131)", () => {
    expect([WEAPON_CLASSES.smg.wv, WEAPON_CLASSES.rifle.wv, WEAPON_CLASSES.lmg.wv, WEAPON_CLASSES.hmg.wv, WEAPON_CLASSES.minigun.wv, WEAPON_CLASSES.waterCannon.wv]).toEqual([1, 1, 1.5, 2, 2.5, 3]);
    expect([WEAPON_CLASSES.pistol.wv, WEAPON_CLASSES.shotgun.wv]).toEqual([null, null]);
    expect([WEAPON_CLASSES.autocannon.kit, WEAPON_CLASSES.waterCannon.kit, WEAPON_CLASSES.missileLauncher.kit]).toEqual([null, null, "heavy"]);
  });
  it("the two zero weights are fixed: Colt Manhunter 2.5, Ingram Smartgun 3 (core p.278–279)", () => {
    const w = (id) => coreWeapons.find(d => d._id === id).system.weight;
    expect([w("31c9b3945bca4e80"), w("8c0e1af0d5c3e6e3")]).toEqual([2.5, 3]);
  });
});

const K = (id) => `sr2e-rigger-2.r2-vehicle-mods.${id}`;
const mount = (id, _id) => ({ _id, type: "vehicle_mod", name: R2_MOUNTS[K(id)].name, system: {}, flags: { sr2e: { catalogId: K(id), designMod: true } } });
const weapon = (id, _id, mountId, weight = 4) => ({ _id, type: "weapon", name: _id, system: { weight }, flags: { sr2e: { catalogId: `sr2e.weapons.${id}`, mountId } } });
const kit = (cls, _id, kitFor) => ({ _id, type: "vehicle_mod", name: `kit ${cls}`, system: {}, flags: { sr2e: { catalogId: CONVERSION_KITS[cls], designMod: true, kitFor } } });
const FIXED_FIRM = "9899f9283b954643", FIXED_HARD = "95c3935a006e0160", MINI = "e9082bd14a794425", RING = "8f0140c135c93507", PINTLE = "07ce1f02240a4aca";
const RIFLE = "9a954abc8f8a3315", LMG = "8ee88fc80bdff8f4", HMG = "ee9947f739c2cac6", PISTOL = "238ee9d5c429d332", AUTOCANNON = "3384fb676d8924f5";

describe("what fits where", () => {
  const cls = (id) => weaponClassOf({ flags: { sr2e: { catalogId: `sr2e.weapons.${id}` } } });
  const m = (id) => R2_MOUNTS[K(id)];
  it("hard/firmpoints (p.131): heavy on hardpoints only; a hardpoint takes a small arm too (a ruling)", () => {
    expect(fitProblem(m(FIXED_FIRM), cls(HMG))).toMatch(/hardpoints/);
    expect(fitProblem(m(FIXED_HARD), cls(RIFLE))).toBe("");
    expect(fitProblem(m(FIXED_FIRM), cls(RIFLE), [cls(RIFLE)])).toMatch(/holds one weapon/);
  });
  it("ring = man-portable heavy or LMG (p.134); pintle = firmpoint-sized (p.133)", () => {
    expect(fitProblem(m(RING), cls(HMG))).toBe("");
    expect(fitProblem(m(RING), cls(LMG))).toBe("");
    expect(fitProblem(m(RING), cls(RIFLE))).toMatch(/ring mount/);
    expect(fitProblem(m(RING), cls(AUTOCANNON))).toMatch(/ring mount/);
    expect(fitProblem(m(PINTLE), cls(HMG))).toMatch(/hardpoints/);
  });
  it("turrets (p.135): the Weapon Value sum; no value, no turret", () => {
    expect(fitProblem(m(MINI), cls(LMG), [cls(RIFLE)])).toMatch(/Weapon Value 2; this would make 2.5/);
    expect(fitProblem(m(MINI), cls(RIFLE), [cls(RIFLE)])).toBe("");
    expect(fitProblem(m(MINI), cls(PISTOL))).toMatch(/no value/);
    expect(R2_MOUNTS[K("85400082a5a98db1")].wv).toBe(1);   // pop-up mini: 1 lower
  });
  it("kits: personal firearms on fixed mounts and turrets; none on pintle or ring, none for vehicle weapons", () => {
    expect(kitFor(m(FIXED_FIRM), cls(RIFLE))).toBe(CONVERSION_KITS.rifle);
    expect(kitFor(m(MINI), cls(HMG))).toBe(CONVERSION_KITS.heavy);
    expect(kitFor(m(RING), cls(HMG))).toBeNull();
    expect(kitFor(m(FIXED_HARD), cls(AUTOCANNON))).toBeNull();
  });
});

describe("mountProblems, the load and removal", () => {
  it("a well-built set has no problem; the fixed mount's weapon weighs on the Load", () => {
    const items = [mount(FIXED_FIRM, "m1"), weapon(RIFLE, "w1", "m1", 4.5), kit("rifle", "k1", "w1"), mount(RING, "m2"), weapon(HMG, "w2", "m2", 15)];
    expect(mountProblems(items)).toEqual([]);
    expect(mountUse(items).load).toBe(4.5);
  });
  it("a missing kit, a wrong kit, an orphan kit, a missing mount, an unknown weight", () => {
    const codes = (items) => mountProblems(items).map(p => p.code);
    expect(codes([mount(FIXED_FIRM, "m1"), weapon(RIFLE, "w1", "m1")])).toEqual(["kitMissing"]);
    expect(codes([mount(FIXED_FIRM, "m1"), weapon(RIFLE, "w1", "m1"), kit("pistol", "k1", "w1")])).toEqual(["kitClass"]);
    expect(codes([kit("rifle", "k1", "w9")])).toEqual(["kitOrphan"]);
    expect(codes([weapon(RIFLE, "w1", "gone")])).toEqual(["mountMissing"]);
    expect(codes([mount(FIXED_HARD, "m1"), weapon(AUTOCANNON, "w1", "m1", Number.NaN)])).toEqual(["weaponWeight"]);
  });
  it("two weapons in one turret (one unclassed: reported, no crash); a kit on a pintle weapon is extra; an unlinked design kit is orphaned (code review r1)", () => {
    const codes = (items) => mountProblems(items).map(p => p.code);
    const odd = { _id: "w0", type: "weapon", name: "odd", system: { weight: 1 }, flags: { sr2e: { catalogId: "sr2e-fields-of-fire.ff-weapons.aaaaaaaaaaaaaaaa", mountId: "m1" } } };
    expect(codes([mount(MINI, "m1"), odd, weapon(RIFLE, "w1", "m1"), kit("rifle", "k1", "w1")])).toEqual(["mountFit"]);
    expect(codes([mount(MINI, "m1"), weapon(RIFLE, "w1", "m1"), kit("rifle", "k1", "w1"), weapon(RIFLE, "w2", "m1"), kit("rifle", "k2", "w2")])).toEqual([]);
    expect(codes([mount(PINTLE, "m1"), weapon(RIFLE, "w1", "m1"), kit("rifle", "k1", "w1")])).toEqual(["kitExtra"]);
    expect(codes([{ ...kit("rifle", "k1", undefined) }])).toEqual(["kitOrphan"]);
    const bought = kit("rifle", "k2", undefined); delete bought.flags.sr2e.designMod; delete bought.flags.sr2e.kitFor;
    expect(codes([bought]), "a customization kit never linked: left alone").toEqual([]);
  });
  it("an occupied mount or a linked kit can't be removed on its own", () => {
    const items = [mount(FIXED_FIRM, "m1"), weapon(RIFLE, "w1", "m1"), kit("rifle", "k1", "w1"), mount(PINTLE, "m2")];
    expect(removalProblem(items, "m1")).toMatch(/holds weapons/);
    expect(removalProblem(items, "k1")).toMatch(/converts/);
    expect(removalProblem(items, "m2")).toBe("");
  });
  it("sourceKey reads the catalog id or the compendium source, never a bare id", () => {
    expect(sourceKey({ _stats: { compendiumSource: "Compendium.sr2e-rigger-2.r2-vehicle-mods.Item.9899f9283b954643" } })).toBe(K(FIXED_FIRM));
    expect(sourceKey({ flags: { sr2e: { catalogId: "9899f9283b954643" } } })).toBe("");
  });
});

describe("the engine's weaponLoad", () => {
  const tables = { chassis: { c: { key: "c", name: "Car", category: "car", handling: 4, body: 3, armor: 0, cargo: { start: 4, max: 15 }, dp: 20 } },
    powerPlants: { p: { key: "p", name: "Gas", engine: "gasoline", chassis: ["c"], speed: { start: 90, max: 100 }, acceleration: { start: 6, max: 10 },
      load: { start: 40, max: 160 }, signature: 2, economy: { start: 8, max: 12 }, fuel: { size: 40 }, dp: 25 } }, fuel: {}, markUp: { base: { car: 1 } } };
  const d = { chassisKey: "c", powerPlantKey: "p" };
  it("adds to the Load used; over the Load is a problem; a bad value is refused, not coerced", () => {
    expect(designVehicle(d, tables, { weaponLoad: 15 }).budgets.loadUsed).toBe(15);
    expect(designVehicle(d, tables, { weaponLoad: 41 }).problems.map(p => p.code)).toContain("loadOver");
    for (const bad of [-1, Number.NaN, Infinity, "5"]) expect(designVehicle(d, tables, { weaponLoad: bad }).problems.map(p => p.code)).toContain("weaponLoad");
    expect(designVehicle(d, tables).budgets.loadUsed).toBe(0);
  });
});

// Part 3b (sr2e-chargen docs/PLAN-workshop-mounts-2.md): other books' weapons; missile/rocket mounts (R2 p.133).
const BOOKS = { "sr2e-street-samurai-catalog.ssc-weapons": "sr2e-street-samurai-catalog", "sr2e-fields-of-fire.ff-weapons": "sr2e-fields-of-fire",
  "sr2e-corporate-security.csh-weapons": "sr2e-corporate-security", "sr2e-cyberpirates.cp-weapons": "sr2e-cyberpirates",
  "sr2e-neo-anarchists.na-weapons": "sr2e-neo-anarchists" };
const packDir = (key) => new URL(`../../${BOOKS[key]}/packs-src/${key.split(".")[1]}/`, import.meta.url);
const hasBooks = Object.keys(BOOKS).every(k => existsSync(packDir(k)));
const bookDocs = (key) => readdirSync(packDir(key)).filter(f => f.endsWith(".json")).map(f => readFileSync(new URL(f, packDir(key)), "utf8"))
  .filter(t => t.trim()).map(t => JSON.parse(t));

describe("other books' weapons (part 3b)", () => {
  it.skipIf(!hasBooks)("every firearm and heavy weapon of the five packs is classed, a payload or not mountable — exactly one", () => {
    for (const key of Object.keys(BOOKS)) for (const d of bookDocs(key).filter(d => d.type === "weapon" && ["firearm", "heavy"].includes(d.system.weaponType))) {
      const k = `${key}.${d._id}`;
      expect(Number(!!WEAPON_CLASS[k]) + Number(NOT_MOUNTABLE.has(k)), `${d.name}`).toBe(1);
    }
    for (const k of Object.keys(WEAPON_CLASS).filter(k => BOOKS[k.split(".").slice(0, 2).join(".")]))
      expect(bookDocs(k.split(".").slice(0, 2).join(".")).some(d => d._id === k.split(".")[2]), k).toBe(true);
  });
  it.skipIf(!hasBooks || !hasR2)("payloads: every missile/rocket item is a payload, a classed launcher, or excluded (the mines)", () => {
    const all = [...coreWeapons.map(d => ["sr2e.weapons", d]), ...r2Weapons.map(d => ["sr2e-rigger-2.r2-vehicle-weapons", d]),
      ...Object.keys(BOOKS).flatMap(k => bookDocs(k).map(d => [k, d]))].filter(([, d]) => d.type === "weapon");
    for (const [pack, d] of all.filter(([, d]) => ["missile", "rocket", "mine"].includes(d.system.ammo?.type))) {
      const k = `${pack}.${d._id}`;
      expect(MISSILE_PAYLOADS.has(k) || (WEAPON_CLASS[k] && WEAPON_CLASS[k] !== "payload") || NOT_MOUNTABLE.has(k), d.name).toBe(true);
      if (MISSILE_PAYLOADS.has(k)) expect(d.system.ammo.max, d.name).toBe(1);
    }
    expect(MISSILE_PAYLOADS.size).toBe(16);
  });
  it("named rows: the Vindicator, FireLance, Ballista, mortar, laser, grenade launchers, net guns, disposables", () => {
    const c = (k) => WEAPON_CLASS[k];
    expect(c("sr2e-street-samurai-catalog.ssc-weapons.fc7f24535f735ed7")).toBe("vindicator");
    expect(c("sr2e-fields-of-fire.ff-weapons.9f77b0ad9df3b666")).toBe("vehicleLaser");
    expect(c("sr2e-fields-of-fire.ff-weapons.d6bef98a156df2f6")).toBe("ballista");
    expect(c("sr2e-fields-of-fire.ff-weapons.23fd23549296f0da")).toBe("mortar");
    expect(c("sr2e-street-samurai-catalog.ssc-weapons.ac7ef452841cfb96")).toBe("manPortableLaser");
    expect([c("sr2e-fields-of-fire.ff-weapons.4e5abaa36f83b6c3"), c("sr2e-fields-of-fire.ff-weapons.0da02c0493e545c4")]).toEqual(["grenadeLauncherPistol", "grenadeLauncherRifle"]);
    expect(c("sr2e-corporate-security.csh-weapons.972b30dd4703e0f4")).toBe("shotgun");   // a net gun: the ruling
    expect(c("sr2e-street-samurai-catalog.ssc-weapons.879856f8d669a51c")).toBe("payload");   // the SAM
    expect([NOT_MOUNTABLE.has("sr2e-fields-of-fire.ff-weapons.8f96c3dd1fa269e7"), NOT_MOUNTABLE.has("sr2e-fields-of-fire.ff-weapons.2944e18e934a5c85")]).toEqual([true, true]);
    const fl = weaponClassOf({ flags: { sr2e: { catalogId: "sr2e-fields-of-fire.ff-weapons.9f77b0ad9df3b666" } } });
    expect(kitFor(R2_MOUNTS[K(MINI)], fl)).toBeNull();
    expect(fitProblem(R2_MOUNTS[K("e852a3077fec2f48")], fl)).toBe("");   // medium turret (6) takes a WV 3 laser
  });
});

describe("missile/rocket mounts (R2 p.133)", () => {
  const EXT = "b043a33076ce8cc6", INT = "6b94ad02ae9ae211";
  const missile = (_id, mountId, { weight = 3.25, current = 1, id = "64d1f53fa35c8d71" } = {}) => ({ _id, type: "weapon", name: _id,
    system: { weight, ammo: { current, max: 1 } }, flags: { sr2e: { catalogId: `sr2e.weapons.${id}`, mountId } } });
  const codes = (items, ctx) => mountProblems(items, ctx).map(p => p.code);
  const ground = { vehicleType: "ground", body: 2, civilian: false }, air = { vehicleType: "aircraft", body: 5, civilian: false };
  it("a missile mount takes payloads only; a payload goes on a missile mount only", () => {
    expect(codes([mount(EXT, "m1"), missile("a", "m1"), missile("b", "m1")], ground)).toEqual([]);
    expect(codes([mount(EXT, "m1"), weapon(RIFLE, "w1", "m1")], ground)).toEqual(["mountFit"]);
    expect(codes([mount(FIXED_HARD, "m1"), missile("a", "m1")], ground)).toEqual(["mountFit"]);
    expect(kitFor(R2_MOUNTS[K(EXT)], WEAPON_CLASSES.payload)).toBeNull();
  });
  it("ground: Body missiles across ALL external mounts; roll bars for a civilian vehicle", () => {
    expect(codes([mount(EXT, "m1"), mount(EXT, "m2"), missile("a", "m1"), missile("b", "m2"), missile("c", "m2")], ground)).toEqual(["missileExternalCount"]);
    expect(codes([mount(EXT, "m1"), missile("a", "m1")], { ...ground, civilian: true })).toEqual(["missileRollBars"]);
    const bars = { _id: "rb", type: "vehicle_mod", name: "Roll Bars", system: {}, flags: { sr2e: { catalogId: ROLL_BARS } } };
    expect(codes([mount(EXT, "m1"), missile("a", "m1"), bars], { ...ground, civilian: true })).toEqual([]);
    expect(codes([mount(INT, "m1"), missile("a", "m1"), missile("b", "m1"), missile("c", "m1")], ground), "internal: no count cap").toEqual([]);
  });
  it("aircraft: 300 kg per external mount; internal mounts ≤ half Body; zeppelin-type 'aircraft', rotor, vectored thrust", () => {
    const aim = (n, mid) => ({ ...missile(n, mid, { weight: 200 }), flags: { sr2e: { catalogId: "sr2e-rigger-2.r2-vehicle-weapons.cc2ffcfeb497845d", mountId: mid } } });
    expect(codes([mount(EXT, "m1"), aim("a", "m1"), aim("b", "m1")], air)).toEqual(["missileMountKg"]);
    expect(codes([mount(EXT, "m1"), aim("a", "m1"), missile("b", "m1"), missile("c", "m1")], { ...air, vehicleType: "rotor" })).toEqual([]);
    expect(codes([mount(INT, "m1"), mount(INT, "m2"), mount(INT, "m3")], air)).toEqual(["missileInternalCount"]);
    expect(codes([mount(INT, "m1"), mount(INT, "m2")], { ...air, vehicleType: "vectored_thrust" })).toEqual([]);
  });
  it("mountUse: Load of live payloads, CF 3 per started pair across ALL internal mounts, Signature by type", () => {
    const items = [mount(INT, "i1"), mount(INT, "i2"), missile("a", "i1"), missile("b", "i2"), missile("c", "i2")];
    expect(mountUse(items)).toEqual({ load: 9.75, cf: 6, signature: 0 });
    expect(mountUse([mount(INT, "i1"), missile("a", "i1"), missile("b", "i1")]).cf).toBe(3);
    const ext = [mount(EXT, "e1"), mount(EXT, "e2"), mount(EXT, "e3")];
    expect(mountUse(ext, { vehicleType: "ground" }).signature).toBe(-1);
    expect(mountUse(ext, { vehicleType: "aircraft" }).signature).toBe(-1);
    expect(mountUse([...ext, mount(EXT, "e4")], { vehicleType: "rotor" }).signature).toBe(-2);
    expect(mountUse([mount(FIXED_FIRM, "f1")], { vehicleType: "ground" }).signature, "fixed mounts: their own item effect").toBe(0);
  });
  it("a fired missile (ammo 0) counts for nothing; factory missile mounts change no CF or Signature", () => {
    const fired = [mount(EXT, "m1"), missile("a", "m1", { current: 0 }), missile("b", "m1"), missile("c", "m1")];
    expect(codes(fired, ground)).toEqual([]);
    expect(mountUse(fired).load).toBe(6.5);
    const factory = { ...mount(EXT, "m1"), system: { custom: { state: "factory" } } };
    expect(mountUse([factory, { ...mount(INT, "m2"), system: { custom: { state: "factory" } } }, missile("a", "m2")], { vehicleType: "aircraft" })).toEqual({ load: 3.25, cf: 0, signature: 0 });
  });
  it("a factory rack's missiles still count against the capacity (code review r1)", () => {
    const fac = (mid, ...rest) => ({ ...mount(mid, ...rest), system: { custom: { state: "factory" } } });
    const outlaw = (n, mid) => ({ ...missile(n, mid, { weight: 200 }), flags: { sr2e: { catalogId: "sr2e-rigger-2.r2-vehicle-weapons.cc2ffcfeb497845d", mountId: mid } } });
    expect(codes([fac(EXT, "m1"), outlaw("a", "m1"), outlaw("b", "m1")], air)).toEqual(["missileMountKg"]);
    expect(codes([fac(EXT, "m1"), missile("a", "m1"), missile("b", "m1"), missile("c", "m1")], ground)).toEqual(["missileExternalCount"]);
    expect(codes([fac(INT, "m1"), fac(INT, "m2"), fac(INT, "m3")], air), "printed internal mounts aren't re-ruled").toEqual([]);
  });
  it("no context: no capacity check (old callers unchanged)", () => {
    expect(codes([mount(EXT, "m1"), missile("a", "m1"), missile("b", "m1"), missile("c", "m1")])).toEqual([]);
  });
});

describe("the engine (part 3b): weaponCf and the p.131 Mark-Up rule", () => {
  const tables = { chassis: { c: { key: "c", name: "Car", category: "car", handling: 4, body: 3, armor: 0, cargo: { start: 4, max: 15 }, dp: 20 } },
    powerPlants: { p: { key: "p", name: "Gas", engine: "gasoline", chassis: ["c"], speed: { start: 90, max: 100 }, acceleration: { start: 6, max: 10 },
      load: { start: 40, max: 160 }, signature: 2, economy: { start: 8, max: 12 }, fuel: { size: 40 }, dp: 25 } }, fuel: {},
    markUp: { base: { car: 1 }, multipliers: { security: [2, 3], military: [3, 5] } } };
  const d = { chassisKey: "c", powerPlantKey: "p" };
  const mnt = { name: "Fixed Mount (External Firmpoint)", designPoints: 10, cfConsumed: 0.5, loadReduction: 10, mountPoints: 1, design: true };
  it("weaponCf adds to the CF used; a bad value is refused", () => {
    expect(designVehicle(d, tables, { weaponCf: 3 }).budgets.cfUsed).toBe(3);
    expect(designVehicle(d, tables, { weaponCf: 6 }).problems.map(p => p.code)).toContain("cfOver");
    for (const bad of [-1, Number.NaN, "3"]) expect(designVehicle(d, tables, { weaponCf: bad }).problems.map(p => p.code)).toContain("weaponCf");
  });
  it("a design mount needs the security or military multiplier; a customization mount doesn't", () => {
    const code = (design, mods) => designVehicle(design, tables, { mods }).problems.map(p => p.code);
    expect(code(d, [mnt])).toContain("mountGrade");
    expect(code({ ...d, markUp: { multipliers: { security: 2 } } }, [mnt])).not.toContain("mountGrade");
    expect(code({ ...d, markUp: { multipliers: { military: 3 } } }, [mnt])).not.toContain("mountGrade");
    expect(code(d, [{ ...mnt, design: false }])).not.toContain("mountGrade");
    expect(code(d, [])).not.toContain("mountGrade");
  });
});

describe("vehicleEffective applies the missile-mount Signature (all readers)", () => {
  const sys = { vehicleType: "ground", signature: 4, body: 3, design: { version: 2, baseVersion: 2 } };
  const ext = { _id: "e1", type: "vehicle_mod", name: "Ext", system: { mountPoints: 1 }, flags: { sr2e: { catalogId: "sr2e-rigger-2.r2-vehicle-mods.b043a33076ce8cc6" } } };
  it("−1 on a ground vehicle; not for a removed or factory mount", () => {
    expect(vehicleEffective(sys, [ext]).effective.signature).toBe(3);
    expect(vehicleEffective(sys, [ext], { removed: { e1: "removed" } }).effective.signature).toBe(4);
    expect(vehicleEffective(sys, [{ ...ext, system: { mountPoints: 1, custom: { state: "factory" } } }]).effective.signature).toBe(4);
  });
});
