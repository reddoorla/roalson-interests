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
        await page.goto("/");
        const wordmark = page.locator('[data-nav-wordmark="gated"]');
        const card = page.locator("[data-featured-card]");
        await expect(wordmark).toHaveCount(1);
        // Still held at first: a visitor whose bundle is on its way sees no flash.
        await expect(wordmark).toHaveCSS("opacity", "0");

        const waited = await page.evaluate(() => {
          const running = document
            .getAnimations()
            .filter((a) => (a as CSSAnimation).animationName?.startsWith("bundle-missing"));
          for (const animation of running) animation.finish();
          return running.length;
        });
        expect(waited, "nothing was waiting to show them").toBeGreaterThan(0);
        await expect(wordmark).toHaveCSS("opacity", "1");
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
