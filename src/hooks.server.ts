import { prerendered } from "$app/manifest";
import type { Handle } from "@sveltejs/kit/hooks";

import { legacyRedirect, orListing } from "$lib/legacy-redirects";
import { isCmsFramedRoute, widenFrameAncestors } from "$lib/security/cms-framing";
import { HSTS, SECURITY_HEADERS, UNFRAMED_HEADERS } from "$lib/security/headers";

export const handle: Handle = async ({ event, resolve }) => {
  // The old www.roalson.com's URLs, which reach here and nowhere else
  // ($lib/legacy-redirects says why).
  const legacy = legacyRedirect(event.url.pathname);
  if (legacy) {
    const location = orListing(legacy, prerendered);
    return new Response(null, {
      // A listing can come back, and browsers keep a 301: only the address an
      // old URL will always have is permanent.
      status: location === legacy ? 301 : 302,
      headers: { location, "Strict-Transport-Security": HSTS },
    });
  }

  const response = await resolve(event);
  // The one route Prismic's builders frame from another origin
  // ($lib/security/cms-framing says why it carries no X-Frame-Options).
  const cmsFramed = isCmsFramedRoute(event.route.id);

  for (const [name, value] of Object.entries(SECURITY_HEADERS)) response.headers.set(name, value);
  if (cmsFramed) {
    response.headers.delete("X-Frame-Options");
    const policy = response.headers.get("Content-Security-Policy");
    if (policy) response.headers.set("Content-Security-Policy", widenFrameAncestors(policy));
  } else {
    for (const [name, value] of Object.entries(UNFRAMED_HEADERS)) response.headers.set(name, value);
  }

  return response;
};
