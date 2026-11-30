import { describe, expect, it } from "vitest";
import { DIMENSION_ICONS, EVIDENCE_KIND_ICONS, SEVERITY_ICONS, TIMELINE_KIND_ICONS } from "./event-icons";

describe("event icon maps", () => {
  it.each([
    ["dimension", DIMENSION_ICONS, 2],
    ["severity", SEVERITY_ICONS, 3],
    ["timeline kind", TIMELINE_KIND_ICONS, 2],
    ["evidence kind", EVIDENCE_KIND_ICONS, 2],
  ])("%s covers every value with a renderable icon", (_name, map, size) => {
    const icons = Object.values(map);
    expect(icons).toHaveLength(size);
    for (const icon of icons) expect(icon).toBeTruthy();
  });

  it("uses the same icon for the same concept across maps", () => {
    expect(TIMELINE_KIND_ICONS.news).toBe(DIMENSION_ICONS.news);
    expect(EVIDENCE_KIND_ICONS.news).toBe(TIMELINE_KIND_ICONS.news);
  });
});
