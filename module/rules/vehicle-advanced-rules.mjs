/**
 * Rigger 2 advanced options, Part 6b (docs/archive/plans/PLAN-vehicles-phase2.md 6b; R2 p.87–90). Pure: no Foundry.
 */

/** Footprint (p.87): the transmitter kinds whose Flux counts — radios, remote-control decks, sensors, ECM. */
export const FOOTPRINT_KINDS = Object.freeze(["radio", "rcDeck", "sensor", "ecm"]);

/**
 * The effective total Flux (6b.1): the LIVE transmitter sum with the earned operations applied IN ORDER — each cut
 * subtracts its successes, each double (an all-1s test) doubles; never below 0.
 */
export function footprintFlux(liveSum, ops = []) {
  let f = Math.max(0, Number(liveSum) || 0);
  for (const op of ops ?? []) f = op?.kind === "double" ? f * 2 : Math.max(0, f - (Number(op?.n) || 0));
  return f;
}
/** Footprint Rating (p.87): total Flux ÷ 10, rounded to the nearest whole number. */
export const footprintRating = (flux) => Math.round((Number(flux) || 0) / 10);
/** Reducing Footprint (p.87): an Electronic Warfare Test vs Footprint + 4, +2 for each attempt after the first. */
export const footprintReduceTn = (rating, priorAttempts = 0) => (Number(rating) || 0) + 4 + 2 * Math.max(0, Number(priorAttempts) || 0);
/** A reduction test's operation: each success cuts 1 Flux; all 1s doubles it (p.87); no successes otherwise nothing. */
export function footprintOp({ successes = 0, allOnes = false } = {}) {
  if (allOnes) return { kind: "double" };
  return successes > 0 ? { kind: "cut", n: successes } : null;
}

/* ── Barrage jamming (p.90; 6b.7) ────────────────────────────────────────────────────────────────────────────────── */

/** 1 box on every channel of each opponent network per 3 points of Flux used. */
export const barrageBoxes = (flux) => Math.floor(Math.max(0, Number(flux) || 0) / 3);

/**
 * Its range: every standard range ÷ 20 (ruling R6-2: 500 m + Flux × 100 at Flux 10+; the restated "× 200" is a
 * misprint). `standardRange` = fluxRange's value for that Flux (a number, metres).
 */
export const barrageRange = (standardRange) => Number.isFinite(standardRange) ? standardRange / 20 : null;

/**
 * The jammer's Signature while barrage jamming: −1 per 2 Flux used, never below 2 (a Signature already under 2 is
 * not reduced); the reduction the floor stops (`excess`) offsets modifiers that raise the Signature or a
 * Signature-based target number.
 */
export function barrageSignature(signature, flux) {
  const sig = Number(signature) || 0, cut = Math.floor(Math.max(0, Number(flux) || 0) / 2);
  const next = sig <= 2 ? sig : Math.max(2, sig - cut);
  return { signature: next, excess: cut - (sig - next) };
}

/* ── Pre-programmed drone commands (p.89; 6b.4) ──────────────────────────────────────────────────────────────────── */

/**
 * A programmed command's size and programming time from the Non-Matrix Programming Test: (TN² × 100) ÷ successes Mp,
 * TN ÷ successes hours. 0 successes = no program (null).
 */
export function preprogramCost(tn, successes) {
  const t = Number(tn) || 0, s = Math.floor(Number(successes) || 0);
  if (s <= 0) return null;
  return { mp: (t * t * 100) / s, hours: t / s };
}
/** Why a command's complexity (its Skill Success Table TN) is refused: above the deck's rating, or under 2. Null = allowed. */
export const preprogramTnRefusal = (tn, deckRating) => {
  const t = Number(tn) || 0;
  if (t < 2) return "a command's target number is at least 2 (Skill Success Table, SR2 p.68)";
  return t > (Number(deckRating) || 0) ? `a command's complexity can't be above the deck's rating (${Number(deckRating) || 0}; Rigger 2 p.89)` : null;
};
