import { describe, expect, it } from "vitest";
import { NotFoundError, RepositoryNotFoundError } from "@prismicio/client";

import { loadPage, type PageClient } from "./page-load";

const doc = {
  uid: "about",
  type: "page",
  data: { title: [{ type: "heading1", text: "About", spans: [] }], slices: [] },
} as never;

const clientThat = (behaviour: () => Promise<never> | Promise<typeof doc>) =>
  ({ getByUID: behaviour }) as unknown as PageClient;

describe("loadPage", () => {
  it("returns the document plus its head payload", async () => {
    const client = clientThat(async () => doc);
    await expect(loadPage(client, "about")).resolves.toMatchObject({
      page: doc,
      title: "About",
    });
  });

  it("asks for every linked field the slices embed, the partners' Persons included (#179)", async () => {
    const calls: unknown[][] = [];
    const client = {
      getByUID: async (...args: unknown[]) => {
        calls.push(args);
        return doc;
      },
    } as unknown as PageClient;
    await loadPage(client, "home");
    expect(calls).toHaveLength(1);
    const [type, uid, params] = calls[0] as [string, string, { fetchLinks: string[] }];
    expect([type, uid]).toEqual(["page", "home"]);
    expect(params.fetchLinks).toEqual(
      expect.arrayContaining(["person.name", "person.role", "person.photo", "person.email"]),
    );
    // …and the featured band's, which a person-only list would have emptied.
    expect(params.fetchLinks).toEqual(expect.arrayContaining(["property.feature_image"]));
  });

  it("answers 404 for a backslash or control character without querying", async () => {
    let queried = 0;
    const client = clientThat(async () => {
      queried++;
      return doc;
    });
    for (const uid of ["foo\\", '\\"', "a\nb", "a\tb", "a\rb", "a\u0000b", "a\u007fb"]) {
      await expect(loadPage(client, uid)).rejects.toMatchObject({ status: 404 });
    }
    expect(queried).toBe(0);
  });

  it("turns a Prismic miss into a 404", async () => {
    const client = clientThat(async () => {
      throw new NotFoundError("No documents were returned", "https://x", undefined);
    });
    await expect(loadPage(client, "missing")).rejects.toMatchObject({
      status: 404,
    });
  });

  it("rethrows anything that is not a miss so outages stay loud", async () => {
    const boom = new Error("ECONNRESET");
    const client = clientThat(async () => {
      throw boom;
    });
    await expect(loadPage(client, "about")).rejects.toBe(boom);
  });

  it("rethrows a wrong repository name instead of calling it a 404", async () => {
    const wrongRepo = new RepositoryNotFoundError("Repository not found", "https://x", undefined);
    const client = clientThat(async () => {
      throw wrongRepo;
    });
    await expect(loadPage(client, "about")).rejects.toBe(wrongRepo);
  });
});

// #10, parts 2 and 3. The client is routes-free, so the API sends a document
// link with no `url`, and `PrismicLink` — the slices' button, and the default
// for every rich-text hyperlink — reads `url` alone: an <a> with no href.
describe("loadPage — document links reach the page with an href", () => {
  it("resolves a CTA and a rich-text link to documents at their routes", async () => {
    const link = (type: string, uid: string) => ({
      link_type: "Document",
      id: uid,
      type,
      uid,
      tags: [],
      lang: "en-us",
      isBroken: false,
    });
    const about = {
      uid: "about",
      type: "page",
      data: {
        title: [{ type: "heading1", text: "About", spans: [] }],
        slices: [
          {
            slice_type: "cta_banner",
            variation: "default",
            primary: {
              heading: [
                {
                  type: "heading2",
                  text: "Meet the partners",
                  spans: [
                    { start: 9, end: 17, type: "hyperlink", data: link("person", "matt-howard") },
                  ],
                },
              ],
              buttonLabel: "See the listing",
              buttonLink: link("property", "25331-ih-10-west"),
              background: "light",
            },
            items: [],
          },
        ],
      },
    } as never;
    const { page } = await loadPage(
      clientThat(async () => about),
      "about",
    );
    // The URLs that the slice's button and its heading's hyperlink render as
    // href. Asserted on the data, not a rendered slice, so the proof no longer
    // depends on any slice component.
    type LinkedSlice = {
      primary: {
        buttonLink: { url?: string };
        heading: { spans: { data: { url?: string } }[] }[];
      };
    };
    const [slice] = page.data.slices as unknown as LinkedSlice[];
    expect(slice.primary.buttonLink.url).toBe("/properties/25331-ih-10-west");
    expect(slice.primary.heading[0].spans[0].data.url).toBe("/team/matt-howard");
  });
});
