import { describe, expect, it } from "vitest";
import { readGrayPng } from "@specs/web/expedition-prices/captures";
import { readRatioText } from "@/web/currency-flip/ratio-digits";

// The rows of ratios-<height>.png, drawn in the app's Fontin on the wood of a capture, at the game's size for that height
const DRAWN = [
  ...["1:320", "1:2", "2:1", "1:1", "1:3", "4:1", "1:7", "5:1", "1:11"],
  ...["10:1", "1:1.5", "1.25:1", "1:2.33", "3.4:1", "1:25", "26.5:1"],
  ...["1:299", "50:1", "1:1,234", "1,050:1", "1:0.5", "6:1", "1:8", "9:1"],
  ...["1:14.71", "117:1", "1:678.9", "45.6:1", "1:4,096"],
];

const rowOf = (height: number, row: number) => {
  const image = readGrayPng(`../currency-flip/ratios-${height}.png`);
  const lines = image.height / DRAWN.length;
  const box = { left: 0, top: row * lines, width: image.width, height: lines };
  return { image, box };
};

describe("readRatioText", () => {
  it.each([1080, 1440, 2160])(
    "reads short ratios and decimal points in a game window of %i lines",
    (height) => {
      const read = DRAWN.map((_, row) => {
        const { image, box } = rowOf(height, row);
        return readRatioText(image, box);
      });
      expect(read).toEqual(DRAWN);
    },
  );

  it("returns null when something covers a part of a digit, or the box is empty", () => {
    const { image, box } = rowOf(1440, DRAWN.indexOf("1:8"));
    const covered = image.data.slice();
    for (let y = box.top; y < box.top + box.height / 2; y++) {
      covered.fill(
        40,
        (y * image.width + 128) * 4,
        (y * image.width + 160) * 4,
      );
    }
    expect(readRatioText({ ...image, data: covered }, box)).toBeNull();
    const empty = image.data.map(() => 40);
    expect(readRatioText({ ...image, data: empty }, box)).toBeNull();
  });
});
