import { expect, test, type Page } from "@playwright/test";
import { HYDRATION_TIMEOUT } from "./hydrated";

// KIT'S OWN SCROLLS LAND; THEY DO NOT GLIDE, DRIFT, OR FIGHT THE VISITOR.
//
// app.css sets `html { scroll-behavior: smooth }`. Kit 3 broke the places
// where kit's own scroll must land in one frame regardless
// (roalson-interests#306), and each fix had to keep the next case intact:
//
//   - Back/Forward to an entry saved at the top. Kit 3 scrolls while the new
//     page's layout is dirty, Chromium applies it after instantNavScroll has
//     put smooth back, and it glided (863→0 over ~30 frames). Fixed by the root
//     layout's flushLayoutForKitScroll effect. INTERMITTENT: with the effect
//     deleted this test went red in 3 of 6 runs, and every red was Back #1 (a
//     later Back in the same page never glided). So one run is a coin flip:
//     run it with --repeat-each 5 (about 97% to catch it) when checking a
//     change to scrolling. With the fix it was green 10 of 10.
//   - A reload (or a Back from another site) to a scrolled page. Kit 3 restores
//     the position with its own scrollTo at startup, before any component
//     mounts: it glided up from 0 (~36 frames), and once made instant it
//     drifted 112px (1500→1612) when scroll anchoring followed hydration
//     shrinking /properties. Fixed by app.css's pre-hydration
//     `scroll-behavior: auto`, and by hooks.client.ts turning anchoring off,
//     until the layout mounts, on a load where kit restores a saved position
//     (kit's own test, not the navigation type: round 7).
//   - The same reload where kit cannot save (sessionStorage blocked, or full).
//     Kit restores only from storage, so it landed at 0 (rounds 7 and 8).
//     hooks.client.ts keeps the position in the history entry instead (#310).
//   - A visitor who scrolls while a slow page is still hydrating keeps that
//     position. A fix that re-applied kit's target after hydration snapped
//     them back to it (2000→800, round 4).
//   - Not tested here, measured by hand: on a FIRST visit anchoring stays on,
//     so a web font swapping in does not move the line a visitor is reading.
//     Anchoring off for every load moved it 24-72px on /privacy (round 5).
//
// A PRODUCTION-BUILD INSTRUMENT. Neither glide reproduces under `vite dev`, so
// on the dev server this spec skips itself rather than pass on nothing; the
// nightly workflow's `preview` job is what runs it. By hand:
//   REDDOOR_GATE_SERVER=preview pnpm exec playwright test tests/interaction/history-scroll.spec.ts --repeat-each 5
//
// `reducedMotion: "no-preference"` is required. The shared Playwright config
// forces `reduce`, and app.css's reduced-motion block sets scroll-behavior to
// auto, so a spec that inherits it can never see a glide.
test.use({ contextOptions: { reducedMotion: "no-preference" } });

type Traced = Window & { __ys: number[] };

async function traceScroll(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as Traced;
    w.__ys = [];
    let last = -1;
    const tick = () => {
      if (scrollY !== last) {
        last = scrollY;
        w.__ys.push(Math.round(scrollY));
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  await page.setViewportSize({ width: 1280, height: 800 });
}

async function open(page: Page, path: string) {
  await page.goto(path);
  await page.waitForSelector("html[data-hydrated]", { timeout: HYDRATION_TIMEOUT });
  // Vite's dev server serves its client module; a production build does not.
  test.skip(
    (await page.request.get("/@vite/client")).ok(),
    "needs a production build: REDDOOR_GATE_SERVER=preview (neither glide reproduces under vite dev)",
  );
}

/** A client-side link to `href`, clicked. */
async function follow(page: Page, href: string) {
  await page.evaluate((target) => {
    // It is appended to <body>, outside kit's tree, so it outlives a Back.
    document.getElementById("history-scroll-probe")?.remove();
    const a = document.createElement("a");
    a.href = target;
    a.id = "history-scroll-probe";
    a.textContent = target;
    a.style.cssText = "position:fixed;top:0;left:0;z-index:99999";
    document.body.appendChild(a);
  }, href);
  await page.click("#history-scroll-probe");
  await page.waitForURL(`**${href}`);
  await page.waitForLoadState("networkidle");
}

/** Scroll to y instantly, then clear the trace once the sampler has seen it,
 *  or the last pre-step position lands in the trace as if the step made it. */
async function scrollAndReset(page: Page, y: number) {
  await page.evaluate((top) => scrollTo({ top, behavior: "instant" }), y);
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(y / 2);
  await expect
    .poll(() =>
      page.evaluate(() => (window as unknown as Traced).__ys.at(-1) === Math.round(scrollY)),
    )
    .toBe(true);
  await page.evaluate(() => {
    (window as unknown as Traced).__ys = [];
  });
}

/** The entry is written once a scroll has ended, not on the way out. */
const carried = (page: Page, y: number) =>
  expect
    .poll(() =>
      page.evaluate(
        () => (history.state as Record<string, { y: number }> | null)?.["reddoor:scroll"]?.y,
      ),
    )
    .toBe(y);

const trace = (page: Page) => page.evaluate(() => (window as unknown as Traced).__ys);

test("Back to an entry saved at the top lands in one frame, five times over", async ({ page }) => {
  await traceScroll(page);
  await open(page, "/team/matt-howard");
  for (let attempt = 1; attempt <= 5; attempt++) {
    await follow(page, "/properties");
    await scrollAndReset(page, 1500);
    await page.goBack();
    await page.waitForURL("**/team/matt-howard");
    // Long enough for a smooth scroll to finish, so a glide is fully recorded.
    await page.waitForTimeout(1200);
    expect(await trace(page), `Back #${attempt}: a jump to 0, not a glide`).toEqual([0]);
  }
});

test("a reload restores a scrolled page without gliding up from the top", async ({ page }) => {
  await traceScroll(page);
  await open(page, "/contact");
  await follow(page, "/properties");
  await scrollAndReset(page, 1500);
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForTimeout(1500);
  const ys = await trace(page);
  // Exactly where it was left: scroll anchoring once moved it 112px when
  // hydration shrank /properties from 14212px to 2487px (#306, round 3).
  expect(ys.at(-1), "the reload ends on the saved position").toBe(1500);
  // A fresh document starts at 0 and kit jumps it back; a glide passes through
  // every position in between (0, 2, 10, 24, 47 … 1497).
  expect(
    ys.filter((y) => y > 0 && y < 1400),
    "no position between the top and the target",
  ).toEqual([]);
});

test("loading the URL the tab is already on restores without drifting", async ({ page }) => {
  // Enter in the address bar on the same URL: Chromium keeps the history
  // state and reports a `navigate` load, and kit 3 restores anyway. Holding
  // anchoring by navigation type missed it and landed at 1612 (#306, round 6).
  await traceScroll(page);
  await open(page, "/contact");
  await follow(page, "/properties");
  await scrollAndReset(page, 1500);
  await page.goto(page.url(), { waitUntil: "networkidle" });
  await page.waitForTimeout(1500);
  expect((await trace(page)).at(-1), "the same-URL load ends on the saved position").toBe(1500);
});

// Where kit cannot save a position it restores nothing, so the history entry
// carries it (`keepScrollWhereKitCannot`). Exact at 900, where hydration
// shrinking /properties from 14212px to 2487px once moved it 112px, and at the
// foot, where the browser's own restore landed 112px short (#306, #310).
const storageFailures = {
  // Blocking all site data makes sessionStorage itself throw.
  blocked: () => {
    Object.defineProperty(window, "sessionStorage", {
      get() {
        throw new DOMException("site data blocked", "SecurityError");
      },
    });
  },
  // A full origin: reads work, kit's write throws.
  full: () => {
    const real = window.sessionStorage;
    const full = () => new DOMException("storage full", "QuotaExceededError");
    const proxy = new Proxy(real, {
      get(target, key) {
        if (key === "setItem") {
          return () => {
            throw full();
          };
        }
        const value = Reflect.get(target, key) as unknown;
        return typeof value === "function" ? value.bind(target) : value;
      },
      set() {
        throw full();
      },
    });
    Object.defineProperty(window, "sessionStorage", { get: () => proxy });
  },
};

for (const [failure, install] of Object.entries(storageFailures)) {
  test.describe(`with sessionStorage ${failure}`, () => {
    test.beforeEach(({ page }) => page.addInitScript(install));

    for (const y of [900, 1640]) {
      test(`a reload at ${y} still restores the position`, async ({ page }) => {
        await traceScroll(page);
        await open(page, "/contact");
        await follow(page, "/properties");
        await scrollAndReset(page, y);
        await carried(page, y);
        await page.reload({ waitUntil: "networkidle" });
        await page.waitForTimeout(1500);
        expect((await trace(page)).at(-1), "the reload ends on the saved position").toBe(y);
      });
    }

    test("Back to another document, then Forward, restores the position", async ({ page }) => {
      await traceScroll(page);
      await open(page, "/contact");
      await open(page, "/privacy");
      await scrollAndReset(page, 800);
      await carried(page, 800);
      await page.goBack({ waitUntil: "networkidle" });
      await expect(page).toHaveURL(/\/contact$/);
      await page.goForward({ waitUntil: "networkidle" });
      await expect(page).toHaveURL(/\/privacy$/);
      await expect.poll(() => page.evaluate(() => scrollY)).toBe(800);
    });

    // Kit 3.1 threw in its popstate handler here and left the old page up under
    // the new URL (reddoor-maintenance#1722); fixed in kit 3.5.3.
    test("Forward after a reload shows the page its URL names", async ({ page }) => {
      await open(page, "/privacy");
      await follow(page, "/properties");
      await page.reload({ waitUntil: "networkidle" });
      await page.goBack({ waitUntil: "networkidle" });
      await expect(page.locator("h1")).toHaveText(/privacy/i);
      await page.goForward({ waitUntil: "networkidle" });
      await expect(page).toHaveURL(/\/properties$/);
      await expect(page.locator("h1")).toHaveText(/properties/i);
    });
  });
}

test("a scroll made while a slow page is still hydrating is kept", async ({ page }) => {
  await traceScroll(page);
  await open(page, "/");
  await scrollAndReset(page, 800);
  // Hold back the page's own chunk so hydration lands 3s after kit's restore.
  await page.route(/\/_app\/immutable\/nodes\/([2-9]|\d\d)\.[^/]*\.js$/, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 3000));
    await route.continue();
  });
  await page.reload({ waitUntil: "commit" });
  await expect.poll(() => page.evaluate(() => Math.round(scrollY)), { timeout: 10_000 }).toBe(800);
  expect(
    await page.evaluate(() => document.documentElement.hasAttribute("data-hydrated")),
    "the visitor's scroll lands before hydration",
  ).toBe(false);
  await page.mouse.move(640, 400);
  await page.mouse.wheel(0, 1200);
  await expect.poll(() => page.evaluate(() => Math.round(scrollY))).toBeGreaterThan(1500);
  const scrolled = await page.evaluate(() => Math.round(scrollY));
  await page.waitForSelector("html[data-hydrated]", { timeout: HYDRATION_TIMEOUT });
  await page.waitForTimeout(1000);
  expect(
    await page.evaluate(() => Math.round(scrollY)),
    "hydration keeps the visitor's position",
  ).toBe(scrolled);
});
