// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { awaitRef, hookMasterRef } from "./await-prismic-ref.mjs";

const api = (ref: string) =>
  Response.json({
    refs: [
      { ref: "release", isMasterRef: false },
      { ref, isMasterRef: true },
    ],
  });

/** A clock that only `sleep` moves. */
function clock() {
  let t = 0;
  return { now: () => t, sleep: async (ms: number) => void (t += ms) };
}

describe("hookMasterRef", () => {
  const body = JSON.stringify({ type: "api-update", masterRef: "new", secret: "s" });

  it("reads the ref a publish names, plain or URL-encoded", () => {
    expect(hookMasterRef(body)).toBe("new");
    expect(hookMasterRef(encodeURIComponent(body))).toBe("new");
  });

  it("is undefined for a git build, an empty hook, a release edit and rubbish", () => {
    for (const other of [undefined, "", "{}", '{"type":"api-update","releases":{}}', "%zz", "null"])
      expect(hookMasterRef(other)).toBeUndefined();
  });
});

describe("awaitRef", () => {
  it("waits out the old ref, and one new answer among old ones", async () => {
    const answers = ["old", "new", "old", "new", "new"];
    const fetch = vi.fn(async () => api(answers.shift()!));
    const c = clock();
    expect(await awaitRef({ url: "u", ref: "new", fetch, ...c })).toBe(true);
    expect(answers).toEqual([]);
  });

  it("gives up rather than failing the build: a later publish moved the ref on", async () => {
    const c = clock();
    const fetch = vi.fn(async () => api("newer"));
    expect(await awaitRef({ url: "u", ref: "new", fetch, ...c, limit: 60_000 })).toBe(false);
    expect(c.now()).toBeGreaterThanOrEqual(60_000);
  });

  it("asks again after a failed request", async () => {
    let n = 0;
    const fetch = vi.fn(async () => {
      if (n++ === 0) throw new Error("reset");
      return n === 2 ? new Response("", { status: 503 }) : api("new");
    });
    expect(await awaitRef({ url: "u", ref: "new", fetch, ...clock() })).toBe(true);
  });
});
