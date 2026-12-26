import { describe, expect, it, afterEach } from "vitest";
import { render, cleanup } from "@testing-library/svelte";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import CtaBanner from "./index.svelte";

afterEach(() => cleanup());

/** The theme's colours, read from app.css (cwd-relative: under jsdom
 *  `import.meta.url` is not a file: URL — see theme-contrast.test.ts). */
const THEME: Record<string, string> = (() => {
  const css = readFileSync(resolve(process.cwd(), "src/app.css"), "utf8");
  const body = /@theme\s*\{([\s\S]*?)\n\}/.exec(css)?.[1] ?? "";
  const out: Record<string, string> = {};
  for (const m of body.matchAll(/--color-([a-z0-9-]+):\s*(#[0-9a-f]{6}|white|black)\s*;/gi)) {
    out[m[1]] = m[2] === "white" ? "#ffffff" : m[2] === "black" ? "#000000" : m[2];
  }
  return out;
})();

/** WCAG 2.x contrast between two #rrggbb values. */
function contrast(a: string, b: string): number {
  const luminance = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Tailwind's own palette (`--color-stone-900: oklch(...)` and the rest), read
 *  from the installed package and converted to #rrggbb, so a designer's
 *  built-in colour resolves the same way a theme token does. */
const PALETTE: Record<string, string> = (() => {
  const css = readFileSync(resolve(process.cwd(), "node_modules/tailwindcss/theme.css"), "utf8");
  const out: Record<string, string> = {};
  for (const m of css.matchAll(/--color-([a-z0-9-]+):\s*(oklch\([^)]*\))\s*;/gi)) {
    const hex = oklchToHex(m[2]);
    if (hex) out[m[1]] = hex;
  }
  return out;
})();

/** oklch(L C H) to sRGB #rrggbb, clamped to the gamut. Undefined for any other
 *  notation, so an unfamiliar value is reported as unmeasured, not guessed. */
function oklchToHex(value: string): string | undefined {
  const m = /oklch\(\s*([\d.]+)(%?)\s+([\d.]+)\s+([\d.]+)\s*\)/.exec(value);
  if (!m) return undefined;
  const l = Number(m[1]) / (m[2] === "%" ? 100 : 1);
  const c = Number(m[3]);
  const h = (Number(m[4]) * Math.PI) / 180;
  const a = c * Math.cos(h);
  const b = c * Math.sin(h);
  const l_ = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m_ = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s_ = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const linear = [
    4.0767416621 * l_ - 3.3077115913 * m_ + 0.2309699292 * s_,
    -1.2684380046 * l_ + 2.6097574011 * m_ - 0.3413193965 * s_,
    -0.0041960863 * l_ - 0.7034186147 * m_ + 1.707614701 * s_,
  ];
  const encode = (x: number) => {
    const v = Math.min(1, Math.max(0, x));
    const s = v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055;
    return Math.round(s * 255)
      .toString(16)
      .padStart(2, "0");
  };
  return `#${linear.map(encode).join("")}`;
}

/** Utilities that share a colour's prefix (`border-solid`, `text-sm`, `bg-cover`)
 *  and are not colours. Anything else after the prefix IS a colour claim, so a
 *  name nothing resolves fails as unmeasured instead of being skipped. */
const NOT_A_COLOUR: Record<string, RegExp> = {
  bg: /^(none|cover|contain|center|top|bottom|left|right|fixed|local|scroll|no-repeat|repeat\S*|clip-\S+|origin-\S+|blend-\S+|gradient-\S+|linear-\S+|radial\S*|conic\S*|size-\S+|auto)$/,
  border: /^(solid|dashed|dotted|double|none|hidden|collapse|separate|[xytrbls]|\d+|spacing\S*)$/,
  text: /^(xs|sm|base|lg|xl|\dxl|left|center|right|justify|start|end|wrap|nowrap|balance|pretty|ellipsis|clip|\[\d[^\]]*\])$/,
};

/** The colour token on an element's own class list (`bg-dark`, a palette name,
 *  `bg-[#0b1d3a]`), or undefined when it carries none. */
const ownToken = (el: Element, prefix: string): string | undefined => {
  for (const c of (el.getAttribute("class") ?? "").split(/\s+/)) {
    const token = new RegExp(`^${prefix}-(.+)$`).exec(c)?.[1];
    if (token !== undefined && !NOT_A_COLOUR[prefix].test(token)) return token;
  }
  return undefined;
};

/** The nearest colour token on the element or an ancestor: what it is painted in. */
const paintedToken = (el: Element | null, prefix: string): string | undefined =>
  el ? (ownToken(el, prefix) ?? paintedToken(el.parentElement, prefix)) : undefined;

/** A colour token's #rrggbb: a theme token, then Tailwind's palette, then an
 *  arbitrary hex. Undefined when none of them names it. */
function hexOf(token: string): string | undefined {
  const arbitrary = /^\[(#[0-9a-f]{6})\]$/i.exec(token);
  if (arbitrary) return arbitrary[1].toLowerCase();
  return THEME[token] ?? PALETTE[token];
}

/** A ground no single colour stands for: a gradient, or a picture. */
const PICTURE = /(?:^|\s)(bg-(?:gradient|linear|radial|conic)\S*|bg-\[url\S*)/;

/** The ground an element sits on: its nearest bg-* token, or the page ground
 *  from app.css when no band in the chain paints one. A gradient or a picture
 *  answers with its own class, which no colour resolves, so it is unmeasured
 *  rather than taken for the page showing through. */
const groundOf = (el: Element | null): string => {
  if (!el) return "background";
  const picture = PICTURE.exec(el.getAttribute("class") ?? "")?.[1];
  return picture ?? ownToken(el, "bg") ?? groundOf(el.parentElement);
};

const heading = [{ type: "heading2", text: "Ready to start your project?", spans: [] }];
const link = { link_type: "Web", url: "https://example.com" };

const makeSlice = (primary: Record<string, unknown> = {}) =>
  ({
    slice_type: "cta_banner",
    variation: "default",
    primary: {
      heading,
      buttonLabel: "Talk with us",
      buttonLink: link,
      background: "light",
      ...primary,
    },
    items: [],
  }) as never;

describe("CtaBanner slice", () => {
  it("renders the heading and the CTA as an anchor", () => {
    const { container, getByRole } = render(CtaBanner, {
      props: { slice: makeSlice() },
    });

    expect(getByRole("heading", { level: 2 }).textContent).toContain(
      "Ready to start your project?",
    );
    const cta = getByRole("link", { name: "Talk with us" });
    expect(cta.tagName).toBe("A");
    expect(cta.getAttribute("href")).toBe("https://example.com");
    // A navigating CTA is an <a>, never a <button> nested inside one.
    expect(cta.querySelector("button")).toBeNull();
    expect(container.querySelector('[data-slice-type="cta_banner"]')).not.toBeNull();
  });

  it("paints the selected ground, and keeps the heading and the CTA legible on each", () => {
    const grounds: Record<string, string | undefined> = {};
    for (const background of ["light", "dark", "white"]) {
      const { getByRole, unmount } = render(CtaBanner, {
        props: { slice: makeSlice({ background }) },
      });
      const heading = getByRole("heading", { level: 2 });
      const cta = getByRole("link", { name: "Talk with us" });
      const ground = groundOf(cta.parentElement!);
      grounds[background] = ground;
      const pairs: [string, string | undefined, string | undefined, number][] = [
        ["heading", paintedToken(heading, "text"), groundOf(heading), 4.5],
        ["CTA label", paintedToken(cta, "text"), groundOf(cta), 4.5],
      ];
      // WCAG 1.4.11: the outline, or the CTA's own fill, is what draws the
      // button. With neither it is a text link, and its label is the measure.
      const borderToken = ownToken(cta, "border");
      const outline =
        borderToken === "current"
          ? paintedToken(cta, "text")
          : (borderToken ?? ownToken(cta, "bg"));
      if (outline) pairs.push(["CTA outline", outline, ground, 3]);
      for (const [what, fg, bg, floor] of pairs) {
        const fgHex = fg === undefined ? undefined : hexOf(fg);
        const bgHex = bg === undefined ? undefined : hexOf(bg);
        expect(fgHex && bgHex, `${what} on the ${background} ground is unmeasured`).toBeTruthy();
        expect(
          contrast(fgHex!, bgHex!),
          `${what} on the ${background} ground: ${fg} on ${bg}`,
        ).toBeGreaterThanOrEqual(floor);
      }
      unmount();
    }
    expect(grounds.dark).not.toBe(grounds.light);
  });

  it("omits the CTA when the link or the label is missing", () => {
    const { container: noLabel } = render(CtaBanner, {
      props: { slice: makeSlice({ buttonLabel: "" }) },
    });
    expect(noLabel.querySelector(`a[href="${link.url}"]`)).toBeNull();
    cleanup();

    const { container: noLink } = render(CtaBanner, {
      props: { slice: makeSlice({ buttonLink: null }) },
    });
    expect(noLink.textContent).not.toContain("Talk with us");
  });
});
