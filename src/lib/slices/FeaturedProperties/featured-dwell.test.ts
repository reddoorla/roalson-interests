// @vitest-environment node
//
// THE BROWSER SPECS TIME THE BAND OFF THE SLICE'S OWN NUMBERS. A Playwright
// spec cannot import a .svelte module, so tests/interaction/featured-dwell.ts
// PARSES TILT_DEG out of index.svelte's source, and every angle
// featured-properties.spec.ts and featured-band-live.spec.ts check is compared
// with what it parsed. Parsed wrong, they would check a tilt that does not exist and could pass doing it. The node environment because the parser
// resolves the slice from its own `import.meta.url`, which jsdom's is not.
import { describe, expect, it } from "vitest";

import { FEATURED_TILT_DEG } from "../../../../tests/interaction/featured-dwell";
import { TILT_DEG } from "./index.svelte";

describe("tests/interaction/featured-dwell.ts", () => {
  it("parses the tilt the slice exports", () => {
    expect(FEATURED_TILT_DEG, "TILT_DEG").toBe(TILT_DEG);
  });
});
