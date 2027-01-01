import { wideWindowBar } from "@ipc/black-bar";
import type { Size } from "@/web/stash-prices/stash-grid";

/** Returns how far the stash or the inventory reaches in from a side of the game window. */
export function gamePanelWidth({ width, height }: Size): number {
  // The panel is 986 px wide at a height of 1600
  return wideWindowBar({ width, height }) + (height * 986) / 1600;
}
