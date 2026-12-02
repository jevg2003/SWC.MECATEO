import { describe, expect, it } from "vitest";
import { DEFAULT_SIGNAL_RULES } from "../rules/default-rules";
import { detectSignals, type SignalRule } from "./detect-signals";
import { THRESHOLDS, clock, makeBriefingSignal, makeInputs } from "./test-data";

describe("detectSignals", () => {
  it("runs every rule and sorts by severity, then newest first", () => {
    const news = {
      id: "n1",
      title: "Sube el precio interno del café",
      url: "https://news.test/1",
      outlet: "Medio",
      publishedAt: "2026-10-19T12:00:00.000Z",
      via: "rss" as const,
      matchedTerms: [],
      matches: [],
      provenance: { sourceId: "news-rss" as const, url: "https://news.test/1", fetchedAt: "2026-10-20T15:00:00.000Z", license: "l", attribution: "Medio" },
    };
    const inputs = makeInputs({ news: [news], newsTermGroups: [{ id: "coffee", label: "Café", terms: ["café"] }] });
    expect(detectSignals(inputs, DEFAULT_SIGNAL_RULES, clock, THRESHOLDS).map((signal) => [signal.ruleId, signal.severity])).toEqual([
      ["trm.daily-move.v1", "alert"],
      ["news.keyword-mention.v1", "info"],
    ]);
  });

  it("is deterministic: the same inputs give the same ids", () => {
    const first = detectSignals(makeInputs(), DEFAULT_SIGNAL_RULES, clock, THRESHOLDS).map((signal) => signal.id);
    const second = detectSignals(makeInputs(), DEFAULT_SIGNAL_RULES, clock, THRESHOLDS).map((signal) => signal.id);
    expect(second).toEqual(first);
  });

  it("removes duplicates produced by different rules or repeated inputs", () => {
    const duplicate: SignalRule = () => [makeBriefingSignal("dup", "2026-10-01T05:00:00.000Z")];
    const signals = detectSignals(makeInputs(), [duplicate, duplicate], clock, THRESHOLDS);
    expect(signals).toHaveLength(1);
  });

  it("passes the thresholds to the rules", () => {
    const strict = { ...THRESHOLDS, trmDailyMovePct: 5, trmDailyAlertPct: 10 };
    expect(detectSignals(makeInputs(), DEFAULT_SIGNAL_RULES, clock, strict)).toEqual([]);
  });

  it("returns an empty list when there is nothing to report", () => {
    const inputs = makeInputs({ trmRecords: [] });
    expect(detectSignals(inputs, DEFAULT_SIGNAL_RULES, clock, THRESHOLDS)).toEqual([]);
  });
});
