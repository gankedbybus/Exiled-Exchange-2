import { brightness } from "@/web/expedition-prices/panel-rows";
import type { PixelImage } from "@/web/stash-prices/cell-classifier";

const COLUMNS = 8;
const ROWS = 12;
/**
 * The digits 0 to 9 of the game's font, Fontin SmallCaps, each stretched to 8 x 12 cells of 0 (empty) to f (full), and
 * its width as a share of its height.
 */
const DIGITS = [
  {
    width: 0.68,
    shape:
      "007deb2009d59fd14f400af79e0003fbdb0000eefa0000cf" +
      "fb0000ceed0000cccf2001f97f8005f31ee43d8003cfd600",
  },
  {
    width: 0.47,
    shape:
      "00016ae727cffffbac953efb00000bfb00000cfb00000cfb" +
      "00000cfb00000cfb00000cfb00000cfb00000cfb00000dfd",
  },
  {
    width: 0.64,
    shape:
      "29ded920ce419fd086001ff400000df400000ee100005f80" +
      "0000dc100008e200006e300005d300005e766667fffffffa",
  },
  {
    width: 0.55,
    shape:
      "18ddeb508f502df4250009f700001dd20003ca100008dfa2" +
      "00000bfb000005ff000005fd00000bf70005ce708cdb7100",
  },
  {
    width: 0.67,
    shape:
      "00006f200003ef20000c9f1000887f1002d17f100a707f10" +
      "3e107f109c77bf88abbbdfc800007f2000007f2000007f30",
  },
  {
    width: 0.51,
    shape:
      "1bcccccb3f8777624f1000006f1000006defd9200002afe4" +
      "00000cfc000008ff000009fd00002ef50016de608cdb7100",
  },
  {
    width: 0.59,
    shape:
      "003beeb304fb31351ed000007f600000bf347720df878ef5" +
      "ef0004fcef1000fecf3000ed8f7001f91ee208e203beda20",
  },
  {
    width: 0.62,
    shape:
      "ccccccca4acdcbf8000008f100001e9000007f200000ea00" +
      "0006f400000cb000004f400000bc000003f500000bb00000",
  },
  {
    width: 0.59,
    shape:
      "04bdeb304f6009e19f2004f38f9006c01dfb6b2001cff700" +
      "08a6efa17c002df9d70002fee80000fcae501ae418deda20",
  },
  {
    width: 0.58,
    shape:
      "02adeb302e702de29f1006f8de0003fcfe0001fedf4000fe" +
      "5fe878fd037743fb000007f700001de18413bf403beeb300",
  },
];
// The largest mean difference from its digit that a shape can have, and how much worse the next digit must be
const MAX_DIFFERENCE = 0.23;
const MIN_LEAD = 0.06;
// The text has the brightest pixels of the box, far above its wood
const MIN_CONTRAST = 60;
const EDGE = 0.45;

interface Shape {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

const widthOf = ({ left, right }: Shape) => right - left + 1;
const heightOf = ({ top, bottom }: Shape) => bottom - top + 1;

/** A part of an image, with each pixel as 0 for the ground to 1 for the text. */
class Ink {
  constructor(
    readonly width: number,
    readonly height: number,
    private readonly levels: Float32Array,
  ) {}

  at(x: number, y: number): number {
    return this.levels[y * this.width + x];
  }

  /** Returns the connected parts of the text, from the left, without those that the edge of the box cuts. */
  shapes(): Shape[] {
    const seen = new Uint8Array(this.levels.length);
    const shapes: Shape[] = [];
    for (let start = 0; start < seen.length; start++) {
      if (seen[start] || this.levels[start] < EDGE) continue;
      const shape = this.fill(start, seen);
      const isCut =
        shape.left === 0 ||
        shape.top === 0 ||
        shape.right === this.width - 1 ||
        shape.bottom === this.height - 1;
      if (!isCut) shapes.push(shape);
    }
    return shapes.sort((a, b) => a.left - b.left);
  }

  private fill(start: number, seen: Uint8Array): Shape {
    const shape = { left: Infinity, right: 0, top: Infinity, bottom: 0 };
    const open = [start];
    seen[start] = 1;
    for (let i = open.pop(); i !== undefined; i = open.pop()) {
      const x = i % this.width;
      const y = Math.floor(i / this.width);
      shape.left = Math.min(shape.left, x);
      shape.right = Math.max(shape.right, x);
      shape.top = Math.min(shape.top, y);
      shape.bottom = Math.max(shape.bottom, y);
      for (let ny = Math.max(0, y - 1); ny <= y + 1; ny++) {
        for (let nx = Math.max(0, x - 1); nx <= x + 1; nx++) {
          const next = ny * this.width + nx;
          if (nx >= this.width || ny >= this.height || seen[next]) continue;
          if (this.levels[next] < EDGE) continue;
          seen[next] = 1;
          open.push(next);
        }
      }
    }
    return shape;
  }

  /** Returns the mean level of a cell of a shape, when the shape is cut into 8 x 12 cells. */
  cell(shape: Shape, column: number, row: number): number {
    const width = widthOf(shape) / COLUMNS;
    const height = heightOf(shape) / ROWS;
    const x = shape.left + column * width;
    const y = shape.top + row * height;
    let sum = 0;
    for (let py = Math.floor(y); py < y + height; py++) {
      for (let px = Math.floor(x); px < x + width; px++) {
        const across = Math.min(px + 1, x + width) - Math.max(px, x);
        const down = Math.min(py + 1, y + height) - Math.max(py, y);
        if (px <= shape.right && py <= shape.bottom) {
          sum += this.at(px, py) * across * down;
        }
      }
    }
    return sum / (width * height);
  }
}

function inkOf(
  image: PixelImage,
  box: { left: number; top: number; width: number; height: number },
): Ink | null {
  const levels = new Float32Array(box.width * box.height);
  for (let i = 0; i < levels.length; i++) {
    const x = box.left + (i % box.width);
    const y = box.top + Math.floor(i / box.width);
    const isInside = x >= 0 && y >= 0 && x < image.width && y < image.height;
    levels[i] = isInside ? brightness(image, x, y) : 0;
  }
  const sorted = levels.slice().sort();
  const ground = sorted[Math.floor(sorted.length / 2)];
  const contrast = sorted[sorted.length - 1] - ground;
  if (!(contrast >= MIN_CONTRAST)) return null;
  return new Ink(
    box.width,
    box.height,
    levels.map((level) => Math.max(0, (level - ground) / contrast)),
  );
}

/** Returns the digit that a shape is, or null when it is none or could be two. */
function digitOf(ink: Ink, shape: Shape): string | null {
  const cells = Array.from({ length: COLUMNS * ROWS }, (_, i) =>
    ink.cell(shape, i % COLUMNS, Math.floor(i / COLUMNS)),
  );
  const share = widthOf(shape) / heightOf(shape);
  const [best, next] = DIGITS.map((digit, value) => {
    const off = cells.reduce(
      (sum, cell, i) =>
        sum + Math.abs(cell - Number.parseInt(digit.shape[i], 16) / 15),
      0,
    );
    const difference = off / cells.length + Math.abs(share - digit.width) / 2;
    return { value, difference };
  }).sort((a, b) => a.difference - b.difference);
  const isSure =
    best.difference <= MAX_DIFFERENCE &&
    next.difference - best.difference >= MIN_LEAD;
  return isSure ? String(best.value) : null;
}

/**
 * Returns the text of a market ratio, such as `1:2.33`, or null when a part of it is no digit, point, comma or colon.
 * The text recognition of Windows finds nothing in a text as short as `1 : 2`, and leaves out decimal points.
 */
export function readRatioText(
  image: PixelImage,
  box: { left: number; top: number; width: number; height: number },
): string | null {
  const ink = inkOf(image, box);
  if (ink === null) return null;
  const shapes = ink.shapes();
  const tallest = Math.max(...shapes.map(heightOf));
  const isDigit = (shape: Shape) => heightOf(shape) > tallest / 2;
  const digits = shapes.filter(isDigit);
  const baseline = Math.min(...digits.map(({ bottom }) => bottom));
  // The line below the ratio leaves small shapes under the digits and beside them
  const text = shapes.filter(
    ({ left, top }) =>
      top <= baseline &&
      left >= digits[0].left &&
      left <= digits[digits.length - 1].left,
  );
  // A comma goes below the line that the digits stand on
  let ratio = "";
  for (let i = 0; i < text.length; i++) {
    const shape = text[i];
    const next = text.at(i + 1);
    if (isDigit(shape)) {
      const digit = digitOf(ink, shape);
      if (digit === null) return null;
      ratio += digit;
    } else if (next && !isDigit(next) && next.left <= shape.right) {
      ratio += ":";
      i += 1;
    } else if (shape.bottom < baseline - tallest / 4) {
      return null;
    } else {
      ratio += shape.bottom > baseline + tallest / 10 ? "," : ".";
    }
  }
  return ratio || null;
}
