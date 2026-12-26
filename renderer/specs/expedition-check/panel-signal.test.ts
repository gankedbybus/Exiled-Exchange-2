import { describe, it, expect } from "vitest";
import { panelSignal } from "@/web/expedition-check/panel-signal";

const at = (right: number, text: string) => ({ text, right });

describe("panelSignal", () => {
  it("right-aligned rewards are the panel, stray text beside them included", () => {
    expect(
      panelSignal([
        at(0.21, "Checkpoint"),
        at(0.965, "3x Greater Jeweller's Orb"),
        at(0.97, "1x Exalted Orb"),
        at(0.972, "2x Verisium"),
      ]),
    ).toBe("strong");
  });

  it("a panel whose rewards carry no quantity is still the panel", () => {
    expect(
      panelSignal([at(0.968, "Unique Ring"), at(0.97, "Unique Belt"), at(0.966, "Unique Amulet")]),
    ).toBe("strong");
  });

  it("two aligned lines need a reward marker", () => {
    expect(panelSignal([at(0.96, "2x Exalted Orb"), at(0.965, "1x Verisium")])).toBe("strong");
    expect(panelSignal([at(0.96, "Giant Maul"), at(0.965, "Jade Talisman")])).toBe("weak");
  });

  it("the title is enough on its own", () => {
    expect(panelSignal([at(0.5, "Runeshape Combinations")])).toBe("strong");
  });

  it("ground loot is not the panel, quantities or not (read from a real screenshot)", () => {
    expect(
      panelSignal([
        at(0.82, "AKOYAN SPEAR SLIPSTRIKE VEST"),
        at(0.222, "SASSIN GARB"),
        at(0.511, "RUBY"),
        at(0.489, "TASALIAN FOCUS"),
        at(0.453, "BLACKSTEEL GAUNTLETS"),
        at(0.518, "JADE TALISMAN"),
        at(0.48, "ED ORB CHAOS ORB"),
        at(0.473, "31X VERISIUM"),
        at(0.903, "5X VERISIUM"),
        at(0.911, "EXALTED ORB"),
        at(0.189, "(TIER 3)"),
        at(0.705, "ARMOURER'S SCRAP"),
      ]),
    ).toBe("weak");
  });

  it("a single loot label with a quantity is not the panel", () => {
    expect(panelSignal([at(0.6, "5x Verisium")])).toBe("weak");
  });

  it("a pile of the same drop lines up but is not the panel", () => {
    expect(panelSignal([at(0.96, "5x Verisium"), at(0.96, "5x Verisium"), at(0.96, "5x Verisium")])).toBe("weak");
  });

  it("labels cut off by the region's edge do not count as aligned", () => {
    expect(panelSignal([at(1, "5x Veris"), at(1, "Tyrant Bl"), at(0.999, "Honed Da")])).toBe("weak");
  });

  it("labels cut off by a shop window line up but are not the panel (from a real screenshot)", () => {
    const cutOff = ["OGSWALL", "IAN C", "EMAST", "5X VERI"];
    expect(panelSignal(cutOff.map((text) => at(0.44, text)))).toBe("weak");
    // the window's edge can sit anywhere, so capitals alone must rule them out
    expect(panelSignal(cutOff.map((text) => at(0.96, text)))).toBe("weak");
    expect(panelSignal([at(0.96, "5XVERlSlUM"), at(0.96, "TYRANT Bl"), at(0.96, "HONED DA")])).toBe("weak");
  });

  it("text lined up away from the right edge is not the panel", () => {
    expect(
      panelSignal([at(0.44, "Buy or Sell"), at(0.44, "Buyback"), at(0.445, "Salvage Bench")]),
    ).toBe("weak");
  });

  it("no text is nothing", () => {
    expect(panelSignal([])).toBe("none");
  });
});
