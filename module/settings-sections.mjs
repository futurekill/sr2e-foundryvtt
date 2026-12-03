/**
 * Groups the system's settings under section headings in Configure Settings (display only: no setting moves or
 * changes). A setting not listed here lands under "Other", so a new setting never disappears.
 */
export const SETTING_SECTIONS = [
  ["Display", ["theme", "themeStyle", "confirmDelete", "diceSourceStyle", "sceneBackground", "syncPortraitToToken",
    "banterFrequency"]],
  ["Dice and combat", ["ruleOfSix", "combatPoolRefresh", "movementLimit", "hideCombatMovementHistory", "smokeDarkness"]],
  ["Effects and sound", ["combatFx", "fxPresetGunshot", "fxPresetSpell", "fxSoundGunshot", "fxSoundSpell", "combatSounds",
    "spiritTokenFx"]],
  ["Characters and money", ["moreMetahumans", "autoEssence", "communalNuyen", "autoChargePurchases", "saleMode"]],
  ["Cyberware and bioware", ["cyberSocial", "mbwComplications", "cyberDamage", "cybermancy", "biowareDamage"]],
  ["Magic and spirits", ["spiritPlacement", "spiritsAstralByDefault", "astralWallsDefault", "natureSpiritExpiry",
    "natureSpiritDepartDelete", "sunriseHour", "sunsetHour"]],
  ["Healing and drugs on the calendar", ["healingClock", "healingNotesVisible", "substanceCalendarNotes",
    "substanceNotesVisible"]],
  ["Matrix", ["matrixRuleset", "vr2UtilityOptions", "vr2MultipleImprovements", "vr2Topology", "vr2VariableLTG"]],
  ["Vehicles (Rigger 2)", ["vehicleRuleset", "r2ControlPoolTerrain", "r2Fuel", "r2FlightFuel", "r2FuelGrades",
    "r2Subsystems", "r2QualityFactors", "r2Footprint", "r2Optempo", "r2OptempoKmVehicle", "r2OptempoKmDrone",
    "r2ElectronicDeception", "r2HotMike", "r2MultiChannelMiji", "r2PartialMiji", "r2BarrageJamming", "r2BackupChannels",
    "r2CrdServer", "r2Preprogrammed", "r2BreakLock", "r2ExtendedMissiles"]],
];

/** Pure: [title, keys present][] in display order; keys in no section go to a trailing "Other". Empty sections drop. */
export function sectionLayout(keys, sections = SETTING_SECTIONS) {
  const present = new Set(keys);
  const placed = new Set(sections.flatMap(([, ks]) => ks));
  const out = sections.map(([t, ks]) => [t, ks.filter((k) => present.has(k))]);
  out.push(["Other", keys.filter((k) => !placed.has(k))]);
  return out.filter(([, ks]) => ks.length);
}

export function registerSettingSections() {
  Hooks.on("renderSettingsConfig", (app, html) => {
    const root = html instanceof HTMLElement ? html : html[0];
    const tab = root?.querySelector(`section[data-tab="system"]`);
    if (!tab || tab.querySelector(".sr2e-settings-section")) return;
    const rows = new Map();
    for (const input of tab.querySelectorAll(`[name^="sr2e."]`)) {
      const row = input.closest(".form-group");
      if (row && row.parentElement === tab) rows.set(input.name.slice(5), row);
    }
    if (!rows.size) return;
    for (const [title, keys] of sectionLayout([...rows.keys()])) {
      const set = document.createElement("fieldset");
      set.className = "sr2e-settings-section";
      const legend = document.createElement("legend");
      legend.textContent = title;
      set.append(legend, ...keys.map((k) => rows.get(k)));
      tab.append(set);
    }
  });
}
