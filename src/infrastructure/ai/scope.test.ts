import type { ToolSet } from "ai";
import { describe, expect, it } from "vitest";
import { scopeTools } from "./scope";

const tools = Object.fromEntries(
  ["get_trm", "get_alerts", "get_price_band", "get_operations_summary", "get_news", "search_documents", "web_search"].map((name) => [name, {}]),
) as unknown as ToolSet;
const names = (set: ToolSet) => Object.keys(set).sort();

describe("scopeTools", () => {
  it("leaves every tool when there is no scope", () => {
    expect(scopeTools(tools, undefined)).toBe(tools);
    expect(names(scopeTools(tools, { documents: true }))).toEqual(names(tools));
  });

  it("removes the document search when documents are off", () => {
    expect(names(scopeTools(tools, { documents: false }))).not.toContain("search_documents");
  });

  it("keeps only the data tools of the allowed screens, and never touches web search", () => {
    const result = names(scopeTools(tools, { documents: true, pages: ["precio"] }));
    expect(result).toEqual(["get_price_band", "search_documents", "web_search"]);
  });

  it("an empty list of screens removes every screen tool but keeps documents and web search", () => {
    expect(names(scopeTools(tools, { documents: true, pages: [] }))).toEqual(["search_documents", "web_search"]);
  });
});
