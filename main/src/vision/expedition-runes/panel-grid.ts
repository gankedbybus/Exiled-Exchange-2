// Whole-panel reading of the starred (gilded) slots.
//
// panel-detector.ts splits every row into cells on its own, so a bright capture,
// a glyph with a long vertical stroke or one missed border loses that row's
// gilding. The panel has more structure than that, and it holds on every capture
// checked: the rune cells of ALL rows sit on one grid (same left edge, same
// pitch, tall rows included), and the gilded frame marks a slot POSITION, so it
// is in the same column(s) on every row long enough to have it.
//
// So: fit one grid to all rows together, then measure gold just outside both
// edges of each slot. The renderer, which knows how many runes each row has,
// takes the median per column (applyPanelStars in rune-value.ts).
//
// Plain arrays, no OpenCV: it only needs grey levels and one colour test.

import type { ImageData } from "../utils";
import type { RowBand } from "./panel-detector";

/** Slots measured per row. The longest recipe has 9 runes. */
export const GRID_SLOTS = 10;

/** Cell width over pitch; the rest is the gutter the gilded frame is drawn in. */
const CELL_SHARE = 0.815;
/** Half the gutter: far enough to reach the slot's own frame, not its neighbour's. */
const GUTTER_REACH = 0.1;
/** Pitch search range and typical value, as fractions of the region's width. */
const PITCH_MIN = 0.05;
const PITCH_MAX = 0.14;
const PITCH_TYPICAL = 0.078;
/** Only breaks ties between grids that fit about equally well (e.g. a sub-multiple of the pitch). */
const PITCH_PRIOR = 0.15;
const OFFSET_PRIOR = 0.02;
/** How far in from the region's left edge the first cell may start. */
const MAX_LEFT = 0.3;
/** A frame line is this much darker than the pixels 3px either side of it. */
const LINE_CONTRAST = 12;
const LINE_COVERAGE = 0.6;
/** Less than an exact hit, or a grid a few px off ties with the true one. */
const NEAR_HIT = 0.85;
/**
 * Share of expected cell borders that must be found. Right grids measured
 * 0.71-1.00; the wrong ones (panels with most rows undetected) 0.37 and 0.56.
 */
const MIN_FIT = 0.65;

export interface PanelGrid {
  /** left edge of the first cell, px */
  x: number;
  pitch: number;
  fit: number;
}

function greyLevels(image: ImageData): Float32Array {
  const { data } = image;
  const out = new Float32Array(image.width * image.height);
  for (let i = 0, p = 0; i < out.length; i++, p += 4) {
    out[i] = 0.114 * data[p] + 0.587 * data[p + 1] + 0.299 * data[p + 2];
  }
  return out;
}

/** Same gold test as the cell splitter (hue 20-32 of 180, saturation >= 100), on one BGRA pixel. */
function isGold(data: Uint8Array, p: number): boolean {
  const b = data[p];
  const g = data[p + 1];
  const r = data[p + 2];
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  // Gold hues always have red as the maximum up to hue 30, green just past it.
  if (d === 0 || max === b || (d / max) * 255 < 100) return false;
  const hue = max === r ? ((g - b) / d) * 30 : ((b - r) / d + 2) * 30;
  return hue >= 19.5 && hue <= 32.5;
}

/** Per column, the share of rows that have a vertical frame line there (1px off counts slightly less). */
function lineShare(grey: Float32Array, image: ImageData, bands: RowBand[]): Float32Array {
  const { width, height } = image;
  const shortest = Math.min(...bands.map((b) => b.bottom - b.top));
  // The middle of the icon strip; tall rows keep it at the top.
  const cell = Math.min(PITCH_TYPICAL * width, 0.9 * shortest);
  const hits = new Float32Array(width);
  for (const { top } of bands) {
    const from = Math.round(top + 0.2 * cell);
    const to = Math.min(height, Math.round(top + 0.8 * cell));
    if (to <= from) continue;
    const line = new Uint8Array(width);
    for (let x = 3; x < width - 3; x++) {
      let n = 0;
      for (let y = from; y < to; y++) {
        const k = y * width + x;
        if ((grey[k - 3] + grey[k + 3]) / 2 - grey[k] > LINE_CONTRAST) n++;
      }
      if (n >= LINE_COVERAGE * (to - from)) line[x] = 1;
    }
    for (let x = 0; x < width; x++) {
      if (line[x]) hits[x]++;
      else if (line[x - 1] || line[x + 1]) hits[x] += NEAR_HIT;
    }
  }
  return hits.map((h) => h / bands.length);
}

/** The grid whose cell borders best match frame lines shared by the rows, or null when none is convincing. */
export function fitPanelGrid(
  grey: Float32Array,
  image: ImageData,
  bands: RowBand[],
): PanelGrid | null {
  if (bands.length === 0) return null;
  const { width } = image;
  const shares = lineShare(grey, image, bands);
  const shortest = Math.min(...bands.map((b) => b.bottom - b.top));
  const maxPitch = Math.min(PITCH_MAX * width, 1.15 * shortest);
  // Within 3px of the border there is nothing to compare against, so a cropped
  // first border is given partial credit rather than counted as missing.
  const at = (x: number) => (x < 3 ? 0.7 : (shares[x] ?? 0));

  let best: PanelGrid | null = null;
  let bestScore = -Infinity;
  for (let pitch = PITCH_MIN * width; pitch <= maxPitch; pitch += 0.25) {
    const pitchPenalty =
      PITCH_PRIOR * Math.abs(pitch / width / PITCH_TYPICAL - 1);
    for (let x = 0; x < MAX_LEFT * width; x++) {
      // Every recipe has at least two runes; slots 3 and 4 are only in some rows.
      let fit = 0;
      for (let k = 0; k < 4; k++) {
        const left = Math.round(x + k * pitch);
        const right = Math.round(x + (k + CELL_SHARE) * pitch);
        fit += (k < 2 ? 1 : 0.5) * (at(left) + at(right));
      }
      fit /= 6;
      // Rows of many runes fit just as well shifted a whole cell: prefer the leftmost.
      const score = fit - pitchPenalty - (OFFSET_PRIOR * x) / pitch;
      if (score > bestScore) {
        bestScore = score;
        best = { x, pitch, fit };
      }
    }
  }
  return best && best.fit >= MIN_FIT ? best : null;
}

/**
 * Gold per slot for each row band: the share of the slot's height with a gold
 * pixel just outside its left edge or its right edge, whichever is lower. The
 * lower one because a gilded frame encloses its slot; a single gold side is the
 * neighbour's. Null when no grid fits, and the per-row reading is all there is.
 *
 * Measured (medians per column): gilded 0.25-0.77, plain at most 0.02.
 */
export function measureSlotGold(
  image: ImageData,
  bands: RowBand[],
): number[][] | null {
  const grid = fitPanelGrid(greyLevels(image), image, bands);
  if (!grid) return null;
  const { width, height, data } = image;
  const reach = GUTTER_REACH * grid.pitch;

  return bands.map(({ top }) => {
    const y0 = Math.round(top + 0.2 * grid.pitch);
    const y1 = Math.min(height, Math.round(top + 0.8 * grid.pitch));
    const coverage = (from: number, to: number): number => {
      const x0 = Math.max(0, Math.round(from));
      const x1 = Math.min(width - 1, Math.round(to));
      if (y1 <= y0) return 0;
      let n = 0;
      for (let y = y0; y < y1; y++) {
        for (let x = x0; x <= x1; x++) {
          if (isGold(data, (y * width + x) * 4)) {
            n++;
            break;
          }
        }
      }
      return n / (y1 - y0);
    };
    return Array.from({ length: GRID_SLOTS }, (_, k) => {
      const left = grid.x + k * grid.pitch;
      const right = left + CELL_SHARE * grid.pitch;
      return Math.min(coverage(left - reach, left), coverage(right, right + reach));
    });
  });
}
