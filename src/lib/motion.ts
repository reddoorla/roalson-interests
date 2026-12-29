/**
 * The motion numbers JavaScript reads: a clock's length, and arithmetic inside
 * a computed `transform`. Everything CSS can hold is a `--motion-*` token in
 * app.css instead (#145), and the band's staggered lines are its
 * `stagger-in` / `stagger-out` utilities. Browser specs import this file too.
 */

/** EIGHT SECONDS ON EACH LISTING — the OPERATOR'S number, not the comp's
 *  (operator call, 2026-09-23: "double the length on time on each property,
 *  it feels like we're rushing"). The comp's prototype runs a 4s
 *  SMART_ANIMATE on the bar before its 0.5s DISSOLVE (6843:993 → 6843:995 →
 *  6843:1089 …), and this band ran that 4000 from 2026-09-21 until the call.
 *  A lap is now DWELL + DISSOLVE = 8500ms, where it was 4500.
 *
 *  EVERYTHING TIMED OFF THE DWELL FOLLOWS IT, with no second number to
 *  keep in step: the bar fills over it (`progress` is elapsed / dwell), and
 *  the Ken Burns drift's transition crosses KEN_BURNS over it, on a clock
 *  turn and a visitor's turn alike (`zoom`, in the slice). What does NOT follow it
 *  is the hand-over — DISSOLVE and the text cascade —
 *  which is how long a turn takes to look finished, and the operator asked
 *  for longer on each listing, not for slower turns.
 */
export const DWELL = 8000;

/** The hand-over to the next listing: the photo's cross-fade, and the settle
 *  the clock waits out before the bar fills. The comp's 0.5s (6843:993 →
 *  6843:995 → 6843:1089 …).
 *
 *  THE SAME LENGTH AS `--motion-dissolve`, which is what CSS fades and staggers
 *  by; motion.test.ts holds the two equal. It was the map's CAMERA_FLIGHT_MS
 *  while the band had a map flying beside the photo (until 2026-10-11). */
export const DISSOLVE = 500;

/** How far the photo travels across its own dwell, as one CSS transition
 *  (see `zoom` in the slice): 1.00 → 1.06. Operator, 2026-09-29, after the drift
 *  became one transition (#204): "the ken burns still feels stuttery" …
 *  "being too slow may be the answer, let's speed it up. ideally we aren't
 *  moving by fractions of pixels". It was 0.03 — half this speed — from the
 *  day the dwell doubled until then.
 *
 *  STILL FRACTIONS OF A PIXEL, AND FOR A ZOOM THAT IS UNAVOIDABLE. On the
 *  928 × 542 box (below `lg`) the photo gains 55.7px of width over DWELL, so each edge
 *  moves 27.8px across the dwell, ~3.5px a second: ~0.058px a frame at
 *  60Hz, ~0.029 at 120Hz. A whole pixel a frame would be ~60px a second at
 *  each edge, ~480px over the dwell. Smooth sub-pixel motion is the GPU's
 *  job instead — see TILT_DEG, and `will-change` in `zoom`, both in the slice. */
export const KEN_BURNS = 0.06;
