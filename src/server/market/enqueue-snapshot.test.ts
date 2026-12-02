import { describe, expect, it, vi } from "vitest";
import type { TxContext } from "../db/client";
import { enqueueSnapshot } from "./enqueue-snapshot";

describe("enqueueSnapshot", () => {
  it("gives a pasilla-only correction its own job key, and a repeat of the same versions the same one", async () => {
    const send = vi.fn(async () => "job");
    const versions = (pasilla: number) => [
      { indicator: "FNC_FR94", version: 1 },
      { indicator: "KC_CLOSE", version: 1 },
      { indicator: "FNC_PASILLA", version: pasilla },
    ];
    for (const pasilla of [1, 2, 2]) await enqueueSnapshot({} as TxContext, { send }, "2026-11-30", versions(pasilla));
    const keys = send.mock.calls.map((call) => (call as unknown as [string, unknown, { singletonKey: string }])[2].singletonKey);
    expect(keys[1]).not.toBe(keys[0]);
    expect(keys[2]).toBe(keys[1]);
  });
});
