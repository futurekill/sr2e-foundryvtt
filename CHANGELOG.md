# Changelog

## Unreleased

### Changed
- Rechecked on Foundry v14 (14.369) with Calendaria 1.4.13, 3ds-atlas 1.7.7 and Token Magic FX 0.8.4: no system change
  was needed. Three Quench tests that assumed v13 behaviour now run on both. The wiki has a "Moving to Foundry v14" guide.

## 0.184.1 — 2026-12-18

### Fixed
- **A Combat Turn change can no longer stay stuck silently**, refusing every pool-dice roll with "The Combat Turn is
  changing" for the whole turn (reported in play). When a player's client doesn't answer the GM's pool refresh,
  the GM's client asks again every 4 seconds, up to 5 times, then whispers the GM which player it is waiting for.
  A step that fails is reported to the GM too, and stays resumable.
- Only the active GM runs a Combat Turn change: another GM's **Next Round** or **Begin Combat** is handed to it.

### Added
- A **Resume round change** button at the top of the combat tracker (GM only) whenever a Combat Turn change is
  unfinished, in any encounter; a GM loading the world is told about any such encounter.
- The refusal message names the waiting step, and the browser console logs which encounter holds the lock.

## 0.184.0 — 2026-12-18

### Added
- **Luck roll** (table house rule): a dice icon next to Karma Pool in the character sheet header rolls the
  character's Karma Pool rating in dice against a target number the table names. It spends no Karma and takes no
  wound or other character modifiers.

## 0.183.2 — 2026-12-18

### Fixed
- **IC crash at ten boxes under the core rules** (p.179: "ten boxes" crash a persona or IC). The IC's Condition
  Monitor was Rating × 2, which no page prints, so a Rating 3 IC crashed after six boxes.

## 0.183.1 — 2026-12-14

### Fixed
- **Spurs did the wrong damage.** Spurs and Retractable Spurs did (Str+2)M and (Str+2)L; the core melee table (p.101)
  prints **(Str)M** for both. The Cybertechnology module's spurs, and its oral spur ("treat as a cyberspur"), are fixed
  in its own release.
- **Spurs and hand razors rolled Armed Combat.** Unarmed Combat governs implant weapons (core p.70).
- **Defending in melee with a weapon always rolled Armed Combat.** It now rolls the weapon's own skill, as its attack
  does: a spur, hand razor or hand blade defends with Unarmed Combat.
- Copies already in a world are corrected when it loads, field by field, only while a field still holds the old value:
  a GM's edit stays.

## 0.183.0 — 2026-12-12

### Added
- **Gear can have a rating table** (one price per rating), as rated cyberware has. The Buy dialog asks for the rating,
  and changing it on a bought item charges or refunds the difference. Used by the Neo-Anarchists' Guide module 0.5.0.

### Removed
- **Fake SIN and Fake License.** They cited core p.249, which prints neither; no page of the core book does. A false
  identity is now the **Forged Credstick and ID (Fake SIN)** in the Neo-Anarchists' Guide module (p.103), priced by its
  Rating. No book on hand prints a price for a fake license. Copies already on a character stay, with their picture.

## 0.182.1 — 2026-12-12

### Fixed
- **A Friend For Life was free at creation.** The creation budget now charges 10,000¥ to raise a contact to Level 3
  (Shadowrun Companion p.62: 3,000¥ + 7,000¥). It uses one of the two free contacts; with none left, the contact itself
  costs 5,000¥ more. A character still in creation with a Friend For Life shows more Resources spent.

## 0.182.0 — 2026-12-10

### Added
- **Spell category foci** (core p.137; reported by a chargen player). New **Spell Category Focus** in SR2E Magical Foci
  (the price list's "Spell Type Focus": Force × 75,000¥, 5/48 hrs, bonding 3 × Force). Choose its category (combat,
  detection, health, illusion or manipulation) on the focus; bonding fixes it. Its dice go to the casting and Drain
  tests of every spell of that category, from one budget with the same refresh as a specific focus. A combat focus
  also offers its dice in the **Resist Spell** window against an enemy combat spell, never as Spell Defense dice; for
  other categories the GM adds them by hand (wiki Rulings). An interrupted resistance keeps a record of the focus dice
  it spent, and the GM's **Mark resolved** lists them.

### Changed
- The core **Spell Focus** is now named **Specific Spell Focus**, as on the price list; its stored price is 45,000¥.
- A carried focus keeps the subtype it came with (it sets its price and bonding cost). On a focus that no one carries,
  changing the subtype or Force re-derives the bonding cost. The focus warnings now say "no category chosen" for a
  category focus.
- Casting and resisting share one focus budget queue, so the two can't spend the same focus dice.

### Fixed
- **Copies of the Grimoire module's Spell Category Focus** (matched by their compendium source) become category foci
  at 75,000¥ per Force with a 3 × Force bonding cost; they acted as specific foci at 0¥. Choose their category again.

## 0.181.2 — 2026-12-04

### Fixed
- **A damaged vehicle's Indirect Fire and area-effect tests ignored its damage** (Rigger 2 p.49: the damage modifier
  applies to all tests that involve the vehicle). The vehicle that spots, or the vehicle whose weapon fires an
  area-effect attack, now adds its damage TN.

## 0.181.1 — 2026-12-04

### Fixed
- **Rigger zombies** (Rigger 2 p.18): under the Rigger 2 vehicle ruleset, a cybermantic character with a vehicle
  control rig now sees Lost in the Details at Perception TN 4+ and the IMS after 2 failed Willpower Tests (not TN 5+
  and 5 failures). The Cybermancy panel also shows the IMS count now.

## 0.181.0 — 2026-12-04

### Added
- **Drone autosofts** (Rigger 2 p.99–100; needs Rigger 2 module 0.14.0). TAPS Sharpshooter adds its Rating to a
  drone's own Gunnery dice: weapon fire, Indirect Fire and area-effect attacks (not when its rigger fires it as the
  primary). IPA ClearSight adds its Rating to Perception Tests made with the drone, and a rigger jacked in may add it
  to their Intelligence (capped at that Intelligence), never on a combat-related test. A damaged autosoft loses
  Rating like any device; a removed or unfinished one gives nothing. New **Perception Test** button in the Sensors
  window, for a drone or for the rigger jacked into the vehicle (the vehicle's damage modifier applies).
- A new design restriction, `droneOnly`.

### Fixed
- **A drone on its own couldn't Relocate in a chase** (R2 p.67): the panel now offers it, and it rolls its Pilot as
  itself, not its operator's Intelligence.
- **A drone on its own couldn't make an Indirect Fire Test**; it now rolls it itself (Pilot + TAPS). A selected drone's
  area-effect attack goes to its rigger when it's the primary, else to the drone (Pilot, no Combat Pool); a captain's
  operator may roll it without owning the drone.
- A Workshop-designed flying drone (rotor or vectored thrust) now counts as a drone in the Customize window.

## 0.180.1 — 2026-12-03

### Fixed
- **The Workshop's Signature tile** with external missile mounts now reads "1 → 0" (a tooltip explains it), not a long
  line that wrapped in the small box.

## 0.180.0 — 2026-12-03

### Added
- **Other books' weapons on Rigger 2 mounts** (R2 p.131–135): the firearms and heavy weapons of the Street Samurai
  Catalog, Fields of Fire, Corporate Security Handbook, Cyberpirates and Neo-Anarchists' Guide now have a mount class,
  so the Workshop and the chargen app put them on fixed mounts, pintles, rings and turrets with the right conversion
  kit. New classes from the Weapon Values Table: the GE Vindicator (2, Heavy kit), the Ares FireLance vehicle laser
  (3, no kit, p.131), the Ballista launcher and the M-12 mortar (4), man-portable lasers (no turret value), grenade
  launchers (Mini-6 pistol kit, MGL-12 rifle kit). Disposable launchers (M79B1 LAW, Arbelast II) can't be mounted.
- **Missile/rocket mounts in design** (R2 p.133): with Rigger 2 0.13.0 the External and Internal Missile/Rocket Mounts
  can be designed in. They carry missiles and rockets (core, SSC SAM, Rigger 2 missiles; one item per missile) and
  nothing else. Ground vehicles carry up to Body missiles on external mounts and −1 Signature; an aircraft mount
  carries up to 300 kg, −1 Signature per two mounts; internal mounts take 3 CF per 2 missiles (for the whole vehicle)
  and an aircraft takes up to half its Body of them; a civilian ground vehicle needs Roll Bars. A fired missile counts
  for nothing. The Signature change is applied to the vehicle's effective stats (not to factory mounts).

### Changed
- **A design with weapon mounts takes the security- or military-grade Mark-Up multiplier** (R2 p.131). A saved design
  with mounts and neither multiplier now shows a problem and can't be saved again until one is set; its price rises.

## 0.179.1 — 2026-12-03

### Changed
- **Configure Settings groups the system's 66 settings under headings:** Display, Dice and combat, Effects and sound,
  Characters and money, Cyberware and bioware, Magic and spirits, Healing and drugs on the calendar, Matrix, and
  Vehicles (Rigger 2). No setting changes or moves to another menu; the Filter box hides a heading with its rows.

## 0.179.0 — 2026-12-03

### Added
- **Full theme skins (new client setting "Theme style").** *Colours only* keeps today's look and stays the default.
  *Full skin* gives Default (Neon Noir), Street Samurai, Decker, Mage and Rigger their own fonts and restyles the right
  sidebar, the chat log (and the chat popout), the SR2E chat cards — dice, results, Karma buttons — and the sheets'
  type, as in the approved samples. Each player picks for themself. Terminal is not changed. Foundry's own windows and
  dialogs, the phone companion, and cards with their own inline colours keep their look. The fonts (OFL, unmodified)
  ship in `assets/fonts/` with their licences (`assets/fonts/FONTS.md`); Street Samurai uses Foundry's own Modesto
  Condensed, which may not be redistributed.
- A contrast test checks every skin colour pair, every die state included, against WCAG AA (4.5:1).

### Fixed
- **The Critical Glitch card no longer flashes for players who ask for reduced motion** (OS setting).
- **Picking Default after the old "Terminal Theme" toggle no longer switches back to Terminal on reload:** the legacy
  toggle is now cleared after it is migrated.

## 0.178.2 — 2026-12-03

### Changed
- **Cyberware compendium: the four cyberlimb options sit in their own Limb Options folder** under Cyberlimbs, next to
  Arms and Legs (Headware and Bodyware were already split).

## 0.178.1 — 2026-12-03

### Added
- **Mist and Storm spirits have their own portraits** (three each, core p.234–235). A summoned Mist or Storm spirit
  picks one at random, as the other domains do; before, both fell back to the default portrait. A new test checks
  that every counted portrait file exists.

## 0.178.0 — 2026-12-03

### Changed — one Karma writer (docs/archive/plans/PLAN-karma-writer.md)
- **Every Karma Pool spend is now written by the active GM**, in one queue for the whole world: card rerolls, Avoid
  Disaster, bought successes, Karma dice, refreshes and the Team Karma Pool. Two spends that both see your last point
  can no longer both land. A GM must be connected to spend Karma (as for vehicle damage).
- **Karma dice are paid before the roll**, not after it.
- **A test that decides something is closed first, then read.** A Driving Test, a spell or Net resistance, an astral
  or Matrix attack, a Matrix maneuver, a vehicle ram, Missile Parry, a missile miss, a second-hand cyberware failure,
  a treatment, a programming period and the other resolvers read the test's FINAL successes when they close it: a
  Karma spend either lands before the close (and counts) or is refused. Before, a spend could land after the result
  was applied, and a Matrix maneuver ignored Karma on the maneuver test. A second Resolve on a Driving Test now resumes
  the stored result (one card, no new Stress) instead of warning.
- **Team Karma Pool** is now stored as its value plus the points drawn this encounter. The sheet shows
  "available / full". The GM macro has a **Refresh** button. Your existing pool is converted at the first load (the
  points characters hold now are counted as drawn).

### Fixed — Karma Pool refresh (core p.191)
- The Karma Pool returns **once per encounter**: at the end of combat and with the Refresh Karma Pool macro. A combat
  action or round refresh (Combat Pool, Magic Pool…) and the sheet's **Reset Pools** button no longer give back spent
  Karma.
- The **Team Karma Pool refreshes each encounter** too (p.191): points drawn and not used return to it; a drawn point
  that bought a success is gone. It refreshes at the end of combat and from the macros.

## 0.177.0 — 2026-12-03

### Added — decking implants (Shadowtech p.49, p.52; VR2.0 p.18–19; docs/PLAN-math-spu-hacking-pool.md)
- **Encephalon Intelligence**: Level 1/2/3/4 gives +1/+1/+2/+2 Intelligence (it can raise Reaction, and it counts for
  the VR2.0 Hacking Pool). It shows in the Intelligence tooltip.
- **Task Pool under VR2.0** too (it was Rigger 2 only).
- **Computer chip with an encephalon (VR2.0)**: a Computer activesoft runs without skillwires. When its rating is at
  least your own Computer skill (or you have none), the encephalon's Task dice move into the Hacking Pool (only when
  your deck has an MPCP). Dice you already spent stay spent when they move.
- **Math SPU**: its rating in dice on Mathematics tests; half its rating on Technical, B/R and science skill tests
  (Biology, Physical Sciences, Psychology, Sociology); half its rating in the Hacking Pool.
- **Setting "VR2.0 multiple improvements"** (optional rule, p.19): only the largest cyberware or magic Intelligence
  bonus (or the Math SPU's half) counts for the Hacking Pool.
- Every Matrix test now reads a chipped Computer skill (Hog Purge, Relocate, Poison, System Operations, scans and
  others), also when you have no Computer skill of your own.

### Fixed
- The system's **Encephalon** cited "SR2E p.248" and promised Initiative dice. It now has the Shadowtech p.49 /
  Cybertechnology p.94 levels, Essence and prices.
- Slotting a vehicle activesoft run by an encephalon (Rigger 2, no skillwires) was refused by the sheet.
- The chase window labelled an extended-range missile and a classless drone "no class (drone: Part 5)" (a
  developer note). A missile now reads "guided missile (p.89)" with no warning; a drone reads "no class: 0 Vehicle
  Points".

## 0.176.1 — 2026-12-03

### Fixed
- **Players' actions that the GM's client writes now reach the GM.** The system manifest was missing `"socket": true`
  (removed as "unused" in an early version), so Foundry dropped every player → GM message. Players saw "GM didn't
  answer" after 30 seconds, or nothing at all: vehicle control and damage, Driving Tests, the chase, remote-control
  decks and the other Rigger 2 operations, and Team Karma changes. GM clients were not affected, which is why tests
  (run as the GM) never showed it. **The GM must restart the Foundry server (or relaunch the world) after updating** —
  Foundry reads this flag only at launch.

## 0.176.0 — 2026-12-02

### Added — Rigger 2 advanced options, Part 6b continued (R2 p.88–90; docs/archive/plans/PLAN-vehicles-phase2.md)
- **Partial MIJI** (setting "Rigger 2: partial MIJI", p.90): when another network's deck is out of your device's
  range but some of its drones are in range, you can still intercept it and run meaconing, intrusion or jamming. Only
  the drones in range are affected: their own tests take the degradation, a channel filled to 10 is lost for them
  alone (meaconing or intrusion then lets you command those drones), and a rigger jumped into one of them can be
  dumped. The owner's deck panel lists each partial operation with **Regenerate** and **Reconnect**. A drone that
  leaves your range is free of it. **Interference** works the same way: only the drones in range are fought over, and
  each drone whose system channel reaches 10 passes to the winner's network — until it leaves the winner's range,
  when it goes back to its own network.
- **Extended-range missiles** (setting "Rigger 2: extended-range missiles", p.89): a guided missile launched at a target
  in the combat's chase more than 2 km away flies in the chase instead of striking at Phase 0: Handling 4, Initiative =
  Intelligence + 2D6, its Intelligence for every test, no pools, a fixed 1,000 m per Turn (5,000 against an aircraft).
  Its closing test moves its whole Turn at once; it may Ram once that Turn's movement left covers the distance. A
  landed Ram is the hit: the warhead's damage, staged by the Ram test. A broken lock, a cancel or the hit removes the
  missile from play. **Breaking the lock** works on every Turn of its flight.

### Fixed
- A resumed missile attack (a Phase 0 test posted before a reload) no longer asks the gunner for a passenger-limit
  decision: it is not a new action.

### Changed
- MIJI now needs the target deck within your device's range (p.69, p.90: a network "is susceptible to MIJI only
  when its remote control deck is within the range of the intruder's electronic device"); an unknown distance still
  counts as in range.

## 0.175.0 — 2026-12-02

### Added — Rigger 2 advanced options, Part 6b (R2 p.87–90; docs/archive/plans/PLAN-vehicles-phase2.md)
- **Footprint** (setting "Rigger 2: Footprint", p.87–88): a vehicle's active radios, RC decks, sensors and ECM
  (total Flux ÷ 10, rounded) come off the TN of Sensor Tests and sensor-enhanced gunnery against its Signature. The
  sensor panel shows it and offers **Reduce Footprint** (Electronic Warfare Test vs Footprint + 4, +2 per later
  attempt; each success −1 Flux, all 1s doubles it). Reductions apply to the LIVE transmitters and last until the GM
  clears them (ruling R6-6).
- **Hot mike jamming** (setting "Rigger 2: hot mike jamming", p.90): a deck with no ECM suite can jam an RC network
  with the deck itself — the deck's Flux for dice, its rating in place of the ECM's for the defender's TN, +2 to the
  intruder's TN.
- **MIJI on multiple channels** (setting "Rigger 2: MIJI on multiple channels", p.90): the deck panel's MIJI dialog
  offers every combination of intercepted channels; one test (one MIJI type) at +3 TN per extra channel, and the
  result lands on each channel.
- **Barrage jamming** (setting "Rigger 2: barrage jamming", p.90): from the Sensors panel, a vehicle with its ECM on
  jams every channel of the networks the rigger chooses at once — no Interception Test, ⌊Flux ÷ 3⌋ boxes on each
  channel, range = the standard range ÷ 20 (ruling R6-2). While it keeps jamming, its Signature drops 1 per 2 Flux
  used, not below 2; the reduction past 2 cancels ECM and ED raises against it. Switching the ECM off, or **Stop**,
  ends it.
- **Pre-programmed drone commands** (setting "Rigger 2: pre-programmed drone commands", p.89): with Storage Memory on
  the deck, the deck panel lists programs. The rigger proposes a command, the GM sets its target number (no higher
  than the deck's rating), and a Non-Matrix Programming Test reserves (TN² × 100) ÷ successes Mp and takes TN ÷
  successes hours (0 successes: no program). The GM marks it ready; **Run** (a Free Action) makes it the chosen
  drones' standing order with no Comprehension Test.
- **Breaking missile-target lock** (setting "Rigger 2: breaking missile-target lock", p.88): a missile's launch card
  offers **Break the lock** to the targeted vehicle's controller before Phase 0: a Hide Test (the chase's Hiding TN and
  driver dice; outside a chase, equal Maneuver Scores and normal terrain) needing successes at least the missile's
  Intelligence, +2 per earlier attempt rolled on that launch. A broken lock: the missile misses. Phase 0 waits for an
  attempt still to be rolled (the GM can void one).
- **Server system for CRDs** (setting "Rigger 2: server system for CRDs", p.89–90): a cranial remote deck's panel
  offers **Use a server…** — a conventional deck becomes its server. The network then has the lower of the two
  ratings, the server's Flux and range (centred on the server), either deck's accessories, and one subscriber and one
  affiliation fewer; the server runs no network of its own. When the CRD's rigger leaves the server's range, every
  drone is out of reach and a jumped-in rigger is dumped.
- **Back-up channels** (setting "Rigger 2: back-up channels", p.89): the deck panel's **Back-up channel…** closes one
  channel and carries its functions on another (one move at most). Actions on both channels take +2; an intruder
  naming that busy carrier in an Interception Test takes −1. Interception, MIJI, degradation, carrier loss and
  interference act on the physical carrier; the closed channel's own monitor and carrier wait unchanged until the
  move ends.

## 0.174.0 — 2026-11-27

### Added — the security rigger (Rigger 2 p.77–80; Part 5d, docs/archive/plans/PLAN-vehicles-phase2.md)
- A **CCSS** item type (closed-circuit simsense security system): Technical Rating, Vigilance Code, encryption,
  components (rooms, corridor sections, device groups with their devices). It is its own hardwired remote-control deck,
  so no interception or MIJI reaches it. **Needs a Foundry server restart** (a new item type).
- The security rigger: **assuming the body** = Karma Pool only; **Control a Room** (under 100 m² / corridor under 25 m)
  returns the pools; the GM's secret **Rigger Perception Test** (the p.78 table).
- **Accessing a security system** from an intruder's deck panel: tap a dataline, defeat encryption, adjust to
  protocols, each vs the Technical Rating needing the Vigilance count; a failed decrypt/protocol test alerts the system.
  The GM marks an open slave port and known protocols.
- **Rigger combat**: its own Initiative order, opposed Willpower Tests, (Willpower)L Stun +1 level per 2 net, Body
  resistance; passing out or disengaging hands over the system. **Decking a rigged system** (Matrix tab → Rigged
  system): steps 1–3, +2 TN, Initiative −2 and no Response Increase dice, a Control Pool of ⌈emulation ÷ 2⌉ per turn,
  non-lethal black IC damage.
- The core Dataline Tap carries its rule flag.

## 0.173.1 — 2026-11-27

### Fixed — stuck claims after a server restart (docs/archive/plans/PLAN-claim-clock.md)
- On Foundry 13 `game.time.serverTime` is the server's UPTIME: it resets on every restart. Every "is this step stuck?"
  check (bleeding ticks, shapeshifter regeneration, doses, bioware results, cybermancy, move-by-wire seizures, an
  interrupted spell resistance, VR2.0 retries) and marker pruning compared ages on that clock, so after a restart a
  claim left by a closed tab could look "in the future" and block its step for hours.
- Ages now use the server's WALL clock: a marker's server-stamped creation time against `serverNow()`, estimated
  from live document stamps on a monotonic clock — never ahead of the server, so a live claim is never taken over
  early; an unknown age is never stuck and never pruned; an actionable decision takes a fresh sample first.
- Retry and takeover keys come from the highest existing attempt (never counts, ages or clocks); a superseded
  cybermancy Apply/Cancel stops before its next write. Move-by-wire and cybermancy records order by the server stamp.
- The two failing `sr2e.shapeshifters` Quench tests pass (they failed whenever the server had been up < 2 minutes).

## 0.173.0 — 2026-11-27

### Added — treating the wounded across players (core p.111–115; docs/archive/plans/PLAN-treatment.md)
- **Treat…** on character and NPC sheets: First Aid by the medic on ANY wounded character on the scene (a list —
  no targeting needed), including another player's runner. The medic rolls Biotech, may spend Karma, then clicks
  **Apply** on the treatment card; the active GM's client heals the patient (a request message, no socket). Each
  card applies once (a receipt on the patient); a wound that changed after the roll, a second medic on the same
  wound, an old wound or an already-treated one is **Refused** with the reason.
- **Ask for treatment** posts a card with a **Treat** button for anyone with Biotech or a medkit.
- Deadly wounds: stabilize; after a failed attempt only **professional help** (a higher Biotech or the GM's "better
  equipped") may try again; a **trauma patch** from the medic's gear gives the patient's own Body test (TN 4 + dermal
  armor + blood filter). The GM can end a stabilization ("Care ends", or **Stabilization ended** with the clock off).
- **Medkits** come from the medic's gear (none → +4). With no Biotech a medkit rolls its 3 dice (ruling). Supplies run
  out on a 1 on 1D6 after a treatment; the item sheet's **Restock** uses one new **Medkit Supplies** (50¥).

### Changed
- **Heal** is now **Recover**: your OWN healing (p.113). "A doctor or clinic is involved" is a professional, not a
  runner's Biotech (wiki Rulings). Organ damage accepts "Under continuous care by a character with Biotech".
- `actor.firstAid(patient, opts)` runs the new flow (roll, Apply, GM applies); `opts.noMedkit` still forces +4.

### Fixed
- Medkit price and stats from the Street Gear list (p.263): 200¥ (was 300¥), weight 3, 2/24 hrs, Street Index 1.5;
  Trauma Patch 4/48 hrs, Street Index 4.

## 0.172.0 — 2026-11-27

### Added — NPC Threat Ratings in play (core p.187)
- NPC sheet: a **Roll Threat dice** box beside Threat Rating (`system.threatDice`, off by default — existing NPCs are
  unchanged). With it on and a Threat Rating above 0, the NPC adds its Threat Rating in dice to every test it rolls,
  shown as a "Threat" run on the card; they never refresh.
- In that mode the NPC uses no standard Dice Pools: Combat, Astral and Magic Pools are 0, and requested or pre-paid
  pool dice are dropped (the card says so). The sheet's Combat Pool line reads "not used — Threat Rating N".
- Threat successes count toward a clean miss like Combat Pool dice (p.91), and like Astral Pool dice in astral combat
  (`cleanMissSuccesses`). Full Defense is offered to such an NPC; its own defence test then rolls without Threat dice
  (wiki Rulings). Initiative is unchanged. An NPC driver's Rigger 2 Driver Points Open Test adds them too.
- `npcThreat(type, system)` in `module/rules/npc-rules.mjs` is the one predicate; `npcDerived` takes `threat` and
  returns `magicPool`. Quench batch `sr2e.npc-threat`.

## 0.171.0 — 2026-11-27

### Added — NPC rules for the chargen app's NPC builder (core p.187, p.68)
- `module/rules/npc-rules.mjs` (pure): the experience formula (+10% per two years to 10 years, then per four years;
  rounded to the nearest, halves up — wiki Rulings), the two Threat Rating helpers (the Skill Success Table, 1 per 100
  Team Karma) and the four Professionalism Ratings with their withdrawal wounds.
- `npcDerived`: an NPC's attributes, Reaction, Initiative dice, Combat and Astral Combat Pools, movement and armor in
  ONE pure function. The NPC data model now calls it (the numbers are unchanged), and the app uses the same function.
- `npcWithEffects`: an NPC's source with its items' transfer effects applied (ADD changes on the kept keys), for readers
  outside Foundry. Quench batch `sr2e.npc-derived` checks both against every contact NPC as Foundry prepares it.
- NPCs get a **Combat Pool bonus** field (0 by default; shown on the NPC sheet with the Combat Pool, which the sheet
  didn't show before). The Professional Rating's name and withdrawal point show as its tooltip.

## 0.170.0 — 2026-11-26

### Added — a vehicle's Street Index (core p.264)
- `vehicleStreetIndex(cost)` in `module/rules/sr2e-rules.mjs`: .75 under 10,000¥, 1 up to 50,000¥, 2 above, as the
  Vehicles table's note prints it. The chargen app prices vehicles bought in play with it; Foundry doesn't use it yet.

## 0.169.0 — 2026-11-26

### Added — weapons on Rigger 2 mounts, as rules (R2 p.131–135)
- `module/rules/vehicle-mounts-r2.mjs` (pure): the 19 designable mount mods (fixed, pintle, ring, turrets) with what
  each holds; the Weapon Values Table; which weapons need a Firearm Conversion Kit; one check of a vehicle's mounted
  weapons (`mountProblems`). A weapon is on a mount when its item has `flags.sr2e.mountId` = the mount item's id; its
  kit is a design mod with `flags.sr2e.kitFor` = the weapon's id. The chargen app's Workshop mounts weapons with it.
- The Vehicle Workshop checks those mounted weapons (a missing kit, a weapon over a turret's Weapon Value…) and
  refuses to remove a mount that holds weapons, or a kit whose weapon is still mounted.
- A weapon on a fixed mount weighs on the vehicle's Load ("plus weapon's weight", p.132), in the Workshop and on the
  vehicle sheet.

### Fixed
- Colt Manhunter weight 2.5 and Ingram Smartgun weight 3 (they were 0; core p.278–279).
- The Workshop keeps each modification's compendium source, so mounts and kits added in Foundry are recognized.

## 0.168.0 — 2026-11-26

### Fixed — a design can't buy a rating below 0 (Rigger 2 p.115–117)
- The Vehicle Workshop let Speed, Acceleration, Load or Cargo be set below the table's start without limit: a Speed of
  −9,925 was a "valid" design priced at 4,000¥. Those ratings now can't end below 0.

### Changed — the Workshop's pure parts in one rules file (for the chargen app)
- `module/rules/vehicle-workshop-rules.mjs` (pure): the blank design, `workshopUpdate`, the vehicle type and chassis art,
  the mod step's rules (`engineMods`, `choiceFor`, `designModProblems`), the effective stats `VehicleData` shows
  (`vehicleEffective`), and `checkChoices`, the shape of a design. The Workshop and the data model use it; nothing else
  changes in play. The chargen app's Workshop (part 2 of its Vehicle Workshop) vendors it.

## 0.167.0 — 2026-11-26

### Added — the core Vehicle Weapons (SR2E p.253, p.265)
- **Autocannon**, **Vehicle Launcher** (printed "Launcher") and **Water Cannon** in the Weapons compendium, at the
  Street Gear values. Ranges and weights the core book doesn't print come from Fields of Fire p.110 (see Rulings).
  The Water Cannon is always full-auto with recoil compensation 10 (no recoil penalty); its knockdown test is the GM's.
- `vehicle-mounts.mjs`: they go on hardpoints, and a mount doesn't double their price (they are built for vehicles).

## 0.166.0 — 2026-11-26

### Added — core vehicle weapon mounts as data (SR2E p.251–253)
- `module/rules/vehicle-mounts.mjs` (pure): each core vehicle's hardpoints and firmpoints as its description prints
  them, which weapons a hardpoint or a firmpoint takes, and the doubled price of a mounted weapon ("Adaptation of a
  weapon for a vehicle mount doubles its cost", p.251). The chargen app's Garage uses it; Foundry play doesn't yet.

## 0.165.0 — 2026-11-25

### Added — an adept's Centering on weapon attacks (Grimoire p.44)
- The attack dialog's Tactics tab has **Center first (Free Action)** for an initiated adept with the Centering
  metamagic. The Centering Test lowers the attack's penalties: the character's own modifiers (wounds, drugs…) AND the
  attack's (recoil, visibility, cover, movement, a called shot, defaulting…), never the range's base target number. A
  bonus (aim, a smartlink) doesn't use up any of it. Combat Skills need **Enhanced Centering (Combat)**; without it a
  notice says so and the attack rolls as usual. Melee attacks too.

## 0.164.3 — 2026-11-25

### Fixed — the core weapons compendium against the book (pages rendered)
An audit of every core weapon against the Equipment Table (SR2E p.254–255), the melee table (p.101) and the Sourcebook
Updates appendix (p.278–279):
- **Ingram Smartgun**: Concealability 5 and 950¥ (it was 3 and 800¥), availability 4/24 hrs, Street Index 1 (p.279).
- **Ares Light Fire 75 → Ares Light Fire 70**: the book prints the Light Fire 70 (Concealability 5, 16 rounds, SA only,
  6L, 475¥, p.278); the "75" was the first scaffold's.
- **Citations**: Colt Manhunter, Mossberg CMDT, Colt M22A2 and HK G12A3Z cite the appendix that prints them
  (p.278–279), not gear-chapter pages they aren't on. Their stats already matched.
- **Removed: H&K VP225, Combat Knife, Baseball Bat.** No book prints them (all text-layer books searched, and all
  twelve scanned books OCR'd page by page); the knife and the bat called themselves "houseruled". Copies already in a
  world or on an actor keep their data. (Wiki Rulings: "Removed: entries no book prints".)
- Every other core firearm, bow, crossbow and thrown weapon matched the page.

## 0.164.2 — 2026-11-25

### Fixed
- **Shots per Combat Phase** (SR2E p.92), in combat: a single-shot weapon "cannot be fired again that Combat Phase",
  and a weapon fires at most twice in semi-auto or burst fire (each a Simple Action). The system allowed any number.
  A refusal says why; "Reset recoil" starts a new phase when the GM needs one. Full auto (a Complex Action the system
  already splits across targets), bows and thrown weapons aren't limited here. Rigger 2 missile and area launches are
  not covered yet.
- An attack whose test was refused (e.g. while the Combat Pool is locked during a round change) no longer counts as a
  shot fired.

## 0.164.1 — 2026-11-25

### Fixed
- **Cover in the ranged attack dialog** (SR2E p.89, rendered): the book has one cover level, **Partial Cover +4**. The
  dialog offered Partial +2, Good +4 and Near-Total +6 — the usual pick was 2 too low, and the other two aren't in the
  book. It now offers None or Partial cover (+4). (An audit of the p.89 and p.101 tables against the page: visibility,
  movement, multiple targets, melee, smartlink/goggles/laser values all match.)

## 0.164.0 — 2026-11-25

### Changed
- **Thrown weapons are ranged attacks** (SR2E p.87: "firearms, projectile weapons, or thrown weapons … in the same
  manner"; p.96). A thrown knife or shuriken now uses the ranged attack dialog and target numbers and posts a ranged
  damage card the target resists; before, it was an opposed melee test. Their ranges are the Weapon Range Table's rows
  (p.88): knife Strength / ×2 / ×3 / ×5, shuriken Strength / ×2 / ×5 / ×7 — before, the grenade table (×3/×5/×10/×20).
  A throw past extreme range is refused before the weapon is used up. A thrown item is no longer offered as a melee
  defence weapon: a knife used in melee is a melee item.
- **Impact armor against bows, crossbows and thrown weapons** (ruling with the GM; the book calls them "Impact
  Projectile Weapons", p.238). Firearms and heavy weapons still meet Ballistic armor.
- Bows and thrown weapons fire single shots only, take no recoil from earlier gunfire, and no smartgun bonus.

### Added
- **Missile Parry and Extended Missile Parry** (Grimoire p.34; CSH p.104): a "Missile Parry" button on a bow's or a
  thrown weapon's damage card. The adept (the target, or a protector with Extended Missile Parry within 3 m) rolls
  Reaction plus Combat Pool dice against 10 − the attack's base range target number; more successes than the attack
  catch it — the card closes with no damage, and Karma can't revive the attack.

## 0.163.2 — 2026-11-25

### Fixed
- **Ranged attacks at medium, long and extreme range were too hard.** The Weapon Range Table gives base target numbers
  4 / 5 / 6 / 9 (SR2E p.88; p.87 says so in words); the system used 4 / 6 / 8 / 10 — +1 too high at medium, +2 at long,
  +1 at extreme — since its first release. Short range was right. The sheet's attack dialog preview reads the same
  corrected table.

## 0.163.1 — 2026-11-25

### Fixed
- **A magician's Centering on a spell counted the cybermancy CDS penalty twice** (Grimoire p.44; Cybertechnology
  p.80): the Centering Test's target number already holds every penalty, but its roll still added CDS's +3. It now adds
  no character modifier again, as the adept's Centering does.

## 0.163.0 — 2026-11-25

### Added
- **Adept Centering on skill tests** (Grimoire p.44): an initiated physical adept with the Centering metamagic gets a
  "Center first (Free Action)" box in the skill roll dialogs (the sheet's skill roll, "Roll a Skill…", a chipped
  skill). Ticked, the Centering skill is rolled against the test's target number with its penalties, less the grade;
  every 2 successes take 1 off the penalties (wounds, sustaining, drugs and the other modifiers the system adds, and a
  defaulting penalty). It works on Physical Skills (Athletics, Stealth) and on the categories an **Enhanced Centering**
  power covers. Any reduction left over is printed for the GM's own situational modifiers.
- **Attribute Boost** (Grimoire p.34): an Activate button on the power's chat card rolls Magic against the attribute;
  any success raises it by the level for that many Combat Turns (ended on time in combat, or by the card's button).
  Ending posts a Drain card (Willpower against half the boosted value, its level by the racial maximum, Stun). One
  boost per attribute; not with ware or spells raising that attribute.
- **Suspended State** (Grimoire p.34): a button rolls Willpower plus a meditative Special Skill against 4 and reports
  the Hibernate factor (core p.157). The healing clock isn't slowed by it: the card tells the GM.

## 0.162.0 — 2026-11-25

### Added
- **The Grimoire's and the Corporate Security Handbook's adept powers** (Grimoire p.34, CSH p.104; Phase A of
  docs/archive/plans/PLAN-sourcebook-adept-powers.md): priced by the books in the power-point budget (Enhanced Centering 2 per
  category or 1 per Special Skill; Enhanced Perception by the bonus against racial maximum Intelligence, its three tier
  items together), with their limits reported. **Mystic Armor** adds Impact armor (at most the Magic Rating).
  **Enhanced Perception** adds dice to Perception Tests (a "Perception Test" box on Intelligence rolls, the reflex
  check, the fat-bacteria search, a chase relocation). **Body Control** adds dice to a toxin card's Body test.
  Attribute Boost and Enhanced Centering ask their choice on the power's sheet; their rolls, Missile Parry and Suspended
  State are by hand for now (the power card says so).

### Changed
- **The synaptic accelerator beside wired or boosted reflexes** (Shadowtech p.28: "cannot be combined"): while any
  wired or boosted reflexes work, the accelerator adds no Initiative dice. The move-by-wire & reflexes panel shows a
  note. Before, every die was added. (Wiki Rulings; docs/archive/plans/PLAN-synaptic-accelerator.md.)

## 0.161.0 — 2026-11-20

### Changed
- **Shapeshifter characters** (Shadowrun Companion p.38): the creation budget no longer gives a shapeshifter two free
  contacts — every starting contact is bought with Resources. A shapeshifter now starts with the standard 1 Karma
  Pool point (it was 2, the metahuman grant; core p.47 gives that to metahumans only — sr2e-chargen RULINGS R10).
- **A physical adept's power points are a pure rule** (`adeptPowerBudget`): the same costs and reports as before,
  now shared with the standalone character generator.
- **A cyberware item's Essence is a pure rule** (`wareEssence`, chargen S5): the same calculation as before, now
  shared with the standalone character generator. No value changes (all seven pregens and the 98 cyberware Quench
  tests unchanged).
- **Adept power costs follow the book's tables** (SR2E p.125–126). Combat Sense levels 1/2/3 cost 2/3/4 (it was 1 per
  level, max 1); Increased Reaction and Improved Physical Attributes are priced by tier against the racial maximum
  (Improved Physical Attributes by the attribute's natural rating plus the improvement); Improved Ability by the
  skill's area (Athletics/Stealth .25, Armed/Unarmed/Throwing/Projectile .5, Firearms/Gunnery 1 per die); Pain
  Resistance .5 per point. Core powers are recognized by their compendium source or name (no migration). **An
  adept's Used points can change on update**: the Tiger pregen goes from 5 to 6 of 6. Nothing is removed; if Used is
  over Magic, the player and GM choose what to give up (p.126).
- **Combat Sense now adds its dice to the Combat Pool** (p.125); its pack entry allows levels 1–3. Pain Resistance,
  Improved Ability and Improved Physical Senses are no longer capped at 6 (the Magic Rating is the limit).
- **Character creation budget** (SR2E p.44–46): programs count against Resources; a lifestyle costs its monthly cost
  × months paid (it was free); contacts are priced as extras — two free, then 5,000¥ each, a buddy 10,000¥, a gang or
  tribe 50,000¥, followers 200,000¥. Characters with more than two contacts or a prepaid lifestyle show more Resources
  spent, which also lowers the nuyen left at finish (that is the rule).
- Buying a focus with a chosen Force sets its bonding cost from the Focus Bonding Table (p.137). Existing foci keep
  their bonding cost.

### Added
- **The Reflex Recorder works** (Shadowtech p.27; with sr2e-shadowtech's new Concentration size). Set the learned
  skill on the bioware (and, for the Concentration size, the concentration); once set, only the GM can change it. The
  skill gets +1 die on every Success Test (weapon attacks, melee defense, vehicle tests, Conjuring and Centering
  included), a ◉+1 badge on the skills list, and nothing when a chip supplies it or the implant is broken.
- **Point-based design** (Shadowrun Companion p.20–21): the creation panel's Method offers "Point-based". The
  character spends a Building Point allotment (100 by default): metahuman 10, magician 20 (30 Force Points), physical
  adept 15 (no Force Points), 2 per Attribute Point, 1 per Skill Point, a nuyen tier (0¥ gives 5 back … 1,000,000¥
  costs 30), Force Points traded 2 per Building Point (a magician sells at most his 30), and — at the GM's option —
  Edges and Flaws in Building Points. The panel shows the total and each part.
- **Edges and Flaws at creation** (Shadowrun Companion p.22–35): the creation panel checks them the Companion's way —
  Edges and Flaws must balance to 0; each value must be one the Edges/Flaws Table allows (Blind, Bio-Rejection and
  Sensitive System are worth −2 for a magically active character); each is taken once (Aptitude, Allergy, Phobia…
  once per subject; the attribute Edges once per attribute); a Bonus Attribute Point past the racial maximum costs 2.
  Bonus Skill Point adds skill points, Bonus Force Point 2 Force Points per point (magicians only), Extra Contact a free
  contact per point; Lightning Reflexes adds +1 Reaction per 2 points (riggers too), and Will to Live adds overflow
  boxes before death on the healing clock.
- **Metavariants** (Shadowrun Companion p.39–44): dropping a metavariant (Cyclops, Fomori, Giant, Minotaur, Koborokuru,
  Menehune, Gnome, Hobgoblin, Ogre, Oni, Satyr, Wakyambi, Dryad, Night One) now applies ITS racial modifiers and
  abilities — before, only the base metatype's counted, so a Cyclops had a troll's +4 Strength instead of +6 and kept
  dermal armor. The sheet shows "Troll (Cyclops)" with the variant's notes (Hostile reaction; Dryad and Night One
  allergies). A Cyclops takes +2 TN on ranged attacks, thrown weapons included (no depth perception). Racial maximums
  stay the base metatype's. Dropping a core metatype clears the variant. An oni's priority table notes the Companion's
  magical-oni option (Race B with Resources A and Magic C, the GM's call).
- **Selling through a fence** (SR2E p.188): a new world setting, *Selling gear*. "Refund what was paid" is the rule
  your table has used so far (the default — nothing changes until the GM switches). "Through a fence" pays 30% of the
  item's list value, 5% more or less per extra Negotiation success, between 10% and 50%: Sell asks the agreed
  percentage and shows the price. The sale price comes from one shared function the standalone character generator
  uses too.
- **Karma Advancement covers the whole skill table** (SR2E p.190–191): raise a Concentration (1.5 × the new rating,
  rounded up) or a Specialization (1 ×), or add a named one at the rating it starts from (a Concentration from the
  general skill, a Specialization from the Concentration). A raise above the racial maximum needs the GM's tick (double
  cost); a hermetic's Sorcery needs the library tick. The skill and the Karma are written together: if either fails,
  neither stays. The prices come from one shared function the standalone character generator uses too.
- **Vehicles bought at creation** (SR2E p.46, p.264; chargen S9). While creation is in progress, dropping a vehicle on
  a character asks **Buy at creation** (at its list price), **Link only** (a vehicle someone else owns) or Cancel,
  before anything is imported. A purchase is a receipt on the character (name, source, price paid): the Resources row
  counts it and lists it with a remove button (the refund); deleting or editing the vehicle later never changes what
  was spent. A vehicle with no list price (p.264 prints "Restricted") can only be linked; a receipt without a price
  shows in red. The Force Points row now shows for physical adepts too.
- **Allergies at creation** (p.46, metahumans only): the actor stores the allergy and its two bonus choices; the
  creation budget adds the Allergy and Severity Table's points.
- Contacts can be a **Gang or Tribe** (with its members); followers hold their five archetypes.
- `chargenBudget`: one pure creation-budget calculation, shared with the standalone character generator.

### Fixed
- **Every skill test takes its passive dice** (Improved Ability, Enhanced Articulation, a reflex recorder): the
  Matrix Computer tests (system operations, locating a satellite, purging a hog, relocating), First Aid's Biotech,
  spell learning (the larger of Sorcery's and Magical Theory's) and the electronic-warfare dice limit read the rating
  alone. Where a skill is a target number or a pool's cap it stays the rating.
- **Conjuring and Centering take Enhanced Articulation's die**, as the Rulings page already said (they read the
  skill's rating alone).
- **A turned vehicle's box turns with it.** Core Foundry rotates only a token's image, so a 2×4 car turned 90° kept a
  2-wide, 4-tall selection border and click area. A vehicle token whose rotation isn't locked now turns its border and
  click area with its image (also during the turn animation). The grid squares core Foundry counts for movement stay
  as they were.
- **Karma awards follow the book's split** (SR2E p.190–191): the Award Karma macros added the whole award to Good
  Karma AND counted its tenth in the Karma Pool. Now Total Earned grows by the award, the Pool is one-tenth of Total
  (rounded up, as before) and Good Karma gets the rest (an award of 10 to a new character: 9 Good Karma).
- **Force Points only for magicians** (SR2E p.46): the creation panel gave every character the Resources priority's
  Force Points. A character with no magic now has none, and a focus it buys shows as over budget. Adepts, physical
  adepts included, are magicians (p.124) and keep theirs.
- The focus price comment named the wrong prices (the catalog's were right, p.263).
- The sample runners Hexen and Whisper carried an old copy of **Heal**: p.184 and drain "-1(S)". They now match the
  spell list: p.155, drain (F ÷ 2) at the subject's Wound Level. Five of their spells gained their page reference.
  Characters already copied from these samples keep their old copy (edit the spell or drag a new one from the list).
- The Baseball Bat's Concealability is 5, like the Club (it was 99, "cannot be concealed").

## 0.160.0 — 2026-11-16

### Added
- **Special vehicle operations** (Rigger 2 p.33–36; Part 5c), under the Rigger 2 vehicle ruleset, on the vehicle sheet:
  - **Pull / lift**: a Pull Test (the vehicle's Body, Stress dice allowed) against the weight over the Load Rating
    (summed for several vehicles), with the condition modifiers; over Load it runs at half or a quarter of its Speed and
    takes +1 Stress per hour or minute (a button on the card adds each), and over 1.5 × Load a Body (4) Test or +1 Stress.
  - **Mechanical arms**: an **Arm Test** (Quickness, or a drone's Pilot, vs Handling, the GM adjusting), a **skill
    through the arm** (+1 TN per Handling point above 3), and **arm melee** — the controller's Unarmed Strike with the
    arm's Strength (Body × Body + Strength bought up) and the Handling modifier, none of their own unarmed bonuses.
  - **Legs**: the sheet shows walking and running speed (× 2.5); a legged vehicle uses the character combat rules and
    can't join a chase.
  - **Air-cushion vehicles**: the Driving Test refuses a significant slope and shows the ACV terrain table; crash damage
    never exceeds Serious.
  - **Aircraft**: the runway each needs (by L/T profile and Body, loaded or not), and the takeoff / landing Driving Test
    (base TN 3 / 4 in place of Handling, cross winds, rough surface, STOL/VSTOL, arrestor cable with a tailhook or crash
    net); a rough surface opens a 6L damage resistance for the aircraft.
  - **Rail vehicles** (a GM checkbox): the Driving Test is the speed change that throws off an attacker's aim.

## 0.159.0 — 2026-11-16

### Added
- **Interference contests** (Rigger 2 p.72; Part 5b.4), under the Rigger 2 vehicle ruleset: a rigger with a protocol
  emulation module who has intercepted another network's system channel can **Interfere** from the deck panel — an
  opposed exchange (deck Flux vs the other's rating; they resist with their deck's Flux vs the protocol emulation) whose
  LOSER takes the net successes as boxes on its OWN system channel. Either side may start the next exchange. Ten boxes,
  or the other side disconnecting while you stay, hands the loser's network to the winner: its drones obey the winner,
  who starts in the captain's chair; a loser jumped into a drone is dumped. Every step is journalled first and
  re-applied after a crash, and the network's control reads follow the journal until it lands. A taken network answers
  only to its taker (and the GM) until the taker disconnects it. Rigger 2's electronic warfare (Part 5b) is complete.

### Fixed
- **Untrained drivers default properly with the new vehicle skills.** A Winged Plane, Rotor Craft or Vectored Thrust
  skill now counts on the Skill Web, so a related skill gives its default instead of Reaction +4.
- **Characters still holding Launch Weapons or Pilot** are listed in a warning on every GM load (with the console
  naming each) until the GM replaces them; which skill each stood for is the GM's call, so nothing is converted. A
  vehicle explicitly set to the old "pilot" skill falls back to its type's skill.
- **Deleting an elemental right after its caster** works: a hold on a spell that no longer exists no longer vetoes it.
- **Aiming a smoke grenade at a point** previews its 10 m cloud (it previewed 0 m).

## 0.158.0 — 2026-11-15

### Added
- **SR2's own vehicle skills** in the Skills compendium (core p.72): Hovercraft, Motorboat, Rotor Craft, Sailboat,
  Vectored Thrust and Winged Plane. Only Bike and Car were there before, with a "Pilot" skill standing in for the rest.

### Removed
- **Launch Weapons and Pilot skills, and Subsonic ammunition.** None of them is printed in any book on hand (core,
  every sourcebook, all twelve scanned books searched page by page): they were invented by the system's first
  scaffold. Launchers use SR2's skills — grenade launchers Firearms, missile and rocket launchers and mortars Gunnery
  (core p.75) — and a migration moves any launcher in a world off Launch Weapons. A vehicle with no skill set now
  defaults to its type's SR2 skill (boats Motorboat, aircraft Winged Plane, rotorcraft Rotor Craft, vectored thrust
  Vectored Thrust, hovercraft Hovercraft). Characters who own a "Pilot" skill keep the item, but it no longer drives
  anything: replace it with the vehicle skill it stood for. If a book turns up that prints any of them, they come back.

### Fixed
- **A trained vehicle skill now counts whatever the book calls it.** A vehicle test only found a skill whose name
  matched the vehicle's internal key ("winged"), so a character with "Winged Plane" or "Winged Aircraft" rolled as if
  untrained. Each vehicle skill now matches by its key, its Skill Web label and its skill-list name.
- **Smoke grenades now make a cloud you can see.** Smoke has no Power, so the blast-radius formula gave every smoke
  cloud a radius of 0 m; it is now Fields of Fire p.85's Smoke Table: 10 m for a grenade (15 m for a mortar round).
- The **Smoke Grenade** and **Thermal Smoke Grenade** (the book's "Smoke (IR)") now cite Fields of Fire p.48 with its
  prices, Availability and Street Index (30¥ / 3/24 hrs; 40¥ / 4/48 hrs; both Street Index 2). They had an invented
  Availability and Legality and cited only the core book's Visibility Table.

## 0.157.1 — 2026-11-15

### Added
- **Tracer rounds** (Fields of Fire p.51): they load only into full-auto weapons; in a burst every third round is a
  tracer that adds no Power but still raises the Damage Level (5M × 10 rounds = 12D, not 15D), and a shooter without
  a smartgun link gets −1 TN per tracer beyond Short range. How we read the page's open points is on the wiki's
  Rulings page.

### Fixed
- The Tracers and Ex-Explosive Rounds items now carry Fields of Fire p.51's prices (75¥ and 100¥ per 10, Street Index
  1 and 1.5); they had wrong prices and said they came from the Street Samurai Catalog.
- Deleting a mage no longer leaves an elemental that was sustaining one of their spells impossible to delete: the
  elemental lets go of the spell when its caster is deleted.
- A rigger dump-shock Quench test no longer fails under load (it now waits for the dump's card).

## 0.157.0 — 2026-11-15

### Added
- **Electronic warfare against remote-control networks** (Rigger 2 p.68–72; Part 5b-1), under the Rigger 2 vehicle
  ruleset, on the deck panel's new Electronic warfare section: **intercept** another network's command, simsense or
  system channel (deck rating vs their rating + 3; break an **encryption** module first), **read** it (they may detect
  you and switch frequencies; reading the system channel reports one drone's position, heading, ammunition and
  damage), and attack it with **meaconing**, **intrusion** (a bogus object) or **jamming** — an
  opposed Flux exchange whose net successes fill the channel's 10-box Signal Monitor. Degradation reaches the tests the
  book names: a drone's own Driving and Gunnery tests, IVIS and Comprehension Tests, and — for simsense jamming on a
  remotely rigged drone — every Success Test and the Initiative of its rigger, like damage. A full channel loses its
  carrier (no orders over a lost command carrier; a full simsense channel dumps a jumped-in rigger). The defender
  **regenerates** with ECCM, **reconnects** a lost carrier with Control Systems and **blocks** a bogus object with ECCM.
- **Taking over a channel** (Rigger 2 p.70; Part 5b-2): meaconing or intrusion that fills a channel to 10 hands its
  operations to the intruder — a captured **command** channel lets them command the network's drones (the drone's
  Comprehension Test, their skills) while the owner can't, a captured **system** channel feeds them its data without a
  detection roll, and a captured **simsense** channel shuts the owner out. It lasts until the owner reconnects that
  carrier, the frequencies switch, or the intruder disconnects. Commands through a captured channel follow the owner's
  rules (range, not the drone the owner is jumped into, +2 TN while the intruder is jumped into a drone of their own).

### Not yet
- The interference contest (Rigger 2 p.72), and system-channel jamming of indirect fire (indirect fire doesn't route
  through networks yet).

## 0.156.0 — 2026-11-15

### Added
- **Citations** (for the character generator; docs/PLAN-citations.md): every item type and vehicle can record where it's
  printed — `book` and `page` — shown as a badge on the item sheet ("SSC p.59", the full title on hover); the GM edits
  them in the sheet header. The compendia are backfilled book by book.
- **Task Pool** (Rigger 2 p.16; Shadowtech pp.23, 49; Part 5a.0), under the Rigger 2 vehicle ruleset: an encephalon of
  Level 2 / 3 / 4 gives 1 / 2 / 3 dice and a cerebral booster of Level 2 one more (they add). The sheet shows it beside
  the other pools; the skill-test dialog offers it on Technical (Biotech, Computer, Electronics), Knowledge and
  Build/Repair skill tests, at most the skill's rating; it refreshes with the other pools.
- **Remote-control networks** (Rigger 2 p.62–67; Part 5a), under the Rigger 2 vehicle ruleset: an RC deck (Vehicles tab
  → the deck's panel) subscribes up to 2 × Rating vehicles and affiliates up to Rating of them; Connect makes you its
  operator. Each affiliated drone runs in **captain's chair** (its own Pilot, no pools), as your one **primary** (Jump in:
  rigged, with your pools and rigger bonuses) or as a **secondary** while you're jumped elsewhere. **Command** rolls the
  drone's Comprehension Test (Pilot + Non-Matrix Programming, the GM's Skill Success Table TN, +2 when you're jumped
  into another drone) and records its standing order; **Group command** gives several drones one order and one test at
  their lowest Pilot, with a **BattleTac IVIS** Test first (master unit on the deck, receivers on the drones: Vehicle Tactics at
  TN 5, or a Skill Web default to Tactics at TN 6 or Military Theory at TN 8, R2 p.66 + Companion p.48) whose spare
  successes become the group's shared IVIS Pool. The GM's client checks every command and IVIS card against these
  rules and settles each card once. Out-of-range drones hold their last order. Network drones in a chase
  are acted for by their operator (a jump, return or disconnect makes a reserved roll "not counted"); captain's-chair
  drones fire their weapons on their Pilot. **Hardwire** a deck carried by a rigger-adapted vehicle through an
  Electronics Port. **Dump shock**: deleting a connected deck dumps its operator — +2 on all Success Tests for 10 Combat
  Turns, (Rating + 4)S Stun resisted with Willpower, and a Willpower (4) Test to shorten it.
- **Robots** (Rigger 2 p.65, p.67): a vehicle with the robot design trait rolls its own Initiative (Reaction 2 × Pilot,
  Learning Pool + 1 dice, max 4); vehicles carry a **Learning Pool** (blank = Pilot for a robot; a printed scope like
  "Search & Rescue" is declared on the test and the GM may veto it), refreshed each Combat Turn and each phase the
  vehicle acts, offered on the drone's own tests (Driving Tests, weapons, chase rolls; on a chase roll, which applies at
  once, a scoped pool only when the GM rolls). A non-robot network drone can't be added to the combat tracker
  by a player (it acts in its operator's phases).
- **[Rulings](https://github.com/futurekill/sr2e-foundryvtt/wiki/Rulings)** wiki page: every place the books conflict,
  are ambiguous or say nothing, what the system does, and the open questions.

### Changed
- Success-test cards record their base target number (`baseTn`, before wound, sustaining and other modifiers) beside
  the effective one.

## 0.155.0 — 2026-11-15

### Added
- **Rigger 2 fuel** (optional settings "Rigger 2: variable fuel consumption", "aircraft maneuver fuel", "fuel grades"; R2
  p.81–83; Part 6a.1): a **Fuel** button on the vehicle sheet — travel (by the Economy Rating Table), refuel, set the
  level, STOL/VSTOL/VTOL maneuvers, a drone's operating mode, and the fuel grade (cheap/regular/premium/custom change
  Acceleration, Economy and Maintenance). Chases burn fuel each Turn at the vehicle-combat Economy; drones burn their Idle
  Economy the whole time they operate (on a logical clock: 3 s per Combat Turn, world time outside combat, nothing billed
  twice). **Running dry**: the vehicle coasts — speed falls 2 × Acceleration a Turn and the chase moves it by its share
  of the printed coasting distance (Gray Ghost: 2,500 / 2,000 / 1,500 / 1,000 / 500 m); one Vehicle Test coaxes more
  (+ Acceleration per 2 successes); no accelerating, ramming or engine boosts; an aircraft makes ONE Crash Test at its
  Stall Speed — success is an emergency landing at the end of its deceleration (6L to the vehicle only, 1D6 Stress,
  passengers unhurt), failure a crash, which ends the coasting.
- **Rigger 2 subsystem damage** (optional setting "Rigger 2: subsystem damage"; R2 p.85–87; Part 6a.4): Moderate or worse
  damage from one source posts a **Roll subsystem damage** card (Tables 1–8). Damaged mods lose bonuses (Light −1,
  Moderate half, Serious/Deadly stop — factory ones too, sensors and ECM/ECCM/ED/ECD included; a damaged vehicle weapon
  +1/+3 TN, Serious/Deadly can't fire; Autonav loses dice); Handling +1/+2/+3, the engine cuts Acceleration/Speed/Load
  (Deadly: it loses power and coasts like a vehicle out of fuel until the engine is replaced),
  Aggravated Body lowers the vehicle's Body everywhere it's used, Armor-Defeating Hits are cumulative; a leaking tank
  loses fuel each Turn; a damaged turret or target-acquisition system penalizes its weapons (Deadly: frozen / no smart
  weapons or locks); the Rigger Control Box's ASIST backlash and passenger-compartment shrapnel are resistance buttons;
  a Deadly Handling/Body hit crashes the vehicle and a Deadly engine/fuel-tank hit needs a Crash Test — one crash per
  attack. Repairs: the Repair button lists the damaged parts (priced from the part, p.87); Deadly parts are replaced and
  armor lost to an Armor-Defeating Hit only by replacing the armor.
- **Rigger 2 optempo** (optional setting "Rigger 2: optempo"; R2 p.83–84; Part 6a.2): vehicles' upkeep by the mileage of
  each adventure — **replace** the monthly overhead, **split** both in half, only for vehicles used on every adventure,
  or only above a mileage threshold (200 km / 50 km for drones, settings). The GM's **Adventures** button (Actors tab,
  beside Month ends) starts and closes adventures; closing asks each vehicle's kilometres and charges (list price ÷
  20,000 per km, nearest tenth), payable from the vehicle overhead dialog. A month that optempo replaces is no longer
  due — and if it was already paid, the cash, Lifestyle credit and Karma it used come back once; a missed month's Stress
  is taken back.
- **Rigger 2 Quality Factors** (optional setting "Rigger 2: Quality Factors"; R2 p.84–85; Part 6a.3): choose them in the
  Workshop's price step (Mark-Up added before the special-design multipliers; at most two; never below .1); they change
  Maintenance, the Stress Test, every Build/Repair Test on the vehicle, Custom Built customization prices and times, and
  occupants' collision resistance; a Prototype Model / Used Vehicle hides 1D6 Stress the GM reveals when it comes into
  play.

## 0.154.0 — 2026-11-15

### Added
- **Rigger 2 gunnery** (R2 p.56–61; docs/archive/plans/PLAN-vehicles-phase2.md Part 4b), under the Rigger 2 vehicle ruleset. The attack
  dialog's Tactics tab gets a **Rigger 2 gunnery** section:
  - **Manual gunnery** (p.56–58), the default for a vehicle-mounted weapon or a shooter aboard: the Manual Gunnery
    Modifiers Table replaces the attacker-movement rows and the p.108 speed table — drone legs, an unmounted weapon from
    a vehicle +2, relative motion, Maneuver Score difference, relative speeds (under 5 m/turn counts as 5; both under 5 →
    standard ranged combat), target size/type, Smartlink II, the attacking vehicle's damage. **Weapon mounts**: pintle
    −2 and ring −6 recoil compensation; fixed mounts and turrets halve recoil before accessories (cancelling the
    heavy-weapon doubling); remembered per weapon.
  - **Sensor-enhanced gunnery** (p.58–59): needs the vehicle's lock (a Sensor Test); Gunnery + ½ Sensor dice against
    the target's Signature + ECM/ED + urban +2, direct LOS −3 (minimum 2).
  - **Missiles** (p.59–60): launch in continuous lock or fire-and-forget. Nothing is rolled at launch: every missile
    strikes at the end of the Combat Turn (Phase 0) — the round change waits until each launch's **Missile Attack
    Test** (Gunnery + Intelligence, + ½ Sensor in continuous lock) is rolled from its card. Continuous lock keeps the
    gunner on that target (other attacks refused) and gives the vehicle +2 on Driving Tests; a lock lost by Phase 0 means
    no strike. A missile crossing another vehicle's ECM field on the way is jammed against its own Sensor Rating (the GM
    can add or strike fields on the card). Missiles and rockets carry their Intelligence (core p.255; Rigger 2, Fields of
    Fire, Street Samurai Catalog items).
  - **Indirect fire** (p.60): a spotter (a BattleTac FDDM on spotter, weapon and deck, or a laser/microwave/radar target
    designator) makes the **Indirect Fire Test** from the 🎯 button on the character's Combat tab or the vehicle's Sensors
    panel; the firer launches on that lock; the spotter takes +2 on other tests (and a designator user the Second
    Firearm modifier) until the missile strikes with the spotting successes added (no Combat Pool). A lost lock → an
    **area-effect attack**: Area-Effect Target Numbers Table and the Remote Gunnery Scatter. Non-missile indirect fire
    (mortars, artillery) resolves at once on the spotter's lock.
  - **One ammunition queue**: under Rigger 2 every shot, launch and reload goes through the GM, receipted; a reload
    that swaps ammunition holds the ejected rounds until the new ones are in (no double counting if a client drops).
  - NPC targets get their **Signature** automatically: the Critter Signature Ratings Table by name, else 6 for a
    metahuman (p.61). An **improved datajack** (Level 2+) adds Level − 1 dice to the chase's relocation Perception Test
    while rigging (p.17).

## 0.153.0 — 2026-11-14

### Added
- **Rigger 2 sensors and electronic warfare** (R2 p.27–32, p.58; docs/archive/plans/PLAN-vehicles-phase2.md Part 4a), under the Rigger 2
  vehicle ruleset. A **Sensors** button on the vehicle sheet opens the Sensors panel:
  - **Sensor Test** (p.28–30): Sensor Rating dice against the target's Signature (a (meta)human 6; critters: the GM's
    value) with the Sensor Test Modifiers Table and the vehicle's damage; the card prints the Sensor Test Results Table.
    A success **locks** on the target until contact is lost (user ruling R4-2): the target leaves the sensors' range
    (checked on every token move, before AND after it, so out-and-back still breaks it), hides from the vehicle in a
    chase, the sensors stop working, or the GM clears it.
  - **Flux and range** (p.30–31) for every transmitter (sensors, ECM, ECCM, ED, ECD; stock sensors without an item
    count too): the Flux Rating Table (sensors and EW gear rating × 1.5, rounded up; R4-1), the situational modifiers
    per transmitter (high elevation, electrical storm, encryption for radios/decks only, humid air never with a storm,
    urban), ECCM and ECD drawing on the transmitter, rounding down to the nearest half; the GM picks the range for a
    half-point Flux. **Flux boosts** (GM): engine boosts only through an Electronics Port (≤ ½ Body each, ≤ Body in
    all) and Power Amplifiers up to their rating, validated as a whole.
  - **ECM / ECCM** (p.31–32): switching them on or off is a Simple Action. A jammer makes ONE ECM Test (its ECM Flux in
    dice) read at each observer's own Sensor Rating; the observer's sensors roll back; ECCM cancels jammer successes one
    for one. Any vehicle inside another's ECM field takes the effect against its sensors (p.58), the largest one only.
    The GM's client rolls these equipment tests automatically and posts the cards.
  - **ED / ECD** (p.32), optional (world setting "Rigger 2: electronic deception"): ED raises the deceiver's Signature
    against each sensor, secretly — the observer's Sensor Test card hides its TN; ECD cancels ED successes.
  - **Sensor components** (p.27–28): the panel lists what the rating includes and its magnification; new **Sensor
    Upgrade** modifications (Rigger 2 module) add a component or magnification levels through the usual Customize
    window: parts cost = the sensors' original cost × .10 × levels (Skyrie: 3,000¥), installed by the sensors' own rules.
    Footage guidance (2D only, storage/recorder/link, 2 Mp per minute, enlargement, +1 TN in Perception) on the panel.

## 0.152.0 — 2026-11-13

### Added
- **Rigger 2 vehicles and magic** (R2 p.53–55; docs/archive/plans/PLAN-vehicles-phase2.md Part 3c, which completes Part 3):
  - **Spells against vehicles**: a damaging manipulation is an ordinary weapon (level −1, Power less armour; it can
    bounce off); a physical combat spell is an "inside-out" anti-vehicle attack: Force less HALF the armour, never
    below TN 2, resisted with Body. Either way the spell needs MORE successes than the vehicle (a tie fails).
  - **Spells at people inside**: someone in a chase vehicle can only be targeted with a clear line of sight (open
    vehicle, or windows blown out; limited windows +4); enclosed occupants are safe from everything but damaging
    manipulations. Area spells catch the vehicle and everyone in it.
  - **Casting from a moving vehicle** at targets outside it: restricted +2, tight +4, combat +2 (p.55) — automatic in a
    chase, or "From a moving vehicle" in the spell dialog otherwise.
  - **Returning to a body in a moving vehicle** takes an Intelligence (8) Test; a miss stays projecting.
  - A nature spirit's power card reminds the GM how domains work for vehicles (p.55).

## 0.151.0 — 2026-11-13

### Added
- **Rigger 2 vehicle damage** (R2 p.49–53; docs/archive/plans/PLAN-vehicles-phase2.md Part 3b), under the Rigger 2 vehicle ruleset:
  - **Weapons against vehicles** (p.53): the weapon's level drops one step (anti-vehicle munitions keep it), armour cuts
    the Power (anti-vehicle and APDS: half), a weapon whose standard Power doesn't beat the armour does nothing, and a
    Light weapon needs special ammunition. The vehicle rolls Body dice (an NPC driver adds their Professional Rating)
    plus Control Pool dice up to the driving skill against what's left. A complete miss is noted; a Body 0 drone dies
    to any success. Optional setting: terrain limits the Control Pool (restricted ½, tight ⅓).
  - **Called shots at external components** (tires, antennas, weapons): the GM may give the component its own Body and
    Armor; the card says whether it's destroyed (Moderate by default).
  - **Rigger feedback** (p.49): Serious damage → the jacked-in rigger resists 6M; destroyed → 6S (Body, no armour,
    Combat Pool allowed).
  - **Crashes** (p.51): Serious damage from one attack or any ram damage asks for a Crash Test (every event, not once a
    phase); a vehicle destroyed by an attack crashes automatically. The Crash Test uses the Crash Test Modifiers Table
    (speed against the driver's Reaction); a failure stops the vehicle and it resists impact at its speed (Power rounded
    up, 300 m/CT → 30D) with Body + Control Pool, no armour. Every occupant then resists the crash's code once, even if
    the vehicle staged it away: seat belt −1 level, APPS halves the Power, crash cage +6 dice, impact armour only, plus
    the rigger's Crash Test Control Pool dice.
  - **Ramming** (p.47–48): a Ram button on the chase window's pursuit rows, when closer than the rammer's Acceleration or
    on the action after a speed change of twice the distance. Both vehicles resist impact at the difference in speed,
    the rammer's Power cut by its Body × the ramming successes; both crews resist; each damaged vehicle makes a Crash
    Test. A pedestrian takes it one level up (hardened armour: no step), the vehicle one level down.
  - **Walls and barriers** (p.52, p.54): the vehicle's **Hit** stops it at a wall of Barrier Rating × 20 or more (a crash
    at its speed); a weaker wall is broken through, costing Barrier Rating × 20 speed (restrained occupants unhurt). A
    mana barrier spell lets the vehicle through but stops an exposed rider like a wall.
  - **Shooting at passengers** (p.53): the Power drops by the higher of the vehicle's Armor and Body; no Combat Pool; a
    targeted rigger who is jacked in +3 TN; a Deadly hit also gives the vehicle Light damage.

### Changed
- **Crashes are now one recoverable sequence on both rulesets**: the Crash Test card, then (on a crash) the vehicle's
  resistance, then a card where each occupant resists once. A dropped connection or a reload resumes where it stopped
  and never applies anything twice. Each roll's card has **Apply the result** (use Karma first).
- Every chat card records the vehicle ruleset it was made under, so switching rulesets never changes an old card.

## 0.150.0 — 2026-11-13

### Added
- **The Rigger 2 chase** (R2 p.41–49; docs/archive/plans/PLAN-vehicles-phase2.md Part 3a), under the Rigger 2 vehicle ruleset:
  - A **Chase** window from the combat tracker. The GM adds vehicles and pedestrians, drivers, passengers, NPC groups,
    speeds, terrain and who pursues whom at what distance (Combat Turn step 1, p.42).
  - **Maneuver Score** = Vehicle Points (the new **Class** on the vehicle sheet; the 20-row table, p.42, derived from the
    design when blank) + Terrain Points + Speed Points + **Driver Points**, an Open Test (keep the highest die, sixes
    re-rolled and added) with the Control Pool dice the driver allocates, held for the turn (p.44). A pedestrian's is
    their Quickness.
  - Vehicle actions, each a Complex Action with every modifier shown before the roll: **Accelerate/Brake** (p.45:
    Acceleration × successes, up to Speed Rating × 1.5; a change of twice the distance to an opponent entitles a ram),
    **Positioning** (p.47: successes add to next turn's Driver Points; or stop at a point), **Hiding** (p.48: contact
    lost, Escape Bonus) and **Relocating** (p.49: an aboard character's Perception Test vs Signature). **Autonav**
    on/off (Simple; Free for a jacked-in rigger). NPC vehicle groups roll once with the fastest member's statistics,
    +1 TN per extra vehicle.
  - **End of turn** (p.44): every pursuit's distance changes by the difference in speeds; NPC pursuers stop looking
    after 5 Combat Turns; every driver's, passenger's and pedestrian's pools refresh (p.42).
  - **Speeding** costs 1 Stress once per Combat Turn spent above the Speed Rating (also when damage lowers the rating).
  - **Passengers** (p.49): no offensive action (weapon attacks, spells) in a Combat Phase above the vehicle's Driver
    Points, nor before they're rolled; marked 🚫 in the tracker; the GM may override. Only the rigger is exempt.
  - **Initiative** (p.44): a driver who isn't jacked in rolls natural Reaction + 1D6.
  - Every roll is recorded exactly once from its chat card (the card's **Apply to the chase**, after any Karma); a roll
    whose vehicle changed meanwhile (damage, a new driver) is "not counted"; a cancelled roll's dice can't be spent late.

### Changed
- **Every Combat Turn change is staged and resumable** (all combats): it records how far it got, so a GM reload or a
  late player resumes it without re-rolling Initiative, re-posting the card or refreshing pools twice. A player's
  pools are refreshed on their own client. Pool spends wait while a turn is changing.
- Under Rigger 2 the core Position Test and Escape Test are replaced by the chase's Positioning and Hiding (sheet and
  macros say so). Ramming and crashing stay core until Part 3b.

## 0.149.0 — 2026-11-12

### Added
- **Vehicle maintenance overhead** under Rigger 2 (p.18–19; docs/archive/plans/PLAN-vehicles-phase2.md 2b.5):
  - **Month ends** (GM, Actors sidebar) closes the month for every vehicle linked to a character: its overhead is 1%
    of its cost value (the vehicle plus its accessories and modifications at their listed prices, rounded up) + 10 per
    Stress Point it took that month. A month still unpaid when the next one ends is **missed**: +1 Stress, once.
    Clicking twice never closes two months.
  - **Overhead** (character Vehicles tab) pays the months due for the character's linked vehicles: the Lifestyle
    credit (Middle 200¥, High 1,500¥, Luxury 3,000¥ a month, shared among the vehicles) and Good Karma at 500¥ a point.
    A missed month can only be paid with the current one. Each payment is reserved by the GM first, charged once
    behind a receipt, then settled; two players paying the same month never both pay, and a stuck payment can be
    released.
  - **Restore** a paid missed month: 1 Good Karma and a Vehicle Build/Repair (4) Test per attempt; success removes the
    Stress Point.
- **Mechanic labour** (p.19) quoted on repair and installation cards: Level 1 100¥/h (8 h a day, 5 days a week;
  faster is overtime at ×1.5, plus the contact fee), Level 2 50¥/h, Level 3 25¥/h or free.

### Changed
- Every Stress change also counts toward the month's overhead (increases only).

## 0.148.0 — 2026-11-12

### Added
- **The rigger under Rigger 2** (R2 p.12–19; docs/archive/plans/PLAN-vehicles-phase2.md 2b-1):
  - **Control Pool** = the rigger's Reaction from NATURAL Quickness (no cyberware Quickness, move-by-wire's included;
    Intelligence enhancers count) + 2 per VCR level. **Move-by-wire** works against the rig: each level lowers the
    effective VCR by 1 for Reaction and Initiative while rigging, and the Control Pool by 1 (Monkeywrench, p.18).
  - **Combat Pool on Gunnery through a rig** can't exceed the Gunnery Rating: none when defaulting (p.16).
  - **Defaulting by the rig** costs +1 per Skill Web dot instead of +2, from Reaction or a vehicle skill to a vehicle
    skill (p.12); a Reaction default with no web route is +2 instead of +4. Driving by datajack or manually never halves.
  - **A rigger decking** takes +1 to every TN in the Matrix and loses Hacking Pool dice equal to the VCR level (p.16),
    unless they have a **decker datajack** (Vehicles tab) or a **reflex-triggered VCR** switched off. The reflex trigger
    is a VCR option (+13,000¥, +0.2 Essence, set before installing — never retrofitted); a VCR switched off is no VCR.
  - **Encephalon** (p.17): a vehicle activesoft runs without skillwires, but only while controlling the vehicle by
    its rig (a brain icon on the skillsoft). Chipped vehicle skills now count on vehicle tests generally.
- **Edges and Flaws with effects** (p.14–16; any ruleset — the quality on the sheet is the opt-in). A quality's
  automated rule is a new field the content packs set (a rule selector on the quality sheet); copies already on
  characters are recognised by their compendium source.
  - **Vehicle Empathy** (new in the Rigger 2 module): −1 Handling in physical contact (manual controls, or jacked into
    the vehicle itself; never a drone rigged remotely). The Driving Test dialog has a checkbox.
  - **Simsense Vertigo**: +1 to all TNs and −1 Initiative while rigging, decking, attacking through a smartlink, or with
    "Using simsense" ticked (Vehicles tab) for anything else.
  - **Sensitive Neural Structure / Spike Resistance**: Willpower −1/−2 (never below 1) / +1 per 2 points when resisting
    black IC (VR2.0), psychotropic IC and shaking off core dump shock.
  - **Computer Illiterate**: +1 TN on Computer and Electronics tests (B/R included), Matrix tests, and Driving Tests by
    datajack or rig.
  - **Gremlins**: a GM check on the quality (dice icon): 2D6, and on a 2 the card states what the Flaw's tier does.
  - **Bio-Rejection** with a VCR: a warning.
- **Multi-skill Build/Repair tests** (p.14, both rulesets): when an installation needs several B/R tests, a passed test
  is kept and only the failed skill is rolled again, at +1 TN for each recorded failure of that skill by that worker
  (raising the skill clears it). A failure counts only when another required test passed; if every test fails, it's an
  ordinary failure. Any required test of all 1s is a disastrous failure. Each round is committed by the GM.

### Changed
- The Rigger 2 module's Edges and Flaws notes say what the book says (the old Gremlins note had an impossible 2D6
  result of 1).

## 0.147.1 — 2026-11-12

### Fixed
- **VR2.0 Hacking Pool** is (Intelligence + MPCP) ÷ 3, rounded down (VR2.0 p.18). Under the VR2.0 Matrix ruleset it
  was still the core Computer + Reaction. The pool is also now worked out after the active deck's MPCP is read, and
  drops to 0 when the character has no deck.

## 0.147.0 — 2026-11-12

### Added
- **Vehicle ruleset setting** (world, reloads every client; docs/archive/plans/PLAN-vehicles-phase2.md Part 2): *Core Rulebook*
  (default) or *Rigger 2*, whose standard vehicle operations supersede the core chapter. Vehicles keep their stats:
  under Rigger 2 the stored speed is read as the Speed Rating (p.22), which a vehicle may exceed up to ×1.5. Vehicle
  combat stays the core rules (labelled so) until Rigger 2 vehicle combat is built.
- Under Rigger 2:
  - **Drive** (Vehicles tab) is the **Driving Test** (p.20–21): manual, datajack (−1) or rigged (−2 per rig level,
    Control Pool) control; the Driving Test Modifiers Table; the vehicle's Autonav adds dice; push the vehicle for
    extra dice at 2 Stress each (at most its Body). A drone with nobody controlling it drives itself on its Pilot
    (vehicle sheet); one a rigger controls is driven by the rigger. Anyone the vehicle is linked to can drive it and
    pay its Stress. After any Karma, **Resolve** applies Stress (the GM settles it against the live Stress): a failed test gets the GM's Stress Test, the Rule
    of One adds 1D6 Stress, and a system failure asks for a Crash Test (p.26).
  - **Stress** on the vehicle sheet and Vehicles tab, with **Exceed speed** (+1), the GM's **Stress Test**, and a
    **maintenance overhaul** in a Vehicle Facility (p.26).
  - **Repairs** as a job (p.26): quote (TN boxes + 2; parts 5% of the vehicle's cost per box), parts arrive, the
    Build/Repair Test sets the hours, take it back mid-repair and resume, finish.
  - Speed Rating, maximum and km/h on the sheet; off-road halves it without off-road suspension.
- **Engine customization can fail** (R2 p.120, both rulesets): finishing an engine customization, or adding engine
  customization levels in the Workshop, gets the GM's secret check; a failure adds permanent Stress that only a
  factory engine removes (GM button). Engines customized before this release: a GM "Check engine" button.

### Changed
- Under Rigger 2 the vehicle test dialog offers only the (core) Position and Crash Tests; the Driving Test replaces
  the Handling Test.

### Rulings
- Rigger 2 p.21's worked example (Whiz Kid's Dragon) prints TN 8, but its own rows sum to 7: the table is used.
- A defaulting driver's Rule of One counts against the dice they rolled for the skill.

## 0.146.0 — 2026-11-12

### Added
- **Vehicles in play, core rules audit** (vehicle work Phase 2, Part 1; docs/archive/plans/PLAN-vehicles-phase2.md): every core
  vehicle rule (pp.84–85, 104–109, 183) checked against the book and the gaps filled.
  - **Control** button per linked vehicle on the Vehicles tab: the character driving or rigging it now. One controller
    per vehicle (the GM writes it). The controller makes its Crash Tests, lends its Control Pool to its damage
    resistance and takes its damage into rigged initiative (only vehicles under control count, p.106).
  - **Crash Tests are asked for** when the rules require them: a Serious wound during combat (once per phase), a lost
    ram, a barrier broken through. A vehicle destroyed by weapons or spells crashes on its own, at the speed it had
    before the hit (p.107). The GM rolls for an NPC driver.
  - **Occupants resist a crash** from the crash card: Body against the crash's Power, Impact armour only, no Combat
    Pool, once each (p.107).
  - **Hit** a wall, barrier or mana barrier (p.109): the vehicle and the barrier both take the impact; a barrier that
    holds hurts the occupants one level less, one that breaks means a Crash Test; an exposed rider hits a mana barrier.
  - **Command** an autopilot (p.104–105): the vehicle rolls its Autopilot against the GM's TN.
  - **Moving Target Table** (p.108) in the ranged attack dialog: the target's speed against yours (the vehicle you fire
    from, else 5), overridable.
  - The **Position Test** card lists the outcome of every intention (they're chosen in secret, p.106), and its Control
    Pool dice stay out of the pool for the rest of the turn (p.105). The **Escape** dialog picks this round's Position
    Test cards.
  - Cruising speed shows km/h on the Vehicles tab (×1.2, p.104).
  - **Damaging manipulations hit vehicles** (single target and area), without the vehicle reductions of Power and
    Damage Code (p.109); the GM no longer resolves them by hand.

### Changed
- **Ramming** is an opposed card: the other driver (or the GM) clicks **Resist ram** with their own Control Pool, and
  the loser makes a **Crash Test** instead of crashing outright (p.107). Both sides add their vehicle's damage modifier;
  an untrained rammer defaults properly.
- The **Handling Test** (out of combat) uses the Vehicle Operation Table (p.183) instead of terrain; the rigger's
  −2 per rig level applies only there, and only when jacked into the vehicle they control. Position and Crash Tests no
  longer get it ("these modifiers apply only to non-combat situations").
- Every automated vehicle damage goes through one GM-side commit (no double damage, no lost hits between clients). A
  vehicle's driver can resist for it even when the GM owns the vehicle.
- A rigger's Control Pool is spent only on its player's client (the GM's when the player is away).

### Fixed
- Weapon and spell damage against a vehicle ignored its armour modifications (it read the base armour).
- A called shot with a Light weapon couldn't hurt a vehicle (p.108 allows it).
- Rigged initiative took damage from every linked vehicle, not only those under control.

## 0.145.1 — 2026-11-11

### Fixed
- **The core vehicles are the core book's again** (vehicle stats audit, docs/VEHICLE-AUDIT.md): all 32 had been given
  the Rigger 2 Vehicle List's numbers in July; the compendium now holds the p.264–265 stat lines (Handling, cruising
  Speed, Body, Armor, Signature, Autopilot, Cost) as ruled on 2026-11-07. With the Rigger 2 module active, an import
  still takes the Rigger 2 stats. Restricted vehicles (Banshee, Eagle) show availability "Restricted".
- "FRC-44B Yellowjacket" is the **Northrup PRC-44B Yellowjacket** (p.264).
- Crewed vehicles keep their autopilot in **Autonav** and drones in **Pilot**, as everywhere else.
- Vehicles already in a world are not changed: drag them in again from the compendium to pick up the fixes.

## 0.145.0 — 2026-11-11

### Added
- **The Rigger 2 Vehicle List** (Rigger 2 module 0.8.0; docs/archive/plans/PLAN-vehicle-list.md): with the Rigger 2 module active,
  a vehicle the list covers uses its stats (Rigger 2 p.148–166), as Rigger 2 says they supersede earlier ones.
  - Importing such a vehicle from any compendium (the core vehicles, Rigger Black Book, Fields of Fire, Corporate
    Security, the Street Samurai Catalog, …) gives it the list's stat line and its factory equipment: turbocharging,
    thermal baffles, turrets, hardpoints and so on become **factory** items, already in the stats and counted against
    customization maximums and weapon mount points. A weapon the book says is included (the Liebre's and Harpy
    Scout's Vanquisher minigun) comes with the vehicle; "weapons not included" don't.
  - **Rigger 2 stats** (Actors sidebar, GM): lists the vehicles already in the world, unlinked tokens included, with
    each stat and piece of factory equipment that would change; updates only the ticked ones and skips any whose stats
    or equipment were edited since the list was built. Bought customizations are never touched (the factory
    equipment is added beside them); an older item of the same kind at another rating is left unticked with a choice:
    adopt it as the factory equipment, or keep it as aftermarket and add the factory equipment.
  - A designed vehicle (the Workshop or the old Design tab) is never changed, and neither is a world copy.

## 0.144.0 — 2026-11-11

### Added
- **Customize an existing vehicle** (Rigger 2 p.118–146; docs/archive/plans/PLAN-vehicle-customization.md): the vehicle sheet's
  **Customize** button lists every modification the vehicle can take with its parts price (× Street Index),
  Availability, the Installation Test (skills and Target Number) and base time, and the room it takes; anything it
  can't take says why (room, the maximum counting levels it already has, the vehicle class, required tires, military
  only). Buying asks the GM's client to approve it, the payer's money is taken with a receipt in the same write, and
  the parts arrive on the vehicle. **Test** rolls the Installation Test (base time ÷ successes; several skills: the
  lowest count, drive-by-wire's three summed) and **Finish** makes it work once the time has passed. Removing a bought
  modification is final.
- **Designed vehicles get artwork:** a vehicle created in the Workshop starts with a picture and token matching its
  chassis (Rigger 2 module art: the closest existing vehicle portrait, or a generic one for the chassis), sized by
  its Body and rotation-locked. Redesigning changes the picture only if nobody has replaced it.
- Modifications now also set **Sensor, Autonav and Pilot** ratings (Sensors, autonav systems, remote-control
  interface and advanced programming) and change Load (engine customization), on the sheet and the Vehicles tab.
- **Modifications change a vehicle's stats on its sheet, wherever they came from** (vehicle customization, release 1;
  docs/archive/plans/PLAN-vehicle-customization.md): a turbocharger, drive-by-wire, suspension, armor and so on added to an existing
  vehicle now raise its Speed, Acceleration, lower its Handling, etc. exactly as Rigger 2 prints (p.120–146), not just
  its Armor and Signature. The sheet shows the stored stat and, beside it, the stat with the modifications; vehicle
  tests, ramming (both vehicles), the test dialog and a character's Vehicles tab use the modified stats.

### Changed
- A vehicle stores its stats WITHOUT its modifications; every installed mod's effect is worked out on top, by the
  same rule the Workshop uses. Vehicles saved by the 0.143.0 Workshop are converted automatically when the GM loads
  the world (with the Rigger 2 module on). One whose stats were edited after it was designed is left as it was until
  the GM chooses on its sheet: **Reapply the design**, or **Keep as edited** (it becomes a production vehicle with its
  current stats; its design modifications become factory equipment).
- Drive-by-wire's +10% split is stored on the drive-by-wire item.
- **Tires** (Rigger 2 p.146): a vehicle has a tire type (Workshop option and vehicle sheet). Standard tires halve
  suspension and Handling modifications, performance tires don't work off-road with an off-road suspension, off-road
  tires cancel improved suspension and drive-by-wire on the road; left unset, a vehicle has the tires the book
  assumes (dual-purpose with drive-by-wire or improved suspension).

## 0.143.0 — 2026-11-07

### Added
- **The Vehicle Workshop** (vehicle builder release 3, docs/archive/plans/PLAN-vehicle-builder.md): a guided window that designs a
  vehicle by Rigger 2's rules (p.108–146) in six steps (chassis, power plant, design options, modifications, Mark-Up,
  review), with a live summary of the stat line, Cargo/Load budgets, Design Points (itemized, with pages) and price.
  Open it from the Actors sidebar (**Vehicle Workshop**), a character's Vehicles tab (**Design a vehicle**, which links
  the new vehicle to that character), or a vehicle's Design tab (**Open the Workshop**). Anyone with the "Create New
  Actors" permission can build one; owners can redesign theirs.
- **Modifications change the stats in design** as the book prints: turbocharging (+15 Speed, +10 Acceleration, −1
  Signature, Economy ×0.95 a level, up to the maximum Speed × 1.25), drive-by-wire (−1 Handling a level and a one-time
  +10% split as you choose between Acceleration, Speed and Load), suspensions and control surfaces, armor (+1 Handling
  per 6 points), thermal baffles and RAM, turrets (−1 Signature), aircraft floats and motorcycle sidecars.
- The option steppers show what the options bought, with the modified value beside it, so "max" always buys up to
  the power plant's maximum.

### Changed
- The vehicle **Design** tab now shows the Workshop's summary (and whether the saved design still checks out); the
  old in-tab designer is gone. An old design opens in the Workshop converted, with notes on what to check; each of its
  modifications can be kept in the design or marked as a customization added later.
- Saving over a production vehicle (one not designed in the Workshop) asks first and lists what changes.
- Saving catches up with the vehicle first: a modification added, removed or re-rated on the sheet while the
  Workshop was open is taken in (or named, if both changed it) before anything is written.
- A modification's Armor and Signature now come from its effect where it has one (ablative armor adds 2 × its
  level, at most the Body, p.127), and count once.

## 0.142.1 — 2026-11-07

### Added
- **Vehicle modifications can carry formulas** for costs that depend on the vehicle (Rigger 2 p.118–146): Design
  Points, Cargo Factor and Load over its rating, Body, Pilot, the chassis' and power plant's Design Points and the
  engine customization's (e.g. Drive-by-Wire = chassis DP × 1.75 per level; armor weighs Body × Body × 5 kg per point).
  The sheet's free Cargo and Load use them. A mod can also be marked **customization only**, **priced in ¥ in design**
  (special tires), and given **weapon-mount points** (hardpoint 2, firmpoint 1), which a design holds to the vehicle's
  Body (p.131).
- A registry for the re-transcribed Rigger 2 design tables (`CONFIG.SR2E.vehicleDesignTables`), filled by the
  Rigger 2 module 0.6.0.

### Changed
- The design engine reads the real tables' field names and refuses a hydrofoil on a sailboat (p.116).

## 0.142.0 — 2026-11-07

### Added
- **Vehicles: the full Rigger 2 stat line** (Rigger 2 p.148 format) on every vehicle sheet: an **off-road Handling**
  for bikes and cars, the **stall speed** of fixed-wing aircraft, and under *More*: entry points, fuel (type, size),
  economy (with its idle rate), landing/takeoff profile, setup time, Availability, Street Index, Design Points and
  other features.
- **Free Cargo and Load:** the sheet shows how much Cargo Factor and Load are still free once the design options and
  every installed modification take their share (Rigger 2 p.113, p.115).
- **A new vehicle design engine** (the first part of the vehicle builder overhaul, docs/archive/plans/PLAN-vehicle-builder.md):
  the Rigger 2 design rules exactly as printed (p.108–120), with an itemized, page-referenced Design Point
  breakdown. It isn't wired to a screen yet: the Workshop that uses it comes in a later release, and the current
  Design tab works as before until then.

## 0.141.2 — 2026-11-06

### Fixed
- **Astral-only tokens:** clearing a token's astral-only button (for example when a spirit or a focus manifests) now
  takes off its purple, translucent astral look straight away. Before, it kept looking astral until something else
  redrew the token.

## 0.141.1 — 2026-11-06

### Fixed
- **Nature spirits at sunrise and sunset** (SR2E p.139): only spirits that are present depart, meaning every
  summoned one and any nature spirit on a scene. A ready-made nature spirit the GM keeps in the sidebar (never
  summoned, no token) used to be deleted at the first sunrise or sunset with the setting on; it's now left alone.
  New summons are marked as summoned, so even an uncontrolled one whose token was never placed still departs.

### Changed
- Spirit services, elementals and nature spirits share one copy of their calendar, whisper and "is it an
  elemental" helpers (no behavior change).

## 0.141.0 — 2026-11-06

### Added
- **VR2.0 program upgrading** (VR2.0 p.107): the new ↑ button on a program row raises its rating and/or adds
  options. It's a programming task: base time = the new version's less the current one's, and the Computer Test is
  against the new rating; log days as usual. The program **keeps working at its current version** until the upgrade
  is done, then the GM's client writes the new version (no money moves; a loaded program counts as new object code).
  Command sets and frame cores can't be upgraded. Adding Limit makes the design smaller: base time 0, so it's done on
  the test.
- **Object code only** (VR2.0 p.107): a checkbox on a program's sheet, 25% off its price. It can't be upgraded
  until you write it yourself (that gives you the source code).
- How-To Guides: *Upgrade a program (VR2.0)*.

### Changed
- **Buying programs:** adding or removing a utility option on a bought program now charges or refunds the difference
  (the price comes from the design size, p.107); before, only its rating did. Ticking *Object code only* refunds 25%.

## 0.140.0 — 2026-11-06

### Added
- **VR2.0 command sets** (VR2.0 pp.104–105): orders a decker leaves on a host to run later.
  - **Command set…** on the Matrix tab (on a host): a name, the orders, and one or more Subsystem Tests (Control when
    in doubt; the GM names them). Each is the new *Command Set* operation with Deception: roll it from the Matrix tab,
    spend any Karma, then **Settle step** on its card.
  - **Complex sets** run from a **command-set program**: **New command-set program** rolls its design size, 1D6 × 20
    Mp (no test: the book gives it no rating). Pick it in Command set… and it uploads like a frame (size ÷ I/O seconds,
    p.91); once the upload finishes, a Control Test loads it, then its tasks.
  - **Undetected for 24 ÷ the host's successes against its tests, in hours** (48 if none). The host's sheet lists every
    set with its countdown on world time, and it reads "purged" once that runs out.
  - The GM marks a set **Executed** or **Purged**, **Cancels** an unfinished one, or **Changes** its remaining tests.
  - A set is finished on the connection and host session that started it.
- How-To Guides: *Leave a command set (VR2.0)*.

### Changed
- **Character sheet header:** one tidy grid with no dead space. The portrait now spans the name, race and condition
  rows (it was a small square with empty space under it); the shadowtalk fills the right column beside them; the stats
  band runs the full width, under the portrait too. Without shadowtalk, the rows take the full width.

## 0.139.0 — 2026-11-05

### Added
- **VR2.0 semi-autonomous knowbots (SKs)** (VR2.0 pp.140–141), the GM's mobile icons:
  - **New SK…** in the Actor Directory (GM, VR2.0 Matrix): pick its native host; MPCP rolls 1D6 + 6, persona ratings
    are checked (each ≤ MPCP, total ≤ MPCP × 3) or taken from the p.141 presets, and its Utility Pool rolls MPCP + 1D6.
  - **Utility Pool:** **Allocate…** on its sheet (a Free Action). One point per rating point, up to its MPCP; black
    hammer and killjoy cost 2; Initiative takes 1, 3 or 5 points (2D6, 3D6, 4D6). Restore and medic points stay locked
    until it regenerates on its native host. Allocated utilities are real programs, so every utility rule applies.
  - **It acts like a smart frame:** **Act…**, its MPCP as its Computer, its own security tally on each host; trace IC
    can't trace it.
  - **It moves:** Graceful Logoff to leave a host (it can't jack out), Logon to Host to arrive. A logon's tally is the
    destination's; its native host needs no test (its passcode).
  - **Repair:** arriving at its native host repairs everything and unlocks the pool; **Regenerate** there heals it at
    Medic or Restore strength equal to its MPCP, without the pool.
  - Ten boxes crash it for good: its tokens and combatants go, and the actor stays as the GM's record.
  - The p.141 sample table's "Pool: 9 to 17" for MPCP-8 is a misprint for 9 to 14 (MPCP + 1D6).
- How-To Guides: *Run an SK (VR2.0)*.

## 0.138.0 — 2026-11-05

### Added
- **VR2.0 smart frames** (VR2.0 pp.105–107), the last part of frames:
  - **A smart frame acts on its own.** Its sheet has **Act…**: a System Operation, an attack, Scan Icon or a
    maneuver. It rolls its DINAB rating as its Computer skill (no Hacking Pool or Karma), with its own programs and
    attributes, and none of these are the decker's actions. It works even after the decker jacks out (p.105).
  - **Its own security tally** on its host: its tests raise it, its sheet shows it, and the host's sheaf fires from
    it. IC it triggers goes after the frame, and trace IC can't trace it: it has no jackpoint of its own.
  - **Order…** on the decker's row gives it a basic order, a Free Action, while the decker is on the frame's host
    (p.107). The latest order shows on its sheet; it can also set an event trigger.
  - **Initiative:** Reaction = Core Rating, 1D6 + 1 per point given to Initiative (p.106). A smart frame joins a
    started combat its decker fights in, once; if the GM removes it, it stays out.
  - Its attacks have their own attacker identity: a lock or Track it holds ends when it crashes. Its Slow can
    suppress a hung IC on its own Detection Factor (released from its sheet).
  - The host's reactive IC (tar, data bombs, poison scramble) answers its tests; tar crashes its copy.
  - Decoy and Redirect Datatrail stay dumb-frame/decker operations.
- How-To Guides: *Run a smart frame (VR2.0)*.

### Fixed
- The GM's **Fire** button for a frame's event trigger (0.137.0) did nothing: the frame sheet hadn't registered its
  buttons' action.

## 0.137.0 — 2026-11-05

### Added
- **VR2.0 commanding dumb frames** (VR2.0 pp.106–107), the third part of frames:
  - **Command…** on each running dumb frame (Matrix tab, *Frames running*) gives it an order: a System Operation, an
    attack, Scan Icon, a combat maneuver, or an event trigger.
    - A command is your **Simple Action**, even for a Complex operation, and one command is one action: a second
      attack needs a second command (p.106).
    - You roll your own Computer, Hacking Pool and Karma; the frame's programs and attributes count (its Masking
      and Sleaze for the Detection Factor, its Sensor for Analyze Icon, its Evasion and Cloak for maneuvers).
    - The frame shares your datatrail: the host's successes go on **your** tally, and you must be on the frame's host.
    - A frame only executes programs: an operation needs its utility on the frame. It never logs on, logs off or
      waits for you.
  - **Weapon carriers** (p.107): a frame attacks with its own attack and attribute programs. Locks, Slow and an IC's
    crash tally treat the attack as yours; a Track run through a frame uses the frame's Sensor and dies with it.
  - **A frame core's DINAB** runs one of the frame's programs by itself, once per action of yours (a Free Action, no
    pools): a failed run costs the frame a point of DINAB, and all 1s crash that program (p.103, p.106).
  - **Decoy frames** (p.107): a Decoy command through a frame makes security go after the frame — every proactive IC
    attack on you goes to it, with no die — for as long as you stay inactive. Your own action (anything but a Null
    Operation) ends it for good, and so does the frame crashing. Trace IC still hunts you (same datatrail).
  - **Event triggers** (p.107): a frame with Sensor, and analyze (host events) or scanner (other users), at half the
    host's Security Value or more watches for an event you describe. The GM fires it from the frame's sheet; the
    report reaches you if you're on that host.
  - **Attribute attacks on frames:** cripplers and attribute utilities now lower a frame's Bod, Evasion, Masking or
    Sensor (its sheet shows the loss). Track, hog and black utilities still target only deckers.
  - Tar striking a frame's command crashes the frame's copy, not your deck's; a data bomb it sets off hits the frame.
- How-To Guides: *Command a dumb frame (VR2.0)*.

## 0.136.0 — 2026-11-05

**Restart the Foundry server after updating:** this release adds a new actor type (Frame).

### Added
- **VR2.0 running frames** (VR2.0 pp.105–107), the second part of frames:
  - **Upload frame** (the upload icon on a written, loaded frame core's row) sends the frame to the host you're
    logged on to.
    - It takes the frame's size ÷ your deck's I/O bandwidth in seconds (p.91). In combat each round counts 3
      seconds; outside combat the GM clicks **Upload finished**.
    - A squeezed frame needs **Decompress frame** first (a Complex Action).
    - Leave the host before it finishes and the upload is lost.
  - The frame then **runs as its own actor** (a new *Frame* type), owned by the decker's player. Its loaded
    programs are real, locked copies with their own wear.
    - If your persona token is on a Matrix scene, its token appears beside it.
    - The Matrix tab lists the frames you're running; each opens its sheet.
  - **When a frame ends:**
    - a dumb frame crashes when its decker leaves that host (p.106), even on a quick trip away and back;
    - a smart frame runs on without its decker (p.105);
    - any frame ends when its 10-box monitor fills, its host shuts down (p.53), or its host or decker is deleted;
    - the GM can delete one by hand.

    Its actor, token and combatants are then removed.
  - **Frames can be attacked** by IC and deckers, including with Limit: frame utilities. They resist with their Bod
    plus their Armor copy, and can use their Shield copy. Black IC does plain Matrix damage to a frame: it has no
    body to hurt.
    - Damage lands once per attack, even if the player and the GM both resolve it.
    - Effects other than damage (attribute attacks, track, hog, slow, trace) on frames come in a later release.
  - **Scan Icon** works on frames, and **Locate Frame** lists the smart frames on the host for the GM (p.115).
  - Commanding dumb frames and smart frames' own actions come in later releases.
- How-To Guides: *Upload and run a frame (VR2.0)*.

## 0.135.0 — 2026-11-05

### Added
- **VR2.0 frame cores and loading** (VR2.0 pp.105–106), the first part of frames:
  - **A frame core is a program:** on a program's sheet, set **Frame core** to *Dumb* or *Smart* and give it Bod,
    Evasion, Masking and Sensor. Their total may not exceed the Core Rating (the program's rating).
    - A smart core can put Core points into Initiative: Reaction = Core Rating, 1D6 + 1 die per point.
    - Its size is Core² × 2 (dumb) or × 3 (smart). DINAB raises the rating it's sized at: the book's Genie core,
      12 with DINAB-8, is 1,200 Mp.
    - Only DINAB, optimization and squeeze go on a core, whether or not *VR2.0 utility options* is on. A smart core
      must carry DINAB: it's the frame's Computer skill.
    - Write it with the programming button as any program. The Core Rating is capped at the programmer's Computer ×
      1.5 (rounded down), and DINAB at their Computer.
    - Changing a written core's attributes means writing it again (p.105).
  - **Loading:** **Load programs…** on a written core's row picks whole copies of your written programs.
    - Their ratings (options not counted) may total the Core Rating less its Initiative points.
    - It's a task like programming: Loading Rating = the total ÷ 2, rounded up; base time = LR² × 2 days; a Computer
      Test against the average rating, rounded up; tools and teams work as in programming.
    - The finished load is a copy: later changes to the programs don't touch it. A newer load replaces it, an
      abandoned one leaves it.
    - The core's row and sheet show the loaded programs and the frame's size: the book's Genie frame is 1,392 Mp.
  - Running frames (uploading, commanding, smart frames) come in a later release.
- How-To Guides: *Build and load a frame core (VR2.0)*.

### Changed
- A frame core never counts as a loaded utility on the deck.

## 0.134.0 — 2026-11-05

### Added
- **VR2.0 satellite links** (VR2.0 p.30, p.88), part of the *VR2.0 grid topology* setting:
  - **Satlink decks:** a **Satlink** checkbox and a dish choice on decks and the manual cyberdeck block, beside ICCM.
    A large portable dish is −1 to locate a satellite; a fixed-base earth station −2.
  - **Satellites are places:** **New grid → Create satellite** rolls an Orange-Average, Orange-Hard or Red-Hard
    (military or corporate) satellite's ratings on the p.31 table, with no reduction.
  - **Getting on:**
    - At a satellite-uplink jackpoint, **Locate satellite** on the Matrix tab is a Computer Test against the
      Satlink table: open country 2–6, suburban 3, light urban 6, downtown 8, +2 in bad weather, less the dish.
    - A success locks onto that one satellite (base time 3 minutes); a Karma reroll can turn a miss into a lock.
    - Then Logon to LTG puts the decker on it.
  - **On the satellite:**
    - Logon to RTG reaches any RTG on earth, and Logon to Host reaches the hosts that use that satellite.
    - Its security tally carries into the RTG when that logon succeeds.
  - **Trace over a satlink** finds only the uplink. The decker is still traced, but there's no physical location,
    no response-times table and no dump.
- **Satlink signal lag:** −2 Matrix Reaction while connected through a satellite uplink jackpoint, whenever the Matrix
  uses VR2.0.

## 0.133.0 — 2026-11-04

### Added
- **VR2.0 trace on a grid, host networks and redirects** (VR2.0 p.36, p.47, p.117), part of the *VR2.0 grid topology*
  setting:
  - **A grid's trace IC loses interest** when the decker leaves its RTG's grids. It keeps hunting while they move
    between the RTG and its LTGs, and stops once they log on to a host, a PLTG or another RTG. Even a quick trip out
    and straight back counts. The GM gets a card. A trace that has already located the jackpoint stays located.
  - **Dump on locate:** when a trace from the RTG governing the decker's jackpoint (or one of its LTGs) locates them,
    the located card has **Dump the decker (GM)**. No killer is needed (p.47).
  - **Host networks:**
    - Logging on from a hub to a host behind it needs the connections found first: a successful Analyze Subsystem
      on the hub's Access, or on the subsystem the GM picks in the host's Grid section (*Connections hidden in*).
    - A logon along a host link, either way, counts as a Graceful Logoff from the host left behind. Its running
      trace IC add their ratings to the TN, and on success they crash and that host forgets the decker's tally.
    - Locate File and Locate Slave on a hub cover the whole network.
  - **One Redirect Datatrail per grid** (p.117). The host's opposing test is rolled against the Detection Factor
    less the jackpoint's trace modifier.
  - Suppressed IC stay suppressed while the decker moves between an RTG and its LTGs (p.47). They are also kept
    through a failed log-on elsewhere.
  - Dump shock after a failed log-on comes from the place the decker was really on.

### Fixed
- A spoofed-and-frozen trace that dies no longer keeps costing a point of Detection Factor.

## 0.132.0 — 2026-11-04

### Added
- **VR2.0 grid topology** (VR2.0 pp.14–30), a new world setting *VR2.0 grid topology* (off by default). Grids are
  Host actors with a **kind**: LTG, RTG or PLTG.
  - **Where a decker can go:** a decker logs on only where the book allows from where they are.
    - From a trid jackpoint, only an LTG.
    - From a workstation, remote-device or console jackpoint, only the host it's wired to.
    - From an LTG, its RTG, its hosts, or a PLTG it's an entry point of.
    - From an RTG, its LTGs or another RTG.
    - Between hosts, by open access on one grid, or along the links of a tiered or host-to-host network.

    The System Operation dialog lists only the places each operation can reach, and the GM can see why the others
    can't. Grids run only their own operations (logons, Locate Access Node, Make Comcall, Redirect Datatrail).
  - **Logons and moving around:**
    - A failed logon leaves the decker where they were.
    - A Karma reroll that turns it into a success moves them.
    - The Matrix tab shows where they are, and a new **Disconnect to grid** button takes them from a host back to
      its grid with no test (p.14).
    - Jacking out before logging on to anything is clean: no Graceful Logoff, no dump shock.
  - **Security tallies across grids** (p.29, p.116):
    - An RTG and all its LTGs share one tally, which sets off the RTG's sheaf.
    - A PLTG picks up the public tally when the logon into it succeeds, and its triggers fire then.
    - Another RTG starts fresh.
    - After a failed first logon, a public LTG remembers the attempt for 1D3 × 5 minutes of game time. A different
      jackpoint gets a fresh tally.
    - A host's tally is kept for the run, so stepping out and back in doesn't wipe it.
  - **Unlisted addresses** (p.114): a decker can only log on to an unlisted place once they know its address.
    - A successful Locate Access Node lets the GM reveal one.
    - Locate Access Node's dialog has a goal picker: +1 for a vague goal, −1 for a definite one.
    - The GM can tick known addresses on the decker's Matrix tab.
  - **The host sheet's Grid section:** kind, parent grid, links, PLTG entry points and unlisted, plus a *Reachable
    from here* list. An RTG's sheet has **Create LTG**.
  - **New grid** in the Actors directory (GM) creates any of the 50 printed RTGs and German LTGs (p.26–27) with their
    ratings, or an unlisted grid rolled as Easy less 2.
  - **Variable LTG ratings** (p.28), a separate optional setting: an LTG's sheet rolls 1D6 for −1, 0 or +1 to every
    rating.
- **Jackpoint kinds** (p.28–29) on the Matrix jackpoint behaviour, whenever the Matrix uses VR2.0:
  - Each kind sets the Trace Factor and the Access modifier: legal −2/−2, illegal +0/+0, workstation −4/−4, remote
    device +4/+4, satellite (Access +2), console (Trace −6).
  - The Access modifier applies to every Access Test (the logons, Graceful Logoff, Decrypt Access).
  - A console halves the system's Access Rating and Security Value in Access Tests, rounded up.
  - A jackpoint's kind, wiring and trace adjustment are fixed when the decker connects.
  - Existing jackpoints count as illegal access (+0/+0), so nothing changes for them.
  - Turning topology on lists, for the GM, any jackpoint whose wiring doesn't fit its kind.
- How-To Guides: *Set up the grids (VR2.0)*.

### Fixed
- Two System Operations started at once no longer lose the first one's security tally: a decker's operations now
  run one at a time.
- The GM's security-tally box on a decker's Matrix tab now saves.

## 0.131.0 — 2026-11-04

### Added
- **VR2.0 Decoy** (VR2.0 p.112), a new System Operation (Control, Mirrors): a decoy copy of the decker's icon, as
  strong as the test's successes. When a proactive IC attacks the decker (not trace IC), the active GM's client rolls
  1D6 first; at or below the decoy's successes the IC attacks the decoy instead, with none of the decker's defences or
  maneuvers. **Hit the decoy** (the GM) puts the full damage on the decoy's 10-box monitor; at 10 it's gone. One decoy
  at a time; a new success replaces it, and logging on to another host or jacking out ends it. A Karma reroll on the
  Decoy test changes its strength.
- **VR2.0 Null Operation** (p.117), a System Operation (Control, Deception) for waiting: the dialog's waiting period
  adds +1/+2/+4 (+1 per further 12 hours) to the host's base Security Value, and the GM can roll it secretly (every
  message goes to the GMs only).
- **VR2.0 Scan Icon** (p.117), a new Matrix-tab button: Computer against the targeted decker's Masking, lowered by
  your Scanner less its Sleaze. Each success buys one fact (MPCP, one Persona rating or Response Increase), chosen on
  the card; only what's chosen is shown, to the decker and the GM. A DINAB Scanner can run it on its own.
- How-To Guides: *Draw IC off with a Decoy (VR2.0)*.

## 0.130.0 — 2026-11-04

### Added
- **Persona tokens appear on jack-in.** A decker who jacks in at a Matrix jackpoint no longer needs a persona the GM
  placed beforehand: their persona token appears in the jackpoint's entry area (on its own free square, wholly inside
  the area) and the view pans to it; jacking out, a dump, or the session ending any other way removes it. The GM's
  client makes and removes them, so it works whatever the table's token permissions; if the GM isn't logged in, the
  jack-in still goes ahead and the persona appears when they are.
  - A persona the GM places and marks by hand is used instead and stays between runs, as before. **Keep this
    persona** (a pin on the token HUD) turns one that appeared on its own into a hand-placed one.
  - New optional **Matrix icon** in the Persona box on the Matrix tab (VR2.0 p.84): the persona token's image.
- How-To Guides: *Hit several IC with an Area attack (VR2.0)*.

### Changed
- A jackpoint session remembers its entry area: re-pointing the jackpoint mid-run doesn't move a decker who's
  already in, and deleting that entry area ends the session.

## 0.129.0 — 2026-11-04

### Added
- **VR2.0 utility options** (VR2.0 pp.102–104), a new world setting *VR2.0 utility options* (off by default):
  utilities carry options on their sheet, which change their size, design size and price (design size × the
  rating's price band) and how they play:
  - **Area**: one Attack Test against up to Area Rating targets, each at +1 TN per target; Armor gets +2 against it.
  - **Chaser / Penetration**: chaser cancels shift's +2 (but +2 more vs shield); penetration cancels shield and the
    defending decker's Shield utility (+2 more vs shift).
  - **Targeting** −2 TN; **Limit** to one target type; **Skulk** lowers the tally from crashing IC.
  - **One-shot**: fires once until Swap Memory; a tar win wipes every one-shot copy. **Optimization**: smaller.
  - **DINAB**: the utility runs itself as a Free Action (its rating is the Computer Skill in a System Test); it loses
    a point when it fails and crashes on all 1s; Swap Memory restores it.
  - **Squeeze**: must be decompressed (a Complex Action) after loading. **Sensitive**: works only on its maker's hosts
    (hosts have a Manufacturer field now).
- **VR2.0 programming** (pp.100–102): **Write a new program** on the Matrix tab starts a project that doesn't exist
  until it's written; the code button on any program row writes (or rewrites) it. The Computer (rating) test sets
  the task period (your Software concentration or Matrix Programming specialization rolls if higher), days of work
  are logged with tools or a team, and the program is usable once it's done. The first day of work locks the test's
  successes. Rating caps (Black Hammer and Killjoy: half your Computer, rounded up) and team limits are checked;
  the design is locked while it's being written, and an abandoned or failed new program stays unwritten.

- **How-To Guides inside Foundry**: the wiki's step-by-step guides (Matrix jackpoints, fat-bacteria zones,
  rituals, elementals, addiction, and the new *Write a program*), with their screenshots and animations, are now a
  journal in the *SR2E Player Guides* compendium.

### Changed
- The character sheet header shows nuyen and Good Karma as read-only readouts with thousands
  separators (no more widening the box for big balances). The pen button next to each adds,
  subtracts or sets it; nuyen goes through the money queue. Total Earned is still edited on the
  Bio tab.
- Combat sounds: 26 of the 34 are regenerated with ElevenLabs `eleven_text_to_sound_v3` (picked
  by ear against the old ones; heavy-auto, smg-burst, rifle-burst, rifle-auto, taser-single,
  melee, thrown and spell-illusion keep their v2 sound). The sound-effect generators now pin v3
  (v2 is deprecated, retiring 2027-02-01).
- Karma Pool buttons on a test card run one at a time on each device.

## 0.128.0 — 2026-10-30

### Added
- **VR2.0 utilities** (VR2.0 pp.97–100), under the VR2.0 Matrix rules:
  - **Black Hammer and Killjoy**: a decker's own black IC. Lethal (black hammer) or Stun (killjoy), Moderate
    on Blue/Green hosts and Serious on Orange/Red. A hit hooks the target: jacking out takes a Willpower test
    and the attacker gets one last attack. Unlike black IC there's no shot at the MPCP afterwards. The hook
    lets go when the attacker crashes or jacks out.
  - **Track**: a hit the target's Evasion can't match locks onto their datatrail (10 ÷ net successes turns,
    like trace IC). Relocate, against the attacker's Sensor, breaks it completely.
  - **Hog**: a virus that drains the highest-rated program on the target's deck at once and every Combat Turn,
    one program after another. Purge it from the Matrix tab (it takes the infected program with it).
  - **Slow**: costs proactive IC its actions (10 Initiative each). An IC left with none hangs for the turn;
    suppress it (a point of Detection Factor, no tally) to keep it out of later turns.
  - **Steamroller**: Deadly damage against tar baby and tar pit only, and tar can't strike it.
  - **Restore**: repairs icon attribute damage (TN = the damaging program's rating).
  - **Evaluate decay**: a GM macro (`macros/evaluate-decay.js`) rolls the end-of-run decay once for every
    evaluate program; deckers buy points back with Karma from the program's row.
  - The GM can **waive** a lock's last attack from its whisper (IC or decker), so a missing player can't
    hold a jack-out open.
- Swap Memory now also reloads a program that was unloaded (a hog purge).

### Fixed
- The character sheet's nuyen box is wider, so six- and seven-digit balances fit.

## 0.127.1 — 2026-10-30

### Changed
- **Award Nuyen: pay per runner.** Next to the payout, pick *per runner* and type the job's rate once
  (say 20,000¥): every ticked runner gets that much. *In total* still splits one sum.

### Fixed
- **Decker against decker in the Matrix (VR2.0 rules).** Since 0.116.0, a decker attacking another
  decker who was connected never got the attack admitted, so the defender's Resist button waited and
  then gave up. The GM's client now admits such attacks itself (a GM must be online, as for IC).

## 0.127.0 — 2026-10-30

### Added
- **Constructs** (VR2.0 p.52). Tick *Construct* on an IC (VR2.0 rules) and add its programs: one
  icon with one Condition Monitor.
  - **Attacks.** It attacks with the program you pick in the attack dialog, rolling the host's
    Security Value plus Threat dice.
  - **Threat dice.** The Threat Rating (Green 1, Orange 2, Red 3 at most) adds dice to every
    construct test except Initiative: attacks, resistance, maneuvers, tar, poison and worm tests,
    and the gray, ripper and black follow-up tests.
  - **Initiative** uses its lowest program rating.
  - **Build limits.** The sheet checks the build: capacity 2 × Security Value; no program over
    two-thirds of it; gray +1, black +2; armor, shield and shift 2 each; at least two programs.
    An invalid construct can't act.
  - **Reactive programs.** A construct's tar, worm and poison scramble programs are offered after
    a System Test like ordinary reactive IC. A winning tar crashes only that program, and so does
    destroying a worm; the construct goes on.
  - **When it crashes** (its monitor fills), every program stops, including any black program's
    hold on a decker.
  - **Not allowed:** data bombs, exploding scramble, being a hidden trap, cascading, and party IC.
  - **Crash tally.** Crashing a construct adds its highest program rating to the decker's tally.
    The book doesn't say; this is our call.
- **Shield works against black IC** (p.100). When resisting a black IC's hit, the decker may use
  Shield first. Shield successes come off the attack. If none are left, the attack stops: no
  damage and no hold on the decker. The Shield loses its point once.

### Changed
- **Award Nuyen is one simple dialog.** Both Award Nuyen macros now open the same window: type the
  payout and it splits evenly across the ticked runners as you type. To give someone a different
  share, type their amount; the others split the rest (↺ puts them back on an even share). A line
  at the bottom shows what's paid and what goes to the communal pot. The four split modes and the
  share box whose meaning changed with the mode are gone. Selected tokens start ticked; with none
  selected, the players' own characters do. Re-import `macros/award-nuyen.js` if you installed the
  old copy (the old one still works). Scripts can open it with `game.sr2e.awardNuyen()`.

### Fixed
- Black IC's psychotropic effect and PCPIC use the program's subtype as it was when the IC hit,
  not its current setting.
- A tar strike interrupted after it won, before its consequences were written, is finished by the
  GM's client: the utility and the tar crash, and a tar pit's corruption lands.

## 0.126.0 — 2026-10-30

### Added
- **Optional IC from Virtual Realities 2.0** (pp.51–53). Each is a per-IC choice on its sheet; IC
  that don't use them behave as before.
  - **Expert IC.** Shift 1–3 dice between the IC's attack and its damage resistance. Expert
    Offense-2 on a Red-6 host attacks with 8 dice and resists with 4.
  - **Cascading IC.** Each missed attack adds 1 to the Security Value it attacks with. Each hit the
    decker fully neutralizes adds 1 to its rating (Power, a crippler's target number, a trace's
    factor). Both are capped by the Cascading IC Table; percentages round down. A crash, the GM's
    **Reset**, or changing the IC's program, rating or host starts it over. Cascading attacks on a
    decker in the Matrix are rolled by the active GM.
  - **Party IC.** Select IC tokens and use **Form party IC with selected**. A party of N attacks at
    +N target number, and a decker hits a member at +N unless an *Area-effect utility* is ticked in
    the attack dialog. N stays as members crash. Capacity (ratings + options ≤ 2 × Security Value,
    at most Security Value ÷ 2 members) and the PCPIC rule are checked when it forms. Tar in a party
    gets −2 target number.
  - Constructs and Shield against black IC are a later part.

### Fixed
- **A Shield that cancels every attack success now stops the attack** (VR2.0 p.100). It used to
  let the attack's base damage through.
- A crippler or ripper attack on a decker in the Matrix can't be resisted, and so can't cost
  attributes, before the GM's client has admitted it. If the client is interrupted between the
  loss and its report, the GM's client re-sends the report.

## 0.125.1 — 2026-10-29

### Added
- **The core Shapeshifter critter has its animal forms** (core p.234). Bear, Fox, Leopard, Seal,
  Tiger and Wolf forms are under *Forms*, each with its Natural Attack ((A + 1)(A)). Keep the one
  your shapeshifter is and delete the others. Bear and dog use the "Large" stat block (p.230:
  "a large, well-formed member of its species"). Its Essence is now the printed (8), and its cite
  is p.234. The fox's printed −1 Reach is in its attack note, as on the core Fox, because the
  sheet has no negative Reach.

### Changed
- **An NPC shapeshifter in an alternate form uses only that form's weapons.** Untagged weapons and
  the Unarmed Strike stay with the printed (human) form. Other NPCs with forms keep untagged
  weapons in every form, as before.
- Melee defense offers a shifted NPC shapeshifter only its natural attacks, not generic Unarmed. A
  defender who shifts while the dialog is open, or whose chosen weapon is deleted, gets a warning
  instead of a roll. This also covers characters in animal form.
- The NPC sheet marks weapons the current form can't use "(other form)". Its armor inputs show the
  active form's armor, so "With worn armor" no longer counts a form's natural armor as worn.

## 0.125.0 — 2026-10-29

### Added
- **Shapeshifters** (Shadowrun Companion pp.36–38; core pp.227–229). Pick race *Shapeshifter*
  (the Companion module ships one race item per species) and a species: Bear, Fox, Leopard, Seal,
  Tiger or Wolf.
  - **Forms.** The header's *Shift to animal / human* button is the Complex Action. Each form's
    Attribute modifiers apply after the base cap of 6 with no racial maximum, plus the animal
    form's Initiative dice, Reach (shown in the melee dialog) and the bear's Dermal Armor (+2 Body
    dice).
  - **Animal form.** Worn armor and carried weapons stay behind; only weapons whose *Form* is
    `animal` can be used. Social skills, Centering, Killing Hands and adept powers are refused.
    Shifting rejects installed cyberware, and no-one can install it in animal form; a player
    can't install it in human form either (the GM may).
  - **Creation.** The priority panel switches to the Shapeshifter Character Creation Table and
    warns until Race is A, when Magic doesn't match the tradition, and that there are no free
    contacts.
  - **Dual-natured.** Astral combat treats a shapeshifter as dual-natured. A magician projects
    only in human form, with Strength, Quickness and Body as its astral attributes.
  - **Regeneration (Physical only).** Damage is tracked by where it came from. In animal form,
    damage taken there heals Essence boxes each Combat Turn and human-form damage half that, from
    one budget. Silver and Physical Drain heal 1 box a minute. Nothing regenerates in human form.
    Ticks happen as each Combat Turn passes; out of combat, *Regenerate* asks how many minutes.
  - **Death checks.** A Deadly wound in animal form posts a GM card: roll 1D6, dies on 1 (1–2 for
    massive tissue injury, Drain, or silver mixed with other damage). Regeneration waits until it's
    rolled. Damage of Body + 10 kills in any form. A surviving magician gets a Magic loss check.
  - **Silver.** Weapons and ammunition have a *Material*. Against a shapeshifter the damage
    resistance dialog offers "Silver weapon" (+2 Power, +1 Damage Level), ticked already when the
    attack was silver. The bane is set per creature (a few shapeshifters fear gold instead).
- **NPC forms and shapeshifter critters.** An NPC can hold alternate forms, each a full stat
  block, switched with the buttons on its sheet; weapons can be tagged to a form. *Shapeshifter*
  on an NPC turns on core Regeneration: wounds vanish at the start of the next Combat Turn, with a
  death check when it goes down. The core Shapeshifter critter has it on.

## 0.124.0 — 2026-10-29

### Added
- **Second-hand cyberware** (Street Samurai Catalog p.100; Cybertechnology p.42). Tick
  *Second-hand* when buying cyberware, or on its sheet. It's a condition on standard, alpha or
  beta ware, never delta.
  - It costs half the new price at its grade, with the same Essence and installation.
  - Ticking or unticking it on a bought item charges or refunds the difference.
- **The second-hand Resistance Test.** Once per adventure, when it's crucial the part not break,
  the GM can call it from the item sheet's *Resistance Test* button.
  - It rolls 5 dice against the GM's TN (default 4, up to 8 for a crucial strain).
  - Character modifiers (wounds and the like) don't apply.
  - Karma rerolls cost 2 per die re-rolled.
  - With 0 successes the GM presses *It fails* on the card. That closes the test to Karma and
    marks the part **failed**: it must be replaced.
- **A failed part stops working.** Its attribute, Reaction and Initiative bonuses drop, but its
  Essence still counts.
  - A cyberweapon stops attacking.
  - It sells for 0¥, can't be repaired, re-graded or re-rated, and only the GM can clear the
    failure.
  - A failed cyberlimb is a GM reminder, as in cyberware damage (Cybertechnology p.49).
- The character sheet tags second-hand ware "2nd-hand", and "⚠ FAILED" once it fails.

## 0.123.1 — 2026-10-29

### Fixed
- The **Pole Arm**'s note cited the combat chapter's (Str+3)S (p.101) while the item uses the
  Street Gear table's (Str)S (p.254). The note now matches p.254 and mentions the p.101 difference.

## 0.123.0 — 2026-10-29

### Fixed
- **Rat shamans get their +2 dice for conjuring Spirits of Man** (core p.121) on city, hearth and
  field spirits — the totem's bonus was stored for the whole group and never reached those
  domains. It counts for the Conjuring and the Drain pools.
- The spirit sheet's **Attack** tooltip shows the attack the spirit really makes (its dice, Power,
  level and Stun) instead of a generic "(Force)S or M".

### Added (for content modules)
- A spirit profile's attack can take its Power from **Strength** instead of Force
  (`attack.power: "strength"`) — the Cyberpirates ancestor spirit's (Strength)M Stun.
- Spirit **groups** for totem bonuses (`CONFIG.SR2E.spiritDomainGroup`, `spiritDomainInherits`): a
  totem's bonus for a group reaches its domains, and a domain can inherit its group's best bonus.
- `CONFIG.SR2E.spiritPortraitBase` lets a module ship portraits for a spirit type it adds.

## 0.122.0 — 2026-10-29

### Fixed
- **NPC Essence can go above 6.** Critters print Essence the old 0–6 limit couldn't hold: vampires
  2D6, shapeshifters 8, Paranormal Animals' Nosferatu 7. Foundry silently cut such values to 6
  (the Nosferatu loaded at Essence 6). There is no upper limit now: Essence Drain raises a being's
  Essence up to twice its type's maximum — 12 for humanoids (p.217) — which the GM applies.
  **If you imported a Nosferatu (or another high-Essence critter) before this release, check its
  Essence: if it reads 6, set it by hand** (re-importing would lose your edits to it).

### Changed
- **The NPC sheet's Essence is editable** (it was read-only), so you can enter a rolled 2D6 or
  track drain and loss. A blank entry saves nothing; a negative one is refused. A hand-kept signed
  Essence (Cybertechnology) now shows beside it instead of replacing it.

## 0.121.0 — 2026-10-28

### Removed
- **"Cybertorso"** is gone from the cyberware compendium. Like the Partial limbs retired in
  0.117, it was a placeholder from the system's first build (in no SR2 book, values never
  verified). The Cybertechnology module ships the real Cybertorso. Copies already in a world are
  untouched and still count as a torso.

### Added
- **Bioware damage (Shadowtech p.6; optional setting "Bioware damage", off by default;**
  docs/archive/plans/PLAN-bioware-damage.md).
  - **Damage:** a single physical hit of Deadly severity can damage a character's bioware. The
    GM's card rolls 1D6 − 3 for how many implants are hit, then picks them at random (dermal
    bioware is exempt). Each implant rolls 1D6 for its damage: −1 if cultured, +1 if
    secondhand, and a secondhand 7 destroys it (p.12).
  - **Effects:** each implant has its own 10-box track. At Serious or worse it stops working
    until healed below Serious; past Deadly it's destroyed and can only be replaced.
  - **Healing:** the **Heal** button on the bioware row heals the implant by itself, in half
    the usual time. With Calendaria, that time passes on the game clock.
  - **GM editing:** the item sheet has damage and "destroyed" fields for the GM.

## 0.120.0 — 2026-10-28

### Added
- **Permanent damage from Deadly wounds** (core p.113–114; docs/archive/plans/PLAN-deadly-permanent-damage.md,
  plan and code approved by Codex). When a character or NPC takes a Deadly wound, a card asks for
  the **permanent damage roll**: natural Body plus dermal armor against TN 4, +2 if a trauma patch
  was used.
  - **0 successes:** a vital organ is damaged. One attribute (1D6: Body, Strength, Quickness,
    Intelligence, Willpower or Reaction) drops by 1 permanently, along with its racial maximum.
    The whole healing takes twice as long, and healing needs a doctor's continuous care.
  - **1 success:** a limb, ear or eye is mangled and needs a replacement. The base healing time
    rises by 50%.
  - **2+ successes:** nothing lasting.
  - **Healing waits:** Heal waits until the roll is made.
  - **Sheet panel:** shows a waiting roll and every result so far. The GM can **Void** a
    result, which undoes it; the roll is then waiting again. **Care ends** stops a stage that
    needs continuous care.
  - **Karma:** none on this roll, so two devices can't both charge it.

### Fixed
- **Raising an attribute above its racial maximum with Good Karma** (double cost, with the GM's
  agreement, core p.192) now actually raises it. The racial maximum used to cap every character,
  so the purchase bought nothing; it now caps characters only during creation. A raise that
  wouldn't change the rating is no longer offered.

## 0.119.0 — 2026-10-28

### Added
- **Healing on the game clock (Calendaria).** When the Calendaria module is active, healing
  that takes time now takes game time (SR2E p.111–115; docs/archive/plans/PLAN-healing-clock.md, reviewed
  and approved by Codex). Without Calendaria, or with **Healing on the game clock** switched
  off in the settings, healing resolves at once as before.
  - **Heal**, **First Aid** and **Recover Stun** roll as usual, then the level or Stun box comes
    off by itself when its time has passed. A card gives the date, and a natural-healing stage
    gets a Calendaria note (GM-only unless **Players see healing notes** is on). The next stage
    starts when you click Heal again.
  - Physical and Stun recover side by side.
  - **Interruptions:**
    - Any new damage stops Stun rest, and a re-roll can't beat the first roll (p.112).
    - A new wound, or any other healing, stops a stage under way, and a card says to roll again.
  - **Dying characters:**
    - Past the Physical column and untreated, a character takes an extra box every 10 minutes
      of game time (p.111).
    - First Aid, self-stabilizing or a doctor stops it, each from the moment it happened, and
      time already owed is charged first.
    - At the death threshold the GM gets one private card; nothing is deleted.
  - **The first hour:** First Aid and Treat ask before treating a wound more than an hour old
    (p.115, p.155).
  - **GM controls on character, NPC and spirit sheets:** Finish now, Interrupted, Cancel,
    Under care, Care ends, Survived, Settle and Clear stuck start.

## 0.118.1 — 2026-10-24

### Fixed
- **Healing now follows SR2E pp.111–115 and p.155.** An audit of every healing path against
  the book found these problems:
  - **First Aid on a Deadly wound** healed it to Serious. First aid can only **stabilize**
    a Deadly wound. If the Biotech test fails, the patient rolls natural Body against TN 10
    to stabilize themselves.
  - **First aid never reduces a wound by more than one level**, and it is of no use once
    magical healing has been applied. Both now ask before treating again, since whether
    these are new injuries is the GM's call. The card gives the treatment time (10/20/30
    minutes divided by the successes).
  - **Natural healing** rolled only the Wound Table test and healed a level at once. It now
    makes both tests:
    - the Wound Table test (natural Body against 2/4/6) decides whether the wound heals
      without medical attention;
    - the **Healing Table** test (TN 4/6/8/10) sets how long the stage takes: the base time
      divided by the successes, never under the minimum. The minimum lifestyle is also shown.
  - **A doctor can now heal a Deadly wound**, which previously couldn't be healed at all. The
    Heal dialog has the **Doctoring Table**: intensive care, long-term magical care,
    conditions, the magician +2, and natural Body and Willpower.
  - Light wounds' minimum healing time is 2 hours (it said 12).
  - **Magic loss (p.115):** a magician treated without the +2, or healed of a Deadly wound,
    rolls 2D6. A result under their Magic costs 1 point permanently.
  - **Treat and Heal reduce Physical overflow** first (p.115). A Treat/Heal card applies
    only once, and Karma bought on the casting reaches it.
  - Healing a Deadly wound by a stage clears the overflow, because the monitor drops to the
    next level's lowest point (p.113).

## 0.118.0 — 2026-10-24

### Added
- **Combat spells work like weapon combat** (SR2E pp.127–132, docs/archive/plans/PLAN-combat-spells.md).
  - **Per-target situation.** The cast dialog lists your targets, each with its own TN
    (Willpower for mana spells, Body for physical, **TN 8 for a vehicle**, p.109) and its own
    situation: **Can see it** (combat spells need line of sight), **Cover** (+4),
    **Visibility** (the p.89 table, for your vision type: normal, low-light or
    thermographic, natural or cybernetic — prefilled from your cybereyes and metatype),
    a **magical barrier / circle / lodge** it crosses (+1 per 2 points) and an **Other**
    modifier. **Your movement** (walking +1, rough terrain +2, running +4, p.83) applies too.
    Area spells ask after you place the area, listing who it caught.
  - **Who can be affected.** Mana spells don't affect vehicles or objects; Stun spells don't
    affect vehicles; a vehicle resists with **Body + ½ armor** and takes Physical damage on
    its own monitor. A target that can't be affected gets a one-line card saying why.
  - **The result follows the book.** A **tie does the spell's base level** ("the tie goes to
    the attacker", p.131) — it used to do nothing; 2 net successes stage it one level. The
    card says "Base: Serious Physical" (a combat spell has a Damage Level, not a Power), and
    the outcome reads "Smith takes Deadly Physical (10 boxes) — 3 vs 1 successes (net 2)".
  - **A 0-success cast still posts its card** ("Miscast"), so Karma can revive it.
  - **Rule of One (p.131):** an all-ones casting test is a misfire: Drain's TN goes up by 2.
    With Karma you're offered **Avoid an Oops** (1 Karma, p.191) first — the spell simply
    fails instead. The prompt and the card's button make one decision between them.
  - **Damage type is data:** spells have a **Damage type** field (Physical / Stun) instead
    of guessing from the name. Existing spells are set on load (Sleep and the Grimoire's
    Stun spells are Stun).
  - **Ram** (p.151): Force + successes against **twice** the Barrier Rating (combat spells
    face barriers at double rating, p.98); against a vehicle (Body + armor) each reduction
    is **Light damage**, applied with the card's **Apply** button.
  - **Special spells** (the Grimoire's touch spells, Slay, Spirit Bolt, Sterilize, Urban
    Renewal, Wrecker, any touch-range combat spell, or one marked **Resolve manually** on its
    sheet) post a card for the GM to resolve.
  - **Any magician can add unused Magic Pool** when resisting (NPCs too, p.129).
- **Multiple targets (p.129).** Target two or more and tick **Split the Force dice**: give
  each target its share of the Force dice (and of Magic Pool, Drain pool and Karma). Each
  target gets its own test at its own TN and its own Drain test at the full Force. The whole
  split is checked before anything is spent. (Foci and elemental aid stay with
  single-target casts.)

### Changed
- **Resisting a spell can't happen twice.** One device wins the resistance; from that moment
  the casting test is closed to Karma (Karma that loses the race is refunded). If a
  resistance is interrupted, the GM's **Mark resolved** finishes it from what actually
  landed — nothing is re-rolled or re-spent. Spell Defense given after the target resisted
  is refunded once.

## 0.117.3 — 2026-10-24

### Added
- **Phone companion sound switch.** A phone in companion mode is now silent by default, so
  sound comes only from the player's computer: it mutes that device's own Foundry volumes
  (music, ambient, interface — which also covers combat sounds and Dice So Nice), and the
  computer is unaffected. **Sound on this phone** at the bottom of the Status tab turns it on
  or off; leaving companion mode gives the device its own volumes back.

### Fixed
- (tests) The manipulation-damage Quench batch removes every area-spell template it creates,
  including one that lands late under a loaded run (it was leaving Flame Bomb templates on
  the viewed scene).

## 0.117.2 — 2026-10-24

### Added
- **See the area before you click.** When you pick a point on the map for an area spell,
  the area follows the cursor at its real size: a circle of the spell's radius (your
  Magic in metres, plus or minus the change you chose; p.130) with a ring on every token
  it would catch, and a label with the radius and the count. Also for a ritual's area
  (at the leader's Magic; the radius can still change at the effect), the Ice Sheet's
  square, and a grenade or launcher blast aimed at a point (its blast radius, before
  scatter).

### Fixed
- Esc to cancel picking a point on the map no longer also opens Foundry's main menu.

## 0.117.1 — 2026-10-23

### Added
- **Reaction is rollable** (e.g. a surprise test, SR2E p.84): click Reaction on the
  character sheet's Attributes tab, the NPC sheet's **R**, or tap it on the phone companion.

## 0.117.0 — 2026-10-23

### Added
- **Drop an eye accessory onto a cybereye** (Cybertechnology p.45). On the Gear tab, drop
  low-light, thermographic, a camera, an eye gun… onto a cybereye's row and it's fitted
  into that eye as an accessory row instead of becoming a separate implant.
  - Inside the eye's free allowance (.5 for a pair, .25 for a single eye) it costs no
    Essence; past it, the extra counts. It's refused only if it would take Essence below 0.
  - Bought at the eye's grade and the accessory's own Street Index, with no surgery;
    list price during character creation, where it counts toward Resources.
  - A weapon or tool laser in a pair asks which eye. Alt-drop fits it free.
  - One the character already owns can be dropped onto the eye too: it moves in and keeps
    its resale value (its grade must match the eye's).
  - Removing the row refunds what it cost; selling the eye refunds the eye and its
    accessories. An eye with bought accessories can't change grade (remove them first).

### Changed
- **One money queue per character.** Buying, selling, deleting, Rating/Grade changes,
  surgery, cybermancy, ammo merges, reloads, drug doses, quantity edits, conjuring and
  ritual materials, starting money and the Award Nuyen macros now happen one at a time
  per character, against the live balance, and every write is checked (a failed step
  is undone, or you're told exactly what to fix by hand). Overlapping clicks or a phone
  and a computer used together can no longer lose or duplicate nuyen.
  - The nuyen field on the sheet now adds the change you type to the current balance,
    so a purchase that lands at the same moment isn't overwritten.
  - Award Nuyen takes the pot first and puts any share it couldn't pay back into it.
  - Merging ammo boxes never loses resale value: boxes bought at different prices per
    round, or empty untracked boxes, are left unmerged.
- **Equipping a cyberdeck activates it** (GitHub #22): the Matrix tab uses the active
  deck, and equipping one now makes it active (switching any other deck off). The
  Matrix tab says when decks are owned but none is active.

### Fixed
- **Knowledge, Language and Special skills cost Skill Points** in character creation
  (SR2E p.46: "any skills from the Skills chapter"; GitHub #19). The native language and
  a Street lifestyle's local dialect are free: mark them with **Free at creation** on the
  language skill.
- **Sum-to-10 priorities** (Shadowrun Companion p.20) can repeat a grade — choosing one
  no longer swaps it with another category (GitHub #20) — and a total under 10 is valid
  ("may not exceed 10").
- **Adding a skill from the Knowledge or Language section** creates it there, linked to
  Intelligence (GitHub #21).
- A failed ammo merge restored the surviving box with a zero refund value instead of none.

## 0.116.2 — 2026-10-23

### Changed
- The roll labels 0.116.1 missed are localized too: ritual link, sending and effect tests,
  Centering, Ice Sheet, vehicle handling/position/crash tests, rated-item tests, and the
  cast and Drain notes (totem, focus, withheld dice, Aid Sorcery).

### Fixed
- **Cybereyes cost .2 Essence again** (Cybertechnology p.45). The core compendium's
  Cybereyes carried six catalogue accessory rows (low-light, thermographic, flare
  compensation, camera, cosmetic, retinal duplication), and every row counts, so a plain
  pair cost .7 Essence. It now ships with no accessories; each one is its own item in the
  same compendium folder. **GMs:** a cybereye bought before this still has those rows.
  Open it and delete the rows the character doesn't have.
- A drug brought in with **Import history** showed its internal key ("kamikaze") in the
  Substances list instead of the item's name until the next dose.

## 0.116.1 — 2026-10-23

### Changed
- The last English-only roll labels now come from the language file (`SR2E.RollLabel.*`),
  so a translation covers them: VR2.0 Matrix tests and black/gray IC, nets, drugs and
  addiction, astral combat, vehicle crashes and rams, ritual and conjuring Drain, spell
  learning and resistance, cybermancy, move-by-wire and scarring. The English text is
  unchanged. A unit test checks that every label key the code uses exists.

## 0.116.0 — 2026-10-23

### Added — Virtual Realities 2.0: the rest of the IC (VR2.0 ruleset)
- **Black IC** (p.47–50): lethal, non-lethal and psychotropic.
  - Its first hit locks the decker in: jacking out takes a Complex Action and a
    Willpower (rating) test, or pulling the plug, and the IC makes one more attack.
  - Each hit is resisted twice, by the icon (Bod) and by the decker (Body; Willpower
    when non-lethal, and Stun on a cool deck), with Hardening off the Power.
  - With the icon down the connection stays, the IC is +2, and the decker can only try
    to jack out.
  - A kill drops the link after the IC's shot at the MPCP.
  - Psychotropic IC implants cyberphobia (+rating on Computer tests, a test before
    jacking in), Judas, Matrix maniac or positive conditioning, with recovery tests on
    the Matrix tab.
- **Gray IC** (p.43):
  - blaster and sparky burn the MPCP when they crash the persona (sparky also jolts the
    decker);
  - rippers burn the persona chip;
  - tar pit corrupts every copy of a utility until it's reloaded after jacking out.

  The damage stays with the deck item until the GM fits a new chip.
- **Tar baby** (p.42): after a System Test, the GM can have tar strike the utility
  used. A win crashes that copy and the tar itself.
- **Trace IC** (p.45–47):
  - it hunts against the Trace Factor;
  - the location cycle counts Combat Turns, at round ends or by "Next turn";
  - Relocate spoofs a turn, and "Keep frozen" suppresses it;
  - jacking out leaves a datatrail;
  - success means −1 TN to IC attacks and +1 to every tally increase, plus a GM card
    with the Security Asset Response Times.

  Jackpoints gain a trace modifier.
- **Trap IC, data bombs, scramble (exploding, poison) and worms** (data, death, tape),
  offered to the GM after the System Tests that trigger them.
- **New System Operations:** Analyze IC/Icon/Subsystem, Decrypt Access/File/Slave,
  Disinfect, Redirect Datatrail and Defuse.
- **Host shutdown** (p.53): a sheaf step (or the host sheet) starts the countdown, with
  the final warning. Deckers still on it are dumped, and it refuses connections until
  reset.
- **Graceful Logoff** now runs its System Test (harder with traces locating) instead of
  being taken on trust.

### Fixed
- **Buying cyberware in play now runs the surgery.** 57 items in the system's cyberware
  compendium were stored as uninstalled "spares", so the Buy dialog never offered the
  Cybersurgery section (or charged their Essence until someone ticked Installed). They now
  arrive installed, as the cybersurgery rules intended. A spare is still possible: untick
  Installed. Rigger 2, Shadowtech, the Street Samurai Catalog and the Corporate Security
  Handbook have the same problem in their own packs, to be fixed in their next releases.

### Changed
- **Under VR2.0, a GM must be online for the Matrix to resolve.** The GM's client
  sequences connections, attacks, exits and IC effects. Players' clients record what they
  roll, and anything waiting is listed on the sheet. Being "in the Matrix" now follows
  the connection's record, and swapping decks while connected is refused.

### Removed
- **"Cyberarm (Partial)" and "Cyberleg (Partial)"** are gone from the cyberware compendium.
  They were placeholders from the system's first build (not in the SR2 core tables, values
  never verified, no limb type). The Cybertechnology module ships the real partial limbs:
  the cyber forearm, lower leg, hand and foot. Copies already in a world are untouched.

### Changed
- The sample contacts' 20 bespoke knowledge skills (Aircraft and Ground Vehicles B/R,
  Psychology, Tracking, Rumormill, Woodworking and the rest) and Glitch's Fuchi Cyber-6
  deck have their own icons. No compendium item uses placeholder art any more.

### Fixed
- `game.sr2e.cleanupQuench()` never removed chat cards (they have no name). It now sweeps
  the cards an interrupted Quench run leaves behind.
- Cybermancy: with "Delta clinic" ticked, the surgery dialog no longer tells the GM to roll
  the surgeon against the ordinary cybersurgery TN; the doctor's test is rolled on the
  proposal card.

## 0.115.0 — 2026-10-22

### Added — Cybertechnology: cybermancy (optional)
- **World setting "Cybermancy (Cybertechnology)"**, off by default. A character can go
  below 0 Essence only through a GM-confirmed operation at a delta clinic (pp.78–80):
  - the surgery dialog's **Delta clinic** box turns the purchase into a proposal;
  - the GM rolls the doctor's test against the survival table (by intended Essence,
    which includes the IMS);
  - on success, **Apply** charges once and installs the implant, an IMS (137,750¥) and
    the automatic-medication system. Every step is receipted, so an interrupted
    operation is **Resumed** (or **Cancelled and refunded**), never doubled;
  - on failure, **Confirm death on the table**.
- **Signed Essence** is derived for every character; the header shows it when negative.
  Every consequence uses it:
  - Willpower −1 per half point, up to 4 restored (never above the rating before
    cybermancy), and spells that raise Willpower are ignored;
  - +2 × |Essence| to magic cast at them, healing included (area spells per target);
  - +|Essence| to Charisma and social skills, the part below −2 doubled. It replaces
    the cyberware social penalty, with an "intentionally intimidating" box;
  - the halved overflow limit, and reminders for Reaction, Perception, Lost in the
    Details, astral presence and Karma at half rate (pp.80–83).
- **On the game clock:**
  - medication refills every 10 days (Refilled / Corp pays / Not refilled → death);
  - Chronic Dissociation Syndrome tests by the table. CDS adds +3 to all tests, kills
    in 3 + Willpower weeks, and can be treated (p.84);
  - each due event is whispered once and stays listed on the sheet;
  - Essence back at 0 or above suspends the schedules.
- **Better Off Dead (p.80):** healing a character out of overflow prompts the Willpower
  test; **Finalize** closes it to Karma and reads its final result.
- **Cancer (p.84):** the roll and its dates go into a GM-only journal; the GM confirms
  it and gets the onset and death notices.
- Every death is a GM click; nothing is deleted. A mistaken death is corrected with
  **Revive**.

## 0.114.0 — 2026-10-22

### Added — Cybertechnology: cyberware damage, repair and scarring (optional)
- **World setting "Cyberware damage and scarring (Cybertechnology)"**, off by default.
  When it's on, a Serious or Deadly physical wound on a character whispers the GM ONE
  card offering three checks.
- **Cyberware damage (p.44):** 2D6 against 6 or 10. On damage, the GM picks the piece;
  alpha, beta and delta grades get their 5-dice resistance; then the cybereye,
  cyberear, communications headware or cyberlimb secondary-damage table, with repair TN
  half the roll. Every effect stays until it's repaired, and a second wound adds
  another. Damaged items show ⚠ on the gear tab.
- **Dermal plating and sheathing (pp.47–48):** missed bonder or sealer treatments, the
  degradation check on later wounds from non-explosive weapons or magic (sheathing only
  on Deadly wounds), lost rating lowering the implant's Body bonus, and the street-doc
  repair price. Sheathing without sealer offers a Minor scar.
- **Scarring (p.56):** a Body test at TN = boxes taken plus the Scarring Modifiers;
  scars go into a list with the surgery that can treat them.
- **GM-editable throughout:** all of it is visible in a new "Cyberware condition" block
  on the gear tab. Each card action applies once, and a card refuses to overwrite a
  number you've since edited by hand. A "Wound card" button posts the card manually.

### Fixed
- Move-by-wire complications: an event recorded in the same instant as the event it
  depends on could be ignored. Dependencies are now resolved regardless of order.

## 0.113.0 — 2026-10-22

### Added — Cybertechnology: move-by-wire and reflex add-ons
- **Move-by-wire (book p.39):**
  - **Athletics and Stealth:** +1 to +4 dice by level, untrained tests included.
  - **Incompatible implants:** adrenal pumps and suprathyroid glands stop working
    alongside it. Other Reaction/Initiative enhancers (wired or boosted reflexes,
    reaction enhancers, synaptic accelerators) are flagged on the sheet and in the
    world-load report, but still count; the GM decides.
- **Reaction Enhancer (p.38):** capped at +6.
- **Reflex Trigger (p.38):** wired reflexes get an on/off switch on the gear tab.
- **Reflex check (p.53, GM):** for any cybernetic reflex enhancement, a Perception test
  at +1 TN per extra Initiative die, and Willpower to hold off. It only posts rolls.
- **Move-by-wire complications (pp.54–55):** world setting "Move-by-wire complications",
  on by default.
  - **Scheduled tests:** every 3–6 months of game time by level (30-day months). The GM
    gets one notice when tests come due, even after a big time jump, and can roll a
    stress test any time. Every outcome is a GM click on the card or the sheet's new
    "Move-by-wire & reflexes" panel.
  - **TLE-x:**
    - two treatments (TN 8, then 10), after which it's chronic;
    - a GM-toggled episode: Initiative −2 and Reaction −1D6;
    - chronic TLE-x prompts a seizure check on a Moderate or worse wound: Willpower
      (6), then 6M Stun resisted with Body only.
  - **CCSS:**
    - the implant stops working, and a new one is unaffected;
    - the sheet offers the hourly Body (5) survival test, the rehab weeks and cost (you
      deduct the cost), and the physician's recovery test;
    - the CCSS Recovery Table's permanent losses are calculated, never written into
      the character. "Intelligence level 0" overrides everything.
  - **Event log:** each complication event is recorded once and never edited, so a
    second GM, a double click or an old chat card can't apply anything twice. GM-made
    records can be voided from the sheet to undo them.

## 0.112.0 — 2026-10-22

### Added — Cybertechnology: cybereyes, bioware with cyberware, social penalties
- **Cybereyes (book p.45):**
  - **Single eyes:** a cybereye can be bought singly, at 60% of the price, .1 Essence,
    and .25 of accessories free. Switching between pair and single charges or refunds
    the difference.
  - **Graded eyes:** ⚠ alpha, beta and delta cybereyes now apply the grade BEFORE the
    .5 allowance, as the book says, so a graded eye with accessories over the
    allowance can change Essence. The world-load report lists them.
  - **Slot warnings, never blocks:** accessory rows get a kind (weapon, tool laser,
    camera) and an eye (left, right, both). The sheet warns about more than 1.2
    Essence of accessories in a pair, more than one weapon or tool laser per eye, and
    a weapon in an eye with a camera.
- **Bioware with cyberware (pp.56–57):**
  - **Adrenal pump:** loses 15% efficiency per cyberlimb, 10% per lower arm/leg, 5% per
    hand/foot, 20% for a cybertorso, and 50% more with a Reaction Enhancer. Each bonus
    rounds down (a Level 2 pump with a cyberleg, hand and torso gives +1, and +2
    Reaction).
  - **Suprathyroid gland:** only full cyberlimbs and a cybertorso weaken it, so one
    makes it useless.
  - **Enhanced articulation:** loses its Reaction bonus when cyberlimb Quickness
    actually raises Reaction, or when more than two limbs are cyber. Its extra skill
    die stays.
  - **Muscle replacement and augmentation:** 20% less Essence (or Body Cost) and price
    per full cyberlimb. The surgery preview counts it, including what a new limb does
    to muscle already installed.
- **Social penalties (optional, pp.57–58):** a world setting, off by default.
  - **Situational modifier:** characters take +1 TN per 2 points of Essence lost
    (beyond the first .5) on Charisma and social-skill tests. It's a pre-ticked box in
    the roll dialog, and the gear tab shows the number.
  - **Visibility:** each cyberware can count, be hidden (contacts only), be ignored
    (datajacks by default), or be flagrant (+1).
  - **Contacts:** each contact gets a check button that rolls Charisma at TN 3 plus the
    modifier and posts the Contact Reactions Table result.

## 0.111.0 — 2026-10-22

### Added — Cybertechnology's cyberlimb rules (book pp.30–31, 49–52)
- **Strength and Quickness become the average of a character's four limbs** (round
  down) once a full cyberarm or cyberleg holds one of them. A cyberlimb has a built-in
  Strength of 3 (a troll's, 8) plus its Strength enhancement; its Quickness is the
  character's plus its Quickness enhancement. ⚠ An unenhanced cyberarm therefore LOWERS
  Strength: a Strength 6 character with one becomes 5. The averages are capped at
  min(2 × Body, Body + 4) for Strength and min(2 × Quickness, Quickness + 4) for
  Quickness (bioware counts), and feed Reaction and Initiative; Muscle Replacement still
  doesn't raise Reaction.
- **Lead with one limb in melee:** the attack dialog offers each limb stronger than the
  average, at its Strength and +(its Strength − the average) to the TN.
- **Mismatched pairs:** a TN modifier equal to the difference between the arms'
  Quickness plus the legs', on Quickness tests and Quickness-linked skills (weapon
  attacks included), shown in the roll breakdown and the attack dialog.
- **Body:** +1 per pair of full cyberarms or cyberlegs (both sides set), plus the
  pair's Body enhancement (one per pair, up to +3).
- **Unarmed Power:** one cyberhand or cyberfoot +1, two or more +2 (a full limb has its
  hand or foot). Bone lacing's bonus applies instead when it's higher; cyberhands alone
  never offer lacing's physical-damage option.
- **Bone lacing** keeps its armor through two complete replacements (full limbs, torso,
  skull); a third costs 1 point, a fourth all of it.
- **Essence:** spurs, razors and fingertip compartments built into a cyberlimb cost no
  Essence, smartlinks and the orientation system .25, a tactical computer 25% less;
  cyberguns cost nothing in a cyberlimb and their table Essence outside one. Strength
  enhancement costs .4 Essence per point beyond 3 (a troll pays for every point),
  Quickness .3; a cybertorso halves that; hand, foot and lower-limb Strength costs none.
  Any item can override with "Essence in/outside a cyberlimb".
- **Price:** hand/foot Strength 65,000¥ per point (max +3); a lower arm/leg 120,000¥,
  or 60,000¥ next to an enhanced hand/foot; +10% for each enhancement type added to a
  limb that already has another. Both are recorded when the option is attached (and
  shown as checkboxes on the item), so moving other parts never re-prices it; attaching
  and detaching charge or refund the difference.
- **One enhancement of each kind per limb counts** (one Body per pair). A second is
  flagged on the sheet and still costs its Essence.
- The Cyberlimbs section shows each limb's Strength and Quickness, the averages and
  any cap, pair Body, unarmed Power, the coordination penalty and lacing replacements;
  each option shows its Essence and price where it's attached. NPCs keep their printed
  stats (their stat blocks already include their limbs).
- A GM report on world load lists the characters whose numbers change.

## 0.110.0 — 2026-10-22

### Added — cyberlimbs know what they are
- **Every cyberlimb records its type and side**, and every limb option what it adds
  (Strength, Quickness, Body, smartlink, device, weapon). Items from the core book and
  Cybertechnology are recognised automatically; anything else is set on the sheet or the
  item. This is the groundwork for Cybertechnology's limb rules (Phase 3).
- **A Cyberlimbs section** on the character's Gear tab and on NPC sheets lists every limb
  (type, side, full/partial) and every option, with the limb it's built into. It flags a
  limb with no type or side, limbs that overlap on one side (a hand under a full arm; a lower arm and a hand
  are separate parts and don't overlap, book p.30),
  and options whose limb is missing, uninstalled or not a limb.
- A limb option dragged onto a character now arrives unattached (its old link pointed
  into the actor it came from). Uninstalling a limb keeps its options' links;
  reinstalling restores them.
- On first load the GM gets a list of limbs to check (nothing is changed).

### Removed
- The old "attach to limb" dropdown in the cyberware rows (the Cyberlimbs section
  replaces it), and the unused `cyberlimbOptionSummary` helper, which miscounted options.

## 0.109.0 — 2026-10-21

### Fixed
- **A switched-off cybereye or cyberear module still costs its Essence.** Switching an
  installed accessory off used to give its Essence back; now it only stops the
  accessory's bonus. On the first load the GM gets a list of the implants this
  affects (delete a module's row if it isn't really installed).

## 0.108.0 — 2026-10-20

### Added — clinics, delta grade, secondhand bioware, starting money
- **Cybersurgery (Cybertechnology p.53).** Buying cyberware in play (not in character
  creation, not a spare) now includes its surgery. The Buy dialog shows the surgeon's
  TN for the GM to roll. The successes change the implant's Essence: 0 → +15%,
  1 → +10%, 4–5 → −10%, 6+ → −20%. The procedure's category sets the fee and the
  wound (core p.114): Minor Invasive 5,000¥ and a Moderate wound, Major 25,000¥ and
  Serious, Drastic 250,000¥ and Deadly. Both can be unticked, and several implants in
  one surgery can be priced as one procedure. A surgery that would take Essence below 0
  is aborted, and nothing is spent. A card records it all.
- **Delta-grade cyberware (Cybertechnology p.44):** Essence ×.5, price ×10. It needs a
  delta clinic (the GM's call). Cybertechnology supersedes the Street Samurai Catalog's
  "alpha and beta only".
- **Starting money (SR2E p.47).** Unticking "Creation in progress" offers to roll it:
  the unspent Resources at 10:1, plus 3D6 × 1,000¥, set as the character's nuyen
  (the roll goes to chat). Skip it to keep the nuyen as it is.
- **Secondhand bioware (Shadowtech p.12):** 40–60% off (you pick), the same Body Cost,
  and +1 on its damage-test rolls (a note). Changing the discount later re-prices it.

### Changed
- **Art inside the sample actors:** 181 skills, adept powers, programs and gear carried
  by the runners, contacts and critters now show their compendium art instead of
  placeholders. The critters' Natural Attack has a new icon of its own.
- **Roll labels are translatable**: skill and attribute tests (with defaulting),
  attacks, damage resistance, casting and drain, healing, first aid and knockdown now
  come from the language file. The English text is unchanged.

## 0.107.0 — 2026-10-19

### Added — the VR2.0 Matrix, part 2
In the Virtual Realities 2.0 ruleset (Settings → Matrix ruleset). The core Matrix is
unchanged.
- **Combat maneuvers (p.121–122).** *Maneuver* on the decker's Matrix tab and the IC
  sheet: evade detection, parry or position against the targeted icon. It's Evasion
  against Sensor, opposed; IC uses its host's Security Value; Cloak and Lock-On lower
  the TNs. A decker opponent gets an *Oppose* card.
  - A parry adds to the opponent's TN until its next attack.
  - A position attack gives the winner −TN or +Power on its next attack (picked in the
    attack dialog).
  - Evaded IC can't attack until enough turns pass (the decker's tally gains count as
    turns). A decker who lost an icon re-detects it with *Re-detect*.
- **Improvised attacks (p.123):** *Improvise* turns Bod and Evasion points into a
  one-shot attack. The points stay down until the attack is used.
- **Program wear (p.99–100).** Armor loses a point each time a hit gets through; Shield
  and Medic lose one per use. *Swap Memory* (on the program row) loads a fresh copy.
  The ratings shown are what's left.
- **Shield (p.100):** offered when a decker resists. Its successes cancel the attack's,
  against TN = the attacker's Computer skill (IC: Security Value). **Medic (p.100):**
  repairs icon boxes, at TN 4/5/6 for 1/2/3+ boxes filled.
- **Attribute attacks.** Crippler IC (acid, binder, jammer, marker; p.41) and the
  Poison, Restrict and Reveal utilities (p.98–99) lower a persona's Bod, Evasion,
  Sensor or Masking. A crippler never goes below 1. The damage lasts until the decker
  leaves the Matrix.
- **IC programs and defenses (p.41, p.50).** An IC's program (killer, the four cripplers)
  sets its class, so killer IC is white and triggers simsense overload. Shield or shift
  defense is +2 TN to hit it; armor is −2 Power against it.
- **Crashing IC feeds the tally (p.40).** The crash card asks the decker: *Suppress* (−1
  Detection Factor while on that system) or *Let it register* (+the IC's rating).
  Suppressed IC can be released from the Matrix tab, and its rating goes on the tally
  then.
- **Probe IC (p.42):** a host's probe rating rolls against the Detection Factor on every
  System Test, onto the tally.
- **Security sheaf (p.150).** Hosts list trigger steps (the host sheet's *Add step*).
  When a decker's tally crosses one, the GM gets a whisper, and an alert step raises
  the host's alert (never lowers it).

### Changed — your phone joins as you on Foundry v14
- **"Open on phone" signs a player's phone in as the same user on v14**, as it already
  does on v13, so targets and everything else are shared. v14 can't serve the system's
  join page, so the QR opens Foundry's own join page. Click **Let my phone in**: the
  computer goes offline for a moment so your name can be picked on the phone. Sign in
  there with your password, then click **I'm in** and the computer reloads. GMs still
  use a separate phone user, so GM automation runs on one device.

### Changed — ready for Foundry v16
- **Map areas are Regions on Foundry v14 and later.** Blasts, shotgun cones, area spells,
  Poltergeist, Ice Sheet and ritual areas used to be Measured Templates. v14 merges
  those into Regions and v16 removes them. On v13 nothing changes. On v14+ they're
  Regions with the same shape (built by Foundry's own conversion), owned by whoever
  placed them, in the area's colour (Regions have no texture, so smoke is a grey area).
  "Clear blast areas" and the "Clear Templates (this scene)" macro clear them either way.
- Drug effects and attribute tooltips read Active Effects in v14's new form too (changes
  under `system`, string change types, durations as a value and units). Nothing changes
  on v13.

### Fixed
- **A dose finishes once, however many devices are open.** A computer and a phone (or two
  tabs) loading together could each finish an interrupted dose: two dose cards, and the
  overuse Light Stun twice. Now the device that takes a dose holds it until it's done,
  and the server turns any other device away. If that device is closed mid-dose, the
  sheet lists the dose under **Unfinished doses**, and after 2 minutes the GM can
  **Force finish** it. The confirmation explains when that's safe. VR2.0 maneuver
  results apply once in the same way. See docs/archive/plans/PLAN-same-user-writers.md.
- **Increase Attribute is four spells, and Increase Cybered Attribute exists** (p.154–155).
  The compendium had one "Increase [Attribute]" with a +0(L) Drain. It is now
  Increase [Attribute] +1 to +4, Drain ((F / 2) + 1) at L/M/S/D (mana), plus Increase
  Cybered [Attribute] +1 to +4, Drain ((F / 2) + 3) at L/M/S/D (physical). Each sets
  its bonus on its effect, and the notes give the Reaction versions. A copy already on
  a character keeps the old Drain; drag in the new one.
- **A black-IC kill no longer disconnects the decker** in VR2.0 (p.124: the connection
  stays, and the IC's rating is +2 while the icon is down). Other crashes still dump.
- **Decker sheet: the deck and persona fields show what you typed.** They used to show
  the values derived from the active deck and loaded programs, so editing anything else
  on the sheet saved those as your own. The effective value is shown beside the field
  when it differs.
- **Team Karma can't be overdrawn.** Two players drawing the last point at once each
  got it. The active GM now debits the pool and credits the character in one step,
  so they get one between them, and the other player is told the pool was empty.
  Contributions burn the character's own Karma in the same step, and a second GM's
  changes go through the active GM too.

## 0.106.0 — 2026-10-19

### Added — the Virtual Realities 2.0 Matrix plays
The **Settings → Matrix ruleset → Virtual Realities 2.0** switch now changes play, not
just program prices. **Core Rulebook stays the default**, and a core world plays
exactly as before. Switching the setting reloads every client.
- **System Tests (VR2.0 p.19).** *System Operation* lists the VR2.0 operations. The
  decker rolls Computer against the subsystem (Access, Control, Index, Files or Slave),
  minus the loaded utility the operation uses. The host rolls its **Security Value**
  against the decker's **Detection Factor** (Masking and Sleaze, averaged), and the
  decker needs more successes. The host's successes go on the **security tally**,
  win or lose. The tally belongs to the decker's session with that host: it shows on
  the decker's Matrix tab (the GM can edit it) and on the host sheet. Karma on the
  decker's test re-decides the card but never adds to the tally twice.
- **Cybercombat (p.123–124).** The attack TN comes from the Cybercombat Target
  Numbers Table (Security Code against an intruding or legitimate icon). An attack
  utility has a Damage Level (L/M/S/D, p.98), which also sets its size multiplier.
  The attack dialog asks for one the first time and saves it. IC attacks roll the
  host's Security Value, at Power = Rating and a Level by Security Code. Damage stages
  up and down by 2s onto a 10-box track. The target resists once: IC with the host's
  Security Value, a persona with Bod against the Power less a loaded Armor utility.
  This works even when a player resists the GM's IC.
- **Simsense overload:** white or gray IC hurting a decker on a hot deck forces a
  Willpower test (+2 DNI-only, −2 ICCM); failure costs a box of Stun, and Deadly
  crashes the persona.
- **Dump shock (p.124):** crashing, or jacking out (the sheet toggle or a jackpoint)
  without a Graceful Logoff, posts staged Stun damage: Power = Security Value, Level by
  Security Code, cool deck and ICCM each −2 Power and −1 level, tortoise immune. It is
  resisted with Body and no armour. The core +2 TN dump shock doesn't apply in VR2.0.
- **Decks** (gear, cranial and the manual block) gain an ASIST mode (hot, cool or
  tortoise), DNI-only and ICCM (p.85). In VR2.0 these change Matrix initiative too.
  **IC** loses the core alert boost, gets 10 boxes and rolls (Blue 1 … Red 4)D6 +
  Rating initiative (p.120). **Hosts** show their five subsystem ratings and Security
  Value. The decker sheet **warns** when persona programs total more than MPCP × 3
  (p.84).
- IC *Detect Intruder* is the core book's; VR2.0 detection is the System Test, so the
  button is hidden there.

### Fixed
- **IC initiative** read a Reaction that IC doesn't have, so an IC rolled 1D6 + 0 in
  the combat tracker. It now uses its Reaction Time (core: code base + Rating).
- **Persona attributes** kept an unloaded program's rating until the next reload;
  unloading Masking now gives back the value on the sheet.

## 0.105.0 — 2026-10-16

### Added — netguns
- **Net guns fire nets** (Street Samurai Catalog p.72; the astral FAB-NG, Corporate
  Security Handbook p.103). A hit posts a **net card** instead of a damage card. The
  target clicks *Resist the net*: Strength (or Astral Reaction for an astral net) plus
  pool dice, against TN 5 (normal net), 8 (large net) or 3 (a normal net on a large
  target), and needs more than twice the attacker's successes.
- A net that holds pins **that token**: it can't move, and a net shows over it. An
  astral net holds only the astral form, never the body, and the player can't end the
  projection under it. **Escape** from the token HUD or the card, once per Combat Turn,
  the TN falling by 1 for every turn entangled. When escape is impossible (twice the
  attacker's successes is more than every die the victim has), the dialog says so.
- Karma on the attack keeps the net card current until it's resisted; the resist and
  escape rolls are applied at once, so they're closed to Karma.

### Added — art
- **17 contacts get painted portraits** in place of small icons: the GM archetypes the
  book never illustrated (Arms Dealer, Corp Contact, Decker, DocWagon Contact, Fence,
  Gang Member, Info Broker, Lone Star Contact, Shadowrunner, Shaman, Tech Specialist)
  and the Enemies (Corp Security Chief, Gang Lieutenant, Jilted Fixer, Rival
  Shadowrunner, Vengeful Ex-Employer, and the Bounty Hunter, who shares the core
  bounty hunter's portrait). Whisper's Shaman contact uses the new portrait too.
- **Icons for the last 16 items on stock art:** the six lifestyles, the eight magical
  traditions, the Assault Cannon Belt (100) and Taser Darts. Every compendium item now
  has its own art.

### Fixed — damage can't be resisted twice
- **A melee hit, a blast row or a shotgun-spread row could be resisted again,** landing
  the damage twice (a double tap on a phone did it). Each Resist button now resolves
  once: a second click says it's already been resisted, even from another device, and
  even if the result message is deleted. A cancelled Resist can still be tried again.
- **Two Defend dialogs (or Defend and Undefended together) could both resolve one melee
  attack.** Only the first now counts.
- **A melee hit and a manifested spirit's attack now name who resists,** so whoever
  happens to have a token selected can't roll (and use up) someone else's hit. A spirit
  attack with no target picked works as before.

## 0.104.5 — 2026-10-16

### Fixed — Foundry v14
- **On Foundry v14, living walls and wards didn't stop astral forms:** v14 links a wall's
  edge to the wall document instead of its canvas object, so the astral-barrier flag
  was never read and astral tokens walked through every wall. Reads both now (still
  works on v13).
- **Verified on Foundry v14** (14.369): the full in-Foundry test suite passes there.
- **Open on phone on v14:** v14 serves every add-on's `.html` file as plain text on
  purpose, so the system's own phone sign-in page can't load there. On v14 the QR code
  opens Foundry's normal join page instead, and the dialog explains the catch: the phone
  needs its own Foundry user (ask the GM for "<name> (phone)" with Owner on your
  character). Targets picked on the phone then belong to that user, not the computer's.
  v13 works as before.

## 0.104.4 — 2026-10-16

### Fixed — documents that fail to load are no longer silently skipped
- **An actor or item Foundry can't load is hidden from the world, and migrations never
  reached it,** so a migration written to repair exactly that value didn't. Example:
  imported pregens from before 0.29.15 kept a magic type the system no longer accepts
  and have been missing ever since. Each time the world loads, the GM now gets one
  warning naming every document that failed to load (items on a character included),
  with the reason in the console (F12). Nothing is changed automatically: check the
  document, and if it's an unchanged compendium copy, import the entry again (that makes
  a new copy; delete the old one yourself once you're happy).
- **Only the active GM runs migrations,** so two GMs loading the world together no longer
  both migrate it.

## 0.104.3 — 2026-10-16

### Fixed — from a code audit
- **Melee Defend could be used again.** When the GM's NPC attacked a player, the
  player's defense didn't close the attack card, so Defend or Undefended could be clicked
  again and the exchange re-rolled. A Full Defense win errored and never posted its
  result. The result message now closes the card from whoever's client owns it, and a
  card with a result refuses a second defense.
- **Selling could pay twice** (a double tap, or the sheet open on phone and computer).
  The item is removed first and paid for only once; if the payment fails it's put back.
  A price that changed while the dialog was open asks you to sell again.
- **Team Karma Pool:** two donations or draws at the same moment no longer overwrite
  each other.
- **Buying by drop** records what was paid before charging, and a failed write removes
  the item, so nothing is ever kept unpaid or charged without a record.

### Fixed — weapon stats checked against the Street Gear list (book p.254–255, p.279)
Concealability, damage, cost, availability and Street Index were already checked;
ammunition, firing modes, weight and reach now are too, for every core weapon. Every
difference was confirmed on a high-resolution render.
- **Three Sourcebook Updates guns (p.279) had pre-conversion stats:**
  - **H&K G12A3z** did 8S instead of **8M**, was unconcealable instead of
    concealability **2**, and had 33 rounds instead of **32**.
  - **Mossberg CMDT** did 8S instead of **9S** and couldn't fire **bursts**.
  - **Colt M22A2** couldn't fire **full auto**.
  - Their cost, availability and weight were also off (1,600¥, 2,200¥ and 1,400¥).
  Copies already in your world get the combat stats when it loads, unless you changed
  that stat yourself.
- **Weights** (shown on the sheet): every melee weapon, the crossbows, throwing knife
  and shuriken had none or the wrong one, and so did the Streetline Special, Defiance
  Super Shock, Uzi III (4 kg; it's 2), Defiance T-250 and FN HAR.
- All other ammunition and firing modes already matched the book.
- **Sample Runners carried weapons that didn't match the book:** Razor's and Tiger's
  katanas did (STR+3)S and couldn't be concealed (it's **(STR+3)M**, concealability 3),
  Razor's HK227 had no full auto, and Glitch's Fichetti, Hexen's Browning and Whisper's
  Walther had the wrong concealability. Fixed in the compendium, and in copies already in
  your world when it loads (unless you changed that stat). A test now checks every
  carried copy against the core weapon.
- **Neo-Anarchists' Guide weapons already in your world** get the module's corrected
  damage codes, the Eichiro Hatamoto II's stats and its shotgun ranges when the world
  loads (update that module too). Worlds already on 0.104.2 get the Hatamoto's ranges too.
- **Fields of Fire weapons already in your world:** the Barret Model 121 gets its printed
  Street Index (5) and the long Cougar Fine Blade its Concealability (5).

## 0.104.2 — 2026-10-16

### Fixed — weapons already on characters get the corrected range brackets
- **Content-module weapons:** when a world loads, copies of the module weapons whose
  range brackets were fixed this week (21 across the Street Samurai Catalog, Corporate
  Security Handbook, Neo-Anarchists' Guide and Rigger 2) are corrected on every
  character, token and loose item. Update those modules too.
- **Core weapons imported after 0.103.2:** a character imported from a compendium after
  that update kept its old brackets (an actor in a compendium is never migrated).
  They're corrected now as well.
- Only a weapon that still has the exact brackets it shipped with is changed: a range
  you edited by hand stays yours.
### Fixed
- **Whisper's Walther Palm Pistol** (Sample Runners) still had the old range brackets:
  0.103.2 fixed the weapons compendium and the copies in your world, but not copies
  carried by compendium actors, and an actor imported after the update is never
  corrected. It now has the hold-out brackets, 5/15/30/50 m (p.88). A test checks every
  compendium actor's copies.

## 0.104.1 — 2026-10-16

### Removed
- **Three weapons the core book doesn't print:** the FN FAL, Remington 990 and Ares
  Antioch-2. They cited pages (p.233–234) that don't contain them, and their stats
  came from an early import, not the book. The FN FAL's own note said it was "better
  classified as the FN HAR", which is in the compendium. Copies already on characters
  stay as they are. (Fields of Fire's Remington 990 Shotgun is a different, sourced
  weapon and is unaffected.)

## 0.104.0 — 2026-10-16

### Added — combat sounds
A short sound plays for everyone at the table when a character attacks, casts,
reloads, dry-fires, or sets off a blast. One sound per kind of weapon and how it
fired, not per weapon: every SMG on full auto sounds alike.
- **Guns** by class (pistol, heavy pistol, SMG, shotgun, rifle, sniper rifle, machine
  gun, taser, assault cannon, launcher), taken from the weapon's range brackets
  (p.88), and by what was actually fired: one round, a burst, or full auto. A burst
  cut short by an emptying clip sounds like the single shot it was. A weapon whose
  brackets match no class gets a generic gunshot, never silence.
- **Melee, unarmed, bows, crossbows, thrown weapons**; **grenade blasts and smoke**
  when the blast resolves; **one sound per spell category**; **reload** and the
  **empty-gun click** (heard only by the shooter).
- Each attack or cast plays once: Karma rerolls, drain and resistance tests and
  follow-up cards stay silent, and whispered or blind rolls are silent for anyone who
  can't see them.
- **Combat sounds** (world setting, on by default) turns them all off. Each player's
  Environment volume slider sets how loud they are.
- The two old sound settings now replace the built-in gun and spell sounds when set.
  Before, they played as a broadcast alongside everything else.

## 0.103.2 — 2026-10-16

### Fixed — 15 weapons had the wrong range brackets (SR2E p.88)
Every ranged weapon's brackets come from the Weapon Range Table, but 15 core weapons
shipped with numbers from no row of it, so shots at range took the wrong target
number. An AK-97 at 30 m was at short range (TN 4) instead of medium (TN 5).
- **Assault rifles** (AK-97, AK-98, FN HAR, Colt M22A2, H&K G12A3z): 15/40/100/250 m.
- **Shotguns** (Defiance T-250, Enfield AS-7, Mossberg CMDT): 10/20/50/100 m.
- **Sport rifles** (Remington 750, 950): 30/60/150/300 m.
- **Sniper rifle** (Ranger Arms SM-3): 40/80/200/400 m.
- **Hold-out pistols** (Streetline Special, Walther Palm Pistol): 5/15/30/50 m.
- **Grenade launcher** (Generic Under-Barrel): 50/100/150/300 m.
- **Assault cannon** (Panther): 50/150/450/1,300 m.

Copies already on characters are corrected when the world loads, but only while they
still hold the exact brackets they shipped with: a range a GM edited by hand stays.

## 0.103.1 — 2026-10-04

### Added — a phone can join while the computer is logged in
Foundry's join page won't let you pick a user who is already online, so a player
logged in on their computer couldn't open the companion on their phone.
- **Open on phone** in the Settings sidebar shows a QR code. Scan it with the phone
  and type your Foundry password (if you have one). The phone gets its own login
  and opens straight into the companion; the computer stays logged in.
- The dialog's address can be edited: a computer on `localhost` says so and asks for
  the address the phone can reach (e.g. `http://192.168.1.20:30000`).
- No password or session goes into the link, only your user's id and name.
- Logging out on one device doesn't log out the other.

### Fixed — mobile companion (found in Codex's review of 0.103.0)
- **"Open full Foundry on this device" didn't stick** after opening Foundry with
  `?companion=1`: the address switched it straight back on. The parameter now
  applies once.
- **A phone and a computer could disagree about the target.** Picks were ordered
  by each device's clock, so a computer running a little fast ignored the phone.
  Every map now shows whatever the server stored last.
- A target clicked on the map just after a phone pick could be lost, and a map
  click waiting to be shared could overwrite a newer phone pick.
- Two quick taps on the phone's target list could keep only one of them.
- A device switching back from the companion could be left without its map after
  an interrupted reload.
- **Shotgun spreads** from the phone spent ammo with the wrong cone. The phone now
  doesn't offer a spread and says to fire it from the map.

## 0.103.0 — 2026-10-03

### Added — mobile companion mode
A phone or tablet that logs into the normal Foundry address now gets a touch-first
character screen instead of the desktop interface, so a player can keep the map on
their computer and use the phone for their character. Every button runs the same
code as the desktop sheet, and the roll dialogs are the system's own, resized for
touch.
- **Status:** condition monitors (+ / −), attributes (tap to roll), Initiative,
  dice pools, Karma Pool and armor.
- **Skills:** tap a skill, or its concentration or specialization, to roll.
- **Combat:** a target list, then weapons with ammo, reload-from and Reload; tap a
  weapon to attack.
- **Targets, shared between the player's devices:** the Combat and Magic tabs list
  the tokens on the character's scene (combatants first, then nearest, with the
  distance). Picking one targets it on the player's computer map as well, with the
  usual reticle for the GM. Targeting on the computer updates the phone. The attack
  then knows its target and measures the range. Hidden tokens are never listed, and
  astral-only ones only for an astrally active character. Line of sight is the GM's
  call.
- **Magic** (Awakened characters): tap a spell to cast, Sustain / Drop, and Conjure.
- **Chat:** the latest cards with their buttons (Karma rerolls and the rest).
- Phones get one column, tablets two.
- **Things that need a map** are refused on the phone before anything is spent, with
  a message saying so: aiming a grenade or other blast weapon at a point (aiming at
  a target still works), and placing an area spell. A spirit conjured from the
  phone is summoned and bound as usual; its token is placed from a device with the
  map.
- **Automatic on touch devices** smaller than Foundry's 1024 × 768 minimum. A
  desktop window dragged narrow is not affected.
- **The map is switched off on that device** (Foundry's own "Disable Game Canvas"),
  and the "requires 1024 × 768" banner is removed.
- **"Open full Foundry on this device"** switches it back and restores the device's
  previous canvas setting. The choice is remembered per device; `?companion=1`,
  `?companion=0` or `?companion=auto` in the address also sets it.
- **Which character:** the player's assigned character, or a picker if they own
  several.

### Changed
- Every attack, spell and card finds its target through one helper. On a client
  with a map nothing changes; without one, the target and its range come from the
  token's document. Foundry doesn't share targets between one user's own devices, so
  a player's targets are kept on their user record and mirrored both ways.

### Fixed
- The spell-effects tests (Poltergeist, Ice Sheet) failed whenever a small scene was
  open: they now run on a scene of their own.

## 0.102.1 — 2026-10-02

### Fixed
- **Sheet titles read "TYPES.Actor.npc: Bartender"** instead of "NPC: Bartender" (since
  0.101.0): a nested `TYPES` entry added for the region behaviours replaced every
  Actor and Item type name in the language file. Flattened it; Bioware and Tradition
  items, which never had a type name, now have one. A test guards both.
- Releases now take their notes from the CHANGELOG, and fail if the version has none.
- The 22 core contact **items** (SR2E Contacts) now use the same portraits as their NPC actors.

## 0.102.0 — 2026-10-01

### Added — astral forms walk through walls; projection leaves the body
- **On the astral plane, walls don't stop you** (SR2E p.145):
  - An astral form or an unmanifested spirit moves through ordinary walls and
    closed doors.
  - Walls still block its sight, and physical bodies are unaffected (including a
    mage who is only perceiving).
  - **Existing unmanifested spirit tokens now pass walls too**, which is the rule.
- **Astral barriers:** a new "Astral barrier" option in the wall config.
  - A **living wall** or **fat-bacteria** wall stops everyone, and its doors work.
  - A **ward / circle** stops only astral forms.
  - The GM sees barrier walls in green on the Walls layer.
  - Each scene can turn the feature off (Scene config), and there's a world
    default.
- **Projection leaves the body** (p.146):
  - When a linked character starts projecting, an "(astral)" form token appears
    where they stand, and the body stays behind with a violet ring.
  - Ending projection removes the form.
  - If someone moved the body meanwhile, the GM is reminded of the search for it.
  - The GM's client creates the form (players can't create tokens by default), so
    a GM must be connected.
  - Unlinked NPC mages are handled as before: mark a token astral-only.

### Added — fat bacteria zones (Corporate Security Handbook p.103)
- Draw a region and add the **Fat bacteria zone** behaviour, strain FAB-1 or
  FAB-UV.
- **Speed:** in combat, with the movement limit on, an astral form moving inside
  the zone is held to normal astral speed (Astral Quickness × 4 per phase).
  - Outside a zone, a projection form can switch to **fast movement** from its
    token HUD.
  - Only the metres inside the zone are charged at normal speed.
- **Assense:** a new token-HUD roll for astrally active tokens (SR2E p.146). It
  takes +4 when made from inside a zone.
- **FAB-UV search:** with the zone's UV lights on, the GM selects the searchers
  and clicks **Search for astral intruders** in the behaviour's settings.
  - One Perception test at TN 6, +1 per 50 m², −1 per two searchers.
  - An aware intruder rolls Stealth against it. All rolls are GM-only.
  - A spotted intruder is visible to everyone while it stays in the lit zone,
    and the card gives the attack penalty.
  - Turning the UV off, or the intruder leaving, ends the reveal.

### Fixed — movement limit and region checkpoints
- A move that Foundry splits at a region edge (teleport regions, fat bacteria)
  was charged twice for the stretch after the edge. Each stretch is now charged
  once.
- A short first stretch of a long move no longer counts as running.


### Added — portraits for the 22 core contacts
- Every contact in **SR2E Contacts (NPCs)** has a painted portrait and token, based
  on its illustration in the core book (p.203–213), each in a setting of its own:
  the Bartender behind his bar, the Talismonger in her shop, and so on.
- The pack now sits in the **Core Rules → Actors** compendium folder.

## 0.101.0 — 2026-09-30

### Added — Matrix jackpoints: jacking in moves the decker's view to a Matrix map

A decker can now "go into" the Matrix on the map while everyone else carries on
in meat space.
- **The GM sets it up once per location**: draw a Region over the terminal or
  data port and add the new **Matrix jackpoint** behaviour. Point it at an
  entry area on a separate Matrix scene; optionally name it and link the Host the
  decker will face. Then drag each decker onto the Matrix scene once and mark that
  token **Matrix persona** from its token HUD, which also switches its sight on.
- **The decker stands in the jackpoint and clicks Jack in** on their token HUD.
  Matrix mode goes on, and *only their* screen switches to the Matrix scene,
  centred on their persona. Their body stays on the map with a cyan outline so
  everyone can see who's helpless.
- **Coming back**: Jack out (on the persona or the body), the sheet's Jack In
  toggle, being dumped, or the GM turning Matrix mode off all end it. The
  decker's screen returns to where they jacked in. A reload puts them back where
  they were.
- **Nothing leaks**: the button only appears at a jackpoint the GM placed, so
  there's no poking the sheet to find out whether a location has a Matrix map.
  The sheet's plain Jack In still works everywhere for quick tests, with no map.
- A persona is dimmed while its decker is logged off.
- System operations list the jackpoint's Host first.
- The GM is warned when a jackpoint has no entry area, points at its own scene,
  or leads to a scene no player can see.
- Player characters with linked tokens only; NPC deckers keep the sheet toggle.

## 0.100.0 — 2026-09-26

### Added — substance tracking, part 1 (Shadowtech p.85–88, p.95, p.100)

The groundwork for the full addiction rules (docs/archive/plans/PLAN-addiction.md). Each
character now keeps a record of every dose and every Addiction/Tolerance test.
- **A dose can't be half-applied.** Using a dose spends it and records it in
  one step. If the session drops mid-way, the rest (the effect, the overuse
  wound, the card) finishes on the next load, exactly once. An effect that was
  lost that way gets a **Re-apply (GM)** button on its card. An effect you
  ended is never brought back.
- **Addiction / Tolerance tests** now roll against the character's current
  ratings for that drug, which the GM can still edit. They wait until the
  drug's effect has ended, and each test can only be rolled once per dose.
- **Immunity:** once a character is immune, a dose is spent but does nothing.
- **ACTH** switches on an installed, inactive adrenal pump.
- **MAO**: a second dose while one is active has no further effect (p.100).
- Drug items given to another character don't carry the first character's
  unfinished doses.

### Added — substance tracking, part 2: the full addiction rules (Shadowtech p.87–88, p.99, p.100)

- **Substance time follows the GM's clock.** Each time the GM advances world
  time, the rules catch up:
  - a missed dose becomes **forced withdrawal**: +3 to every TN (+6 on
    spellcasting), and at least a Moderate Stun wound's Injury Modifier, which
    Initiative feels too. Every 24 hours without a dose lowers the Addiction
    Rating.
  - each **week addicted** costs ½ Essence (permanently) and a box off both
    condition monitors.
  - the ratings rise every Strength-th dose and fall after each clean period.

  Winding the clock back never undoes any of it.
- **Reports**: the GM and the owners get one whispered card per character
  listing what happened, each step once. A step that later stops applying
  (after a correction) is reported as a correction.
- **Death is the GM's call.** A week's loss adds a check with *Confirm death* /
  *They survived*. Essence at 0 is stated outright.
- **Karma** can be spent on a substance roll until the GM next advances time;
  after that the result is settled.
- A **Substances** section on the gear tab (NPCs: Drugs) shows each drug's
  uses, current Addiction and Tolerance (base), dependencies, state and next
  milestone. It also offers:
  - **Hold out longer** (owner): once per dose, Body or Willpower vs Addiction.
  - **Begin recovery** (GM): Willpower vs Addiction +1 / +3 / +4. Recovery is
    +2 TNs (+4 on spells), with Addiction −1 every three days. At base the
    character is no longer addicted and **rests for Addiction-many weeks** at
    +1 TN (+2 on spells), getting a box back every three days, and is then
    cured. The book gives no unit for the rest; weeks is the table's ruling.
  - **Cleansing therapy** (GM): removes a physical addiction and returns the
    lost boxes (no help for a mental one). **Gene cleansing** (GM) clears
    immunity.
  - A GM **correction**, recorded in the history.
- **Kamikaze** (p.99): every four uses take a box off both monitors for good.
  After uses equal to half the natural Body (rounded down), **cyberware and
  bioware stop working**: no attribute, Reaction, armour, smartlink, skillwire
  or cranial-deck benefit, and triggered bioware can't fire. They still cost
  Essence and count to the Body Index. A GM correction can restore them.
- **MAO** (p.100) limits an active adrenal pump: Level 1 keeps only its
  Reaction bonus; Level 2 keeps its Reaction bonus and gives +1
  Quickness/Strength/Willpower (Level 1's).
- NPC Essence is a stat-block number, so an NPC's Essence loss is reported
  rather than applied.

### Added — optional Calendaria integration for substance deadlines

With the **Calendaria** module active (nothing changes without it):
- The Substances section shows each next milestone as a calendar date and
  time, e.g. "dose due in 12 h (4 Jan, 05:30)".
- The GM's calendar gets **one note per character and drug** at its next
  milestone: dose due, withdrawal, a recovery or rest step, a clean-period drop.
  It moves as things change and goes away when there's nothing left to track
  or the character is deleted.
- Two world settings: **Substance deadlines on the calendar** (on by default)
  and **Players see substance notes** (off: the notes are GM-only).

## 0.99.0 — 2026-09-25

### Added — drugs and toxins: Use a dose (Shadowtech p.85–100)

For drug items that carry their data (the sr2e-shadowtech module's Kamikaze,
MAO, Hyper, Atropine, Cyanide and ACTH):
- **Use a dose** (the syringe on the gear row; NPCs get a Drugs section)
  spends one dose. It rolls the duration (Kamikaze 10 × 1D6 minutes; Hyper and
  MAO lose time per Body success) and applies the drug's attribute effects,
  e.g. Kamikaze +1 Body, +1 Quickness, +2 Strength, +1 Willpower, +1
  Initiative die.
- A toxin's card has **Resist (Body)**: Body only, no Combat Pool or armour,
  resolved once. For Atropine the GM posts the next 15 minutes' damage.
- **Addiction / Tolerance** tests after it wears off (p.87), with the ratings
  adjustable for doses taken.
- **Active drugs** on the sheet shows the time left and ends each effect.
  Nothing expires by itself; you end it when it wears off.
- Packs are priced per package: a six-dose inhaler charges once, sells back
  for the doses left, and counts once in character creation.
- NPCs now get extra Initiative dice from effects, as characters do.
- **Kamikaze** negates the first 4 boxes of damage taken after the dose,
  Physical or Stun, across as many hits as it takes (p.99). The damage card
  says "Kamikaze absorbs N", and a Knockdown Test works on what landed.
- **Hyper** adds half of any damage taken, rounded up, as Stun, and +1 to
  every target number (+5 on spellcasting; p.98).
- **Atropine** adds its TN penalties by skill (p.96): +1 on Active Skills
  (+2 in melee or a short-range Firearms shot), +2 on Knowledge, Language,
  Build/Repair, Technical (Biotech, Computer, Electronics) and Magic skills
  and spells. Damage resistance tests take none.
- The breakdown shows them as "+N drugs". Centering can buy them down like
  any other penalty; ritual stages don't take them.
- **A second dose of a stimulant** (Kamikaze) while the first is active
  deals a Light Stun wound (the first dose's absorption can soak it), and the
  new dose's bonuses and absorption are halved, rounded down (p.85).
- Effects count until ended, even past their listed time; a dose shrugged
  off to zero duration does nothing.
- Drug items dragged in before this update lack the new data: drag them
  again from the Shadowtech compendium. Doses already running stay as they
  were.
- Left to the GM (on the card): Kamikaze's long-term wasting, the adrenal
  pump interplay, concentration tasks other than spellcasting, and dose
  counting.
- A Knockdown Test is no longer offered when either monitor is already full
  (Hyper's extra Stun can fill the other one). This also fixes the overflow
  check, which read the wrong field.

### Fixed — neural bioware was charged the cultured ×4 twice (Shadowtech p.7)

"All neural bioware is cultured bioware. Body Cost and monetary factors are
already figured in to the listed values for neural bioware."
- Setting a neural implant's grade to Cultured multiplied its price by 4 and
  its Body Cost by 0.75 **again**. Its grade is now ignored for price, Body
  Cost, Body Index and the chargen budget, and the Buy dialog doesn't offer a
  grade for it.
- Moving an implant into or out of the neural system now re-prices it.

(Cultured ×4 for every other system was already applied, both at purchase and
when the grade changes.)

### Changed — skillsofts are bought ready to use (SR2E p.243)

- The item sheet's skill picker for a chip lists only the chip's own
  category. It no longer offers Build/Repair skills to an ActiveSoft.

The Buy dialog for an ActiveSoft, KnowSoft or LinguaSoft now asks **which
skill the chip holds**.
- The suggestions follow the Skill Type: your own skills first, then the
  skills compendium.
- It offers **Slot it now**, which defaults on. It starts off if you already
  run a chip for that skill; a chip that was already set up keeps its own
  choice.
- The chip is named "Firearms ActiveSoft" and takes the skill's linked
  attribute, so it works the moment it's dropped (with Skillwires or an
  access port).
- Buying with no skill asks again. A DataSoft has no skill field and never
  grants a skill.

### Fixed — drops that fail now say so

- A drag that couldn't be read used to vanish; it now shows a warning.
- A failure inside the Buy dialog used to look exactly like clicking Cancel.
  It now shows an error, and says so if the item was added but not paid for.

This is what made the player-reported "dropping a skillsoft does nothing"
impossible to diagnose. The next time it happens, the player will see why.

### Fixed — Refresh Item Art's summary no longer counts world items twice

It said "3 item(s) across 2 actor(s) and 1 world item(s)" when it had
refreshed 2 items on actors and 1 world item. It now reports the two groups
separately.

### Added — spirit services: fighting, running out, and the 24-hour rule (SR2E p.139–142)

- **Fight for me** (spirit sheet): fighting on the summoner's behalf is **one
  service for the whole fight**, however many foes (p.140).
  - A bound spirit's manifest attack now needs it. Once paid, the attacks are
    free, even after the last service went into the fight. **Stand down**
    ends it.
  - While fighting, using a power asks whether it is part of the fight (free)
    or a new service.
  - Uncontrolled spirits attack freely.
- **Running out**: when a spend uses the last service, the owner and the GM
  get a note. The spirit owes nothing more, so it is no longer bound and
  departs (p.141), after any service it is still performing. The sheet shows
  the status: Bound / Performing a service / Owes no more services /
  Uncontrolled / Departed. Nothing is deleted automatically.
- **Elementals are called and sent away** (p.141):
  - A bound elemental now starts **away**, with no token on the map; the
    summon card says to Call it.
  - **Call** (free) brings it to the map and starts its clock.
  - Each **24 hours** it hangs around, or keeps serving, uses up a service.
    The sheet counts the full days, and **Charge day(s)** takes them (never
    below 0).
  - **Send away** (free) charges any owed days, then removes it from the map.
  - An elemental whose Force runs out also gets its owed days charged as it
    vanishes.
- An elemental fighting for you can't start Aid Sorcery, Aid Study or Spell
  Sustaining until it stands down: one service at a time.
- The sheet's − and + now go through the same accounting, so + is a clean
  refund.

### Added — weapons against vehicles: APDS and anti-vehicle warheads (SR2E p.108)

- **Anti-vehicle rockets and missiles** keep their Damage Level against
  vehicles; the vehicle's armour still cuts their Power.
- **APDS** is the "special ammunition" p.108 mentions (the Sourcebook Updates,
  p.277):
  - vehicle armour counts at half its rating, both as the Barrier and against
    the Power, and the Damage Level still drops a step;
  - a Light-rated gun firing APDS can hurt a vehicle, and its hit stays Light.

### Added — NPC magicians perceive and project (SR2E p.145–147)

An NPC with spells (or a Magic rating) now has an **Astral** button on its sheet,
cycling Physical → Perceiving → Projecting, just like a character's. While
astral it gets the Astral Combat Pool and can make astral attacks. While
projecting it rolls Astral Initiative. Before, only dual-natured critters could
fight in astral space.

### Added — ritual sorcery (SR2E p.133–137)

A team of magicians casts a spell over hours at a target out of sight. The GM
runs it: a GM-only **🜂 ritual** button on any non-combat spell row opens the
worksheet.

- **Start** checks the rules:
  - no combat spells;
  - every member knows the spell and shares the leader's tradition;
  - team size ≤ the lowest Sorcery rating;
  - nobody is sustaining a spell;
  - each Magic Pool contribution is within that member's pool;
  - the lodge/circle is rated at least the Force.

  The contributions form the **Ritual Magic Pool**.
- **Materials** (Detection 100¥, Health 500¥, Illusion 100¥, Manipulation
  1,000¥ × Force) are charged to the leader, or marked as supplied.
- A GM-only card tracks the ritual step by step. Each test uses Ritual Pool
  dice only.
  - **Material link**: TN from the Material Link Table plus its modifiers.
    Skipped when the target is in sight or an astral guide spots it.
  - **Sending**: TN from the Sending Table.
  - **Effect**: only the leader's Injury and totem apply.
  - Hours are Force ÷ successes; 0 successes aborts.
  - **Finalise** takes the result after any Karma and closes the test.
- The effect posts its damage, healing or Ignite cards. The GM card gives the
  Spell Resistance TN (the higher of Force and the leader's Ritual Sorcery).
- **Sustaining** is recorded: leftover dice (leader Magic × dice hours), an
  elemental (Force days), or a locked-in team (+2 on everyone's Drain).
- **Drain** for every member, even after an abort. Each member rolls Willpower
  plus the leftover pool dice the leader assigns, their unused totem dice and
  any foci or spirit-aid dice the GM confirms. Physical if the Force exceeds
  their Magic or they are projecting.
- **Withdraw**: a member's dice leave the pool. If the pool empties, or the
  astral guide leaves, the ritual aborts.

**Left to the GM**:
- advancing world time (the card totals the hours);
- ending ritual sustaining;
- using up the foci or spirit services counted for Drain;
- noticing or tracking a sending;
- Poltergeist and Ice Sheet, which aren't offered for rituals.

### Added — nature spirits vanish at sunrise and sunset (SR2E p.139)

"Nature spirits vanish at sunrise and sunset, no matter what … All services end
at that time."

- A GM button in the token controls (☀ "Sunrise / Sunset") sends every nature
  spirit away. Its tokens go from every scene, its services end, and its actor
  is deleted. Turn off **Delete departed nature spirits** to keep the actor,
  marked departed with no services.
- **Automatic** (off by default): turn on **Nature spirits depart at sunrise
  and sunset**, and advancing world time past sunrise (06:00) or sunset (18:00)
  does it. Both hours are world settings. The summon card says how long until
  the spirit goes.
- A spirit whose unlinked token was turned into something else (say, an
  elemental) keeps that token, on its own actor.
- The shaman's sheet and summoning limit stop counting a departed spirit at
  once, so they can summon another.

### Added — Ignite, Poltergeist and Ice Sheet do what the book says (SR2E p.157–158)

- **Ignite**: target a character and cast. With **more** successes than the
  target's Body, it catches fire after 10 ÷ successes Combat Turns (rounded up).
  Then it burns at (Force)M, **+1 Power each Combat Turn**, resisted with Body
  and **half Impact armour**, and goes out after 1D6 turns unless someone clicks
  **🧯 Extinguish**. Each turn posts a burn card that the target's owner resolves.
  Outside combat the GM advances the burn from its card. On an object, the GM
  compares the successes with its Barrier Rating.
- **Poltergeist**: a successful, sustained cast places its area.
  - Anyone attacking into, out of, or through it gets **+2 visibility**
    suggested in the attack dialog. Smoke clouds now count along the line of
    fire too, not only at the target.
  - Everyone inside takes **(Force)L Stun**, resisted with **Quickness** and
    Impact armour, at the cast and at each new Combat Turn while it's
    sustained.
  - Dropping the spell removes the area.
- **Ice Sheet**: after a successful cast, click the map. A square of
  Magic × successes m² is placed. A token whose move crosses it gets a card:
  Quickness (TN 3) or fall prone; vehicles make a Handling or Crash Test (GM).
  "Clear blast areas" melts it away.

Rulings confirmed by the GM:
- Poltergeist's debris hits again each Combat Turn while it is sustained.
  The book only says it whacks targets with flying debris.
- A new fire burns the same turn it ignites.

### Added — restricted-use spells: exclusive and fetish-required (SR2E p.133)

When you learn a spell you can accept a restriction. It is permanent, and to
know the spell another way you learn it again; both versions then sit on your
sheet.

- **Exclusive**: the spell works **as if its Force were 2 higher**. Drain stays
  at the Force you cast it at. While you cast it you cast nothing else, and
  while you personally sustain it you cast no other spell, sustain no other
  spell, and use no other magical skill (Conjuring, Sorcery rolls, a Sorcery
  astral attack, learning). A spell lock or an elemental holding it frees you.
- **Fetish-required**: +1 Force with a **reusable** fetish (the one gear item
  you chose when learning; lose it and the spell can't be cast), +2 with an
  **expendable** one. An expendable fetish is used up by each casting, even a
  failed one. Restock it with gear of the learned kind (the 🔗 button on the
  spell row). The cast dialog asks you to confirm the fetish is in hand.
- A restricted spell can be cast at up to the Force you learned it at, even
  above your Magic (Drain is then Physical, on the Force you cast at).

"For the purposes of determining the spell's effect" (confirmed by the GM)
covers spell dice, resistance TN, damage Power and the area-spell withholding
cap. It does **not** touch the Magic Pool cap (still your Magic, p.85), the area
radius (still Magic, p.130) or quickening Karma (the Force you cast at).

### Changed — Spell Defense protects anyone you choose, a few dice at a time (SR2E p.132)

"When protected characters … are attacked by magic, the magician that allocated
the Spell Defense dice … can choose to use those dice to protect that target."
Neddy spends 2 on each of two chummers and keeps 2 in reserve.

- Every spell's Resist card (and the public summary of an area spell) has a
  **🛡 Spell Defense** button. A magician's player picks their magician and how
  many dice, and protects the card's target, or for an area spell the
  characters they have targeted (T). The dice leave the magician's pool at
  once. Line of sight is the GM's call.
- Resisting a spell no longer throws in **all** your own Spell Defense dice
  automatically. The Resist dialog asks how many of your own Spell Defense dice
  (Shielding included) to use, and how many **unused Magic Pool** dice (p.129).
  It also lists the allies who have protected you. Dice you keep stay in reserve.
- A grant that lands after the target has already resisted is refused (or, in
  the same instant, simply spent). The outcome shows which grants counted.
- Area spells now give each actor one Resist card, even with two linked tokens.

### Added — throw a grenade at a point on the map (SR2E p.96)

"First choose the intended target." That can be a spot on the floor, not just a
token. The attack dialog for grenades, rockets and missiles has an **Aim at**
choice, either the targeted token or **a point on the map**. For a point, you
click the map after Attack, and Esc cancels with nothing spent.

- The range bracket is measured from your token to the point using the **raw**
  distance: 12.4 m with a Str×3 = 12 m short range is Medium. A throw beyond
  extreme range is refused before the grenade is spent. If the range can't be
  measured (no token of yours on the scene), pick the range yourself.
- The aim is fixed when you throw. Targeting someone else before the throw
  resolves can't redirect it, and a launcher never falls back to whoever is
  targeted at launch.
- Thrown at nothing? The **Resolve Blast** button asks for the point when you
  click it, and Esc leaves it for later. Karma spent while you pick still
  counts.
- Scatter still follows the Scatter Diagram, relative to your throw.

### Fixed — Karma spent on an attack reaches its damage card

A ranged weapon's damage card used to be fixed once posted. If the attacker
rerolled failures or bought a success with Karma Pool afterwards, the damage
still staged against the old count. A miss posted no damage card at all, so
Karma could never turn it into a hit.

- The damage card now **follows the attack test** until it is resisted, just as
  melee and spell cards do. A miss posts a "Miss" card, and Karma that produces
  a hit gives it a Resist button.
- Resisting is guarded like damaging-manipulation spells:
  - It happens once.
  - It is refused if the attacker spends Karma while the resist dialog is open
    ("click Resist again").
  - Vehicles are covered too, and their outcome marks the card done.
- **Grenade / rocket and shotgun-spread launchers** follow Karma until they are
  launched. A launch always uses the attack's live success count. A launch that
  fails (no scene, no ground zero) can be retried, and a successful one freezes
  the launcher, showing the count it used.
- A shot declared through a barrier that missed and is then revived by Karma
  gets no Resist button; the GM resolves the barrier by hand.

### Changed — astral combat is fought like melee (SR2E p.147–148)

Astral combat "works exactly like Melee Combat". It used to be one roll: the
attacker's Sorcery against the defender's Willpower. It is now the book's
exchange:

- **The attack** posts an exchange card for exactly one targeted opponent with
  an astral presence. That means an astrally active magician, a spirit, or a
  **dual-natured** critter. Mundane beings are immune and refused. The skill is
  Armed Combat with a wielded weapon focus (plus its rating in dice), otherwise
  Unarmed Combat, or Sorcery in place of either. TN 4.
- **The target answers**, with Defend or Undefended. Most successes hits, ties go
  to the attacker, and a defender who wins **counterstrikes**. Full Defense works
  as in melee.
- **The loser resists** from its own card with Astral Body: Willpower for a
  magician, Force for a spirit, and **Body** for a dual being, whose physical
  Impact armor also counts. Every 2 successes stage the damage down, and the
  damage lands on the physical body.
- **The Astral Combat Pool** is ⌊(Intelligence + Willpower + Charisma) ÷ 2⌋. It
  can be used in attack, defence and resistance while astrally active, and it
  refreshes with the Combat Pool.
- The **dual-natured** checkbox on NPC sheets is ticked on the 20 critters the
  book lists as dual-natured. Dual beings and spirits get an **Astral Attack**
  button on their sheets.
- Once an exchange is decided, the tests that decided it are closed to Karma.
- Astral cards posted before this update still resolve the old way.

Not covered: NPC magicians projecting, astral barriers, and intercepting spells.

### Fixed — spells cast in astral space always drain Physical (SR2E p.148)

"When a magician casts spells in astral space, Drain always causes Physical
damage, regardless of the spell's Force." A projecting magician's Drain is now
Physical even when the Force does not exceed Magic, and the Drain test says why.

### Fixed — conjuring follows p.139–140 more closely

- **Totem modifiers now count toward Conjuring Drain.** The Drain test is
  "Charisma… adjusted by totem modifiers and spirit foci". A shaman's totem bonus
  for the spirit's domain used to help only the Conjuring Test.
- **Drain that knocks the conjurer out has consequences.** A nature spirit
  departs. An elemental escapes free and uncontrolled: it rolls its Force against
  TN 4, and flees on any success. On none it attacks the mage. It is created
  hostile, bound to no one and owing no services.
- **Limits are enforced before any dice are rolled.** A shaman can have only
  one nature spirit in service at a time. A mage can bind only as many
  elementals as their Charisma. Spirits whose services are used up don't count.
- **Elemental rite materials cost 1,000¥ × Force** and are used up whether or
  not an elemental comes. The Summon Elemental dialog charges them, and you can
  untick the box when the materials are already on hand. The summon card notes
  that the rite took Force hours.

### Fixed — grenades scatter by the Scatter Diagram (SR2E p.97)

A grenade that scatters now rolls 1D6 on the book's Scatter Diagram, relative to
the direction of the throw: **1** carries on past the target, **4** bounces
straight back at the thrower, and 2/3/5/6 are the diagonals 60° apart. It used to
pick any direction at random. The blast card names the result ("scatters 6 m back
toward the thrower (Scatter Diagram 4)"). With no thrower token on the map the
diagram is read from north, and the card says so.

### Added — melee visibility, and the defender starts from the attacker's modifiers (SR2E p.101–102)

- The melee attack dialog has a **Visibility** choice. Melee uses the Visibility
  Table "at half their value, rounding down, except for Full Darkness": +1, +2, +3,
  or a full +8 in the dark. A smoke cloud's automatic visibility is pre-selected
  at the halved value.
- The defender makes their test "with the same situation modifiers". Their
  Defend dialog now starts with the attacker's visibility and the **mirror** of
  the attacker's reach modifier: if your sword out-reaches their knife by one,
  you are −1 and they are +1. Both stay editable.

### Added — multiple targets and walking fire (SR2E p.92–93)

Firing at more than one target in the same Combat Phase now costs what the book
says, automatically:

- **+2 for each earlier target this phase.** Semi-auto and burst fire at a second
  target is +2; full auto is +2 per new target (Wedge's example: +0, +2, +4).
  Firing at the same target again adds nothing. The count comes from the targets
  you actually attacked this phase, hit or miss. The attack dialog shows it
  as "Targets already engaged this phase", and you can override it, for example
  when no token is targeted.
- **Walking full-auto fire** from one target to the next wastes **one round per
  metre** between them, measured from where the last target stood. It applies
  only when the same weapon is continuing on full auto. **Smartguns waste none.**
  Wasted rounds come out of the clip before the burst (so a burst can go short)
  and add to recoil. If the distance can't be measured (no token on one end),
  the dialog asks for it. Nothing is guessed.

### Fixed — recoil could carry into your next action

Recoil was cleared when the tracker changed turns. When the same character stayed
on top of the Initiative order, the turn didn't change and the
recoil carried over into their next Combat Phase. Recoil and the targets engaged
now belong to the phase they happened in and expire with it, including after a
manual tracker edit. The sheet's recoil counter shows what is still in force.

### Fixed — short bursts fire instead of refusing (SR2E p.92–93)

A burst or full-auto burst the clip could not fill used to be refused ("not
enough for a 3-round burst"). It now fires whatever is left: **two rounds** are
a short burst (+2 Power, no Damage Level step, +2 recoil), and **one round** is
resolved as a single shot. The attack dialog's recoil preview follows the clip,
and the test card names the short burst.

Shotgun **shot-round spreads** fired in burst now get the burst's Power and Damage
Level bonuses too. The spread card used to drop them, full burst or short.

### Fixed — damage stages on NET successes (SR2E p.91, p.97, p.108, p.130)

Ranged damage was staged twice, independently: the attack card raised the level
one step per 2 of the **attacker's** successes, and the Body roll lowered it one
step per 2 of the **defender's**. The book compares the two: the side with more
successes stages the damage one level per 2 it wins by, and a tie does the
weapon's base damage. The two methods disagree whenever the rounding splits:
attacker 4 vs defender 3 is **base damage** by the book, but was one level higher
here. And because the up-staging capped at Deadly first, it could also UNDER-state
damage (base M, 6 vs 6: the book says M, this said L).

- Direct fire, **grenade/rocket blast rows**, **shotgun spread rows** and
  **damaging manipulation spells** (Flamethrower, Spark, Flame Bomb) now stage on
  the net. The attack card shows the weapon's own level (plus burst and called
  shot) and the attacker's successes; the resist dialog and the outcome say what
  the net came to.
- **Vehicles** (p.108) use the same net, after the one-level hard-target
  reduction. The "Light weapons cannot hurt vehicles" check now reads the
  weapon's *printed* rating, so a Light weapon firing a burst is still Light;
  a called shot still gets through.
- Called shots now lift blast and spread rows too (the +4 TN was already paid).
- Melee, spirit and astral attacks are unchanged: melee's opposed test already
  produces a net.
- Cards posted before this update still resolve exactly as they display.

Known limit: Karma spent on an attack *after* its damage card posts still does not
reach the card (it never did). Tracked as RULES-AUDIT-3 C8.

### Fixed — knockdown needs to EXCEED the threshold (SR2E p.91, p.103)

"A character who has taken a Moderate wound must generate more than 2 successes";
"with 1 or 2 successes, the character staggers." Meeting the threshold used to
keep you standing; now it staggers you.

### Changed — clearing a formula now reveals what was authored

The companion to 0.92.0's "derived values outliving whatever produced them". That
release fixed the markers and deferred this group, because it was a decision
rather than a defect: a price or stat COMPUTED from a formula or a rating table
kept its last computed value when the formula was cleared, the table emptied, a
soft re-typed to ordinary gear, or the weapon a focus was bonded to deleted.

That is now explicit, and the answer is **the authored value comes back**. It was
never really a freeze: prepared items are rebuilt from stored data on the next
reload, so the computed number survived the session and then quietly reverted —
the sheet told you one thing today and another tomorrow. It also contradicted the
ledger, which already re-prices a de-derived item at its authored cost. Affected:
Strength-Minimum weapons (cost and damage), rating-table cyberware and bioware,
cyberlimb options, skillsofts and per-Rating gear, and per-Force and bonded
weapon foci. A re-typed soft now also drops its Mp.

Nothing changes for an item whose formula is intact, which is almost all of them.
If you had cleared one in a live session, its number moves now instead of at the
next reload.

**Item sheets edit the authored price.** The Cost field on weapons, cyberware,
gear and foci now shows the price you typed, with the computed one beside it as
"Effective", exactly as Damage Code and Combat TN Modifier already did. Saving
the sheet can no longer bake a derived price into the item as though it had been
authored.

## 0.98.0 — 2026-09-24

### Added — learning spells (SR2E p.132–133)

The Magic tab has a new **Learn** button. Pick any spell from the compendiums
or world items, choose the Force, and enter your library or lodge rating,
which must be at least the Force.

- **The test.** You roll Sorcery + Magical Theory against twice the Force.
  - Wounds and sustaining add to the TN as usual.
  - A teacher's Teaching successes, entered as a number, lower it.
  - Shamans get their totem's dice for that category.
  - You can buy Karma dice up to your Sorcery + Magical Theory.
- **The learning card.** The roll posts a learning card. If you reroll or
  buy successes with Karma first, the card updates.
- **Complete learning.**
  - On a success it charges Force in Good Karma, adds the spell at that
    Force, and reports the time: Force days divided by your successes,
    rounded up, minimum 1.
  - With no successes, nothing is added, no Karma is spent, and Force days
    are wasted.
  - It's safe to click again after a hiccup: you never get a duplicate spell
    or pay twice.
  - Once the attempt is paid for, its test is closed to Karma.
- **A learned spell starts clean.** It's never copied mid-sustain, locked or
  quickened.

### Added — Aid Study and elemental Spell Defense (SR2E p.141)

- **Aid Study.** In the Learn dialog, a bound elemental of the spell's
  category adds its Force in dice for 1 service. Its Force isn't reduced. It's
  once per spell, however the spell is copied.
- **Spell Defense aid.** "Allocate Spell Defense" can reserve a fire
  elemental's Aid Sorcery dice.
  - Reserving costs 1 service if the elemental was idle, but no Force.
  - When you resist a combat spell, the reserved dice are added and only then
    is the elemental's Force reduced.
  - Clearing, refreshing or resetting the Magic Pool drops the reservation at
    no cost.
  - Reserved dice aren't offered when casting.
  - Only fire (combat) is automated, because an elemental defends only
    against its own category and combat spells are the only ones with an
    automated resist card.

### Known gaps

- Restricted-use spell options (exclusive or fetish) aren't supported when
  learning.
- The teacher's Teaching test is entered by hand.
- Spell Defense protecting allies isn't automated.
- NPCs can't learn spells.

## 0.97.0 — 2026-09-24

### Added — elementals sustaining spells count their Combat Turns automatically (SR2E p.142)

When the mage is in a running combat, pressing **Next Round** now counts down
every elemental sustaining one of that mage's spells. The elemental doesn't
need to be in the combat itself.

- **The first Combat Turn is free.** The turn in which the elemental took the
  spell over isn't charged, so a Force-3 elemental holds the spell for 3 full
  Combat Turns. That's our reading of p.142, which doesn't say how a partial
  turn counts.
- **Each Combat Turn after that costs 1 Force.** The count happens when the
  turn ends, and you get a whispered note of how many turns are left.
- **At 0 Force the spell ends** before the new Combat Turn's initiative is
  rolled.
- **What doesn't count:** starting a combat, editing the round number, or
  running a combat the mage isn't in. Retrying a Next Round that failed
  partway doesn't charge twice.
- **If a turn couldn't be counted** (for example, the player advancing the
  round doesn't own that elemental), a whispered "Count this Combat Turn"
  button appears once the new round has started. It works until the next
  Combat Turn ends; after that, correct by hand with "−1 Combat Turn" on the
  elemental's sheet, or "Starting turn already passed" for the free turn.
- **The "−1 Combat Turn" button** is still there for time outside combat and
  for corrections.

It's best effort. Two people advancing the same combat at the same instant,
or a manual −1 pressed at the same moment on another computer, can lose or
double one charge. Preventing that would need a server relay this table
doesn't have.

## 0.96.0 — 2026-09-24

### Added — elementals help with spells (SR2E p.141–142)

A mage's bound elementals can now provide the two sorcery services the core
book describes. Each element helps one category of spell: fire with combat,
water with illusion, air with detection and earth with manipulation. None
helps with health spells.

- **Aid Sorcery.** The cast dialog's Dice tab has a new "Aid Sorcery" block.
  Pick one of your elementals and give it dice for the spell test, the drain,
  or both.
  - The elemental works like an extra Magic Pool, and its spell-test dice
    share the Magic Pool's limit.
  - Every die used lowers its Force by 1. At 0 it vanishes.
  - Starting the service costs 1 service; carrying on with it costs nothing
    more.
  - A vanished elemental can be re-called for 1 service, back at full Force
    and idle. Starting aid or sustaining again costs another service, as
    every service does. That second charge is our reading of p.141.
- **Spell Sustaining.** A sustained spell has a new button on its row that
  hands it to an elemental of its category for 1 service.
  - While the elemental holds the spell, you don't pay the +2 TN.
  - The spell row shows who holds it and how many Combat Turns are left.
  - Each Combat Turn, press "−1 Combat Turn" on the elemental's sheet.
    When its Force runs out the spell **ends**, as the book says (p.142).
  - Take the spell back before then ("Hand spell back") to keep it going
    with the +2 TN.
- **Drained Force weakens the elemental everywhere.** Its attributes, attacks
  and powers all use its current Force (p.141: "its Force is reduced").
- **One service at a time.** An elemental that is aiding or sustaining can't
  use its powers or attack until that service ends (p.141). Nature spirits
  and idle elementals work exactly as before.

**Safeguards:**
- A spell an elemental holds can't be recast, locked or quickened until you
  take it back.
- Banishing an elemental that is sustaining a spell ends the spell.
- Deleting such an elemental from the Actors list is refused.
- If ending a spell fails partway, the elemental's sheet offers "Finish ending
  the spell", and the spell can't be recast until that's done.

### Known gaps

- Combat Turns are counted by hand.
- Calling an elemental, and whether it is in the mage's line of sight, are
  left to the GM.
- Not supported yet: Aid Study, long-term spell binding measured in days,
  elemental dice for Spell Defense, and more than one elemental per cast.
- NPC mages can't use this yet: NPCs have no list of bound spirits.
- Nature spirits don't aid spells; the core book gives them no such service.

## 0.95.0 — 2026-09-24

### Added — damaging manipulation spells deal damage (SR2E p.129–131, p.158)

Flamethrower, Spark and Flame Bomb used to roll the cast and the drain, then do
nothing at all. They now resolve the way the book says. The target's
resistance "is actually a Damage Resistance Test, as in Ranged Combat" (p.131):

- **Damage.** The code is **(F)M**, and every 2 successes on the cast raise it
  one level. The cast TN is **4 plus situation modifiers** such as cover and
  visibility (p.130); the cast dialog says so.
- **Resisting.** The target rolls **Body** (plus Combat Pool) against Power
  minus **half their Impact armour**, and the p.91 complete miss applies.
- **Spark and Flamethrower** hit the targeted token with a damage card, like a
  gun.
- **Flame Bomb** is an area spell, cast like the 0.94.0 area spells: click the
  map, radius Magic Rating. Each person caught gets a whispered damage card at
  the same staged damage.
- **Vehicles** use their own damage rules (p.108), so the GM resolves them.
- **Zero successes.** The spell fizzles and the card has no button. If the
  caster then rerolls with Karma and succeeds, the card updates and the button
  appears. Any Karma spend updates the damage on cards nobody has resisted yet.
- **Spell Defense.** It isn't added automatically, because the book doesn't
  say whether it applies here. If the GM allows it, add the dice as misc dice
  in the resist dialog.

The damage code decides whether a spell deals damage, so a homebrew
manipulation spell with a code like (F)M works too.

Spells already on characters are fixed automatically. Spark and Flame Bomb
shipped with an empty damage code, and this update fills in (F)M on existing
copies. Anything you've renamed or given its own code is left alone.

### Changed — Resist Damage buttons check who is clicking

A player can only resist damage for an actor they own; the GM can resist for
anyone. Before, clicking for someone else's character rolled the dice and then
failed to apply the damage.

A spell damage card can't be resolved twice. If the caster spends Karma while
the resist dialog is open, confirming it tells you to click Resist again and
rolls nothing. A card whose target has since been deleted won't fall back to
whichever token happens to be selected. Two different players confirming the
same card at the same moment is still possible, as with every attack card.

### Known gaps

- Ignite (burning over several turns), Poltergeist (Stun L, resisted with
  Quickness) and Ice Sheet still need the GM.

## 0.94.0 — 2026-09-24

### Added — area spells no longer need a targeted token (SR2E p.130)

You can cast Sleep, Manaball, Powerball, Fireball, Hellblast and the other
area-effect spells without targeting anyone. After the cast dialog, click the
map to choose the centre. You can also centre the spell on a targeted token or
on yourself. The sheet minimizes while you click, and Escape cancels with
nothing spent: no drain, no Magic Pool, no focus dice.

The spells now follow the book:

- **Radius.** It is the caster's Magic Rating in metres. The new "Radius ± m"
  box grows it by 1 m per die withheld from the cast, or shrinks it by 1 m per
  2 dice withheld. You can't withhold more dice than the spell's Force.
- **One roll, a TN per target.** Everyone inside the circle is affected:
  friend, foe, neutral, and the caster too. The roll is scored separately
  against each target's own Willpower (mana) or Body (physical), plus the
  caster's own modifiers such as wounds and sustaining. Before this, every
  target got the same success count, measured against a single TN.
- **Who sees what.** The public chat shows the roll and the radius. The
  summary (each target's TN and successes) is whispered to the caster and the
  GM. Each target's Resist Spell card now names that target and is whispered
  to the caster, the GM and whoever owns the target. Hidden tokens are never
  caught. The GM resolves those, and vehicles caught by a physical spell, by
  hand.
- **Karma.** Rerolling failures or buying successes on a roll scored against
  several TNs has no single right answer, so on area combat spells those two
  buttons are replaced by a note that they are the GM's call. Avoid an Oops
  still works. Non-combat area spells use one TN and keep all their Karma
  options.

Non-combat area spells (Confusion, Stink, Detect Life and so on) get the same
centre and template, plus a whispered list of who is in the area.

### Changed — the cast dialog matches the attack dialog

The cast dialog has two tabs:

- **Spell:** Force, TN and the area controls.
- **Dice:** the Magic Pool split between the spell and drain, foci, Karma dice
  and misc dice.

A readout at the bottom shows the exact dice that will be rolled, the TN,
the Drain and the radius, and it updates as you type. The roll itself uses
the same calculation, so the preview can't disagree with what happens. The
old "totem: add by hand" note is gone, because totem dice have been added
automatically for a while.

Magic Pool limits are now enforced when the spell is rolled, not only in the
dialog: at most your Magic Rating, and for an area spell at most its Force
(p.130).

### Fixed

- **Poltergeist and Mana Barrier** are now marked as area spells, as the
  book describes them (p.157, p.158). Re-drag them from the compendium onto
  characters that already have them.
- **Clicking the map to place a summoned spirit** used the pointer's last
  *movement*. A click with no movement before it, such as a tap on a touch
  screen or pen, landed wherever the pointer had last been. It now uses the
  click itself.

### Known gaps

- Damaging manipulation spells (Flamethrower, Spark, Flame Bomb) still post
  no damage.
- Grenades and rockets still need a targeted token.
- Line of sight to each target in the area is left to the GM.

## 0.93.1 — 2026-09-23

### Fixed — Unarmed Strike rolled Armed Combat

Heikegani, with Unarmed Combat 4, punched with **8** dice: his Armed Combat 6
plus the 2 dice of his Improved Ability (Armed Combat). A weapon looks for its
own skill first and its type's default second (Unarmed Strike: Unarmed Combat,
then Armed Combat). But the lookup walked the character's skills in list order
and took the first one matching EITHER name. Anyone whose Armed Combat was
listed before Unarmed Combat punched with the wrong skill. The attack dialog
had the same bug, so it also capped the Combat Pool at the wrong rating. Both
now check the weapon's own skill first.

### Changed — the attack dialog's first tab reads "Attack", not "Shot"

It holds the melee modifiers too.

### Fixed — damage typed on an NPC was gone when its sheet reopened

Typing 5 into an NPC's Physical box and closing the sheet saved nothing. Nothing
typed on the NPC or spirit sheets had ever saved: stats, armor, name, damage.

The actor sheets relied on Foundry's submit-on-change, but the system's own
form-data hook was declared `async`. Foundry calls it synchronously, so it got a
Promise and every submit sent an empty update. That has been true since 0.3.35.
The character, vehicle, IC and host sheets worked only because their fields
were wired to save one at a time, and the NPC and spirit sheets never were.

Every named field on every actor sheet now saves itself. The whole-form submit
is switched off on purpose, because some fields display derived values (an
NPC's armor includes worn items, an IC's Security Code comes from its host).
Writing those back would add them on top again at the next prepare.

An NPC's armor boxes now edit the stat-block base. When the NPC wears armor,
the total is shown underneath ("With worn armor: 6/3"). Before, the boxes
showed the total, and saving it would have added the worn armor a second time.

Damage on an unlinked NPC token still belongs to that token only. The actor in
the sidebar stays at 0, which is correct: every goon keeps its own track.

## 0.93.0 — 2026-09-23

### Fixed — spells could not be cast by anyone carrying a focus

Clicking a spell did nothing and the console showed `ReferenceError: item is not
defined`. The spell dialog named its parameter `spell` but the focus filter read
`item.id`, and because that check only runs once it finds a focus, any caster
WITHOUT one cast normally. It shipped in 0.90.0 and survived four releases.

A sweep for undefined names then found a second crash in the same dialog, hidden
the same way: the Cast button read the focus dice from a variable that was never
declared. Fixing only the first would have moved the crash one click later. Both
are fixed.

### Fixed — Improved Ability granted no dice when named for its skill

A physical adept with Improved Ability (Armed Combat) at level 2 and a Force 3
weapon focus rolled **9** dice with his katana instead of **11**. The power reads
its skill from the *Improved Skill* field, the compendium item ships with that
field empty, and the natural thing to do is rename the power the way the book
writes it — which silently did nothing. The skill is now read from the name when
the field is empty; the field still wins when set.

- **The Combat Skill cap is enforced (p.125).** "A character with Firearms 4
  cannot have more than 4 additional dice." Applied to the total, so two powers
  on one skill cannot split their way past it. Non-combat skills are uncapped.
- **A slotted skillsoft suppresses it (p.248).** With a chip duplicating a
  natural skill, the character "uses only the skillsoft's rating. The
  character's natural ability is lost for the duration." Previously the chip's
  rating raised the cap instead: natural Firearms 2 with Improved Ability 4 went
  from 4 dice to 10 when a Firearms 6 chip was slotted. It now rolls 6.

Other Improved Ability powers named for their skill — Athletics, Stealth — start
working too. A power left as just "Improved Ability" with the field empty still
grants nothing, as it has no skill to read.

### Added — the core rulebook's Contacts chapter (SR2E p.200-213)

All 22 archetypes, transcribed from page renders, in two forms: **contact items**
for a player's Contacts list, and **NPC actors** in a new *SR2E Contacts (NPCs)*
compendium carrying the real stat block — attributes, every skill as an embedded
skill item, cyberware, Professional Rating. Only 5 of the 22 were present before.

- Augmented figures in parentheses are applied mechanically, and Wired Reflexes
  gives its Initiative dice: the Bounty Hunter and Elven Hitman roll 3D6, the
  Company Man and Yakuza Boss 2D6.
- The **Yakuza Boss** lists Wired Reflexes (1) but prints Reaction 5 with no
  augmented figure, where every other wired contact prints one. The listed
  cyberware is applied (Reaction 7, 2D6) and his sheet says why.
- Skills are filed as Active, Build/Repair, Knowledge, or the book's own
  **Special Skills** (p.74).
- Professional Rating is printed as a range; the low end is stored and the
  printed range is on the sheet.

### Fixed — contacts that cited a page which does not contain them

Eleven archetypes cited "SR2E p.41", a full-page illustration; none of them
appears anywhere in the core rulebook. They are labelled GM-invented and moved to
a *Custom (not in the core book)* folder. Nothing was deleted.

**Fixer, Mr. Johnson, Street Doc and Talismonger** were the same archetypes under
that wrong citation, and keep their original ids with the book's content, so
existing links to them still resolve. **Bounty Hunter** now appears twice on
purpose: the core book's *contact*, and the *Shadowrun Companion* enemy of the
same name, which is kept unchanged in the Enemies folder.

## 0.92.1 — 2026-09-13

### Fixed — 0.91.0 and 0.92.0 never actually ran

Both shipped a guard testing whether a field was `undefined` to decide "already
migrated". Migrations receive documents as `toObject()`, which fills in schema
defaults, and every field those guards tested is `required: true` with an
`initial` — so the condition was true for every document ever written and both
migrations returned nothing while still stamping their version. No world would
ever have run them again.

- **Concentrations and Specializations were left holding a stale rating.** Under
  the old model these were re-derived on every preparation and displayed at
  general+2 / general+4. 0.92.0 correctly stops deriving — but because it never
  wrote the frozen values, the sheet fell back to whatever number storage held,
  and characters silently lost dice on exactly the skills they had specialized
  in.

  **The migration reports these rather than fixing them**, and the GM applies the
  fix with `game.sr2e.repairSubRatings()` (preview) then `{ apply: true }`. A
  sub-rating at or below its general skill is not where a purchase lands —
  chargen puts a Concentration at general+2 (p.70) and a later one at general+1
  (p.191) — but that is a signature, not proof: buy Pistols 5 on Firearms 4 and
  then raise Firearms past it and a perfectly legitimate rating looks identical.
  Nothing distinguishes them in the data, so the call is yours, not the
  migration's.

- **Mid-chargen characters were never marked pending**, so their skills sat on
  the schema default of finalized and stopped deriving from an allocation.

- **Karma Pools are reported, not rewritten.** 0.91.0's preservation of a
  hand-maintained pool never ran either, so every pool has been deriving from
  p.47 and p.191 — the rules-correct value, and the one your table has actually
  been using. Restoring the old numbers now would move pools nobody lost, and a
  stored `0` means "never filled in", not a deliberate zero. The GM gets a list
  and the legacy value is left in place for anyone who wants it back by hand.

## 0.92.0 — 2026-09-13

### Fixed — Concentrations and Specializations (SR2E p.70, p.191)

Reported from the table: they "weren't working properly". They weren't, and the
cause was structural.

- **They now survive character creation.** p.70's +1/−1 and +2/−2 arithmetic is
  creation-only; p.191 then buys a Concentration or Specialization outright at
  1.5× / 1× the new rating, reducing nothing, after which the three ratings
  advance independently. The system applied the creation arithmetic on every
  data preparation, forever — so a sub-rating was always `general + 2` or `+ 4`
  and an independently advanced one could not exist. Skills now have a
  lifecycle: while being created the tiers derive from the points allocated;
  once creation is finished they are independent ratings.
- **You no longer subtract by hand.** Enter what you allocated; the general,
  concentration and specialization are worked out from it. Previously the sheet
  wanted the already-reduced general and explained it only in a tooltip.
- **Chargen stops refunding points.** The budget counted the *reduced* general,
  so every concentration quietly gave back 1 skill point and every
  specialization 2.
- **Specializing grants its concentration** (p.70), instead of leaving the
  middle tier missing.
- **A slotted ActiveSoft no longer leaves stale sub-ratings.** A skillsoft is
  not a Concentration, so sub-ratings are suppressed while it is in — and
  suppressed with a marker rather than by zeroing, so un-slotting restores a
  Karma-bought specialization untouched.
- **NPCs can roll concentrations and specializations at all.** The NPC sheet had
  no variant tags; every NPC skill rolled the general only.
- **Adepts keep Improved Ability when their specialization applies.** The
  weapon-name fallback assigned the sub-rating with no bonus, while the dialog
  path added it.

- **The sample runners now ship with creation finished.** None of them set
  `chargen.inProgress`, which defaults to *true*, so all seven were nominally
  mid-creation. Beyond the skill lifecycle this also means their purchases were
  being priced at list with no Street Index markup; gear bought on an imported
  sample runner now costs street price. Re-import them to pick this up.

### Fixed — derived markers outliving what set them

One defect, found while testing the above and then everywhere else it had been
copied: a prepared document is mutated in place and never re-initialized between
preparations, so code that wrote a derived value without clearing it first left
that value behind after whatever produced it was gone. Every case below is the
same shape, and each is now rebuilt from authoritative state on every pass.

- **Un-slotting an ActiveSoft never gave the skill back.** The chip's rating and
  its sub-rating suppression stuck permanently. Restoration now recomputes from
  the character's own current state rather than a value cached a pass earlier,
  so it also survives a second chip for the same skill and an allocation edited
  while the chip was in.
- **Improved Ability grew on every preparation.** `+1 die per level` was added to
  whatever the last pass had already added, so an adept's bonus climbed on its
  own — and it outlived the power when that was deleted or re-targeted.
- **Un-bonding a weapon focus left the weapon holding its Force.** The melee
  attack kept the focus dice after the bond was cleared.
- **Removing bone lacing left the unarmed Power raised.**
- **Removing a Vehicle Control Rig left the rig level behind** — and with it the
  Reaction bonus, the extra Initiative die and the Control Pool. It now falls
  back to the rig typed on the vehicles tab, which is still the documented way to
  set one up without the cyberware.
- A focus re-typed away from "spell" kept the unbound ⚠ it earned as one, and an
  un-slotted over-budget skillsoft kept its warning badge.

**Nobody's skill numbers change.** The migration freezes every existing skill at
exactly the ratings it was showing. Characters still *in* character creation are
left pending so their tiers keep deriving until they finish, and the GM gets a
list of them — so a stale or imported chargen flag surfaces instead of hiding.

## 0.91.0 — 2026-08-28

### Fixed — Karma Pool now follows SR2E p.47 and p.191

- **The pool is derived, not typed.** Capacity is the starting grant every
  character gets — **1 for humans, 2 for metahumans** (p.47) — plus Career Karma
  ÷ 10 **rounded up**, less anything permanently burned. It was previously a
  stored number that nothing computed and nothing refreshed.
- **New world setting: More Metahumans (optional rule).** The extra Karma Pool
  point a metahuman starts with exists to offset how expensive the Metahuman
  Race priority is at chargen. The optional rule (p.42) makes that priority
  cheap, so the book withdraws the compensation — metahumans start with the
  standard 1 point instead of 2 (p.47). Off by default. Because the pool is
  derived, flipping it moves every existing metahuman immediately, open sheets
  and unlinked tokens included.

  **The Karma consequence is all it automates.** The rule's other half — the
  Metahuman Race priority dropping from A to C, and Magic shifting to A for
  full magicians and B for adepts — is left to the GM at character creation.
  That is deliberate rather than lazy: the book names the new Magic priorities
  for A and B and says nothing about C, and inventing that entry would be
  making a rule up. The setting says so plainly in its hint.
- **The starting grant was missing entirely.** Deriving from Career Karma alone
  gave a freshly created character a pool of 0. p.47 is explicit that they begin
  play with one, and that metahumans get two. The sample runners had a flat 1
  regardless of race; the three metahuman ones (Glitch, Patch, Razor) now
  correctly start with 2.
- **It returns each encounter**, on the same gesture that refreshes the dice
  pools — so there is one habit to learn, not two.
- **Permanent and temporary spends are now different things.** Rerolls, avoiding
  an Oops and bought dice come back; Karma spent buying successes is "gone
  (pffft!) forever" and a refresh cannot resurrect it.
- **A success bought with borrowed Team Karma no longer charges the character
  twice.** The shared pool is debited when points are drawn; it used to be
  debited again on purchase, and the character's own capacity reduced as well.
- **Contributing to Team Karma only offers your own points.** Borrowed points
  can no longer be gifted onward as if they were yours.
- The standalone Refresh Karma Pool macro computed `floor(total / 10)` with a
  minimum of 1 — rounded the wrong way, and invented a floor the rule does not
  have. The system owns the arithmetic now; the macro just clears the counters.

**A note on the book contradicting itself.** p.191 says one-tenth of Karma
earned goes to the pool, "(round up)". p.190 says ten percent of each award
goes to the pool and to "always round off in favor of Good Karma" — i.e. round
down. Both are verified from page renders. The pool's own section (p.191) is
implemented, being the rule specifically about the pool rather than about
splitting an award. Say so if you would rather have p.190's round-down.

**Existing pools are preserved.** Deriving alone would quietly change numbers
your table is already using — most sharply for a character with no recorded
Career Karma, whose capacity would derive to zero. The migration folds each
character's current pool into a new signed `karma.poolAdjust`, so everyone comes
out of it with exactly the pool they had, and earning Karma raises it from there.
The adjustment shows on the Bio tab read-only, so a carried-over capacity is
explainable without handing anyone a way to undo permanently burned Karma.

**Breaking:** `system.karma.pool` is no longer a stored field. Anything writing
it — an old macro, a module — has that write dropped rather than persisted.
Reads of `system.karma.pool` continue to work.

Keep this current: add to **Unreleased** as work lands, retitle at release.


- Art still to come for the last three core packs: **traditions (8), adept
  powers (14), lifestyles (6)**. Generation is blocked on an external
  image-generation quota, not on anything in this repo.

## 0.90.0 — 2026-08-11

### Fixed
- **A Karma Pool spend now updates the cards posted from that test.** Rerolling
  failures or buying a success rewrote the success-test card and nothing else,
  so an opposed-melee **Defend** card kept the count it was created with — the
  attack card read 8 successes while the defender was still answering 3. The
  same staleness hit the astral, cybercombat and Resist Spell cards. Those cards
  now record which test they came from and are re-rendered when its result
  changes. A card already resolved is left alone.
- **The curative-spell card follows its casting test too.** It kept its
  successes in a button attribute with no link back, so a Karma spend on a Heal
  left the patient offered the pre-Karma number of boxes.
- **Filed the 0.89.0 release notes.** The spell-focus notes had been prepended
  above the changelog's own title with no version heading at all.

## 0.89.0 — 2026-08-04

_Never tagged; ships inside 0.90.0._

### Fixed
- **Spell foci now work the way the book says (SR2E p.137).** They were a
  permanent bonus; they are a **depleting pool bound to one spell**, shared
  between the casting test and the Drain test.
  - A focus only fuels **the spell it is bound to**. Previously every active
    focus added its rating to *every* spell you cast.
  - The dice **run out** — rating dice per action, refreshing when the Magic Pool
    does. Previously a Rating 4 focus gave +4 dice on every spell in a turn.
  - The dice now also serve **Drain resistance**, which the book grants and we
    never applied.
  - You choose the split in the cast dialog, per focus, the way you already
    allocate Magic Pool.
  - **Existing foci start unbound and grant nothing until you pick their spell.**
    Auto-binding would make a mechanical choice that is yours. Every focus item
    and both actor sheets carry a persistent ⚠ until it is set, and the migration
    lists affected characters.

## 0.88.0 — 2026-08-02

### Added
- **Full Defense in melee (SR2E p.103).** A checkbox on the melee defence
  dialog. Declaring it means you *"defend only yourself"*:
  - you may **not** add Combat Pool to your own roll in the exchange (enforced);
  - you **may** still spend Combat Pool on your Damage Resistance Test;
  - if your Combat Pool successes **alone** beat the attacker's, it is a
    **clean miss** — "regardless of any other dice result or the Damage Code of
    the weapon";
  - and you give up the counterstrike. *(Interpretation: the rule opens with
    "defend only themselves". If your table reads it as still allowing a
    riposte, say so and it is a one-line change.)*

### Fixed
- **Melee combat crashed whenever the attacker won the exchange.**
  `rollMeleeDefense` computed `net: atk - def` using two identifiers that are
  not declared anywhere in that function — a `ReferenceError` on the most common
  outcome in melee, so the hit was never resolved. The margin was already
  available as `net`. Pre-existing; found while adding Full Defense.
- `.sr2e-attack__check` is reused by the melee dialog, which sits outside the
  `.sr2e-attack` root where the `--atk-*` spacing variables are defined, so its
  spacing silently collapsed to zero. Given literal fallbacks. (Same failure
  mode as the 0.83.0 dropped-root bug.)

## 0.87.0 — 2026-08-02

### Fixed
- **Knockdown no longer asks for a test it cannot change.** The button was
  offered on every hit. It is now suppressed, with the outcome simply stated,
  when the roll is already decided:
  - a **Deadly wound** drops you automatically — the book's threshold table
    stops at Serious ("1 for a Light Wound, 2 for Moderate, and 3 for Serious")
    because a Deadly wound fills the Condition Monitor;
  - a target whose monitor is **already full or overflowing** is down anyway.
- **Melee knockback was using the ranged target number.** These are two
  different rules: *Stopping and Knockdown* (p.91) is a Body Test against
  **½ Power**, while *Knockback and Knockdown* (p.103) is against **the
  opponent's Strength**. A Strength-9 troll was knocking people down on TN 2
  instead of TN 9. Melee hits now use the striker's Strength — taken from the
  striker's own sheet, including on a counterstrike, where the defender's
  Strength is the one that applies.

### Note for GMs
The clean-miss rule added in 0.86.0 is ranged-only by design. Melee has its own
version (p.103) but it is gated on the defender declaring **Full Defense** —
they give up adding Combat Pool to their own attack in exchange. That option is
not modelled yet, so melee is unchanged.

## 0.86.0 — 2026-08-02

### Added
- **The complete-miss defence (SR2E p.91) is now implemented.** *"If the
  target's Combat Pool dice alone are enough to exceed the attacker's successes,
  the attack is a complete miss."* Spending Combat Pool on damage resistance can
  now negate a hit outright instead of only staging it down.
  - Deliberately narrow, as printed: **only successes from Combat Pool dice
    count**. A defender who wins on Body dice stages down as before. Equal
    successes are not a miss.
  - This was only implementable because of the dice-provenance work in 0.85.0 —
    the same page tells you to track "how many of the Combat Pool dice also
    succeed" and to roll them in a different colour.
  - Applies to the two ranged weapon paths (direct attacks and shotgun spreads).
    Melee is untouched: it is an opposed test (p.100–101) where Combat Pool has
    already been spent opposing, so applying this would let the same dice defend
    twice. Blasts and spirit attacks are likewise out of scope.
  - Never fires when the attacker's success count is unknown (a macro roll, or a
    card posted before this version), rather than assuming zero.

### Changed
- **The damage card now speaks as the defender**, not the attacker — it is where
  the target acts, so it reads *"Patch (Rigger) — resisting"* instead of being
  headed by the shooter. The weapon is attributed in the body
  (*"Hexen's Browning Max-Power Damage: 9M"*). With no target set it stays with
  the attacker, explicitly marked *"— no target"*, and says whose token to
  select rather than guessing a defender. The card names the specific **token**
  that was shot, so identical guards stay distinguishable.

### Fixed
- `rollSuccessTest` returned the raw, untagged dice while the tagged copies only
  reached the chat card. Any caller inspecting dice provenance silently saw
  nothing; it now returns the attributed dice.
- The remaining hard-coded "Misc" dice-group label is now localised.
- The dice-group caption for skill dice was the entire card title
  ("Browning Max-Power [SA] — Medium range TN 6"); weapon attacks now use a
  short caption.
- Long chat-card speaker names overflowed the card. Foundry gives
  `.message-sender` `white-space: nowrap` with no overflow handling, so a name
  like *"Cindervex, Hexen's Fire Elemental (F6)"* escaped the card entirely;
  it now ellipsises.

## 0.85.0 — 2026-08-02

### Added
- **Chat cards can now show which dice came from which pool**, with the style
  chosen by the GM in Settings (*Dice source on chat cards*): grouped captions,
  inline labels, coloured underlines, one lane per source, or off. The rulebook
  actually asks for this — p.84: *"Dice from a Dice Pool should be a different
  color than the other dice used in the test."*
  - SR2 rolls one undifferentiated handful, so provenance is attributed by
    position and is presentational. It survives Rule-of-Six explosions and Karma
    rerolls, and is persisted with the card so a re-render can never drift.
  - A roll with a single source is always shown plainly, so simple rolls look
    exactly as before. Cards rolled before this version keep rendering too.
  - A negative (penalty) misc modifier takes dice off the skill first, then from
    the end — it never silently eats a pool the player paid for.

### Fixed
- **Magic Pool was offered on weapon attacks.** A magician firing a pistol could
  spend Magic Pool dice on the Firearms test. p.84 scopes Magic Pool to spell
  success, spellcasting drain, ritual sorcery and Spell Defense — and bars it
  from Conjuring outright — while the Combat Pool is what covers *"Firearm,
  Projectile Weapon, Throwing Weapon, Gunnery, Melee Combat"*. The attack dialog
  now offers Combat Pool only.
- Removed `templates/chat/roll-result.hbs`, which was preloaded but never
  rendered and had drifted out of sync with the live card.

## 0.84.0 — 2026-08-01

### Added
- **"Foes engaging you" is now counted automatically.** Opening an attack pre-fills
  the field from hostile tokens near your own, and the field stays editable —
  the canvas cannot know who is really swinging at you.
  - The radius is **two metres**, from p.90: "…or if he is aware of another
    character attempting to block the attempt *within two meters* of him, the
    attack takes a +2 modifier per opponent present." Read from a 300 dpi render
    of the printed page.
  - Distance is measured **footprint to footprint**, not centre to centre, so a
    large token standing right against you counts instead of being measured from
    its distant middle.
  - Hidden tokens are skipped — p.90 conditions the modifier on the attacker
    being *aware* of the character, which also keeps the count from revealing a
    token a player should not see. Defeated tokens are skipped too.
  - No claim is made when it cannot be answered honestly: no scene, no token of
    yours, a neutral-disposition attacker (no inferable enemies), or any token
    that cannot be measured leaves the field at 0 with no "auto" marker rather
    than showing a partial tally.
  - Not applied to vehicle-mounted weapons: p.90 describes a character engaged in
    melee, and a vehicle footprint would need its own distance policy first.

### Fixed
- The +2-per-opponent modifier was hard-coded separately in the label, the live
  target-number preview, and the submitted roll. All three now read one exported
  constant, so the shown target number cannot drift from the rolled one.

## 0.83.1 — 2026-08-01

### Fixed
- **Summoning a spirit never finished when spirit placement is set to "prompt".**
  `rollConjuring` awaited the token placement, and click-to-place waits for a
  human — so the returned promise did not settle until the GM clicked the map,
  holding every caller hostage to that click. The design already said placement
  must not block the summon result; now it genuinely doesn't. The chat card and
  the bound-spirit link were never affected, only anything awaiting the call.

### Changed
- The `sr2e.attack-options` barrier Quench case now forces the dice instead of
  rolling live. Its barrier card is only built on a hit, so a missed attack made
  it assert against the wrong card — a coin flip that said nothing about the
  rule. It also asserts the card prints the BASE Power, which is the actual
  p.98 claim. The rule itself was correct and unchanged.

## 0.83.0 — 2026-08-01

### Fixed
- **The attack dialog's whole spacing and scrolling layer never applied.**
  `DialogV2` wraps dialog `content` in its own `<form>`, and the HTML parser
  silently drops a nested `<form>` start tag — so `<form class="sr2e-attack">`
  never reached the DOM. Everything hung on that class went with it: the
  `--atk-*` spacing scale (so every `padding`/`gap` computed to **0**, which is
  why the tabs rendered as "SHOTTACTICSDICE" and the fields ran together) and
  the flex/`min-height:0` chain that lets the panels scroll when the window is
  dragged smaller. The root is now a `<div>`, and the scroll chain is applied
  to Foundry's real ancestors (`.window-content > form.dialog-form >
  .dialog-content`). Reproduced and verified by rendering the dialog headless
  against Foundry's own stylesheet.
- Two attack dialogs open at once no longer drive each other's tabs: the tab
  radio ids are randomised per dialog, and the CSS matches on the id suffix
  rather than a fixed id or sibling position.
- Keyboard focus ringed **all three** tabs at once; it now rings only the
  focused one.
- Undid Foundry's global `table { margin: 1rem 0 }` on the TN breakdown, which
  was padding the readout with 32px of dead space.

### Changed
- Field labels sit **above** their control instead of beside it, so controls
  line up in columns and a long label no longer squeezes its input to a sliver.
  Checkboxes are exempt and stay on one line — a label stranded above a lone
  checkbox reads as a different control.
- Tabs are styled like the character sheet's: equal-width segments on a rail,
  the active one lit gold with an underline and tint, each with an icon
  (crosshairs / knight / dice).
- The three barrier selects became three labelled fields instead of one crowded
  row; the aim and called-shot checkboxes are inline with their text.

## 0.82.1 — 2026-08-01

### Fixed
- **Weapon attacks were completely broken in 0.82.0.** Clicking a weapon threw
  `Cannot access 'maxAim' before initialization` and no dialog opened. The
  tabbed rebuild put the Tactics-tab markup (`const tacticsHTML`) fifty lines
  above the aim/called-shot/barrier values it interpolates; a template literal
  evaluates on declaration, so it hit the temporal dead zone every time.
  Declaration moved below its inputs.
- Added `test/declaration-order.test.mjs`, which fails on any template-literal
  `const` in the sheet-action dialogs that reads a `const` declared later in
  the same function. `node --check` cannot see this class of bug and no test
  builds the attack dialog, which is why 0.82.0 shipped with the feature dead.

## 0.82.0 — 2026-08-01

### Changed
- **The attack dialog is now tabbed**, on the GM's suggestion: **Shot**,
  **Tactics**, **Dice**. Everyday settings (range, mode, cover, visibility, foes
  engaging) are on the first tab; aim, called shot, barrier and the
  attacker/target/other modifiers move to Tactics; pools, karma and misc dice to
  Dice. **The target number stays visible on every tab** — it is the thing you
  are tuning, so it must not vanish when you change tab.

  The tabs are CSS-only, so every field stays in the DOM on every tab. Hidden
  inputs still carry values and are still queryable, which is why the submit
  callback and the live TN hook needed no changes. No defaults changed.

### Fixed
- **Resizing the window hid content with no way to scroll it back.** The form
  was capped at a fraction of the *viewport*, which ignores the window entirely,
  so dragging the resize handle smaller just clipped it. The form now fills the
  window and the tab panel scrolls, at any height the window is dragged to.
- **Labels sat too close to their controls** (8px read as touching beside a
  full-width select) — now 12px plus optical padding.
- **Long dropdown options could push a select past its column.** Foundry's own
  select rules were overriding the width; constrained now.

## 0.81.0 — 2026-08-01

### Changed
- **The attack dialog is redesigned.** Reported as busy, unreadable on a laptop,
  and not resizable.

  - **Resizable**, and 520px by default so it sits beside a battle map. The form
    scrolls internally, so the readout and buttons stay reachable at any height.
  - **Two columns that become one** on a narrow window — an auto-fit grid, so
    there are no breakpoints to maintain and it reflows at any width.
  - **The Final TN is now the loudest thing on screen**, pinned to the bottom
    with its breakdown beside it. It was previously a table row buried
    mid-form — the one number the dialog exists to produce, styled like
    everything else.
  - **Barrier controls collapse behind a disclosure.** Three selects become one
    line for the majority of shots that do not involve a wall.
  - Controls are grouped and labelled (Technique, Dice) instead of 15 rows at
    identical weight, and labels sit next to their inputs rather than across a
    column gap.

  No rules changed. Every control keeps its `name` and `id`: verified that all
  26 fields the submit callback reads, and all 48 ids the live-update hook
  queries, still exist in the markup.

## 0.80.1 — 2026-08-01

### Fixed
- **The aim, called shot and barrier controls did not appear on a ranged
  attack.** They were inserted into the attack dialog's *melee* branch — the
  dialog builds two different bodies and I anchored on a row that exists only
  in the melee one. So the three controls shipped in 0.80.0 rendered nowhere a
  player would use them, since all three are ranged-only mechanics.

  Moved into the ranged branch. Verified by rendering the fragment in isolation:
  all six inputs present, the aim cap interpolated from the skill, and the
  called-shot box disabled when the weapon is ineligible.

## 0.80.0 — 2026-08-01

Post-session fixes, part 2: the attack flow. Landed as one change because all
three items touch the same dialog. Plan and its five-round Codex review are in
`docs/archive/plans/PLAN.md` / `docs/archive/plans/PLAN-REVIEW-LOG.md`.

### Added
- **Called shots (p.92).** +4 TN, Damage Code up one level (capped at D).
  Offered only for weapons that actually fire **SS, SA or BF** — never full
  auto — and the mode must be enabled on the weapon, not merely declared. The
  checkbox disables itself live when you switch to FA, and the attack refuses
  the combination again server-side, because a macro can bypass the dialog.
- **Take Aim (p.82).** An "Aim actions" spinner: **−1 TN each**, capped at half
  your skill with that weapon, rounded down. The cap follows the skill variant
  you actually select, not the highest on offer. Only for a **ready ranged
  weapon** — equipped, and firearm/heavy/projectile/throwing.

  You track the action economy; the tooltip says so. Foundry has no "actor took
  an action" hook, so a persistent aim flag could not be cleared honestly, and
  the system does not pretend otherwise.

  The one part that IS enforced: **aiming across multiple Combat Phases forbids
  Dice Pool dice**. Tick "over multiple phases" and the pool controls disable;
  a direct call that asks for both aborts *before* ammunition is spent. A
  single-phase aim is unaffected — the rule is multi-phase only.
- **Barriers (p.98).** Pick a barrier (the nine printed ratings), whether you
  are **firing through** it or **breaking through** it, and whether it is a
  regular or security door. Firing through applies **+8 Blind Fire** unless the
  barrier is transparent, and subtracts the barrier from Power; if the barrier
  wins the shot is **stopped cold**. Breaking through resolves the Barrier
  Effect Table and reports holes, the reduced rating, and whether a door opens.

### Fixed
- **The attack dialog silently dropped two of its own fields.** The result was
  re-listed by hand into `item.roll()`, and `deployed` and `distance` were
  missing — collected, then thrown away. It now forwards wholesale, so new
  options cannot be lost the same way.
- **`otherMod`'s tooltip invited double-counting.** It told you to enter aimed
  shot −1 and called shot +4 by hand. With dedicated controls that would have
  applied both twice; the tooltip now says so explicitly.
- **Barrier blind fire no longer stacks with the visibility selector** — an
  opaque barrier plus a Blind Fire pick would have reached +16. It replaces
  rather than adds.
- **A refused attack no longer consumes a thrown weapon.** Validation ran after
  the quantity decrement, so a rejected grenade was still gone.
- **Base Power is captured, not reverse-engineered.** The vehicle-armour check
  derived it as `effectivePower - rounds`, which is correct only because
  `burstDamageBonus()` happens to return `powerBonus === rounds`. It now records
  what burst actually added — and the barrier comparison uses that same value,
  per p.98's "always use the base Power Rating of the round, unmodified for
  burst or full auto".

### Notes
- Barriers are wired for ordinary weapon fire only. Melee, magic, blast and
  shot-spread attacks **refuse** a barrier selection rather than half-applying
  it — their resolvers return before the damage card this hooks into.
- Barrier Rating reduction is **advisory**: reported in chat, not persisted. A
  dropdown has no document to write back to.

## 0.79.0 — 2026-08-01

Post-session fixes, part 1 of 2. Plan and the five-round Codex review that
hardened it are in `docs/archive/plans/PLAN.md` / `docs/archive/plans/PLAN-REVIEW-LOG.md`.

### Added
- **NPC attributes are rollable.** Click B/Q/S/C/I/W on an NPC sheet to roll it.
  The action sits on the *label*, not the cell or the input, so the numbers stay
  editable — clicking to change a value no longer risks opening a roll dialog.
  Essence, Body Index and Reaction are excluded: the first two are not
  attributes and Reaction is derived.

### Fixed
- **A summoned spirit's power list showed every power in the game.** The sheet
  rendered `CONFIG.SR2E.spiritPowers` — the global catalogue — instead of the
  spirit's own `system.powers`, which summoning populates from its domain. The
  list is now the spirit's actual powers, and a spirit with none says so rather
  than offering an empty control.
- **The dark spirit portraits were unreadable on a dark map.** 40 of 48 lifted
  toward the creature-portrait baseline: set mean 0.217 → **0.312**, against the
  creature average of 0.309. The eight already at or above it — the desert and
  wind spirits — are untouched.

  `npm run brighten-spirits` derives every output from immutable sources kept in
  `tools/art-src/` (outside `assets/`, so nothing ships twice) with a
  content-hash manifest, so re-running cannot compound lossy re-encoding. Gamma
  is solved per image from its own median, not applied as a blanket factor.

## 0.78.1 — 2026-07-28

### Fixed
- **0.78.0 changed the rule but not the chip.** A chip-granted language still
  displayed, seeded its Karma cap from, and ROLLED the raw chip rating — 2 below
  the language the chip actually grants. Blackbriar's Rating 1 LinguaSofts read
  and rolled **1** instead of **3**, so the ruling had no effect at the table.

  All three paths now use the derived rating (`skillRollRating`), the same
  helper every other roll path already used. The row also shows the number that
  gets rolled, with the chip's own rating in its tooltip.

  This was flagged in the 0.77.0 review — "synthetic display shows
  `system.rating`, not `languageRating`… the UI silently depends on chips being
  denied the bonus" — and I noted it without fixing it, then changed exactly
  that policy a version later.

### Notes
- The **"Native speaker (+2 more)"** checkbox lives on a language skill's own
  item sheet, so it is only reachable for a language the character actually has
  as a skill. A purely chip-granted language has no item to open — and would not
  want the checkbox anyway, since a chip never gets the native bonus.

## 0.78.0 — 2026-07-28

### Changed
- **Languages now get two +2s, per GM ruling.** A language always gains **+2**
  for being a Specialization (p.70: "use of a Specialized skill adds +2 to the
  original general skill rating"), and one taken at **character generation**
  gains a **further +2** as a native speaker. The family stays 4 below whatever
  the language ends up at, floored at 1.

  | | speaks at | family |
  |---|---|---|
  | Spanish 1, chipped or learned later | 3 | 1 |
  | Spanish 1 at chargen | 5 | 1 |
  | Spanish 5 at chargen | 9 | 5 |

  **A LinguaSoft gets the structural +2**, because p.248 says a chip
  "replicates Language Skills" and a Language Skill is specialized by
  definition — so a **Rating 1 LinguaSoft now rolls 3 dice**, not 1. It does not
  get the native-speaker +2.

  This supersedes the single-+2 reading shipped in 0.73.0. Every language on
  every sheet goes up by 2, chipped languages by 2 from where they were this
  morning. The skill's checkbox is now labelled "Native speaker (+2 more)".

### Notes
- This is a **ruling on an ambiguous passage**, recorded as such. The argument
  against is that p.70 also REDUCES the general by 2 when you specialize, which
  a single +2 reproduces (family = rating−2) and two do not (family = rating).
  Reasoning for both readings is in `docs/archive/plans/PLAN-language-skills.md` and in the
  header of `languageSkillRatings`, so a future reader can see it was a decision
  rather than a transcription.

## 0.77.1 — 2026-07-28

### Fixed
- **Cityspeak, Sperethiel and Or'zet showed a blank, clickable family tag.**
  A family rating was derived for every language regardless of whether it HAS a
  family — p.74 puts those three in no formal group — so the sheet rendered
  `< 1>` and clicking it rolled a die for a family that does not exist. This
  affected **learned languages too**, not just chipped ones, and shipped in
  0.73.0. A language with no family now gets no family rating, and the tag is
  gated on the family NAME so a missing one can never render an empty tag.
- **A skillsoft could overwrite a same-named skill of the wrong category.**
  The owned-skill lookup matched on name alone, so a LinguaSoft named after an
  Active skill overwrote that skill — which then never became a language, since
  the language derivation returns early for a non-language category. It now
  matches the category the soft declares.

### Notes
- Both found by adversarial review of 0.77.0 *after* it shipped. The Quench case
  I added in 0.77.0 asserted the blank-tag state as though it were correct; it
  now asserts the opposite.
- Review also flagged that a LinguaSoft identifies its language by name, so
  renames, aliases and localized names silently lose the family. Recorded in the
  backlog rather than fixed — it needs a canonical id, and it is the first place
  to look if a language ever shows no family.

## 0.77.0 — 2026-07-28

### Fixed
- **A chipped language did not show its specialization status.** Player report,
  and a rules error of mine in 0.73.0. I had decided a LinguaSoft grants the
  language only, no family — but book **p.248** says a LinguaSoft "allows
  language use and **replicates Language Skills**", and a Language Skill *is* a
  Specialization of a family with the family 4 below it (p.74). The chip carries
  that structure. Only the chargen **+2** is withheld, because that is a rule
  about buying a language during character generation, not part of the skill.

  Worse, it was **inconsistent**: the same LinguaSoft displayed a family if the
  character already owned that language natively and none if they didn't — so
  the behaviour depended on something invisible.

  Chipped languages now carry their family name and rating, and the family tag
  is clickable like a learned language's. The roll path was fixed too: without
  it, clicking the tag on a chipped language would have silently rolled the full
  language rating instead of the family's.

- **Skillsoft page citations were wrong** throughout — they pointed at p.243,
  which is surveillance gear. Skillsofts are on **p.248**. Corrected in the
  places I verified against a render; the dice-pool restriction still cites
  p.243 and is left alone, since I have not located its page.

### Added
- `CONFIG.SR2E.languageFamilies`, needed because a chip creates its skill from a
  name with no compendium lookup available. `test/language-skills.test.mjs` pins
  it against `packs-src` so the two copies cannot drift, including a guard that
  fails if the map ever parses empty.

## 0.76.0 — 2026-07-28

### Added
- **Six Shadowrun dice textures for Dice So Nice**, each with a matching
  colorset, under the "Shadowrun 2E" category:

  | Texture | Look |
  |---|---|
  | Orichalcum | black basalt shot through with molten gold veins |
  | Street Grime | pitted chrome with rust blooms and deep gouges |
  | Riveted Plate | steel armour panels, deep seams, rows of rivets |
  | Matrix Grid | acid-green wireframe and scanlines on black |
  | Datajack | black polymer, copper traces, amber indicator LEDs |
  | Blood on Tar | vivid crimson across wet black asphalt |

  Numeral colours are picked to survive each texture rather than to look good
  in isolation — gold numerals vanish into orichalcum's veins, so those are
  bone-white.

  Every texture ships a **bump map derived from its own colour map**, so the
  two always line up: bright reads as raised, which puts rivets, circuit traces
  and grid lines proud of the surface, and pools blood into the low spots.

  512x512, ~920 KB for all twelve files. Generated with the Codex imagegen
  skill via `npm run dice-textures`; `npm run dice-bumps` does the downscale and
  bump derivation.

### Notes
- Textures are **materials, not pictures of dice**. Dice So Nice draws the
  numerals itself from the colorset's `foreground`, so a digit baked into a
  texture is a defect — the generation prompt forbids numbers, objects and
  baked-in lighting (the renderer supplies its own).
- Two of the first six were unusable and were regenerated: at a d6's actual
  size they fell to 3.5 and 3.2 standard deviation — muddy brown noise and flat
  grey. Bolder direction took them to 6.5 and 9.2; the whole set now clears 6.5.

## 0.75.1 — 2026-07-28

### Fixed
- **Vehicles drove backwards.** Moving a vehicle token rotated it to face its
  direction of travel — pointing the wrong way. Foundry's token rotation 0 faces
  **south** (v13 `foundry.mjs:92045`) and movement sets
  `rotation = toDegrees(ray.angle) - 90`, so art drawn nose-**up** ends up 180°
  out: drive east, the nose points west.

  All 34 vehicle portraits are rotated to point **south**. There was no field to
  compensate with — `texture.rotation` exists in the schema but is never read;
  the token mesh only consumes fit/scale/anchor/tint — so the pixels had to move.

  `tools/face-south.mjs` records the conversion in a marker file so it cannot be
  run twice (a second pass would rotate a full 360° and silently look "fine").

### Notes
- Vehicle **portraits on the sheet** now point down too, since one file serves as
  both portrait and token texture. Splitting them would double the asset count
  for a thumbnail; say the word if it grates.
- Creature tokens are unaffected — they use `lockRotation: true` and never rotate.

## 0.75.0 — 2026-07-28

### Fixed
- **Vehicle art rendered at about half its token footprint.** The portraits are
  square 1024x1024 canvases with the vehicle drawn nose-up down the middle, so
  most of each image is empty air — the Mitsubishi Nightsky used **25%** of its
  canvas, and the median across the set was 50%. Foundry's `contain` scales the
  whole canvas, margin included, to fit the token box, so the vehicle shrank.

  `npm run fit-vehicles -- --fix` trims all 32 portraits to the vehicle and picks
  each token's texture fit. Re-running is idempotent — already-trimmed files are
  skipped rather than shaved again.

- **Token footprints are deliberately unchanged.** `set-vehicle-tokens.mjs` sets
  them from real-world dimensions of the closest equivalent craft, which beats an
  artist's framing as a source. Rotorcraft in particular are square on purpose —
  the rotor disc is what occupies the ground — so 22 of 32 keep `contain` and
  only the 10 whose box genuinely matches their art get `fill`.

## 0.74.0 — 2026-07-28

### Added
- **"Downtime — What Were You Up To?" roll table**, in SR2E Roll Tables and
  rollable by players themselves (the pack already grants PLAYER: OBSERVER).
  Each runner rolls once per downtime period for what they got up to on their
  own time.

  **2d6, not d6.** On a flat d6 a 10,000¥ score is a 1-in-6 event per character
  per downtime — with four runners that is roughly one jackpot every downtime.
  On 2d6 both tails sit at 1/36 and the quiet outcomes carry the middle, where
  downtime belongs. Eleven results: disaster, a run gone bad, heat, a new
  contact, training, laying low, odd jobs, a line on gear, a contact coming
  through, a lucky break, and the spectacular score.

  Every result carries a mechanical hook so it is playable without the GM
  improvising a ruling, and the four that promise money roll it inline
  (`[[1d10*1000]]¥` on the jackpot) rather than leaving a number to invent.

### Added — tests
- `test/roll-tables.test.mjs` checks every shipped table covers its whole
  formula range with no gaps or overlaps. A gap means a roll silently produces
  nothing at the table and Foundry never complains; all six tables are clean.

## 0.73.0 — 2026-07-28

### Added
- **Language skills are specializations of a family (SR2E p.74).** A language
  taken at character generation now rolls **+2** — the rule a player flagged
  ("rating 1 is really a 3") — and carries the **family** beneath it as a
  clickable roll at 4 below the language, for muddling through a related tongue
  you never learned. All 18 shipped languages carry their p.74 family; City
  Speak, Sperethiel and Or'zet deliberately carry none, because the book puts
  them in no formal group.

  The +2 is a checkbox on the skill (default on), not automatic: p.74 grants it
  for chargen purchases, so a language bought later with Karma can be marked as
  such. A slotted LinguaSoft never gets it — a chip is not a chargen purchase,
  and it grants the specific language only, no family facility.

  **Existing characters:** whatever rating is on the sheet is read as the rating
  bought, so languages effectively go up by 2. That was a deliberate call; no
  data is migrated.

### Notes
- The reading of "4 less than the Language Rating itself" was changed during
  review. Taking it as 4 below the *purchased* number would put a language and
  its family 6 apart, contradicting the generic specialization rule two pages
  earlier (p.55/p.70), where the spread is 4. It is 4 below the language's own
  (boosted) rating: Spanish bought at 4 in chargen → **Spanish 6, Romance 2**.
  Reasoning and the rejected alternative are in `docs/archive/plans/PLAN-language-skills.md`.
- Skill Web defaulting still reads the purchased rating for a language, and NPC
  rows show the derived number but have no family chip. Both recorded in the
  backlog rather than quietly fixed.

## 0.72.1 — 2026-07-28

### Fixed
- **The 0.72.0 Softlink fix did not reach characters who already had one.**
  Reading `accessPorts` only helps implants that declare it, and an implant
  already embedded on a live PC does not — a player with a **Level 4 Softlink**
  was still told to "install a chipjack, datajack, or headware memory". A
  migration backfills the field on existing Softlinks (one port per Level) and
  Chipjacks. Runs once, on world load, GM client.
- The warning itself no longer names only the three core implants, since a
  sourcebook reader now qualifies too.

## 0.72.0 — 2026-07-28

### Fixed
- **A Shadowtech Softlink was not recognised as a chip reader.** Access ports
  for Know/LinguaSofts were detected by matching the implant's NAME against
  "chipjack"/"datajack", so a player wearing a Softlink — an advanced chipjack
  that accepts up to 4 chips — was told to "install a chipjack, datajack, or
  headware memory". `CyberwareData` gains an **`accessPorts`** field: any implant
  that declares it counts as a reader whatever it is called. Name matching stays
  as a fallback so items authored before the field keep working.

  This was never really about one item — **every sourcebook device that reads
  chips under its own name was invisible to the core system**, and Shadowtech's
  Improved Datajack only worked by the accident of having "datajack" in its name.

### Notes
- The port COUNT still isn't enforced anywhere — slotting checks "has any
  access", not how many chips fit. `accessPorts` is therefore a flat authored
  count rather than a derived one; a GM raising a Softlink's Level should raise
  the field to match. Worth deriving only once something enforces the limit.

## 0.71.0 — 2026-07-27

### Fixed
- **Eight of eighteen Matrix programs had the wrong size multiplier** (Program
  Sizes, p.259). Size drives both memory and price, so these were wrong in two
  currencies at once: **Bod** 1→3, **Evasion** 1→3, **Masking** 1.5→2,
  **Sensor** 1→2, **Sleaze** 1.5→3, **Slow** 2→4, **Smoke** 4→2, **Medic** 3→4.
- **Program cost ignored the rating bands.** The book prices a program at Size ×
  a per-Mp rate that *steps* with rating, and the rate differs for persona and
  utility programs — but only the cheapest band was implemented, so every
  program above Rating 3 was underpriced. A Rating 6 Attack cost half what it
  should; a Rating 7 Bod a tenth.

  | band | persona | utility |
  |---|---|---|
  | 1-3 | 100¥ | 100¥ |
  | 4-6 | 500¥ | 200¥ |
  | 7-9 | 1,000¥ | 500¥ |
  | 10+ | 5,000¥ | 1,000¥ |

- **The banded rate was mistaken for a Virtual Realities 2.0 rule.** It was
  implemented only in `programCostVR2`, and a test comment asserted "VR2's
  per-Mp multiplier is BANDED… ratings 1-3 are identical to core". It is the
  *core* rule, printed on p.259. Core now bands correctly; `programCostVR2` is
  left in place because the VR2 book has not been checked, but for utility
  programs it now computes the same thing as core.
- Bod, Evasion, Masking and Sensor are now `category: "persona"`, which is what
  the field is for and what selects the steeper rate column. Persona detection
  for the Matrix tab matches on item NAME and is unaffected.

### Notes
- Two tests changed because they asserted the old flat ×100 — they had encoded
  the bug. Replaced with the book's values plus a band-edge test at 3/4, 6/7 and
  9/10. 532 pass.
- Printed but not shipped: **Armor**, **Restore** and **Sift** utility programs.
  Left as a content gap. **Scramble** is shipped but appears nowhere in the
  Program Sizes table — left alone rather than guessed at.

## 0.70.0 — 2026-07-27

### Fixed
- **Every focus was priced a fraction of the book.** The Magical Equipment table
  (p.254) prices foci per point of Force, and all four flat entries were far
  under:
  - **Power Focus** 20,000¥ → **105,000¥** per Force (5x under)
  - **Spirit Focus** 10,000¥ → **60,000¥** per Force
  - **Spell Focus** 10,000¥ → **45,000¥** per Force
  - **Spell Lock** 5,000¥ per Force → a **flat 45,000¥** (it is not per-Force)
  None carried a Street Index; all are **2**, and Weapon Focus is **3**.
- **Focus bonding Karma was wrong on three of five** (Focus Bonding Table,
  p.138). Bonding costs Karma equal to the multiplier x Force:
  - **Power Focus** 3 → **5**
  - **Weapon Focus** 2 → **4** (Small; Large is 5 — noted on the item)
  - **Spell Focus** 2 → **1**, modelled as the *Specific* spell focus; the
    Spell *Category* focus bonds at 3x and ships in the Grimoire module
  The Power Focus note also contradicted the table, claiming "2x Force".
- **Low lifestyle cost 500¥ → 1,000¥ per month** (Cost of Extras, p.46). The
  other five were right. Every lifestyle cited p.44 for its price, but p.44
  carries only the prose descriptions — the cost column is on p.46.
- **`audit-costs` reported a false green on formula prices it did not
  understand.** An unrecognised multiplicand (`45000*force`) fell through the
  routing chain to `costPerStrengthMin`, so foci were compared against a field
  they do not use and passed without being checked. Unknown multiplicands now
  throw. Verified by deliberately breaking a value and confirming the audit
  catches it.

### Notes
- **`weaponFocusCost` was already correct** and needed no change: it implements
  the printed `[(Reach + 1) x 100,000¥] + Force x 90,000¥`.
- **Spells are not auditable for price** — the spell schema has no cost field at
  all, because spells are learned with Karma rather than bought. Those 61 items
  come off the "unaudited" list permanently rather than staying as debt.
- 10 lifestyle and foci rows added; audit clean at 146 rows vs 539 items.

## 0.69.0 — 2026-07-27

### Fixed
- **Ammunition prices audited against the printed table (p.256).** Three were
  wrong, and the two most-bought kinds were among them:
  - **Regular Ammo** 15¥ → **20¥** per 10
  - **Flechette** 40¥ → **100¥** per 10 (2.5x under)
  - **APDS** 120¥ → **70¥** per 10, priced in the core book's Sourcebook Updates
    table (p.280) rather than the main gear list
  Explosive, Gel, Stun and Assault Cannon rounds were already right. Street
  Index was missing on Flechette and APDS (SI **4** — the most restricted ammo
  in the book) so both priced at face value on the street.

### Added
- **Two printed ammunition rows that had never shipped:** **Taser Dart** (50¥,
  SI 1.5) and the **Assault Cannon Belt (100)** (4,250¥, SI 2). The latter is
  printed as "Belt 100" *indented under* Assault Cannon, so it is cannon
  ammunition rather than a machine-gun belt — 4,250¥ per 100 against 450¥ per 10
  loose, which is the sanity check that confirms the reading.

### Notes
- 9 ammunition rows added to `street-gear-prices.tsv`; `audit-costs` clean in
  both directions at 136 reference rows vs 539 items.
- The remaining ammo the system ships — Ex-Explosive, Hollow Point, Subsonic,
  Tracers, Buckshot, Shotgun Slug, Machine Gun Belt (Regular) — is **not priced
  anywhere in the core book**, so it is left alone rather than invented against.
  Those need their real sourcebook before they can be audited.

## 0.68.0 — 2026-07-27

### Added
- **Two Shadowrun turn-marker assets** in `assets/markers/` — an angular
  cyberdeck-style targeting reticle to replace Foundry's default orange d20.
  `sr2e-turn-marker.webp` is amber (use with Disposition Tint **off**);
  `sr2e-turn-marker-tintable.webp` is near-white so Foundry's disposition tint
  colours it cleanly (use with Disposition Tint **on**). Both 512x512 with a
  fully transparent background, and deliberately asymmetric so the spin reads.
  Point **Combat Tracker settings → Media Source** at one of them.
- **"Sync Token Names" GM macro.** The combat tracker labels a combatant from
  its TOKEN, not its Actor (`name ||= token?.name || actor?.name`), so renaming
  an Actor leaves placed tokens and the prototype token on the old name and the
  tracker keeps showing it. This re-points token names at their actor's name,
  covering both prototype tokens and every placed token. Linked tokens only by
  default — unlinked ones are often renamed deliberately ("Ganger 3"), so they
  are reported instead.

## 0.67.0 — 2026-07-27

### Fixed
- **Rated surveillance and security gear did not scale its price with Rating.**
  The Street Gear list prices 18 items "x Rating" (p.258) — Jammer, Voice Mask,
  Signal Locator, Data Codebreaker, the scanners and taps, Chemsuit — and each
  shipped storing the price of a *single* rating point as a flat cost. That is
  correct at Rating 1, which is how the compendium ships them, and wrong at every
  rating above it: a Rating 6 Jammer charged 1,000¥ instead of 6,000¥. `GearData`
  gains a `costPerRating` field and `derivedItemCost` a matching branch, so the
  price is a formula again as CLAUDE.md requires. Ordinary flat-priced gear is
  untouched (the branch only fires when `costPerRating > 0`).
- **Two items actually shipped undercharging**, being the only two stored above
  Rating 1: **Maglock Passkey** (Rating 3) 10,000¥ → **30,000¥**, and **White
  Noise Generator** (Rating 5) 1,500¥ → **7,500¥**.
- **Seven of those items had no Street Index at all**, so they priced at face
  value on the street: Chemsuit 1, Maglock 1, Retinal Scanner 3, Shotgun
  Microphone 1, Thumbprint Scanner 1, Voice Mask 1.5, Palmprint Scanner 2.
- **Tracking Signal** is priced **100¥ x Concealability**, not x Rating, and its
  printed Concealability is **3** — it shipped at Concealability 2 with a note
  claiming "200 x Concealability". Now 300¥ at Concealability 3, with the real
  formula in the note. Deliberately *not* wired to the per-Rating mechanism: one
  item with a one-off formula does not justify a second pricing path.

### Notes
- The 18 formula prices are expressed in `street-gear-prices.tsv` as
  `N*rating`, which `audit-costs` already routes to `costPerRating` — so the
  audit compares against the per-point price rather than the derived total.
  Clean in both directions at 127 reference rows vs 537 items.
  `test/rated-gear-cost.test.mjs` pins all of it (27 cases).

## 0.66.0 — 2026-07-26

### Added
- **Custom icons for all 47 core skills.** Symbolic single-device emblems in one
  matched family. Language skills are represented by a cultural or regional
  emblem rather than by writing the language's script or name, so nothing in the
  set depends on reading text at 32 px.

### Fixed
- **`assets/item_icons/adept_powers` could never have worked.** The directory
  used an underscore while the pack is `adept-powers`, and
  `tools/set-item-icons.mjs` derives its art directory from the pack name — so
  any icon placed there would have been silently ignored. Renamed to match.
- **`tools/set-item-icons.mjs` only swept 2 of the packs that have art.** `PACKS`
  listed `contacts` and `races`; it now also covers `skills`, `adept-powers`,
  `traditions` and `lifestyles`, so those packs are reachable at all.
- **`Or'zet` shipped an unwired icon.** Its art was generated as `or-zet.webp`
  because a throwaway path-generating script kept the straight apostrophe as a
  separator, while the authoritative slug rule in `set-item-icons.mjs` strips it
  (`orzet`). Renamed the file. The lesson is the same one that produced the
  orphaned Rigger 2 icon: derive paths from the tool that consumes them, never
  from a second hand-written slug function.

## 0.65.0 — 2026-07-26

### Fixed
- **Three firearms shipped under invented names, with invented stats.** They
  were invisible to `npm run audit-costs` because it matches on name: two of
  them used names the book never prints, so the audit reported them as *missing
  from the compendium* rather than as price drift. The reference table had the
  right values the whole time. Every corrected value was read off a 300-dpi page
  render, never the PDF text layer.
  - **"HK HK227" → "Heckler & Koch HK227"**: availability was `5/72hrs`, book
    prints **4/24 hrs**; recoil compensation was 1, but the standard model has an
    integral gas-vent system at **Rating 2** (p.238), so every burst it fired was
    understated.
  - **"Heckler & Koch HK227-S" → "HK227-S"**: Street Index was `.75`, book prints
    **2** — as shipped, a restricted special-forces variant was *cheaper* on the
    street than the base model. Ammo type was `pistol` on a 28(c) SMG. Recoil
    compensation was 1 and is now **0**: p.238 states the S variant substitutes
    an integral silencer *for* the recoil system, a trade-off that had been lost.
  - **"Light Machine Gun (Generic)" → "Ingram Valiant"**: wrong in every field.
    Damage 8S → **7S**, ammo 100 → **Belt 50 (c)**, cost 3,000¥ → **1,500¥**,
    availability 12/7 days → **6/5 days**, weight 0 → **9**, Street Index unset →
    **2**, recoil comp 4 → **1** (hip-brace recoil pad, p.238), and ranges
    15/80/200/400 → **20/40/80/150** (the LMG row of the Weapon Range Table,
    p.88). "Light Machine Gun (Generic)" is not a book entry — the Valiant is the
    only LMG the Firearms table lists.
- **Light Machine Guns is a _Firearms_ concentration, not Gunnery** (p.46).
  Gunnery governs heavy weapons "on tripods, vehicle mounts, pintles, or in fixed
  emplacements" and its concentrations start at MMG; the Weapon Range Table
  agrees, placing LMG under Firearms and MMG under Heavy Weapons.
- **The Vision Enhancers table (p.257) had never been transcribed.** The shipped
  low-light and thermographic goggles cost 300¥ and 400¥ — figures that appear
  nowhere in the book. The printed table gives goggles a **1,500¥** base with
  **+500¥** low-light and **+700¥** thermographic, so those are now **2,000¥**
  and **2,200¥**; concealability was 10 and is now **6**. Adds the base
  **Goggles** (1,500¥, SI 1.5) and the whole **Binoculars** line (100¥ base,
  SI .8, plus +200¥ low-light and +250¥ thermographic), none of which shipped
  before, with new icons.
- **Razor's embedded HK227** was refreshed from the corrected compendium entry,
  so the sample runner no longer carries the old stats.

### Notes
- 7 rows added to `tools/data/street-gear-prices.tsv`; `npm run audit-costs` is
  now clean with no unmatched entries in either direction (123 reference rows vs
  537 items). `test/street-gear-firearms.test.mjs` pins all of the above.

## 0.64.0 — 2026-07-26

### Fixed
- **Refresh Item Art now reaches everything, not just player characters.** The
  macro swept `game.actors` filtered to `type === "character"`, so a GM's NPCs
  and vehicles kept their placeholder icons, and — the one most likely to look
  like a bug — so did every **unlinked token**, whose items are a separate copy
  the actor loop never sees. It now covers all world actors, unlinked token
  actors, and loose items in the world Items directory. Still safe and
  idempotent: it only upgrades core `icons/…` placeholders and never touches a
  custom image you set yourself.
- **Nine sample-runner and critter icons were stale.** Eight critters kept
  `bones.svg` for Unarmed Strike and Whisper kept `mystery-man.svg` for her
  Shaman contact, because `tools/refresh-embedded-art.mjs` had no `TYPE_DIR`
  entry for `contact`/`race` (added after that tool was written) and defaulted
  to the `runners` pack alone. It now knows both types and sweeps `runners`,
  `critters`, `vehicles` and `ic`.

### Notes
- The macro matches art from **every** loaded Item compendium, so the new
  content-module artwork (Rigger 2 0.4.0, Shadowtech 0.6.0, Street Samurai
  Catalog 0.2.0) is picked up automatically — no per-module version needed.

## 0.63.0 — 2026-07-26

### Fixed
- **Shaman-summoned nature spirits now arrive with their own powers.** Every
  spirit was created with an empty power list, so a Storm Spirit and a Field
  Spirit were mechanically identical until the GM filled them in by hand. Each of
  the thirteen printed domains now carries its own set (p.234–235): only Storm
  projects lightning, only the water spirits Engulf, only the Swamp Spirit binds,
  and among elementals only Fire has the flame powers.
- **Five spirit powers were missing entirely** — Alienation, Binding, Electrical
  Projection, Flame Aura and Flame Projection — so several printed spirits could
  not be represented at all.
- **Mist and Storm Spirits are summonable.** The domain list carried a single
  `wind` entry standing in for both, which is fine for stats (all Of-the-Sky
  spirits share the air profile) but wrong for powers, since the two differ.
  `wind` is kept so existing spirits and their art keep working.

- **Summoned spirits and elementals had the wrong stats — every attribute was
  just its Force.** The book gives four distinct profiles (Critter Statistics
  Table, p.234–235), and nature spirits share them by domain group. A Force-4
  earth elemental should be **Body 8, Strength 8, Quickness 2** — it was coming
  out 4/4/4, with half the toughness and double the agility. Air is fast and
  frail (B−2, Q+3, S−3), earth slow and immensely strong (B+4, Q−2, S+4), fire
  quick and sharp (B+1, Q+2, S−2), water solid and steady (B+2, Q−, S−).
- **Spirit attacks were one invented blanket rule.** Each profile now attacks as
  printed: earth strikes for (F)S on **Reaction** dice with **+1 Reach**, fire is
  a **ranged** (F)M out to Force × 2 metres, water deals (F)S **Stun** on Force
  dice — and **air has no manifest attack at all**, its printed entry being "as
  Powers", so the button now says so instead of rolling a phantom attack.
- **Spirit Reaction and Initiative** now come from the profile rather than raw
  Force, so the stored initiative matches what actually gets rolled.
- **Spirits move at their own rate.** The in-combat movement limiter read the
  metatype table, and a spirit has no metatype, so every spirit ran at human ×3.
  Air is ×4, fire ×3, earth and water ×2.
- **Spirit condition monitors are 10 boxes**, not Force × 2. The old figure had no
  basis in the book and fought the 1/3/6/10 wound thresholds: below Force 5 a
  spirit could never reach Deadly; above Force 5 it had boxes beyond it.
- **Overflow damage on a spirit no longer breaks.** Spirits were missing the
  condition-monitor field that damage overflow writes to.

## 0.62.0 — 2026-07-26

### Added
- **Quick reference guides in the Player Guides compendium.** Three journals of
  the tables you reach for most, transcribed off the printed pages and readable by
  everyone at the table: **Ranged Combat** (the full modifiers table plus the
  Visibility grid, p.89), **Damage & Healing** (Injury *and* Initiative modifiers,
  how the levels stack across the two condition tracks, and Stun/Physical recovery,
  p.112–113), and **Movement** (walk/run rates, the Running Table, and the
  once-per-Combat-Turn limit on running, p.84).
- **Portrait icons for every contact and metatype.** All 21 contact archetypes and
  the 5 metatypes were sharing Foundry's stock silhouette; each now has its own
  256×256 portrait in the house style — a Mr. Johnson in mirrored shades, a
  blood-aproned street doc, a tusked ork, a horned troll.

### Added
- **Every vehicle has real top-down token art.** All 32 vehicles and drones were
  shipping on stock Foundry icons — a Cessna as a generic wing, the Nightrunner as
  an anchor. Each now has a 1024×1024 illustration drawn strictly overhead with a
  **transparent background**, so it reads as a proper map token rather than a
  portrait pasted on a square. Vehicles deliberately keep rotation unlocked: the
  art points nose-up so a token swings to face the way it's driving.

### Fixed
- **Vehicle tokens are no longer all 1×1.** On a 1 m grid every vehicle occupied a
  single square, which made an Ares Citymaster one metre long and squashed the art
  into one cell. Footprints are now sized per craft — an Americar is 2×5, a
  Citymaster 3×7, a Nightsky limo 2×7, an Ares Dragon 20×20 rotor disc, a
  Surveillance Drone stays 1×1. This matters beyond looks: vehicle ramming and
  vehicle combat are implemented, and a van occupying one square can't be
  positioned or rammed sensibly. *SR2 gives vehicles a Body rating but no
  dimensions, so these are real-world estimates rather than book values — change
  any token's size freely; nothing derives from them.*

### Fixed
- **Gear prices audited against the printed Equipment tables (book p.257–259).**
  Five items were being sold at a fraction of their real price — the worst by far
  a **Maglock Passkey at 600¥ instead of 10,000¥** (it is priced per Rating, so a
  Rating-3 passkey is 30,000¥ of gear that cost less than a medkit). Also
  **Micro-Transceiver 200¥ → 2,500¥**, **White Noise Generator 500¥ → 1,500¥**,
  **Playback Unit 20¥ → 200¥**, and a **Chemsuit that was free** → 200¥ per Rating.
- **Street Index added to 22 more gear items.** Same gap the cybertech pass found:
  without an index the shop charges list price, so surveillance and security gear
  (indexes 1.5–3 — a Maglock Passkey is 3) was selling far too cheap on the
  street, while a few items were overcharged. Availability was corrected on the
  same rows.

## 0.61.0 — 2026-07-24

### Fixed
- **Treat and Heal now use the book's Drain (SR2 p.155).** Both curative spells
  shipped with a placeholder `-1(S)`; the real rule is **(F÷2)(Wound Level)** —
  the Drain Level is *the patient's* current wound level, so patching up a lightly
  grazed runner costs the magician far less than dragging someone back from
  Deadly. The cast dialog resolves it live against your selected target (or
  yourself, for self-healing) and shows which, e.g. *"(F÷2)S — target Jax is
  Serious"*. Both spells' notes were also corrected: they cite p.155 now (the old
  cites, p.157 and p.184, were both wrong) and record the real target numbers —
  **8 − Essence** for Treat, **10 − Essence** for Heal.
- **Curative spells now cast at the right target number.** Treat and Heal were
  rolling against a flat TN 4, which is not a rule anywhere; the book sets their
  TN from *the subject's* Essence — **8 − Essence** (Treat), **10 − Essence**
  (Heal), so a chromed-up patient is genuinely harder to mend. The dialog now
  works it out from your selected target (or yourself) and shows the arithmetic.
  Bioware interference (+½ Body Index) still applies on top, and both notes are
  displayed together instead of one hiding the other.
- **Treat and Heal now actually heal.** The spells rolled, took drain and posted a
  card, but the patient's damage was never touched — the successes were computed
  and thrown away. A successful cast now offers **✚ Apply Healing**, which asks how
  to split the successes: each one heals a box, or divides into the **base
  maintenance time** from the Healing Table (Deadly 20 / Serious 15 / Moderate 10 /
  Light 5 turns), as the magician prefers (SR2 p.155). The card reports the boxes
  healed and how long the spell must be held — drop it early and the healing
  undoes. It also warns when a character has already been magically treated or
  healed for this set of injuries (once only, p.155), and reminds you that Treat
  is only valid within an hour of the wound. The warning is a confirm, not a block:
  what counts as "one set of injuries" stays the GM's call.

### Added
- **Cyberlimb options (SR2 p.261).** The three sub-options the Cybertech table
  prints under Limbs are now in the compendium — **Increased Strength**
  (150,000¥ × Rating), **Built-In Smartlink** (.25 Essence, +2,500¥, acts as your
  smartlink receptor) and **Built-In Device** (4 × the device's normal price) —
  plus the missing **Simple Replacement** limb (1 Essence, 50,000¥). Attach an
  option to a limb from the cyberware list, the way weapon accessories attach to
  a weapon; the formula prices derive from the Rating (or the device's cost) so
  they stay formulas rather than one frozen number.
  *The Increased Strength bonus is reported on the limb, not added to your
  Strength — a cyberlimb's Strength is the limb's, and the book gives no
  general rule for converting it.*

### Fixed
- **Cyberware now prices at street value, not list.** Every cybertech item was
  shipping without a Street Index, so the shop charged the printed list price for
  all of it. The index from the book's Cybertech table (p.260–261) is now on all
  of them — an Ear Recorder or Retinal Duplication (index 2) costs twice list on
  the street, while a datajack or cybereye replacement (.75–.9) comes in under it.
  *Already-installed cyberware is untouched — no retroactive charges or refunds.*
- **Availability corrected on 36 items** (weapons, armor, cyberware) against the
  printed tables — e.g. a Datajack is *Always* available, not 4/48hrs; the
  Monofilament Whip is 24/14 days, not 8/14.

### Changed
- `npm run audit-costs` now checks **availability** (whitespace/case-insensitive,
  so only real differences report) and covers the **Cybertech table (p.260–261)**.
  Essence and nuyen costs for all cyberware were verified against the book and
  needed no correction.

## 0.60.0 — 2026-07-24

### Fixed
- **The summon chat card no longer waits on click-to-place.** With *Summoned
  spirit placement* set to **Prompt**, the summon card was posted only *after*
  someone clicked the map — so an unanswered prompt meant the spirit was created
  and bound but no card ever appeared. The card now posts as soon as the summon
  resolves, and placement happens after it. The click prompt also self-cancels
  after a minute instead of waiting forever.

### Changed
- **In-combat movement limit reworked (SR2 p.84).** The limit now measures the
  distance a token actually *travels* each Combat Phase, not the straight line to
  its final spot — so an out-and-back, or a string of small drags, counts against
  the allowance instead of slipping past it. It applies only to the **active
  combatant** now (bystanders, tokens on other scenes, and out-of-turn/GM
  repositioning move freely). Running is enforced as **once per Combat Turn**: a
  character who runs in one phase is walk-capped in their later phases that round.
  The +4 running notice is explicitly advisory (apply it on the attack; it isn't
  auto-applied) and posts once, when the token first crosses into running. It now
  charges the token's real drag *path* (a bent or looping single drag counts its
  whole route, via Foundry's movement measurement), and a token HUD nudge, paste,
  or undo/revert no longer counts as movement.
  *(Off by default — Settings → "Limit movement in combat".)*

## 0.59.0 — 2026-07-24

### Added
- **Summoned spirits drop onto the map automatically.** A new **Summoned spirit
  placement** setting: *Nearest open space to the caster* (default — the spirit's
  token appears in the closest free cell beside the summoner, footprint-aware),
  *Prompt* (click the map to place it), or *Off* (no token — drag it from the
  sidebar). Needs the summoner able to create tokens (the "Create New Actors"
  permission). Hex/gridless scenes drop beside the caster; placement never blocks
  the summon if the map can't take a token.
- **Summoned spirits get a name and an owner.** Each summon now reads like
  *"Cindervex, Hexen's Fire Elemental (F1)"* — a random moniker (element-themed)
  so several of the same type are easy to tell apart, plus the conjurer's name
  so it's clear whose spirit it is. (Tip: set the token's name-display to
  hover-only if the full label is too long on the map.)

### Changed
- **Player summoning now uses the "Create New Actors" permission, not a socket
  relay.** The GM-relay that let unpermitted players summon has been removed —
  Foundry's cross-client `system.*` socket relay silently drops messages behind
  some hosts, so a player's summon would spend drain and then time out with a
  misleading "incomplete" card. Now: grant players **Create New Actors**
  (Settings → Configure Permissions) and they summon directly (Foundry makes them
  the owner). A player without that permission is stopped **before** rolling, so
  no drain is wasted and no false "summoned" card appears. Same for dragging a
  compendium vehicle onto a sheet.

## 0.58.0 — 2026-07-24

### Added
- **Every summonable spirit type now has portraits.** All four elementals (Fire,
  Water, Air, Earth) and all twelve nature-spirit domains (City, Field, Forest,
  Hearth, Lake, Mountain, Prairie, River, Sea, Desert, Swamp, Wind) ship three
  painterly variations each — 48 in total. A summoned spirit picks one at random
  for its actor and token, so the same domain looks different each time.
- **Seattle city map for players.** A new "Seattle — City Map" reference in the
  guides compendium (visible to every player) with the metroplex map; the GM can
  also drop it as a scene background for city legwork.

### Fixed
- **Combat pool auto-refresh: two bugs found by a Codex audit of 0.57.0.**
  (1) Refreshing now clears committed **Shielding** dice alongside Spell Defense
  — previously free Shielding dice survived a refresh and kept getting rolled on
  Resist Spell. (2) Round/start/combat-end refresh now keys combatants by uuid,
  so multiple **unlinked tokens sharing one base actor** each refresh (id-dedup
  had refreshed only one of them).
- **Bow purchases (Codex audit of 0.53.0).** Changing a bow's Strength Minimum
  after purchase now charges/refunds the 100¥-per-point price difference (it was
  free before). The 0.53.0 bow migration is also tightened so it only converts
  the mis-imported stock bow, never a GM's homebrew bow.

## 0.57.0 — 2026-07-22

### Added
- **Dice pools refresh automatically during combat.** Combat, Magic, Hacking
  and Control pools (never Karma) top back up as combat runs, and reset when
  combat ends. The default is rules-accurate (SR2 p.84): each character's pools
  refresh at the start of every one of their actions. A **Combat pool refresh**
  world setting switches this to "at round end" (all combatants refresh when a
  new Combat Turn begins) or "off" (manual only). The Reset Pools button stays
  on the sheet regardless. Committed Spell Defense releases on refresh (p.132).

### Fixed
- **Summoning is more robust.** GM-summoned spirits now reliably create and
  bind (fixing a case where creation could fail after drain was already paid).
  When a spirit can't be created, you get a clear message instead of a silent
  failure with a misleading "summoned" card, and if creation is impossible up
  front the summon aborts **before** rolling — no wasted drain. Groundwork is in
  place for players to summon / link compendium vehicles without the "Create New
  Actors" permission (creation relays to a connected GM); the player-side relay
  is still being finalized, so for now grant that permission or have the GM
  create the actor.

## 0.56.0 — 2026-07-20

### Added
- **Treat spell** (Health) — the curative twin of Heal, now in the spells
  compendium. Heals boxes = successes, but must be applied within one hour of
  the injury (SR2 p.157).
- **Increase Reflexes now ships as +1 / +2 / +3** separate spells, matching the
  book (each is learned separately with its own drain: (F÷2)M / S / D, SR2
  p.157). Previously only a single +1 version existed, and its drain code was
  wrong ((F÷2)+1 S instead of (F÷2)M) — that's fixed. Sustain any of them on a
  **Spell Lock** focus (magic tab → sustain the spell, then toggle the lock) to
  hold the initiative-dice bonus with no sustaining penalty.
- **Stun Rounds** ammunition (SR2 p.256) — riot-control rounds for large-bore
  weapons: all Stun damage, Impact armor applies, Ballistic armor useless.
  Distinct from the existing Gel Rounds.
- **Stimulant Patch** (SR2 p.250) — a slap patch that clears Stun boxes equal
  to its rating, with the magic-loss risk and the delayed rebound spelled out
  in its notes.

## 0.55.0 — 2026-07-20

### Added
- **Export to JSON** in every actor sheet's header menu (the ⋮ next to the
  close button) — a one-click backup of the character, items, effects and all.
  Restore it with the sidebar's existing **Import Data** on an actor, so a
  character can be recovered without GM surgery. Available on NPC, vehicle,
  spirit, IC and host sheets too, not just characters.

### Fixed
- **Shadowtalk banter no longer overlaps the name fields.** It was positioned
  out of flow at 42% of the whole header while the name column was capped at
  56% of the header *minus* the portrait — two different reference widths, so
  they collided by ~50px. The banter is now a normal flex sibling of the name,
  which makes overlap impossible at any window size.

## 0.54.0 — 2026-07-20

### Added
- **Street name and government name are now separate fields.** The big name on
  the character sheet is the handle the character runs under — Foundry uses it
  for the token, the sidebar and chat cards, so that is what the table sees. A
  quiet **Government name** field sits under it for the name on the SIN, blank
  for most runners. No more "Munetaka Murakami aka Heikegani" crammed into one
  box: put the handle up top and the legal name below.

  Renaming an actor now carries its **prototype token** along, because chat
  cards resolve the speaker through the token name — otherwise a renamed
  character would keep announcing their old name in chat. A token you renamed
  on purpose ("Guard" over "Lone Star Patrolman") is left alone. Tokens already
  placed on a scene keep their own copy: re-drag those.

## 0.53.0 — 2026-07-19

### Fixed
- **Weapon prices and damage corrected against the printed table (p.96, p.254).**
  A shuriken is **30¥** (was 50) and a throwing knife **20¥** (was 50); both do
  **(Str)L** — they were doing (Str+1)L / (Str+1)M. A Pole Arm does **(Str)S**,
  not (Str+3)S. Remington 950 is **800¥** and the Defiance T-250 **500¥** (the
  latter previously matched neither printed table). Katana and Pole Arm now
  carry their printed Street Index of 2, so they cost the right amount at the shop.
- **Armor concealability corrected** (p.257): Armor Jacket 6 (was 8), Armor Vest
  12 (was 8), Vest with Plates 10 (was 4). Ratings and prices were already right.
- **Bows are priced and staged off their Strength Minimum, as printed.** A bow
  is "purchased with a specified Strength Minimum" (p.96): it now costs
  **100¥ x Str Min** and does **(Str Min + 2)M** — so a Str-Min-4 bow is 400¥
  and 6M. Previously every bow was a flat 400¥ doing (Str+2)M off the *wielder's*
  Strength, which let a strong troll do 10M with a weak bow. Buying a bow now
  asks which Strength Minimum you want. Existing bows are migrated, keeping the
  Str Min their old price paid for.

### Added
- **`npm run audit-costs`** diffs the compendium against a hand-verified
  transcription of the book's Street Gear table
  (`tools/data/street-gear-prices.tsv`), with `--fix` to apply printed values.
  The core book prints gear twice and the two tables disagree; the Street Gear
  list is now the documented canonical source (see CLAUDE.md).
- **Summoned spirits & elementals get random portraits by type.** When a
  conjured spirit's element/domain has portrait art, one of its variations is
  picked at random for the actor and its token (rotation-locked); types with no
  art yet keep the default SVG. Shipping now: Fire (×3) and Water (×2)
  elementals — the rest follow as their art is generated
  (`CONFIG.SR2E.spiritPortraitVariants` is the count contract).

## 0.52.0 — 2026-07-18

### Added
- **Skillwire Plus is now a proper, robust feature.** A new **Skillwire Plus**
  checkbox on skillwire cyberware (and a matching **Skillwires Plus** compendium
  item with Shadowtech p.47 stats) doubles the ActiveSoft budget to Rating × 2 —
  no longer dependent on the item being named exactly right. A migration
  auto-flags any cyberware already named "…Skillwire…Plus…", and the name still
  works as a fallback.

## 0.51.1 — 2026-07-18

### Fixes
- **Skillwire Plus** now carries twice the Classic budget (Total Ratings =
  Level × 2, Shadowtech p.19) — a Rating-4 Plus slots 8 points of ActiveSofts,
  not 4.
- **Attribute tooltip** now names the purchased **Bonus Attribute Point** edge
  and the metatype racial bonus, showing their effective points.
- **Enhanced Articulation** now adds its die to **chipped** Active skills (a
  passive bonus, not a pool). Chipped rolls also correctly ignore dice pools,
  which skillwires forbid (core p.243).

## 0.51.0 — 2026-07-18

### Added
- **Item icons complete — all 388.** The remaining cyberware, Matrix programs,
  spells, and gear now have custom painterly icons (spells as arcane glyphs,
  programs as digital sigils, cyberware as chrome tech), finishing the set begun
  in 0.49.0. Each a 256×256 webp. Sample runners updated so their gear shows the
  art too. Run the **Refresh Item Art** macro to update existing characters.

## 0.50.0 — 2026-07-18

### Added
- **Buy dialog for derived-cost gear.** Dropping a skillsoft, a Matrix program,
  or a per-Force focus onto a character now prompts for its cost drivers
  (skill type + rating / rating / Force) instead of silently creating it at the
  default — completing the derived-cost purchase flow. (The pricing/refund half,
  including the skillsoft rating-upgrade exploit fix, shipped earlier.)
- **Award Nuyen — advanced uneven splits.** The macro keeps its even split and
  adds custom modes: by flat ¥, by percentage, or by weight (2/1/1 → 50/25/25).
  Every mode still routes the leftover to the communal pot; the payday card
  itemises each runner's cut.
- **"Refresh Item Art" GM macro.** Sweeps world characters and re-points each
  item's icon to the matching compendium art — so existing characters pick up
  the new item artwork. Safe: only replaces placeholder icons, never custom ones.

### Changed
- **Item sheets show the item's own image** in a 64px square badge (click to
  change) instead of a generic type glyph.

## 0.49.0 — 2026-07-18

### Added
- **Custom flavor icons on 252 items** — weapons, armor, ammo, foci, all of
  gear, and a first wave of cyberware/programs/spells now carry a painterly
  object icon (each item's own materials driving the colour) instead of a
  generic placeholder. Tiny 256×256 webp (~7KB each). The remaining ~136
  items keep their placeholder icons for now and get art in a follow-up.

### Changed
- **`tradition` and `vehicle_mod` items have real editors.** Both rendered a
  near-empty sheet before; tradition now edits Magic Type / Tradition /
  Magical Skills + a description, and vehicle_mod edits Mod Type / Rating /
  Cost / Installed.

## 0.48.1 — 2026-07-17

### Changed
- **Larger creature-sheet portrait** (110→160px) so the token art reads clearly
  on a battlemap and when shown to players. Display-only; the image files are
  unchanged.

## 0.48.0 — 2026-07-17

### Added
- **Every critter now has custom portrait art.** All 40 creatures in the
  compendium (from Rats to Great Dragons' lesser kin) carry a painterly
  Shadowrun-styled portrait instead of the paw-print placeholder, with mood
  tuned per creature — bright daylight for the mundane animals, radiant fire
  for the Phoenix, deep dark for the Vampire and Kraken, and so on. Tokens are
  rotation-locked by default.

### Changed
- **Creature and sample-runner art is now uniform 1024×1024 (square).** Token
  art fits a battlemap grid cell cleanly, and files are optimized webp
  (~70–290KB). The four hand-made sample creatures and the seven sample
  runners were re-squared to match.
- **The NPC/critter sheet portrait is now a proper square** (was stretching
  into a wide banner — the flexrow lacked a flex-basis lock). Shows the new
  square token art at a comfortable showcase size.

## 0.47.0 — 2026-07-17

### Added
- **Ammo stacks on drop.** Buying (or dropping) more of a box you already
  carry now folds it into the matching pile instead of leaving a duplicate
  line. It reuses the safe, provenance-aware Consolidate Ammo logic, so a
  purchased box and a free/untracked one of the same ammo still stay separate,
  and only the dropped box's pile is touched — your other stacks are left alone.

## 0.46.0 — 2026-07-17

### Fixes
- **The free-ammo refund exploit is closed.** Buying a box, firing/reloading it
  empty, then selling the box back used to refund the **full** purchase price —
  repeatably. Ammo now records what it cost and how many rounds it bought, and
  sell-back refunds **proportionally to what's left**: an emptied box refunds 0,
  a half-used one refunds half, and a GM inflating the round count can't refund
  more than was paid.
- **Character creation over-charged 10× for ammo.** A 15¥ box of 10 rounds
  counted as 150¥ against the Resources budget (its bundle price was multiplied by
  the round count). Ammo now counts its **bundle** price, once.
- **Consolidate Ammo** carries the acquisition basis through a merge, and won't
  merge a purchased box with a free/untracked one (which would have let untracked
  rounds inherit refundable value).

### Notes
Ammo bought before this update has no recorded basis, so it keeps the old
behaviour (full refund on sell, one-bundle chargen cost) until re-bought — a
controlled migration for legacy ammo can come later.

## 0.45.1 — 2026-07-17

### Changed
- **The attribute breakdown tooltip is now themed.** Moved off the plain OS
  tooltip onto Foundry's tooltip with a cyberpunk panel that matches the sheet:
  magenta-glow attribute name, electric-cyan value, neon-green/red signed deltas
  per source, a net-modifier footer, and a faint scanline + slow cyan sweep for
  flair. Source names are HTML-escaped. Respects `prefers-reduced-motion`.

## 0.45.0 — 2026-07-17

### Added
- **Attribute tooltips now name what's boosting the score.** Hovering an
  augmented attribute used to say a generic "boosted +N by cyberware / magic /
  adept power"; it now lists each contributor by name — e.g. *Body 8 (base 4) ·
  +2 Muscle Replacement · +2 Increase Body (sustained)* — pulling from installed
  cyberware, bioware, adept powers, AND active effects like sustained spells. A
  modifier that can't be attributed to a name (a non-additive effect) shows as a
  single "other" line, so the listed sources always add up to the total. Reaction
  keeps a plain "base + modifier" note for now (its sources aren't itemised yet).

## 0.44.2 — 2026-07-17

### Fixes
- **Silk (Face) now has her portrait too** — completes the pregen runner art set;
  all seven runners carry their character portrait on sheet and token.

## 0.44.1 — 2026-07-17

### Fixes
- **Sample runners now have portraits and locked token rotation.** The six
  pregen runners (Razor, Tiger, Hexen, Glitch, Patch, Whisper) carry their new
  character art on both the sheet and the token; all seven (incl. Silk) ship with
  `lockRotation` on, so dragging/targeting a token can't spin the portrait.
- **Consolidate Ammo macro had a broken icon.** It pointed at
  `icons/svg/ammunition.svg`, which isn't a core Foundry icon — swapped to
  `icons/svg/target.svg` (the same icon the ammo items use). Also fixed the macro
  re-sync so an icon-only change actually reaches existing worlds (it previously
  re-synced only when the macro's *command* changed).

## 0.44.0 — 2026-07-17

### Added
- **Misc Dice now covers every player roll dialog.** The situational ± field
  from 0.43.1 is now on spell casting, conjuring, Matrix attack, Matrix system
  operation, vehicle tests, gunnery, and the "Roll a Skill…" picker — in addition
  to the skill/attribute/weapon/resistance/melee dialogs it already had. Casting
  and conjuring apply it to the **test only**, never their Drain roll (they're
  separate tests); the same isolation holds for a failed Crash Test's resistance
  and for Matrix resistance. Codex-reviewed; Quench asserts the no-leak
  separation for both casting and conjuring.

## 0.43.1 — 2026-07-17

### Added
- **Misc Dice field on the roll dialogs.** A signed situational dice modifier
  with an optional note, for the many SR2 one-offs that don't have a dedicated
  field — Tailored Pheromones +2 vs a metahuman on a social test, Aptitude, a
  friend helping, a GM ruling. Enter `+2` (or a `−1` penalty) and a note like
  "Tailored Pheromones"; both the bonus and the note show in the roll's dice
  breakdown on the chat card. Present on the **skill, attribute, chipped-skill,
  weapon-attack, damage-resistance, and melee-defence** dialogs. A penalty that
  wipes the pool floors it at **0 dice** (an automatic failure), never negative,
  and the value is bounded so a stray huge number can't lock up the client.
  _(The spell-casting, conjuring, Matrix and vehicle dialogs don't offer it yet —
  a follow-up; the plumbing is shared, so adding them is small.)_

## 0.43.0 — 2026-07-17

### Added
- **The GM utilities are now installed macros, and documented.** *Consolidate
  Ammo* and *Repair Stale Implants* were only reachable as `game.sr2e.*` console
  calls; they now install themselves into the Macro Directory like the other GM
  macros, each with a preview-then-confirm dialog so nothing changes until you
  approve it. A new **GM Tools & Utility Macros** journal in the *SR2E Guides*
  compendium explains all of them, and the README gained a GM Tools section. The
  console API still works for anyone who prefers it.

## 0.42.1 — 2026-07-17

### Fixes
- **Clicking "Undefended" (or "Defend") on a melee attack popped a bogus
  "Resist Damage: M (Power 0)" dialog.** Those buttons share a CSS class with the
  real damage-resist button, and the resist click handler bound to all of them —
  so it fired on a button with no damage data, showing Power 0, level M, and the
  wrong (Ballistic) armor against whatever token happened to be selected. The
  handler now ignores any button without damage data. Resolve an undefended hit
  by clicking the **Resist Damage** button on the resolved card, with the
  defender's token selected — it correctly uses the attack's Power and, for a
  melee blow, **Impact** armor.

## 0.42.0 — 2026-07-17

### Added
- **Bone lacing can strike for physical damage** (Shadowtech p.42). An unarmed
  attack from a laced character now offers a **Physical (½ Power)** option in the
  melee dialog: the blow becomes physical but its Power is halved, rounding up —
  so a titanium `(Str+3)` at Power 9 lands as physical Power 5. Shown alongside
  Killing Hands for an adept who has both; ticking Killing Hands takes precedence
  (it has its own physical rule and isn't halved). Unarmed **counterstrikes** now
  also carry the lace's Power bonus — they previously hardcoded `(Str)M` and
  ignored bone lacing entirely — and stay Stun, since a riposte makes no
  declaration.
- **`game.sr2e.repairStaleImplants()`** — a GM tool to fix implants that predate
  a field. When a release adds a mechanic (0.38.0 added bone lacing's Power and
  Enhanced Articulation's die), implants already on a character keep the old
  default and do nothing, because Foundry never updates a compendium copy in
  place. This walks every character, matches each cyberware/bioware to its
  compendium source, and fills only a whitelisted field still sitting at its
  default. **Dry-run by default** — run it, read the console list, then re-run
  with `{ apply: true }`. It only touches number fields where the default is
  nonsensical for the item (a lace worth 0 Power), never booleans like the
  tactical computer where "off" might be deliberate, and never a value a GM has
  moved off the default. Items with no single unambiguous source are skipped.

### Notes
- The repair tool covers world actors; implants on **unlinked** tokens aren't
  swept (link the token, or edit the field by hand). The schema default is a
  proxy for "predates the field", not proof — which is why it's dry-run first and
  confined to fields where the default can't be a real choice.

## 0.41.0 — 2026-07-17

### Fixes
- **Bone lacing compounded unarmed damage every time you saved the item
  (GitHub #15).** The Unarmed Strike's derived Power was written into the same
  `damageCode` field the weapon sheet edits, so opening the weapon and changing
  anything — even the damage type — re-submitted `(Str+3)M` as the new base, and
  the next prepare added the +3 again: `(Str+3+3)M`, then `(Str+3+3+3)M`. The
  derivation now reads the **authored** code, and the sheet edits the authored
  code while showing the derived one as a read-only "Effective:" hint.
- **The same bug silently inflated cyberware target numbers.** A container
  implant (cybereyes/cyberears) folded its active modules' TN bonus into the
  editable `Combat TN Modifier`, so a Smartlink's −2 compounded on every edit —
  making the wearer permanently better at shooting. Nobody had reported it yet.
  Same fix: derive from the authored value, show the effective one beside it.
- **Enhanced Articulation and Improved Ability did nothing when defending in
  melee (GitHub #14).** The opposed-melee defence counted skill rating alone and
  dropped both the adept dice and the +1 Active-Skill die. It now mirrors the
  attack roll exactly, including that the bonus can lift a 0-rating skill out of
  defaulting. (The *attack* side already worked; this was the defence path.)

### Upgrading
- **A weapon already showing `(Str+3+3)M` (or more) is corrupted** by the old
  bug — its stored base was overwritten. Open the weapon and reset **Damage
  Code** to its true base (`(Str)M` for innate Unarmed Strike; an adept's Killing
  Hands uses its own). The lace bonus then re-derives on top. This can't be
  auto-repaired: a value like `(Str+3)M` is indistinguishable from one a GM
  authored deliberately.
- **Enhanced Articulation with no effect, or bone lacing that never reached the
  fists, is a stale embedded copy** — the implant predates the release that added
  its field, and Foundry never updates a compendium copy already on a character.
  Open the implant and set the field by hand: **Active Skill Dice** = 1 for
  Enhanced Articulation; **Unarmed Power Bonus** = 1/2/3 for plastic/aluminum/
  titanium lacing. (A GM repair tool for this is planned.)

## 0.40.0 — 2026-07-16

### Fixes
- **Players could re-open character creation, and buy at list price again.**
  "Creation in progress" isn't cosmetic — while it's ticked, auto-charged
  purchases pay the **list price with no Street Index markup**. Anyone who could
  tick it back on was buying gear at book prices mid-campaign. It's now one-way
  for players: they can finish creation, but only a GM can re-open it. The
  checkbox is disabled rather than left to snap back, and the veto covers only
  the off → on transition, so turning it off and every unrelated sheet edit are
  untouched.

### Added
- **`game.sr2e.consolidateAmmo()`** rolls an actor's duplicate ammo piles into
  one stack each — for tidying up a character who bought ammo a box at a time.
  Select a token and run it from a macro or the console; pass
  `{ dryRun: true }` first to see what *would* merge without changing anything.
  Quantity and the paid basis are summed, so the merged pile is worth exactly
  what the parts were and sell-back is preserved. Piles only merge when they're
  genuinely the same thing: different bundle sizes (a 10-round box vs a 50-round
  belt) stay separate, because for ammo `cost` is the price of the whole bundle.
  A loaded pile is preferred as the survivor and weapons are re-pointed at it.

### Upgrading
**If bone lacing isn't reaching a character's fists, its implant is a stale
copy.** 0.38.0 taught the Unarmed Strike to read an `Unarmed Power Bonus` off
the installed lace — but Foundry copies a compendium item onto a character at
drag time and never updates that copy afterwards. Any lace installed *before*
0.38.0 therefore carries a bonus of 0 and does nothing, which 0.38.0's note
failed to mention. Fix it by opening the lace and setting **Unarmed Power
Bonus** (plastic 1, aluminum 2, titanium 3) — do NOT delete and re-drag it, as
that re-charges the character for the implant. The same applies to any implant
whose behaviour a later release moved into a new field.

## 0.39.0 — 2026-07-16

### Fixes
- **The Attribute Edges did nothing.** Bonus Attribute Point and Exceptional
  Attribute (Shadowrun Companion p.24) could be added to a character and had no
  mechanical effect — you had to name the Attribute in the item's title and add
  the points by hand, which then left the chargen warning **off by the number of
  points you'd bought with Edge**. Qualities gained **Attribute**, **Attribute
  Bonus** and **Racial Maximum Bonus** fields, and both Edges now apply
  themselves. Bonus Attribute Points are part of the character's *natural*
  rating, so they're bounded by the racial maximum the way the book bounds them,
  and the chargen Attribute budget correctly ignores them. Essence, Reaction and
  Magic aren't offered — the book excludes them.
- **The Companion's two limits on the Attribute Edges are now reported** beside
  the chargen budget: more than 5 bonus Attribute Points, and Exceptional
  Attribute taken twice on one Attribute (both p.24). Reported, never blocked —
  the panel is informational throughout. Note the book's "unless authorized by
  the gamemaster" covers only *exceeding racial maximums*, not these two limits;
  for that authorized case, an Active Effect on `system.<attr>.mod` still applies
  above the maximum by design.
- **Both shipped Attribute Edges described the rule wrongly.** Exceptional
  Attribute's note read "Raise one Attribute one point above its natural racial
  maximum," which is the opposite of the book: it raises the **maximum** and
  explicitly does *not* raise the rating. Take Bonus Attribute Points to actually
  reach the new maximum (the point that passes the *original* racial maximum has
  an Edge value of 2). Both notes rewritten with their p.24 citation.

### Upgrading
Existing characters are unaffected: the new **Attribute** field starts blank, and
an Edge with no Attribute picked does nothing — so a character who worked around
this by hand keeps exactly the ratings and the off-by-N warning they have today.

If you *did* work around it (typing the Attribute into the item's title and
adding the points to the Attribute by hand), fix it in this order, or the points
will be counted twice: **first subtract the hand-added points from the Attribute**,
returning it to what you actually bought, **then** set the Edge's Attribute and
Attribute Bonus. The chargen Attribute total should drop by the number of points
you'd bought with Edge — that's the off-by-N going away.

## 0.38.0 — 2026-07-16

### Fixes
- **Enhanced Articulation never gave its die.** The +1 Reaction worked; the rule
  that defines the implant — "+1 die on any Success Test involving an Active
  Skill" (Shadowtech p.34) — was in the item's notes and in no code. It now
  applies to sheet skill rolls **and weapon attacks** (a Firearms attack is a
  Success Test involving an Active Skill), itemized in the roll label. Bioware
  gained an **Active Skill Dice** field so homebrew implants can do the same.
  Applied **RAW**: SR2's Active Skills include Sorcery/Conjuring and the social
  skills, and unlike ActiveSofts (core p.243) the book carves out no exception.
  The +1 Reaction was already correctly excluded from rigging and decking.
- **Every DataSoft was mis-typed as an ActiveSoft.** Its `grantedSkillCategory`
  was null, which coerced to "active" — so a slotted DataSoft **demanded
  skillwires it doesn't need, ate skillwire capacity from real ActiveSofts**, and
  was flagged over-budget on a character with none. DataSofts are now their own
  category, gated on a datasoft link / headware memory like Know- and LinguaSofts.
  Their price being right was a coincidence: `active` and `data` share the same
  100¥/Mp rate.
- **DataSoft pricing is sourced.** Core says only "Varies with value of data" and
  prints no rate; **Fields of Fire** is the only book that pins one (Mp × 100¥),
  so that's now the default — but an authored price **wins** for DataSofts, since
  the data's worth isn't a function of its megapulses. Skill-bearing softs still
  always derive.
- **Bone lacing never touched your fists.** All three laces correctly gave +Body
  and armor, and silently did nothing to unarmed damage — the rule was in the item
  notes and in no code. The innate Unarmed Strike now derives its Power from the
  installed lace (Shadowtech p.42): plastic **(Str+1)M**, aluminum **(Str+2)M**,
  titanium **(Str+3)M**. The highest lace wins rather than summing, an uninstalled
  lace does nothing, and an already-modified base (an adept's Killing Hands) is
  added to rather than overwritten. Cyberware gained an **Unarmed Power Bonus**
  field so homebrew implants can do the same.
  _Note on the book's notation:_ Shadowtech prints these as `(Str+1)M2`. The
  trailing digit is **1st-edition staging** — SR2 made staging universally 2
  successes and dropped it (the core lists unarmed as plain `(STR)M Stun`), so the
  SR2 codes carry no `2`. The shipped item notes said `M2`; they now say `M`.
  _Not automated:_ the book's option to deal Physical instead at half Power (round
  up) is a per-attack choice — `unarmedPhysicalPower()` exists for it, but the
  attack flow doesn't offer the toggle yet. Halve it by hand.

## 0.37.0 — 2026-07-16

### Additions
- **Biosystem overstress is automated (Shadowtech p.7).** While a character's Body
  Index sits above its cap, every **Body Success Test** takes +1 TN per point (or
  fraction) over — itemized in the roll breakdown as "biosystem overstress". It
  reaches every Body-test path, not just the attribute roll: damage resistance,
  knockdown, physical spell resistance, physical healing, and Recover Stun when
  Body is the higher attribute (ties resolve to Willpower). Non-Body tests are
  untouched.

- **Bioware interferes with magical healing (Shadowtech p.6).** Casting a healing
  spell on someone with bioware raises the TN by half the *subject's* Body Index,
  rounded down. Spells carry a new **Heals Damage** checkbox — the health category
  isn't the right set (Increase Reflexes heals nothing), so only **Heal** ships
  ticked; tick others (Stabilize, or homebrew) to taste. The subject is the
  targeted token, falling back to self, and the cast dialog names them before you
  commit pool dice. Drain is untouched — that's the caster's strain, not the
  subject's biology.
- **Tactical computer initiative (Shadowtech p.53).** Cyberware has an
  **is Tactical Computer** checkbox; when installed, its rating adds to
  Initiative but can never push the total past what you could have rolled unaided
  (Reaction + 6 per die). No help while rigging or decking, per the book. Set the
  *effective* level on the item — extra senses (+1 each) and an orientation
  system (+2) raise it, and the book leaves that tally to the GM.
- **NPCs have a Body Index.** A new **BI** box on the NPC stat block feeds the
  same overstress and magical-healing rules characters get. It's typed rather
  than summed from items, matching how NPC Essence already works.

- **Betaware.** Custom cyberware now offers Beta grade alongside Alpha: ×0.6
  Essence for ×7 the price (Street Samurai Catalog p.98). SR2 has no deltaware —
  that's a 3rd-edition grade — so the list stops at Beta.

### Fixes
- **Alphaware cost was wrong: ×2 → ×3.** The Street Samurai Catalog's Custom
  Cyberware table (p.98) prices Alpha at ×3, not ×2. The old value — with the
  since-removed comment citing "SSC p.29 / SR2E p.246" — was SR3's alphaware line
  imported into an SR2 system; neither cited page says anything of the kind (SSC
  p.29 is a pistol, and the SR2 core has no grade rules at all). Alphaware now
  costs what the book says. **If a character already owns alphaware, it's priced
  correctly from now on but nothing is retroactively re-billed.**
- **Grade Essence now rounds up and floors at .05.** The book says "Round all
  numbers up. Essence Cost may never be reduced below .05 in this manner"; the
  code rounded to nearest and had no floor (SSC p.98).
- **Chargen counted rated gear as free.** The Resources budget summed each item's
  flat cost — but a rated item keeps its prices in its per-rating table and its
  flat cost is usually 0, so every rated implant counted as **0¥**. Grades were
  ignored on top of that, and **bioware wasn't counted at all**. A sample loadout
  that should cost 665,800¥ was being charged 55,800¥. Resources now price through
  the same table the shop does. **Check any character built during 0.36.x — they
  may have been allowed more chrome than their Resources priority actually buys.**
- **The purchase system can no longer refund money that was never spent.** Refunds
  were computed from the current price tables rather than what the character
  actually paid, so if a price ever moved under a saved item — a GM edits a cost,
  or a rules fix lands like the alphaware one above — downgrading it paid out the
  difference as profit. Refunds are now capped at the recorded `paid` amount.
- **Centering now works on attribute tests.** `rollAttributeTest` silently dropped
  `centeringReduction`, so an initiate could never buy down the TN on an attribute
  roll (Grimoire p.44).

## 0.36.0 — 2026-07-15

### Additions
- **Matrixware — the cranial cyberdeck ("C2", Shadowtech p.54–59).** Cyberware can
  now BE a cyberdeck: flag an implant as a **Cranial Deck** and it carries the same
  deck block as a gear cyberdeck, so activating it (⚡ on the Gear tab) drives the
  Matrix tab, persona derivation and cybercombat **unchanged** — exactly as the book
  intends ("C2 decks operate exactly like regular cyberdecks"). Only one deck (gear
  or cranial) can be active at a time. Its **Essence is derived** from the installed
  components — MPCP (Rating/10 + 0.1) + Persona 0.30 + Hardening 0.3 + Transfer 0.1
  + Response 0.2 — and an **MPCP above 1.5 × Intelligence automatically inflicts +4
  TN on every action**, shown in the roll breakdown as "MPCP overload".
- **Damage Compensator and Pain Editor are automated.** An installed **Damage
  Compensator** now suppresses a damage track's Injury Modifier while that track
  sits at or below its Rating — and once a track exceeds the Rating its penalty
  returns **in full** (Physical and Stun judged separately, Shadowtech p.24). An
  **active Pain Editor** ignores Stun/mental wound penalties outright while
  physical penalties still apply (p.26). Driven by explicit `damageCompensator` /
  `ignoresStunPenalty` item flags (no name matching).
- **Buy items at any Rating and Grade, charged correctly.** Dropping a rated or
  graded item (cyberware, bioware, anything with a rating table) now opens a
  **purchase dialog** to pick Rating and Grade before it's created and charged;
  price accounts for the grade (**alphaware ×2¥, cultured ×4¥**) and the rating
  row, street-indexed in play / list in chargen. Changing a purchased item's
  **Rating or Grade afterward charges (or refunds) the difference**, and an
  upgrade the character can't afford is **refused**. Alt-drop still adds an item
  for free. (`itemBaseCost` pricing helper + a `preUpdateItem` charge/veto hook.)
- **Bioware + Body Index (Shadowtech FASA7110).** New `bioware` item type and a
  derived **Body Index** on the character sheet (Σ effective Body Cost of installed
  bioware; cap = natural, unaugmented Body). Cultured grade = 0.75× Body Cost.
  Bioware costs **Essence only for awakened characters** (magicians/adepts), equal to
  its Body Cost — mundanes pay Body Index only. The cap is a **warning, not a block**
  (over-cap is the GM's call): the sheet shows the overstress penalty (+1 TN to Body
  tests per point over) as an indicator. Rides the existing Essence→Magic pipeline and
  the `autoEssence` setting. Ships the mechanics only; the Shadowtech catalog (bioware,
  expanded cyberware, gene-tech, drugs) is a separate `sr2e-shadowtech` content module.
  Planned + cross-model reviewed — see docs/archive/plans/PLAN.md / docs/archive/plans/PLAN-REVIEW-LOG.md.
  _Deferred to backlog: automating the overstress + magical-healing TN penalties and
  drug effects; Body Index on NPC/critter actors._
- **Bioware modifiers, triggers, and armor.** Bioware `attributeMods` are **per-Level**
  (scaled by the item's Rating — Cerebral Booster R2 = +2 Int, etc.); **triggered**
  implants (Adrenal Pump, Pain Editor) apply their bonuses only while activated via a
  ⚡ toggle on the character sheet (Body Index/Essence still count when dormant); and
  bioware can grant **subdermal armor** (Orthoskin) that adds to worn armor, with
  per-rating values. The augmentation row shows each implant's effective effect,
  rating, active state, and armor. **Cyberware** likewise grants Ballistic/Impact
  armor cumulative with worn armor (Bone Lacing aluminum/titanium; Dermal Plating).

## 0.35.0 — 2026-07-13

### Additions
- **Sixth World calendar for the Calendaria module** (`calendars/sr2e-sixth-world.json`).
  A player-safe, spoiler-free calendar of Shadowrun 2nd Edition holidays: the
  Awakening (24 Dec), Goblinization Day (30 Apr) and Crash Day (8 Feb) — sourced
  from the SR2 core rulebook — plus the real-world holidays and solstices/equinoxes
  that persist in 2055. Standard Gregorian months/leap-years, so weekdays land
  authentically for any 2050s year. Import via Calendaria → set the world date to
  your campaign's start. See `calendars/README.md`.

## 0.34.2 — 2026-07-12

### Fixes
- **Movement limit now applies when the GM moves a player's token.** The cap was
  skipped for any GM-performed move (the GM was fully exempt), so a GM dragging a
  PC token past its maximum wasn't blocked. Now the GM may reposition NPC/GM-only
  tokens freely, but **player-owned tokens stay capped even when the GM drags
  them**.

### Additions
- **New "Hide combat movement history" setting.** Suppresses Foundry's built-in
  movement-history ruler (the path lines, dots, highlighted cells and distance
  labels shown when hovering a token in combat). The live drag ruler is
  unaffected. Off by default, separate from the movement limit.

## 0.34.1 — 2026-07-12

### Fixes
- **Movement-limit ruler no longer recolours the combat movement history.** The
  colour bands were applied to Foundry's "passed" movement-history waypoints too
  (shown on hover during combat), so the green/amber/red lines looked permanently
  stuck after a token finished moving. The bands now colour only the live drag
  (pending/planned); the movement history reverts to Foundry's default styling.

## 0.34.0 — 2026-07-12

### Additions
- **Optional in-combat movement limit (SR2E p.83).** New world setting "Limit
  movement in combat": while a combat is running, a token's drag is measured
  against its actor's movement rate (walk = Quickness, run = Quickness × the
  metatype Running Modifier — human/elf/ork ×3, dwarf/troll ×2). The drag ruler
  turns **green** within walking distance, **amber** once into running (with a
  +4-target-modifier reminder), and **red** past the running maximum; a drop
  beyond the max is refused. Measured from where the token began its Combat
  Phase. GMs move freely. Off by default.

## 0.33.2 — 2026-07-12

### Fixes
- **Hotbar weapon macros show the attack dialog.** A weapon dragged to the hotbar
  fired with defaults and skipped the attack-options dialog (range, firing mode,
  pool dice, concentration/spec) that clicking the weapon on the sheet gives you.
  The sheet button and the hotbar macro now share one `rollWeaponInteractive`
  path, so both open the same dialog. *(Weapon macros already on your hotbar carry
  the old command — re-drag them to pick up the dialog.)*

## 0.33.1 — 2026-07-12

### Fixes
- **Item rows can be dragged to the hotbar again.** The hotbar drag shipped in
  0.33.0 never worked: Foundry V13's `ActorSheetV2` makes only `.draggable`-class
  elements draggable, but our rows are keyed by `[data-item-id]`, and the
  `dragDrop` option the sheet relied on is an ApplicationV1-only no-op in V2. Rows
  are now wired as draggable in `_onRender`, so weapons, spells, adept powers, and
  cyber-weapons drag from their tabs onto the hotbar as intended.

## 0.33.0 — 2026-07-12

### Fixes
- **Initiative: no more negative totals or dead characters jumping to the top.**
  Spending an action now floors Initiative at 0 (SR2 p.78 — you're simply out at
  ≤0). A new Combat Turn re-rolls only the living; defeated combatants stay out
  with no initiative instead of getting a fresh high roll that sorted them first.
  `startCombat` no longer opens on a corpse, and when nobody can act the turn
  pointer clears instead of pointing at a dead token.
- **Aerodynamic grenades/shuriken now scatter and range correctly.** A new
  `aerodynamic` weapon flag routes them through the 2D6/−4-per-success scatter
  profile and the Str×20/×30 long/extreme range brackets (SR2 p.96); Shuriken are
  flagged aerodynamic.
- **Vehicle (and NPC/spirit/IC/host) portraits are clickable again.** The
  portrait picker (`editImage`) is now wired on every actor sheet, not just the
  character header, so changing a vehicle's picture updates its portrait.
- **Adept powers can be dragged to the hotbar.** Dropping a power on the hotbar
  now posts its card (shared with the sheet's use-power action) instead of doing
  nothing.

### Additions
- **Cyberdecks drive the Matrix tab.** A cyberdeck bought as gear now carries its
  MPCP and hardware specs; activating one (⚡ on the Gear tab — only one active at
  a time) snapshots them onto the Matrix tab. Persona attributes still come from
  loaded persona programs. Decks without an active selection keep the old manual
  fields as a fallback (no migration needed).
- **Cyber-implant weapons (spurs, hand razors) work like weapons.** Weapon
  cyberware now appears in the Combat tab, rolls through the melee attack path,
  and is hotbar-droppable — while staying out of ammo/reload/accessory/sale UI.

### Content
- **29 vehicles corrected against the Rigger 2 Vehicle List (SR2, book p.148+).**
  Render-verified every compendium vehicle against Rigger 2's consolidated stat
  list: filled the missing Acceleration column (all were 0), remapped the
  operator rating (Rigger 2 Autonav → Autonav, Pilot → Pilot; most were on the
  wrong field), and corrected Speed/Body/Signature/Cost throughout. Fixed the GMC
  Banshee's swapped Body/Armor. Slashed values (handling 5/11, speed 135/340) are
  stored as on-road / max with the full pair kept in each vehicle's notes.

### CI
- Bumped GitHub Actions off the deprecated Node 20 runner (`checkout` and
  `setup-node` → v5, `node-version` → 22 LTS).

## 0.32.8 — 2026-07-10

### Fixes
- **Untrained defaulting now always uses the most-advantageous related skill.**
  When several owned skills can reach a target through the Skill Web at the same
  cost (circles), the defaulting engine now picks the highest-rated one (more
  dice at the same TN); a strictly-cheaper path still wins outright (RAW
  cheapest-circles is never overridden by rating, SR2E p.68–69). A repeated node
  (e.g. a skill + its specialization) keeps its highest rating instead of being
  clobbered by a lower one.
- **Vehicle-weapon fire routes through the Skill Web like every other test.**
  One of the two vehicle-weapon handlers still hard-coded Intelligence + a flat
  +4 for an untrained gunner, bypassing the web. Both handlers now share one
  `_gunneryAttackDice()` path, so they can't diverge and both default Gunnery
  through the web (Intelligence only as the no-web fallback).

## 0.32.7 — 2026-07-09

### Fixes
- **B/R skills default to their parent skill, not the attribute.** A Build/Repair
  check (e.g. Throwing Weapons (B/R)) with the parent skill owned was defaulting
  all the way out to the linked attribute (Quickness). The skill-name→web-node
  mapping was stripping the "(B/R)" suffix, collapsing the B/R skill onto its
  parent node; since you *own* the parent, the defaulting engine skipped it (you
  can't default a skill from itself) and fell through to the attribute. Now a
  B/R label maps to its own node, so it correctly defaults to the parent skill at
  +2 TN (SR2E p.68–69).

## 0.32.6 — 2026-07-09

### Fixes
- **Fixed 6 broken compendium icons.** Six documents pointed at core-Foundry icon
  paths that were renamed in newer Foundry (so they rendered as broken images):
  Low/Middle lifestyles (house), the shamanic traditions (oak leaf), Physical
  Adept (unarmed punch), and three on the Glitch Decker runner (sword,
  pickpocket, movement trail). All repointed to current core icons; a full
  cross-check of every compendium `img`/token path against the installed core
  icon set now comes back clean.

## 0.32.5 — 2026-07-09

### Changes
- **TN/dice breakdown localized.** The success-test chat note ("8 (base 4 +2
  wound, +2 sustaining)" and the dice breakdown) now reads from `SR2E.Roll.*`
  i18n keys instead of hardcoded English, along with the dice-pool labels.
- **Foundry V14 deprecation audit (static): clean.** Verified every deprecated
  global was already namespaced (foundry.utils, DialogV2, FilePicker,
  loadTemplates, TextEditor, AudioHelper, renderChatMessageHTML). No changes
  needed; only runtime items (TokenHUD DOM, the Token isVisible override) remain
  to confirm on a real V14 build.

## 0.32.4 — 2026-07-09

### Fixes (code review)
- **Summoner-sees-own-spirit actually works.** `ownsConjurerOf` called
  `foundry.utils.fromUuidSync` (undefined — it's a Foundry global); the error was
  swallowed so the check always failed. Now uses the global.
- **Enemy-summoned spirits stay hidden.** A summoned spirit was always given
  friendly disposition, which the "friendly is visible to all" rule then exposed
  to players. It now mirrors the summoner: friendly only when a player conjures
  it; an enemy mage's spirit keeps its hostile stance.
- **NPC weapon foci grant dice again.** The melee-attack path read only the
  character-derived `_boundFocusActive`; NPCs (which don't run that derivation)
  lost the focus bonus. It now falls back to the focus bonded to that weapon.
- **Spirit shimmer no longer erases the GM's "hidden" dim.** The per-frame alpha
  no longer overwrites a hidden token's dimmed cue.

## 0.32.3 — 2026-07-09

### Features
- **Allied spirits stay visible.** Two exceptions to astral hiding: a **friendly**
  astral token is visible to everyone, and a spirit's **summoner** always sees
  their own bound spirit (via the conjurer link) whether or not they're astrally
  perceiving — both rendered translucent while unmanifested. Summoned spirits are
  now created friendly, so the whole team can see the party's spirits; only
  neutral/hostile unknowns stay hidden from mundane eyes.



### Features
- **Spirit tokens shimmer.** Every spirit token now has a gentle pulsing
  spectral glow (teal ↔ violet) so spirits look otherworldly by default; astral
  spirits read fainter. Native (no Token Magic FX needed) and per-client, via
  the new "Spirit token shimmer" setting (on by default).



### Features
- **Astral tokens look astral.** An astral-only token now renders with an
  ethereal astral-purple, translucent tint for anyone who can see it — so astral
  viewers know it's on the astral plane and the GM can spot flagged tokens at a
  glance.
- **Spirits start astral-only.** New spirit tokens are auto-flagged astral-only
  on placement (a summoned spirit is on the astral plane until it manifests,
  SR2E p.145). Controlled by the new "Spirits start astral-only" world setting
  (on by default); the GM clears the token's astral button when the spirit
  manifests.



### Features
- **Astral-only token visibility (SR2E p.145).** The GM can flag a token as
  *astral-only* via a new button on the Token HUD (the low-vision eye). Such a
  token — an unmanifested spirit, a projecting mage's astral form, a quickened
  spell — is hidden from a player unless they're the GM, own the token, or their
  character is astrally **perceiving or projecting**. Visibility re-evaluates
  automatically when a mage switches astral state, so an astral nasty pops into
  view the instant a character starts perceiving, and vanishes when they stop.



### Features
- **Team Karma in the header.** The shared Team Karma Pool now shows in the top
  stats row alongside Good Karma and Karma Pool (contribute/draw is still on the
  Bio tab).

### Fixes
- **Tighter sheet header.** The two-/three-line banter used to balloon the name
  row and leave a big empty gap; it now floats in the top-right corner (out of
  flow) with the portrait and info top-aligned, so the header packs tight.
- **Sample runners refreshed.** Tiger (Physical Adept)'s adept powers use the new
  fields: Improved Ability now names its skill (Unarmed Combat, +4 dice) and
  Increased Reflexes carries its +1 Initiative die. (No runner used the retired
  weapon-as-focus fields, so nothing else needed migrating.)



### Features
- **Weapon foci reworked — bond a focus to a weapon.** A Weapon Focus is now a
  focus item you bond to an existing melee weapon: dropping one prompts you to
  pick the weapon and its Force, prices it as `(Reach + 1) × 100,000¥ + Force ×
  90,000¥`, and auto-bonds + activates it. The **Magic tab** shows which weapon
  each focus is bonded to (with a link button to re-bond/unbond); the **Combat
  tab** shows the `✦ focus` badge on the bonded weapon. Only that weapon gains
  the focus's Force in dice — on both the physical and astral planes (astral
  attacks already manifest a bonded weapon focus). The old "the weapon *is* the
  focus" fields from 0.30.8 are retired.



### Features
- **Augmented scores stand out at a glance.** An attribute (or Reaction) changed
  by cyberware, magic, or an adept power now shows a coloured total with a ▲/▼
  icon and a tooltip naming the source and the base value — so player and GM can
  immediately see the score isn't natural. (Skills already flag their sources
  with the ✦ adept and ⚡ chip badges.)

## 0.30.9 — 2026-07-09

### Fixes
- **Adept power points now equal the sum of the cost column.** "Used" summed a
  hidden special-cased cost while the per-power Cost column showed pointCost ×
  level, so a non-linear power (Increased Reflexes/Reaction) made the total
  disagree (e.g. 5/6). Used now sums the same `pointCost × level` the column
  shows — total always equals the sum of its parts.
- **Improved Ability now boosts its skill.** A physical-adept power with an
  "Improved Skill" adds its levels in dice to that Active Skill (SR2E p.125):
  the Skills tab shows a `✦+N` badge, skill tests and weapon attacks roll the
  bonus, and — importantly — the bought rating is unchanged, so it does *not*
  inflate the chargen skill-point budget (the levels are paid with power points).
  The adept-power item sheet gained the missing **Improved Skill** and
  **Initiative Dice** fields.

## 0.30.8 — 2026-07-08

### Fixes
- **Weapon focus pricing.** A melee weapon flagged as a Weapon Focus (Force > 0)
  now prices automatically as `[(Reach + 1) × 100,000¥] + Force × 90,000¥`
  (SR2E p.126) instead of using a hand-entered cost, and the item sheet shows the
  computed Focus Price. A weapon focus already appears in the Combat tab with its
  ✦Force badge and adds its Force in dice to melee attacks when bonded — so the
  weapon *is* the focus (set its Reach, damage, and Focus Force on one item).

## 0.30.7 — 2026-07-08

### Features
- **Team Karma Pool GM macro** — a new "Team Karma Pool" macro lets the GM
  deposit (or withdraw/set) an arbitrary amount in the shared pool, complementing
  the per-character contribute/draw buttons on the Bio tab (SR2E p.246).

### Fixes
- **Header banter alignment (for real this time).** The name row's
  `align-items: center` was coming from the `.flexrow` utility, which
  out-specified the earlier fix; the selector now wins and the name box + banter
  top-align.

### Compatibility
- **Foundry V14** — `compatibility.verified` bumped to 14 (14.364 tested), and
  the deprecated global `TextEditor.enrichHTML` migrated to the namespaced
  `foundry.applications.ux.TextEditor` form (works on both V13 and V14).

## 0.30.6 — 2026-07-08

### Fixes
- **Fix two Quench test-fixtures** (product code was correct): the special-skills
  test matched the nav tab instead of the content `<section>`, and the adept
  power-points test named its powers "Increased Reaction" (which is correctly
  special-cased as a non-linear power) while asserting the plain linear sum.

### Docs
- **README refreshed** — full Skill Web defaulting, magic depth (adept/
  initiation/area-effect), Matrix & decking, weapon accessories, Shadowtalk
  banter, the newer settings, and a V14-compatibility roadmap note.

## 0.30.5 — 2026-07-08

### Fixes
- **Header banter really top-aligns with the name now.** The name row was
  `align-items: center`, so the taller two-line banter block re-centered the
  name box downward. The row now top-aligns its items.

## 0.30.4 — 2026-07-08

### Fixes
- **Header banter box top-aligns with the name field.** It was vertically
  centered on the name row, so the taller banter block poked above the name box;
  it now aligns its top with the character-name field.

## 0.30.3 — 2026-07-08

### Fixes
- **Add the missing Athletics and Interrogation skills.** Both are core SR2
  active skills (p.83–84) and sit on the Skill Web, but neither was in the
  skills compendium or the active-skill list — so they couldn't be dragged onto
  a sheet or picked in the "Roll a Skill…" dialog. Added both (Athletics →
  Quickness, Interrogation → Charisma), wired to the web. Verified against the
  core book that no other core active skills are missing.

## 0.30.2 — 2026-07-08

### Fixes
- **Spirit sheet no longer shows a giant portrait.** The spirit header was
  missing the compact `.profile-img` sizing the IC/host/vehicle sheets have, so
  the image rendered at full height. Spirits (and vehicles) now use the same
  48px portrait as the other minor-actor sheets.

## 0.30.1 — 2026-07-08

### Features
- **More Shadowtalk banter + livelier sheet header.** The banter pool nearly
  doubled (72 → 134 lines) with new Shadowland voices (Dodger, Wordsmith) across
  every category. The character-sheet header line now rotates on a short window
  (~8 min) instead of sitting on one line all day, so it feels alive between
  visits while still staying put during the rapid re-renders while you edit a
  sheet.

## 0.30.0 — 2026-07-08

### Features
- **Shadowtalk banter — more lines + name-drops:** the pool grew from 27 to 72
  (3–9 per category), and lines can now call the runner out by name (a
  `{name}` token filled from the rolling character / sheet owner), e.g.
  *">>>>>[Watch your back, Razor. The sprawl doesn't blink.]<<<<<"*.
- **Shadowtalk banter** (prototype): occasional Shadowland margin-chatter à la
  the sourcebooks. Chat cards get a reactive footer line — critical glitches
  always draw commentary; big successes, whiffs and ordinary rolls chime in per
  the new **Shadowtalk banter** world setting (Off / Rare / Chatty, default
  Rare). Character sheets show a daily-rotating line in the header that reacts
  to the character (metatype, chrome count, low essence, mage/adept/decker/
  rigger, broke/rich). Lines are seeded per message/actor so re-renders never
  reshuffle what players already read.

### Features
- **Skill Web defaulting is now live for skill tests** (SR2E p.68–69). Rolling
  an untrained skill no longer adds a flat +4 — it traces the cheapest legal
  path on the Skill Web and charges +2 per circle, defaulting to a *related
  skill you have* when that's cheaper than the attribute (e.g. roll Cybertech
  with Biology → +2, not the attribute route). A flat +4 fallback still covers
  any skill not on the web (e.g. Launch Weapons).
- **Full-fidelity Skill Web (route graph).** The web is now modeled as the
  *printed route map* — anchors, zero-cost junctions, black-dot circles (+2 TN
  each), and one-way arrows — instead of per-skill edges, and solved with a
  shortest-circles pathfinder (`findBestPath`). This fixes cases the edge model
  got wrong: skill→skill routes that must stay inside a cluster (Biology →
  Computer is 5 circles, not a cheap ride through the attribute), disconnected
  clusters (Quickness can't reach Computer at all), and arrows that truly block
  the way back (Armed Combat can't default *to* Quickness). All circle counts
  are GM-verified against the book scans and locked by a 19-case acceptance
  suite (`test/skill-web.test.mjs`).
- **Combat & vehicle defaulting now route through the Skill Web too.** Untrained
  weapon attacks, melee defense, vehicle control/handling tests, vehicle gunnery,
  and First Aid (Biotech) all default via the web instead of a flat +4 — so an
  untrained shooter defaults through the Quickness cluster, an untrained medic
  can default Biotech via a related skill, etc. Each site keeps the flat-+4
  fallback for skills not yet on the web.
- **"Roll a Skill…" button** on the Skills tab: pick any skill and roll it
  whether or not the character has it — trained skills roll their rating,
  untrained ones default through the Skill Web automatically. No more adding a
  throwaway skill just to roll a one-off Negotiation check.
- **GM "Request a Skill Roll" macro:** a GM macro (auto-added to the world)
  picks a skill, a TN, and **which characters** are being asked, then posts a
  card with a roll button per selected character. The owning player (or the GM)
  clicks their button and that character rolls the skill (trained or
  web-defaulted) — no need to open anyone's sheet. Resolves the "Razor and Sable,
  roll Stealth" moment in one click each.

## 0.29.16 — 2026-07-03

### Features
- **More VR2.0 Matrix groundwork** (still behind the Matrix-ruleset setting, no
  effect in Core mode): host actors gained the five ACIFS subsystem ratings
  (Access/Control/Index/Files/Slave) plus a Security Value; a config map of the
  VR2.0 System Operations to their subsystem tests (pp.114–116); and the
  cybercombat rules primitives — Condition Monitor fill (L1/M2/S3/D6), attack/
  resist damage staging (verified against the book's worked example), the flat
  10-box icon monitor, and the Simsense Overload target numbers. All unit-tested
  and page-verified against the VR2.0 book. The roll-time rewiring that consumes
  these comes next (see `docs/AUDIT-VR2.md`).

## 0.29.15 — 2026-07-03

### Fixes
- **Migrate a legacy `magic.type` of "adept" to "physical_adept".** Actors
  imported from older builds could carry the invalid value, which showed up as a
  Document Issue ("adept is not a valid choice") and quietly disabled the
  adept-power-point tally for that actor. World load now normalizes it.

## 0.29.14 — 2026-07-03

### Features
- **VR2.0 program pricing** now applies when the Matrix ruleset is set to Virtual
  Realities 2.0: programs use the tiered Program Prices Table (p.107) instead of
  the flat core-book Size × 100. Rating 4–6 ×200, 7–9 ×500, 10+ ×1,000. Core
  ruleset is unchanged.

## 0.29.13 — 2026-07-03

### Features
- **Groundwork for an optional Virtual Realities 2.0 Matrix ruleset.** A new
  **Matrix ruleset** world setting (Core Rulebook / Virtual Realities 2.0,
  default Core) will let a table swap the core-book Matrix for VR2.0's Matrix 2.0.
  This release lands the switch plus the page-verified VR2.0 rules primitives
  (Cybercombat TN table, IC Damage table, staged dump-shock with cool-deck/ICCM/
  tortoise mitigation, Detection Factor, tiered program prices) with unit tests.
  Nothing branches on the setting yet — the core Matrix is unchanged; see
  `docs/AUDIT-VR2.md` for the build roadmap.

## 0.29.12 — 2026-07-03

### Fixes
- **Unarmed Strike can no longer be sold or deleted.** It's innate to every
  character (SR2E p.100–101), so its sell/delete controls are hidden (replaced
  by a small badge) and both handlers refuse it as a safety net.
- **Unaffordable purchases are now refused instead of added unpaid.** Dropping
  an item a character can't afford used to leave it on the sheet with a warning
  — and it could then be sold for money it never cost. The drop is now rejected
  ("not added"); use Alt-drop to add it for free on purpose.

## 0.29.11 — 2026-07-03

### Fixes
- **Adept power-point costs corrected to the book (SR2E p.126):** Increased
  Reflexes is now **1 / 4 / 6** total for 1 / 2 / 3 Initiative dice (was flat 2),
  Killing Hands (Deadly) costs **4** (was 3), and Pain Resistance costs **0.5**
  per point (was 0.25).
- **Power-point tally now handles the non-linear powers exactly:** Increased
  Reflexes uses the cumulative 1/4/6 table and Increased Reaction uses the tiered
  0.5 / 1 / 2 per-point cost (banded against the racial Reaction maximum), instead
  of a flat pointCost × level. Everything else stays linear.

## 0.29.10 — 2026-07-03

### Features
- **Alt-drop to add an item for free.** Hold **Alt** while dragging an item onto
  a character sheet and the auto-charge is skipped (found loot / GM gift). No
  "paid" flag is set, so selling it later still credits full value. Dropping
  normally charges as before.

## 0.29.9 — 2026-07-03

### Fixes
- **Chargen budget panel now only shows while "Creation in progress" is ticked.**
  Ported and karma-advanced characters have legitimately grown past their
  starting priority allotment, so the panel's red "over-budget" flags were false
  alarms. Untick "Creation in progress" (as you would for any character entering
  play) and the panel — and its red — disappears.

## 0.29.8 — 2026-07-03

### Features
- **Player-facing "Character Creation — Quick Start" journal** in a new
  **SR2E Player Guides** compendium: a three-page walkthrough (step-by-step,
  the priority table, and a "where it lives on the sheet + how to roll" cheat
  sheet) so new players can build a character without page-flipping.

### Fixes
- **Adept power points now show what you've spent** (SR2E p.124). The magic tab
  read "Points: 0 / Magic" no matter how many powers you took — the used total
  was never computed. It now sums pointCost × level and turns red if you exceed
  your Magic rating. (Found in a physical-adept chargen dry-run,
  `docs/CHARGEN-DRYRUN.md`.)
- Corrected metahuman **Reaction racial maxima** to match the book table (p.43);
  they were each +1 high. This data isn't enforced anywhere (cosmetic), and the
  six enforced attribute maxima were already correct.

## 0.29.7 — 2026-07-03

### Fixes
- **Initiative panel now switches to astral values while projecting** (SR2E
  p.147). The roll already used Astral Reaction + 15 with one die, but the
  displayed Initiative box still showed meat Reaction, so it looked like nothing
  changed on projecting. The panel now matches the roll (e.g. Int 4 → base 23,
  1D6).

## 0.29.6 — 2026-07-03

### Fixes
- **Astral Reaction corrected to 2 × Intelligence** (SR2E p.147). It was being
  calculated as ⌊(Intelligence + Willpower) / 2⌋, which understated a projecting
  magician's astral initiative (e.g. Int 4 gave 4 instead of 8 → astral init 19
  instead of 23). Found during a four-archetype chargen dry-run
  (`docs/CHARGEN-DRYRUN.md`); every other derived stat checked out.

## 0.29.5 — 2026-07-03

### Fixes
- Chargen Resources figures now show thousands separators (e.g. `69,520 / 90,000`).

## 0.29.4 — 2026-07-03

### Features
- **Character-creation budget panel** (bio tab): live "spent / allotted" readouts
  for Attribute Points, Skill Points, Resources (¥) and — for spellcasters —
  Force Points, driven by the chosen priorities (SR2E p.44–45). Over-budget rows
  turn red with a warning icon. Purely informational; nothing is enforced.
  Attribute points count the six Physical/Mental base ratings (Reaction/Essence/
  Magic excluded); skill points count Active + Build/Repair skills (Knowledge/
  Language/Special follow the p.74 rules); resources use list price (no Street
  Index); Force Points sum spell Force + focus bonding.

## 0.29.3 — 2026-07-03

### Fixes
- **Special skills no longer disappear** (issue #5): the skills tab was missing a
  render section for the `special` category (SR2E p.45, p.74), so special skills
  added correctly but were invisible. They now show in their own section with an
  Add button.

### Changes
- **Dropping a vehicle onto a character sheet now imports it into the Actors
  directory** when it comes from a compendium, so the drone/vehicle also appears
  in the Actors tab and can be placed on a map (the linked copy is what the sheet
  references).

## 0.29.2 — 2026-07-03

### Fixes
- **Weapon skills corrected to real SR2 skills (p.66):** LMGs and grenade
  launchers now use **Firearms**; MMGs, HMGs, assault cannons and rocket/missile
  launchers use **Gunnery**. The bogus "Heavy Weapons" skill (not in the book)
  was removed; LMGs are no longer treated as heavy weapons (no double recoil).
- **Concentrations now roll from the skills tab** — the (Concentration)/[Special-
  ization] tags are their own click targets, so clicking one rolls that rating
  instead of always rolling the general skill.
- **Attacks find a concentration/specialization skill by weapon name** when
  there's no matching base skill, so a katana or bow rolls the right pool
  instead of defaulting to an attribute.

## 0.29.1 — 2026-07-03

### Features
- **Setting a character's prototype-token image now also sets the sheet
  portrait** (world setting "Token image sets the portrait", default on) — art
  only has to be picked once. Turn it off to keep token/portrait independent,
  or set the portrait in the same edit to override.


## 0.29.0 — 2026-07-02

### Fixes
- **Adept powers now update Reaction and Initiative dice.** Power effects
  scale by level (Increased Reaction +1 Reaction/level, Improved Physical
  Attributes +1/level); AdeptPowerData gained an initiativeDice mod and
  Increased Reflexes now grants +1 Initiative die per level (was inert).
- **Foci now show for physical/shamanic adepts** — the Foci section (and
  Conjuring) were wrongly nested inside the Sorcery gate, so non-sorcerers
  never saw them.
- **Weapon data corrections (Equipment Table p.254-255):** 14 concealability
  values fixed (Ares Viper 6, Remington Roomsweeper 8, HK227-S 5, FN HAR 2,
  bows/crossbows 2, etc.); Sap now uses Armed Combat (it's a club), not Unarmed;
  Colt M22A2 / Mossberg CMDT concealability sourced from the SSC.
- **Weapon Focus now works**: a bonded weapon focus adds its Force in dice to
  melee attacks. A melee weapon item can itself be a Weapon Focus
  (Force + bonded fields, ✦ badge on the combat tab), or a bonded active
  weapon-type focus item supplies the dice.

## 0.28.0 — 2026-07-02

### Fixes
- **Muscle Replacement/Augmentation no longer raises Reaction** (SR2E p.249) —
  its Quickness bonus still counts for Combat Pool and tests but is excluded
  from Reaction. The core item was also inert (empty mods); rebuilt as Rating
  1–4 items granting +Rating Strength AND Quickness. World migration flags
  existing copies.
- **Adept power descriptions now show** on the item sheet — the adept_power
  sheet block had no description editor, so the book text (already in the
  compendium) was never visible.

## 0.27.0 — 2026-07-02

### Features
- **Sell button on weapon/armor/ammo rows** (combat tab) — anything paid for
  can be sold back, not just gear/cyberware.

### Fixes
- **Street Indexes transcribed from the book tables** (p.254–257) for weapons,
  armor, ammunition and grenades — everything previously defaulted to SI 1
  (street price = list price). Catalog guns absent from the core tables keep
  SI 1 pending Street Samurai Catalog capture.

## 0.26.0 — 2026-07-02

### Features
- **Weapon accessories** (p.240–241): attach/detach/transfer between weapons;
  bipod/tripod deployment; gyro mounts (recoil + movement); imaging scopes
  (range-bracket shift); smartgun systems grant smart capability; laser sight
  gated to 50 m / no smartlink stacking; gas vents & internal smartguns lock
  once mounted. 12 new accessory items.
- **Shopping & economy**: Street Index pricing (list vs street shown);
  auto-charge on drop — list price during character creation, world setting to
  disable; sell-back refunds the price paid; **Award Nuyen** macro with a
  communal pot.
- **Combat**: Visibility dropdown (p.89) with context-aware auto-detect (smoke
  clouds + scene darkness); **knockdown test** on damage cards (p.91);
  explosive-round **misfire** on all-ones (p.93); **smoke grenades** drop cloud
  templates (optional darkness light); **concentrations/specializations** now
  roll (skills-tab tags + attack-dialog select).
- **Integrations**: Dice So Nice colorsets; Token Magic FX visuals + optional
  sounds on attacks and spells.
- Default **Unarmed Strike** on every character (#3).

### Fixes
- Adept powers were invisible on the sheet (#2); cyberware essence/cost sweep
  vs the book tables — VCR, Skillwires, headware radio + 16 more (#4).
- Wired Reflexes/Smartlink/Dermal Plating were mechanically inert.
- Worn armor stacked additively — now highest + layered (p.242); heavy armor
  reduces the Combat Pool (p.84); heavy weapons double uncompensated recoil.
- Movement modifiers (+1 walk/+4 run), target stationary −1, firing-in-melee
  +2 per opponent (p.90); Melee Weapons Table corrections (9 items).
- Grenade launchers fired as direct hits instead of blasts; initiation Karma
  now rounds down (Grimoire p.41).
- A 0.26.0 world migration repairs existing cyberware and backfills the
  Unarmed Strike.

## 0.25.0 — 2026-07-01
- Combat spells: fixed Force (set when learned), target-derived TN
  (Willpower/Body), area spells use the blast engine with Magic-rating radius.

## 0.12.0 – 0.24.0 (summary)
- Matrix play (persona, cybercombat, system operations, IC/Host actors),
  vehicle/rigger play + design engine, conjuring + spirit sheets, astral
  projection/combat, opposed melee, initiative passes, Karma Pool flows,
  healing, blast engine + scatter, metamagic (Centering/Shielding/Quickening),
  contacts & enemies, skillsofts, shotgun spread, priority chargen + Sum-to-10,
  compendium build-out and audits. Full notes per release:
  https://github.com/futurekill/sr2e-foundryvtt/releases

## 0.11.3

### Fixes
- **NPC armor now includes equipped armor items.** NPC armor was a flat field only;
  equipped `armor` items are now added on top of it (backward-compatible — NPCs
  without armor items are unchanged), so a GM can swap an NPC's armor on the fly.

## 0.11.2

### Fixes
- **NPC sheet skills are clickable to roll** — the skill name now rolls the skill
  test (matching the weapon rows), instead of only being editable.

## 0.11.1

### Fixes
- **Resist/defend cards target the right actor.** The attacker's target (T key) is
  now baked into ranged-damage, spell, astral, and Matrix attack cards, so the
  *target* resists even when the attacker has their own token selected (previously
  whoever was selected resisted). Un-targeted attacks fall back to the controlled
  token / assigned character. Melee Defend is unchanged — the defender clicks it
  with their own token, which is the correct opposed-melee flow.

## 0.11.0

### Features
- **Token condition bars**: the bar-attribute dropdown is curated to the
  Physical/Stun monitors; tokens already default their bars to them, fill toward
  incapacitation (matching the SR sheet), and drag to apply damage.
- **Spell casting** now adds a bonded+active Spell Focus's Force as bonus dice
  (p.137), with a "+N focus" note.
- **Sustained-spell penalty badge** in the sheet header (+N TN while sustaining).
- **Initiate metamagic**: a learned-technique list on the magic tab (Centering,
  Masking, Quickening, Shielding, Anchoring, Dispelling — Grimoire).
- **Single-use foci**: `FocusData.expendable`; such foci (Grimoire fetish foci)
  get a one-click **Spend** button.
- **Sum-to-10 character creation** (Companion p.20): a priority-method toggle that
  validates the grade values total 10 instead of each A–E used once.
- Header condition readout is bigger/brighter.

## 0.10.0

### Features
- **Vehicle design-from-scratch engine.** A new Design tab on the vehicle sheet
  builds vehicles by the Rigger 2 rules (p.108-123): a point-buy calculator
  (Design Points = chassis + power plant + improvements + mods; cost = DP ×
  Mark-Up × 100), the Mark-Up Factors Table (p.114), Cargo-Factor and Load budget
  tracking (p.115), and the minor design options (p.116-117). Content modules
  register the chassis/power-plant tables; Rigger 2 supplies them.
- **Edges & Flaws.** New `quality` (Edge/Flaw) item type with attribute / skill /
  physical / mental / social / magical / miscellaneous categories and a signed
  build-point value. The Shadowrun Companion module supplies the full catalog.
- **Fire vehicle weapons from the vehicle sheet.** Clicking a mounted weapon opens
  the standard attack dialog; a gunner (a controlled character/NPC token, else the
  user's assigned character) fires it with Gunnery (p.105). A vehicle can't fire
  its own weapons — with no gunner the shot is refused.
- **Vehicle mods modify stats.** Installed mods fold into the build's Design
  Points/cost and add to the vehicle's armor and signature; rated mods expose an
  editable Rating that drives their Design Points / CF / Load.

### Fixes
- Fixed a black screen on world load caused by the new `quality` data model not
  being re-exported from the data index.

## 0.9.11

### Fixes
- **Global checkbox styling.** Checkboxes across the system rendered
  inconsistently — item-sheet `.form-group` rows applied `flex: 1`, stretching
  the box off-center, and the generic input rule wrapped every checkbox in a
  bordered, padded box. Checkboxes now render as clean, consistently-placed
  native controls everywhere (Installed/Equipped/VCR toggles, chargen, the
  cybereyes modules table, etc.).

## 0.9.10

### Fixes
- **Cybereyes modules table — checkbox alignment.** The "On" column checkboxes
  drifted within their cells (auto table layout + inline-flow centering). The
  table now uses a fixed layout and the checkbox is centered with a flex wrapper
  (the whole cell is clickable too).

## 0.9.9

### New
- **Cybereyes are now a container you augment with modules** (fixes #1). The base
  cybereyes cost **0.2 Essence** and accept vision modules up to a free **0.5
  Essence** capacity — only module essence beyond that adds to the total (SR2E
  p.247). On the cybereyes item sheet, toggle which modules the eyes carry; the
  sheet shows capacity used / over and the resulting Essence. Modules can also
  carry a TN modifier (e.g. a Smartlink), which flows through to the smartgun
  bonus. The mechanism is generic, so cyberears can use it too.
- The **Cybereyes** compendium item ships pre-loaded with the book's eye modules
  (Low-Light, Thermographic, Flare Compensation, Camera, Cosmetic Modification,
  Retinal Duplication), each toggleable.

### Fixes
- The base cybereyes were charging a flat **0.4** Essence (should be 0.2) with no
  capacity rule — corrected.
- Removed **Smartgun Link** from the Cyberware compendium: it was a redundant,
  mis-cited duplicate of the **Smartlink** (the real implant, p.249). Also folded
  the standalone Eye Camera / Flare Compensation / Eye Cosmetic items into the
  cybereyes modules.

## 0.9.8

### Fixes
- **Player characters now use linked prototype tokens.** Dragging a PC to the
  canvas previously created an *unlinked* token, so spending karma (or taking
  damage) on that token edited a private copy and never updated the sidebar
  actor. Characters (and IC/Host) now default to linked tokens, and a migration
  links existing characters on world load. NPCs/critters/spirits stay unlinked.
  - Tokens already placed on a scene stay unlinked — delete and re-drag them
    (or tick "Link Actor Data" in the token's config) to pick up the fix.

## 0.9.7

### New
- **Team Karma Pool** (SR2E p.246) — a shared pool of Karma Pool points, shown
  on every character's Bio tab. Players can **Contribute** points from their own
  Karma Pool into the team pool and **Draw** from it (the team total stays in
  sync across all clients; players' changes are applied via the GM). Drawing is
  meant to follow the book's "majority agreement" — adjudicated at the table.
- **Two new GM macros** (auto-created on world load):
  - **Refresh Karma Pool** — restores every character's Karma Pool to its full
    value (Career Karma ÷ 10, min 1) at the start of a session/encounter.
  - **Reset Condition Monitors** — clears Stun, Physical, and overflow on the
    selected tokens.

### Notes
- This is a first pass at Team Karma as a simple shared bank. It does not yet
  model the book's automatic per-scene refresh or enforce the agreement vote.

## 0.9.6

Playtest feedback from the group.

### Fixes
- **Metatype attribute penalties now show on the sheet.** The Mental attribute
  block (Charisma/Intelligence/Willpower) only rendered *positive* racial and
  cyber modifiers, so an ork's −1 Charisma/Intelligence or a troll's −2/−2/−1
  were invisible — the penalty was applied to the total but looked like it
  wasn't. The block now renders negative modifiers like the Physical block.
- **Character-creation priority dropdowns** now show what each grade grants
  (e.g. "A — 30 points", "C — 90,000¥", "A — Any metatype") instead of bare
  A–E. Picking a grade another category already holds now **auto-swaps** the
  two so the five priorities always stay a valid A–E permutation (SR2E p.54),
  with a warning banner as a fallback if the data is ever otherwise invalid.
- **Weapon stat corrections against the core rulebook (p.94).** Audited the
  Weapons compendium; fixed the Uzi III (clip 16→24, mode SA/BF→BF, damage
  7M→6M, conceal 4→5, cost), HK227 (mode→SA/BF/FA, cost), Ruger Super Warhawk
  (damage 9S→10M), Remington 950, Ranger Arms SM-3, Defiance T-250 (damage/
  cost), Panther Assault Cannon (mode SA→SS, ammo, cost), and conceal/cost on
  the Walther Palm Pistol, Colt America L36, Fichetti Security 500, Ares
  Predator, and Browning Max-Power. Filled in weapon weights for those items.
  Split the single ambiguous "AK-97" into the two book entries: **AK-97**
  (assault rifle, 38(c)/8M) and **AK-97 SMG/Carbine** (30(c)/6M).

## 0.9.5

### Fixes
- **IC and Host icons now ship in releases.** `assets/icons/` was silently
  excluded from git (a global macOS `Icon?` ignore rule matched the `icons`
  directory case-insensitively), so the IC chip and Host server SVGs were
  missing from every release — on a fresh install the Intrusion Countermeasures
  compendium showed generic placeholders. Force-tracked the icons and added a
  repo `.gitignore` negation so it can't recur.

### New mechanics
- **IC deploy on active alert** (p.168) — when a host escalates to an active
  alert, the GM is whispered the list of defending IC, and any of those IC's
  tokens on the active scene are automatically added to the combat tracker.

### Internal
- Backfilled tests for wound level, the First Aid Body modifier, and the
  opposed-melee outcome; documented aimed/called-shot modifiers in the attack
  dialog; added a CI workflow that runs the test suite on push.

## 0.9.4

### Internal
- Expanded the Node test suite to 63 tests, backfilling coverage for the
  damage- and drain-code parsers, the healing / metatype / vehicle tables, the
  firearm burst/full-auto/recoil math, astral reaction, spell-drain TN, and the
  net-successes damage-staging steps. Extracted the ranged-attack TN modifier
  table into `CONFIG.SR2E.rangeTnMods`. No gameplay changes.

## 0.9.3

### New mechanics
- **IC perception / "Detect Intruder"** (p.169) — the SR2 equivalent of later
  editions' Detection Factor. An IC scans for an intruder by rolling its
  (alert-boosted) Rating against the persona's Masking; any success means it
  notices the decker and raises the alert on its linked Host (propagating to
  every IC there). A "Detect Intruder" button on the IC sheet, pre-filling the
  target's Masking from a targeted decker token.

### Changes
- **Derived costs** — program cost (Size × 100) and magical-focus cost
  (Force × per-Force unit) now recompute from the rating/force, so the collapsed
  one-template-per-type items price themselves correctly when you change rating.

## 0.9.2

### New mechanics
- **Weapon accessories** (p.241, Street Samurai Catalog) — gear marked as a
  weapon accessory (Laser Sight, Gyro Mount, Bipod, Silencer, Smartgun System,
  …) can be **attached to one weapon at a time** from the gear list. While
  attached, its Attack-TN modifier and recoil compensation apply to that
  weapon's attacks. Compendium gear pre-set: Laser Sight −1 TN, Gyro Mount
  +5 recoil comp, Bipod +2. Configure custom accessories on the gear item sheet.

### Changes
- **Rated compendium items collapsed to one editable template each** instead of
  a separate copy per rating. Matrix Programs (108 → 18), Magical Foci (30 → 5:
  Power/Spell/Weapon/Spirit Focus, Spell Lock), the Increased Reflexes and
  Combat Sense adept powers, the Commlink cyberware, and rated gear (Medkit,
  Fake SIN, etc.). Drop the item and set its rating/force on the item sheet.

## 0.9.1

### New content
- **Intrusion Countermeasures compendium** (p.169–170) — 11 ready-to-drop IC
  actors: white (Access, Barrier, Scramble), gray (Killer, Blaster, Tar Baby,
  Trace and Dump, Trace and Burn), and black (Tar Pit, Trace & Report, Killer),
  each with its rating, node Security Code, and a note describing its effect.
  Link one to a Host and its Code/alert sync automatically.

## 0.9.0

### New mechanics
- **Matrix cybercombat** (p.178–180) — the first slice of the decking
  subsystem. A jacked-in decker attacks with a loaded Attack program
  (Program Rating + Hacking Pool) and IC attacks with its Rating; the defender
  resists (a persona rolls MPCP vs the decker's Computer skill, IC rolls its
  Rating vs the node's System Rating). Net successes fill the single 10-box
  Matrix condition track, and 10 boxes crash it — a crashed persona dumps its
  decker and suffers **dump shock** (+2 to all TNs until a Willpower(4) test
  shakes it off). Resolved with the opposed-card pattern: a Matrix Attack card
  with a Resist button.
- **Matrix initiative** — a jacked-in decker rolls 1d6 + natural Reaction,
  +2 Reaction and +1d6 per response level (wired reflexes, magic, and VCR
  bonuses do not apply).
- Persona attributes (Bod/Evasion/Masking/Sensor) now derive from the
  highest-rated loaded persona program, capped at MPCP.

- **IC Reaction Time & alert boost** (p.168–169) — IC initiative now follows
  the book: Reaction = the node's Security Code base (Green 5 / Orange 7 /
  Red 9) + the IC's Rating, then 1D6. An IC carries its node's Security Code and
  alert state; a passive/active alert raises all its ratings +50% (used in its
  attack, resistance, and Reaction). Shown on the IC sheet.
- **IC ↔ Host linking** — an IC can be set to defend a Host node; the host's
  Security Code and alert then sync to it automatically, so when a decker's
  system operation escalates the host to a passive/active alert, every IC
  guarding it is boosted in the same instant (set it once on the host).
- **System operations & hosts** (p.165–168) — a new **Host** actor type
  represents a node (Security Code color + numeric System Rating). A jacked-in
  decker runs a system operation (Locate, Read, Transfer, Edit, Erase, Control,
  Cancel Alert, Lockout, …) as a Computer Test (Hacking Pool / Karma addable)
  against the node's System Rating, needing to beat the Security Code in
  successes (Blue 1 · Green 2 · Orange 3 · Red 4); each retry adds +2 TN. The
  intrusion tally advances automatically and an alert roll (1D6 ≤ attempts)
  escalates the node none → passive → active, with the result posted to chat.

- **Matrix utility programs** (p.174–177) — the operational decking software is
  now in the Programs compendium at Ratings 1–6: Slow, Mirrors, Shield, Smoke,
  Medic, Analyze, Evaluate, Browse, Decrypt, Scramble, Deception, and Relocate,
  each categorised and annotated with its function. Program memory size is now
  the correct **Rating² × multiplier** (was Rating × multiplier), and the Attack
  program's multiplier is corrected to ×2.

### UI
- Decker Matrix tab: jack in/out toggle, persona condition monitor, a
  Matrix Attack control, a System Operation control, and a dump-shock
  indicator with a Shake Off button
- IC sheet: a Matrix Attack button
- New Host sheet: Security Code, System Rating, successes-to-breach readout,
  alert state, intrusion-tally counter with a Reset button

## 0.8.0

### New mechanics
- **Healing & Recovery** (p.112–115) — rest to recover Stun (Body/Willpower),
  natural Physical healing (Body Test vs wound TN), and First Aid (Biotech,
  treat self or a targeted ally); each heals a wound level, with buttons under
  the condition monitors
- **Astral projection & combat** (p.145–147) — perceive or project astrally
  (projecting initiative = Astral Reaction +15); astral combat uses Sorcery
  with Charisma-based damage, resisted by Astral Body (Willpower), echoing
  onto the physical body (repercussion)
- **Spell Defense** (p.132) — allocate Magic Pool dice as a standing defensive
  pool that boosts spell-resistance rolls; released on pool refresh
- **Combat-spell resistance** (p.130–131) — combat spells now post a Resist
  Spell card; the target resists with Willpower (mana) or Body (physical) plus
  Spell Defense, net successes staging the damage

### Polish
- Compendium actors (vehicles, critters, runners) now carry proper token art
  instead of the mystery-man placeholder

### Groundwork
- `docs/MATRIX.md` — verified rules reference and implementation plan for the
  Matrix subsystem (the one remaining major gap), plus persona scaffolding

## 0.7.0

### New mechanics
- **Conjuring** (p.138–140) — shamans summon nature spirits by domain, mages
  summon elementals: Conjuring Skill + totem bonus vs the spirit's Force (no
  Magic Pool), Charisma-based drain per the Conjuring Drain Table, and an
  auto-created, linked Spirit actor whose services, powers, and manifest
  attack are tracked on its sheet
- **Vehicle ramming & escape test** (p.107) — completes the chase loop: both
  vehicles roll the ram test (loser crashes), and a pursuer's Escape Test
  resolves whether a fleeing vehicle gets away, with the correct ram/escape
  terrain tables

### New content
- **Vehicles & Drones compendium** — all 32 vehicles and drones from the core
  rulebook table (cars, bikes, boats, aircraft, rotorcraft, military, drones)

### Fixes
- **Injury Modifier** no longer applies to damage- and drain-resistance tests
  (p.112) — a wounded character was resisting damage and drain at an inflated
  TN. The sustain penalty still applies, per the book
- Conjuring drain table boundary corrected (Force = half Charisma is Moderate)
- Fixed broken vehicle compendium icons (invalid core icon paths)

## 0.6.0

### New content & mechanics
- **Critters compendium** — 40 NPC stat blocks from the core book's Critter
  Statistics Table (p.233): 20 normal animals and 20 paranormal beings, each
  with attributes, natural armor, matching initiative dice, a natural-attack
  weapon, threat ratings, and power/weakness keywords (original descriptions)
- **Sample Runners compendium** — five ready-to-play characters (street
  samurai, combat mage, decker, rigger, dog shaman) assembled from the item
  compendia, so derived stats compute on import
- **Opposed melee combat** (p.100–101) — both combatants roll Combat Skill vs
  TN 4 + the Melee Modifiers Table; ties favour the attacker, net successes
  stage damage, and a winning defender strikes back. Defend / Undefended
  buttons on the attack card
- **Karma advancement dialog** (p.190) — spend Good Karma to raise attributes
  (new rating, doubled above racial max) and skills (2×/1× new rating)
- **Configurable play-area background** — world setting with a file picker;
  ships with a new default cityscape

### Fixes
- **Critical:** compendium pack tooling now uses Foundry's split
  embedded-document format — actor items and spell Active Effects were being
  silently dropped when Foundry migrated a pack (empty critter weapons,
  bare sample runners). Rebuilt all packs in the correct format
- VCR rigging bonuses now show on the sheet (Reaction + initiative dice)
  while jacked in, not just in the roll formula
- Installed Vehicle Control Rig cyberware is authoritative over the
  vehicles-tab rig field
- Control Pool uses the book formula (natural Reaction + 2/rig level),
  excluding other Reaction bonuses (p.84)
- Wound penalty was double-counted on weapon attacks; corrected
- Improved text contrast (muted text colour and dialog hint greys)

## 0.5.0

Major release. Game rules below were verified against the SR2E core
rulebook (page references in code comments).

### Rules fixes
- Damage boxes corrected to L1/M3/S6/D10 (was 1/4/7/10) for damage
  resistance and spell drain
- Wound levels reached at 1/3/6/10 boxes; injury modifiers now cumulative
  across the Physical and Stun monitors (p.112)
- Burst fire: +3 Power / +1 Damage Level; full auto: declared 3–10 rounds,
  +1 Power per round, +1 level per 3 rounds, per-round recoil (p.92–93)
- Troll dermal armor is +1 Body die on resistance, not +1 armor rating
- Smartgun Link compendium item now carries its −2 TN modifier
- Stun weapons no longer deal physical damage

### New mechanics
- **Initiative passes** — each action costs 10 Initiative, the spotlight
  moves to the highest remaining total, new Combat Turns re-roll everyone
- **Karma Pool** — buy dice before a roll; reroll failures (escalating
  cost), avoid all-1s disasters, buy successes (permanent) from chat cards
- **Ammunition loading** — per-weapon reserve selection, all-or-nothing
  clip swaps, book ammo effects (explosive, gel, APDS, flechette) carried
  through attack and damage resistance
- **Vehicle combat & rigging** — Handling/Position/Crash Tests with
  terrain modifiers and Control Pool, automatic crash damage, hard-target
  damage resistance, vehicle damage levels, Gunnery from linked vehicles,
  jacked-in initiative (VCR bonuses), VCR level derived from cyberware
- **Sustained spells** — automatic +2 TN tracking with spell-lock
  exemption; Active Effects on spells apply real stat changes while
  sustained; buff spells in the compendium ship with ready-made effects
- **Untrained defaulting** — missing skills default to the linked
  attribute at +4 TN (simplified Skill Web)
- **Target detection** — targeting a token pre-selects the range bracket
  from measured distance and pre-fills melee target Quickness
- **Wound markers** — wound levels appear as token status icons, with
  unconscious/dead overlays when a monitor fills

### Infrastructure
- Compendium sources now live in `packs-src/` (JSON) with
  extract/build tooling; pack data no longer at risk in releases
- World migration framework for future schema changes
- Success tests use real Foundry Rolls (Dice So Nice support)
- Shared actor-sheet base class; V13 API modernization throughout
- Added missing Increase Reflexes spell; spell pack validated against
  the CSV source

## 0.4.0 and earlier

See the [release history](https://github.com/futurekill/sr2e-foundryvtt/releases).
