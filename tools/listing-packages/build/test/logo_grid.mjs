// Draws logos at given positions as maps.mjs does: its .biz.logo CSS is read from that file, and the image's two
// limits are a copy of its rule. Known-good maps for test_logos.py drawn().
// usage: node build/test/logo_grid.mjs <spec.json>, a list of { out, width, height, dpr, logos: [{ file, logo, l, t, h }] }
import { chromium } from 'playwright-core';
import { readFileSync, writeFileSync } from 'node:fs';

const css = readFileSync(new URL('../maps.mjs', import.meta.url), 'utf8').match(/^ *\.biz\.logo.*$/gm).join('\n');
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
for (const s of JSON.parse(readFileSync(process.argv[2], 'utf8'))) {
  const page = await browser.newPage({ viewport: { width: s.width, height: s.height }, deviceScaleFactor: s.dpr });
  const html = s.logos.map((b) => `<div class="biz logo" style="position:absolute;left:${b.l}px;top:${b.t}px"><img src="data:image/png;base64,${readFileSync(b.file).toString('base64')}" style="max-height:${b.h}px;max-width:${(b.h * 92) / 28}px"></div>`);
  await page.setContent(`<style>${css}</style><body style="margin:0;background:#e8e4da">${html.join('')}</body>`);
  await page.evaluate(() => Promise.all([...document.images].map((i) => i.decode())));
  const boxes = await page.evaluate(() => [...document.querySelectorAll('.biz')].map((e) => { const { left: l, top: t, right: r, bottom: b } = e.getBoundingClientRect(); return { l, t, r, b }; }));
  await page.screenshot({ path: s.out });
  writeFileSync(`${s.out}.boxes.json`, JSON.stringify({ width: s.width, height: s.height, dpr: s.dpr, businesses: s.logos.map((b, i) => ({ name: b.logo, kind: 'logo', logo: b.logo, ...boxes[i] })) }));
  await page.close();
}
await browser.close();
