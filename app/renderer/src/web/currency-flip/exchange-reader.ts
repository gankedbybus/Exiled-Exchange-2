import type { TextLine, TextReading, TextWord } from "@ipc/text-reading";
import type { TextImage } from "@/web/expedition-prices/reward-text-image";
import type { PixelImage } from "@/web/stash-prices/cell-classifier";
import type { GameFrame } from "@/web/screen-reading/game-frame";
import { frameMapping, type Viewport } from "@/web/stash-prices/stash-grid";
import { readRatioText } from "./ratio-digits";

// The window scales with the height of the game window. These are shares of that height, measured on a capture of 1440
const NAMES_APART = 665 / 1440;
const LEFT_TOLERANCE = 18 / 1440;
const ROW_TOLERANCE = 12 / 1440;
// A long name is on two lines, above and below the middle of its box
const NAME_REACH = 30 / 1440;
const NAME_WIDTH = 245 / 1440;
// Less than the space between the icon and the name
const NAME_MARGIN = 3 / 1440;
// The icon shows the tier of an orb as I, II or III, right before its name, and Windows can join the two
const TIER_REACH = 32 / 1440;
const TIER_MARK = /^[Iil1|]{1,3}(?=\p{L}{2})/u;
/** The market ratio, from the left edge of the wanted item's name and the middle of the names. */
const RATIO = {
  left: 298 / 1440,
  top: -73 / 1440,
  width: 244 / 1440,
  height: 30 / 1440,
};
/** The whole window, from the same place. */
const WINDOW = {
  left: -101 / 1440,
  top: -173 / 1440,
  width: 1043 / 1440,
};
/** The part of the game window's height that can show the names. The chat is below it. */
const SEARCHED = 0.5;

/** The open Currency Exchange: its two items, and the market ratio or null when it could not be read. */
export interface ExchangeReading {
  want: string;
  have: string;
  ratio: { want: number; have: number } | null;
  /** The place of the window, in CSS pixels of the overlay. */
  window: { left: number; top: number; width: number };
}

const middle = ({ top, bottom }: TextWord) => (top + bottom) / 2;

/** Returns the text of the name box whose text starts at `left` near `row`, and the middle of it. */
function nameAt(
  words: readonly TextWord[],
  left: number,
  row: number,
  height: number,
) {
  const own = words.filter(
    (word) =>
      word.left >= left - TIER_REACH * height &&
      word.right > left &&
      word.right <= left + NAME_WIDTH * height &&
      Math.abs(middle(word) - row) <= NAME_REACH * height,
  );
  const lines: TextWord[][] = [];
  for (const word of own.sort((a, b) => middle(a) - middle(b))) {
    const line = lines.at(-1);
    const isSame =
      line && middle(word) - middle(line[0]) <= ROW_TOLERANCE * height;
    if (isSame) line.push(word);
    else lines.push([word]);
  }
  const top = Math.min(...own.map((word) => word.top));
  const bottom = Math.max(...own.map((word) => word.bottom));
  return {
    text: lines
      .flatMap((line) => line.sort((a, b) => a.left - b.left))
      .map(({ text, left: start }) =>
        start < left - TIER_REACH * 0.3 * height
          ? text.replace(TIER_MARK, "")
          : text,
      )
      .join(" "),
    middle: (top + bottom) / 2,
  };
}

/** Two texts that are where the names of the exchange are, one of them maybe not read well. */
interface Candidate {
  want: string | null;
  have: string | null;
  left: number;
  /** The middle of the name boxes. */
  row: number;
}

/**
 * Finds the texts that are side by side at the distance of the two names, where at least one is an item. It goes by the
 * words, since Windows can join a name with a text behind the exchange, such as the name of an NPC.
 */
function candidates(
  lines: readonly TextLine[],
  height: number,
  itemOf: (text: string) => string | null,
): Candidate[] {
  const words = lines.flatMap((line) => line.words);
  return words.flatMap((first) =>
    words.flatMap((second): Candidate[] => {
      const apart = second.left - first.left - NAMES_APART * height;
      if (Math.abs(apart) > LEFT_TOLERANCE * height) return [];
      if (Math.abs(middle(first) - middle(second)) > NAME_REACH * height) {
        return [];
      }
      const wanted = nameAt(words, first.left, middle(first), height);
      const owned = nameAt(words, second.left, middle(second), height);
      const want = itemOf(wanted.text);
      const have = itemOf(owned.text);
      const { left } = first;
      if (want === null && have === null) return [];
      if (want === null) return [{ want, have, left, row: owned.middle }];
      if (have === null) return [{ want, have, left, row: wanted.middle }];
      const isRow =
        Math.abs(wanted.middle - owned.middle) <= ROW_TOLERANCE * height;
      const row = (wanted.middle + owned.middle) / 2;
      return isRow && want !== have ? [{ want, have, left, row }] : [];
    }),
  );
}

interface Pair {
  want: string;
  have: string;
  left: number;
  row: number;
}

function pairOf({ want, have, left, row }: Candidate): Pair | null {
  return want !== null && have !== null && want !== have
    ? { want, have, left, row }
    : null;
}

/** Finds the two item names, or returns null when the text has none, or only one that is an item. */
export function findPair(
  lines: readonly TextLine[],
  height: number,
  itemOf: (text: string) => string | null,
): Pair | null {
  for (const candidate of candidates(lines, height, itemOf)) {
    const pair = pairOf(candidate);
    if (pair) return pair;
  }
  return null;
}

/** Returns a part of an image, twice as large. */
function enlarged(
  image: PixelImage,
  box: { left: number; top: number; width: number; height: number },
): TextImage {
  const width = Math.round(box.width) * 2;
  const height = Math.round(box.height) * 2;
  const data = new Uint8ClampedArray(width * height * 4).fill(255);
  const inside = (value: number, size: number) =>
    Math.max(0, Math.min(size - 1, Math.round(value)));
  for (let i = 0; i < width * height; i++) {
    const x = inside(box.left + Math.floor((i % width) / 2), image.width);
    const y = inside(box.top + Math.floor(i / width / 2), image.height);
    const from = (y * image.width + x) * 4;
    data.set(image.data.subarray(from, from + 3), i * 4);
  }
  return { width, height, data };
}

/**
 * Finds the pair when only one name was read, with one more reading of the other name's box alone. With the icon and its
 * tier beside a name, Windows can leave out a line of the name.
 */
async function rereadPair(
  image: PixelImage,
  lines: readonly TextLine[],
  height: number,
  readText: (image: TextImage) => Promise<TextReading>,
  itemOf: (text: string) => string | null,
): Promise<Pair | null> {
  const candidate = candidates(lines, height, itemOf).at(0);
  if (!candidate) return null;
  const isWant = candidate.want === null;
  const left = candidate.left + (isWant ? 0 : NAMES_APART * height);
  const box = enlarged(image, {
    left: left - NAME_MARGIN * height,
    top: candidate.row - NAME_REACH * height,
    width: NAME_WIDTH * height,
    height: 2 * NAME_REACH * height,
  });
  const text = linesOf(await readText(box))
    .map((line) => line.text)
    .join(" ");
  const read = itemOf(text);
  return pairOf(
    isWant ? { ...candidate, want: read } : { ...candidate, have: read },
  );
}

function readAmount(text: string): number | null {
  const plain = /^\d{1,3}(,\d{3})+(\.\d+)?$/.test(text)
    ? text.replaceAll(",", "")
    : text.replace(",", ".");
  if (!/^\d+(\.\d+)?$/.test(plain)) return null;
  const amount = Number(plain);
  return amount > 0 ? amount : null;
}

/** Returns the two sides of a ratio such as `1 : 3.75`, or null for any other text: a digit is never guessed. */
export function parseRatio(
  text: string,
): { want: number; have: number } | null {
  const sides = text
    .normalize("NFKC")
    .trim()
    .replace(/\s*([.,:])\s*/g, "$1")
    .split(":");
  if (sides.length !== 2) return null;
  const [want, have] = sides.map(readAmount);
  return want !== null && have !== null ? { want, have } : null;
}

function linesOf(reading: TextReading): TextLine[] {
  if ("error" in reading) throw new Error(reading.error);
  return reading.lines;
}

/** Reads the open Currency Exchange in a frame of the game window, or returns null when it shows none with two items. */
export async function readExchange(
  frame: GameFrame,
  viewport: Viewport,
  readText: (image: TextImage) => Promise<TextReading>,
  itemOf: (text: string) => string | null,
): Promise<ExchangeReading | null> {
  const mapping = frameMapping(frame.size, viewport);
  const height = viewport.height * mapping.scale;
  const image = frame.read({
    width: frame.size.width,
    height: Math.min(
      frame.size.height,
      Math.round(mapping.top + SEARCHED * height),
    ),
    scale: 1,
  });
  // The size of a canvas' pixels is in getters, which a spread leaves out
  const { width, height: lines, data } = image;
  const pixels = { width, height: lines, data: new Uint8ClampedArray(data) };
  const read = linesOf(await readText(pixels));
  const pair =
    findPair(read, height, itemOf) ??
    (await rereadPair(pixels, read, height, readText, itemOf));
  if (pair === null) return null;
  const ratio = readRatioText(image, {
    left: Math.round(pair.left + RATIO.left * height),
    top: Math.round(pair.row + RATIO.top * height),
    width: Math.round(RATIO.width * height),
    height: Math.round(RATIO.height * height),
  });
  const toCss = (share: number) => (share * height) / mapping.scale;
  const window = {
    left: (pair.left - mapping.left) / mapping.scale + toCss(WINDOW.left),
    top: (pair.row - mapping.top) / mapping.scale + toCss(WINDOW.top),
    width: toCss(WINDOW.width),
  };
  return {
    want: pair.want,
    have: pair.have,
    ratio: ratio === null ? null : parseRatio(ratio),
    window,
  };
}
