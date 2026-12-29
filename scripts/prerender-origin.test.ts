import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

// Importing the script does not run its build: its main is guarded by
// `import.meta.url === argv[1]`, which is false under vitest.
import { scan } from "./prerender-origin.mjs";

// A built tree is a directory of files, so each case writes its own fixture
// tree in a temp directory and removes it afterwards.
let root: string;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "prerender-origin-"));
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

function build(files: Record<string, string>) {
  for (const [name, text] of Object.entries(files)) {
    const path = join(root, name);
    mkdirSync(join(path, ".."), { recursive: true });
    writeFileSync(path, text);
  }
  return scan(root);
}

describe("prerender-origin's scan over a built tree", () => {
  it("reports a file that names kit 3's placeholder origin", () => {
    const { offenders } = build({
      "about.html": '<link rel="canonical" href="http://sveltekit-prerender/about">',
    });
    expect(offenders).toEqual(["about.html"]);
  });

  it("reports the placeholder percent-encoded, as in a share link", () => {
    const { offenders } = build({
      "share.html": '<a href="https://example.com/?u=http%3A%2F%2Fsveltekit-prerender%2Fabout">',
    });
    expect(offenders).toEqual(["share.html"]);
  });

  it("reports a file that names this host over plain http", () => {
    const { offenders } = build({
      "about.html": '<meta property="og:url" content="http://roalson-interests.netlify.app/about">',
    });
    expect(offenders).toEqual(["about.html"]);
  });

  it("reports a file that names this host percent-encoded, as in a share link", () => {
    const { offenders } = build({
      "share.html":
        '<a href="https://example.com/?u=http%3A%2F%2Froalson-interests.netlify.app%2Fabout">',
    });
    expect(offenders).toEqual(["share.html"]);
  });

  it("does not report a clean file, and counts it as carrying the production origin", () => {
    const result = build({
      "about.html": '<link rel="canonical" href="https://roalson-interests.netlify.app/about">',
    });
    expect(result.offenders).toEqual([]);
    expect(result.production).toEqual(["about.html"]);
  });
});
