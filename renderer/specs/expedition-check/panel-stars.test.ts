import { describe, it, expect } from "vitest";
import { applyPanelStars, type ResolvedRune, type RowStrip } from "@/web/expedition-check/rune-value";

const row = (n: number, read: (boolean | null)[] = []): ResolvedRune[] =>
  Array.from({ length: n }, (_, index) => ({
    index,
    runeId: `r${index}`,
    rating: "unrated" as const,
    why: null,
    carriesForward: read[index] ?? null,
    tier: "none" as const,
  }));
const strip = (...slotGold: number[]): RowStrip => ({ cells: [], slotGold });
const stars = (rows: ResolvedRune[][]) => rows.map((r) => r.map((x) => x.carriesForward));

describe("applyPanelStars", () => {
  it("applies the panel's starred column to every row, unread rows included", () => {
    const out = applyPanelStars([row(3), row(2), row(2)], [strip(0, 0.7, 0), null, strip(0, 0.5, 0)]);
    expect(stars(out)).toEqual([[false, true, false], [false, true], [false, true]]);
  });

  it("overrules one row's wrong reading", () => {
    const out = applyPanelStars([row(2, [true, true]), row(2), row(2)], [strip(0, 0.6), strip(0, 0.6), strip(0.4, 0.1)]);
    expect(stars(out)).toEqual([[false, true], [false, true], [false, true]]);
  });

  it("a row too short for a slot does not vote it down", () => {
    const out = applyPanelStars([row(3), row(1), row(1)], [strip(0, 0, 0.6), strip(0, 0, 0), strip(0, 0, 0)]);
    expect(stars(out)[0]).toEqual([false, false, true]);
  });

  it("keeps the per-row answer when no grid was measured", () => {
    const out = applyPanelStars([row(2, [false, true]), []], [{ cells: [] }, null]);
    expect(stars(out)).toEqual([[false, true], []]);
  });
});
