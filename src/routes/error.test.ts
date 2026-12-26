import { cleanup, render } from "@testing-library/svelte";
import { createRawSnippet } from "svelte";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.setConfig({ testTimeout: 60_000 });

type PageState = {
  status: number;
  error: { message: string } | null;
  url: URL;
  params: object;
  data: Record<string, unknown>;
};
const missing = (): PageState => ({
  status: 404,
  error: { message: "Not Found" },
  url: new URL("https://roalson.example/no-such-page"),
  params: {},
  data: {},
});

const state = vi.hoisted(() => ({ page: {} as PageState }));
vi.mock("$app/state", () => state);
vi.mock("$app/navigation", () => ({ afterNavigate: vi.fn(), beforeNavigate: vi.fn() }));
state.page = missing();

const { default: ErrorPage } = await import("./+error.svelte");
const { default: Layout } = await import("./+layout.svelte");

/** reddoor-maintenance src/recipes/launch.ts SITE_404_MARKER, as it reads. */
const SITE_404_MARKER = /<h1[^>]*>\s*404\s*<\/h1>/i;

afterEach(() => {
  cleanup();
  state.page = missing();
});

describe("the error page", () => {
  it("keeps the launch gate's marker: the only h1, and it is the status alone", () => {
    const { container } = render(ErrorPage);
    const h1s = container.querySelectorAll("h1");
    expect(h1s).toHaveLength(1);
    expect(h1s[0].textContent).toBe("404");
    expect(h1s[0].outerHTML).toMatch(SITE_404_MARKER);
  });

  it("offers the ways on: properties, contact and home", () => {
    const { getByRole } = render(ErrorPage);
    expect(getByRole("link", { name: "Properties" }).getAttribute("href")).toBe("/properties");
    expect(getByRole("link", { name: "Contact us" }).getAttribute("href")).toBe("/contact");
    expect(getByRole("link", { name: "Home" }).getAttribute("href")).toBe("/");
  });

  it("says something went wrong, not 'not found', for any other status", () => {
    state.page = { ...missing(), status: 500, error: { message: "Internal Error" } };
    const { container, getByRole } = render(ErrorPage);
    expect(container.querySelector("h1")?.textContent).toBe("500");
    expect(container.textContent).toContain("Something went wrong");
    expect(container.textContent).not.toContain("Page not found");
    expect(getByRole("link", { name: /\(210\)/ }).getAttribute("href")).toMatch(/^tel:/);
  });
});

// The layout renders the head for every page, this one included (#238).
describe("the head the layout renders", () => {
  const body = createRawSnippet(() => ({ render: () => "<p>page</p>" }));
  const head = () => {
    render(Layout, { data: { isPreviewSession: false } as never, children: body });
    // Kit renders the error page as the layout's child.
    if (state.page.error) render(ErrorPage);
    const meta = (key: string) =>
      document.head.querySelector(`meta[name="${key}"], meta[property="${key}"]`);
    return { meta, content: (key: string) => meta(key)?.getAttribute("content") };
  };

  it("names the page for the tab and for a share card alike", () => {
    const { content } = head();
    expect(document.title).toBe("Page not found | Roalson Interests");
    expect(content("og:title")).toBe(document.title);
    expect(content("twitter:title")).toBe(document.title);
  });

  it("stays out of search and claims no canonical address", () => {
    const { content, meta } = head();
    expect(content("robots")).toBe("noindex");
    expect(document.head.querySelectorAll('meta[name="robots"]')).toHaveLength(1);
    expect(document.head.querySelector('link[rel="canonical"]')).toBeNull();
    expect(meta("og:url")).toBeNull();
  });

  it("says something went wrong for any other status", () => {
    state.page = { ...missing(), status: 500 };
    head();
    expect(document.title).toBe("Something went wrong | Roalson Interests");
  });

  it("says nothing of a page that broke while rendering, whose data is still there", () => {
    state.page = {
      ...missing(),
      status: 500,
      data: { title: "Bart Wilson", meta_description: "A partner.", jsonLd: { name: "Bart" } },
    };
    const { content, meta } = head();
    expect(content("og:title")).toBe("Something went wrong | Roalson Interests");
    expect(meta("description")).toBeNull();
    expect(document.head.querySelector('script[type="application/ld+json"]')).toBeNull();
  });

  // On the server the layout has rendered before a page throws, so the error
  // page has to title a 500 and keep it out of search with no help from it.
  it("names itself and stays out of search without the layout", () => {
    state.page = { ...missing(), status: 500 };
    render(ErrorPage);
    expect(document.title).toBe("Something went wrong | Roalson Interests");
    expect(document.head.querySelector('meta[name="robots"]')?.getAttribute("content")).toBe(
      "noindex",
    );
  });

  it("leaves a page that loaded with its own title and its canonical", () => {
    state.page = { ...missing(), status: 200, error: null, data: { title: "Contact" } };
    const { content, meta } = head();
    expect(document.title).toBe("Contact | Roalson Interests");
    expect(meta("robots")).toBeNull();
    expect(content("og:url")).toBe("https://roalson.example/no-such-page");
    expect(document.head.querySelector('link[rel="canonical"]')?.getAttribute("href")).toBe(
      "https://roalson.example/no-such-page",
    );
  });

  it("cuts a page's card the way that page asks", () => {
    state.page = {
      ...missing(),
      status: 200,
      error: null,
      data: {
        title: "Matt Howard",
        meta_image: "https://images.prismic.io/r/headshot.jpg",
        meta_image_crop: "faces,top",
      },
    };
    const card = new URL(head().content("og:image") ?? "");
    expect(card.searchParams.get("crop")).toBe("faces,top");
  });
});
