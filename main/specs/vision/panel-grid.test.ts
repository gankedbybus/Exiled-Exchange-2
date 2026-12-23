import { describe, it, expect } from "vitest";
import { measureSlotGold } from "../../src/vision/expedition-runes/panel-grid";

type Rgb = [number, number, number];
const PARCHMENT: Rgb = [200, 180, 150];
const LINE: Rgb = [90, 50, 25];
const GOLD: Rgb = [215, 165, 60];
const PITCH = 40;
const CELL = 33;
const LEFT = 14;

/** Draws reward rows the way the panel lays them out: one grid, `starred` columns framed in gold. */
function drawPanel(
  runesPerRow: number[],
  starred: number[],
  opts: { gildGlyph?: number; tallRow?: number } = {},
) {
  const width = 510;
  const height = 20 + runesPerRow.length * 90;
  const data = new Uint8Array(width * height * 4);
  const fill = (x0: number, y0: number, w: number, h: number, [r, g, b]: Rgb) => {
    for (let y = y0; y < y0 + h; y++)
      for (let x = Math.max(0, x0); x < x0 + w; x++) data.set([b, g, r, 255], (y * width + x) * 4);
  };
  fill(0, 0, width, height, PARCHMENT);
  let top = 5;
  const bands = runesPerRow.map((runes, row) => {
    const tall = opts.tallRow === row;
    const band = { top, bottom: top + (tall ? 80 : 42) };
    for (let k = 0; k < runes; k++) {
      const x = LEFT + k * PITCH;
      const y = top + 4;
      if (starred.includes(k)) fill(x - 3, y - 3, CELL + 7, CELL + 7, GOLD);
      fill(x, y, CELL + 1, CELL + 1, LINE);
      fill(x + 2, y + 2, CELL - 3, CELL - 3, PARCHMENT);
      // a glyph stroke somewhere different in every cell
      fill(x + 8 + ((row * 7 + k * 5) % 14), y + 6, 2, 20, opts.gildGlyph === k ? GOLD : LINE);
    }
    top = band.bottom + 6;
    return band;
  });
  return { image: { width, height, data }, bands };
}

const starredSlots = (gold: number[]) => gold.flatMap((g, i) => (g >= 0.15 ? [i] : []));

describe("measureSlotGold", () => {
  it("finds the starred column on every row that has it, and nothing past the row's end", () => {
    const { image, bands } = drawPanel([4, 4, 4, 2, 2, 1], [1]);
    const gold = measureSlotGold(image, bands)!;
    expect(gold.map(starredSlots)).toEqual([[1], [1], [1], [1], [1], []]);
  });

  it("reads two starred columns, neighbours included", () => {
    const apart = drawPanel([6, 6, 5], [1, 4]);
    expect(measureSlotGold(apart.image, apart.bands)!.map(starredSlots)).toEqual([[1, 4], [1, 4], [1, 4]]);
    const adjacent = drawPanel([6, 6, 5], [1, 2]);
    expect(measureSlotGold(adjacent.image, adjacent.bands)!.map(starredSlots)).toEqual([[1, 2], [1, 2], [1, 2]]);
  });

  it("does not take a rune drawn in gold ink for a star", () => {
    const { image, bands } = drawPanel([5, 5, 4], [], { gildGlyph: 3 });
    expect(measureSlotGold(image, bands)!.map(starredSlots)).toEqual([[], [], []]);
  });

  it("keeps to the icon strip of a tall row", () => {
    const { image, bands } = drawPanel([6, 4, 4], [2], { tallRow: 0 });
    expect(measureSlotGold(image, bands)!.map(starredSlots)).toEqual([[2], [2], [2]]);
  });

  it("returns null rather than guess when there are no cells or no rows", () => {
    const { image, bands } = drawPanel([0, 0, 0], []);
    expect(measureSlotGold(image, bands)).toBeNull();
    expect(measureSlotGold(image, [])).toBeNull();
  });
});
