import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/svelte";
import { beforeNavigate, goto, refreshAll } from "$app/navigation";
import PrismicPreview from "./PrismicPreview.svelte";

vi.mock("$app/navigation", () => ({
  afterNavigate: vi.fn(),
  beforeNavigate: vi.fn(),
  goto: vi.fn(() => Promise.resolve()),
  refreshAll: vi.fn(() => Promise.resolve()),
}));

type Guard = (navigation: {
  from: { params: Record<string, string> } | null;
  to: { params: Record<string, string>; url: URL } | null;
  cancel: () => void;
}) => void;

/** The guard the component registered at mount: the last `beforeNavigate` call. */
function guard(): Guard {
  const calls = vi.mocked(beforeNavigate).mock.calls;
  const registered = calls.at(-1)?.[0];
  if (!registered) throw new Error("PrismicPreview registered no beforeNavigate guard");
  return registered as unknown as Guard;
}

/** A navigation out of a preview page to a page that is not one. */
function leavingPreview(cancel = vi.fn()) {
  return {
    navigation: {
      from: { params: { preview: "preview" } },
      to: { params: {}, url: new URL("https://example.com/about") },
      cancel,
    },
    cancel,
  };
}

beforeEach(() => {
  vi.mocked(beforeNavigate).mockClear();
  vi.mocked(goto).mockClear();
  vi.mocked(refreshAll).mockClear();
});

afterEach(() => cleanup());

describe("PrismicPreview: the guard keeps in-preview navigation in the preview", () => {
  it("cancels a link out of the preview and sends it back under /preview", () => {
    render(PrismicPreview, { props: { repositoryName: "repo" } });
    const { navigation, cancel } = leavingPreview();

    guard()(navigation);

    expect(cancel).toHaveBeenCalledTimes(1);
    expect(goto).toHaveBeenCalledTimes(1);
    expect(String(vi.mocked(goto).mock.calls[0][0])).toBe("https://example.com/preview/about");
  });

  it("does not cancel a navigation that stays inside the preview", () => {
    render(PrismicPreview, { props: { repositoryName: "repo" } });
    const cancel = vi.fn();

    guard()({
      from: { params: { preview: "preview" } },
      to: { params: { preview: "preview" }, url: new URL("https://example.com/preview/about") },
      cancel,
    });

    expect(cancel).not.toHaveBeenCalled();
    expect(goto).not.toHaveBeenCalled();
  });

  it("leaves an ordinary visitor's navigation alone", () => {
    render(PrismicPreview, { props: { repositoryName: "repo" } });
    const cancel = vi.fn();

    guard()({
      from: { params: {} },
      to: { params: {}, url: new URL("https://example.com/contact") },
      cancel,
    });

    expect(cancel).not.toHaveBeenCalled();
    expect(goto).not.toHaveBeenCalled();
  });

  it("lets a preview end through: the navigation that ends it is not cancelled", () => {
    render(PrismicPreview, { props: { repositoryName: "repo" } });
    window.dispatchEvent(new CustomEvent("prismicPreviewEnd", { cancelable: true }));
    vi.mocked(goto).mockClear();
    const { navigation, cancel } = leavingPreview();

    guard()(navigation);

    expect(cancel).not.toHaveBeenCalled();
    expect(goto).not.toHaveBeenCalled();
  });
});

describe("PrismicPreview: a content update refreshes the page's data", () => {
  it("runs refreshAll on prismicPreviewUpdate, and stops the default the toolbar would take", () => {
    render(PrismicPreview, { props: { repositoryName: "repo" } });
    const event = new Event("prismicPreviewUpdate", { cancelable: true });

    window.dispatchEvent(event);

    expect(refreshAll).toHaveBeenCalledTimes(1);
    expect(event.defaultPrevented).toBe(true);
  });
});
