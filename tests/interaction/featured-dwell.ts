import { readFileSync } from "node:fs";

import { DISSOLVE, DWELL, KEN_BURNS } from "../../src/lib/motion";

// THE HOMEPAGE BAND'S CLOCK, FOR EVERY SPEC THAT WAITS ON IT. It lives here,
// beside hydrated.ts, because Playwright will not let one spec import another,
// and two specs time something against this band's turns:
// featured-properties.spec.ts and featured-band-live.spec.ts.
//
// READ FROM THE SOURCE, NOT COPIED FROM IT. Every one of those specs said
// 4000 until the operator doubled the time on each listing (2026-09-23), and
// a copy is exactly what would have let them go on timing a 4000 band. Some
// of that fails loudly — a wait sized to the old lap is a ceiling that runs
// out — but a negative window ("nothing turned in 9s") silently stops
// containing a turn once the lap outgrows it, and a bound like "a lap is
// 4400–4700" is a claim about the product that would have been rewritten to
// match whatever it measured. The clock's numbers come from $lib/motion; the
// two the slice keeps to itself are parsed out of it, because a spec cannot
// import a .svelte module, and a slice that stops declaring one that way fails
// here rather than silently. The value itself —
// the operator's 8000 — is pinned once, in FeaturedProperties.test.ts.

const SLICE = new URL("../../src/lib/slices/FeaturedProperties/index.svelte", import.meta.url);

/** ms each listing is on screen before the clock turns it: DWELL. */
export const FEATURED_DWELL = DWELL;

/** How far the photo's drift travels across a dwell: KEN_BURNS
 *  (1.00 → 1.06). Imported for DWELL's reason: it has already
 *  moved once, 0.03 to 0.06 on the operator's call of 2026-09-29 ("let's
 *  speed it up"), and a spec that checks where the photo should be on a
 *  given frame must follow it. */
export const FEATURED_KEN_BURNS = KEN_BURNS;

/** The photo's tilt, in degrees: the slice's TILT_DEG, on every Ken Burns
 *  state for Firefox (operator, 2026-09-30). Read out of the slice for
 *  KEN_BURNS's reason: the specs check the photo's angle on every frame
 *  against it, and an angle checked against a copy would follow the copy. */
export const FEATURED_TILT_DEG = (() => {
  const declared = /^\s*export const TILT_DEG = (\d*\.?\d+);$/m.exec(readFileSync(SLICE, "utf8"));
  if (!declared)
    throw new Error(
      "src/lib/slices/FeaturedProperties/index.svelte no longer declares `export const TILT_DEG = <deg>;`",
    );
  return Number(declared[1]);
})();

/** DISSOLVE. The dwell doubling did not touch it: the hand-over is
 *  how long a turn takes to look finished, and the operator asked for longer
 *  on each listing. */
export const FEATURED_DISSOLVE = DISSOLVE;

/** One whole turn of the band's clock: the dwell, then the settle the next
 *  dwell waits out. 8500 since 2026-09-23; 4500 before. */
export const FEATURED_LAP = FEATURED_DWELL + FEATURED_DISSOLVE;

/** The card reveal's `failSafe` (ms): how long after mount a SILENT observer
 *  is given before the card is shown anyway (#105). Read out of the slice for
 *  DWELL's reason: a spec that waits past it must follow it. */
export const FEATURED_REVEAL_FAILSAFE = (() => {
  const declared = /const REVEAL = \{[^}]*failSafe: (\d+)/.exec(readFileSync(SLICE, "utf8"));
  if (!declared)
    throw new Error(
      "src/lib/slices/FeaturedProperties/index.svelte no longer declares REVEAL's `failSafe`",
    );
  return Number(declared[1]);
})();
