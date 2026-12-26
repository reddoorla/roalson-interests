import { expect, type Page } from "@playwright/test";

// How a spec writes a declaration from script and waits until the page WEARS
// it. It lives here, beside hydrated.ts, because canvas-ground.spec.ts and
// masthead-scrim.spec.ts each grew a private copy of it, and the second copy
// had to rediscover what the first knew (#170).
//
// WHY IT IS NOT `el.style.x = v`. An element with a transition on the property
// keeps its OLD value until the transition runs out, even against an inline
// `!important`; and a property a child inherits runs through the child's own
// transition. masthead-scrim.spec.ts hid the bar with `visibility: hidden` and
// shot its menu glyph still visible, at 1.00:1, sand on sand.
//
// Until #223 this was every element on the page: the harness forces
// `reducedMotion: "reduce"`, and app.css's reduce block gave each one a 0.01ms
// transition of `all`. It is 0s now, and force-style.spec.ts holds that. The
// helper stays for the specs that run with motion allowed.
//
// So: `transition: none !important` beside every write, on the element and,
// for an inherited property, on every descendant too; then POLL until every
// one of them computes the value, because "I wrote it" is not "it is applied".

/** Inherited properties a pixel-reading spec writes. A child takes these from
 *  its parent through a transition of its own, so the write goes to every
 *  descendant as well. Add a property here before writing it. */
const INHERITED = new Set(["visibility", "color"]);

/** `[selector, property, value, want]`: `want` is the COMPUTED value to wait
 *  for, when the browser reports it differently from how it was written
 *  (`#fff` computes to `rgb(255, 255, 255)`). */
export type StyleWrite = [selector: string, property: string, value: string, want?: string];

/** Write each declaration `!important` with its transition suppressed, then
 *  poll until every element it reaches computes it. */
export async function forceStyle(page: Page, writes: StyleWrite[], message: string) {
  const inherited = [...INHERITED];
  await page.evaluate(
    ({ writes, inherited }) => {
      for (const [sel, prop, value] of writes) {
        const el = document.querySelector<HTMLElement>(sel);
        if (!el) throw new Error(`forceStyle: nothing matches ${sel}`);
        const all = inherited.includes(prop)
          ? [el, ...el.querySelectorAll<HTMLElement>("*")]
          : [el];
        for (const node of all) {
          node.style.setProperty("transition", "none", "important");
          node.style.setProperty(prop, value, "important");
        }
      }
    },
    { writes, inherited },
  );
  await expect
    .poll(
      () =>
        page.evaluate(
          ({ writes, inherited }) =>
            writes.every(([sel, prop, value, want]) => {
              const el = document.querySelector(sel)!;
              const all = inherited.includes(prop) ? [el, ...el.querySelectorAll("*")] : [el];
              return all.every(
                (node) => getComputedStyle(node).getPropertyValue(prop) === (want ?? value),
              );
            }),
          { writes, inherited },
        ),
      message,
    )
    .toBe(true);
}
