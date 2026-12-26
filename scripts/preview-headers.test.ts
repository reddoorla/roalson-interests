import { describe, expect, it, vi } from "vitest";

import { SECURITY_HEADERS, UNFRAMED_HEADERS } from "../src/lib/security/headers.ts";
import { setPreviewHeaders } from "./preview-headers.ts";

function sent(url: string) {
  const headers: Record<string, string> = {};
  const next = vi.fn();
  setPreviewHeaders(
    { url } as never,
    { setHeader: (name: string, value: string) => (headers[name] = value) } as never,
    next,
  );
  expect(next).toHaveBeenCalledOnce();
  return headers;
}

describe("the preview server's headers", () => {
  it("are the ones hooks.server.ts sets, on every page", () => {
    expect(sent("/properties")).toEqual({ ...SECURITY_HEADERS, ...UNFRAMED_HEADERS });
  });

  it.each(["/slice-simulator", "/slice%2Dsimulator", "/slice%2dsimulator?state=1"])(
    "are left to the hook on %s, which the CMS frames",
    (url) => expect(sent(url)).toEqual({}),
  );

  it("survive a path no one can decode", () => {
    expect(sent("/%zz")).toEqual({ ...SECURITY_HEADERS, ...UNFRAMED_HEADERS });
  });
});
