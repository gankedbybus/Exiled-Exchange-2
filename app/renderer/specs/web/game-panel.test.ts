import { describe, expect, it } from "vitest";
import { gamePanelWidth } from "@/web/overlay/game-panel";

describe("gamePanelWidth", () => {
  it.each([
    ["16:9", 1920, 1080, 665.55],
    ["21:9", 3440, 1440, 887.4],
    ["32:9, past the black bar", 5120, 1440, 832 + 887.4],
  ])("on a %s window", (_shape, width, height, panel) => {
    expect(gamePanelWidth({ width, height })).toBeCloseTo(panel);
  });
});
