import { beforeEach, describe, expect, it } from "vitest";
import { init } from "@/assets/data";
import { parseClipboard } from "@/parser";
import { createPresets } from "@/web/price-check/filters/create-presets";
import { openBaseItemTab } from "@/web/price-check/filters/opening-tab";
import { createTradeRequest } from "@/web/price-check/trade/pathofexile-trade";
import { createTestCreateOptions } from "@specs/helper";
import {
  MagicFineBelt,
  MagicGoldRing,
  MagicJewel,
  RareWithImplicit,
} from "@specs/Parser/items";
import { present } from "@specs/present";
import { setupTests } from "@specs/vitest.setup";

function opened(text: string) {
  const item = parseClipboard(text)._unsafeUnwrap();
  const created = createPresets(item, createTestCreateOptions());
  const { presets, active } = openBaseItemTab(item, created);
  return {
    item,
    active,
    preset: present(presets.find((p) => p.id === active)),
  };
}

describe("the tab that a price check opens with", () => {
  beforeEach(async () => {
    setupTests();
    await init("en");
  });

  it.each([
    ["a magic ring", MagicGoldRing.rawText, "filters.preset_base_item"],
    ["a magic jewel", MagicJewel.rawText, "filters.preset_base_item"],
    ["a rare ring", RareWithImplicit.rawText, "filters.preset_pseudo"],
    [
      "a magic belt without that tab",
      MagicFineBelt.rawText.replace(/Item Level: \d+/, "Item Level: 40"),
      "filters.preset_pseudo",
    ],
  ])("is right for %s", (_, text, tab) => {
    expect(opened(text).active).toBe(tab);
  });

  it("searches the exact base of a magic item with an open suffix, among magic items", () => {
    const text = MagicGoldRing.rawText.replace(/\{ Suffix[^]*$/, "");
    const { item, preset } = opened(text);
    const { query } = createTradeRequest(preset.filters, preset.stats, item);

    expect(query.type).toBe("Gold Ring");
    expect(query.filters.type_filters?.filters.rarity?.option).toBe("magic");
    expect(
      query.stats
        .filter((group) => !group.disabled)
        .flatMap((group) => group.filters)
        .filter((stat) => !stat.disabled)
        .map(({ id }) => id),
    ).toContain("pseudo.pseudo_number_of_empty_suffix_mods");
  });
});
