import { describe, expect, it } from "vitest";
import { overRateLimit, submittedTooFast } from "../abuse";

describe("submittedTooFast", () => {
  it("flags a stamp from under the minimum fill time", () => {
    expect(submittedTooFast(Date.now() - 200)).toBe(true);
  });

  it("allows a stamp from a normal fill time", () => {
    expect(submittedTooFast(Date.now() - 5000)).toBe(false);
  });

  it("never penalizes a missing stamp by default", () => {
    expect(submittedTooFast(0)).toBe(false);
  });

  it("flags a missing stamp when the stamp is required", () => {
    expect(submittedTooFast(0, { requireStamp: true })).toBe(true);
  });

  it("still allows a normal fill time when the stamp is required", () => {
    expect(submittedTooFast(Date.now() - 5000, { requireStamp: true })).toBe(false);
  });
});

function fakeKv() {
  const store = new Map<string, string>();
  return {
    async get(key: string) {
      return store.get(key) ?? null;
    },
    async put(key: string, value: string) {
      store.set(key, value);
    },
  };
}

describe("overRateLimit", () => {
  it("allows submissions up to the limit, then blocks", async () => {
    const env = { CONFIG: fakeKv() } as unknown as Env;
    for (let i = 0; i < 3; i++) {
      expect(await overRateLimit(env, "test_rl", "1.2.3.4", 3)).toBe(false);
    }
    expect(await overRateLimit(env, "test_rl", "1.2.3.4", 3)).toBe(true);
  });

  it("tracks IPs independently", async () => {
    const env = { CONFIG: fakeKv() } as unknown as Env;
    expect(await overRateLimit(env, "test_rl", "1.1.1.1", 1)).toBe(false);
    expect(await overRateLimit(env, "test_rl", "2.2.2.2", 1)).toBe(false);
  });

  it("never blocks when KV throws", async () => {
    const env = {
      CONFIG: {
        get: async () => {
          throw new Error("kv down");
        },
        put: async () => {},
      },
    } as unknown as Env;
    expect(await overRateLimit(env, "test_rl", "1.2.3.4", 1)).toBe(false);
  });
});
