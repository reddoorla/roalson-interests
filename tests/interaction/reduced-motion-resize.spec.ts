import { expect, test } from "@playwright/test";

import { hydrated } from "./hydrated";

// Under reduced motion a size that changes at a breakpoint must snap. The reset
// in app.css once gave every element a 0.01ms transition of `all`, and the first
// frame of a percentage height against a slot with none was 0 tall (#223).
test.use({ contextOptions: { reducedMotion: "reduce" } });

test("a size that changes at a breakpoint is never drawn part-way", async ({ page }) => {
  await page.setViewportSize({ width: 1100, height: 900 });
  await page.goto("/privacy");
  const heights = await page.evaluateHandle(() => {
    const slot = document.createElement("div");
    slot.innerHTML = '<div id="probe" style="width:100%"></div>';
    slot.id = "slot";
    const style = document.createElement("style");
    style.textContent =
      "@media (min-width:1024px){#slot{height:752px}#probe{height:100%}}" +
      "@media (max-width:1023px){#probe{height:200px}}";
    document.head.append(style);
    document.querySelector("main")!.prepend(slot);
    const seen: number[] = [];
    new ResizeObserver(([entry]) => seen.push(entry.contentRect.height)).observe(
      slot.firstElementChild!,
    );
    return seen;
  });
  await expect.poll(() => heights.evaluate((seen) => seen.at(-1))).toBe(752);
  await page.setViewportSize({ width: 1000, height: 900 });
  await expect.poll(() => heights.evaluate((seen) => seen.at(-1))).toBe(200);
  expect(await heights.evaluate((seen) => seen)).toEqual([752, 200]);
});

// <main>'s padding clears the bar on a bio page and is gone on the homepage. It
// used to be drawn at its old value when the router scrolled to the hash, so the
// section landed under the bar (#286).
for (const width of [1280, 900, 390]) {
  test(`${width}: Go Back on a bio page lands About where /#about does`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const top = () =>
      page.locator("#about").evaluate((el) => Math.round(el.getBoundingClientRect().top));
    await page.goto("/#about");
    await hydrated(page);
    const direct = await top();
    expect(direct, "premise: the load itself scrolled to it").toBeLessThan(200);
    await page.goto("/team/matt-howard");
    await hydrated(page);
    await page.getByRole("link", { name: /go back/i }).click();
    await page.waitForURL("**/#about");
    await expect.poll(top).toBe(direct);
  });
}
