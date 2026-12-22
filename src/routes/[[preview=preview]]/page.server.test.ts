import { describe, expect, it, vi } from "vitest";

import { officeJsonLd } from "$lib/office";

vi.mock("$lib/prismicio", () => ({ createClient: () => ({}), isPlaceholderRepo: false }));
vi.mock("$lib/page-load", () => ({ loadPage: async () => ({ title: "Home" }) }));

const { load } = await import("./+page.server");

describe("/ load", () => {
  it("hands the layout the firm's structured data beside the page's own head fields", async () => {
    const url = new URL("https://example.com/");
    const data = await load({ fetch, cookies: {}, url } as never);
    expect(data.title).toBe("Home");
    expect(data.jsonLd).toEqual(officeJsonLd(url));
  });
});
