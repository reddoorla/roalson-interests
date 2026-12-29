import { expect, test } from "@playwright/test";

import legacy from "./legacy-urls.json" with { type: "json" };
import { isPlaceholderRepo } from "./routes";

// The old www.roalson.com's URLs at cutover (src/lib/legacy-redirects.ts):
// every one it answered for, as its own links spell them, must redirect on the
// built site, and where it points must answer 200. `vite preview`
// runs the same hook Netlify's function does; Netlify's own redirect rules
// are not in play for these paths (see that file).
//
// A listing an editor has archived has no page. The built site then answers a
// 302 to /properties (`orListing`), but the dev server, which CI runs this on,
// has no list of built pages to know that by. So there a target may 404 if the
// listings page does not link it: a broken route is still linked, and still
// red. Not linked is not always gone: a sold listing keeps its page and loses
// its link, so 200 passes too.
const PREVIEW = process.env.REDDOOR_GATE_SERVER === "preview";

test(
  "every old www.roalson.com URL redirects to a page that answers 200",
  { tag: "@smoke" },
  async ({ request }) => {
    test.skip(isPlaceholderRepo, "listing pages 404 before Prismic is wired");
    const targets = new Map<string, string>();
    for (const path of legacy.paths) {
      const response = await request.get(path, { maxRedirects: 0 });
      const location = response.headers()["location"] ?? "";
      const elsewhere = PREVIEW && response.status() === 302 && location === "/properties";
      expect(elsewhere ? 301 : response.status(), path).toBe(301);
      expect(location, path).toMatch(/^\/(?!\/)/);
      if (!targets.has(location)) targets.set(location, path);
    }
    const listing = await (await request.get("/properties")).text();
    const isLive = (path: string) => listing.includes(`href="${path}"`);
    const listings = [...targets.keys()].filter((to) => to.startsWith("/properties/"));
    expect(listings.filter(isLive).length, "old packages of live listings").toBeGreaterThan(0);
    for (const [location, from] of targets) {
      const response = await request.get(location, { maxRedirects: 0 });
      const mayBeGone = !PREVIEW && listings.includes(location) && !isLive(location);
      expect(mayBeGone ? [200, 404] : [200], `${location}, from ${from}`).toContain(
        response.status(),
      );
    }
  },
);
