import { describe, expect, it } from "vitest";
import { readFlags } from "./flags";

describe("readFlags", () => {
  it("defaults the media feeds to on and Google News and the FNC PDF to off", () => {
    expect(readFlags({})).toEqual({ newsRss: true, googleNews: false, fncPdf: false, nyCoffee: false });
  });

  it("turns the media feeds off with false, 0, off or no (any case)", () => {
    for (const value of ["false", "0", "OFF", " No "]) expect(readFlags({ FEATURE_NEWS_RSS: value }).newsRss).toBe(false);
    expect(readFlags({ FEATURE_NEWS_RSS: "banana" }).newsRss).toBe(true);
  });

  it("turns Google News and the FNC PDF on only with true, 1, on or yes (any case)", () => {
    for (const value of ["true", "1", "ON", " Yes "]) {
      expect(readFlags({ FEATURE_GOOGLE_NEWS: value, FEATURE_FNC_PDF: value })).toMatchObject({ googleNews: true, fncPdf: true });
    }
    expect(readFlags({ FEATURE_GOOGLE_NEWS: "banana", FEATURE_FNC_PDF: "banana" })).toMatchObject({ googleNews: false, fncPdf: false });
  });
});

describe("readFlags: New York coffee", () => {
  it("needs a key and is on by default only with one", () => {
    expect(readFlags({}).nyCoffee).toBe(false);
    expect(readFlags({ NINJAS_API_KEY: "k" }).nyCoffee).toBe(true);
    expect(readFlags({ NINJAS_API_KEY: "k", FEATURE_NY_COFFEE: "off" }).nyCoffee).toBe(false);
    expect(readFlags({ NINJAS_API_KEY: "  ", FEATURE_NY_COFFEE: "true" }).nyCoffee).toBe(false);
  });
});
