import { render } from "@testing-library/svelte";
import { describe, it, expect } from "vitest";
import type { Content } from "@prismicio/client";
import MediaText from "./index.svelte";

function makeSlice(variation: "imageRight" | "imageLeft") {
  return {
    slice_type: "media_text",
    variation,
    primary: {
      heading: [{ type: "heading2", text: "Amenities", spans: [] }],
      body: [{ type: "paragraph", text: "A resort-style pool.", spans: [] }],
      media: {
        url: "https://img.example/pool.jpg",
        alt: "Pool",
        dimensions: { width: 800, height: 600 },
      },
    },
    items: [],
  } as unknown as Content.MediaTextSlice;
}

describe("MediaText slice", () => {
  it("renders heading, body, and image with alt", () => {
    const { getByRole } = render(MediaText, {
      props: { slice: makeSlice("imageRight") },
    });
    expect(getByRole("heading", { level: 2 }).textContent).toContain("Amenities");
    expect(getByRole("img").getAttribute("alt")).toBe("Pool");
  });

  it("lays imageLeft out differently from imageRight", () => {
    const markup = (variation: "imageRight" | "imageLeft") =>
      render(MediaText, { props: { slice: makeSlice(variation) } }).container.querySelector(
        'section[data-slice-type="media_text"]',
      )!.innerHTML;
    expect(markup("imageLeft")).not.toBe(markup("imageRight"));
  });

  // Which column leads at lg is read from the column's own lg:order value, so
  // a designer who rewrites `order-1/2` as `order-first/last` keeps the test
  // green. A tie falls back to document order, as the grid does.
  it("puts the image first for imageLeft and the copy first for imageRight", () => {
    const mediaLeads = (variation: "imageRight" | "imageLeft") => {
      const { container } = render(MediaText, { props: { slice: makeSlice(variation) } });
      const media = container.querySelector(".mt-media")!;
      const copy = container.querySelector(".mt-copy")!;
      const m = lgOrder(media);
      const c = lgOrder(copy);
      if (m !== c) return m < c;
      return (media.compareDocumentPosition(copy) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
    };
    expect(mediaLeads("imageLeft")).toBe(true);
    expect(mediaLeads("imageRight")).toBe(false);
  });
});

function lgOrder(el: Element): number {
  const m = /(?:^|\s)lg:order-(first|last|\d+)(?=\s|$)/.exec(el.getAttribute("class") ?? "");
  if (!m) return 0;
  if (m[1] === "first") return -Infinity;
  if (m[1] === "last") return Infinity;
  return Number(m[1]);
}
