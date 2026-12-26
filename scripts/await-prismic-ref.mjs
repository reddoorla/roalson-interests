// A BUILD STARTED BY A PRISMIC PUBLISH WAITS UNTIL PRISMIC SERVES THAT PUBLISH (#228).
//
// Netlify hands a hook build the webhook's payload in INCOMING_HOOK_BODY, and
// a publish names the new master ref in it. On 2026-09-28 a hook build that
// started 20 seconds after a publish prerendered `/` with the old content. So
// before `vite build`, this asks the address the site's client asks until it
// answers with the ref the publish named, twice running, because more than one
// CDN edge can answer.
//
// It never fails a build. Any other build has no such payload and goes straight
// through, and after a minute it goes on with a warning: a second publish can
// have moved the ref past this one, and that ref holds this one's content too.
//
// The payload carries the webhook's secret, so it is never logged.

import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

/** The master ref a Prismic webhook names, or undefined when it names none. */
export function hookMasterRef(body) {
  if (!body) return undefined;
  for (const read of [(s) => s, decodeURIComponent]) {
    try {
      const ref = JSON.parse(read(body))?.masterRef;
      if (typeof ref === "string") return ref;
    } catch {
      // Not in this encoding.
    }
  }
  return undefined;
}

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Whether `url` came to serve `ref` as its master ref within `limit` ms. */
export async function awaitRef({
  url,
  ref,
  fetch = globalThis.fetch,
  now = Date.now,
  sleep = pause,
  limit = 60_000,
}) {
  const start = now();
  let running = 0;
  for (;;) {
    let served;
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(10_000) });
      if (response.ok) served = (await response.json()).refs?.find((r) => r.isMasterRef)?.ref;
    } catch {
      // Asked again below.
    }
    running = served === ref ? running + 1 : 0;
    if (running === 2) return true;
    if (now() - start >= limit) return false;
    await sleep(3_000);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const ref = hookMasterRef(process.env.INCOMING_HOOK_BODY);
  if (ref) {
    const config = JSON.parse(
      readFileSync(new URL("../prismic.config.json", import.meta.url), "utf8"),
    );
    const repository = process.env.VITE_PRISMIC_ENVIRONMENT || config.repositoryName;
    const served = await awaitRef({
      url: `https://${repository}.cdn.prismic.io/api/v2`,
      ref,
    });
    console.log(
      served
        ? `await-prismic-ref: Prismic serves the published ref ${ref}`
        : `await-prismic-ref: WARNING, Prismic never served ${ref} within a minute; building with what it serves`,
    );
  } else if (process.env.INCOMING_HOOK_TITLE) {
    console.log(
      "await-prismic-ref: this hook named no master ref; building with what Prismic serves",
    );
  }
}
