import { describe, expect, it } from "vitest";
import { isFollowed, signalSubject } from "./watch-subject";
import type { Signal } from "../domain/signal";

const makeSignal = (overrides: Partial<Signal>): Signal => ({
  id: "s",
  ruleId: "r",
  ruleText: "t",
  dimension: "market",
  severity: "info",
  kind: "event",
  title: "t",
  detail: "d",
  occurredAt: "2026-10-20T00:00:00.000Z",
  evidence: [],
  provenance: [],
  ...overrides,
});

describe("signalSubject", () => {
  it("links a TRM signal to the trm indicator", () => {
    expect(signalSubject(makeSignal({ ruleId: "trm.daily-move.v1" }))).toEqual({ indicatorId: "trm" });
  });

  it("has no subject when the rule does not read an indicator", () => {
    expect(signalSubject(makeSignal({ ruleId: "news.keyword-mention.v1", evidence: [{ kind: "news", ref: "n1" }] }))).toEqual({});
  });
});

describe("isFollowed", () => {
  it("follows an indicator in the list", () => {
    expect(isFollowed({ indicatorId: "trm" }, { indicators: ["trm"] })).toBe(true);
  });

  it("does not follow a subject-less item nor anything with an empty list", () => {
    expect(isFollowed({}, { indicators: ["trm"] })).toBe(false);
    expect(isFollowed({ indicatorId: "trm" }, { indicators: [] })).toBe(false);
  });
});
