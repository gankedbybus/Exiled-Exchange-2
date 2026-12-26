import { beforeEach, describe, expect, it } from "vitest";
import { init } from "@/assets/data";
import { parseClipboard } from "@/parser";
import { createPresets } from "@/web/price-check/filters/create-presets";
import { createTradeRequest } from "@/web/price-check/trade/pathofexile-trade";
import { createTestCreateOptions } from "@specs/helper";
import { present } from "@specs/present";
import { setupTests } from "@specs/vitest.setup";

const PREFIX = `{ Prefix Modifier "Crackling" (Tier: 7) }
Adds 1(1-4) to 50(46-66) Lightning Damage
`;
const SUFFIX = `{ Suffix Modifier "of the Brute" (Tier: 8) }
+8(5-8) to Strength
`;

/** Returns the default search of a maul, with the filters it was made from. */
function defaultSearch(rarity: string, name: string, mods: string) {
  const item = parseClipboard(`Item Class: Two Hand Maces
Rarity: ${rarity}
${name}
--------
Physical Damage: 35-72
Critical Hit Chance: 5.00%
Attacks per Second: 1.20
--------
Requires: Level 28, 57 (augmented) Str
--------
Item Level: 82
--------
${mods}`)._unsafeUnwrap();
  const { presets, active } = createPresets(item, createTestCreateOptions());
  const { filters, stats } = present(presets.find(({ id }) => id === active));
  const query = () => createTradeRequest(filters, stats, item).query;
  return {
    active,
    filters,
    openSlot: stats.find(
      ({ tradeId }) => tradeId[0] === "item.has_empty_modifier",
    ),
    rarity: () => query().filters.type_filters?.filters.rarity?.option,
    searchedSlots: () =>
      query()
        .stats.filter((group) => !group.disabled)
        .flatMap((group) => group.filters)
        .filter((stat) => !stat.disabled && stat.id.includes("number_of_empty"))
        .map((stat) => [stat.id, stat.value?.min]),
  };
}

describe("the default search of a magic item", () => {
  beforeEach(async () => {
    setupTests();
    await init("en");
  });

  it.each([
    ["suffix", "Crackling Temple Maul", PREFIX],
    ["prefix", "Temple Maul of the Brute", SUFFIX],
  ])("looks for the open %s among magic items", (open, name, mods) => {
    const search = defaultSearch("Magic", name, mods);

    expect(search.active).toBe("filters.preset_pseudo");
    expect(search.rarity()).toBe("magic");
    expect(search.openSlot).toMatchObject({
      disabled: false,
      hidden: undefined,
    });
    expect(search.searchedSlots()).toEqual([
      [`pseudo.pseudo_number_of_empty_${open}_mods`, 1],
    ]);
  });

  it("looks for no open slot when both are filled", () => {
    const search = defaultSearch(
      "Magic",
      "Crackling Temple Maul of the Brute",
      PREFIX + SUFFIX,
    );

    expect(search.rarity()).toBe("magic");
    expect(search.openSlot).toBeUndefined();
  });

  it("finds normal and rare items too with the Magic button off", () => {
    const { filters, rarity } = defaultSearch(
      "Magic",
      "Crackling Temple Maul",
      PREFIX,
    );
    if (filters.rarity?.value !== "magic") throw new Error("no Magic button");
    filters.rarity.disabled = true;

    expect(rarity()).toBe("nonunique");
  });

  it("leaves a rare item as it was", () => {
    const search = defaultSearch(
      "Rare",
      "Doom Bane\nTemple Maul",
      PREFIX + SUFFIX,
    );

    expect(search.rarity()).toBe("nonunique");
    expect(search.openSlot).toMatchObject({
      disabled: true,
      hidden: "filters.hide_empty_mod",
    });
    expect(search.searchedSlots()).toEqual([]);
  });
});
