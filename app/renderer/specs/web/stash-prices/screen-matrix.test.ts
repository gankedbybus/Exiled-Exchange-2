import { describe, expect, it } from "vitest";
import { wideWindowBar } from "@ipc/black-bar";
import { createStashDetector } from "@/web/stash-prices/stash-detector";
import { RITUAL_PLACES, ritualGrid } from "@/web/stash-prices/ritual-grid";
import {
  type Grid,
  type GridCorrection,
  NORMAL_SIDE,
  stashGrid,
  tabSize,
  type Viewport,
} from "@/web/stash-prices/stash-grid";
import { fakeFrame } from "./fake-capture";
import {
  DRAWING_MS,
  LAYOUTS,
  SyntheticFrame,
  type SyntheticItem,
} from "./synthetic-stash";

/** The sizes of the game window in its own pixels, and the display scaling. Add the size of a bug report here. */
const WINDOWS = [
  { width: 1280, height: 720, dpr: 1 },
  { width: 1680, height: 1050, dpr: 1 },
  { width: 1920, height: 1080, dpr: 1 },
  { width: 2560, height: 1080, dpr: 1 },
  { width: 2560, height: 1440, dpr: 1.25 },
  { width: 3440, height: 1440, dpr: 1 },
  { width: 3840, height: 1080, dpr: 1 },
  { width: 3840, height: 2160, dpr: 1.5 },
  { width: 5120, height: 1440, dpr: 1 },
];

/** Everything that the game can show with a grid, and which of the two readers must find it. */
const SCREENS = [
  ...LAYOUTS.map((layout) => ({
    name: `${layout.quad ? "quad" : "normal"} tab${layout.folder ? " in a folder" : ""}${layout.controller ? ", controller" : ""}`,
    isRitual: false,
    columns: tabSize(layout.quad).columns,
    gridOf: (view: Viewport) => stashGrid(view, layout, NONE),
  })),
  ...RITUAL_PLACES.map((place) => ({
    name: `Ritual from the ${place.fromMiddle ? "middle" : "left"}${place.controller ? ", controller" : ""}`,
    isRitual: true,
    columns: 12,
    gridOf: (view: Viewport) => ritualGrid(view, place),
  })),
];
type Screen = (typeof SCREENS)[number];

/** How far the game draws the grid from its place, in pixels, and the share of its cells with an item, whose art is large. */
const PICTURES = [
  { nudge: -1, filled: 0 },
  { nudge: 0, filled: 1 },
  { nudge: 1, filled: 0.5 },
];
/** How far the marks can be from the grid, in pixels: the game's grid is drawn up to 1 off, and is still read. */
const MAX_OFF = 2;
const BLACK = 3;

const NONE: GridCorrection = { unit: "px", left: 0, top: 0, cell: 0 };

const scenes = new Map<Viewport, SyntheticFrame>();

/** Returns the left part of a dark scene, which holds every grid. Drawing it is slow, so it is drawn once per window. */
function sceneOf(window: Viewport): SyntheticFrame {
  const known = scenes.get(window);
  if (known) return known;
  const { width, height } = window;
  const reach = Math.ceil(Math.max(width / 2, height * 0.9));
  const scene = new SyntheticFrame(reach, height).gameWorld(true);
  scenes.set(window, scene);
  return scene;
}

/** Returns a picture of the game window with a grid, whose first cells have an item each. */
function pictureOf(
  window: Viewport,
  grid: Grid,
  columns: number,
  filled: number,
) {
  const items: SyntheticItem[] = Array.from(
    { length: columns * columns * filled },
    (_, at) => ({
      x: Math.floor(at / columns),
      y: at % columns,
      w: 1,
      h: 1,
      art: 0.85,
    }),
  );
  const scene = sceneOf(window);
  const image = new SyntheticFrame(scene.width, scene.height);
  image.data.set(scene.data);
  image.stash(grid, columns, items);
  // The bar covers a grid that is placed under it
  const bar = Math.floor(wideWindowBar(window)) * 4;
  for (let row = 0; row < image.height; row++) {
    const start = row * image.width * 4;
    image.data.fill(BLACK, start, start + bar);
  }
  const { width, height } = window;
  return { ...fakeFrame(image), size: { width, height } };
}

/** Reads a screen as the hotkey does, and returns what was found and where, in pixels of the game window. */
function read(
  window: Viewport,
  screen: Screen,
  { nudge, filled }: (typeof PICTURES)[number],
  correction = NONE,
) {
  const { width, height, dpr } = window;
  const place = screen.gridOf({ width, height, dpr: 1 });
  const drawn = {
    left: place.left + nudge,
    top: place.top + nudge,
    cell: place.cell,
  };
  const frame = pictureOf(window, drawn, screen.columns, filled);
  const detector = createStashDetector({
    correction: () => correction,
    viewport: () => ({ width: width / dpr, height: height / dpr, dpr }),
    stashOn: () => true,
    ritualOn: () => true,
  });
  const ritual = detector.showRitual(frame);
  if (!ritual && !detector.show(frame)) return "nothing";
  const { grid, size, items } = detector.state;
  const off = Math.max(
    Math.abs(grid.left * dpr - drawn.left),
    Math.abs(grid.top * dpr - drawn.top),
  );
  const kind = ritual ? "Ritual" : `tab of ${size.columns} columns`;
  if (off > MAX_OFF) return `${kind}, ${Math.round(off)} pixels off`;
  // The drawn lines are too thick for the small cells of a quad tab, whose items are then not all read
  const drawnItems = filled * size.columns * size.rows;
  const isCounted = size.columns === NORMAL_SIDE;
  if (isCounted && items.length !== drawnItems) {
    return `${kind}, ${items.length} of ${drawnItems} items`;
  }
  return kind;
}

function expected({ isRitual, columns }: Screen) {
  return isRitual ? "Ritual" : `tab of ${columns} columns`;
}

describe.each(WINDOWS)(
  "a game window of $width x $height at a display scale of $dpr",
  (window) => {
    // A drawn line is 1 pixel wide, and scaling this height drops many. A real one has a dim edge, which keeps it readable
    const canNudge = window.height < 2160;

    it.each(SCREENS)(
      "shows its marks on the grid and finds its items: $name",
      (screen) => {
        for (const picture of PICTURES) {
          const nudge = canNudge ? picture.nudge : 0;
          expect(
            read(window, screen, { ...picture, nudge }),
            `${nudge} pixels off, ${picture.filled * 100}% full`,
          ).toBe(expected(screen));
        }
      },
      DRAWING_MS,
    );
  },
);

describe.each(WINDOWS.filter((window) => wideWindowBar(window) > 0))(
  "a game window of $width x $height with black bars",
  (window) => {
    it.each(SCREENS.filter(({ isRitual }) => !isRitual))(
      "still finds the tab with a correction from before the app added the bar: $name",
      (screen) => {
        const correction = { ...NONE, left: wideWindowBar(window) };

        expect(read(window, screen, PICTURES[1], correction)).toBe(
          expected(screen),
        );
      },
      DRAWING_MS,
    );
  },
);
