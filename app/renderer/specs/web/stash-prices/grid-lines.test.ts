import { describe, expect, it } from "vitest";
import { readGridLayout } from "@/web/stash-prices/grid-lines";
import {
  type Grid,
  QUAD_SIDE,
  scaleGrid,
  stashGrid,
  type TabLayout,
} from "@/web/stash-prices/stash-grid";
import { drawScaled } from "./fake-capture";
import { realFullTab, realHdrTab, realRingTab, realTab } from "./grid-captures";
import {
  DRAWING_MS,
  LAYOUTS,
  type SyntheticItem,
  SyntheticFrame,
} from "./synthetic-stash";

const gridOf = (layout: TabLayout): Grid =>
  stashGrid({ width: 1920, height: 1080, dpr: 1 }, layout, {
    unit: "px",
    left: 0,
    top: 0,
    cell: 0,
  });

/** Fills a tab from the top left, a column at a time, but for the last `free` cells. */
function fullTab(side: number, free: number): SyntheticItem[] {
  return Array.from({ length: side * side - free }, (_, at) => ({
    x: Math.floor(at / side),
    y: at % side,
    w: 1,
    h: 1,
  }));
}

function drawn(layout: TabLayout, items: SyntheticItem[], dark = false) {
  return new SyntheticFrame(900, 830)
    .gameWorld(dark)
    .stash(gridOf(layout), layout.quad ? QUAD_SIDE : 12, items);
}

describe("readGridLayout", () => {
  // Scaling without smoothing drops some lines; the app scales a 2160 pixel high window to
  // 0.61. The controller captures come from 1440 pixels, where it is 0.89: at 0.61 they keep too few lines
  it.each(
    LAYOUTS.flatMap((layout) =>
      (layout.controller ? [1, 0.89, 0.75] : [1, 0.75, 0.61]).map((scale) => ({
        ...layout,
        scale,
      })),
    ),
  )("tells a real tab from the other layouts: %o", ({ scale, ...layout }) => {
    const real = realTab(layout);
    const image = drawScaled(real.image, { ...real.image, scale });

    expect(
      readGridLayout(image, (other) => scaleGrid(real.gridOf(other), scale)),
    ).toEqual(layout);
  });

  it("still reads a real grid that is 1 or 2 pixels off, and none that is half a cell off", () => {
    for (const layout of LAYOUTS) {
      const real = realTab(layout);
      const moved = (by: number) => (other: TabLayout) => {
        const grid = real.gridOf(other);
        return { ...grid, left: grid.left + by, top: grid.top + by };
      };

      // Two pixels is half of the way between the controller layout's two places
      const off = layout.controller ? 1 : 2;
      expect(readGridLayout(real.image, moved(off))).toEqual(layout);
      expect(readGridLayout(real.image, moved(7))).toBeNull();
    }
  });

  it("tells the two places of the controller layout apart with HDR on, also a pixel off", () => {
    const { image, gridOf } = realHdrTab();

    for (const by of [-1, 0, 1]) {
      const moved = (layout: TabLayout) => {
        const grid = gridOf(layout);
        return { ...grid, top: grid.top + by };
      };
      expect(readGridLayout(image, moved)).toEqual({
        quad: true,
        folder: false,
        controller: true,
      });
    }
  });

  it("returns null for a real normal tab with the grid half a cell to the side, whose lines look like a quad tab's", () => {
    for (const layout of LAYOUTS) {
      const real = realTab(layout);
      const aside = (other: TabLayout) => {
        const grid = real.gridOf(other);
        // The crop is too small to tell the other layout apart, which the whole stash does
        if (other.controller !== layout.controller)
          return { ...grid, left: 1000 };
        const cell = other.quad ? grid.cell * 2 : grid.cell;
        return { ...grid, left: grid.left + cell / (layout.quad ? 4 : 2) };
      };

      expect(readGridLayout(real.image, aside)).toBeNull();
    }
  });

  it("returns null for a real quad tab with the grid off, where the lines between show in one direction only", () => {
    const { image, gridOf } = realTab({
      quad: true,
      folder: true,
      controller: true,
    });
    const off = (layout: TabLayout) => {
      const grid = gridOf(layout);
      const cell = layout.quad ? grid.cell : grid.cell / 2;
      return {
        ...grid,
        left: grid.left + cell / 2,
        top: grid.top + cell * 0.75,
      };
    };

    expect(readGridLayout(image, off)).toBeNull();
  });

  it.each([1, 0.8, 0.61])(
    "reads a real tab through its items when no cell is empty, at a scale of %d",
    (scale) => {
      const { image, gridOf } = realFullTab();

      expect(
        readGridLayout(drawScaled(image, { ...image, scale }), (layout) =>
          scaleGrid(gridOf(layout), scale),
        ),
      ).toEqual({ quad: false, folder: true, controller: false });
    },
  );

  // The app scales a 1440 pixel high window to 0.89, and the grid can be a pixel off
  it.each([1, 0.89, 0.75])(
    "reads a real tab full of rings, whose art covers the middle of every side, at a scale of %d",
    (scale) => {
      const { image, gridOf } = realRingTab();
      const scaled = drawScaled(image, { ...image, scale });

      for (const by of [-1, 0, 1]) {
        expect(
          readGridLayout(scaled, (layout) => {
            const grid = gridOf(layout);
            return scaleGrid({ ...grid, top: grid.top + by }, scale);
          }),
        ).toEqual({ quad: false, folder: false, controller: false });
      }
    },
  );

  it.each(LAYOUTS)(
    "reads a drawn tab that is empty, half full and almost full, and a full quad one: %o",
    (layout) => {
      const side = layout.quad ? QUAD_SIDE : 12;
      for (const free of [side * side, (side * side) / 2, 2 * side, 6, 0]) {
        const items = fullTab(side, free);
        for (const dark of [false, true]) {
          expect(readGridLayout(drawn(layout, items, dark), gridOf)).toEqual(
            layout,
          );
        }
      }
    },
    DRAWING_MS,
  );

  it.each(LAYOUTS)(
    "reads a drawn tab without a free cell, whose art almost reaches the lines: %o",
    (layout) => {
      const items = fullTab(layout.quad ? QUAD_SIDE : 12, 0);
      const large = items
        .filter(({ x, y }) => x % 2 === 0 && y % 3 === 0)
        .map((item) => ({ ...item, w: 2, h: 3, art: 0.8 }));

      for (const full of [
        items.map((item) => ({ ...item, art: 0.9 })),
        large,
      ]) {
        expect(readGridLayout(drawn(layout, full), gridOf)).toEqual(layout);
      }
    },
  );

  it("returns null for a scene and a dark scene", () => {
    for (const image of [
      new SyntheticFrame(700, 800).gameWorld(),
      new SyntheticFrame(700, 800).gameWorld(true),
    ]) {
      expect(readGridLayout(image, gridOf)).toBeNull();
    }
  });
});
