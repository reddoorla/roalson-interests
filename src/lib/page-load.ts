import { error } from "@sveltejs/kit";
import { NotFoundError, RepositoryNotFoundError } from "@prismicio/client";

import type { PageDocument } from "../../prismicio-types";
import { withDocumentLinks } from "$lib/cms-href";
import { PAGE_FETCH_LINKS } from "$lib/fetch-links";
import { pageMeta } from "$lib/page-meta";
import { linkResolver } from "$lib/prismicio";

/** The minimal client surface the loader needs — method syntax keeps the real
 *  `createClient()` return type assignable, and lets tests pass a stub. */
export type PageClient = {
  getByUID(type: "page", uid: string, params?: { fetchLinks?: string[] }): Promise<PageDocument>;
};

/** Await one Prismic lookup, turning ONLY a genuine miss into a 404.
 *
 *  A miss is Prismic's NotFoundError: no document with that uid. Everything
 *  else — an outage, a bad access token, a wrong repository name, a malformed
 *  response — is rethrown so it surfaces as a 5xx at runtime and fails a
 *  prerender loudly instead of baking a false "Page not found" into the build.
 *
 *  Every document route goes through this rather than repeating the catch,
 *  because the one subtle line in it is the one a copy gets wrong:
 *  RepositoryNotFoundError EXTENDS NotFoundError, and means "wrong repository
 *  name", not "no such page". */
export async function orNotFound<T>(lookup: Promise<T>): Promise<T> {
  try {
    return await lookup;
  } catch (err) {
    if (err instanceof NotFoundError && !(err instanceof RepositoryNotFoundError)) {
      error(404, "Page not found");
    }
    throw err;
  }
}

/** Answer 404 before any query when a uid holds a backslash or a control
 *  character. No Prismic uid can hold one, and @prismicio/client does not
 *  escape `\` when it builds the query, so `/foo%5C` (uid `foo\`) would
 *  otherwise throw a ParsingError, which orNotFound rightly rethrows, and the
 *  page would answer 500. Every loader that takes a uid from the URL calls
 *  this first. (Ported from reddoorla/reddoor-starter#262, 2026-12-16.) */
export function notFoundIfUnqueryable(uid: string): void {
  if (/[\\\p{Cc}]/u.test(uid)) error(404, "Page not found");
}

/** Load one `page` document and the layout's head payload for it, with every
 *  linked field its slices' models ask for embedded ($lib/fetch-links) and its
 *  document links resolved (see withDocumentLinks).
 *
 *  (The route loaders answer 404 themselves on the placeholder repo before
 *  calling this, so an unconfigured clone still builds.) */
export async function loadPage(client: PageClient, uid: string) {
  notFoundIfUnqueryable(uid);
  const page = withDocumentLinks(
    await orNotFound(client.getByUID("page", uid, { fetchLinks: PAGE_FETCH_LINKS })),
    linkResolver,
  );
  return { page, ...pageMeta(page) };
}
