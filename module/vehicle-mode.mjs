import { qualityEffects } from "./rules/vehicle-design.mjs";
/**
 * Is the world on the Rigger 2 vehicle ruleset (docs/archive/plans/PLAN-vehicles-phase2.md Part 2)? Its own tiny module, like
 * vr2-mode.mjs: data models read it. try/catch: data prep can run before settings are registered.
 */
export function isRigger2() {
  try { return game.settings.get("sr2e", "vehicleRuleset") === "rigger2"; } catch (e) { return false; }
}

/**
 * Rigger 2's optional advanced rules (p.81–90; docs/archive/plans/PLAN-vehicles-phase2.md Part 6): each has its own world setting,
 * read here and false unless the world is on Rigger 2. Every mutation handler re-checks its own gate.
 */
export const R2_OPTIONS = {
  r2Fuel: { name: "Rigger 2: variable fuel consumption", hint: "Optional rule (Rigger 2 p.81–83): vehicles track their fuel — travel, chases and drones' idle time burn it by the Economy Rating Table; running dry coasts the vehicle to a stop (aircraft: a Crash Test)." },
  r2FlightFuel: { name: "Rigger 2: aircraft maneuver fuel", hint: "Optional rule (Rigger 2 p.82): STOL, VSTOL and VTOL takeoffs and landings use fuel by the Flight Maneuvers Table." },
  r2Subsystems: { name: "Rigger 2: subsystem damage", hint: "Optional rule (Rigger 2 p.85–87): Moderate or worse damage from one source may damage the vehicle's subsystems (electronics, controls, accessories, weapons, engine, chassis)." },
  r2FuelGrades: { name: "Rigger 2: fuel grades", hint: "Optional rule (Rigger 2 p.83): cheap, premium or custom fuel changes a vehicle's Acceleration, Economy and Maintenance." },
  r2Footprint: { name: "Rigger 2: Footprint", hint: "Optional rule (Rigger 2 p.87–88): a vehicle's transmitters (radios, RC decks, sensors, ECM) make it easier to target: total Flux ÷ 10 comes off the TN of tests against its Signature; a rigger can reduce it with Electronic Warfare Tests." },
  r2HotMike: { name: "Rigger 2: hot mike jamming", hint: "Optional rule (Rigger 2 p.90): a deck with no ECM suite can jam a remote control network with the deck itself, at +2 to the MIJI Test's target number." },
  r2MultiChannelMiji: { name: "Rigger 2: MIJI on multiple channels", hint: "Optional rule (Rigger 2 p.90): an intruder who has intercepted two or three channels can MIJI them all with one test (one MIJI type), at +3 target number per extra channel." },
  r2BarrageJamming: { name: "Rigger 2: barrage jamming", hint: "Optional rule (Rigger 2 p.90): an ECM suite jams every channel of the chosen remote control networks in range at once (1 box per 3 Flux, no Interception Test); the jammer's Signature drops 1 per 2 Flux (not below 2) while it jams." },
  r2Preprogrammed: { name: "Rigger 2: pre-programmed drone commands", hint: "Optional rule (Rigger 2 p.89): a deck with Storage Memory holds commands programmed before the run (Non-Matrix Programming vs the GM's TN, no higher than the deck's rating); running one is a Free Action with no Comprehension Test." },
  r2BreakLock: { name: "Rigger 2: breaking missile-target lock", hint: "Optional rule (Rigger 2 p.88): before a missile strikes, the targeted vehicle's controller may make a Hide Test; successes at least the missile's Intelligence (+2 per earlier attempt) break the lock and the missile misses." },
  r2CrdServer: { name: "Rigger 2: server system for CRDs", hint: "Optional rule (Rigger 2 p.89–90): a cranial remote deck can run its network through a conventional deck (the server): the server's Flux and range, the lower rating, either deck's accessories, one drone fewer; out of the server's range the CRD is dumped." },
  r2BackupChannels: { name: "Rigger 2: back-up channels", hint: "Optional rule (Rigger 2 p.89): a rigger can close one of a network's three channels and carry its functions on another: actions on both take +2; an intruder locating that busy carrier takes −1." },
  r2PartialMiji: { name: "Rigger 2: partial MIJI", hint: "Optional rule (Rigger 2 p.90): with the target deck out of range, an intruder can still intercept and MIJI the network's drones that are within range; only those drones are affected, and a drone leaving the range is free." },
  r2ExtendedMissiles: { name: "Rigger 2: extended-range missiles", hint: "Optional rule (Rigger 2 p.89): a guided missile launched at a chase target more than 2 km away flies in the chase (Handling 4, Intelligence for its tests, 1,000 m/turn, 5,000 against aircraft) and strikes when its Ram lands." },
  r2QualityFactors: { name: "Rigger 2: Quality Factors", hint: "Optional rule (Rigger 2 p.84–85): vehicle Quality Factors in design, with their Maintenance, Stress, Build/Repair and collision effects and a prototype's hidden Stress." }
};
/** The vehicle's Quality Factor effects (6a.3) while the option is on; neutral otherwise (saved designs stay valid). */
export function vehicleQuality(vehicle) {
  return qualityEffects(r2Option("r2QualityFactors") ? vehicle?.system?.design?.choices?.quality ?? {} : {});
}

export function r2Option(key) {
  if (!isRigger2()) return false;
  try { return !!game.settings.get("sr2e", key); } catch (e) { return false; }
}
export function registerR2Options() {
  for (const [key, o] of Object.entries(R2_OPTIONS))
    game.settings.register("sr2e", key, { name: o.name, hint: o.hint, scope: "world", config: true, type: Boolean, default: false, requiresReload: true });
}
