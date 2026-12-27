import type { TextLine } from "@ipc/text-reading";
import { gameWindow, readGrayPng } from "@specs/web/expedition-prices/captures";
import { fakeFrame } from "@specs/web/stash-prices/fake-capture";
import type { GameFrame } from "@/web/screen-reading/game-frame";
import type { PixelImage } from "@/web/stash-prices/cell-classifier";

/** Where the capture is in the game window, and where it was in the maintainer's picture. */
const PLACE = { left: 300, top: 180 };
const CUT = { left: 103, top: 120 };

/** A game window of 1440 lines with the top of the Currency Exchange, from a capture of the game. */
function exchangeWindow(): PixelImage {
  const capture = readGrayPng("../currency-flip/exchange-1440.png");
  return gameWindow(1440, capture, PLACE.left, PLACE.top);
}

/** A line whose words share its width by their lengths. */
export function lineAt(place: Omit<TextLine, "words">): TextLine {
  const width = (place.right - place.left) / place.text.length;
  const words = [...place.text.matchAll(/\S+/g)].map((word) => ({
    ...place,
    text: word[0],
    left: place.left + word.index * width,
    right: place.left + (word.index + word[0].length) * width,
  }));
  return { ...place, words };
}

const line = (
  text: string,
  left: number,
  right: number,
  top: number,
  bottom: number,
): TextLine =>
  lineAt({
    text,
    left: left - CUT.left + PLACE.left,
    right: right - CUT.left + PLACE.left,
    top: top - CUT.top + PLACE.top,
    bottom: bottom - CUT.top + PLACE.top,
  });

/** The lines that Windows read in the picture, with other names in place of its two. */
export function exchangeLines(want: string, have: string): TextLine[] {
  return [
    line("SLOU", 36, 102, 173, 195),
    line("I,WANT", 252, 331, 161, 179),
    line(want, 205, 308, 217, 236),
    line("WIARkÉi RATIO", 562, 721, 128, 148),
    line("v: 320", 590, 658, 161, 178),
    line("1 : 230 230", 591, 737, 217, 237),
    line("800", 625, 656, 285, 300),
    line("I HÅVE", 923, 992, 158, 179),
    line(have, 870, 1025, 217, 241),
  ];
}

/** Has its size in getters of the class, as the `ImageData` of a canvas does, so a spread copy has none. */
class CanvasPixels implements PixelImage {
  constructor(private readonly image: PixelImage) {}

  get width() {
    return this.image.width;
  }

  get height() {
    return this.image.height;
  }

  get data() {
    return this.image.data;
  }
}

/** A frame of the exchange that gives its pixels as a canvas does. */
export function exchangeFrame(): GameFrame {
  const { size, read } = fakeFrame(exchangeWindow());
  return { size, read: (area) => new CanvasPixels(read(area)) };
}
