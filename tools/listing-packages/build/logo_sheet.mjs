// Draws logo files alone, each at the box a map recorded for it, on a blank page (#386).
// usage: node build/logo_sheet.mjs <sheets.json>, a list of { out, width, height, dpr, logos: [{ file, l, t, r, b }] }
// build/test_logos.py drawn() compares each map with its sheet. Chromium scales and snaps an image the same way
// on both, so a logo that is moved, resized, covered or another file differs, and a right one does not.
import { chromium } from 'playwright-core';
import { readFileSync } from 'node:fs';

const browser = await chromium.launch({
  executablePath: '/opt/pw-browsers/chromium',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
for (const s of JSON.parse(readFileSync(process.argv[2], 'utf8'))) {
  const page = await browser.newPage({ viewport: { width: s.width, height: s.height }, deviceScaleFactor: s.dpr });
  // Nested and padded as .biz.logo is in maps.mjs: an image laid out on its own is snapped to other pixels
  // (Costco at Dove Canyon came out 2 px wider).
  const html = s.logos.map((b) => `<div style="position:absolute;left:${b.l}px;top:${b.t}px;padding:3px 4px;line-height:0;background:#fff"><img src="data:image/png;base64,${readFileSync(b.file).toString('base64')}" style="display:block;width:${b.r - b.l - 8}px;height:${b.b - b.t - 6}px"></div>`);
  await page.setContent(`<body style="margin:0;background:#fff">${html.join('')}</body>`);
  await page.evaluate(() => Promise.all([...document.images].map((i) => i.decode())));
  await page.screenshot({ path: s.out, clip: { x: 0, y: 0, width: s.width, height: s.height } });
  await page.close();
}
await browser.close();
