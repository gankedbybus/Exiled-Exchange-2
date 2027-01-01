/** Reads which stash grid a frame shows from the lines between its cells: a quad tab has them at half the distance. */

import { type PixelImage, pixelKind } from "./cell-classifier";
import {
  type Grid,
  GRID_PLACES,
  type GridSize,
  QUAD_SIDE,
  type TabLayout,
} from "./stash-grid";

/** The points read along each cell of a line, and how far a line can be from its place, in cells of a quad tab. */
const POINTS = 4;
const TOLERANCE = 0.08;
/** How far beside a line its cells are read, in pixels: the lines are 1 or 2 pixels wide. */
const BESIDE = [1, 2];
/** How much brighter than the cells beside it a line is, as every one in screenshots of the layouts is. */
const MIN_CONTRAST = 8;
/** The share of its points where a line shows. In the test pictures, art and noise look like one at up to 0.45 of them. */
const MIN_SHOWN = 0.5;
/** Art hides the lines inside large items, so the points that it leaves free count too, and a line with fewer is hidden. */
const MIN_FREE = 0.2;
const MIN_SHOWN_FREE = 0.8;
/** How much worse a line fits for each pixel that it is from its place, which tells two places near each other apart. */
const DRIFT_COST = 0.05;
/** The cells of a line that must be in the image. */
const MIN_CELLS = 4;
/** The least share of a grid's lines that show: scaling a frame drops some, and large items hide some. */
const MIN_LINES = 0.3;
/** The least share of the lines between the cells of a normal tab that show in a quad tab. */
const MIN_BETWEEN = 0.35;
/** The same share for a grid that is no tab: 40% of the lines of a quad tab can be at those of a Ritual's window. */
const MIN_BETWEEN_NO_TAB = 0.2;

type Axis = "across" | "down";

/** How well a line fits the image, 0 when it does not show, and whether that is because art hides it. */
interface LineFit {
  fit: number;
  isHidden: boolean;
}

/** The share of the lines that show, without the hidden ones, and how well all of them fit the grid. */
interface LineShare {
  share: number;
  fit: number;
}

/** Returns how bright a pixel is and whether it is of an item's background or an empty cell, or null outside of the image. */
function pointAt(image: PixelImage, x: number, y: number) {
  if (x < 0 || y < 0 || x >= image.width || y >= image.height) return null;
  const at = (y * image.width + x) * 4;
  const [red, green, blue] = [0, 1, 2].map((c) => image.data[at + c]);
  return {
    light: (red + green + blue) / 3,
    isFree: pixelKind(red, green, blue) !== "other",
  };
}

/**
 * Returns how well a line of the grid fits the image, or null when it is outside. The game draws a line straight through
 * the whole tab, so all of its points must show it at the same pixel.
 */
function lineFit(
  image: PixelImage,
  grid: Grid,
  axis: Axis,
  line: number,
  cells: number,
): LineFit | null {
  const byColumn = axis === "across";
  const [lineStart, cellStart] = byColumn
    ? [grid.left, grid.top]
    : [grid.top, grid.left];
  const place = Math.floor(lineStart + line * grid.cell);
  const pointsAt = (beside: number) =>
    Array.from({ length: cells * POINTS }, (_, point) => {
      const along = Math.floor(
        cellStart + ((point + 0.5) / POINTS) * grid.cell,
      );
      return byColumn
        ? pointAt(image, place + beside, along)
        : pointAt(image, along, place + beside);
    });
  const reach = Math.max(1, Math.round(TOLERANCE * grid.cell));
  const widest = reach + Math.max(...BESIDE);
  const rows = Array.from({ length: 2 * widest + 1 }, (_, row) =>
    pointsAt(row - widest),
  );

  const fits: LineFit[] = [];
  for (let drift = -reach; drift <= reach; drift++) {
    for (const beside of BESIDE) {
      const count = { all: 0, shown: 0, free: 0, shownFree: 0 };
      rows[widest + drift].forEach((point, at) => {
        const before = rows[widest + drift - beside][at];
        const after = rows[widest + drift + beside][at];
        if (!point || !before || !after) return;
        const isShown =
          point.light - Math.max(before.light, after.light) >= MIN_CONTRAST;
        count.all += 1;
        if (isShown) count.shown += 1;
        if (!before.isFree || !after.isFree) return;
        count.free += 1;
        if (isShown) count.shownFree += 1;
      });
      if (count.all < MIN_CELLS * POINTS) continue;
      const isReadable = count.free >= count.all * MIN_FREE;
      const shows =
        count.shown >= count.all * MIN_SHOWN ||
        (isReadable && count.shownFree >= count.free * MIN_SHOWN_FREE);
      fits.push({
        fit: shows
          ? (count.shown / count.all) * (1 - DRIFT_COST * Math.abs(drift))
          : 0,
        isHidden: !shows && !isReadable,
      });
    }
  }
  if (fits.length === 0) return null;
  return {
    fit: Math.max(...fits.map(({ fit }) => fit)),
    isHidden: fits.every(({ isHidden }) => isHidden),
  };
}

/** Returns a function that reads the lines of a grid that a normal tab also has (`half` false), or those between them, or null when art hides them. */
function lineShares(image: PixelImage, { columns, rows }: GridSize) {
  return (grid: Grid, axis: Axis, half: boolean): LineShare | null => {
    const [lines, cells] =
      axis === "across" ? [columns, rows] : [rows, columns];
    const all: LineFit[] = [];
    for (let line = half ? 1 : 2; line < lines; line += 2) {
      const fit = lineFit(image, grid, axis, line, cells);
      if (fit) all.push(fit);
    }
    const readable = all.filter(({ isHidden }) => !isHidden);
    if (readable.length === 0) return null;
    return {
      share: readable.filter(({ fit }) => fit > 0).length / readable.length,
      fit: all.reduce((sum, { fit }) => sum + fit, 0) / all.length,
    };
  };
}

/** Returns the place whose lines the picture shows best, with its grid of quad tab cells, or null without any. */
function bestPlace<Place>(
  places: readonly Place[],
  gridOf: (place: Place) => Grid,
  shareOf: ReturnType<typeof lineShares>,
): { place: Place; grid: Grid } | null {
  let best: { place: Place; grid: Grid; fit: number } | null = null;
  for (const place of places) {
    const grid = gridOf(place);
    const down = shareOf(grid, "down", false);
    const across = shareOf(grid, "across", false);
    if (!down || !across) continue;
    if (Math.min(down.share, across.share) < MIN_LINES) continue;
    const fit = down.fit + across.fit;
    if (best === null || fit > best.fit) best = { place, grid, fit };
  }
  return best;
}

/** Returns whether the lines between those of a normal tab show, for each direction where art does not hide them. */
function betweenLines(
  grid: Grid,
  shareOf: ReturnType<typeof lineShares>,
  minShare: number,
): boolean[] {
  return (["across", "down"] as const)
    .map((axis) => shareOf(grid, axis, true))
    .filter((between) => between !== null)
    .map(({ share }) => share >= minShare);
}

/** Returns the place of a grid of normal cells that is no tab, such as the window of a Ritual, or null without one. */
export function readGridPlace<Place>(
  image: PixelImage,
  places: readonly Place[],
  gridOf: (place: Place) => Grid,
  { columns, rows }: GridSize,
): Place | null {
  const shareOf = lineShares(image, { columns: columns * 2, rows: rows * 2 });
  const best = bestPlace(
    places,
    (place) => {
      const grid = gridOf(place);
      return { ...grid, cell: grid.cell / 2 };
    },
    shareOf,
  );
  if (best === null) return null;
  const between = betweenLines(best.grid, shareOf, MIN_BETWEEN_NO_TAB);
  return between.includes(true) ? null : best.place;
}

/**
 * Returns the layout of the grid that a frame shows, for any normal or quad tab, empty and full ones too. Returns null
 * without a grid in one of its places, or with lines that fit no layout.
 */
export function readGridLayout(
  image: PixelImage,
  gridOf: (layout: TabLayout) => Grid,
): TabLayout | null {
  const shareOf = lineShares(image, { columns: QUAD_SIDE, rows: QUAD_SIDE });
  // With HDR on, the lines are bright enough to fit both places of the controller layout, so the best fit counts
  const best = bestPlace(
    GRID_PLACES,
    (place) => gridOf({ quad: true, ...place }),
    shareOf,
  );
  if (best === null) return null;
  // A grid half a cell to the side finds a normal tab's lines between its own in one direction only
  const between = new Set(betweenLines(best.grid, shareOf, MIN_BETWEEN));
  return between.size > 1 ? null : { quad: between.has(true), ...best.place };
}
