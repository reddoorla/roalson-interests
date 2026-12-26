import { expect, test } from "@playwright/test";

import legacy from "./legacy-urls.json" with { type: "json" };
import { isPlaceholderRepo } from "./routes";

// The old www.roalson.com's URLs at cutover (src/lib/legacy-redirects.ts):
// every one it answered for, as its own links spell them, must answer a 301
// on the built site, and where it points must answer 200. `vite preview`
// runs the same hook Netlify's function does; Netlify's own redirect rules
// are not in play for these paths (see that file).
//
// A listing an editor has archived has no page. The built site then answers
// /properties instead (`orListing`), but the dev server, which CI runs this on,
// has no list of built pages to know that by. So there a target may 404 only
// if the listings page no longer links it: a broken route is still linked, and
// still red.
const PREVIEW = process.env.REDDOOR_GATE_SERVER === "preview";

test(
  "every old www.roalson.com URL is a 301 to a page that answers 200",
  { tag: "@smoke" },
  async ({ request }) => {
    test.skip(isPlaceholderRepo, "listing pages 404 before Prismic is wired");
    const targets = new Map<string, string>();
    for (const path of legacy.paths) {
      const response = await request.get(path, { maxRedirects: 0 });
      expect(response.status(), path).toBe(301);
      const location = response.headers()["location"] ?? "";
      expect(location, path).toMatch(/^\/(?!\/)/);
      if (!targets.has(location)) targets.set(location, path);
    }
    const listing = await (await request.get("/properties")).text();
    const isLive = (path: string) => listing.includes(`href="${path}"`);
    const listings = [...targets.keys()].filter((to) => to.startsWith("/properties/"));
    expect(listings.filter(isLive).length, "old packages of live listings").toBeGreaterThan(0);
    for (const [location, from] of targets) {
      const response = await request.get(location, { maxRedirects: 0 });
      const gone = !PREVIEW && listings.includes(location) && !isLive(location);
      expect(response.status(), `${location}, from ${from}`).toBe(gone ? 404 : 200);
    }
  },
);
