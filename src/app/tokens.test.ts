import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync("src/app/globals.css", "utf8");

/** Reads `--name: #hex;` declarations of one block (`:root` or `.dark`). */
function block(selector: string): Record<string, string> {
  const body = css.split(`${selector} {`)[1]?.split("\n}")[0] ?? "";
  return Object.fromEntries([...body.matchAll(/--([a-z0-9-]+):\s*(#[0-9a-f]{6});/gi)].map((m) => [m[1], m[2]]));
}

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

/** [text token, background token]: every pair that carries text must pass WCAG AA (4.5:1). */
const PAIRS: [string, string][] = [
  ["foreground", "background"],
  ["card-foreground", "card"],
  ["muted-foreground", "background"],
  ["muted-foreground", "card"],
  ["primary-foreground", "primary"],
  ["primary", "background"],
  ["solid-foreground", "destructive"],
  ["solid-foreground", "success"],
  ["solid-foreground", "info"],
  ["warning-solid-foreground", "warning"],
  ["destructive-foreground", "card"],
  ["success-foreground", "card"],
  ["warning-foreground", "card"],
  ["info-foreground", "card"],
  ["sidebar-accent-foreground", "sidebar-accent"],
];

describe.each([":root", ".dark"])("tokens %s", (selector) => {
  const tokens = block(selector);
  const light = block(":root");
  const get = (name: string) => tokens[name] ?? light[name];
  it.each(PAIRS)("%s on %s passes AA", (fg, bg) => {
    expect(contrast(get(fg), get(bg))).toBeGreaterThanOrEqual(4.5);
  });
});
