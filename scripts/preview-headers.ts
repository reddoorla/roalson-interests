import type { Connect, Plugin } from "vite";

import { SECURITY_HEADERS, UNFRAMED_HEADERS } from "../src/lib/security/headers.ts";

/**
 * `vite preview` sends the security headers on prerendered files too, as
 * Netlify does from netlify.toml. Kit's preview server sends a file with none,
 * so only the pages hooks.server.ts answers had them, and a visit that crossed
 * from one kind to the other met two Cross-Origin-Opener-Policy values.
 * Chromium then drops the history entry's state and scroll position on a
 * reload, and the restored page lands at the top.
 *
 * The slice simulator is left to the hook: it is framed by the CMS and must
 * not carry the headers that forbid it ($lib/security/cms-framing).
 */
function isSimulator(url = "") {
  try {
    // As kit routes it: `/slice%2Dsimulator` is the same page.
    return decodeURI(url.replace(/%2d/gi, "-")).startsWith("/slice-simulator");
  } catch {
    return false;
  }
}

export const setPreviewHeaders: Connect.NextHandleFunction = (request, response, next) => {
  if (!isSimulator(request.url)) {
    for (const [name, value] of Object.entries({ ...SECURITY_HEADERS, ...UNFRAMED_HEADERS })) {
      response.setHeader(name, value);
    }
  }
  next();
};

export function previewHeaders(): Plugin {
  return {
    name: "reddoor-preview-headers",
    configurePreviewServer(server) {
      server.middlewares.use(setPreviewHeaders);
    },
  };
}
