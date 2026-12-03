/**
 * Body classes for the interface theme (docs/archive/plans/PLAN-theme-skins.md 2). `style` "colours" is today's look; "skin" adds
 * `sr2e-skin` (css/sr2e-skins.css: fonts, sidebar, chat cards). Terminal is already a full skin and ignores the style.
 */
export const THEME_CLASSES = [
  "sr2e-theme-terminal", "sr2e-theme-chrome", "sr2e-theme-matrix",
  "sr2e-theme-arcane", "sr2e-theme-rigger", "sr2e-terminal-theme", "sr2e-skin"
];

/** @returns {string[]} the classes to add to <body> */
export function themeClasses(theme, style) {
  const out = [];
  if (theme && theme !== "default") out.push(`sr2e-theme-${theme}`);
  if (theme === "terminal") out.push("sr2e-terminal-theme");
  else if (style === "skin") out.push("sr2e-skin");
  return out;
}
