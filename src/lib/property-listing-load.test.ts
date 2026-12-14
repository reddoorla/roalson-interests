import { describe, expect, it } from "vitest";
import { RepositoryNotFoundError } from "@prismicio/client";

import { propertyListingFixture } from "./property-fixture";
import { emptyListing, loadPropertyListing, type ListingClient } from "./property-listing-load";

describe("loadPropertyListing", () => {
  it("asks for every property and returns the page's sections with its head payload", async () => {
    const asked: string[] = [];
    const client = {
      getAllByType: async (type: string) => {
        asked.push(type);
        return propertyListingFixture();
      },
    } as unknown as ListingClient;
    const data = await loadPropertyListing(client);
    expect(asked).toEqual(["property"]);
    expect(data.title).toBe("Our Properties");
    expect(data.meta_description).toMatch(/San Antonio/);
    expect(data.sections.map((s) => s.id)).toEqual(["all", "land", "improved", "past"]);
  });

  it("hands the page no dollar figure for any listing", async () => {
    const priced = propertyListingFixture().map((p) => ({
      ...p,
      data: { ...p.data, total_price: "$1,608,409", price_per_unit: "$17.00 / SF" },
    }));
    const client = { getAllByType: async () => priced } as unknown as ListingClient;
    const data = await loadPropertyListing(client);
    expect(data.sections.flatMap((s) => s.properties).length).toBeGreaterThan(0);
    expect(JSON.stringify(data)).not.toMatch(/\$|1,608,409|17\.00/);
  });

  it("rethrows a Prismic failure instead of serving an empty listing", async () => {
    const wrongRepo = new RepositoryNotFoundError("Repository not found", "https://x", undefined);
    const client = {
      getAllByType: async () => Promise.reject(wrongRepo),
    } as unknown as ListingClient;
    await expect(loadPropertyListing(client)).rejects.toBe(wrongRepo);
  });

  it("describes an empty listing the same way, so the starter renders before Prismic exists", () => {
    expect(emptyListing()).toEqual({
      sections: [],
      title: "Our Properties",
      meta_description: expect.stringMatching(/Roalson/),
    });
  });
});
