# SR2E System — QA Test Plan

A checklist for play-testing the Shadowrun 2nd Edition system in Foundry V13 or V14.
Split the sections among testers; mark each case **PASS / FAIL / N/A** and note
anything weird (screenshot + the browser console, F12, helps a lot).

## How to log a bug
For each FAIL note: **what you did**, **what you expected**, **what happened**,
and any **red console errors**. File them wherever the group tracks issues
(GitHub Issues on the repo is ideal).

## Prerequisites / setup
- A world running the **Shadowrun 2nd Edition** system.
- At least one **GM** and one **player** account (some tests need both).
- Import the **SR2E Sample Runners** compendium (street sam, mage, decker,
  rigger, shaman, face, physical adept) — handy ready-made test subjects.
- A scene with a grid and a couple of tokens.

> **Two recurring gotchas to keep in mind while testing:**
> 1. **Number fields save on blur** — after typing a value, click elsewhere (or
>    press Enter) before expecting it to stick.
> 2. **Edit the sidebar actor, not an unlinked token copy.** IC and Host now
>    default to linked tokens; older tokens may be unlinked and diverge.

---

## 0. Automated tests (no Foundry) — run first
- [ ] `npm test` (Vitest) is **green**. This covers the pure rules math in
      `module/rules/` (dice engine, Rule of Six, glitch, staging, derived-data
      helpers, config tables). CI runs it on every push/PR to main.
- [ ] When a manual case below uncovers a rules-math bug, add/extend a test
      asserting the book value (cite the page) before fixing — keep the
      regression covered. Sheet/Dialog/persistence layers are **not** covered by
      Vitest and still need the manual passes below.

## 1. Character sheet & derived data
- [ ] Create a Character; set the six attributes — **Reaction** = ⌊(Quickness+Intelligence)/2⌋ updates automatically.
- [ ] Condition monitors show **10 boxes** each (Physical & Stun); wound thresholds at 1/3/6/10.
- [ ] Set a metatype (e.g. Troll) — racial modifiers and maximums apply.
- [ ] Add skills from the **Skills** compendium; ratings editable, save on blur.
- [ ] Dice pools (Combat / Magic / Hacking / Control / Karma) display and compute. Hacking under VR2.0 = ⌊(Int + MPCP) ÷ 3⌋ (Int 4, MPCP 8 → 4); no deck → 0; under Rigger 2 a rigger's VCR level comes off it (Otto, VCR 2: 2).
- [ ] Edit name/bio/notes — prose-mirror notes save on blur, no data loss on re-open.

## 1a. Character creation — priority table
- [ ] Each **priority dropdown** (A–E) shows the priority **and its value** (e.g.
      "A — 30 attribute points", not a bare "A"), per the SR2E priority table.
- [ ] The five categories (attributes / skills / magic / resources / race) **auto-swap**:
      assigning a priority already used elsewhere swaps the two categories so no
      letter is ever used twice.
- [ ] Negative **metatype attribute modifiers** display on the sheet (e.g. an
      attribute reduced by race shows the minus, not just the positive mods).

## 1b. Edges & Flaws (quality item type)
- [ ] Create a **quality** item (Add Edge / Flaw on the bio tab, or from a
      compendium): the item sheet shows Kind (edge/flaw), Category, Point Value,
      Source, Notes; values save on blur.
- [ ] The bio tab's **Edges & Flaws** list shows the character's qualities with
      kind badge + signed value, and a **Net value** that sums the point values
      (Edges positive, Flaws negative).
- [ ] Drag a quality from a content module (e.g. Rigger 2 "Edges & Flaws") onto
      a character → it lands in the list; edit/delete from the row work.

## 2. Success tests & dice
- [ ] Roll an attribute or skill — real dice roll posts to chat; successes counted vs TN.
- [ ] **Rule of Six:** a 6 explodes and compounds (visible in the roll); reachable TNs above 6.
- [ ] **Critical glitch:** force a roll where all dice come up 1 — flagged as a glitch.
- [ ] Toggle the **Rule of Six** world setting off — 6s no longer explode.
- [ ] Wound/injury penalties: damage the character, then a test shows the **+TN injury modifier** (cumulative across both monitors).

## 3. Karma Pool
- [ ] From a success-test chat card, **buy dice / reroll failures / avoid disaster / buy success**.
- [ ] Karma Pool decrements; **buy-success** spends are permanent.
- [ ] A player cannot spend another character's Karma (ownership enforced).
- [ ] **Round change retry (0.184.1), two clients (GM + player):** start a combat; on the player's client, block the socket before Next Round (DevTools → Network → offline for ~5 s), then reconnect: the GM console logs "re-sending (n/5)" and the turn finishes on its own. Keep the player offline past ~20 s: one GM whisper names the player; **Resume round change** shows in the tracker; after the player reloads, Resume finishes the turn. A second GM pressing Next Round: the active GM runs it.
- [ ] **Luck roll (0.184.0):** the dice icon next to Karma Pool rolls the pool RATING (not what's left) vs the typed TN, labelled "Luck (Karma Pool)"; Karma Pool, spent and drawn don't change; a wounded character's TN is unchanged.

## 3a. Team Karma Pool (SR2E p.246)
- [ ] The shared **Team Karma Pool** is visible to players (UI/macro readout reflects the world setting).
- [ ] A player can **donate** Karma to the pool; their personal pool decrements and the team total rises.
- [ ] A player can **spend/draw** from the team pool; it decrements for everyone.
- [ ] As a **player** (not GM), donate/spend routes through the socket to the active GM and updates for all clients (no "only a GM can modify settings" error).
- [ ] With no GM connected, the player action fails gracefully (clear message, no corruption).
- [ ] Two players donate 1 each at the same moment → the total rises by **2**, not 1.

## 4. Ranged combat
- [ ] Fire a weapon — dialog shows TN breakdown (base 4 + range + cover + recoil + …).
- [ ] **Range** auto-detects from measured distance to a targeted token; **target Quickness** pre-fills for melee.
- [ ] **Burst fire (BF):** +3 Power, +1 Damage Level, +recoil; **Full auto (FA):** declare 3–10 rounds, scaling Power/level/recoil.
- [ ] **Recoil** accumulates across the Action Phase; the in-dialog **Reset** zeroes it; recoil comp reduces it.
- [ ] **Ammunition:** load a clip, fire decrements rounds; out-of-ammo blocked; ammo types (explosive/gel/APDS/flechette) carry through to damage.
- [ ] **Smartgun:** a smartgun-compatible weapon + Smartgun Link cyberware applies −2 TN.
- [ ] **Aimed/called shots** via the Other Mod field (tooltip lists the values).
- [ ] **Movement modifiers (p.90):** attacker Walking +1 / Running +4 (+2/+6 on
      difficult ground); target Stationary −1 / Running +2; firing while engaged
      in melee +2 **per opponent**.

- [ ] **Short bursts (p.92):** load 2 rounds, fire BF → fires both, card shows
      Power +2 and no level step, recoil +2, label says "short burst". Load 1 →
      resolved as a single shot. A shot-round spread fired in BF carries +3 Power
      and +1 level on its launcher.

- [ ] **Multiple targets (p.92–93):** in one phase fire SA at token A, then B → the
      second attack dialog pre-fills "Targets already engaged" = 1 and the TN
      breakdown shows "Multiple targets +2". A third target shows +4.
- [ ] **Walking fire:** FA at A, then FA with the same gun at B 3 m away → label
      "walked fire: 3 rounds wasted"; ammo drops by 3 extra; recoil counts them. A
      smartgun wastes none. Untarget B → the dialog's "Walked fire (m)" is blank
      and the attack is refused until you fill it.
- [ ] **Phase expiry:** a combatant who stays on top after Next Turn starts with
      recoil 0 and no targets engaged (sheet's recoil counter reads 0).

- [ ] **Karma → damage card:** fire, then Reroll Failures on the attack test → the
      damage card's success count updates; a miss posts a "Miss" card and a Karma
      hit gives it a Resist button; spending Karma while the Resist dialog is open
      makes the roll refuse ("click again"). A grenade launcher follows Karma until
      Resolve Blast, then shows "Launched" with the count it used.

## 4a. Weapon accessories (v0.26.0, SR2E p.240–241)
- [ ] **Attach/detach/transfer:** buy a Bipod, attach it to an HK227 via the gear-tab
      dropdown, then detach it and attach it to a different weapon — both directions
      persist after re-opening the sheet (aftermarket accessories are transferable).
- [ ] **Bipod/Tripod deployment:** attached bipod adds a "deployed" checkbox to the
      attack dialog; RC 2 (tripod 6) only counts when it's ticked.
- [ ] **Gas Vent II/III:** attach → +2/+3 recoil comp always on; once attached the
      dropdown **locks** (🔒 — "cannot be removed", p.240); editing the item directly
      still allows a GM override.
- [ ] **Recoil comp stacks:** weapon's own comp + gas vent + shock pad all add
      (p.92–93 example: vent 3 + pad 1 = 4).
- [ ] **Laser Sight:** −1 TN at ≤ 50 m; no effect beyond 50 m (measured target) and
      suppressed entirely when a smartlink/goggles bonus applies.
- [ ] **Smartgun System (External/Internal):** attaching to a NON-smart weapon makes
      it a smartweapon — smartlink cyberware then gives −2; **Smart Goggles**
      (equipped, no smartlink) give −1.
- [ ] **Imaging Scope (Mag 1–3):** shifts the range bracket down (dialog shows
      "Long → Short, scope"); short is the floor.
- [ ] **Gyro Mount (Std 5/Deluxe 6):** reduces recoil + attacker movement penalties
      by up to its rating (dialog shows the −N gyro row); other modifiers untouched.
- [ ] **Vehicle-mounted weapon:** accessories on the vehicle's copy of the weapon
      still apply when a gunner fires it.

## 5. Melee combat (opposed)
- [ ] Attack in melee — posts a card with **Defend / Undefended** buttons.
- [ ] **Defend:** the defender (selected token) rolls; most successes wins, **ties favour the attacker**.
- [ ] A winning defender **strikes back** (riposte) with their own weapon.
- [ ] **Undefended:** attacker's successes stage damage directly.
- [ ] **Net gun (SSC, sr2e 0.105):** shoot a token with a Net Gun → a net card, no damage card. Resist with low dice → the token shows a net and won't move; HUD escape works once per Combat Turn and the TN drops each turn. A FAB-NG on an astral form holds only the form, and the player can't end the projection.
- [ ] **Double tap Resist** on a melee hit and on one blast row (phone): one resistance, one set of boxes; the other blast rows still resist.
- [ ] **Two clients:** the GM's NPC attacks; the PLAYER clicks Defend (also try Full Defense and win) → the GM's attack card closes (buttons gone, "Resolved" line) and clicking Defend/Undefended again does nothing.

- [ ] **Melee visibility (p.102):** pick "Minimal Light" in the melee dialog → TN +3
      (half of +6); "Full Darkness" → +8. The defender's Defend dialog opens with the
      same visibility and the mirrored reach (attacker −1 → defender +1).

## 6. Damage resistance & staging
- [ ] **Net staging (p.91, v0.99):** a ranged attack card shows the weapon's own
      level (+ burst / called shot) and the attacker's successes, not a final code.
      Resisting compares the two: attacker 4 vs defender 3 is the **base** level;
      each 2 the attacker wins by stages up, each 2 the defender wins by stages down.
      Same for blast rows, shotgun-spread rows, vehicles and damaging manipulation
      spells. A card posted before the update still resolves the old way.
- [ ] Vehicles (p.108): a Light-rated weapon does nothing even on a burst unless the
      shot is called; otherwise the level drops one before the net is applied.
- [ ] Vehicles (p.108) with APDS loaded: a Light pistol now hurts a car and stays Light;
      vs an armoured car the Barrier and the TN use half the armour. An Anti-Vehicle Rocket
      blast on a vehicle keeps its D.
- [ ] Melee / spirit attack **Resist Damage**: net successes of the opposed test are
      already in the level; the Body roll stages **down** 1 per 2 successes.
- [ ] Damage boxes apply L=1 / M=3 / S=6 / D=10; filling Physical → unconscious/dead overlays; Stun → unconscious.
- [ ] Stun weapons deal Stun only; armor types (ballistic vs impact) apply correctly.
- [ ] Wound **status markers** appear on the token at each level.
- [ ] **Knockdown (p.91):** after damage applies, the card shows a "Knockdown Test"
      button → Body Test vs ½ Power (full Power for gel rounds); you must EXCEED half
      the wound level to keep your feet (Moderate: 3+ successes), 0 successes / a
      Deadly wound sets the token **prone**, 1..threshold reports a 1 m stagger.

### Healing (0.118.1, SR2E p.111–115, p.155)
- [ ] **Heal (no doctor):** Moderate wound → "Heal without medical attention?" test (natural Body vs 4); fail → "needs medical attention", nothing healed. Pass → the Healing Table test (vs 6) and a card "this stage takes N days of rest … minimum lifestyle Middle"; monitor drops to 1 box.
- [ ] **Deadly needs a doctor:** Heal without ticking the doctor → refused. Tick it → Doctoring Table modifiers on the roll (TN 10 base); monitor 10 + overflow 2 → 6, overflow 0. A magician patient then rolls a Magic loss check.
- [ ] **First Aid:** Serious → one level, the card shows minutes; a second First Aid asks ("never more than one level"). On a Deadly wound: success → "stabilized", failure → the patient's natural Body vs 10.
- [ ] **Magician waiving +2:** First Aid with "Treat without the magician +2" → lower TN; after a success, 2D6 vs Magic → maybe −1 Magic permanently.
- [ ] **Treat/Heal:** patient with overflow 2, 3 successes all to boxes → overflow 0, then 1 box off the monitor. Click Apply again → "already applied".

### Healing on the game clock (0.119.0, Calendaria active)
- [ ] **Stun:** Recover Stun → a card "rests … done <date>"; the sheet shows "1 Stun box, due …". Advance Calendaria past it → the box comes off, one card.
- [ ] **Natural healing:** Heal a Moderate wound → "heals to the next level in N days", a Calendaria note (hidden). Advance past it → Moderate → Light, the note goes.
- [ ] **Interrupted:** while Stun rests, take any damage → "the wound changed" card, the course is gone; Recover Stun again can't roll better than the first time.
- [ ] **Bleeding:** put a test character at 10 Physical + 1 overflow; advance 30 minutes → overflow +3. First Aid success → "Stabilized (first aid)"; advance → nothing more. GM "Care ends" → bleeding resumes from then.
- [ ] **Bled out:** a Body 2 character bleeding for an hour → stops at overflow 3, one GM-only "has bled out" card; GM "Survived" clears it.
- [ ] **First hour:** First Aid on a wound older than an hour → a confirm; Treat card the same.
- [ ] **Two devices:** desktop and phone press Recover Stun together → one course.
- [ ] **Switched off:** turn the setting off → courses freeze; the GM's Finish now still works. Turn it on → bleeding counts only from then.

### Permanent damage from Deadly wounds (0.120.0, p.113–114)
- [ ] Damage a test character to 10 Physical → a card "suffers a Deadly wound — roll for permanent damage"; the sheet shows the waiting roll. Heal (with a doctor) is refused until it's rolled.
- [ ] Roll: the dialog asks about a trauma patch (+2). 0 successes → an attribute −1 (tooltip "Permanent damage"); Heal now requires "A doctor is involved"; the healing time doubles.
- [ ] 1 success → a limb/eye named; the next Heal's base time is 50% longer.
- [ ] GM Void on the result → the attribute comes back; the roll waits again.
- [ ] Clock on: a doctor's stage under organ damage, then GM "Care ends" → the stage stops with a card.
- [ ] Advance Karma on a human with Body 6 (after creation) → "6 → 7 — 14 Karma (above racial max ×2!)"; after buying, Body shows 7.

### Bioware damage (0.121.0, Shadowtech p.6; setting "Bioware damage" on)
- [ ] A character with two bioware implants takes a single 10-box physical hit → a GM card "a Deadly hit — bioware damage"; Roll → 1D6 − 3 hits, each named with its level; the gear tab shows each implant's damage.
- [ ] An implant at Serious or worse shows "off" and its bonuses disappear (a +1 Strength implant's Strength drops); a triggered pump can't be activated.
- [ ] Heal on the row (with a doctor, hospital) → one level down at half the usual time; with Calendaria on, a course that lands later.
- [ ] A secondhand implant rolling 6 (+1 = 7) is destroyed; its Heal button disappears; the GM can clear "Destroyed" on the item sheet after a replacement.
- [ ] Dermal bioware (Orthoskin) is never picked.

## 7. Magic — spellcasting
- [ ] Cast a spell — Sorcery test vs the spell's TN; **Drain** resisted (Willpower, TN ⌊Force/2⌋+mod).
- [ ] **Force defaults to the spell's learned Force** (set on the spell item sheet) — the cast dialog pre-fills it, no re-entry needed; still adjustable up to Magic.
- [ ] **Combat-spell TN auto-pulls from the target** (SR2E p.130): with a token targeted, the cast dialog shows TN = the victim's **Willpower** (mana spell) or **Body** (physical spell), not a flat 4/6.
- [ ] **Combat spells** post a **Resist Spell** card; target resists with Willpower/Body + Spell Defense, and **damage is applied** (a Damage Level — the base level on a tie — staged one level per 2 net successes, p.131).
- [ ] **Combat spell targets (0.118.0):** target a character and a van, cast Mana Bolt → the dialog's table shows the character's TN (Willpower) and "Not affected — mana spells don't affect non-living targets" for the van. Tick Cover → TN +4; Visibility "Minimal Light" with vision Normal → +6, Low-light (natural) → +2; Movement Running → +4 on every row. Untick **See** → that target is not affected.
- [ ] **Vehicle (p.109):** Power Bolt at a van → TN 8; Resist Spell on the van rolls Body + ½ armor; damage lands on its monitor. Stunball over a van → "can't affect".
- [ ] **Tie (p.131):** a cast with 2 successes resisted with 2 → base level damage (not "no effect").
- [ ] **Miscast card:** 0 successes still posts a card reading "Miscast"; buy a success with Karma → the card comes alive with its Resist button.
- [ ] **Misfire:** an all-ones cast with Karma → "Avoid an Oops?" prompt. Yes → 1 Karma, ordinary failure, Drain at its normal TN. No → Drain TN +2 and the test's Karma buttons are closed.
- [ ] **One resistance:** click Resist Spell on two devices at once → one result; the other is told it's already being resisted. After resisting, Karma on the casting test is refused (refunded if it raced).
- [ ] **Mark resolved (GM):** a resistance stuck "…is resisting…" for 2+ minutes → GM's ⚙ Mark resolved lists what landed and closes it without re-rolling.
- [ ] **Ram:** target a van, cast Ram (TN 8) → card "Power P vs twice the Barrier Rating" with an Apply button → Light damage once. With no target, the dialog asks the Barrier Rating.
- [ ] **Special spell:** cast the Grimoire's Death Touch → a GM card with the successes and base level, no Resist button.
- [ ] **Split (p.129):** target two characters, tick Split, give 2 + 2 dice → two cast tests, two Drain tests at full Force, two cards. Shares totalling more than Force are refused with nothing spent.
- [ ] **Area combat (0.118.0):** cast Manaball → click the map → a second dialog lists who's caught, each with cover/visibility/see; cancelling it spends nothing.
- [ ] **Area spells need no target (0.94.0, p.130).** Cast Sleep with NO token targeted → the sheet minimizes and you are asked to click the map; a circle of radius = Magic Rating appears there. Escape cancels with nothing spent (no drain, Magic Pool untouched).
- [ ] **Centre choice:** "On <target>" (when one is targeted), "Click the map", "On me".
- [ ] **Radius ± m:** +1 m costs 1 die, −1 m costs 2 dice, never more than Force (the dialog warns; the cast refuses). The Dice readout drops accordingly.
- [ ] **One roll, per-target TN:** two goons with Willpower 3 and 5 inside → a whispered summary lists each with its own TN and successes, and Resist cards (whispered to caster, GM, and that target's owner) name their target. The caster is caught too if inside. Hidden tokens are never caught.
- [ ] **Karma on an area combat roll:** Reroll / Buy Success are replaced by a "GM adjudication" note; Avoid an Oops still works.
- [ ] **Non-combat area spells** (Confusion, Stink, Detect Life…): same centre + template; the whispered summary lists who is in the area with no counts; Karma buttons behave normally.
- [ ] **Damaging manipulation (0.95.0, p.158):** target a goon, cast Flamethrower (or Spark) → a damage card "(F)M" staged up one level per 2 successes; Resist Damage rolls Body (+ Combat Pool) vs Power − ½ Impact armour. 0 successes → "fizzles", no button; a Karma reroll that succeeds brings the button back.
- [ ] **Flame Bomb:** no target needed (area); each goon caught gets a whispered damage card at the same staged code; a vehicle caught is listed for the GM; hidden tokens never.
- [ ] **Resist guards:** the button can't be resolved twice; if the caster spends Karma while the resist dialog is open, confirming says "click Resist again" and rolls nothing; a player can only resist for actors they own.
- [ ] **Existing characters:** after updating, Spark / Flame Bomb already on a sheet deal damage without re-dragging (0.95.0 migration fills their (F)M).
- [ ] **Cast dialog (0.94.0):** two tabs — Spell (Force, TN, area) and Dice (Magic Pool split, foci, Karma, misc); the bottom readout shows dice rolled, TN, Drain and radius and updates live.
- [ ] **Elemental Aid Sorcery (0.96.0, p.141):** a mage with a bound fire elemental casts Mana Bolt → the Dice tab offers "Aid Sorcery"; 3 dice to the spell test add 3 dice and lower the elemental's Force by 3 (its sheet shows Force 1/4). Starting costs 1 service; continuing doesn't. At 0 Force it vanishes; "Re-call (1 service)" brings it back at full Force. A water elemental is not offered for a combat spell; no elemental helps health spells.
- [ ] **Elemental Spell Sustaining (p.142):** sustain Armor, click ✋✨ on its row → pick an earth elemental (1 service) → the +2 TN disappears, the row shows "✦ Earth · 3". Press "−1 Combat Turn" on the elemental's sheet each turn; at 0 the spell ENDS (its effects go). "Hand spell back" before then returns the +2 TN and keeps the spell.
- [ ] **Automatic Combat Turn countdown (0.97.0):** put the mage in a combat and start it, then hand a sustained spell to an elemental. The next "Next Round" is free, because it took the spell over mid-turn; each round after that costs it 1 Force, whispered as "N Combat Turns left". At 0 the spell ends BEFORE the new Combat Turn's initiative. Editing the round number charges nothing. A mage not in the combat is not charged.
- [ ] **Recovery:** if a turn couldn't be counted, a whispered card "Count this Combat Turn" appears after the new round starts. Clicking it counts once; after the next round has ended the card expires, and the fix is "−1 Combat Turn" (or "Starting turn already passed" for the free turn).
- [ ] **Guards:** a held spell can't be recast, locked or quickened until taken back; banishing a sustaining elemental ends its spell; deleting it from the Actors list is refused while it holds a spell.
- [ ] **Weaker when drained:** an elemental at Force 1/4 attacks and uses powers at Force 1; one busy aiding or sustaining can't use powers until the service ends. Nature spirits unchanged.
- [ ] **Learning a spell (0.98.0, p.132–133):** the Magic tab's "Learn" button opens a dialog with the spell, Force, library/lodge rating, teacher successes and Aid Study. The readout shows the dice (Sorcery + Magical Theory), TN = 2 × Force, the Karma cost and the days. Roll → a learning card; "Complete learning" adds the spell (clean, not sustaining), charges Force in Karma and reports days rounded up. Zero successes: nothing added, no Karma, Force days wasted. A Karma reroll before completing updates the card; afterwards the test's Karma buttons are gone.
- [ ] **Aid Study (p.141):** a bound elemental of the spell's category adds its Force in dice for 1 service, and its Force is unchanged. Choosing it again for the same spell is refused.
- [ ] **Spell Defense aid (p.141):** "Allocate" offers a fire elemental. Reserving 3 dice costs 1 service (if idle) but no Force. Resisting a combat spell adds those dice and then lowers its Force. Clear, refresh or the Magic Pool reset drops the reservation free. Reserved dice aren't offered when casting.
- [ ] **Sustained spells:** +2 TN per sustained spell; **spell locks** exempt; Active Effects apply real stat changes while sustained and drop when released.
- [ ] **Spell Defense:** allocate Magic Pool dice; they boost spell-resistance and release on pool refresh.

- [ ] **Spell Defense for allies (p.132):** mage A allocates 5 Spell Defense; a foe
      casts Mana Bolt at B → A's player clicks 🛡 Spell Defense on the card, gives 2 →
      A has 3 left; B's Resist dialog lists "A +2" and the roll shows "+2 Spell Defense
      (A)". A self-resisting magician chooses own dice / unused Magic Pool (keep some →
      they stay). Area spell: the public summary's 🛡 button protects your T targets.

- [ ] **Restricted spells (p.133):** Learn a spell choosing "Exclusive (+2)" → the row
      shows EXCL; cast at 6 → the test card says "Force 6 as 8, exclusive", 8 dice, Drain
      at 6. While it is sustained, other spells / Conjuring / Sorcery rolls are refused.
      A reusable-fetish spell refuses to cast without "Fetish in hand"; an expendable one
      uses one gear item per casting (🔗 restocks from gear named as learned).

- [ ] **Ignite / Poltergeist / Ice Sheet (p.157–158):** Ignite a Body-3 NPC in combat
      with 5 successes → "ignites in 2"; two Next Rounds later a 🔥 burn card at (F)M, then
      F+1 …; 🧯 Extinguish stops it. Poltergeist (sustained, area) → template + a Quickness
      Stun card for each token inside, again each Combat Turn; attacks into it preset +2
      visibility; dropping the spell removes it. Ice Sheet → click the map, a square
      appears; drag a token across it → one "keep your feet" card; Clear blast areas melts it.

- [ ] **Ritual sorcery (p.133–137):** as GM, the 🜂 button on a detection spell of a mage
      whose ally also knows it → tick the ally, confirm the circle → a GM-only card with
      Ritual Magic Pool = both contributions. Charge materials (400¥ at Force 4) → Material
      link (TN 5 for "city") → Finalise → Sending → Finalise (hours = Force ÷ successes) →
      Determine the effect → Finalise → Publish → Sustaining → each member's Resist Drain
      and Finalise (damage once). A combat spell has no 🜂 button; a sending with 0
      successes aborts straight to Drain.

- [ ] **NPC magicians in astral space (p.145–147):** an NPC with a spell shows
      "Astral: Physical"; click → Perceiving (Astral attack button appears) → Projecting
      (Initiative = 2×Int + 15, one die). An NPC with no spells shows no Astral button.

- [ ] **Skillsoft purchase (p.243):** drop the compendium ActiveSoft on a character with
      Skillwires → the Buy dialog has **Skill** (suggestions) and **Slot it now**; type
      Firearms → it arrives as "Firearms ActiveSoft", slotted, and Firearms shows the chip
      rating. Switch the type to Language → English suggested. Buy with an empty skill → asked
      again. DataSoft → no skill field. Drop some garbage text on a sheet → a warning, not
      silence.

- [ ] **Drugs (Shadowtech module):** Kamikaze → the gear-row syringe spends a dose and
      raises Body/Quickness/Strength/Willpower and the Initiative dice; Active drugs lists it
      with the time left, and End removes it. Atropine's card: Resist (Body) once; GM "15
      minutes pass" → the next card. After it wears off → Addiction/Tolerance tests.
- [ ] **Substance tracking:** use a Kamikaze dose; the Addiction/Tolerance button refuses while it's
      active; End it, roll the tests (TN = the current ratings), and the same button won't roll again.
      ACTH on a character with an installed Adrenal Pump → the pump switches on. A second MAO while
      one is active → no new effect.
- [ ] **Addiction lifecycle:** addict a character (Kamikaze, fail the Physical test). As GM advance
      world time 2 days → a whispered report says forced withdrawal; the sheet shows it; any roll
      shows "+3 withdrawal". Advance 8 more days → "a week addicted", monitors 9/9, Essence −½, and a
      Confirm death / They survived check. Begin recovery (GM) → rest → advance weeks → boxes back →
      cured. Rewind time → nothing undone. Kamikaze until ⌊Body ÷ 2⌋ uses → implants stop working.
- [ ] **Calendaria (with the module active):** addict a character → a GM-only calendar note
      "…— dose due" on the deadline, and the sheet shows the date; advance time past it → the same
      note moves to the next step; delete the character → the note goes.
- [ ] **Drug automation:** on Kamikaze, take a 3-box and then a 3-box hit → 3 absorbed, then
      1 absorbed and 2 land; a card says "Kamikaze absorbs N". A second Kamikaze while the
      first is active → a Light Stun (absorbed if the first has boxes left), half bonuses.
      Hyper → a Moderate hit adds 2 Stun; any roll shows "+1 drugs", a spell "+5 drugs".
      Atropine → a short-range Firearms attack "+2 drugs", long range "+1", a Knowledge
      test "+2", damage resistance none.

## 8. Conjuring
- [ ] Summon a spirit (shaman nature spirit / mage elemental) — Conjuring + totem vs Force; **no Magic Pool**.
- [ ] **Drain** per the Conjuring Drain Table (Force = ½ Charisma is Moderate).
- [ ] A linked **Spirit actor** is created; its sheet tracks services, powers, manifest attack, banish.

- [ ] **Nature spirits depart (p.139):** summon a nature spirit (token placed) → the
      ☀ token-control button → its tokens vanish from every scene, the actor is deleted,
      and the shaman can summon another nature spirit at once. With "Nature spirits depart
      at sunrise and sunset" on, advance world time past 18:00 → the same, once. Turn off
      "Delete departed nature spirits" → the actor stays with 0 services, marked departed.
      Create a nature spirit by hand in the sidebar (no token) → the ☀ button leaves it alone (0.141.1).

- [ ] **Limits (p.139–140):** a shaman with a nature spirit still owing services
      cannot summon another; a mage with Charisma-many bound elementals must release
      one. **Materials:** Summon Elemental charges 1,000¥ × Force (untick if on hand),
      spent even on 0 successes. **Knock-out:** Drain that fills the Stun track makes a
      nature spirit depart; an elemental rolls Force vs 4 — flees, or turns up hostile
      and unbound. **Totem:** a Bear shaman's forest spirit Drain rolls Charisma + 2.

- [ ] **Spirit services (p.139–142):** a bound spirit's manifest attack is refused until
      **Fight for me** (−1 service); then any number of attacks cost nothing, even at 0;
      **Stand down** ends it. Spend the last service → a whispered "owes no more services"
      note. Summon an elemental → no token appears; **Call** places it and the sheet shows
      "Present 0 full day(s)"; advance world time 2 days → "2" and **Charge day(s)** takes 2;
      **Send away** removes its token. While it fights, Aid Sorcery is refused until Stand down.

## 9. Astral
- [ ] **Perceive / project** astrally; while projecting, initiative uses **Astral Reaction +15**.
- [ ] **Astral combat:** Sorcery attack, Charisma-based damage, resisted by Astral Body (Willpower).
- [ ] **Repercussion:** astral damage echoes onto the physical monitor.

- [ ] **Astral combat (p.147):** a projecting mage targets a spirit → Astral Attack
      (skill choice, Astral Pool) posts an exchange card; the spirit's owner clicks
      Defend → winner decided (ties to attacker), counterstrike if the spirit wins;
      the loser's Resist card rolls Willpower/Force/Body (dual beings: armor lowers
      the TN). A mundane target is refused. Karma buttons on the attack/defence tests
      are closed once decided. Ghoul (critters pack) has "Dual-natured" ticked and an
      Astral button.

- [ ] **Astral movement through walls (p.145)** (`sr2e.astral-walls` batch):
      - An astral-only token drags straight through an ordinary wall and a closed
        door, and its vision is still blocked by the wall.
      - The same character's physical token is stopped.
      - Wall config → "Astral barrier":
        - Living wall stops both tokens, and its doors open and close normally.
        - Ward / circle (drawn with movement None) stops only the astral token.
        - Barrier walls show green on the Walls layer for the GM.
      - Scene config → "Astral forms pass walls" set to Off: everything blocks again.
- [ ] **Projection leaves the body (p.146)** (`sr2e.astral-forms` batch):
      - With a GM connected, a player sets their linked character to Projecting.
        A translucent "(astral)" token appears on the body, and the body gets a
        violet ring.
      - Moving the form leaves the body behind.
      - Setting None removes the form.
      - If the body was moved meanwhile, the GM gets a whisper about the 6-hour search.
      - With no GM connected, the player gets a warning; the form appears once the
        GM logs in.

- [ ] **Fat bacteria zones (CSH p.103)** (`sr2e.fab` batch; server restart after
      updating, for the new behaviour type):
      - Add a "Fat bacteria zone" behaviour to a region.
      - In combat with the movement limit on, a projecting mage's form can't move
        more than Intelligence × 4 m inside the zone in one phase.
      - The HUD fast toggle lets it cross the open map, but the zone still charges
        normal speed.
      - The HUD Assense button rolls Sorcery or Conjuring, +4 inside the zone.
      - FAB-UV with UV on: select guards, then "Search for astral intruders" in
        the behaviour's sheet. The rolls are whispered to the GM; a spotted
        astral-only token appears for players and disappears when UV goes off.

## 10. Matrix (decking)
- [ ] On a decker (MPCP > 0) Matrix tab: set cyberdeck stats; load persona programs → persona attrs derive (capped at MPCP).
- [ ] **Jack In** → roll initiative shows **" — Matrix"** (1d6 + natural Reaction, +response; ignores wired/magic/VCR).
- [ ] **Matrix Attack** (decker w/ loaded Attack program, or IC) → Resist card → net fills the single 10-box Matrix track; 10 = crash.
- [ ] **Crash a persona** → decker dumped + **dump shock** (+2 all TNs; Shake Off = Willpower vs 4).
- [ ] **Host actor:** set Security Code + System Rating → readout shows successes-to-breach (Blue1/Green2/Orange3/Red4).
- [ ] **System Operation** (decker) → Computer test vs System Rating, beat the code; retries +2 TN; tally advances; **alert** escalates none→passive→active on the 1D6 roll.
- [ ] **IC:** Reaction Time = node-code base (Green5/Orange7/Red9) + Rating + 1d6 (also in the combat tracker); **alert** raises ratings +50%.
- [ ] **IC monitor (0.183.2):** any IC's sheet shows **/ 10** (not Rating × 2); a Rating 3 IC crashes at 10 boxes (p.179).
- [ ] **IC ↔ Host link:** set "Defends Host" → the IC's Code/alert sync from the host live; change the host's alert and the IC follows.
- [ ] **IC perception** ("Detect Intruder"): IC Rating vs target Masking; a success raises the alert.
- [ ] **IC deploy on active alert:** push a host to Active → GM whisper lists the defending IC (and adds their scene tokens to combat if a combat is running).

## 10a. Matrix — Virtual Realities 2.0 (`sr2e.vr2-core` batch)
Switch **Settings → Matrix ruleset → Virtual Realities 2.0** (clients reload). Switch back after.
- [ ] Host sheet shows Access/Control/Index/Files/Slave and Security Value; the core "successes to breach" note is gone.
- [ ] **System Operation → Logon to Host** with Deception loaded: TN = Access − Deception; the card shows the host's dice vs Detection Factor and the verdict; the decker's Matrix tab shows the tally.
- [ ] Buy a success with Karma on the decker's test: the card's verdict follows, the tally doesn't change. Reload: the tally is still the same.
- [ ] **Matrix Attack** with an Attack utility with no level: the dialog's level is saved to the program; its multiplier/size follow (L2 M3 S4 D5).
- [ ] A player decker resists the GM's IC: one result; the attack card closes for everyone; a second click does nothing.
- [ ] White IC hits a hot-deck decker: a Willpower overload test; failure = 1 Stun box.
- [ ] Jack out from the sheet (and from a jackpoint's HUD): "Graceful Logoff?" — *Jack out* posts a dump-shock card (staged Stun, no armour); *Graceful Logoff* doesn't. A cool deck / ICCM lowers it; a tortoise takes none.
- [ ] Persona programs over MPCP × 3: the warning shows.
- [ ] IC initiative in the tracker: (code)D6 + Rating; switch back to core: code base + Rating + 1D6.

### 10b. VR2.0 part 2 (`sr2e.vr2-part2` batch)
- [ ] Target an IC token and **Maneuver → Parry**; the IC's next attack on you shows +TN, then it's gone.
- [ ] **Evade** IC: its attack on you is refused until your tally rises by the turns shown; **Re-detect** clears a decker's lost sight.
- [ ] A player decker maneuvers against another player's decker: the **Oppose** card resolves once, on either device.
- [ ] **Improvise** 1 Bod + 2 Evasion: the persona shows the reduction; the attack dialog offers the improvised attack; after it, the points are back. Saving the sheet in between doesn't change your typed Bod.
- [ ] Armor wears after a hit; Shield prompt on resist; Medic repairs; Swap Memory restores.
- [ ] Acid crippler IC: Bod drops by 1 per 2 net, never below 1; it's gone after jacking out.
- [ ] Crash IC with a decker's attack: Suppress / Let it register (once); Release from the Matrix tab.
- [ ] Host sheaf: add steps; a System Test crossing a step whispers the GM; a passive/active step raises the alert.

### 10c. VR2.0 part 3: the rest of the IC (`sr2e.vr2-ic` batch; docs/archive/plans/PLAN-vr2-part3.md)
A GM must be online: the GM's client sequences every part-3 event.
- [ ] Jack in (sheet or jackpoint), then **jack out**: dump shock posts ONCE; jacking in again gives a fresh tally.
- [ ] Graceful Logoff from the leave dialog RUNS the System Test; only a success leaves without dump shock.
- [ ] While connected, switching to another deck is refused.
- [ ] A black IC hits: its attack closes to Karma; **Resist** rolls the icon (Bod) and the body (Body, or Willpower when non-lethal); both land once.
- [ ] With a black IC's hooks in, plain jack-out is refused; **Willpower** or **Pull the plug** opens the exit, the GM is told the IC makes one more attack; after it resolves the decker is out.
- [ ] A black kill (Physical full): the IC's MPCP shot posts, the deck's MPCP drops, no dump shock.
- [ ] Icon down (Matrix monitor full): every action but jacking out refuses, black IC rating +2.
- [ ] Blaster crashes the persona: dumped; the Blaster Test lowers the deck's MPCP (the Matrix tab shows "chip damage"); **New MPCP chip** (GM) clears it.
- [ ] Tar on a host: after a System Test with a utility, the GM gets "Tar strikes"; a win crashes that utility (Swap Memory brings it back); tar pit's corruption survives Swap Memory until **Reload** out of the Matrix.
- [ ] Trace IC: its attack card's **Start location cycle** shows turns; **Relocate** spoofs a turn, **Keep frozen** costs a Detection Factor point; at 0 the GM gets the Response Times card (and a trap's hidden IC).
- [ ] Data bomb: Defuse success → "defused"; a later success on the bombed target → "goes off" (an admitted auto-hit + the suppress choice).
- [ ] Worm: "infection test" from the System Test's GM card; deathworms add +2 TN; a new MPCP chip clears it.
- [ ] Host sheet **Start shutdown** / **Next turn**: the warning, then every decker on it is dumped; jacking in to it refuses until **Reset**.
- [ ] Psychotropic black IC: on the way out, the Willpower card; failing it adds the condition (cyberphobia: +rating on Computer tests and a test to jack in); **Recovery test** ends it.

### 10d. VR2.0 part 4a: optional IC (`sr2e.vr2-optional-ic` batch; docs/archive/plans/PLAN-vr2-part4.md)
2026-10-30: batch 7/7; with vr2-core, vr2-part2, vr2-ic, manipulation-damage, astral 67/67; full sr2e.** 723/726 (3 hidden-pane timeouts, pass on rerun).
- [ ] IC sheet (VR2): **Expert** −3…+3 and **Cascading** are editable only for proactive programs (killer, cripplers, blaster, sparky, rippers, black, trace).
- [ ] Expert Offense-2 on a Green-6 host: the IC's attack rolls 8 dice; a decker's hit on it is resisted with 4.
- [ ] Cascading killer on Green-6: two missed attacks → the third rolls 8 dice, never more; the sheet shows "Security Value +2/2"; **Reset** clears it; changing its rating also starts over.
- [ ] A cascading IC's hit that the decker fully resists (or Shields to 0) → the sheet shows "rating +1".
- [ ] Select two other IC tokens, **Form party IC with selected** on a third: +3 TN on their attacks, +3 TN for a decker to hit one; ticking **Area-effect utility** in the decker's attack dialog removes it. Over budget (ratings + options > 2 × SV, or > SV ÷ 2 members) is refused.
- [ ] Shield that cancels every attack success: no Matrix damage at all.
- [ ] A crippler on a connected decker: Resist waits for the GM's admission.

### 10e. VR2.0 part 4b: constructs and black-IC Shield (`sr2e.vr2-constructs` batch; docs/archive/plans/PLAN-vr2-part4b.md)
2026-10-30: batch 6/6 (real attack path); full sr2e.** 732/733 (sr2e.purchases timing flake, 16/16 on rerun).
- [ ] IC sheet: tick **Construct**, add programs (killer, black, tar…), set Threat. The capacity line and its problems update; the program/Cascading/Party controls hide.
- [ ] Attack from the construct: the dialog lists its attack programs; the roll is SV + Threat; the card names the program.
- [ ] A construct's black program holds a decker; crashing the construct (fill its monitor) releases the hold.
- [ ] After a decker's System Test with a utility, the GM card offers the construct's tar program; if it wins, only that program shows as crashed (dimmed row).
- [ ] A decker with Shield resisting a black IC: the Shield prompt comes first; cancelling every success → "Shield stops … black IC", no damage, no hold.

### 10f. VR2.0 part 5a: the utilities (`sr2e.vr2-utilities` batch; docs/archive/plans/PLAN-vr2-part5.md)
- [ ] Decker vs decker, both jacked in: the defender's Resist works (the GM's client admits the card).
- [ ] Black Hammer (Orange host → Serious): a hit locks the target; jacking out takes Willpower; the attacker
      gets ONE last attack (GM can Waive it from the whisper); a kill drops the link with NO MPCP shot. Killjoy: Stun.
- [ ] The attacker crashing (or jacking out) ends their lock; a later hit is a new lock.
- [ ] Track: a hit the target's Evasion doesn't match → "Track locks on" (10 ÷ net turns) on the Matrix tab;
      Relocate (vs the attacker's Sensor) kills it outright.
- [ ] Hog: drains the highest program at once and each Combat Turn, staying on it until it crashes; Purge on the
      Matrix tab unloads the program and the virus; Swap Memory loads it again.
- [ ] Slow vs a proactive IC in combat: Initiative −10 per lost action; at 0 it hangs (can't act); Suppress keeps it
      out of the next turns (Detection Factor −1, never "defeated", no tally); Release brings it back next turn.
- [ ] Steamroller: offered only against tar baby / tar pit, (Rating)D; tar can't strike it.
- [ ] Restore (program row ✨): repairs Bod/Evasion/Masking/Sensor damage, TN = the damaging program's rating.
- [ ] Evaluate: GM macro `macros/evaluate-decay.js` (or `game.sr2e.degradeEvaluate()`) takes ⌈1D6 ÷ 2⌉ off every
      evaluate program once; Resume on the card adds nothing; the program row's "−N" buys points back for Karma.

### 10g. VR2.0 part 5b: utility options and programming (`sr2e.vr2-options` batch, 13 tests; docs/archive/plans/PLAN-vr2-part5b.md)
2026-10-30: batch 10/10; full sr2e.** 754/754; Vitest 1428.
2026-11-03: +3 tests (team programming; one-shot Cloak/Lock-On; DINAB attack resisted to nothing → −1): batch 13/13.
2026-11-04: after Codex plan rounds 2–6 + code review rounds 1–3 (approved): batch 18/18; full sr2e.** 762/763 in one
run (vr2-optional-ic cascading timed out under load; 7/7 alone); Vitest 1434; lint clean.
Still manual only: a one-shot Camo spent by an IC trace hunt.
Setting **VR2.0 utility options** on (world, reload), Matrix ruleset VR2.0.
- [ ] Program sheet: Options section; Attack-6M with Skulk-4 shows size 300 (design 300 Mp) and 60,000¥; squeeze on an
      Attack is struck through ("not an option of this utility"); Limit without a target type is struck through.
- [ ] Buying an optioned program from a compendium charges the option price.
- [ ] Attack with Targeting: −2 TN. Penetration vs shield IC: no +2; vs shift IC: +4. Chaser vs shift: no +2; vs shield: +4.
- [ ] Penetration vs a decker with Shield loaded: no Shield prompt.
- [ ] Area-2 Attack with two IC targeted: the dialog lists the second one to tick; one Attack Test, two cards, each with
      its own TN (+2) and success count; the roll's Karma buttons say GM adjudication. Armor (IC armor or the persona's
      Armor utility) gets +2 more against it.
- [ ] Limit: IC program isn't offered against a decker.
- [ ] One-shot: fires once ("spent" on the row), a second attack doesn't offer it; Swap Memory reloads. A one-shot
      Camo spent by an IC trace hunt; a one-shot Cloak by your maneuver; a one-shot Lock-On by your Sensor test.
- [ ] Tar wins against a one-shot utility: every one-shot copy of it crashes; a copy loaded afterwards doesn't.
- [ ] Skulk-3 Attack crashes a Rating-4 IC: "Let it register (+1)".
- [ ] DINAB: "Run by DINAB" in the System Operation dialog and the attack dialog (Free Action, no pools/Karma);
      the row shows "DINAB n"; a lost System Test or a miss → n−1; all 1s → crashed; Swap Memory restores. In combat,
      the DINAB run and your own run of the same program in one phase: the second is refused.
- [ ] Squeeze: "compressed" on the row, not offered until Decompress (Complex Action); unload/reload → compressed again.
- [ ] Sensitive (manufacturer Mitsuhama) on a host whose Manufacturer is Fuchi: not usable there; on a Mitsuhama host: usable.
- [ ] Programming (</> on a program row): start → Computer (rating) test; Log days (tools / team bonuses) → the period
      freezes on the first log ("writing d/p" on the row); rating edits refused while writing; complete → usable.
      Black Hammer above ⌈Computer ÷ 2⌉ refused; a team over ⌊best ÷ 2⌋ members refused. Abandon (⊘) unlocks the design.
- [ ] Setting off: no Options section, no Area/DINAB in dialogs, sizes and prices as before.

## 10c. Map areas on Foundry v14 (v16 prep)
- [ ] On v14: a grenade blast, a shotgun spread, an area spell, Poltergeist, Ice Sheet and a ritual area each appear as a Region of the right shape; a player's own area is theirs to move or delete.
- [ ] "Clear blast areas" and the "Clear Templates (this scene)" macro remove them; on v13 the same actions still clear Measured Templates.
- [ ] A world with old templates opened on v14: smoke still raises the visibility TN; Ice Sheet still triggers its crossing card.

## 10d. A world moved to Foundry v14
- [x] On 14.369 with Calendaria 1.4.13 + 3ds-atlas (2026-12-19): all `sr2e.**` Quench, all 97 packs, 34 scenes, both Adventures, the healing note, Token Magic effects.
- [ ] Repeat on 14.371 or later before the table moves.
- [ ] After a world's migration every module is off: turn them back on, 3ds-atlas included, or Calendaria stops at load ("ATLAS is not defined").

## 11. Vehicles & rigging (core rules: docs/archive/plans/PLAN-vehicles-phase2.md Part 1; Quench `sr2e.vehicle-play`)
- [ ] Vehicle sheet: handling/speed/body/armor/condition; Vehicles tab shows cruising speed with km/h.
- [ ] **Control:** a player presses Control on a linked vehicle → "Driving"; a second player's character takes it →
      the first loses it. Remove (unlink) clears control.
- [ ] **Handling Test** (out of combat): Vehicle Operation Table rows change the TN; a jacked-in rigger controlling the
      vehicle gets −2/level, not otherwise. **Position / Crash** tests use terrain, never the rig bonus.
- [ ] **Position Test** with 2 Control Pool dice in combat: the card lists flee/pursue/fight outcomes; refresh the
      pools → still 2 short this round; next round → full.
- [ ] **Escape:** the dialog lists this round's Position cards; pick fleeing and pursuing.
- [ ] **Ramming:** player A rams player B's vehicle → B (on their own client) clicks Resist ram with Control Pool →
      the loser gets "Crash Test required"; clicking Resist ram again is refused. Ram an NPC vehicle: the GM rolls.
- [ ] **Crash Test due:** shoot a vehicle in combat for a Serious wound → one "Crash Test required" card (a second
      Serious hit in the same phase adds none); the driver clicks it; failing crashes it; each passenger clicks
      Resist (occupant): no Combat Pool offered, a second click refused.
- [ ] Destroy a vehicle with gunfire → it crashes on its own at its speed before the hit.
- [ ] **Hit:** a strong wall holds (occupants one level less), a weak one breaks (Crash Test due); a mana barrier with
      "rider exposed" gives the rider a no-armour button.
- [ ] **Moving Target:** target a vehicle token with a pistol on foot → Relative speed pre-picked from 5 vs its speed;
      firing a mounted weapon uses its vehicle's speed.
- [ ] **Damage vs vehicles:** armour mods count; a called Light shot hurts; a Flame Bomb catches a car → the car gets
      its own card and resists with no Power cut; a non-owner player who controls a GM vehicle can resist for it.
- [ ] **Command:** a drone with Pilot rolls its autopilot against the GM's TN.

### Rigger 2 vehicle ruleset (Part 2a; Quench `sr2e.vehicle-r2`)
- [ ] Settings → Vehicle ruleset → Rigger 2 → every client reloads. Without the Rigger 2 module the GM gets a notice.
- [ ] Vehicles tab: Drive, Stress, Speed Rating/max; "Combat (core)" opens Position/Crash only, labelled core rules.
- [ ] Drive as a rigger jacked into a rigger-adapted vehicle: Rigged mode −2/level and Control Pool; a datajack
      character on a vehicle with a Datajack Port: Datajack −1; push 2 dice on a Body 3 car → refused past 1 die.
- [ ] Fail a Driving Test, spend Karma, then Resolve: the Stress Test reads the Stress after the pushed dice; Resolve
      twice is refused; a system failure posts a Crash Test due card.
- [ ] A drone with Pilot (nobody controlling it): vehicle sheet → Drive (Pilot).
- [ ] Exceed speed (+1), GM Stress Test, overhaul (needs the facility box; floor 1 and the permanent part).
- [ ] Repair: quote → parts arrived → B/R test → take it back (hours left) → resume → finish clears the boxes.
- [ ] Finish an engine customization → a GM-whispered secret check; failure adds permanent Stress; Factory engine
      clears it. Workshop: add an engine customization level and save → one check; save again → none.
- [ ] Back to Core Rulebook: no Rigger 2 panel, the Handling Test is back; Stress values kept.

### Vehicles and magic (Part 3c; Quench `sr2e.vehicle-chase` → "Vehicles and magic"; unit `test/vehicle-combat-rules.test.mjs`)
- [ ] Rigger 2: a Force 6 combat spell (physical) at an Armor 5 car: the car resists with Body vs TN 4; a tie leaves it
      unhurt. A damaging manipulation of Power 6 at Armor 6: "No penetration".
- [ ] Target an occupant of a chase car with a mana bolt: the sight question; "Enclosed" refuses (nothing spent),
      "Limited windows" +4 (not again if the cover box is ticked); a damaging manipulation skips the question.
- [ ] Cast from a moving chase car (tight terrain, combat started) at someone outside: +6 on the TN breakdown; at a
      fellow passenger: nothing. Outside a chase: the dialog's "From a moving vehicle" adds it.
- [ ] Projecting from a moving chase car, switch back to physical: Intelligence (8); failing keeps you projecting.
      Not in a chase: asked whether the body is moving.

### Vehicle damage (Part 3b; Quench `sr2e.vehicle-chase` → "Damage"; unit `test/vehicle-combat-rules.test.mjs`)
- [ ] Rigger 2 on: shoot a Body 4 / Armor 6 car with a 10S rifle: the resist dialog says M, Body dice vs TN 4; an NPC
      driver's Professional Rating adds dice; a rigger's Control Pool is capped at their driving skill.
- [ ] A Light pistol does nothing; with APDS it does Light; an anti-vehicle rocket keeps its level against half armour.
- [ ] Called shot at a tire: the component prompt; with its own Body/Armor the vehicle is spared unless ticked; the card
      says destroyed at Moderate.
- [ ] Serious from one shot: a Crash Test card per hit (two hits in one phase → two cards); a jacked-in rigger also gets
      "Rigger feedback 6M"; destroying the vehicle with a shot → "crashes automatically" → Resist (vehicle).
- [ ] Crash Test → Apply the result → on a failure the card asks the vehicle to resist (300 m/CT → 30D); then the
      occupants card: each passenger resists once (seat belt question; APPS / crash cage noted); clicking twice warns.
      Reload the GM mid-way: the GM's pass finishes what was recorded.
- [ ] Ram (chase window, pursuit row) when within the rammer's Acceleration: the target resists the speed difference,
      the rammer less its Body × successes; both crews resist; each damaged vehicle gets a Crash Test. Out of range:
      refused with the reason; accelerate by twice the distance, then ram on the next action.
- [ ] Hit → a wall of 16 at 300 m/CT: stops and crashes (30D); a wall of 4: breaks through at 220 m/CT, 4S, restrained
      occupants unhurt. Mana barrier: passes through; an exposed rider resists as a wall. A pedestrian at 60: 6S for
      them (hardened armour: 6M), the car L.
- [ ] Shoot a passenger in a chase car: Power − max(Armor, Body), no Combat Pool; a Deadly result gives the car Light.
- [ ] Core ruleset: a Serious wound in combat still asks for ONE Crash Test per phase; a failed Crash Test now asks for
      the vehicle's resistance and then the occupants, each once.

### The chase (Part 3a; Quench `sr2e.vehicle-chase`; unit `test/vehicle-combat-rules.test.mjs`)
- [ ] Rigger 2 on, GM: combat tracker → **Chase** → Set up a chase. Add two vehicles with drivers and a pursuit
      (pursuer, quarry, distance). A vehicle sheet shows **Class** (Vehicle Points, p.42), derived when blank.
- [ ] Begin combat: each vehicle's row shows VP/TP/SP; its driver's owner gets **Driver Points**: an Open Test (keep the
      highest die, sixes re-rolled and added), Control Pool dice held for the turn; the Maneuver Score appears. A
      second click is refused. NPC drivers add their Professional Rating, no Control Pool.
- [ ] Accelerate/Brake (p.45): the dialog shows dice vs TN with every modifier; the card's **Apply to the chase**
      (after any Karma) changes the speed (max Speed Rating × 1.5); going above the Speed Rating marks the row and
      costs 1 Stress, once per turn.
- [ ] Position (+successes to next turn's Driver Points); Stop at… (Josie: 56 of 140 m, speed kept); Hide → the pursuit
      shows "hidden", the quarry's next Maneuver Score has the Escape Bonus; Relocate (an aboard character's
      Perception) restores contact. An NPC pursuer gives up after 5 Combat Turns.
- [ ] Next turn while a roll is unapplied: the turn waits ("Turn changing… waiting"); Cancel (or apply) → Resume → the
      turn ends, every distance changes by the speed difference, pools of drivers/passengers/pedestrians refresh once.
- [ ] Weapon damage lands on a vehicle between its action's dialog and Apply: the card says "not counted" (stale).
      Damage that cuts the Speed Rating below its speed: the row turns "above its Speed Rating", 1 Stress.
- [ ] A passenger with Initiative 17 in a car with Driver Points 11 (Blade, p.49): 🚫11 in the tracker; a shot in Phase
      17 is refused (the GM may override); the rigger jacked in is exempt; nobody fires before the DP are rolled.
- [ ] A manual driver's Initiative: natural Reaction + 1D6 (no wired reflexes); jacked in: the VCR's.
- [ ] Under Rigger 2 the Position Test is gone from the vehicle test dialog and the Escape button from the Vehicles tab;
      Ram and Crash stay core until Part 3b. Back to core: no Chase button.

### Maintenance overhead (Part 2b-2; Quench `sr2e.vehicle-r2` → "Maintenance overhead")
- [ ] Rigger 2 on, GM: Actors sidebar → **Month ends** → confirm. Each vehicle linked to a character gets the month:
      1% of its value (a 40,000¥ van → 400¥) + 10 per Stress taken that month. Click twice quickly: one month.
- [ ] Character Vehicles tab → **Overhead**: Middle Lifestyle → 200¥ credit; 2 Good Karma → −1,000¥; Pay → nuyen and
      Karma drop once, the month shows paid; the card itemises it.
- [ ] Leave a month unpaid and end the next: it's missed, +1 Stress. Pay only the missed month → refused; with the
      current month → paid. **Restore** → 1 Karma + Vehicle B/R (4); success → −1 Stress.
- [ ] Two players tick the same month and pay together: only one is charged.
- [ ] Repair card / installation card show the mechanic labour quote (Level 1 / 2 / 3).

### The rigger under Rigger 2 (Part 2b-1; Quench `sr2e.vehicle-r2` → "The rigger")
- [ ] VCR 3 + Move-by-Wire Level 1, Quickness 4, Intelligence 4: Control Pool 9 (core: 10); jacked in: Reaction 8, 3D6.
- [ ] Jacked in, no Gunnery, fire a vehicle weapon: no Combat Pool offered (defaulting); Gunnery 3: at most 3.
- [ ] Rigged Driving Test with no vehicle skill: the default is half the manual one (Reaction → Motorboat +2, not +4).
- [ ] A rigger with a deck in the Matrix: +1 on every test ("rigger decking"), Hacking Pool − VCR level; tick Decker
      datajack → both gone. VCR item with Reflex Trigger (set before installing; the box locks once installed):
      +13,000¥ / +0.2 Essence; "VCR switched off" → no rig, no pool, no penalty.
- [ ] Encephalon + a slotted Motorboat activesoft, no skillwires: brain icon; rigged Driving Test rolls the chip, manual defaults.
- [ ] Qualities: the quality sheet shows its Rule (a Rigger 2 copy already on a character shows it from its source);
      Vehicle Empathy checkbox on the Driving Test (−1 Handling; never a remote drone); Simsense Vertigo +1 TN and −1
      Initiative while rigging/decking/"Using simsense"; Computer Illiterate +1 on Computer/Electronics and rigged or
      datajack driving; Spike Resistance 4 → +2 Willpower on black IC / psychotropic / dump shock; Gremlins dice icon
      (GM only) → 2D6, a 2 states the tier; Bio-Rejection + VCR → warning on the Bio tab.
- [ ] Customization needing two B/R skills: pass one, fail the other → the card keeps the pass; the retry rolls only
      the failed skill at +1; fail both → an ordinary failure, no +1; raise the skill → the +1 is gone.
- [ ] **Gunnery:** fire a weapon mounted on a linked vehicle (Gunnery skill).
- [ ] **Rigging (VCR):** jacked-in initiative uses VCR bonuses only; Control Pool = natural Reaction + 2/level; installed VCR cyberware is authoritative.

## 12. Healing
- [ ] **Recover Stun:** Body+Willpower test heals a Stun level per interval.
- [ ] **Heal Physical (natural):** Body test vs the wound TN; Deadly requires medical attention.
- [ ] **First Aid:** medic's Biotech vs the First Aid TN (eased by patient Body); heals a level; magician patient +2.

## 13. Cyberware, foci, adept powers
- [ ] Install cyberware → **Essence** decreases automatically (auto-essence setting); Magic loss follows.
- [ ] VCR / Wired Reflexes / Smartlink apply their bonuses on the sheet.
- [ ] **Cybereyes (container cyberware, SR2 p.247):** add/remove module rows
      (Low-Light, Thermographic, Flare Comp, Camera, etc.) on the Cybereyes item
      sheet; capacity used/over updates; the first **0.5 Essence** of modules is
      free (no extra Essence) and only capacity **over** 0.5 adds to the eyes'
      effective Essence cost; module cost sums into the item cost.
- [ ] Toggle a module **active/inactive** — its combat TN modifier (if any) and
      capacity contribution update; `actualEssenceCost` rounds to 2 decimals and
      respects the grade multiplier.
- [ ] **Foci:** change Force → cost re-derives (Force × per-Force unit); bonding/active toggles.
- [ ] **Spell category foci (0.182.0):** drag a Spell Category Focus onto a full magician: Subtype is plain text, the
      magic tab says "⚠ no category chosen". Choose Combat, tick Bonded and Active: the Category select locks. Cast Mana
      Bolt: the dice tab offers the focus; cast Detect Enemies: it doesn't. Target the mage with an enemy Mana Bolt:
      Resist Spell offers the focus dice, the roll label says "+n focus (…)" and the focus shows them used. A world
      (unowned) focus: switching Subtype to category sets bonding to 3 × Force. Quench: sr2e.spell-foci,
      sr2e.combat-spells (automated).
- [ ] **Programs:** change Rating → Size and cost re-derive (Rating² × multiplier; cost = Size×100).
- [ ] **Adept powers:** Increased Reflexes / Combat Sense / Killing Hands etc. present and editable.

## 14. Compendia & item drops
- [ ] Rated templates are **single entries** (one Power Focus, one Commlink, one Attack program) — editable rating.
- [ ] Drag a rated template onto a sheet → it lands at the default rating (**known: no rating prompt — set it on the item sheet**; see the drop-rating proposal).
- [ ] Drop a weapon/armor/gear → appears with correct stats; icons render (no broken images).
- [ ] **Sell twice (phone + computer):** open the Sell confirm for one item on both devices, accept both → exactly **one** refund and **one** "sells" message.
- [ ] **Critters / Runners / Vehicles / IC** compendium actors import with their items intact and proper token art.

## 15. Other sheets
- [ ] **NPC sheet:** stat-block fields, skills, threat/professional rating.
- [ ] **NPC damage persists (0.93.1):** on an unlinked NPC token, type 5 in Physical, close the sheet, reopen from the TOKEN → still 5 and the wound marker shows. The sidebar actor stays at 0 (correct).
- [ ] **Spirit sheet:** services, powers, manifest attack, banish. Force and damage typed on the sheet survive a close/reopen.
- [ ] **IC sheet & Host sheet:** all fields save on blur; selectors disable correctly when an IC is host-linked.
- [ ] **Vehicle sheet:** linked-actor controls, vehicle weapons.

## 16. Settings, migrations, misc
- [ ] World settings: **Rule of Six**, **auto-Essence**, **confirm-delete**, **scene background** behave.
- [ ] **Interface Theme** (client setting): switching among Default / Terminal /
      Street Samurai / Decker / Mage / Rigger re-skins the sheets immediately
      (Default = unchanged); the choice is per-player and persists on reload. A
      client that previously had the old "Terminal Theme" toggle on comes up on
      the Terminal option.
- [ ] **Theme style** (client setting, 0.179.0): *Colours only* (default) looks exactly as before. *Full skin* with
      each of Default / Street Samurai / Decker / Mage / Rigger changes the fonts, the right sidebar, the chat log, the
      chat popout, the SR2E roll/item/power cards (failure, hit and exploded-hit dice; Karma buttons) and the sheet
      type (the character name stays large). Terminal looks the same in both styles. Reduced motion on: the Critical
      Glitch card does not flash. **Not skinned, by design:** Foundry's own windows and dialogs (settings, journal,
      compendium browser), the canvas HUD and scene controls, the phone companion, and cards with inline colours
      (some vehicle-play and Workshop cards).
- [ ] **Configure Settings → Shadowrun 2nd Edition** shows the settings under section headings, none loose and no
      "Other" section (a new setting with no section lands there: add it to `module/settings-sections.mjs`). Typing in
      the Filter box hides headings with no matching row. A player sees only the headings of their own settings.
      Save Changes still saves.
- [ ] Configurable **play-area background** applies.
- [ ] First-load welcome message + GM utility macros appear: **Award Karma**,
      **Refresh Karma Pool**, **Reset Condition Monitors** — each runs and does
      what it says on a selected/owned actor.
- [ ] Re-open the world after edits — no data loss; migrations run cleanly (GM console shows no migration errors).
- [ ] **Token-link migration:** an existing Character with an unlinked prototype
      token gets relinked by the 0.9.8 migration (spending Karma on a dragged
      token now updates the sidebar actor — see the recurring gotcha above).

## 17i. Implant blades (0.183.1)
- [ ] In a world from 0.183.0 with a character holding a Retractable Spur and Hand Razors: after the update, the spur
      reads (Str)M and both roll Unarmed Combat. A spur whose damage the GM had changed keeps the GM's value.
- [ ] Defend against a melee attack choosing the spur: the defense rolls Unarmed Combat; choosing a sword, Armed Combat.

## 17h. Fake papers (0.183.0)
- [ ] SR2E Gear has no Fake SIN or Fake License; a character who owned one still has it, with its picture.

## 17a. Contacts & Enemies (v0.13.0)
- [ ] Character sheet → **Contacts** tab shows two sections: **Contacts** (allies)
      and **Enemies**, each with its own count + add button.
- [ ] **Add Contact** creates an ally; **Add Enemy** (skull button) creates a
      contact that lands in the **Enemies** section (contactType=enemy).
- [ ] Type badges colour correctly: contact (muted), buddy (green), **Friend For
      Life** (gold/bold), follower (gold), **enemy** (red).
- [ ] Enemy rows: name is red, columns read **Animosity / Reach**, animosity pips
      are red (`.rating-pip.danger`).
- [ ] Open a contact item sheet → Type dropdown lists Contact / Buddy / **Friend
      For Life** / Follower / **Enemy**; changing to Enemy moves it to the Enemies
      section on the actor sheet.
- [ ] In creation, with two contacts, change one to **Friend For Life**: Resources spent rises by 10,000¥ (Companion
      p.62); add a third contact: 5,000¥ more.
- [ ] Import the **Contacts** compendium — the 6 enemy archetypes (Vengeful
      Ex-Employer, Rival Shadowrunner, Corp Security Chief, Gang Lieutenant,
      Bounty Hunter, Jilted Fixer) drop in as enemies.

## 17b. Pregens (v0.12.0)
- [ ] Sample Runners compendium now has **7**: import **Silk (Face)** and
      **Tiger (Physical Adept)** — sheets open, items intact, Tiger's adept
      powers + power points show on the magic tab.
- [ ] After the actor-sheet/sheet-actions split, every sheet action still fires
      (roll skill/weapon/spell, add/edit/delete item, tab switch, healing,
      team-karma) — the handlers moved files but behaviour is unchanged.

## 17c. Metamagic — Quickening (v0.14.0)
- [ ] An initiate (magic.initiateGrade ≥ 1) sustaining a spell sees an **∞**
      button on the spell row; clicking it spends Karma = the spell's Force from
      Good Karma and marks the spell **quickened** (∞ glows purple).
- [ ] A quickened spell **stops adding +2 to the sustain penalty** (the "Sustaining
      — +N TN" summary drops by 2), like a spell lock.
- [ ] A non-initiate clicking quicken gets the "not learned" warning; quickening
      with insufficient Good Karma is refused with a warning.
- [ ] Dropping a quickened spell clears the quickened state (Karma is not refunded).

## 17d. Blast / area-effect combat (v0.15.0)
- [ ] Fire an **Offensive Grenade** (or rocket/missile) at a targeted token: the
      damage card shows a **💥 Resolve Blast** button instead of the normal resist.
- [ ] Clicking it (as GM) drops a circular **MeasuredTemplate** at the target and
      posts a card with **one Impact-resist button per token in the radius**, each
      showing reduced Power for its distance (e.g. offensive 10S → 7S at 3 m, 4S
      at 6 m; nothing past 9 m).
- [ ] Each per-target button rolls **Body vs (Power − Impact armour)** and applies
      staged damage (attacker successes already baked into the level).
- [ ] **Defensive** grenades fall off twice as fast (−2/m); **Concussion** deals
      **Stun**.
- [ ] A custom weapon set to a Blast type on its item sheet behaves the same;
      blank = ordinary single-target weapon.

- [ ] **Aim at a point (p.96):** a grenade's dialog offers "Aim at: a point on the
      map" → click an empty spot → the launcher's Resolve Blast drops the template
      there (scatter permitting). Range is measured from your token (12.4 m at Str 4
      is Medium). With nothing targeted and no point, Resolve Blast asks for the point
      (Esc leaves it retryable).

## 17e. Compendium completeness & foldering (v0.20.x)
- [ ] **Weapons** compendium opens with category folders: **Firearms** (9
      sub-folders: Hold-Out → Shotguns), **Melee**, **Thrown**, **Projectile**
      (Bow + Light/Medium/Heavy Crossbow), **Heavy Weapons** (sub-folders Machine
      Guns / Assault Cannons / Launchers / Rockets & Missiles), **Grenades**.
- [ ] **Armor** values are correct — spot-check **Armor Clothing 3/0** (not 1/0),
      **Armor Vest 2/1 @ 200¥**; Vest with Plates, Partial/Full Heavy Armor,
      Helmet, leather, and the clothing tiers are present.
- [ ] **Gear** has the **Survival** folder and the runner gear (surveillance,
      countermeasures, security scanners) under **security**; rated items note
      the per-Rating cost.
- [ ] **Cyberware** folders: **Headware** (Communications / Eyes / Ears /
      Internals), **Bodyware** (Implant Weapons / Body Modification /
      Enhancements), **Cyberlimbs** (Arms / Legs / Torso). Eye Camera, Flare
      Compensation, Ingested-Toxin Filtration present.
- [ ] Drag any newly-added weapon/armor/gear/cyberware onto a character → stats
      intact, icon renders.

## 17f. Skillsofts (v0.21.x)
- [ ] **Configure:** add a skillsoft (Gear → Skillsofts **+**, or drag the
      compendium ActiveSoft/KnowSoft/LinguaSoft). On its item sheet set **Skill
      Type**, then **Quick Pick** a standard skill → Granted Skill + Linked
      Attribute fill in and the chip auto-names ("Firearms ActiveSoft"). Custom
      Knowledge/Language skills can still be typed.
- [ ] **Memory/cost auto-calc:** the item sheet and gear row show **Mp + ¥** from
      the Skill Memory Table — e.g. an **ActiveSoft Firearms rating 8 = 800 Mp,
      80,000¥**; rating 1 = 10 Mp, 1,000¥; a LinguaSoft uses the Language row.
- [ ] **Slot it** (⚡ on the gear row). The **Skillsofts header** tracks
      `ActiveSoft used/budget · Chips used/jacks · Mem used/capacity`.
- [ ] **New skill:** slotting a soft for a skill the character lacks adds a
      ⚡-badged, **rollable** entry on the Skills tab at the soft's rating.
- [ ] **Override:** slotting a soft for a skill they have **replaces** the native
      rating (RAW: natural ability lost while slotted); badge tooltip shows the
      suppressed native rating. Un-slotting restores it.
- [ ] **Skillwire budget (SR2E p.243):** ActiveSofts run at **full rating**, but
      the **sum** of running ActiveSoft ratings can't exceed the **Skillwire
      Rating**. A Rating-8 ActiveSoft on a Rating-1 Skillwire is **refused** when
      slotting; if already slotted it shows **red ⚠ / inert** and does NOT apply.
- [ ] **ActiveSoft with no Skillwires** is refused; **Know/LinguaSofts** are
      gated one-per-chipjack.

## 17g. Shotgun shot-round spread (v0.22.0)
- [ ] A shotgun (choke ≥ 2 on its item sheet — the three core shotguns ship with
      choke 3) shows a **Shot (spread)** checkbox in the attack dialog; other guns
      don't.
- [ ] Firing **without** the checkbox = a normal single-target hit (slug rounds).
- [ ] With **Shot (spread)** ticked and a token targeted: the attack TN drops by
      the spread steps at the target's range (⌊distance/choke⌋), shown in the roll
      breakdown, and a **🔫 Resolve Spread** card is posted instead of a resist.
- [ ] Clicking Resolve Spread (as GM) drops a **cone** template from the shooter
      toward the target and posts **one Impact (flechette) resist per token in the
      cone**, each with Power reduced by its distance steps and **+1 resistance die
      per target standing in front of it**; tokens past the effective range (Power 0)
      are omitted. **🧹 Clear spread cones** removes the templates.
- [ ] Smartlink gives shot rounds only **−1** TN (not −2).

## 17. Sheet styling / layout
- [ ] **Checkboxes align** with their labels across sheets (no staircase): the
      modules table, attribute/skill toggles, equipped flags, and any
      `.form-group` checkbox sit flush, normal-sized, not stretched.
- [ ] Inputs in `.form-group` still stretch to fill (the checkbox fix didn't
      collapse text/number fields).

---

## Cyberlimbs (docs/archive/plans/PLAN-cybertechnology-phase2.md)
- [ ] Drop a Cyberarm (Full) and a Cybertechnology Cyberhand: both typed automatically; set sides; a left arm + left hand shows an overlap.
- [ ] Attach an Increased Strength to "Cyberarm (left)"; uninstall the arm (option shows "isn't installed"), reinstall (attached again).
- [ ] Drag that option to another character: it arrives "— detached —".
- [ ] An NPC with cyberware shows the Cyberlimbs section; reassign and detach an option there.

## Cyberlimb rules (docs/archive/plans/PLAN-cybertechnology-phase3.md)
Automated: `test/limb-stats.test.mjs` (book examples) and Quench `sr2e.limbrules`.
- [ ] A Strength 6 character with one unenhanced cyberarm shows Strength 5 and the
      "Cyberlimbs (average of four limbs)" line in the attribute tooltip.
- [ ] A melee attack offers "lead with" each stronger limb; picking one raises the TN
      and the damage Power uses that limb's Strength.
- [ ] Mismatched arm Quickness shows a coordination row in a Firearms attack dialog
      and in a Quickness test's TN breakdown.
- [ ] Attaching a Quickness enhancement to an arm with a Strength enhancement ticks
      "+10%" and charges the difference; detaching refunds it.
- [ ] A spur set as a cyberlimb option and attached to a cyberarm shows 0 Essence.
- [ ] An NPC with cyberlimbs keeps its printed Strength.

## Cybereyes, bioware with cyberware, social (docs/archive/plans/PLAN-cybertechnology-phase3b.md)
Automated: `test/ware-rules.test.mjs` and Quench `sr2e.warerules`.
- [ ] A cybereye item shows Eyes (pair/single) and row Kind/Eye columns; a weapon and a
      camera in one eye show the ⚠ on the item and the gear row.
- [ ] Turn on "Cyberware social penalties": a character with 2.4 Essence of ware sees
      "Social: +2 TN" on the gear tab, a pre-ticked box in a Negotiation roll dialog, and a
      check button on each contact that posts the Contact Reactions Table.
- [ ] An adrenal pump's attribute tooltip reads "Adrenal Pump (60%)" with a cyberleg, a
      cyberhand and a cybertorso.

## Move-by-wire and reflex add-ons (docs/archive/plans/PLAN-cybertechnology-phase4.md)
Automated: `test/mbw-rules.test.mjs` and Quench `sr2e.mbw`.
- [ ] A character with move-by-wire shows the "Move-by-wire & reflexes" panel; Athletics
      rolls show "+N move-by-wire".
- [ ] Advance the clock past a test date: ONE whispered notice; "Roll the next due test"
      posts the result card; choosing TLE-x then a second button on the same card is refused.
- [ ] TLE-x episode on/off moves Initiative (the roll's notes say "−2 TLE-x episode").
- [ ] CCSS: the implant shows dysfunctional; treatment and recovery buttons work; voiding the
      result from Records restores it.
- [ ] With a reflex trigger installed, wired reflexes rows have a power toggle.

## Cyberware damage, repair, scarring (docs/archive/plans/PLAN-cybertechnology-phase5.md)
Automated: `test/cyberdamage-rules.test.mjs` and Quench `sr2e.cyberdamage`.
- [ ] Setting on: hit a character for 6+ physical boxes → ONE whispered card; Stun doesn't.
- [ ] Roll 2D6 → Choose the item and roll → the item shows ⚠ on the gear tab; "Repaired" in the
      Cyberware condition block clears it.
- [ ] Plating: Missed the bonder, then on a later wound tick "non-explosive or magic" and run the
      Degradation check; a loss lowers Body.
- [ ] Scarring check records a scar; its surgery link updates it.

## Cybermancy (docs/archive/plans/PLAN-cybertechnology-phase6.md)
Automated: `test/cym-rules.test.mjs` and Quench `sr2e.cybermancy`.
- [ ] Setting on, as GM: buy cyberware that takes a character below 0 Essence; the surgery
      dialog offers "Delta clinic: cybermancy authorized", and its preview names the survival TN.
- [ ] Tick it and Buy: nothing is charged; a whispered card offers "Roll the doctor's test".
      Success → Apply → the implant, an IMS and an automatic-medication system appear; nuyen
      drops once. Failure → Confirm death; the sheet says "Dead (cybermancy)"; Revive undoes it.
- [ ] The header shows the negative Essence; the gear tab's Cybermancy panel lists the
      consequences and the next refill and CDS test.
- [ ] Lost in the Details reads "TN 5+, IMS after 5"; with the Rigger 2 vehicle ruleset and a VCR installed it reads
      "TN 4+, IMS after 2 (rigger, Rigger 2 p.18)".
- [ ] Advance the clock 10 days: ONE refill notice; the panel lists it even after the card is deleted.
- [ ] A Charisma-linked roll dialog shows "Cybermancy +N; intentionally intimidating (none)".
- [ ] Heal a character in overflow: a Better Off Dead card appears; roll, spend Karma, Finalize.
- [ ] Setting off: the panel disappears and old card buttons refuse.

## Smoke test (5-minute sanity pass)
1. Import a Sample Runner; open the sheet; roll a skill.
2. Fire a weapon at a targeted token; resist the damage.
3. Cast a combat spell; resist it.
4. Jack a decker into the Matrix; run one System Operation against a Host.
5. Re-open the world; confirm everything's still there.

If those five all work, the core loop is healthy.

## 18. Shopping, payouts & integrations (v0.26.0)
- [ ] Cybersurgery (docs/archive/plans/PLAN-cybersurgery-grades.md): drop cyberware on an in-play character: the Buy dialog shows the surgeon's TN and the procedure; 0 successes → +15% Essence, the fee and the wound land, and a card is posted. In chargen, or for an uninstalled spare: no surgery section.
- [ ] Finish character creation: the Starting money dialog (unspent Resources ÷ 10 + 3D6 × 1,000¥); Roll sets nuyen and posts the 3D6.
- [ ] Delta grade: ×10 price, ×.5 Essence. Secondhand bioware: the discount label follows the input; editing the discount on the item re-prices it.
- [ ] **Street pricing:** set a Street Index ≠ 1 on a gear item → the item sheet
      and gear tab show the street price with the list price alongside.
- [ ] **Auto-charge:** drop a costed item on a character → nuyen drops by the
      street price and a notification reports the purchase; with insufficient
      funds the item is added UNPAID with a warning. Toggle via the
      "Auto-charge purchases" world setting.
- [ ] **Sell-back:** the coins button on gear/cyberware rows refunds what was
      paid (or the current street price) after a confirm, and posts to chat.
- [ ] **Installed cyberware** rows are green/labelled "Installed"; uninstalled
      rows are dimmed.
- [ ] **Award Nuyen** (both macros open one dialog): selected characters start
      ticked (none selected: the players' assigned characters). Typing the payout
      splits it live; typing a runner's amount fixes it (↺ undoes) and the rest
      re-split; the summary shows what goes to the communal pot; typed amounts over
      the payout disable Pay Out. "Add the communal pot" folds it in; the chat card
      lists each share.
- [ ] **Dice So Nice:** with DSN enabled, "SR2E — Matrix Neon" and "SR2E —
      Street Chrome" appear under Dice Configuration.
- [ ] **Token Magic FX:** with TMFX enabled and a token targeted, ranged
      attacks/spells flash the configured preset on the target (defaults
      shockwave/electric); sound plays when a path is set in settings.
- [ ] **Conc/Spec rolls:** clicking a skill's (Concentration) or [Specialization]
      tag rolls that rating; the attack dialog's "Skill used" select works and
      the chat card notes the variant.


## Mobile companion (a phone or tablet, plus a computer, same player login)
- [ ] **Entering:** log in on a phone. After one automatic reload the companion
      screen shows the character's name and portrait; there is no map, no desktop
      interface, no "requires 1024 × 768" banner and no floating panels from other
      modules.
- [ ] **Two devices:** the same player stays logged in on their computer with the
      map working normally.
- [ ] **Which character:** a player with one character goes straight in; with
      several, a picker appears, and "Switch character" reopens it.
- [ ] **Leaving:** "Open full Foundry on this device" reloads into the normal
      interface with the map back. A phone that had "Disable Game Canvas" on before
      gets that value back.
- [ ] **The character screen** (`sr2e.companion` batch): Status, Skills, Combat and
      Chat tabs along the bottom, plus Magic for an Awakened character.
      - The + / − buttons change the monitors, and the computer's sheet follows.
      - Tapping an attribute or skill opens the roll dialog, sized to the phone; the
        card appears in the Chat tab and on the computer.
      - Tapping a weapon opens the attack dialog; firing spends ammo; Reload works.
      - Tapping a spell opens the cast dialog; Sustain / Drop toggles.
      - Karma buttons on a card in the Chat tab work.
      - A tablet shows two columns.
- [ ] **Targets across devices** (phone and computer, same player):
      - The phone's Combat tab lists the other tokens on the character's scene with
        distances, and no hidden tokens.
      - Tapping one on the phone puts the reticle on it on the computer's map (and
        on the GM's).
      - Targeting a token on the computer marks it on the phone.
      - An attack from the phone names the target, with the range pre-selected, and
        the damage card is addressed to the target.
- [ ] **Needs a map** (phone only):
      - A grenade's attack dialog offers no "point on the map"; with no target it
        warns and keeps its ammo. With a target, it fires and the GM resolves the
        blast on the map.
      - An area spell warns that it's placed from a device with the map, with no
        drain taken.
      - Conjuring creates and binds the spirit and says to place its token from the
        map device.
- [ ] **Joining from a phone while the computer is logged in** (`sr2e.companion-join` batch):
      - Computer: Settings sidebar → **Open on phone** shows a QR code and link. On
        `localhost` it warns; type the LAN address and the QR changes.
      - Phone: scan → "Sign in as <name>" → password (or blank) → the companion opens.
        The computer stays logged in and online.
      - A wrong password says "Wrong password." and the form works again.
      - "Open full Foundry on this device" on the phone sticks after a reload.
      - Log out on the phone: the computer stays online, and reloads without signing in.
      - **On Foundry V14:** the dialog's QR opens Foundry's own join page and the hint
        explains the separate phone user ("<name> (phone)", Owner on the character).
        Join as that user on the phone; the companion opens.
- [ ] **Targets under pressure:** tap two tokens quickly on the phone; both are
      targeted on the computer. Target on the computer right after a phone pick;
      the phone shows it.
- [ ] **Desktops are untouched:** a narrow desktop browser window stays desktop.
- [ ] **Address override:** `?companion=1` forces it on a desktop; `?companion=auto`
      returns to automatic.

### Phone join on Foundry v14 (a player; a computer + a phone)
- [ ] Settings → Open on phone: the QR opens `…/game?companion=1`; the phone shows Foundry's join page with your name greyed.
- [ ] Let my phone in: a modal countdown; your name lights up on the phone; sign in → the phone opens the companion.
- [ ] I'm in: the computer reloads, signed in as you; a target picked on either device shows on the other.
- [ ] Let the countdown run out: the computer reloads anyway; your name greys again on the phone (repeat the steps).
- [ ] With Foundry open for you in a second tab, your name stays grey (the dialog says why).
- [ ] A phone already signed in as someone else opens that account (sign out there, scan again).
- [ ] A GM gets the separate-phone-user text, and no Let my phone in.
- [ ] Two devices, one dose (docs/archive/plans/PLAN-same-user-writers.md): take a second Kamikaze dose (overuse) on the computer; one dose card and one Light Stun, on both devices.
- [ ] Close the computer's tab during a dose (or stub a step to fail): the phone's sheet lists it under Unfinished doses; after 2 minutes the GM's open sheet shows Force finish without a refresh; it lands once.

## VR2.0 Decoy, Null Operation, Scan Icon (`sr2e.vr2-decoy` batch)
- [ ] Decker (Mirrors loaded): System Operation → Decoy → a success card says the decoy's strength.
- [ ] GM: a killer IC attacks the decker → a 1D6 roll; at or below the strength the card says the decoy drew it, and
      only **Hit the decoy** resolves it (the decker's Resist is refused); the decoy's damage adds up; at 10 it's gone.
      Above it, a normal attack on the decker.
- [ ] Trace IC: no decoy roll. A second Decoy success replaces the first; the decker logging on to another host ends it.
- [ ] Null Operation with a 7-minute wait → Security Value +2 on the card; GM with *Roll it secretly* → the player
      sees nothing, the tally still rises.
- [ ] Scan Icon on a targeted decker → a card only the decker and GM see; **Choose a fact** shows only the picks, never
      more than the successes; after the target logs on elsewhere, no more picks.

## Matrix jackpoints (two clients: a GM and a player login)
- [ ] GM: draw a Region over a terminal, add the **Matrix jackpoint** behaviour pointing
      at an entry Region on a separate Matrix scene; the player can view that scene
      (Limited). Place NO persona.
- [ ] Player: move the decker into the region → the HUD shows **Jack in: <name>**; outside
      it, no button.
- [ ] Player clicks it → a persona token appears inside the entry area (the Matrix icon if
      set, else the token image), and only the PLAYER's screen moves to the Matrix scene,
      centred on it; the GM and a second player stay put. The body shows a cyan outline.
      Two deckers jacking in get separate squares. (`sr2e.persona-tokens` batch.)
- [ ] GM logged out: the player jacks in → the view still switches, with a notice; the GM
      logs in → the persona appears and the player's view jumps to it once.
- [ ] Persona HUD as the GM: **Keep this persona** (pin) → after jack-out it stays. A
      hand-placed persona (astronaut button) is used instead of a new one and stays.
- [ ] Player reloads → back on the Matrix scene. Player navigates back to meat space
      by hand → stays there.
- [ ] Jack out (persona HUD) → the player's screen returns, the outline and the persona go.
      Repeat with the sheet toggle, and with a dump (crash the persona with IC); under
      VR2.0 too.
- [ ] GM disables the jackpoint mid-session → the player returns.
- [ ] The sheet's plain Jack In on a character with no jackpoint → Matrix mode on, no
      screen change.

## Combat sounds (`sr2e.combat-sounds` batch)
- [ ] Two clients: fire an SMG on full auto on one; both hear one burst, once.
- [ ] A rifle shot, a 3-round burst, and a burst on a 1-round clip sound like a shot,
      a burst and a shot.
- [ ] An empty gun clicks for the shooter only, and nothing fires.
- [ ] A Karma reroll on the attack card plays nothing more.
- [ ] A spell plays its category's sound once; its drain test is silent.
- [ ] A grenade: the throw, then the blast when Resolve Blast succeeds; cancelling the
      point placement keeps the throw's sound and plays no blast. Smoke hisses.
- [ ] A whispered or blind roll is silent for players who can't see it.
- [ ] Combat sounds off: silence, even with an override set. An override set: gun
      attacks play it, bows and swords don't.
- [ ] The Environment volume slider controls the level.

## Localized roll labels (0.116.1)
- `npm test`: `test/roll-labels.test.mjs` fails if code asks for an `SR2E.RollLabel.*` key
  missing from `lang/en.json`.
- Live: roll a net escape, a conjuring, a vehicle crash and a VR2.0 Matrix attack; each
  card's label reads as before (no raw `SR2E.RollLabel.` text).

## 0.116.2 checks
- Core compendium **Cybereyes**: no module rows; Essence .2 on a fresh drop.
- Shadowtech **Import history**: the Substances row shows the item's name.
- `sr2e.movement` hooks finish inside their 15 s budget; no "Quench Movement" scenes left.

## Money queue and eye accessories (0.117.0; docs/archive/plans/PLAN-money-queue-and-eye-accessories.md)
- Quench `sr2e.money-queue` and `sr2e.eye-accessory-drop` (delayed/failing writes are stubbed).
- Live: drag Low-Light Vision from the Cyberware compendium onto a Cybereyes row on the Gear
  tab → a row in the eye, 3,750¥ charged, Essence unchanged; the row's × refunds it.
- Live: the header shows nuyen read-only with separators (12,345,678); its pen button adds/subtracts
  or sets it, against the live balance (verified 2026-11-03: −1,200 applied; money-queue 14/14,
  sheets/persistence/sheet-save 12/12).
- Live: Good Karma's header pen works the same (verified 2026-11-03: 37 + 5 → 42, Total Earned
  untouched; money-queue + sheets + persistence + sheet-save 27/27). Below 0 is refused.

## GitHub #19–#22 (0.117.0)
- #19: a Knowledge skill at 4 in creation raises Skills spent by 4; a language marked
  "Native language" costs nothing.
- #20: Sum-to-10 — set two categories to B: no swap; the total shows, valid when ≤ 10.
- #21: Knowledge "+" and Language "+" create the skill in that section (Intelligence).
- #22: Equip a cyberdeck on the Gear tab → MPCP etc. on the Matrix tab follow it.

## Reaction rollable (0.117.1)
- Click Reaction (character sheet), R (NPC sheet), Reaction (phone companion) → a Reaction Test card.

## Area preview (0.117.2)
- Quench `sr2e.area-preview` (which tokens count as inside).
- Live: cast an area spell with "a point" as the centre → an orange circle of Magic ± the
  change follows the cursor, caught tokens ringed, label "N m radius · K tokens"; Esc
  cancels with nothing left drawn and no main menu.

## Phone companion sound (0.117.3)
- Open the companion on a phone: its volumes go to 0 (the computer's don't change); Status →
  "Sound on this phone" turns them back to what they were and off again; "Open full Foundry
  on this device" restores them.

## NPC Essence above 6 (docs/archive/plans/PLAN-npc-essence.md)
- [ ] Quench batch `sr2e.npc-essence` passes (7 tests).
- [ ] An NPC sheet: type 9 in Essence → saved; clear it → still 9; type −1 → warned, still 9.
- [ ] Paranormal Animals' Nosferatu imports from its compendium with Essence 7.
- [ ] A Heal spell on an Essence-12 critter suggests TN 2.

## The security rigger (Rigger 2 p.77–80, Part 5d)
- [ ] Quench `sr2e.r2-advanced` passes (41 tests, incl. CCSS, access, rigger combat, decking, Part 6b).
- [ ] After a server restart, create a CCSS item; its deck panel opens from the item; components accept devices.
- [ ] Two players: an intruder's deck panel lists the CCSS; tap → (decrypt) → protocols (GM marks) → Engage; each side
      sees Attack/Defend/Resist only on its own action; disengaging hands over control.

## Treating the wounded (docs/archive/plans/PLAN-treatment.md, 0.173.0)
- [ ] Quench `sr2e.treatment` passes (9 tests); `sr2e.healing-guards`, `sr2e.healing-clock`, `sr2e.magical-healing`,
      `sr2e.permanent-damage`, `sr2e.karma-pool`, `sr2e.damage-karma` still pass.
- [ ] Two players: player A's medic **Treat…** player B's runner (A does not own it): roll, Apply → B's wound drops a
      level; the card reads Applied.
- [ ] B clicks **Ask for treatment**; A clicks **Treat** on the card: the dialog opens with B preselected.
- [ ] A medkit whose supplies ran out shows "Supplies: 1 used up" and **Restock** with Medkit Supplies in the gear.

## NPC Threat Ratings (docs/archive/plans/PLAN-npc-threat.md, 0.172.0)
- [ ] Quench batch `sr2e.npc-threat` passes (8 tests); `sr2e.npc-derived` and `sr2e.npc-essence` still pass.
- [ ] An NPC sheet: tick "Roll Threat dice" with Threat Rating 3 → the Combat Pool line reads "not used — Threat Rating 3".
- [ ] That NPC fires a gun: no Combat Pool spinner; the card shows "+3 Threat".
- [ ] Untick it: the Combat Pool is back, full.

## Spirit attack Power and group totem bonuses (docs/archive/plans/PLAN-ancestor-spirit.md)
- [ ] Quench batch `sr2e.spirit-attack-power` passes (4 tests).
- [ ] A Rat shaman conjuring a city spirit: the card shows +2 totem dice on Conjuring and Drain.
- [ ] A spirit sheet's Attack tooltip matches what the attack rolls (earth: Reaction dice, (F)S).
- [ ] Startup (with Cyberpirates): save a Force-4 ancestor spirit, reload, read it before any update → B6 Q4 S5 R4, ×3, Strength-power M Stun (2026-10-29: passed).

## Second-hand cyberware (docs/archive/plans/PLAN-secondhand-cyberware.md)
- [ ] Quench batch `sr2e.secondhand-cyberware` passes (12 tests; 2026-10-29: passed).
- [ ] Buy dialog: the Second-hand box hides when Delta is picked; second-hand alpha costs ×1.5 street.
- [ ] Item sheet: *Resistance Test* → TN prompt → 5 dice; the card's reroll button reads 2 Karma per die.
- [ ] GM presses *It fails* on a 0-success card → the item shows FAILED, its bonuses drop, Essence unchanged;
  a player can't untick FAILED; selling it offers 0¥.
- [ ] A second-hand item can't be fitted into a cybereye as an accessory row.

## Shapeshifters (docs/archive/plans/PLAN-shapeshifters.md)
- [ ] Quench batch `sr2e.shapeshifters` passes (21 tests; 2026-10-29: 21 passed; full sr2e.** 720/720).
- [ ] Drop the Companion's Shapeshifter (Bear) on a new character: header shows Species Bear, human form;
  priority panel uses the Shapeshifter table and warns until Race is A.
- [ ] Shift to animal: Body/Strength up, worn armor drops out, a pistol can't be fired, a weapon with Form
  `animal` can; Negotiation is refused. With an installed datajack, shifting uninstalls it (chat card).
- [ ] In combat: damage the animal, advance a round → the regeneration whisper; rewind and replay → nothing.
- [ ] Fill the Physical monitor in animal form → GM death card; *Roll 1D6* resolves it; the header shows it.
- [ ] Resist a hit from a weapon with Material `silver`: the dialog's silver box is pre-ticked; Power +2, one
  level higher.
- [ ] NPC: add a form, set its stats, switch to it → the stat block shows the form and its inputs lock; switch
  back restores the printed block.
- [ ] Not covered yet: a non-GM player trying to install cyberware on a human-form shapeshifter (refused).
- [ ] (0.125.1) Drag the core Shapeshifter from Critters, shift to Wolf form: B7 Q6 S6 R5, 2D6; the Unarmed
  Strike row reads "(other form)" and is refused; Natural Attack (Wolf) 8M rolls. Bear form shows armor 2/2 with
  no "worn" difference. Printed form brings back B5 and the Unarmed Strike (Quench test covers this).
- [ ] (0.125.1) Defend in melee as a wolf-form NPC shapeshifter: no "Unarmed" option; open the dialog in
  human form, shift, then roll: warned, no roll.

## In-Foundry How-To Guides (tools/gen-guides.mjs)
- `npm run gen-guides && npm run build-packs guides`: "How-To Guides" in SR2E Player Guides has one page per wiki
  How-To-Guides section; images and GIFs load from systems/sr2e/assets/guides (verified 2026-11-03: 5 pages, the
  jackpoint GIF plays); wiki links open the GitHub wiki.

## VR2.0 grid topology (`sr2e.vr2-grids` batch; docs/archive/plans/PLAN-vr2-part7-grids.md 7a)
- [ ] Settings → VR2.0 grid topology on: the GM gets a chat list of any jackpoint whose wiring doesn't fit its kind.
- [ ] Actors directory → **New grid** → Rhine-Ruhr › Essen (LTG): both the RTG and the LTG are created with the
      table's ratings, the LTG under the RTG.
- [ ] A host's Grid section: attach it to the LTG. Link a second-tier host to it. *Reachable from here* lists them.
- [ ] Jack in (sheet): the Matrix tab says *At the jackpoint*. The System Operation dialog offers only Logon to LTG.
- [ ] Logon to LTG fails: still at the jackpoint, and a chat roll says how long the grid remembers. It succeeds:
      *On Essen*.
- [ ] From the LTG: Logon to Host (attached host), then the second-tier host. **Disconnect to grid** is shown only on
      the attached host.
- [ ] LTG → RTG → another LTG: the tally carries; the RTG sheet's tally list shows the decker.
- [ ] Console jackpoint: the logon card says Access is halved, and the Security Value is halved too.
- [ ] Locate Access Node success: the GM's **Reveal an address…** makes an unlisted host reachable.
- [ ] Jack out at the jackpoint: no dump shock. Topology off: any host, any operation, as before.
- [ ] 7b: trace IC on an LTG hits the decker; move LTG → RTG → another LTG: still hunting. Log on to a host: the
      GM's card says it loses interest.
- [ ] 7b: a jackpoint wired to an LTG; a trace from that RTG completes: **Dump the decker (GM)** dumps them, with dump
      shock. A trace from another RTG has no button.
- [ ] 7b: a hub with a second-tier host: refused until Analyze Subsystem (Access, or the hub's *Connections hidden
      in*) succeeds. With the hub's trace running, the logon card shows its +TN, and on success the trace crashes.
- [ ] 7b: Redirect Datatrail twice on one LTG: only one redirect counts. The card's Detection Factor notes the
      jackpoint's trace modifier.
- [ ] 7c: New grid → Create satellite (Orange-Average): a GM-whispered roll, and a satellite host.
- [ ] 7c: a satellite-uplink jackpoint, deck without Satlink: Logon to LTG isn't offered. Tick Satlink: **Locate
      satellite** appears; a success locks on, then Logon to LTG onto that satellite. Initiative shows "satlink lag −2".
- [ ] 7c: from the satellite, Logon to RTG (any RTG): the satellite's tally carries into the RTG.
- [ ] 7c: a trace completing over the satlink: the card says satellite uplink, with no response table and no Dump
      button.

## VR2.0 frames (`sr2e.vr2-frames` batch; docs/archive/plans/PLAN-vr2-part6-frames.md 6a-1, 6a-2a, 6a-2b, 6a-2c, 6b, 6c)
- [ ] New program → Frame core *Smart*, rating 6, Bod 2 / Evasion 2 / Masking 1 / Sensor 1, DINAB-4: size (6 + 4)² × 3
      = 300 Mp. Without DINAB the sheet lists the problem and programming refuses.
- [ ] Write it (the code button), then **Load programs…**: pick two programs over the capacity → refused; within it →
      a loading task (Loading Rating, base time on the chat card); log the days → "loaded" with the copies listed.
- [ ] Edit a source program: the core's load is unchanged. Change the core's Bod: "not written", and the load is void
      until it's written and loaded again.
- [ ] A core can't be ticked as a loaded utility (no power toggle on its row).
- [ ] 6a-2a (server restarted): on a host, Upload frame on a written, loaded core → a card with the time and
      *Upload finished (GM)* → a Frame actor with the core's name, its programs listed and locked, and a token
      beside the persona if there is one.
- [ ] Log on to another host: a dumb frame is gone (chat says why); a smart one stays.
- [ ] Attack a frame with IC: it resists with Bod (+ Armor); at 10 boxes it crashes and its token goes.
- [ ] Scan Icon on a frame; Locate Frame on its host lists smart frames for the GM.
- [ ] 6a-2b: on the frame's host, **Command…** on a dumb frame with an Analyze copy → Locate IC: the card says "through
      <frame>", rolls your Computer against the frame's Analyze, and the host's successes land on YOUR tally.
- [ ] Command an operation the frame has no utility for, or Graceful Logoff: not offered / refused. A smart frame has
      no Command button.
- [ ] A frame with an Attack copy: Command → Attack on an IC; the card's attacker is the frame, "a command from <you>".
- [ ] A frame with Mirrors: Command → Decoy (success). The row says *decoy frame*. A killer IC attacking you (GM rolls)
      goes after the frame. Run a Null Operation: still covered. Run any other operation yourself: chat says the decoy
      frame no longer covers you, and the next IC attack hits you.
- [ ] A dumb core with DINAB: Command with *Run by the core's DINAB*: no pools; a failure shows DINAB 1 of 2 on the
      frame's sheet.
- [ ] A crippler (Acid) on a frame: resist from the frame's sheet token; the sheet shows "Bod 1 of 3".
- [ ] Command → Set an event trigger with Sensor under half the Security Value: refused. With enough: listed on the
      frame's sheet; the GM's **Fire** whispers "<frame> reports: …" to you while you're on the host.
- [ ] 6a-2c: upload a SMART frame: its sheet shows its own tally and **Act…**. Act → an operation: the card says "A smart
      frame acting on its own", rolls its DINAB dice, and the frame's tally rises (yours doesn't).
- [ ] Jack out: the smart frame stays; Act still works.
- [ ] **Order…** from another host: refused; on its host: the order shows on the frame's sheet.
- [ ] Start a combat with your decker in it: the smart frame joins with Core + 1D6 (+1 per point). Remove it: it stays out.
- [ ] Trace IC targeting a smart frame: refused (no jackpoint).
- [ ] 6b (VR2.0 Matrix on): Actor Directory → **New SK**, a preset, its native host: the SK sheet shows MPCP, pool, "On <host>".
- [ ] **Allocate…** Attack-6, Armor-3, Initiative 3: items listed; Initiative MPCP + 3D6. Black Hammer-7 on a 12 pool: refused.
- [ ] Allocate Medic-3, then lower it: refused until it's been home and repaired.
- [ ] **Act…** an operation: MPCP dice; its tally rises. **Graceful Logoff** → "Between hosts"; **Logon to Host…** another
      host: on it, with that host's tally.
- [ ] Damage it, then Logon to its native host: no test, repaired. **Regenerate** there heals boxes.
- [ ] Ten boxes: its token goes; the actor stays, crashed.
- [ ] 6c: on a host, **Command set…** with a Slave task: the decker's Matrix tab lists it with **Test**; roll, then
      **Settle step**: "loaded", undetected for 24 ÷ the host's successes hours; the host sheet shows the countdown.
- [ ] **New command-set program**: a 1D6 × 20 Mp program with no load toggle. Command set… from it: an upload card;
      **Upload finished (GM)** → the set opens with Control first.
- [ ] Leave the host before settling: Settle step is refused. GM: Executed / Purged / Cancel / Change tests on the host sheet.

## VR2.0 program upgrading (`sr2e.vr2-options` batch; docs/archive/plans/PLAN-vr2-upgrading.md)
- [ ] Matrix ruleset VR2.0. Browse R2 on the Matrix tab → **↑** → new rating 4 → Next → Roll: the card says base time
      24 days (32 − 8) ÷ successes, TN 4. The row shows *upgrading to 4* and Browse still works (Browse a host).
- [ ] While upgrading, change its rating on the sheet → refused; tick *Object code only* → refused.
- [ ] Log days with the code button until done → *is upgraded* card; the rating becomes 4 (GM client); nuyen unchanged.
- [ ] Utility options on: an Attack-4M → ↑ → tick Limit (target IC) → base time 0 → the next code-button click
      completes it with no days asked.
- [ ] A program with *Object code only* ticked: ↑ → "needs the source code". Its price on the sheet is 75%.
- [ ] A bought program (paid): tick *Object code only* → 25% refunded; add an option on the sheet → the difference
      is charged.

## Vehicles (`sr2e.vehicles` batch; docs/archive/plans/PLAN-vehicle-builder.md)
- [ ] A vehicle with Cargo 6 / Load 70, add a Ring Mount (1 CF, 25 kg) and an Electronics Port (0.5 CF): the sheet
      shows "→ 4.5 free" and "→ 45 free". Delete the port: 5 free.
- [ ] Off-road Handling, Stall and the *More* fields (entry, fuel, economy, L/T, setup, Availability, Street Index,
      Design Points, other features) save and reload.
- [ ] **Workshop** (Actors sidebar → Vehicle Workshop, Rigger 2 module on): Sports Car + gasoline plant, Smart
      materials, Speed and Acceleration "max", Load +100, Handling +1 (then + is disabled at the floor), mods Nitrous 6,
      Datajack Port, Sensors 2, Rigger Adaptation, Crash Cage, Unusual Mark-Up 1 → 1,214 DP, 303,500¥, Handling 2/7.
- [ ] Add Drive-by-Wire 1: a "+10%" box appears; split 6 Acceleration / 4 Speed; a split not adding up to 10 is a
      problem in the summary. Turbocharging 1 shows "Speed 270 → 285" in the options step and "max" still buys 270.
- [ ] Armor 2 in design: Review shows Armor 2; after saving, the sheet shows Armor 2 (not 4).
- [ ] **Mounts and Mark-Up (0.180.0):** add a Fixed Mount in design with no multiplier → "takes the security- or
      military-grade Mark-Up multiplier" (p.131), Save disabled; set Security 2 → gone, price doubles. The same mount
      added later as a customization never asks.
- [ ] **Missile mounts (0.180.0, Rigger 2 0.13.0):** an Americar design (security) with an External Missile/Rocket
      Mount and two Anti-Vehicle Missiles imported from the chargen app: Review shows "Sig N → N−1" (tooltip: with its
      external missile/rocket mounts), the sheet's Signature is N−1 after a reload; launch one missile in a chase → its Load is freed. A
      civilian design with the mount → "must also have roll bars". A third missile on a Body 2 car → over Body.
- [ ] Open a saved design, change a design mod's rating on the vehicle sheet, save the Workshop: it warns and takes
      the sheet's value; save again writes.
- [ ] A vehicle with an old Design-tab design: the Workshop lists notes; a mod's "in design" chip toggles to
      "customization" (DP drop); after saving that mod is still on the vehicle and unflagged.
- [ ] A character's Vehicles tab → Design a vehicle → save: the vehicle is linked to the character. A player without
      "Create New Actors" gets a warning, nothing is created.
- [ ] A production vehicle (no design) → Workshop → save: the confirmation lists the changed stats; Cancel changes
      nothing.
- [ ] **Customize (C3):** a production car (Fuel type gasoline, cost 50,000¥) → Customize → Turbocharging, 2 levels,
      paid by a character with 200,000¥: 165,000¥ (110,000 × SI 1.5) is taken; the item shows "parts bought" and the
      Speed doesn't change. Test (Ground Vehicles (B/R)) → the card gives the hours; Finish → Speed +30, Accel +20.
- [ ] Customize as a player: the request waits for the GM's client; a payer without enough nuyen ends "not paid",
      nothing charged; the GM cancels it. A military-only part (RAM) is refused for players.
- [ ] Remove a bought modification: confirm; reload: it doesn't come back.
- [ ] An item with no family key that the catalogs don't know blocks Customize until the GM sets its key.
- [ ] **Customization C1:** drag Rigger 2's Turbocharging onto a production car (rating 1): the sheet shows "Speed
      100 → 115", "Accel → +10", "Signature → −1"; a Handling Test uses the modified Handling; the character's Vehicles
      tab shows the modified stats. Delete it: back to the printed stats.
- [ ] A vehicle designed in 0.143.0 (Workshop) loads in 0.144.0 with the same stats it showed before; its sheet's
      Handling/Speed boxes now hold the design-option values and the arrows show the modified ones.
- [ ] Edit such a vehicle's Speed by hand in 0.143.0, then load 0.144.0 as GM: a notice on its sheet lists the
      difference; "Keep as edited" keeps its stats and free Cargo/Load and makes its design mods factory equipment;
      "Reapply the design" restores the design's stats.
- [ ] **Chassis art** (Rigger 2 ≥ 0.7.0): Workshop → new Sports Car: portrait and token are the Eurocar Westwind,
      2×4 squares, nose down, rotation locked. Redesign it as an ATV: the picture becomes the ATV's. Set a custom
      portrait, redesign again: the custom one stays.
- [ ] Two purchases for one payer on two vehicles while the payer's owner is offline, then the owner logs in and
      buys a third: all three are charged by the same client (the request's `writer`), and the balance is right.


## Rigger 2 Vehicle List (0.145.0; docs/archive/plans/PLAN-vehicle-list.md)
- [ ] Rigger 2 on: drag the core Chrysler-Nissan Patrol-1 into the world: its stats are the list's (Speed 180,
      Accel 10, 174,000¥), it has factory Turbocharging 2, and Customize offers turbocharging only from level 3.
- [ ] Duplicate that vehicle and edit its Speed: the copy keeps the edit.
- [ ] Actors sidebar → **Rigger 2 stats** (GM): lists old world vehicles and unlinked tokens with their changes;
      untick one, apply: only the ticked change. Edit a listed vehicle while the window is open, then apply: it's
      skipped with "edited since the list was built". A Workshop design never appears.
- [ ] A vehicle with an older Thermal Baffles 3 item: the window leaves it unticked with adopt/keep; "keep" leaves the
      item and adds factory Thermal Baffles 1; reopening the window doesn't offer the vehicle again. A bought
      customization is never changed.
- [ ] Import the Liebre RPV: it has the Vanquisher minigun with 1,000 rounds; the Halcón has no weapons.
- [ ] Rigger 2 off: no button, imports keep their compendium stats.

## Rigger 2 sensors and EW (`sr2e.sensors` batch; docs/archive/plans/PLAN-vehicles-phase2.md Part 4a)
Automated (Quench): a lock dies out of range and stays dead back in range; a lock dies when the target hides in a chase,
even after relocation; one jammer roll read at two observers' Sensor Ratings; switching ECM off ends its effect; ED hides
the public TN; boosts refused without a port / over an amplifier's rating, a valid amplifier boost raises Flux.
Manual (Rigger 2 ruleset): open Sensors on a vehicle — transmitters show Flux → modified Flux and range; tick Urban and
Apply → range drops a band; Sensor Test with a token targeted; toggle ECM on a second vehicle within range and test again
(an ECM card, then +N on the TN); buy a Sensor Upgrade: Magnification in Customize and finish it → magnification rises
by 50× per level; turn the ED setting on and check the observer's card hides the TN.

## Rigger 2 gunnery (`sr2e.sensors` batch; docs/archive/plans/PLAN-vehicles-phase2.md Part 4b)
Automated (Quench): manual gunnery replaces attacker movement and p.108 with the p.57 rows; sensor-enhanced refused
without a lock, Signature TN and ½ Sensor dice with one; reload with an ammunition swap (escrowed eject credited once);
receipted, idempotent spends refused past the clip; a missile launch spends the round, holds the Turn's end until its
Missile Attack Test, rolls once from the payload; indirect fire with a designator spotter (+2 to the spotter, spotting
successes on the test, no Combat Pool) and a lock lost after launch (area-effect card). Vitest: every table and example
(Steeler, Tubbs, Moly's laser band, the 16 − 12 = 4 m scatter, critter Signatures, recoil with mounts).
Manual (Rigger 2 ruleset, a GM and one player): fire a vehicle weapon — the dialog defaults to manual with the vehicle's
speed; switch to sensor-enhanced after a Sensor Test; load an anti-vehicle missile, launch it in continuous lock, try a
second attack (refused), end the Turn (it waits), roll the Phase 0 card; spot with a laser designator and launch
indirectly; take the designator off before Phase 0 → the area-effect card and its scatter; reload a launcher with a
different missile type and check both reserves.


## Rigger 2 Quality Factors (optional "Rigger 2: Quality Factors"; docs/archive/plans/PLAN-vehicles-phase2.md Part 6a.3)
Automated (Vitest `test/vehicle-quality.test.mjs`): levels clamp to the printed maxima; Maintenance ×.9 / ×1.2 per level;
Stress, Build/Repair and collision TNs; the modifier joins the Mark-Up before the special-design multipliers and
existing callers are unchanged; the Stress Test with Ruggedness/Fragility; the month's overhead × the Maintenance factor.
Manual (Rigger 2 ruleset, option on): Workshop → Price → pick two factors (a third shows the "more than two" problem; a
Lemon dragging the Mark-Up under .1 shows its problem); save; End Month → the overhead reflects Master Workmanship;
GM Stress Test → the card names the Ruggedness modifier; Customize a Custom Built vehicle → parts and time doubled;
a crash → occupants' resistance TN −1 with Safety Certified. Prototype: saving the design whispers the GM 1D6 hidden
Stress; push a Driving Test with Stress dice → the GM gets "Reveal all / Reveal 1"; reveal → Stress rises once
(reload mid-reveal: it finishes). Option off: the Workshop shows the factors read-only and nothing changes in play.

## Rigger 2 fuel (options r2Fuel / r2FlightFuel / r2FuelGrades; Part 6a.1) — `sr2e.r2-advanced` batch
Automated: travel by the Economy Rating Table, receipted once, refuel fills; running dry opens one coasting episode the
chase moves by its share Turn by Turn until it stops; an idle drone in combat burns 3 s per Turn once, its logical clock
carried out of the combat; an aircraft gets ONE fuel Crash Test at its Stall Speed; fuel grades derive Acceleration and
Economy both ways. Vitest: the tables and the Gray Ghost / Mistral examples.
Manual: Fuel → Travel 80 km below the Speed Rating (Economy 4: 20 used); run a car dry in a chase and watch it coast; pass
the coax test; set a drone to "operating, stationary" and advance world time (GM) → idle fuel billed; VSTOL takeoff on an
aircraft (×.7); pick premium fuel → Acceleration +2.

## Rigger 2 subsystem damage (option r2Subsystems; Part 6a.4) — `sr2e.r2-advanced` batch
Automated: records derive Handling/engine/Body/Armor and go inert when their instance is replaced; a Moderate hit records
the follow-up in the damage update; an automatic crash upgrades a pending Crash Test of the same event (one record); a
subsystem repair is priced from the part and repairs that record only; Armor-Defeating Hits can't be repaired. Vitest:
Tables 1–8 resolution, counts, severity, damaged mods in the effect pass.
Manual: shoot a vehicle for Moderate damage → Roll subsystem damage; a Control Box hit → the rigger's resist button
(Power = the attack's after armour); a Passenger Compartment hit → passengers' buttons; repair a Moderate fuel tank.

## Rigger 2 optempo (option r2Optempo; Part 6a.2) — `sr2e.r2-advanced` batch
Automated: replace mode — a paid month superseded by an adventure is refunded from its receipt once (a replayed close
refunds nothing more), the optempo charge (km × value ÷ 20,000) is paid behind its receipt. Vitest: rate, eligibility by
mode, the refund allocation (credit pro rata within its month, Karma only when no standing bill needs it, ledger caps).
Manual: set "replace"; Adventures → start; Month ends; pay the month; Adventures → close with 100 km → the refund card and
the optempo row in the overhead dialog; "split" → the next month's overhead is halved; "mileage" → a vehicle under the
threshold keeps its monthly overhead; "frequent" → tick the vehicle in the Adventures dialog.


## Rigger 2 Task Pool (Part 5a.0) — `sr2e.r2-advanced` batch
- [ ] Rigger 2 ruleset: a character with an encephalon Level 3 shows **TkP 2/2** in the header and a Task Pool row; under core, none.
- [ ] Add a cerebral booster Level 2 (Shadowtech): the pool becomes 3 (they add).
- [ ] Roll Electronics (rating 4): the dialog offers Task Pool dice, at most 4; Firearms offers none; a Knowledge and a B/R skill offer it.
- [ ] Spend 2: the pool shows 0/2; Reset Pools (or the next Combat Turn) brings it back.

## Math SPU, encephalon, Multiple Improvements — `sr2e.r2-advanced` batch
Automated: encephalon Intelligence and Task dice, the Computer chip via the encephalon, the dice move and the spent
carry, SPU dice, the optional rule, core vs VR2.0, each removal re-prepared.
- [ ] VR2.0: encephalon Level 3 on Int 4 → Int 6 (tooltip names it); TkP shows; slot a Computer chip 6 with no
  skillwires → the Hacking Pool grows by the encephalon's dice, TkP shrinks.
- [ ] Math SPU 4: a Computer test rolls +2 dice (label "+2 Math SPU"); Firearms +0.

## Rigger 2 remote-control networks (Part 5a) — `sr2e.r2-advanced` batch
Automated: subscribe/affiliate limits, connect, jump/return, modes, commands, jacking out; the chase (operator acts, Pilot
dice, a jump makes a reserved roll stale); dump shock (deck deletion → effect, card, Stun once, Willpower re-times);
hardwiring; robot Initiative; Learning Pool keys, spends and veto; group orders and IVIS; drone weapons on Pilot.
- [ ] Rigger 2 ruleset: give a rigger an RC deck (R2 module), link two drones; Vehicles tab → open the deck panel.
- [ ] Subscribe both, affiliate one (Rating 1: the second is refused), Connect: the drone shows **captain**.
- [ ] Command it: the dialog shows Pilot + NMP dice; the card's successes appear as its standing order.
- [ ] Jack in (VCR) → Jump in: **primary**; its Driving Test offers "Rigged (VCR)" only; Return; jack out returns too.
- [ ] Add the IVIS master + receivers: Group command → IVIS Test → split → the group shows its pool; a drone's own
      Driving Test offers IVIS Pool dice; End task removes it.
- [ ] Put the drone in a chase (no driver allowed): the operator's DP roll uses the Pilot; jump in mid-roll → "not counted".
- [ ] Fire the drone's weapon from its sheet in captain's chair: the card rolls the Pilot.
- [ ] Delete the connected deck: the rigger gets the dump card (+2 TN shown on the next roll), resists Stun once, rolls Willpower.
- [ ] A robot (design trait `robot`) rolls Initiative 2 × Pilot + dice; an ordinary network drone can't be added by a player.
- [ ] MK-Guyver from the R2 Vehicle List: Learning Pool 2 (Search & Rescue) offered on its own Driving Test with the scope tick; GM veto on the card.

## Rigger 2 electronic warfare against networks (Part 5b-1) — `sr2e.r2-advanced` batch
Automated: interception (named channels, a card once, a low-TN card refused), a meaconing exchange (GM closes it
unresisted) and its drone-test TN, regeneration, a detected read voiding the intercept, a lost command carrier refusing
orders until reconnected.
- [ ] Two riggers with connected RC decks (one drone affiliated to A). On B's deck panel, A's network appears under
      **Other networks**; Intercept (name command) → the card rolls deck rating vs A's rating + 3.
- [ ] Give A's deck an encryption module: Intercept is refused until **Break encryption** succeeds; a failure tells A.
- [ ] MIJI… → meaconing / command (B needs a protocol emulation module): A gets a **Resist** card (deck Flux vs PE); the
      result card shows the boxes; A's panel lists B under the command channel; A's drone's Driving Test TN rises.
- [ ] Jamming needs an ECM suite on B's vehicle; jam A's simsense to 10 while A is jumped in → A is dumped (dump card).
- [ ] Intrusion leaves a **bogus object** on A's panel; **Block** (ECCM) cancels its successes over attempts.
- [ ] Regenerate (ECCM module): 2 successes clear one of that intruder's boxes; Reconnect a lost carrier (Control Systems).
- [ ] Read a channel from B: sometimes A detects it — B's intercept disappears (frequencies switched).
- [ ] (5b-2) Fill A's command channel with meaconing: B's panel says "You hold their command channel" with a Command
      button per drone; B's order becomes the drone's standing order; A's Command is refused; A regenerates and
      Reconnects → B loses it. Automated in "A filled channel's authority".

## Rigger 2 special vehicle operations (Part 5c) — `sr2e.r2-advanced` batch
Automated ("Special vehicle operations"): a Pull Test at 1.8 × Load (TN 8, the Body (4) side test's +1 Stress, the
per-minute Stress card); arm Strength (Body² + bought-up) and an arm melee at that Strength with +2 TN for Handling 5;
a rough takeoff (base TN 3 + 3 + 1) opening a 6L impact; an ACV refusing a slope; a walker refused by the chase.
- [ ] Vehicle sheet (Rigger 2): **Pull / lift** at 1.2 × Load → TN 5, half speed, the card's **+1 Stress** button adds 1.
- [ ] A drone with Mechanical Arms: the sheet lists the arm and its Strength; **Arm Test** rolls Quickness (rigged:
      Control Pool up to Quickness) or the drone's Pilot vs Handling; **Arm skill** adds +1 per Handling above 3;
      **Arm melee** opens the controller's attack dialog and the card shows the arm's Strength.
- [ ] A walker (special category): the sheet shows walk/run; adding it to a chase is refused.
- [ ] A hovercraft: the Driving dialog shows the ACV terrain help; ticking "significant slope" refuses the test; a
      crash that would be Deadly is Serious.
- [ ] An aircraft: **Takeoff / landing** shows the runway; a landing test with a crash net is −1; a rough surface
      opens a 6L resistance card.

## Rigger 2 interference contests (Part 5b.4) — `sr2e.r2-advanced` batch
Automated ("Interference contests"): opening needs the system channel intercepted; the creation step reaches both decks
with receipts; an exchange's loser takes the net successes on its own system channel; 10 boxes → the winner operates
the loser's network (connected, captain's chair, system carrier back, boxes kept, drones stay, control transfers) and a
jumped-in loser is dumped; recovery re-applies nothing already applied; an exit hands the network to the side that
stays. The journal setting is stubbed client-side in the test.
- [ ] B (protocol emulation module) intercepts A's system channel → **Interfere** appears beside MIJI…; click it: B rolls
      deck Flux vs A's rating; A gets a Resist card (deck Flux vs B's protocol emulation).
- [ ] Both panels show **Interference contest** rows with each side's system boxes; either side's **Interfere** starts the
      next exchange; the LOSER's own system channel fills.
- [ ] At 10 boxes the loser's network is the winner's: A's drones obey B, A (if jumped in) gets a dump card; the GM's
      result card says "its network is taken".
- [ ] A disconnects mid-contest while B stays → B takes A's network; both gone → the contest is withdrawn.
- [ ] Reconnect A's deck to another operator mid-contest → the contest is void (no takeover).
- [ ] Damage a networked drone while a contest is open: no error or hang (the damage waits for rc-control).


## Rigger 2 advanced electronics and remote control (Part 6b, 0.175.0) — `sr2e.r2-advanced` batch
Options r2Footprint, r2HotMike, r2MultiChannelMiji, r2BarrageJamming, r2Preprogrammed, r2BreakLock, r2CrdServer,
r2BackupChannels. Automated: each option off refuses; Footprint reductions bind to the live transmitters; hot mike +2 and
the deck's Flux; one MIJI test on two channels lands on both; barrage boxes once per event (a retried or interrupted
barrage resumes, never doubles; Stop when its ECM is gone); pre-programmed memory/time, storage limit, 0 successes,
Run with no Comprehension Test; lock-break attempts on the Combat (+2 per rolled attempt, Void, Phase 0 waits); CRD
server rating/limits/Flux/accessories, out of range or server gone → drones lost and disconnected; back-up routing
(+2, −1 to locate, MIJI on the carrier, a shared carrier blitzed once, closed channel waits). Vitest: the pure rules
(vehicle-advanced-rules, ew-rules). Code review log: docs/CODE-REVIEW-LOG-6b.md (8 rounds).
Manual: on a scene with tokens, open the Sensors window (Footprint line, Barrage jamming…) and a deck panel (Programs,
Back-up channel…, a CRD's Use a server…); fire a missile at a driven vehicle and use Break the lock on the launch card.

## Rigger 2 partial MIJI and extended-range missiles (Part 6b second half, 0.176.0) — `sr2e.r2-advanced`, `sr2e.vehicle-chase`
Options r2PartialMiji, r2ExtendedMissiles. Automated: out of the deck's range only drones in range are intercepted and
MIJI'd; per-drone boxes, lost carriers and captured command; a drone leaving range is free; partial interference takes
single drones, which go home out of the taker's range (r2-advanced "Partial MIJI"). A launch beyond 2 km joins the chase:
Intelligence dice, the closing budget, Ram only within it, a landed Ram is the hit, a missed Ram ends the flight, the
missile leaves play (vehicle-chase "Extended-range missiles"). Code review log: docs/CODE-REVIEW-LOG-6b-part2.md.
Manual: on a scene with tokens, fire a guided missile at a car 3 km away in a chase; roll its Driver Points and
closing test from the chase panel; Ram when in reach; check the damage card. Jam a network whose deck is out of range
while one drone is near you; check the owner's deck panel shows the partial operation.

## One Karma writer (0.178.0; docs/archive/plans/PLAN-karma-writer.md) — `sr2e.karma-writer` batch
Automated (GM client): parallel spends from 1 point, Karma dice vs a card spend, a retried tx, spend vs close, a
hook-cancelled debit, a close refused for an unrelated player, refresh receipts, combat action vs combat end, Team
Karma draw / contribute / burn / refresh / stray burn stamp, a draw racing a refresh.
- [ ] Two clients (player + GM): the player rerolls failures and buys a success on their own card → the card and the
  sheet update; the player's Karma Pool falls by the cost.
- [ ] Two clients: the player clicks Buy Success while the GM clicks Resolve on the player's Driving Test → the
  resolution card's successes equal the test card's final successes.
- [ ] Two clients: the player resists an astral attack after spending Karma on the defence → the resolution uses the
  new total.
- [ ] GM offline: a player's Karma button warns that a GM must be connected and changes nothing.
- [ ] Combat Pool refresh per action leaves spent Karma; deleting the combat returns it and refreshes the Team Karma
  Pool (the sheet shows "available / full").

## Drone autosofts (0.181.0; docs/archive/plans/PLAN-autosofts.md) — `sr2e.r2-advanced` batch (+ Vitest test/drone-rules.test.mjs)
Automated: derived ratings (removed, parts, damaged, non-drone), TAPS on the weapon roll and the area-effect attack (and
the vehicle's damage TN), a robot's Threat once, the primary fired by its rigger, a drone's own Relocate.
Manual (Rigger 2 ruleset, a GM and one player):
- [x] Workshop, drone chassis (also a rotor drone): TAPS 1–2 and ClearSight 1–3 are offered, 2,500 points per Rating, CF 0;
      a car chassis refuses them ("drones only"); Rating 3 TAPS is refused. (Checked 2026-12-04 on Small Crawler / Subcompact;
      the rotor-drone case is the same `isDroneSystem` path, unit-tested.)
- [x] Customize a drone: TAPS 2 costs 500,000¥, CF 1, Computer B/R TN 6, 72 hours; Rating 3 is refused.
- [ ] A drone with TAPS 2 in the captain's chair spots for Indirect Fire: the test is the drone's, Pilot + 2, +2 TN.
- [x] A drone on its own (no controller) spots for Indirect Fire: Pilot + TAPS, +2 TN, + its damage TN (R2 p.49). (2026-12-04)
- [x] Sensors → Perception Test (checked 2026-12-04, 0.181.2): as the drone's owner (Pilot + ClearSight), as the rigger jacked in (Intelligence +
      ClearSight up to Intelligence); "Combat-related" ticked → no ClearSight; a damaged drone adds its damage TN.
- [x] Chase: a captain-mode drone pursuer whose quarry hid shows "Relocate (drone)"; it rolls Pilot, as the drone.
      (Automated 2026-12-04: Quench `sr2e.r2-advanced` "a captain-mode drone pursuer relocates…".)
