/**
 * Weapons on Rigger 2 weapon mounts (R2 p.131–136; sr2e-chargen docs/PLAN-workshop-mounts.md). Pure: no Foundry.
 * Pages rendered 2026-11-26. Used by the Vehicle Workshop (Foundry) and the chargen app's Workshop.
 *
 * Every table is keyed by the FULL source key `package.pack.documentId` (`sourceKey`), never a bare document id, so a
 * document in another pack is never mistaken for one of these.
 */

const R2M = "sr2e-rigger-2.r2-vehicle-mods.", R2W = "sr2e-rigger-2.r2-vehicle-weapons.", CORE = "sr2e.weapons.";
// Other books' weapon packs (part 3b, sr2e-chargen docs/PLAN-workshop-mounts-2.md).
const SSC = "sr2e-street-samurai-catalog.ssc-weapons.", FF = "sr2e-fields-of-fire.ff-weapons.",
  CSH = "sr2e-corporate-security.csh-weapons.", CP = "sr2e-cyberpirates.cp-weapons.", NA = "sr2e-neo-anarchists.na-weapons.";
const KEY = /^[a-z0-9][a-z0-9-]{0,63}\.[a-z0-9][a-z0-9-]{0,63}\.[A-Za-z0-9]{16}$/;

/** An item's source key `package.pack.docId`: its `flags.sr2e.catalogId` (the app's), else `_stats.compendiumSource`
 *  (`Compendium.package.pack.Item.docId`). "" when neither is a well-formed key. */
export function sourceKey(item) {
  const cid = item?.flags?.sr2e?.catalogId;
  if (typeof cid === "string" && KEY.test(cid)) return cid;
  const m = /^Compendium\.([a-z0-9][a-z0-9-]{0,63})\.([a-z0-9][a-z0-9-]{0,63})\.(?:Item|Actor)\.([A-Za-z0-9]{16})$/.exec(String(item?._stats?.compendiumSource ?? ""));
  return m ? `${m[1]}.${m[2]}.${m[3]}` : "";
}

/**
 * The designable mount mods (R2 p.131–135): `kind` fixed / pintle / ring / turret; `point` for fixed, pintle and ring;
 * `wv` = a turret's maximum Weapon Value (p.135 table; pop-up 1 lower; anti-aircraft the same); `kit` = a personal
 * firearm needs a Firearm Conversion Kit here (fixed mounts and turrets, p.131). Remote mini/small/medium turrets: the
 * book prints only the micro's value (1); they take the plain turrets' values — a HOUSE RULING (wiki Rulings).
 */
export const R2_MOUNTS = Object.freeze({
  [`${R2M}9899f9283b954643`]: { name: "Fixed Mount (External Firmpoint)", kind: "fixed", point: "firmpoint", kit: true },
  [`${R2M}95c3935a006e0160`]: { name: "Fixed Mount (External Hardpoint)", kind: "fixed", point: "hardpoint", kit: true },
  [`${R2M}a8604859df4e79c3`]: { name: "Fixed Mount (Internal Firmpoint)", kind: "fixed", point: "firmpoint", kit: true },
  [`${R2M}6181302a01b6ee29`]: { name: "Fixed Mount (Internal Hardpoint)", kind: "fixed", point: "hardpoint", kit: true },
  [`${R2M}07ce1f02240a4aca`]: { name: "Pintle Mount", kind: "pintle", point: "firmpoint", kit: false },
  [`${R2M}8f0140c135c93507`]: { name: "Ring Mount", kind: "ring", point: "hardpoint", kit: false },
  [`${R2M}e9082bd14a794425`]: { name: "Turret (Mini)", kind: "turret", wv: 2, kit: true },
  [`${R2M}dd515e90c45ebe46`]: { name: "Turret (Small)", kind: "turret", wv: 3, kit: true },
  [`${R2M}e852a3077fec2f48`]: { name: "Turret (Medium)", kind: "turret", wv: 6, kit: true },
  [`${R2M}20820baa932ff978`]: { name: "Anti-Aircraft Turret (Mini)", kind: "turret", wv: 2, kit: true },
  [`${R2M}b5ace1638cca3a67`]: { name: "Anti-Aircraft Turret (Small)", kind: "turret", wv: 3, kit: true },
  [`${R2M}5f9a88bab1052256`]: { name: "Anti-Aircraft Turret (Medium)", kind: "turret", wv: 6, kit: true },
  [`${R2M}85400082a5a98db1`]: { name: "Pop-Up Turret (Mini)", kind: "turret", wv: 1, kit: true },
  [`${R2M}227629f03df7ae75`]: { name: "Pop-Up Turret (Small)", kind: "turret", wv: 2, kit: true },
  [`${R2M}c4b06145c52a6082`]: { name: "Pop-Up Turret (Medium)", kind: "turret", wv: 5, kit: true },
  [`${R2M}c19009fb1845cf03`]: { name: "Remote Turret (Micro)", kind: "turret", wv: 1, kit: true },
  [`${R2M}94981e4337877b61`]: { name: "Remote Turret (Mini)", kind: "turret", wv: 2, kit: true, house: true },
  [`${R2M}85c9cc7094c2de6d`]: { name: "Remote Turret (Small)", kind: "turret", wv: 3, kit: true, house: true },
  [`${R2M}f4007fc4a342c5dd`]: { name: "Remote Turret (Medium)", kind: "turret", wv: 6, kit: true, house: true },
  // Missile/rocket mounts (p.133): a fixed firmpoint that carries missiles and rockets, not guns (part 3b).
  [`${R2M}b043a33076ce8cc6`]: { name: "External Missile/Rocket Mount", kind: "missile", point: "firmpoint", external: true, kit: false },
  [`${R2M}6b94ad02ae9ae211`]: { name: "Internal Missile/Rocket Mount", kind: "missile", point: "firmpoint", external: false, kit: false }
});
/** The Roll Bars mod a civilian ground vehicle needs for an external missile mount (p.133). */
export const ROLL_BARS = `${R2M}c43f2e1a876b6c1a`;

/** The Firearm Conversion Kits (p.131), as R2 vehicle mods, by the weapon class they convert. */
export const CONVERSION_KITS = Object.freeze({
  pistol: `${R2M}d2b37b32dbddf2a2`, smg: `${R2M}9d7edd6b1de1d3b9`, rifle: `${R2M}678b4d77eb54b3d7`, heavy: `${R2M}2da2bdef3e9f797f`
});
const KIT_KEYS = new Set(Object.values(CONVERSION_KITS));

/**
 * Weapon classes for the mount rules (p.131 hard/firmpoints and kits; p.135 Weapon Values). `wv: null` = not on the
 * Weapon Values Table, so not in a turret (pistols, shotguns: a ruling). `kit: null` = built for vehicles, no kit.
 * `mph` = a man-portable heavy weapon (a ring mount takes those and LMGs, p.134).
 */
export const WEAPON_CLASSES = Object.freeze({
  pistol: { point: "firmpoint", wv: null, kit: "pistol", mph: false },
  smg: { point: "firmpoint", wv: 1, kit: "smg", mph: false },
  rifle: { point: "firmpoint", wv: 1, kit: "rifle", mph: false },
  shotgun: { point: "firmpoint", wv: null, kit: "rifle", mph: false },
  lmg: { point: "firmpoint", wv: 1.5, kit: "rifle", mph: false },
  mmg: { point: "hardpoint", wv: 2, kit: "heavy", mph: true },
  hmg: { point: "hardpoint", wv: 2, kit: "heavy", mph: true },
  assaultCannon: { point: "hardpoint", wv: 3, kit: "heavy", mph: true },
  missileLauncher: { point: "hardpoint", wv: 2, kit: "heavy", mph: true },
  autocannon: { point: "hardpoint", wv: 3, kit: null, mph: false },
  vehicleLauncher: { point: "hardpoint", wv: 2, kit: null, mph: false },
  waterCannon: { point: "hardpoint", wv: 3, kit: null, mph: false },
  minigun: { point: "hardpoint", wv: 2.5, kit: null, mph: false },
  // Part 3b: other books' weapons. The table's "Vindicator Minigun 2" is the SSC's personal minigun (heavy kit);
  // "Vehicle Laser 3" the FF FireLance (no kit, p.131); "Ballista Missile System 4" and "Mortar 4" FF weapons.
  vindicator: { point: "hardpoint", wv: 2, kit: "heavy", mph: true },
  vehicleLaser: { point: "hardpoint", wv: 3, kit: null, mph: false },
  manPortableLaser: { point: "hardpoint", wv: null, kit: "heavy", mph: true },
  ballista: { point: "hardpoint", wv: 4, kit: "heavy", mph: true },
  mortar: { point: "hardpoint", wv: 4, kit: "heavy", mph: true },
  grenadeLauncherPistol: { point: "firmpoint", wv: null, kit: "pistol", mph: false },
  grenadeLauncherRifle: { point: "firmpoint", wv: null, kit: "rifle", mph: false },
  // A missile or rocket itself: carried on a missile/rocket mount only (p.133).
  payload: { point: "firmpoint", wv: null, kit: null, mph: false, payload: true }
});

/**
 * Each mountable weapon's class, by source key: every core firearm and heavy weapon (from its compendium folder; the
 * vehicle weapons by id first) and the R2 vehicle weapons a mount takes. NOT_MOUNTABLE lists the rest of the core
 * firearm/heavy weapons, so the test can require every one to be in exactly one of the two.
 */
export const WEAPON_CLASS = Object.freeze({
  // Pistols (hold-out, light, heavy) and the taser.
  ...Object.fromEntries(["ca17afcb8c61ee53", "0a8d5df14974178d", "f1e9b06afa79c233", "87f7bdd470f76b3e", "7fd3c8e5a36db979", "2e60f53bd09aa664",
    "fc78a2546b6130e3", "238ee9d5c429d332", "40bbb83f5f8bfa0b", "57171263c74c8131", "31c9b3945bca4e80", "0b40db9127cb7ae8", "6aa9186fa4c534a6",
    "f74b7e73167d6dbb"].map(id => [CORE + id, "pistol"])),
  ...Object.fromEntries(["3250f12f6d200f2b", "760798fc72bcd2e8", "b3d3b1614ea21a52", "8c0e1af0d5c3e6e3", "015cebdcf70442c3"].map(id => [CORE + id, "smg"])),
  // Assault, sport and sniper rifles ("Rifle", p.135).
  ...Object.fromEntries(["9a954abc8f8a3315", "cb1c78e3f231e934", "e773cae1c764f4a9", "3f2cd650d2055421", "6bc862b27d8ff016", "67562b7612a73104",
    "10a2227418893aae", "6b294fcefcd7b625"].map(id => [CORE + id, "rifle"])),
  ...Object.fromEntries(["2da61a9acd317c27", "b8e0ad55b587827b", "6a99fddf28c79d62"].map(id => [CORE + id, "shotgun"])),
  [`${CORE}8ee88fc80bdff8f4`]: "lmg",
  [`${CORE}3a53febec6132e84`]: "mmg",
  [`${CORE}ee9947f739c2cac6`]: "hmg",
  [`${CORE}85d3807a401d11c0`]: "assaultCannon",
  [`${CORE}23e8dcd986f176eb`]: "missileLauncher",
  [`${CORE}3384fb676d8924f5`]: "autocannon",
  [`${CORE}40cf40b8a58e4f42`]: "vehicleLauncher",
  [`${CORE}9c67c3aea5c5a4d2`]: "waterCannon",
  [`${R2W}317d79c419e181c4`]: "minigun", [`${R2W}1463f91bb4d804fe`]: "minigun",
  [`${R2W}e809214509859b95`]: "autocannon", [`${R2W}20702711c30fefd9`]: "autocannon",
  [`${R2W}31ae1ee0bbeff7ee`]: "missileLauncher",
  // Missiles and rockets (core p.255, SSC p.59, R2 p.93–95): payloads for a missile/rocket mount (p.133). Not the R2
  // mines (RASCAM, Trapdoor) and not the launchers.
  ...Object.fromEntries(["f678090421b247b4", "d33fe747d94e22eb", "64d1f53fa35c8d71", "b0e020f45d5c884a", "78ae7600f07b2a2b",
    "52b9bec9fe94e9a7"].map(id => [CORE + id, "payload"])),
  [`${SSC}879856f8d669a51c`]: "payload",
  ...Object.fromEntries(["d15e956fc7097f5b", "5872980ce5d219f6", "012f99c92fa59f65", "cc2ffcfeb497845d", "d998123df2320b4e",
    "f7f6f90a77ab2855", "ef128660adb00b23", "be3049e5662d827d", "4c1e683238c1e2ae"].map(id => [R2W + id, "payload"])),
  // Street Samurai Catalog: pistols p.16–25 (machine pistols included), SMGs p.29–33, rifles, shotguns p.26.
  ...Object.fromEntries(["49f7b46e6e74c22b", "7c92754b6c0adcb7", "661bd7a7528654d6", "0dfc312fcd624161", "b52801a7ae9d9883",
    "0c7d233115301fa0", "03928df41402b1db", "acecbbaa2082d1c8", "68978ea5e533308e", "e566be0cd40031cb", "291c852dda187f4f",
    "0143b4e9d05f3ce0"].map(id => [SSC + id, "pistol"])),
  ...Object.fromEntries(["e4a49454c4714f59", "a96c69d8fa5e4bbf", "4852f2eafdf57de9", "3ec249d7d0ed9187", "f4a12b7b9807a38c",
    "312346c826acb4ec"].map(id => [SSC + id, "smg"])),
  ...Object.fromEntries(["8c21693916c6414e", "97d54bd62ae243a2", "30ce22eb40c87dea", "73e711e5b6289200", "6d7101ae10d0ec6a",
    "68674e6ccab80148", "4b97c36b83aa5c9c", "cc21b84f17be64ef"].map(id => [SSC + id, "rifle"])),
  // Net guns: no printed class; shotgun-class (Rifle/Shotgun/LMG kit, no turret value) — a ruling (wiki Rulings).
  ...Object.fromEntries(["5c91420d38ba8fe9", "2ceebd28aebdec92", "e7e2318aca1f7fa3", "fa350a316edd7814"].map(id => [SSC + id, "shotgun"])),
  [`${SSC}ba6c120670294d28`]: "lmg", [`${SSC}a4d0af9626f3d0d8`]: "lmg",
  [`${SSC}fd1c1235179b846f`]: "mmg", [`${SSC}bffc33a167677e01`]: "hmg",
  [`${SSC}ac7ef452841cfb96`]: "manPortableLaser", [`${SSC}fc7f24535f735ed7`]: "vindicator", [`${SSC}42c8203310f11056`]: "assaultCannon",
  // Fields of Fire.
  ...Object.fromEntries(["e87804d63be05ac2", "408047a0e8587d6d", "28001523f1129c81"].map(id => [FF + id, "pistol"])),
  ...Object.fromEntries(["7a07345cbd16587a", "203f7e63f6cec07f", "8f599679df2f84cc"].map(id => [FF + id, "smg"])),
  ...Object.fromEntries(["19589db1899d9049", "92260fd9faa31b3e", "116a8d96f07341de", "135a5a95ba5ebe04"].map(id => [FF + id, "rifle"])),
  [`${FF}10601f678f85cd18`]: "shotgun", [`${FF}1f3adef7b4ac8e37`]: "shotgun",
  [`${FF}e61bde7474534809`]: "lmg", [`${FF}df75a48032c3335d`]: "manPortableLaser", [`${FF}9f77b0ad9df3b666`]: "vehicleLaser",
  [`${FF}4e5abaa36f83b6c3`]: "grenadeLauncherPistol", [`${FF}0da02c0493e545c4`]: "grenadeLauncherRifle",
  [`${FF}d6bef98a156df2f6`]: "ballista", [`${FF}23fd23549296f0da`]: "mortar", [`${FF}ebf3c695325eef8a`]: "missileLauncher",
  // Corporate Security Handbook (net guns: the ruling above), Cyberpirates, Neo-Anarchists' Guide.
  [`${CSH}4f5e0eaf37feb584`]: "rifle", [`${CSH}f492fc71f77debb2`]: "rifle", [`${CSH}fa6482f6f6c02431`]: "pistol",
  [`${CSH}972b30dd4703e0f4`]: "shotgun", [`${CSH}5b9edf1101bf2020`]: "shotgun",
  [`${CP}4ba20211d9e06f3e`]: "smg", [`${CP}42f51e029855c200`]: "pistol",
  ...Object.fromEntries(["1650826f1f441079", "df565a6f7cd3a2fe", "bf3fccff73f9ea2d", "07afa3127420643e", "7d2bbbed059f7d93",
    "6084bb57b6f9c0b5", "ede31d2b3dd4ee7b", "ce8283d734fd6267", "4baa710eb10834e1", "8bdd28654020435c"].map(id => [NA + id, "pistol"]))
});
/** The missiles and rockets a missile/rocket mount carries, by source key. */
export const MISSILE_PAYLOADS = Object.freeze(new Set(Object.keys(WEAPON_CLASS).filter(k => WEAPON_CLASS[k] === "payload")));
/** Firearms and heavy weapons that are never mounted: the under-barrel grenade launcher (an accessory), disposable
 *  launchers (FF M79B1 LAW, Arbelast II MAW: single-shot tubes thrown away), and the R2 mines (not missiles or rockets). */
export const NOT_MOUNTABLE = Object.freeze(new Set([CORE + "92a4f1ecb7c5ab6b", FF + "8f96c3dd1fa269e7", FF + "2944e18e934a5c85",
  R2W + "6cf92e912b470915", R2W + "e01b9735f1c3a44b"]));

/** A weapon item's class (`WEAPON_CLASSES` row with its `key`), or null when this part can't mount it. */
export function weaponClassOf(item) {
  const k = WEAPON_CLASS[sourceKey(item)];
  return k ? { key: k, ...WEAPON_CLASSES[k] } : null;
}
/** A mount item's spec (`R2_MOUNTS` row), or null. */
export const mountOf = (item) => (item?.type === "vehicle_mod" ? R2_MOUNTS[sourceKey(item)] ?? null : null);
/** The conversion kit a weapon needs on a mount (its source key), or null. */
export function kitFor(mount, cls) {
  return mount?.kit && cls?.kit ? CONVERSION_KITS[cls.kit] : null;
}

/** Why `cls` can't go on `mount` alongside `others` (the classes already there), or "" if it can (p.131–135). */
export function fitProblem(mount, cls, others = []) {
  if (!mount) return "that isn't a weapon mount";
  if (!cls) return "this weapon can't be mounted here yet";
  if (mount.kind === "missile") return cls.payload ? "" : "a missile/rocket mount carries missiles and rockets, not guns (p.133)";
  if (cls.payload) return "a missile or rocket goes on a missile/rocket mount (p.133)";
  if (mount.kind === "turret") {
    if (cls.wv == null) return "the Weapon Values Table gives it no value, so it can't go in a turret (p.135)";
    const used = others.reduce((t, c) => t + (c?.wv ?? 0), 0);   // an unclassed neighbour counts 0 (reported on its own)
    if (used + cls.wv > mount.wv) return `the turret holds Weapon Value ${mount.wv}; this would make ${used + cls.wv} (p.135)`;
    return "";
  }
  if (others.length) return `a ${mount.kind === "fixed" ? "fixed mount" : `${mount.kind} mount`} holds one weapon`;
  if (mount.kind === "ring") return cls.mph || cls.key === "lmg" ? "" : "a ring mount takes a man-portable heavy weapon or an LMG (p.134)";
  if (mount.point === "firmpoint" && cls.point !== "firmpoint")
    return "heavy weapons and vehicle weapons go on hardpoints (p.131)";
  return "";   // a hardpoint takes a firmpoint weapon too (a ruling: the book never refuses one)
}

const finiteNonNeg = (v) => typeof v === "number" && Number.isFinite(v) && v >= 0;
/** Vehicle types that fly (p.133 "aircraft and helicopters"): zeppelins and blimps are "aircraft" (vehicleTypeFor). */
const AIRCRAFT = new Set(["aircraft", "rotor", "vectored_thrust"]);
/** A payload already fired: Foundry's launch spends `ammo.current` to 0 and keeps the item. It counts for nothing. */
const spent = (w) => WEAPON_CLASS[sourceKey(w)] === "payload" && !(Number(w.system?.ammo?.current) > 0);
/** Factory and removed mods are in a catalog vehicle's printed figures / gone (as vehicleCapacity). */
const installed = (m) => !["factory", "removed"].includes(m?.system?.custom?.state ?? "");

/**
 * The live payloads on each missile mount: `[{ mount, spec, factory, payloads }]`. `items` as mountProblems. Removed
 * mounts are gone; factory ones are kept and flagged (their CF and Signature are printed, their missiles are not).
 */
function missileRacks(items) {
  const id = (i) => i._id ?? i.id;
  return items.filter(m => mountOf(m)?.kind === "missile" && m.system?.custom?.state !== "removed").map(m => ({ mount: m, spec: mountOf(m),
    factory: m.system?.custom?.state === "factory",
    payloads: items.filter(w => w.type === "weapon" && w.flags?.sr2e?.mountId === id(m) && !spent(w)) }));
}

/**
 * The ONE check of a vehicle's mounted weapons (plan 0.3), from its items (`{ _id|id, type, name, system, flags,
 * _stats }`): each weapon flagged `flags.sr2e.mountId` names a mount on the vehicle, fits it, has a known weight on a
 * fixed mount, and has exactly its kit (a design mod flagged `flags.sr2e.kitFor` = the weapon's id); no kit is
 * orphaned or of the wrong class. `ctx` = `{ vehicleType, body, civilian }` adds the missile-mount capacity rules
 * (p.133); without it they are skipped. `[{ code, msg, page }]`.
 */
export function mountProblems(items = [], ctx = null) {
  const out = [], id = (i) => i._id ?? i.id;
  const p = (code, msg, page = "p.131") => out.push({ code, msg, page });
  const byId = new Map(items.map(i => [id(i), i]));
  const weapons = items.filter(i => i.type === "weapon" && i.flags?.sr2e?.mountId && !spent(i));
  const onMount = new Map();
  for (const w of weapons) {
    const m = byId.get(w.flags.sr2e.mountId), mount = mountOf(m);
    if (!mount) { p("mountMissing", `${w.name} is on a mount the vehicle doesn't have.`); continue; }
    const cls = weaponClassOf(w), there = onMount.get(id(m)) ?? [];
    const why = fitProblem(mount, cls, there.map(x => x.cls));
    if (why) p("mountFit", `${w.name} on ${m.name}: ${why}.`, mount.kind === "turret" ? "p.135" : mount.kind === "missile" ? "p.133" : "p.131");
    there.push({ w, cls }); onMount.set(id(m), there);
    if (["fixed", "missile"].includes(mount.kind) && !finiteNonNeg(w.system?.weight))
      p("weaponWeight", `${w.name}'s weight isn't known, so its mount's Load can't be counted.`, mount.kind === "missile" ? "p.133" : "p.132");
    const need = kitFor(mount, cls), kits = items.filter(k => k.type === "vehicle_mod" && k.flags?.sr2e?.kitFor === id(w));
    if (need && kits.length !== 1) p("kitMissing", `${w.name} needs one ${kitName(need)} on ${m.name} (p.131).`);
    else if (need && sourceKey(kits[0]) !== need) p("kitClass", `${w.name} needs a ${kitName(need)}, not ${kits[0].name}.`);
    else if (!need && kits.length) p("kitExtra", `${w.name} needs no conversion kit there.`);
  }
  // A kit installed in DESIGN must convert a mounted weapon (code review r1 #5); a kit bought later as a customization
  // and never linked is the owner's business. Kits and mounts may be design mods or customizations: both are installed.
  for (const k of items.filter(k => k.type === "vehicle_mod" && (k.flags?.sr2e?.kitFor || (k.flags?.sr2e?.designMod && KIT_KEYS.has(sourceKey(k)))))) {
    if (!k.flags.sr2e.kitFor) { p("kitOrphan", `${k.name} converts no mounted weapon.`); continue; }
    const w = byId.get(k.flags.sr2e.kitFor);
    if (!w || w.type !== "weapon" || !w.flags?.sr2e?.mountId) p("kitOrphan", `${k.name} converts a weapon that isn't mounted.`);
    if (!KIT_KEYS.has(sourceKey(k))) p("kitNotKit", `${k.name} isn't a Firearm Conversion Kit.`);
  }
  if (ctx) out.push(...missileCapacityProblems(items, ctx));
  return out;
}

/** p.133's capacity rules for missile/rocket mounts, in the vehicle's context `{ vehicleType, body, civilian }`. */
function missileCapacityProblems(items, { vehicleType = "", body = 0, civilian = false } = {}) {
  const out = [], p = (code, msg) => out.push({ code, msg, page: "p.133" });
  // Every rack's missiles count (a factory mount's too, code review r1); the internal-mount count is the design's own.
  const racks = missileRacks(items), ext = racks.filter(r => r.spec.external), int = racks.filter(r => !r.spec.external && !r.factory);
  const b = Math.max(0, Math.floor(Number(body) || 0));
  if (AIRCRAFT.has(vehicleType)) {
    for (const r of ext) {
      const kg = r.payloads.reduce((t, w) => t + (finiteNonNeg(w.system?.weight) ? w.system.weight : 0), 0);
      if (kg > 300) p("missileMountKg", `${r.mount.name} carries ${kg} kg; an aircraft mount carries up to 300 kg of missiles or rockets.`);
    }
    if (int.length > Math.floor(b / 2)) p("missileInternalCount", `An aircraft can have ${Math.floor(b / 2)} internal missile/rocket mounts (half its Body ${b}); this one has ${int.length}.`);
  } else {
    const n = ext.reduce((t, r) => t + r.payloads.length, 0);
    if (n > b) p("missileExternalCount", `External mounts carry ${n} missiles or rockets; a Body ${b} vehicle carries ${b} this way.`);
    if (civilian && ext.some(r => !r.factory) && !items.some(m => m.type === "vehicle_mod" && installed(m) && sourceKey(m) === ROLL_BARS))
      p("missileRollBars", "A civilian vehicle armed with external missiles or rockets must also have roll bars.");
  }
  return out;
}

const kitName = (key) => R2_KIT_NAMES[key] ?? "conversion kit";
const R2_KIT_NAMES = { [CONVERSION_KITS.pistol]: "Firearm Conversion Kit (Pistol)", [CONVERSION_KITS.smg]: "Firearm Conversion Kit (SMG)",
  [CONVERSION_KITS.rifle]: "Firearm Conversion Kit (Rifle/Shotgun/LMG)", [CONVERSION_KITS.heavy]: "Firearm Conversion Kit (Heavy Weapon)" };

/**
 * What the mounted weapons use, transiently (never stored): `load` = the weight on fixed mounts ("10 kg, plus weapon's
 * weight", p.132) and of the live missiles and rockets on missile mounts (p.133); `cf` = 3 CF per started pair of
 * live payloads on ALL internal missile mounts ("For every 3 CF, a vehicle can carry 2", p.133; the mounts' own 2 CF
 * of actuators is their item data); `signature` = the external missile mounts' change (p.133: −1 once on a ground
 * vehicle, −1 per two mounts on an aircraft). Fixed mounts' −1 Signature is their own item effect, not counted here.
 * Factory and removed missile mounts are excluded from `cf` and `signature` (a catalog vehicle's printed figures hold
 * them), never from `load` (a weapon's weight is never printed). Unknown weights count 0; mountProblems reports them.
 */
export function mountUse(items = [], { vehicleType = "" } = {}) {
  const byId = new Map(items.map(i => [i._id ?? i.id, i]));
  let load = 0;
  for (const w of items.filter(i => i.type === "weapon" && i.flags?.sr2e?.mountId && !spent(i))) {
    const kind = mountOf(byId.get(w.flags.sr2e.mountId))?.kind;   // any mount: a weapon's weight is never printed
    if ((kind === "fixed" || kind === "missile") && finiteNonNeg(w.system?.weight)) load += w.system.weight;
  }
  const racks = missileRacks(items).filter(r => !r.factory), ext = racks.filter(r => r.spec.external).length;
  const internal = racks.filter(r => !r.spec.external).reduce((t, r) => t + r.payloads.length, 0);
  const signature = !ext ? 0 : AIRCRAFT.has(vehicleType) ? -Math.floor(ext / 2) : -1;
  return { load, cf: 3 * Math.ceil(internal / 2), signature };
}

/** Whether a design mod item may be removed on its own: not an occupied mount, not a kit whose weapon is mounted. */
export function removalProblem(items, modId) {
  const m = items.find(i => (i._id ?? i.id) === modId);
  if (!m) return "";
  if (mountOf(m) && items.some(w => w.type === "weapon" && w.flags?.sr2e?.mountId === modId)) return `${m.name} holds weapons: unmount them first.`;
  const w = m.flags?.sr2e?.kitFor && items.find(i => (i._id ?? i.id) === m.flags.sr2e.kitFor);
  if (w && w.flags?.sr2e?.mountId) return `${m.name} converts ${w.name}: it goes when the weapon is unmounted.`;
  return "";
}
