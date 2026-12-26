import { expect, test } from "@playwright/test";

// Scripting is on and the bundle never arrives: a blocked chunk, a CSP mistake,
// a dropped connection. app.html's <noscript> cannot help there, so app.css
// shows after a delay what the server hid for script to reveal (#43).
for (const reducedMotion of ["no-preference", "reduce"] as const) {
  test.describe(`motion ${reducedMotion}`, () => {
    test.use({ contextOptions: { reducedMotion } });

    test(
      "without its bundle the homepage still shows its wordmark and featured card",
      { tag: "@smoke" },
      async ({ page }) => {
        await page.route("**/*", (route) =>
          route.request().resourceType() === "script" ? route.abort() : route.continue(),
        );
        await page.goto("/", { waitUntil: "domcontentloaded" });
        const wordmark = page.locator('[data-nav-wordmark="gated"]');
        const card = page.locator("[data-featured-card]");
        await expect(wordmark).toHaveCount(1);
        await expect(card.first()).toBeAttached();
        // Still held at first: a visitor whose bundle is on its way sees no flash.
        await expect(wordmark).toHaveCSS("opacity", "0");
        if (reducedMotion === "no-preference") {
          await expect(card.first(), "premise: the card is held too").toHaveCSS("opacity", "0");
        }
        const ground = () =>
          page.locator('a:has(> [data-nav-wordmark="gated"])').evaluate((a) => {
            return getComputedStyle(a).backgroundColor;
          });
        const before = await ground();

        const waited = await page.evaluate(() => {
          const running = document
            .getAnimations()
            .filter((a) => (a as CSSAnimation).animationName?.startsWith("bundle-missing"));
          for (const animation of running) animation.finish();
          return running.length;
        });
        expect(waited, "nothing was waiting to show them").toBeGreaterThan(0);
        await expect(wordmark).toHaveCSS("opacity", "1");
        expect(await ground(), "the wordmark has no ground on the photograph").not.toBe(before);
        for (const shown of await card.all()) await expect(shown).toHaveCSS("opacity", "1");
      },
    );
  });
}

test(
  "with its bundle the homepage keeps the wordmark held at the top",
  { tag: "@smoke" },
  async ({ page }) => {
    await page.goto("/");
    await page.locator("html[data-hydrated]").waitFor({ state: "attached" });
    const waiting = await page.evaluate(
      () =>
        document
          .getAnimations()
          .filter((a) => (a as CSSAnimation).animationName?.startsWith("bundle-missing")).length,
    );
    expect(waiting, "mounting did not take the fail-safe away").toBe(0);
    await expect(page.locator('[data-nav-wordmark="gated"]')).toHaveCSS("opacity", "0");
  },
);

test.describe("a bundle that arrives after the fail-safe", () => {
  test.use({ contextOptions: { reducedMotion: "no-preference" } });

  test("does not hide the featured card again", { tag: "@smoke" }, async ({ page }) => {
    let arrive = () => {};
    const arrived = new Promise<void>((resolve) => (arrive = resolve));
    await page.route("**/*", async (route) => {
      if (route.request().resourceType() === "script") await arrived;
      await route.continue();
    });
    await page.goto("/", { waitUntil: "commit" });
    const card = page.locator("[data-featured-card][data-reveal]").first();
    await expect(card).toHaveCSS("opacity", "0");
    await page.evaluate(() => {
      for (const animation of document.getAnimations()) {
        if ((animation as CSSAnimation).animationName?.startsWith("bundle-missing"))
          animation.finish();
      }
      const shown = document.querySelector("[data-featured-card]")!;
      const lows = { least: 1 };
      (window as unknown as { __lows: typeof lows }).__lows = lows;
      const frame = () => {
        lows.least = Math.min(lows.least, Number(getComputedStyle(shown).opacity));
        requestAnimationFrame(frame);
      };
      frame();
    });
    arrive();
    await page.locator("html[data-hydrated]").waitFor({ state: "attached" });
    await expect(page.locator("[data-featured-card][data-reveal]")).toHaveCount(0);
    const least = () =>
      page.evaluate(() => (window as unknown as { __lows: { least: number } }).__lows.least);
    await page.evaluate(
      () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
    );
    expect(await least(), "the card faded out under the reader").toBe(1);
  });
});
