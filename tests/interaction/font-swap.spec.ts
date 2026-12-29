import { expect, test, type Browser } from "@playwright/test";

// The webfont is `display: swap`, so a first visit is laid out in its fallback
// first. Where a line of one is longer than the same line of the other, it wraps
// differently and everything under it jumps as the font arrives (#220): the
// partner pages moved 96px at 390, and /properties 40. So a paragraph must be
// about as long in both, at every weight the site sets text in.
const COPY =
  "We represent buyers and sellers of land, farm and ranch, and commercial property " +
  "across San Antonio and South Texas, and have done so since 1980. Highway 77 at " +
  "General Cavazos, 14.5 acres. Call us at (210) 496-5800.";

async function lines(browser: Browser, webfont: boolean) {
  const page = await browser.newPage();
  if (!webfont) await page.route(/fonts\.gstatic\.com/, (route) => route.abort());
  await page.goto("/privacy");
  const read = await page.evaluate(async (copy) => {
    const at = [400, 500, 600].map((weight) => {
      const line = document.createElement("span");
      line.style.cssText = `position:absolute;white-space:nowrap;font-size:20px;line-height:normal;font-weight:${weight}`;
      line.textContent = copy;
      document.body.append(line);
      return line;
    });
    await Promise.allSettled(
      [400, 500, 600].map((w) => document.fonts.load(`${w} 20px "Atkinson Hyperlegible Next"`)),
    );
    return {
      loaded: [...document.fonts].some(
        (f) => f.family.includes("Hyperlegible Next") && f.status === "loaded",
      ),
      sizes: at.map((line) => [line.offsetWidth, line.offsetHeight]),
    };
  }, COPY);
  await page.close();
  expect(read.loaded, webfont ? "the webfont never loaded" : "the webfont was not held back").toBe(
    webfont,
  );
  return read.sizes;
}

test("a line of text is as long and as tall before the webfont arrives as after", async ({
  browser,
}) => {
  const [swapped, fallback] = [await lines(browser, true), await lines(browser, false)];
  for (const [i, [width, height]] of swapped.entries()) {
    expect(Math.abs(fallback[i][0] / width - 1), `weight ${(i + 4) * 100}`).toBeLessThan(0.02);
    expect(Math.abs(fallback[i][1] - height)).toBeLessThanOrEqual(1);
  }
});
