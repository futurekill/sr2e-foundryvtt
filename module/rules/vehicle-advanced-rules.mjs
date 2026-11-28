/**
 * Rigger 2 advanced options, Part 6b (docs/PLAN-vehicles-phase2.md 6b; R2 p.87–90). Pure: no Foundry.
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
