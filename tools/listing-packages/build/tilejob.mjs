// Which render a tile request belongs to (#292). Every render tags its imagery requests with its own number
// (maps.mjs, transformRequest),
// so one that arrives late, from the map of an earlier job, is never charged to the job running by then.
const TAG = /&mapjob=(\d+)$/;

/** The request's real URL, and the run it belongs to if that is the one running, else null. */
export function owner(url, current) {
  const id = url.match(TAG)?.[1];
  return { url: url.replace(TAG, ''), run: current && id === String(current.id) ? current : null };
}
