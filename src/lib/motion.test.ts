import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import { DISSOLVE } from "./motion";

const CSS = readFileSync(resolve(process.cwd(), "src/app.css"), "utf8");

describe("motion", () => {
  // The carousel's settle and the band's fades are one hand-over: a photo that
  // finishes early or late against the clock is the defect (#145).
  it("DISSOLVE and --motion-dissolve are the same length", () => {
    expect(/^\s*--motion-dissolve: (\d+)ms;$/m.exec(CSS)?.[1]).toBe(String(DISSOLVE));
  });
});
