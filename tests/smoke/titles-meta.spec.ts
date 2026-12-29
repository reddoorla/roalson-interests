import { test, expect } from "@playwright/test";
import { smokeRoutes } from "./routes";

// Every page a visitor (or a search engine) can land on has its own <title> and
// meta description, and no two pages share either. This is the rule the
// cockpit's nightly browser audit holds the live site to ("page titles or meta
// descriptions missing or duplicated"): /privacy shipped with no description,
// or with the site default that the home page also carries, because it is a
// code route with no Prismic meta fields, and only the cockpit noticed
// (reddoor-workspace P1-160). It reads the server-rendered head, which is what
// a crawler sees, so it needs no hydration wait.

const pages = smokeRoutes.filter((r) => (r.expectStatus ?? 200) === 200);

// An attribute's value may hold a bare `>` ("3 > 2"), which Svelte does not
// escape, so the tag ends at the first `>` outside quotes.
const DESCRIPTION_TAG = /<meta\s(?:[^>"]|"[^"]*")*name="description"(?:[^>"]|"[^"]*")*>/i;

/** "Projects" and "projects " are the same title to a reader. */
const sameText = (value: string) => value.replace(/\s+/g, " ").trim().toLowerCase();

function headOf(html: string) {
  const title = /<title[^>]*>([^<]*)<\/title>/i.exec(html)?.[1]?.trim() ?? "";
  const tag = DESCRIPTION_TAG.exec(html)?.[0] ?? "";
  const description = /content="([^"]*)"/i.exec(tag)?.[1]?.trim() ?? "";
  return { title, description };
}

test(
  "every page has a title and a meta description, and no two pages share either",
  { tag: "@smoke" },
  async ({ request }) => {
    const titles = new Map<string, string>();
    const descriptions = new Map<string, string>();
    const problems: string[] = [];
    for (const route of pages) {
      const response = await request.get(route.path);
      expect(response.status(), `HTTP status for ${route.path}`).toBe(200);
      const { title, description } = headOf(await response.text());
      if (!title) problems.push(`${route.path}: empty title`);
      if (!description) problems.push(`${route.path}: missing meta description`);
      for (const [kind, value, seen] of [
        ["title", title, titles],
        ["description", description, descriptions],
      ] as const) {
        if (!value) continue;
        const other = seen.get(sameText(value));
        if (other) problems.push(`duplicate ${kind} "${value}": ${other} + ${route.path}`);
        else seen.set(sameText(value), route.path);
      }
    }
    expect(
      pages.map((r) => r.path),
      "pages checked",
    ).toContain("/privacy");
    expect(problems).toEqual([]);
  },
);
