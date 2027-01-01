/** The widest picture the game draws, as width by height: 3456 x 1440 in a screenshot of a 5120 x 1440 window. */
const WIDEST_PICTURE = 2.4;

/** Returns the width of the black bar on each side of a window that is wider than the game's widest picture, or 0. */
export function wideWindowBar({
  width,
  height,
}: {
  width: number;
  height: number;
}): number {
  return Math.max(0, (width - WIDEST_PICTURE * height) / 2);
}
